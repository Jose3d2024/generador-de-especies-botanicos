
export interface BarkPBRCanvases {
  albedoCanvas: HTMLCanvasElement;
  normalCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
  displacementCanvas: HTMLCanvasElement;
  aoCanvas: HTMLCanvasElement;
}

const customBarkCanvasesCache = new Map<string, BarkPBRCanvases>();

export function getBarkCanvases(
  barkType: BarkType,
  quality: TextureQuality = 'med_512',
  baseColorHex?: string,
  secondaryColorHex?: string
): BarkPBRCanvases {
  const pbrKey = `bark_pbr_v8_${barkType}_${quality}`;
  const paramKey = `${barkType}_${quality}_${baseColorHex || ''}_${secondaryColorHex || ''}`;
  if (customBarkCanvasesCache.has(paramKey)) {
    return customBarkCanvasesCache.get(paramKey)!;
  }
  if (customBarkCanvasesCache.has(pbrKey)) {
    return customBarkCanvasesCache.get(pbrKey)!;
  }
  if (customBarkCanvasesCache.has(barkType)) {
    return customBarkCanvasesCache.get(barkType)!;
  }
  // Force generation to populate customBarkCanvasesCache
  getBarkTextures(barkType, quality, 4, baseColorHex, secondaryColorHex);
  const found =
    customBarkCanvasesCache.get(paramKey) ||
    customBarkCanvasesCache.get(pbrKey) ||
    customBarkCanvasesCache.get(barkType);
  if (found) return found;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColorHex || '#785233';
  ctx.fillRect(0, 0, size, size);
  return {
    albedoCanvas: c,
    normalCanvas: c,
    roughnessCanvas: c,
    displacementCanvas: c,
    aoCanvas: c,
  };
}

export function registerCustomBarkTextures(
  key: string,
  textures: ProceduralTextureSet,
  canvases?: BarkPBRCanvases
): void {
  setCachedTextureSet(key, textures);
  setCachedTextureSet(`bark_pbr_v8_${key}_high_1024`, textures);
  setCachedTextureSet(`bark_pbr_v8_${key}_med_512`, textures);
  setCachedTextureSet(`bark_pbr_v8_${key}_low_256`, textures);
  if (canvases) {
    customBarkCanvasesCache.set(key, canvases);
  }
}

import * as THREE from 'three';
import { BarkType, TextureQuality } from '../types/botany';
import {
  ProBarkRecipe,
  loadProBarkRecipeFromRegistry,
  makeProBarkKey,
  saveProBarkRecipeToRegistry,
  synthesizeProBarkCanvases,
} from './proBarkSynthesizer';

function makeProCanvasTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  if (isColor) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function buildTextureSetFromCanvases(
  canvases: BarkPBRCanvases,
  repeat = 1.35,
  maxAnisotropy = 4
): ProceduralTextureSet {
  return {
    map: makeProCanvasTexture(canvases.albedoCanvas, true, repeat, maxAnisotropy),
    normalMap: makeProCanvasTexture(canvases.normalCanvas, false, repeat, maxAnisotropy),
    roughnessMap: makeProCanvasTexture(canvases.roughnessCanvas, false, repeat, maxAnisotropy),
    displacementMap: makeProCanvasTexture(canvases.displacementCanvas, false, repeat, maxAnisotropy),
    aoMap: makeProCanvasTexture(canvases.aoCanvas, false, repeat, maxAnisotropy),
  };
}

export function synthesizeAndRegisterProBark(
  recipe: ProBarkRecipe,
  label?: string,
  resolution = 512,
  repeat = 1.35,
  maxAnisotropy = 4
): { barkKey: BarkType; label: string; textures: ProceduralTextureSet; canvases: BarkPBRCanvases } {
  const barkKey = makeProBarkKey(recipe) as BarkType;
  const resolvedLabel = (label && label.trim()) || `Pro Bark (${recipe.patternMode} #${Math.round(recipe.seed)})`;
  const canvases = synthesizeProBarkCanvases(recipe, resolution);
  const textures = buildTextureSetFromCanvases(canvases, repeat, maxAnisotropy);
  registerCustomBarkTextures(barkKey, textures, canvases);
  saveProBarkRecipeToRegistry(barkKey, recipe, resolvedLabel);
  return { barkKey, label: resolvedLabel, textures, canvases };
}

export interface ProceduralTextureSet {
  map: THREE.CanvasTexture | null;
  normalMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
  displacementMap?: THREE.CanvasTexture | null;
  aoMap?: THREE.CanvasTexture | null;
}

const textureCache = new Map<string, ProceduralTextureSet>();
const MAX_TEXTURE_CACHE_ENTRIES = 24;

function disposeTextureSet(texSet: ProceduralTextureSet): void {
  texSet.map?.dispose();
  texSet.normalMap?.dispose();
  texSet.roughnessMap?.dispose();
  texSet.displacementMap?.dispose();
  texSet.aoMap?.dispose();
}

function getCachedTextureSet(key: string): ProceduralTextureSet | undefined {
  const cached = textureCache.get(key);
  if (!cached) return undefined;
  // Refresh LRU order on hit
  textureCache.delete(key);
  textureCache.set(key, cached);
  return cached;
}

function setCachedTextureSet(key: string, result: ProceduralTextureSet): void {
  if (textureCache.has(key)) {
    textureCache.delete(key);
  }
  textureCache.set(key, result);
  while (textureCache.size > MAX_TEXTURE_CACHE_ENTRIES) {
    const oldestKey = textureCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = textureCache.get(oldestKey);
    textureCache.delete(oldestKey);
    if (oldest) disposeTextureSet(oldest);
  }
}

function getResolution(quality: TextureQuality): number {
  switch (quality) {
    case 'none': return 0;
    case 'low_256': return 256;
    case 'med_512': return 512;
    case 'high_1024': return 1024;
  }
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hash2DVec(x: number, y: number): [number, number] {
  const h1 = hash2D(x, y);
  const h2 = hash2D(x + 37.2, y + 91.7);
  return [h1, h2];
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function tileableNoise(u: number, v: number, periodX: number, periodY: number): number {
  const x = u * periodX;
  const y = v * periodY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const y0 = ((iy % periodY) + periodY) % periodY;
  const y1 = (y0 + 1) % periodY;
  const a = hash2D(x0, y0);
  const b = hash2D(x1, y0);
  const c = hash2D(x0, y1);
  const d = hash2D(x1, y1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

function ridgeFbm(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(valueNoise(x * freq, y * freq) * 2.0 - 1.0);
    sum += n * n * amp;
    norm += amp;
    freq *= 2.05;
    amp *= 0.5;
  }
  return sum / Math.max(0.001, norm);
}

/** 100% seamlessly tileable fBm across u in [0,1] and v in [0,1] (eliminates vertical & horizontal UV seams). */
function fbmT(u: number, v: number, px: number, py: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let curX = Math.max(1, Math.round(px));
  let curY = Math.max(1, Math.round(py));
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileableNoise(u, v, curX, curY);
    norm += amp;
    curX *= 2;
    curY *= 2;
    amp *= 0.5;
  }
  return sum / Math.max(0.001, norm);
}

/** 100% seamlessly tileable ridge fBm for branching organic bark furrows with zero UV seam. */
function ridgeFbmT(u: number, v: number, px: number, py: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.55;
  let norm = 0;
  let curX = Math.max(1, Math.round(px));
  let curY = Math.max(1, Math.round(py));
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(tileableNoise(u, v, curX, curY) * 2.0 - 1.0);
    sum += n * n * amp;
    norm += amp;
    curX *= 2;
    curY *= 2;
    amp *= 0.5;
  }
  return sum / Math.max(0.001, norm);
}

/**
 * Tileable 2D Organic Voronoi cellular noise (zero UV seams, irregular natural bark plates).
 */
function voronoi2D(
  u: number,
  v: number,
  cellsX: number,
  cellsY: number,
  jitter = 0.82
): { d1: number; d2: number; edge: number; cellId: number } {
  const px = u * cellsX;
  const py = v * cellsY;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;

  let d1 = 8.0;
  let d2 = 8.0;
  let bestId = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ((ix + dx) % cellsX + cellsX) % cellsX;
      const cy = ((iy + dy) % cellsY + cellsY) % cellsY;
      const [rx, ry] = hash2DVec(cx + 13.7, cy + 29.3);
      const ox = dx + 0.5 + (rx - 0.5) * jitter - fx;
      const oy = dy + 0.5 + (ry - 0.5) * jitter - fy;
      const dist = Math.hypot(ox, oy);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
        bestId = hash2D(cx * 3.1 + 7.4, cy * 5.3 + 2.9);
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return { d1, d2, edge: Math.max(0, d2 - d1), cellId: bestId };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function isBarkWithIntrinsicColor(barkType?: BarkType): boolean {
  if (!barkType) return false;
  // All curated PBR bark shaders carry their own realistic multi-tone wood albedo
  // so they are never corrupted by neon/alien accent colors.
  return true;
}

export function getBarkTextures(
  barkType: BarkType,
  quality: TextureQuality,
  maxAnisotropy = 4,
  baseColorHex?: string,
  secondaryColorHex?: string
): ProceduralTextureSet {
  if (quality === 'none') {
    return { map: null, normalMap: null, roughnessMap: null, displacementMap: null, aoMap: null };
  }

  const directCached = getCachedTextureSet(barkType);
  if (directCached && (customBarkCanvasesCache.has(barkType) || customBarkCanvasesCache.has(`bark_pbr_v8_${barkType}_${quality}`))) return directCached;

  const key = `bark_pbr_v8_${barkType}_${quality}`;
  const cached = getCachedTextureSet(key);
  if (cached && (customBarkCanvasesCache.has(key) || customBarkCanvasesCache.has(barkType))) return cached;

  if (typeof barkType === 'string' && barkType.startsWith('custom_pro_bark_')) {
    const savedPro = loadProBarkRecipeFromRegistry(barkType);
    if (savedPro) {
      const synthSize = getResolution(quality) <= 256 ? 256 : 512;
      const canvases = synthesizeProBarkCanvases(savedPro.recipe, synthSize);
      const proTex = buildTextureSetFromCanvases(canvases, 1.35, maxAnisotropy);
      registerCustomBarkTextures(barkType, proTex, canvases);
      return proTex;
    }
  }

  const size = getResolution(quality);
  const heightField = new Float32Array(size * size);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoData = albedoCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughData = roughCtx.createImageData(size, size);

  // Compute organic PBR heightfield, albedo and roughness for curated bark shaders
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0.5;
      let shadeR = 0.55;
      let shadeG = 0.44;
      let shadeB = 0.34;
      let rough = 0.85;

      // 1. Abedul Blanco Níveo con Lenticelas Naturales (Betula pendula) — 100% Tileable, sin manchas repetitivas
      if (barkType === 'birch_lenticels' || barkType === 'birch_paper') {
        const paperFiber = fbmT(u, v, 8, 52, 3);
        const warmBand = fbmT(u, v, 4, 14, 2);
        const lentWarp = (fbmT(u, v, 8, 8, 2) - 0.5) * 0.06;
        const lent1 = tileableNoise(u, v + lentWarp, 5, 62);
        const lentMask1 = tileableNoise(u + 0.37, v + 0.19, 10, 22);
        const lentStrength = smoothstep(0.73, 0.89, lent1) * smoothstep(0.36, 0.68, lentMask1);

        // Subtle fine horizontal papery peel shadow lines (no loud repetitive blotches!)
        const peelLine = smoothstep(0.78, 0.92, tileableNoise(u + 0.19, v + lentWarp * 0.5, 3, 26));
        const subtleScar = smoothstep(0.77, 0.90, fbmT(u + 0.13, v + 0.27, 7, 11, 3));

        let r = 0.91 + (paperFiber - 0.5) * 0.08 - warmBand * 0.05;
        let g = 0.89 + (paperFiber - 0.5) * 0.08 - warmBand * 0.06;
        let b = 0.84 + (paperFiber - 0.5) * 0.07 - warmBand * 0.08;
        h = 0.64 + (paperFiber - 0.5) * 0.10 - peelLine * 0.08;
        rough = 0.58 + peelLine * 0.14;

        // Warm tan papery undertone along fine peel lines
        if (peelLine > 0.02) {
          r = r * (1 - peelLine * 0.28) + 0.72 * (peelLine * 0.28);
          g = g * (1 - peelLine * 0.28) + 0.62 * (peelLine * 0.28);
          b = b * (1 - peelLine * 0.28) + 0.49 * (peelLine * 0.28);
        }
        // Delicate dark bark knot/crevice flecks
        if (subtleScar > 0.01) {
          const micro = fbmT(u, v, 32, 32, 2);
          const sAmt = subtleScar * 0.72;
          r = r * (1 - sAmt) + (0.20 + micro * 0.10) * sAmt;
          g = g * (1 - sAmt) + (0.17 + micro * 0.09) * sAmt;
          b = b * (1 - sAmt) + (0.14 + micro * 0.08) * sAmt;
          h -= sAmt * 0.22;
          rough = Math.max(rough, 0.92);
        }
        // Crisp horizontal dark-brown birch lenticels
        if (lentStrength > 0.01) {
          r = r * (1 - lentStrength) + 0.16 * lentStrength;
          g = g * (1 - lentStrength) + 0.13 * lentStrength;
          b = b * (1 - lentStrength) + 0.10 * lentStrength;
          h -= lentStrength * 0.22;
          rough = Math.max(rough, 0.90);
        }
        shadeR = r; shadeG = g; shadeB = b;
      }
      // Corteza de Palmera / Cocotero Anillada, Fibrosa y con Picaduras (Cocos / Phoenix)
      else if (barkType === 'palm_ringed_bark' || barkType === 'palm_rings') {
        const warpV = (fbmT(u, v, 4, 8, 2) - 0.5) * 0.045;
        const ringPhase = ((v + warpV) * 15.0) % 1.0;
        const scarLine = 1.0 - smoothstep(0.0, 0.15, ringPhase) * (1.0 - smoothstep(0.84, 1.0, ringPhase));

        // Fibras verticales cortas entre anillos
        const vertFiber = fbmT(u, v, 54, 10, 3);
        const shortCrack = smoothstep(0.74, 0.90, fbmT(u, v, 42, 18, 2));

        // Pequeños hoyos/picaduras oscuras características en troncos maduros de cocotero
        const pits = voronoi2D(u + warpV * 0.3, v, 9, 14, 0.85);
        const pitMask = pits.cellId > 0.78 ? (1.0 - smoothstep(0.08, 0.22, pits.d1)) : 0.0;

        // Tono gris-pardo fibroso natural
        const baseR = 0.54 + (vertFiber - 0.5) * 0.16;
        const baseG = 0.49 + (vertFiber - 0.5) * 0.14;
        const baseB = 0.43 + (vertFiber - 0.5) * 0.12;

        const darkFactor = Math.min(0.88, scarLine * 0.42 + shortCrack * 0.35 + pitMask * 0.75);
        shadeR = baseR * (1.0 - darkFactor);
        shadeG = baseG * (1.0 - darkFactor * 1.02);
        shadeB = baseB * (1.0 - darkFactor * 1.05);

        h = (0.68 + (vertFiber - 0.5) * 0.24) * (1.0 - darkFactor * 0.72);
        rough = 0.80 + darkFactor * 0.18;
      }
      // 2. Ámbar Cobre Satinado en Rizos (Prunus serrula — Cerezo Tibetano) — 100% Tileable
      else if (barkType === 'amber_peeling_bark') {
        const warpU = (fbmT(u, v, 5, 7, 3) - 0.5) * 0.10;
        const warpV = (fbmT(u + 0.31, v + 0.19, 5, 7, 3) - 0.5) * 0.09;
        const vor = voronoi2D(u + warpU, v + warpV, 5, 11, 0.84);
        const stripEdge = smoothstep(0.0, 0.16, vor.edge);
        const peelCurl = (1.0 - stripEdge) * smoothstep(0.35, 0.75, vor.cellId);
        const microSilk = fbmT(u, v, 10, 48, 3);
        const lent = smoothstep(0.73, 0.88, tileableNoise(u, v, 5, 42));

        // Rich polished copper-mahogany base
        const toneVar = (vor.cellId - 0.5) * 0.16;
        let r = 0.66 + toneVar + (microSilk - 0.5) * 0.10;
        let g = 0.30 + toneVar * 0.55 + (microSilk - 0.5) * 0.06;
        let b = 0.11 + toneVar * 0.25 + (microSilk - 0.5) * 0.03;
        h = 0.52 + stripEdge * 0.18 + (microSilk - 0.5) * 0.08;
        rough = 0.28 + (1.0 - stripEdge) * 0.25;

        // Golden-amber curled parchment edges
        if (peelCurl > 0.05) {
          r = r * (1 - peelCurl) + 0.90 * peelCurl;
          g = g * (1 - peelCurl) + 0.55 * peelCurl;
          b = b * (1 - peelCurl) + 0.20 * peelCurl;
          h += peelCurl * 0.32;
          rough = rough * (1 - peelCurl) + 0.58 * peelCurl;
        }
        // Dark shadow seam under peeling flap
        const underShadow = (1.0 - smoothstep(0.0, 0.06, vor.edge)) * 0.55;
        r *= (1 - underShadow);
        g *= (1 - underShadow);
        b *= (1 - underShadow);

        // Horizontal copper-brown lenticels
        if (lent > 0.02) {
          r = r * (1 - lent * 0.45) + 0.34 * (lent * 0.45);
          g = g * (1 - lent * 0.45) + 0.16 * (lent * 0.45);
          b = b * (1 - lent * 0.45) + 0.07 * (lent * 0.45);
          rough = Math.max(rough, 0.72);
        }
        shadeR = r; shadeG = g; shadeB = b;
      }
      // 3. Corteza de Papel Deshilachada en Capas (Melaleuca) — 100% Tileable
      else if (barkType === 'paperbark_melaleuca') {
        const warpU = (fbmT(u, v, 5, 3, 3) - 0.5) * 0.09;
        const warpV = (fbmT(u + 0.42, v + 0.21, 5, 3, 3) - 0.5) * 0.08;
        const vor = voronoi2D(u + warpU, v + warpV, 9, 7, 0.86);
        const fiber = fbmT(u, v, 38, 8, 3);
        const fineGrain = fbmT(u, v, 18, 28, 2);
        const layerTier = vor.cellId;
        const edgeFray = 1.0 - smoothstep(0.0, 0.14, vor.edge);

        let r = 0.84 - layerTier * 0.22 + (fiber - 0.5) * 0.12;
        let g = 0.76 - layerTier * 0.24 + (fiber - 0.5) * 0.11;
        let b = 0.63 - layerTier * 0.23 + (fiber - 0.5) * 0.09;
        h = 0.38 + (1.0 - layerTier) * 0.36 + (fiber - 0.5) * 0.14;
        rough = 0.80 + (fineGrain - 0.5) * 0.12;

        // Pale lifted papery edge + thin shadow crevice
        const lift = smoothstep(0.04, 0.14, vor.edge) * edgeFray;
        const seam = 1.0 - smoothstep(0.0, 0.045, vor.edge);
        r = r * (1 - lift * 0.35) + 0.95 * (lift * 0.35);
        g = g * (1 - lift * 0.35) + 0.90 * (lift * 0.35);
        b = b * (1 - lift * 0.35) + 0.79 * (lift * 0.35);
        r *= (1 - seam * 0.42);
        g *= (1 - seam * 0.42);
        b *= (1 - seam * 0.42);
        h = h + lift * 0.18 - seam * 0.22;
        shadeR = r; shadeG = g; shadeB = b;
      }
      // 4. Placas Exfoliantes de Camuflaje Salvia y Crema (Platanus — Alta Densidad)
      else if (barkType === 'exfoliating_plates') {
        const warpU = (fbmT(u, v, 6, 6, 3) - 0.5) * 0.08;
        const warpV = (fbmT(u + 0.37, v + 0.19, 6, 6, 3) - 0.5) * 0.08;
        const vor = voronoi2D(u + warpU, v + warpV, 10, 9, 0.88);
        const micro = fbmT(u, v, 36, 36, 3);
        const edgeBevel = smoothstep(0.0, 0.10, vor.edge);
        const tier = vor.cellId;
        let r: number, g: number, b: number;
        if (tier > 0.64) {
          r = 0.38 + (micro - 0.5) * 0.12;
          g = 0.36 + (micro - 0.5) * 0.11;
          b = 0.31 + (micro - 0.5) * 0.09;
          h = 0.80 + (micro - 0.5) * 0.10;
          rough = 0.88;
        } else if (tier > 0.30) {
          r = 0.78 + (micro - 0.5) * 0.09;
          g = 0.71 + (micro - 0.5) * 0.09;
          b = 0.54 + (micro - 0.5) * 0.08;
          h = 0.52 + (micro - 0.5) * 0.06;
          rough = 0.56;
        } else {
          r = 0.56 + (micro - 0.5) * 0.08;
          g = 0.64 + (micro - 0.5) * 0.08;
          b = 0.49 + (micro - 0.5) * 0.07;
          h = 0.32 + (micro - 0.5) * 0.05;
          rough = 0.44;
        }
        const seamShadow = (1.0 - edgeBevel) * 0.45;
        r *= 1 - seamShadow;
        g *= 1 - seamShadow;
        b *= 1 - seamShadow;
        h -= (1.0 - edgeBevel) * 0.24;
        shadeR = r; shadeG = g; shadeB = b;
      }
      // 5. Mosaico de Placas Marfil y Ocre (Pinus bungeana — Alta Densidad)
      else if (barkType === 'bungeana_white_camouflage') {
        const warpU = (fbmT(u, v, 6, 6, 3) - 0.5) * 0.08;
        const warpV = (fbmT(u + 0.31, v + 0.61, 6, 6, 3) - 0.5) * 0.08;
        const vor = voronoi2D(u + warpU, v + warpV, 11, 9, 0.86);
        const micro = fbmT(u, v, 34, 34, 2);
        const edgeBevel = smoothstep(0.0, 0.09, vor.edge);
        const tier = vor.cellId;

        let r: number, g: number, b: number;
        if (tier > 0.68) {
          r = 0.91 + (micro - 0.5) * 0.06;
          g = 0.90 + (micro - 0.5) * 0.06;
          b = 0.85 + (micro - 0.5) * 0.06;
          h = 0.68; rough = 0.52;
        } else if (tier > 0.40) {
          r = 0.80 + (micro - 0.5) * 0.07;
          g = 0.74 + (micro - 0.5) * 0.07;
          b = 0.60 + (micro - 0.5) * 0.06;
          h = 0.56; rough = 0.60;
        } else if (tier > 0.18) {
          r = 0.64 + (micro - 0.5) * 0.08;
          g = 0.54 + (micro - 0.5) * 0.07;
          b = 0.41 + (micro - 0.5) * 0.06;
          h = 0.48; rough = 0.68;
        } else {
          r = 0.56 + (micro - 0.5) * 0.07;
          g = 0.59 + (micro - 0.5) * 0.07;
          b = 0.51 + (micro - 0.5) * 0.06;
          h = 0.40; rough = 0.66;
        }

        const seamShadow = (1.0 - edgeBevel) * 0.38;
        r *= (1 - seamShadow);
        g *= (1 - seamShadow);
        b *= (1 - seamShadow);
        h -= (1.0 - edgeBevel) * 0.18;
        shadeR = r; shadeG = g; shadeB = b;
      }
      // 6. Placas Poligonales Alargadas Multitono (Pinus pinea / Ponderosa) — Grietas Profundas + Terracota + Ceniza
      else if (barkType === 'plated_conifer' || barkType === 'pine_plates') {
        const warpU = (fbmT(u, v, 4, 3, 3) - 0.5) * 0.085;
        const warpV = (fbmT(u + 0.27, v + 0.49, 4, 3, 3) - 0.5) * 0.065;
        // Elongated vertical tortoise-shell puzzle plates (~2.5x taller than wide)
        const vor = voronoi2D(u + warpU, v + warpV, 6, 3, 0.90);
        const subVor = voronoi2D(u + warpU * 0.7, v + warpV * 0.7, 12, 6, 0.88);
        const plateGrain = fbmT(u, v, 36, 10, 3);
        const flakeMicro = fbmT(u, v, 56, 56, 2);

        const crackMask = 1.0 - smoothstep(0.012, 0.095, vor.edge);
        const subCrack = (1.0 - smoothstep(0.010, 0.055, subVor.edge)) * 0.44;
        const totalCrack = Math.min(1.0, crackMask + subCrack);

        // Alternate between weathered ash-grey outer crust and warm exposed terracotta-cinnamon slab faces
        const slabMix = smoothstep(0.28, 0.74, vor.cellId * 0.65 + subVor.cellId * 0.35);
        const rimAsh = (1.0 - smoothstep(0.07, 0.21, vor.edge)) * 0.52;
        const ashWeight = Math.min(1.0, (1.0 - slabMix) * 0.72 + rimAsh);

        const terraR = 0.76 + (vor.cellId - 0.5) * 0.14 + (plateGrain - 0.5) * 0.14;
        const terraG = 0.43 + (vor.cellId - 0.5) * 0.10 + (plateGrain - 0.5) * 0.10;
        const terraB = 0.24 + (vor.cellId - 0.5) * 0.07 + (plateGrain - 0.5) * 0.07;

        const ashR = 0.56 + (flakeMicro - 0.5) * 0.12;
        const ashG = 0.50 + (flakeMicro - 0.5) * 0.11;
        const ashB = 0.45 + (flakeMicro - 0.5) * 0.10;

        const plateR = terraR * (1 - ashWeight) + ashR * ashWeight;
        const plateG = terraG * (1 - ashWeight) + ashG * ashWeight;
        const plateB = terraB * (1 - ashWeight) + ashB * ashWeight;

        const crevR = 0.065 + flakeMicro * 0.03;
        const crevG = 0.045 + flakeMicro * 0.025;
        const crevB = 0.038 + flakeMicro * 0.02;

        shadeR = plateR * (1 - totalCrack) + crevR * totalCrack;
        shadeG = plateG * (1 - totalCrack) + crevG * totalCrack;
        shadeB = plateB * (1 - totalCrack) + crevB * totalCrack;

        // Crisp flat-topped stepped armor slabs with deep vertical fissures
        const plateau = smoothstep(0.02, 0.14, vor.edge);
        const terraceStep = 0.68 + subVor.cellId * 0.26 - subCrack * 0.22;
        h = Math.max(0.03, (0.14 + plateau * 0.74 * terraceStep + (plateGrain - 0.5) * 0.14) * (1 - crackMask * 0.88));
        rough = 0.64 + ashWeight * 0.20 + totalCrack * 0.30;
      }
      // Original pine bark style with elongated, chipped scales and fractal grain
      else if (barkType === 'pinus_rugged_scales') {
        const warpU = (fbmT(u, v, 4, 3, 3) - 0.5) * 0.065;
        const warpV = (fbmT(u + 0.29, v + 0.47, 4, 2, 3) - 0.5) * 0.026;
        const plates = voronoi2D(u + warpU, v + warpV, 8, 3, 0.86);
        const flakes = voronoi2D(u + warpU * 0.48 + 0.17, v + warpV * 0.48, 16, 6, 0.83);
        const fibers = ridgeFbmT(u + warpU * 0.2, v, 52, 9, 3);
        const micro = fbmT(u, v, 58, 58, 2);

        const plateCrack = 1 - smoothstep(0.018, 0.12, plates.edge);
        const flakeCrack = (1 - smoothstep(0.014, 0.065, flakes.edge)) * 0.24;
        const fissure = Math.min(1, plateCrack + flakeCrack);
        const plateau = smoothstep(0.018, 0.16, plates.edge);
        const chippedFace = smoothstep(0.34, 0.76, flakes.cellId * 0.66 + fibers * 0.34);
        const weatheredRidge = smoothstep(0.62, 0.88, plates.cellId * 0.58 + fibers * 0.42);

        const grain = (fibers - 0.5) * 0.095 + (micro - 0.5) * 0.065;
        const baseR = 0.36 + plates.cellId * 0.14 + grain + chippedFace * 0.045;
        const baseG = 0.29 + plates.cellId * 0.13 + grain * 0.88 + chippedFace * 0.035;
        const baseB = 0.22 + plates.cellId * 0.11 + grain * 0.72 + chippedFace * 0.025;
        const ridgeR = baseR * (1 - weatheredRidge * 0.34) + 0.64 * weatheredRidge * 0.34;
        const ridgeG = baseG * (1 - weatheredRidge * 0.34) + 0.53 * weatheredRidge * 0.34;
        const ridgeB = baseB * (1 - weatheredRidge * 0.34) + 0.43 * weatheredRidge * 0.34;

        shadeR = ridgeR * (1 - fissure * 0.72) + 0.12 * fissure;
        shadeG = ridgeG * (1 - fissure * 0.72) + 0.075 * fissure;
        shadeB = ridgeB * (1 - fissure * 0.72) + 0.05 * fissure;
        h = Math.max(
          0.035,
          Math.min(1, (0.18 + plateau * 0.48 + flakes.edge * 0.12 + grain * 0.24) * (1 - plateCrack * 0.62))
        );
        rough = 0.88 + fissure * 0.08 + micro * 0.02;
      }
      // 7. Pino Silvestre con Placas Grises y Escamas Ámbar-Salmón Vivas (Pinus sylvestris)
      else if (barkType === 'orange_fissure_pine' || barkType === 'volcanic_magma_crust') {
        const warpU = (fbmT(u, v, 4, 3, 3) - 0.5) * 0.08;
        const warpV = (fbmT(u + 0.39, v + 0.14, 4, 3, 3) - 0.5) * 0.065;
        const vor = voronoi2D(u + warpU, v + warpV, 7, 3, 0.88);
        const subVor = voronoi2D(u + warpU * 0.6, v + warpV * 0.6, 14, 6, 0.85);
        const grain = fbmT(u, v, 36, 12, 3);

        const deepFissure = 1.0 - smoothstep(0.015, 0.10, vor.edge);
        const flakeReveal = smoothstep(0.32, 0.76, vor.cellId * 0.55 + subVor.cellId * 0.45);

        const outerR = 0.42 + (grain - 0.5) * 0.12;
        const outerG = 0.35 + (grain - 0.5) * 0.10;
        const outerB = 0.30 + (grain - 0.5) * 0.08;

        const innerR = 0.84 + (grain - 0.5) * 0.12;
        const innerG = 0.43 + (grain - 0.5) * 0.09;
        const innerB = 0.20 + (grain - 0.5) * 0.05;

        const baseR = outerR * (1 - flakeReveal) + innerR * flakeReveal;
        const baseG = outerG * (1 - flakeReveal) + innerG * flakeReveal;
        const baseB = outerB * (1 - flakeReveal) + innerB * flakeReveal;

        shadeR = baseR * (1 - deepFissure * 0.80) + 0.08 * deepFissure;
        shadeG = baseG * (1 - deepFissure * 0.80) + 0.05 * deepFissure;
        shadeB = baseB * (1 - deepFissure * 0.80) + 0.04 * deepFissure;

        const plateau = smoothstep(0.02, 0.15, vor.edge);
        h = Math.max(0.04, (0.16 + plateau * 0.72 + (grain - 0.5) * 0.14) * (1 - deepFissure * 0.84));
        rough = 0.82 * (1 - flakeReveal * 0.24) + deepFissure * 0.14;
      }
      // 8. Fisuras Monumentales Hiper-Surcadas de Roble (Quercus) — Organic Branching Furrows
      else if (barkType === 'deep_fissured' || barkType === 'fissured') {
        const warpU = fbmT(u, v, 4, 2, 3) * 0.22;
        const warpV = fbmT(u + 0.23, v + 0.51, 4, 2, 3) * 0.12;
        const furrow1 = ridgeFbmT(u + warpU * 0.45, v + warpV * 0.45, 11, 3, 4);
        const furrow2 = ridgeFbmT(u + warpU * 0.35 + 0.37, v + 0.12, 22, 6, 3);
        const fineGrain = fbmT(u, v, 42, 16, 2);

        const combinedH = furrow1 * 0.68 + furrow2 * 0.22 + fineGrain * 0.10;
        h = Math.max(0.05, Math.min(1.0, combinedH));

        const crevice = 1.0 - smoothstep(0.18, 0.48, combinedH);
        const crest = smoothstep(0.64, 0.88, combinedH);

        // Authentic weathered oak bark: deep umber crevices, warm brown-grey ridges, silver-ash weathered crests
        let r = 0.34 + combinedH * 0.22 + (fineGrain - 0.5) * 0.08;
        let g = 0.27 + combinedH * 0.20 + (fineGrain - 0.5) * 0.07;
        let b = 0.21 + combinedH * 0.17 + (fineGrain - 0.5) * 0.06;

        r = r * (1 - crevice * 0.70) + 0.08 * (crevice * 0.70);
        g = g * (1 - crevice * 0.70) + 0.06 * (crevice * 0.70);
        b = b * (1 - crevice * 0.70) + 0.05 * (crevice * 0.70);

        // Weathered silvery-grey ridge tops
        r = r * (1 - crest * 0.45) + 0.56 * (crest * 0.45);
        g = g * (1 - crest * 0.45) + 0.53 * (crest * 0.45);
        b = b * (1 - crest * 0.45) + 0.48 * (crest * 0.45);

        shadeR = r; shadeG = g; shadeB = b;
        rough = 0.84 + crevice * 0.14;
      }
      // 9. Corcho y Crestas en Bloques Rugosos (Alcornoque — Quercus suber — Alta Densidad)
      else if (barkType === 'ancient_crag_oak' || barkType === 'cork_oak_quercus' || barkType === 'armored_scale_bark') {
        const warpU = (fbmT(u, v, 6, 5, 3) - 0.5) * 0.075;
        const warpV = (fbmT(u + 0.41, v + 0.27, 6, 5, 3) - 0.5) * 0.07;
        const vor = voronoi2D(u + warpU, v + warpV, 12, 10, 0.86);
        const ridge = ridgeFbmT(u + warpU * 0.4, v + warpV * 0.4, 16, 6, 3);
        const pores = fbmT(u, v, 52, 52, 2);

        const crack = 1.0 - smoothstep(0.025, 0.15, vor.edge);
        const blockH = smoothstep(0.03, 0.26, vor.edge) * (0.65 + ridge * 0.35);
        h = Math.max(0.06, blockH * 0.82 + pores * 0.16 - crack * 0.45);

        const bVar = (vor.cellId - 0.5) * 0.14;
        const corkR = 0.54 + bVar + (pores - 0.5) * 0.12;
        const corkG = 0.46 + bVar * 0.88 + (pores - 0.5) * 0.10;
        const corkB = 0.37 + bVar * 0.78 + (pores - 0.5) * 0.08;

        shadeR = corkR * (1 - crack * 0.76) + 0.09 * (crack * 0.76);
        shadeG = corkG * (1 - crack * 0.76) + 0.07 * (crack * 0.76);
        shadeB = corkB * (1 - crack * 0.76) + 0.05 * (crack * 0.76);
        rough = 0.92 + crack * 0.06;
      }
      // 10b. Corteza Milenaria de Ahuehuete / Árbol del Tule (Taxodium mucronatum)
      // — 100% Tileable. Built with Substance Designer / Blender procedural principles:
      //   • Elongated vertical bark strips (Tile Generator style) with per-strip random height & bevel tilt
      //   • Gentle low-frequency Directional Warp (taut vertical fibres, no curly-noodle distortion)
      //   • Wood knots with Vector Warp flow pushing adjacent bark fibres around the knot + polar rings
      //   • Edge breakup / chipping (Slope Blur emulation) + fine dry wood micro-grain
      //   • Photo-matched Gradient Map: weathered ash-silver crests, warm ochre inner fibres, deep umber crevices
      else if (barkType === 'tule_ancient_cypress') {
        // 1. Wood Knots (2 staggered tileable knots) + Vector Warp pushing bark fibres around them
        let knotWarpU = 0;
        let knotBulge = 0;
        let knotRings = 0;
        const knots = [
          { ku: 0.28, kv: 0.34, rx: 0.085, ry: 0.14 },
          { ku: 0.76, kv: 0.72, rx: 0.070, ry: 0.12 },
        ];
        for (let k = 0; k < knots.length; k++) {
          let du = u - knots[k].ku;
          let dv = v - knots[k].kv;
          if (du > 0.5) du -= 1.0;
          if (du < -0.5) du += 1.0;
          if (dv > 0.5) dv -= 1.0;
          if (dv < -0.5) dv += 1.0;
          const nx = du / knots[k].rx;
          const ny = dv / knots[k].ry;
          const dist2 = nx * nx + ny * ny;
          if (dist2 < 4.5) {
            const gauss = Math.exp(-dist2 * 0.95);
            // Vector Warp: push vertical fibres outward around the knot center
            knotWarpU += -nx * gauss * 0.036;
            knotBulge += gauss * 0.22;
            const rPolar = Math.sqrt(dist2);
            const ringWave = 0.5 + 0.5 * Math.sin(rPolar * 18.0 + (fbmT(u, v, 8, 8, 2) - 0.5) * 2.2);
            knotRings += ringWave * Math.exp(-dist2 * 2.4) * 0.42;
          }
        }

        // 2. Gentle low-frequency Directional Warp (keeps fibres taut and vertical, never squiggly)
        const dirWarpU = (fbmT(u, v, 3, 2, 3) - 0.5) * 0.038 + knotWarpU;
        const edgeChipWarp = (fbmT(u + 0.29, v + 0.61, 16, 6, 2) - 0.5) * 0.010;
        const uW = u + dirWarpU + edgeChipWarp;

        // 3. Elongated vertical bark strips (Tile Generator: 22 columns in X, staggered in Y)
        //    with per-strip Flood-Fill-style random height, bevel tilt, and peeled strip ends
        const stripCols = 22;
        const uStrip = ((uW * stripCols) % stripCols + stripCols) % stripCols;
        const colIdx = Math.floor(uStrip);
        const colFrac = uStrip - colIdx;
        // Deterministic per-column hashes (tileable across colIdx 0..stripCols-1)
        const colHash1 = Math.abs(Math.sin(colIdx * 127.1 + 31.7) * 43758.5453) % 1;
        const colHash2 = Math.abs(Math.sin(colIdx * 269.5 + 183.3) * 43758.5453) % 1;
        const colTilt = (colHash2 - 0.5) * 0.35;

        // Staggered vertical strip segments (2..3 long strips per column with sharp peeled ends)
        const vSegs = 2;
        const vOff = (v * vSegs + colHash1 * 1.7) % vSegs;
        const segIdx = Math.floor(vOff);
        const segFrac = vOff - segIdx;
        const stripRandH = Math.abs(Math.sin((colIdx * 19.3 + segIdx * 73.1) * 43.7) * 9157.3) % 1;

        // Cross-section profile of each bark ribbon: sharp vertical fissure at edges + subtle bevel tilt
        const edgeDist = Math.min(colFrac, 1.0 - colFrac);
        const stripProfile = smoothstep(0.02, 0.22, edgeDist) * (0.78 + colTilt * (colFrac - 0.5));
        // Peeled horizontal/diagonal tear at the bottom of each vertical strip
        const peelCut = smoothstep(0.0, 0.08, segFrac) * smoothstep(1.0, 0.90, segFrac);
        const primaryStrip = stripProfile * (0.58 + stripRandH * 0.42) * (0.72 + peelCut * 0.28);

        // 4. Secondary overlapping shredded fibrous cords + Slope-Blur edge chipping
        const macroFissures = ridgeFbmT(uW, v, 8, 1, 3);
        const fineFibres = ridgeFbmT(uW + 0.07, v, 44, 2, 3);
        const microGrain = fbmT(uW, v, 96, 6, 2);
        const chipMask = fbmT(u + 0.43, v + 0.17, 24, 14, 2);
        const edgeBreakup = (1.0 - smoothstep(0.35, 0.72, chipMask)) * (1.0 - edgeDist * 1.6) * 0.18;

        const rawH =
          primaryStrip * 0.46 +
          macroFissures * 0.26 +
          fineFibres * 0.20 +
          microGrain * 0.08 +
          knotBulge +
          knotRings * 0.35 -
          Math.max(0, edgeBreakup);
        h = Math.max(0.03, Math.min(1.0, rawH));

        // 5. Photo-matched Gradient Map with domain-warped organic tonal variation (zero repeating light dots)
        const deepCrevice = 1.0 - smoothstep(0.14, 0.44, primaryStrip * 0.55 + macroFissures * 0.45);
        const patchWarpV = (fbmT(u, v, 4, 4, 2) - 0.5) * 0.24;
        const ochreZone = smoothstep(0.34, 0.74, fbmT(uW + 0.19, v + patchWarpV + 0.51, 2, 2, 3));
        const silverRidge = smoothstep(0.52, 0.86, h) * (0.65 + 0.35 * fbmT(uW + 0.41, v + patchWarpV, 3, 2, 2)) * (1.0 - ochreZone * 0.42);
        const subtleMoss = smoothstep(0.68, 0.88, fbmT(u + 0.61, v + 0.23, 6, 6, 3)) * deepCrevice * 0.32;
        const grainVar = (microGrain - 0.5) * 0.08 + (stripRandH - 0.5) * 0.05;

        // Warm luminous cinnamon-earth mid-tone bark (#8a694e)
        let r = 0.56 + grainVar;
        let g = 0.43 + grainVar * 0.88;
        let b = 0.32 + grainVar * 0.76;

        // Warm golden-ochre / cinnamon exposed inner fibrous wood
        const ochreAmt = ochreZone * (1.0 - deepCrevice * 0.65) * 0.55;
        r = r * (1 - ochreAmt) + 0.67 * ochreAmt;
        g = g * (1 - ochreAmt) + 0.51 * ochreAmt;
        b = b * (1 - ochreAmt) + 0.35 * ochreAmt;

        // Warm light beige-wood outer crests (#b8a692 .. #c4b3a0)
        const silverAmt = silverRidge * 0.78;
        r = r * (1 - silverAmt) + 0.75 * silverAmt;
        g = g * (1 - silverAmt) + 0.68 * silverAmt;
        b = b * (1 - silverAmt) + 0.60 * silverAmt;

        // Lighter exposed wood tone on knot rings
        if (knotRings > 0.02) {
          const kAmt = Math.min(0.6, knotRings * 0.85);
          r = r * (1 - kAmt) + 0.62 * kAmt;
          g = g * (1 - kAmt) + 0.48 * kAmt;
          b = b * (1 - kAmt) + 0.34 * kAmt;
        }

        // Warm dark reddish-brown crevices (#47281c, never cold black)
        const crevAmt = deepCrevice * 0.58;
        r = r * (1 - crevAmt) + 0.30 * crevAmt;
        g = g * (1 - crevAmt) + 0.18 * crevAmt;
        b = b * (1 - crevAmt) + 0.12 * crevAmt;

        // Subtle cavity moss in deepest damp fissures
        if (subtleMoss > 0.01) {
          r = r * (1 - subtleMoss) + 0.24 * subtleMoss;
          g = g * (1 - subtleMoss) + 0.34 * subtleMoss;
          b = b * (1 - subtleMoss) + 0.17 * subtleMoss;
        }

        shadeR = r;
        shadeG = g;
        shadeB = b;
        // High matte roughness (0.84 on weathered silver ridges .. 0.97 in crevices)
        rough = 0.84 + deepCrevice * 0.12 + subtleMoss * 0.04;
      }
      // 10. Madera de Cedro y Ciprés en Tiras Fibrilares (Thuja / Sequoia) — 100% Tileable
      else if (barkType === 'stringybark_cedar' || barkType === 'fibrous_redwood') {
        const warpU = (fbmT(u, v, 5, 3, 3) - 0.5) * 0.07;
        const longFiber = ridgeFbmT(u + warpU, v, 24, 4, 4);
        const subFiber = fbmT(u + warpU, v, 56, 8, 2);
        const stripH = longFiber * 0.72 + subFiber * 0.28;
        h = Math.max(0.08, Math.min(1.0, stripH));

        const tear = 1.0 - smoothstep(0.20, 0.46, longFiber);
        let r = 0.56 + stripH * 0.24;
        let g = 0.31 + stripH * 0.16;
        let b = 0.19 + stripH * 0.11;

        r = r * (1 - tear * 0.65) + 0.14 * (tear * 0.65);
        g = g * (1 - tear * 0.65) + 0.08 * (tear * 0.65);
        b = b * (1 - tear * 0.65) + 0.05 * (tear * 0.65);

        shadeR = r; shadeG = g; shadeB = b;
        rough = 0.85 + tear * 0.12;
      }
      // 11. Vetas Retorcidas de Sabina y Tejo Centenario (Juniperus / Olivo) — 100% Tileable
      else if (
        barkType === 'twisted_juniper_fibers' ||
        barkType === 'gnarled_olive_burl' ||
        barkType === 'strangler_vine_lattice' ||
        barkType === 'braided_fibrous_bark'
      ) {
        const spiralShift = v * 1.0 + (fbmT(u, v, 4, 4, 3) - 0.5) * 0.12;
        const cords = ridgeFbmT(u + spiralShift, v, 14, 4, 4);
        const fineGrain = fbmT(u + spiralShift, v, 40, 10, 2);
        h = Math.max(0.08, Math.min(1.0, cords * 0.76 + fineGrain * 0.24));

        const groove = 1.0 - smoothstep(0.22, 0.50, cords);
        const bleach = smoothstep(0.62, 0.86, cords);
        let r = 0.48 + h * 0.22;
        let g = 0.37 + h * 0.19;
        let b = 0.27 + h * 0.15;

        r = r * (1 - bleach * 0.45) + 0.68 * (bleach * 0.45);
        g = g * (1 - bleach * 0.45) + 0.64 * (bleach * 0.45);
        b = b * (1 - bleach * 0.45) + 0.58 * (bleach * 0.45);

        r *= (1 - groove * 0.62);
        g *= (1 - groove * 0.62);
        b *= (1 - groove * 0.62);
        shadeR = r; shadeG = g; shadeB = b;
        rough = 0.78 + groove * 0.18;
      }
      // 11b. Corteza de Ficus / Moreton Bay (piel granulada beige-cálida con tensión longitudinal)
      else if (barkType === 'ficus_elephant_bark') {
        const warpU = (fbmT(u, v, 6, 6, 2) - 0.5) * 0.04;
        const warpV = (fbmT(u + 0.3, v + 0.2, 6, 6, 2) - 0.5) * 0.04;
        // Micro-granulado fino tipo piel de elefante + vetas verticales de tensión
        const fineGrain = fbmT(u + warpU, v + warpV, 48, 48, 3);
        const tensionRidges = ridgeFbmT(u + warpU * 0.5, v, 18, 4, 3);
        const lichenPatch = fbmT(u, v, 8, 8, 2);

        // Paleta cálida luminosa (#b8a187 -> #857058) igual que la foto real
        const tone = fineGrain * 0.65 + tensionRidges * 0.35;
        shadeR = 0.54 + tone * 0.24 - (lichenPatch > 0.68 ? 0.06 : 0);
        shadeG = 0.47 + tone * 0.21 + (lichenPatch > 0.68 ? 0.02 : 0);
        shadeB = 0.38 + tone * 0.17 - (lichenPatch > 0.68 ? 0.05 : 0);

        h = 0.45 + fineGrain * 0.30 + tensionRidges * 0.25;
        rough = 0.76 - tensionRidges * 0.12;
      }
      // 12. Haya Gris Satinada con Liquen Dorado (Fagus sylvatica + Xanthoria) — 100% Tileable
      else if (barkType === 'smooth_beech_lichen') {
        const horizRings = (tileableNoise(u, v, 3, 28) - 0.5) * 0.06;
        const microWood = (fbmT(u, v, 32, 32, 3) - 0.5) * 0.07;
        const warpL = (fbmT(u, v, 6, 6, 3) - 0.5) * 0.12;
        const lDist = fbmT(u + warpL + 0.23, v + warpL + 0.47, 8, 8, 4);
        const lichenMask = smoothstep(0.64, 0.78, lDist);
        const lichenCenter = smoothstep(0.74, 0.88, lDist);

        let r = 0.52 + horizRings + microWood;
        let g = 0.54 + horizRings + microWood;
        let b = 0.55 + horizRings + microWood;
        h = 0.54 + microWood + horizRings * 0.5;
        rough = 0.46;

        if (lichenMask > 0.01) {
          const crinkle = (fbmT(u, v, 46, 46, 2) - 0.5) * 0.10;
          const goldR = 0.76 - lichenCenter * 0.10 + crinkle;
          const goldG = 0.64 - lichenCenter * 0.14 + crinkle * 0.8;
          const goldB = 0.24 + lichenCenter * 0.04;

          r = r * (1 - lichenMask) + goldR * lichenMask;
          g = g * (1 - lichenMask) + goldG * lichenMask;
          b = b * (1 - lichenMask) + goldB * lichenMask;
          h += lichenMask * 0.22 + crinkle * 0.08;
          rough = rough * (1 - lichenMask) + 0.88 * lichenMask;
        }
        shadeR = r; shadeG = g; shadeB = b;
      }
      // 12b. Corteza Lisa Satinada de Fresno / Moringa / Arce Joven (sin manchas amarillas de liquen)
      else if (barkType === 'smooth_ash' || barkType === 'bamboo_culm') {
        const horizRings = (tileableNoise(u, v, 2, 24) - 0.5) * 0.05;
        const microWood = (fbmT(u, v, 28, 36, 3) - 0.5) * 0.07;
        const fineFurrows = (ridgeFbmT(u, v, 10, 3, 2) - 0.5) * 0.06;
        const isCulmNode = barkType === 'bamboo_culm' ? smoothstep(0.92, 0.99, Math.abs(Math.sin(v * Math.PI * 3.0))) : 0;

        let r = 0.72 + horizRings + microWood + fineFurrows * 0.6 - isCulmNode * 0.14;
        let g = 0.70 + horizRings + microWood + fineFurrows * 0.6 - isCulmNode * 0.12;
        let b = 0.67 + horizRings + microWood + fineFurrows * 0.5 - isCulmNode * 0.14;
        h = 0.52 + microWood + fineFurrows * 0.4 + isCulmNode * 0.22;
        rough = 0.48 + (barkType === 'bamboo_culm' ? -0.14 : 0.08);
        shadeR = r; shadeG = g; shadeB = b;
      }
      // 13. Corteza Tapizada de Liquen Verde-Amarillo Intenso — 100% Tileable
      else if (barkType === 'lichen_crust_stone') {
        const warpL = (fbmT(u, v, 7, 7, 3) - 0.5) * 0.10;
        const lichenCluster = fbmT(u + warpL, v + warpL, 9, 9, 4);
        const barkRidge = ridgeFbmT(u, v, 14, 4, 3);
        const crustH = fbmT(u, v, 44, 44, 2) * 0.18;
        const lichenMask = smoothstep(0.42, 0.62, lichenCluster);

        const barkR = 0.24 + barkRidge * 0.16;
        const barkG = 0.22 + barkRidge * 0.14;
        const barkB = 0.19 + barkRidge * 0.12;

        const lTone = smoothstep(0.42, 0.85, lichenCluster);
        const lR = 0.60 + lTone * 0.26 + (crustH - 0.09);
        const lG = 0.76 + lTone * 0.16 + (crustH - 0.09);
        const lB = 0.24 + lTone * 0.12;

        shadeR = barkR * (1 - lichenMask) + lR * lichenMask;
        shadeG = barkG * (1 - lichenMask) + lG * lichenMask;
        shadeB = barkB * (1 - lichenMask) + lB * lichenMask;
        h = (0.35 + barkRidge * 0.30) * (1 - lichenMask) + (0.64 + crustH) * lichenMask;
        rough = 0.88 + lichenMask * 0.09;
      }
      // 14. Eucalipto Arcoíris Multicolor (Eucalyptus deglupta) — 100% Tileable
      else if (barkType === 'eucalyptus_rainbow') {
        const warpU = (fbmT(u, v, 4, 2, 3) - 0.5) * 0.10;
        const vor = voronoi2D(u + warpU, v, 10, 4, 0.82);
        const micro = (fbmT(u, v, 24, 12, 2) - 0.5) * 0.08;
        const t = vor.cellId;
        const seam = 1.0 - smoothstep(0.0, 0.08, vor.edge);

        let r: number, g: number, b: number;
        if (t < 0.22) {
          r = 0.24; g = 0.62; b = 0.34;
        } else if (t < 0.44) {
          r = 0.78; g = 0.46; b = 0.22;
        } else if (t < 0.64) {
          r = 0.56; g = 0.26; b = 0.34;
        } else if (t < 0.82) {
          r = 0.30; g = 0.46; b = 0.54;
        } else {
          r = 0.62; g = 0.58; b = 0.50;
        }
        shadeR = (r + micro) * (1 - seam * 0.35);
        shadeG = (g + micro) * (1 - seam * 0.35);
        shadeB = (b + micro) * (1 - seam * 0.35);
        h = 0.50 + smoothstep(0.0, 0.14, vor.edge) * 0.26 + micro;
        rough = 0.48 + seam * 0.28;
      }
      // 15. Madera Envejecida con Musgo Briófito Terciopelo — 100% Tileable
      else if (barkType === 'mossy_deadwood') {
        const warpU = (fbmT(u, v, 5, 3, 3) - 0.5) * 0.08;
        const woodRidge = ridgeFbmT(u + warpU, v, 14, 4, 4);
        const fineGrain = fbmT(u, v, 38, 38, 2);
        const mossPatch = fbmT(u + 0.32, v + 0.17, 8, 8, 4) * 0.72 + fineGrain * 0.28;
        const creviceBias = 1.0 - smoothstep(0.25, 0.68, woodRidge);
        const mossMask = smoothstep(0.46, 0.66, mossPatch + creviceBias * 0.22);

        const woodR = 0.26 + woodRidge * 0.24;
        const woodG = 0.22 + woodRidge * 0.20;
        const woodB = 0.18 + woodRidge * 0.16;

        const mossTone = smoothstep(0.48, 0.82, mossPatch);
        const mossR = 0.16 + mossTone * 0.22;
        const mossG = 0.34 + mossTone * 0.30;
        const mossB = 0.10 + mossTone * 0.08;

        shadeR = woodR * (1 - mossMask) + mossR * mossMask;
        shadeG = woodG * (1 - mossMask) + mossG * mossMask;
        shadeB = woodB * (1 - mossMask) + mossB * mossMask;
        h = (0.20 + woodRidge * 0.56) * (1 - mossMask) + (0.62 + fineGrain * 0.26) * mossMask;
        rough = 0.86 * (1 - mossMask) + 0.97 * mossMask;
      }
      // 16. Palo Borracho con Espinas Cónicas (Ceiba speciosa) — 100% Tileable
      else if (barkType === 'ceiba_spiny_bark' || barkType === 'dragon_scales_cycad' || barkType === 'cactus_ribs') {
        const striations = (ridgeFbmT(u, v, 26, 4, 3) - 0.5) * 0.12;
        const vor = voronoi2D(u, v, 10, 12, 0.72);
        const spineRadius = 0.28;
        const isSpine = vor.d1 < spineRadius && vor.cellId > 0.28;

        if (isSpine) {
          const cone = Math.pow(1.0 - vor.d1 / spineRadius, 1.5);
          h = 0.44 + cone * 0.54;
          shadeR = 0.42 + cone * 0.26;
          shadeG = 0.37 + cone * 0.22;
          shadeB = 0.30 + cone * 0.16;
          rough = 0.84;
        } else {
          const micro = (fbmT(u, v, 30, 16, 2) - 0.5) * 0.08;
          h = 0.44 + striations * 0.4;
          shadeR = 0.30 + striations * 0.5 + micro;
          shadeG = 0.46 + striations * 0.7 + micro;
          shadeB = 0.28 + striations * 0.4 + micro;
          rough = 0.54;
        }
      }
      // Fallback: Madera Fibrosa Natural — 100% Tileable
      else {
        const woodRidge = ridgeFbmT(u, v, 16, 4, 4);
        const fine = fbmT(u, v, 34, 14, 2);
        h = Math.max(0.08, Math.min(1.0, woodRidge * 0.78 + fine * 0.22));
        shadeR = 0.34 + h * 0.26;
        shadeG = 0.25 + h * 0.20;
        shadeB = 0.18 + h * 0.14;
        rough = 0.88;
      }

      const idx = y * size + x;
      heightField[idx] = h;

      // Bake subtle physical crevice Ambient Occlusion into albedo so plate edges & fissures have real depth
      const creviceAO =
        barkType === 'tule_ancient_cypress'
          ? 0.74 + 0.26 * smoothstep(0.06, 0.58, h)
          : 0.74 + 0.26 * smoothstep(0.08, 0.50, h);
      const pIdx = idx * 4;
      albedoData.data[pIdx] = Math.max(0, Math.min(255, Math.round(shadeR * creviceAO * 255)));
      albedoData.data[pIdx + 1] = Math.max(0, Math.min(255, Math.round(shadeG * creviceAO * 255)));
      albedoData.data[pIdx + 2] = Math.max(0, Math.min(255, Math.round(shadeB * creviceAO * 255)));
      albedoData.data[pIdx + 3] = 255;

      const rVal = Math.max(0, Math.min(255, Math.round(rough * 255)));
      roughData.data[pIdx] = rVal;
      roughData.data[pIdx + 1] = rVal;
      roughData.data[pIdx + 2] = rVal;
      roughData.data[pIdx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);

  // Derive crisp Tangent-Space Normal Map via full 3x3 Sobel filter + Displacement Height Map
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const normalCtx = normalCanvas.getContext('2d')!;
  const normalData = normalCtx.createImageData(size, size);

  const dispCanvas = document.createElement('canvas');
  dispCanvas.width = size;
  dispCanvas.height = size;
  const dispCtx = dispCanvas.getContext('2d')!;
  const dispData = dispCtx.createImageData(size, size);
  const aoMapCanvas = document.createElement('canvas');
  aoMapCanvas.width = size;
  aoMapCanvas.height = size;
  const aoMapCtx = aoMapCanvas.getContext('2d')!;
  const aoMapData = aoMapCtx.createImageData(size, size);

  const isTuleAncientNorm = barkType === 'tule_ancient_cypress';
  const isPineScaleNorm = barkType === 'pinus_rugged_scales';
  const strength = isTuleAncientNorm ? 2.4 : isPineScaleNorm ? 3.0 : 5.2;
  const anisoY = isTuleAncientNorm ? 0.32 : isPineScaleNorm ? 0.65 : 1.0;

  for (let y = 0; y < size; y++) {
    const yPrev = (y - 1 + size) % size;
    const yNext = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xPrev = (x - 1 + size) % size;
      const xNext = (x + 1) % size;

      const tl = heightField[yPrev * size + xPrev];
      const t  = heightField[yPrev * size + x];
      const tr = heightField[yPrev * size + xNext];
      const l  = heightField[y * size + xPrev];
      const c  = heightField[y * size + x];
      const r  = heightField[y * size + xNext];
      const bl = heightField[yNext * size + xPrev];
      const b  = heightField[yNext * size + x];
      const br = heightField[yNext * size + xNext];

      // Full 3x3 Sobel derivatives
      const dx = ((tl + 2 * l + bl) - (tr + 2 * r + br)) * 0.25 * strength;
      const dy = ((tl + 2 * t + tr) - (bl + 2 * b + br)) * 0.25 * strength * anisoY;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const pIdx = (y * size + x) * 4;
      normalData.data[pIdx] = Math.round(((dx * invLen) * 0.5 + 0.5) * 255);
      normalData.data[pIdx + 1] = Math.round(((dy * invLen) * 0.5 + 0.5) * 255);
      normalData.data[pIdx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      normalData.data[pIdx + 3] = 255;

      const dVal = Math.max(0, Math.min(255, Math.round(c * 255)));
      dispData.data[pIdx] = dVal;
      dispData.data[pIdx + 1] = dVal;
      dispData.data[pIdx + 2] = dVal;
      dispData.data[pIdx + 3] = 255;

      const neighborHeight = (tl + t + tr + l + r + bl + b + br) * 0.125;
      const cavity = Math.max(0, Math.min(0.48, (neighborHeight - c) * 3.2));
      const aoVal = Math.round((1 - cavity) * 255);
      aoMapData.data[pIdx] = aoVal;
      aoMapData.data[pIdx + 1] = aoVal;
      aoMapData.data[pIdx + 2] = aoVal;
      aoMapData.data[pIdx + 3] = 255;
    }
  }
  normalCtx.putImageData(normalData, 0, 0);
  dispCtx.putImageData(dispData, 0, 0);
  aoMapCtx.putImageData(aoMapData, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const displacementMap = new THREE.CanvasTexture(dispCanvas);
  displacementMap.wrapS = THREE.RepeatWrapping;
  displacementMap.wrapT = THREE.RepeatWrapping;
  displacementMap.anisotropy = maxAnisotropy;

  const aoMap = new THREE.CanvasTexture(aoMapCanvas);
  aoMap.wrapS = THREE.RepeatWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.anisotropy = maxAnisotropy;

  const result = { map, normalMap, roughnessMap, displacementMap, aoMap };
  setCachedTextureSet(key, result);

  const canvasesObj = {
    albedoCanvas,
    normalCanvas,
    roughnessCanvas: roughCanvas,
    displacementCanvas: dispCanvas,
    aoCanvas: aoMapCanvas,
  };
  const paramKey = `${barkType}_${quality}_${baseColorHex || ''}_${secondaryColorHex || ''}`;
  customBarkCanvasesCache.set(barkType, canvasesObj);
  customBarkCanvasesCache.set(key, canvasesObj);
  customBarkCanvasesCache.set(paramKey, canvasesObj);
  return result;
}

export function getFoliageTextures(
  quality: TextureQuality,
  maxAnisotropy = 4
): ProceduralTextureSet {
  if (quality === 'none') {
    return { map: null, normalMap: null, roughnessMap: null };
  }

  const key = `foliage_vein_v4_${quality}`;
  const cached = getCachedTextureSet(key);
  if (cached) return cached;

  const size = getResolution(quality);
  const heightField = new Float32Array(size * size);
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nData = nCtx.createImageData(size, size);

  // Pass 1: Build crisp botanical leaf venation (central midrib + 7 arched lateral veins + lamina pockets + micro-veins)
  for (let y = 0; y < size; y++) {
    const v = 1.0 - y / (size - 1); // 0 = base (petiole), 1 = apex (tip)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1); // 0 = left edge, 0.5 = midrib, 1 = right edge
      const distMid = Math.abs(u - 0.5) * 2.0;

      // 1. Central midrib tapering smoothly from petiole to tip
      const midribW = 0.045 * (1.0 - v * 0.72) + 0.010;
      const midrib = Math.exp(-Math.pow(distMid / midribW, 2.0));

      // 2. Arched pinnate secondary veins (7 pairs fanning upward toward tip)
      const veinWarp = (fbmT(u, v, 4, 4, 2) - 0.5) * 0.035;
      const archV = v - Math.pow(distMid, 0.90) * 0.44 + veinWarp;
      const veinPhase = Math.abs(Math.sin(archV * Math.PI * 7.0));
      const secVein =
        Math.pow(1.0 - veinPhase, 7.0) *
        smoothstep(0.02, 0.10, distMid) *
        (1.0 - distMid * 0.35) *
        (1.0 - v * 0.25);

      // Subtle inter-vein lamina pillowing (gives realistic 3D quilted leaf feel)
      const pillow = Math.sin(veinPhase * Math.PI) * 0.10 * (1.0 - distMid * 0.4);

      // 3. Fine cellular reticulation & chlorophyll mottle
      const retic = voronoi2D(u + veinWarp, v + veinWarp, 16, 20, 0.82);
      const microVein = (1.0 - smoothstep(0.0, 0.11, retic.edge)) * 0.22;
      const mottle = (fbmT(u, v, 8, 8, 2) - 0.5) * 0.14;
      const marginShade = smoothstep(0.76, 1.0, distMid) * 0.14;

      const h = Math.min(1, Math.max(0, 0.30 + midrib * 0.45 + secVein * 0.28 + pillow + microVein * 0.12));
      heightField[y * size + x] = h;

      // Warm pale veins over richer shaded lamina (multiplied by species vertexColors)
      const veinHighlight = Math.min(1.0, midrib * 0.95 + secVein * 0.72 + microVein * 0.22);
      const baseLum = Math.max(0.56, Math.min(0.92, 0.74 + mottle - marginShade - pillow * 0.35));
      const rLum = Math.min(1.0, baseLum + veinHighlight * 0.26);
      const gLum = Math.min(1.0, baseLum + veinHighlight * 0.24);
      const bLum = Math.min(1.0, baseLum * 0.93 + veinHighlight * 0.14);

      const pIdx = (y * size + x) * 4;
      imgData.data[pIdx] = Math.round(rLum * 255);
      imgData.data[pIdx + 1] = Math.round(gLum * 255);
      imgData.data[pIdx + 2] = Math.round(bLum * 255);
      imgData.data[pIdx + 3] = 255;
    }
  }

  // Pass 2: Full 3x3 Sobel normal map over vein heightfield for crisp waxy leaf relief
  const leafNormalStrength = 3.0;
  for (let y = 0; y < size; y++) {
    const yPrev = (y - 1 + size) % size;
    const yNext = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xPrev = (x - 1 + size) % size;
      const xNext = (x + 1) % size;
      const tl = heightField[yPrev * size + xPrev];
      const t = heightField[yPrev * size + x];
      const tr = heightField[yPrev * size + xNext];
      const l = heightField[y * size + xPrev];
      const r = heightField[y * size + xNext];
      const bl = heightField[yNext * size + xPrev];
      const b = heightField[yNext * size + x];
      const br = heightField[yNext * size + xNext];

      const dx = (tl + 2 * l + bl - (tr + 2 * r + br)) * 0.25 * leafNormalStrength;
      const dy = (tl + 2 * t + tr - (bl + 2 * b + br)) * 0.25 * leafNormalStrength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const pIdx = (y * size + x) * 4;
      nData.data[pIdx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      nData.data[pIdx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      nData.data[pIdx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      nData.data[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  nCtx.putImageData(nData, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.anisotropy = maxAnisotropy;

  const result = { map, normalMap, roughnessMap: null };
  setCachedTextureSet(key, result);
  return result;
}

/**
 * Disposes all GPU CanvasTextures cached for procedural bark & foliage and clears the cache.
 */
export function clearProceduralTextureCache(): void {
  textureCache.forEach((texSet) => {
    disposeTextureSet(texSet);
  });
  textureCache.clear();
}
