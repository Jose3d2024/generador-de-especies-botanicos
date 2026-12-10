import type { BarkPBRCanvases } from './proceduralTextures';

export type ProBarkPatternMode =
  | 'strips_cypress'
  | 'voronoi_chebychev'
  | 'wave_fissures'
  | 'birch_lenticels';

export interface ProBarkRecipe {
  patternMode: ProBarkPatternMode;
  seed: number;
  // 1. Base Structure & Distortion (Tile Generator / Voronoi Chebychev / Wave / Directional Warp / Slope Blur)
  stripColumns: number;       // 4..40 (X tiling)
  verticalStretch: number;    // 0.15..1.0 (Z/V scale)
  directionalWarp: number;    // 0..1 (Directional Warp / Linear Light Noise)
  slopeBlurBreakup: number;   // 0..1 (Slope Blur edge chipping & astillado)
  plateTiltVariation: number; // 0..1 (Flood Fill random height & bevel tilt)
  // 2. Wood Knots (Cartesian-to-Polar rings + Gaussian bulge + Vector Warp pushing adjacent fibres)
  knotCount: number;          // 0..6
  knotSize: number;           // 0.04..0.18
  knotVectorWarp: number;     // 0..1
  // 3. Surface Vegetation (Height-Blended Cavity Moss & Exposed Ridge Lichen)
  mossAmount: number;         // 0..1
  mossColor: string;
  lichenAmount: number;       // 0..1
  lichenColor: string;
  // 4. PBR Gradient Map (3-stop Color Ramp) & Layered Bump
  colorLight: string;         // Sun-bleached outer crests
  colorMid: string;           // Mid bark body / warm ochre inner fibres
  colorDark: string;          // Deep crevices
  microBumpStrength: number;  // 0..1 (Secondary high-frequency dry wood grain)
  normalStrength: number;     // 1.0..7.0
  anisoY: number;             // 0.2..1.0
}

export const PRO_BARK_PRESETS: { id: string; label: string; recipe: ProBarkRecipe }[] = [
  {
    id: 'tule_ahuehuete',
    label: '🏛️ Ahuehuete / Tule (Tiras + Nudos)',
    recipe: {
      patternMode: 'strips_cypress',
      seed: 1732,
      stripColumns: 22,
      verticalStretch: 0.35,
      directionalWarp: 0.35,
      slopeBlurBreakup: 0.48,
      plateTiltVariation: 0.65,
      knotCount: 2,
      knotSize: 0.09,
      knotVectorWarp: 0.78,
      mossAmount: 0.18,
      mossColor: '#3d5a29',
      lichenAmount: 0.12,
      lichenColor: '#a8b096',
      colorLight: '#b8b0a3',
      colorMid: '#8a6c48',
      colorDark: '#261b13',
      microBumpStrength: 0.45,
      normalStrength: 4.4,
      anisoY: 0.42,
    },
  },
  {
    id: 'pine_chebychev',
    label: '🌲 Pino Placas (Voronoi Chebychev)',
    recipe: {
      patternMode: 'voronoi_chebychev',
      seed: 421,
      stripColumns: 10,
      verticalStretch: 0.30,
      directionalWarp: 0.28,
      slopeBlurBreakup: 0.55,
      plateTiltVariation: 0.72,
      knotCount: 1,
      knotSize: 0.08,
      knotVectorWarp: 0.60,
      mossAmount: 0.15,
      mossColor: '#436c28',
      lichenAmount: 0.10,
      lichenColor: '#98a682',
      colorLight: '#967759',
      colorMid: '#593f29',
      colorDark: '#120c07',
      microBumpStrength: 0.55,
      normalStrength: 5.2,
      anisoY: 0.78,
    },
  },
  {
    id: 'ancient_moss_oak',
    label: '🌳 Roble Milenario con Musgo y Liquen',
    recipe: {
      patternMode: 'wave_fissures',
      seed: 808,
      stripColumns: 14,
      verticalStretch: 0.40,
      directionalWarp: 0.52,
      slopeBlurBreakup: 0.68,
      plateTiltVariation: 0.60,
      knotCount: 3,
      knotSize: 0.11,
      knotVectorWarp: 0.85,
      mossAmount: 0.62,
      mossColor: '#3f6b24',
      lichenAmount: 0.38,
      lichenColor: '#b7c299',
      colorLight: '#8c8378',
      colorMid: '#4f4338',
      colorDark: '#17120d',
      microBumpStrength: 0.60,
      normalStrength: 5.5,
      anisoY: 0.65,
    },
  },
  {
    id: 'white_birch',
    label: '🌿 Abedul Blanco con Lenticelas',
    recipe: {
      patternMode: 'birch_lenticels',
      seed: 109,
      stripColumns: 12,
      verticalStretch: 0.45,
      directionalWarp: 0.18,
      slopeBlurBreakup: 0.32,
      plateTiltVariation: 0.35,
      knotCount: 2,
      knotSize: 0.075,
      knotVectorWarp: 0.50,
      mossAmount: 0.22,
      mossColor: '#4b6e2d',
      lichenAmount: 0.18,
      lichenColor: '#b5be9e',
      colorLight: '#e3dfd7',
      colorMid: '#b8afa1',
      colorDark: '#241e19',
      microBumpStrength: 0.30,
      normalStrength: 3.2,
      anisoY: 0.85,
    },
  },
];

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0');
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iy: number, seed: number): number {
  const h = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function tileableValueNoise(u: number, v: number, freqX: number, freqY: number, seed: number): number {
  const x = ((u * freqX) % freqX + freqX) % freqX;
  const y = ((v * freqY) % freqY + freqY) % freqY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const ix1 = (ix + 1) % freqX;
  const iy1 = (iy + 1) % freqY;
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix1, iy, seed);
  const c = hash2D(ix, iy1, seed);
  const d = hash2D(ix1, iy1, seed);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}

function fbmTile(u: number, v: number, fx: number, fy: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let curFx = Math.max(1, Math.round(fx));
  let curFy = Math.max(1, Math.round(fy));
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, curFx, curFy, seed + o * 17.3) * amp;
    norm += amp;
    amp *= 0.5;
    curFx *= 2;
    curFy *= 2;
  }
  return sum / (norm || 1);
}

function ridgeFbmTile(u: number, v: number, fx: number, fy: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let curFx = Math.max(1, Math.round(fx));
  let curFy = Math.max(1, Math.round(fy));
  for (let o = 0; o < octaves; o++) {
    const n = tileableValueNoise(u, v, curFx, curFy, seed + o * 29.1);
    const r = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += r * r * amp;
    norm += amp;
    amp *= 0.5;
    curFx *= 2;
    curFy *= 2;
  }
  return sum / (norm || 1);
}

/** Tileable Chebychev Voronoi (produces rectangular/blocky bark plates like Blender Voronoi Chebychev) */
function voronoiChebychevTile(
  u: number,
  v: number,
  cellsX: number,
  cellsY: number,
  seed: number
): { dist: number; edgeDist: number; cellId: number } {
  const gx = ((u * cellsX) % cellsX + cellsX) % cellsX;
  const gy = ((v * cellsY) % cellsY + cellsY) % cellsY;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;

  let min1 = 99;
  let min2 = 99;
  let bestId = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = (ix + dx + cellsX) % cellsX;
      const cy = (iy + dy + cellsY) % cellsY;
      const rx = hash2D(cx, cy, seed + 1.1) * 0.78 + 0.11;
      const ry = hash2D(cx, cy, seed + 5.7) * 0.78 + 0.11;
      const px = dx + rx - fx;
      const py = dy + ry - fy;
      // Chebychev distance: max(|px|, |py|)
      const d = Math.max(Math.abs(px), Math.abs(py));
      if (d < min1) {
        min2 = min1;
        min1 = d;
        bestId = hash2D(cx, cy, seed + 13.3);
      } else if (d < min2) {
        min2 = d;
      }
    }
  }
  return { dist: Math.min(1, min1), edgeDist: Math.min(1, min2 - min1), cellId: bestId };
}

/**
 * Synthesizes a complete 100% tileable PBR bark texture set (Albedo, Normal, Roughness, Displacement, AO)
 * using Substance 3D Designer & Blender procedural node principles.
 */
export function synthesizeProBarkCanvases(recipe: ProBarkRecipe, size = 512): BarkPBRCanvases {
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

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d')!;
  const aoData = aoCtx.createImageData(size, size);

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

  const heightField = new Float32Array(size * size);

  const [lR, lG, lB] = hexToRgb01(recipe.colorLight);
  const [mR, mG, mB] = hexToRgb01(recipe.colorMid);
  const [dR, dG, dB] = hexToRgb01(recipe.colorDark);
  const [mossR, mossG, mossB] = hexToRgb01(recipe.mossColor);
  const [lichR, lichG, lichB] = hexToRgb01(recipe.lichenColor);

  // Pre-generate deterministic wood knots
  const knots: { ku: number; kv: number; rx: number; ry: number }[] = [];
  const kCount = Math.max(0, Math.min(6, Math.round(recipe.knotCount)));
  for (let k = 0; k < kCount; k++) {
    knots.push({
      ku: hash2D(k, 1, recipe.seed + 91),
      kv: hash2D(k, 2, recipe.seed + 137),
      rx: recipe.knotSize * (0.82 + hash2D(k, 3, recipe.seed) * 0.36),
      ry: recipe.knotSize * (1.25 + hash2D(k, 4, recipe.seed) * 0.45),
    });
  }

  const cols = Math.max(4, Math.min(40, Math.round(recipe.stripColumns)));
  const vCells = Math.max(1, Math.round(cols * recipe.verticalStretch * 0.35));

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // 1. Wood Knots: Vector Warp pushing bark fibres outward + Gaussian bulge + Cartesian-to-Polar rings
      let knotWarpU = 0;
      let knotBulge = 0;
      let knotRings = 0;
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
          knotWarpU += -nx * gauss * 0.042 * recipe.knotVectorWarp;
          knotBulge += gauss * 0.24 * recipe.knotVectorWarp;
          const rPolar = Math.sqrt(dist2);
          const ringWave = 0.5 + 0.5 * Math.sin(rPolar * 18.0 + (fbmTile(u, v, 8, 8, 2, recipe.seed) - 0.5) * 2.4);
          knotRings += ringWave * Math.exp(-dist2 * 2.3) * 0.45 * recipe.knotVectorWarp;
        }
      }

      // 2. Directional Warp + Slope Blur edge-chipping coordinates
      const dirWarpU = (fbmTile(u, v, 3, 2, 3, recipe.seed + 3) - 0.5) * 0.095 * recipe.directionalWarp + knotWarpU;
      const chipWarpU = (fbmTile(u + 0.29, v + 0.61, 16, 6, 2, recipe.seed + 7) - 0.5) * 0.022 * recipe.slopeBlurBreakup;
      const uW = u + dirWarpU + chipWarpU;

      // 3. Base Pattern Height (4 selectable Substance/Blender modes)
      let baseH = 0.5;
      let plateRand = 0.5;
      let creviceMask = 0;

      if (recipe.patternMode === 'strips_cypress') {
        const uStrip = ((uW * cols) % cols + cols) % cols;
        const colIdx = Math.floor(uStrip);
        const colFrac = uStrip - colIdx;
        const h1 = hash2D(colIdx, 0, recipe.seed + 11);
        const h2 = hash2D(colIdx, 1, recipe.seed + 23);
        const tilt = (h2 - 0.5) * 0.42 * recipe.plateTiltVariation;

        const vSegs = Math.max(1, Math.round(1 + recipe.verticalStretch * 3));
        const vOff = (v * vSegs + h1 * 1.7) % vSegs;
        const segIdx = Math.floor(vOff);
        const segFrac = vOff - segIdx;
        plateRand = hash2D(colIdx, segIdx, recipe.seed + 37);

        const edgeDist = Math.min(colFrac, 1.0 - colFrac);
        const stripProf = smoothstep(0.02, 0.22, edgeDist) * (0.80 + tilt * (colFrac - 0.5));
        const peelCut = smoothstep(0.0, 0.08, segFrac) * smoothstep(1.0, 0.90, segFrac);
        const primary = stripProf * (1.0 - recipe.plateTiltVariation * 0.42 + plateRand * recipe.plateTiltVariation * 0.42) * (0.74 + peelCut * 0.26);
        const macroFis = ridgeFbmTile(uW, v, Math.max(4, Math.round(cols * 0.35)), 1, 3, recipe.seed + 41);
        const fineFib = ridgeFbmTile(uW + 0.07, v, Math.min(64, cols * 2), 2, 3, recipe.seed + 53);

        baseH = primary * 0.50 + macroFis * 0.28 + fineFib * 0.22;
        creviceMask = 1.0 - smoothstep(0.14, 0.44, primary * 0.58 + macroFis * 0.42);
      } else if (recipe.patternMode === 'voronoi_chebychev') {
        const vor = voronoiChebychevTile(uW, v, Math.max(4, Math.round(cols * 0.6)), Math.max(2, vCells), recipe.seed + 19);
        plateRand = vor.cellId;
        const plateBevel = smoothstep(0.03, 0.26, vor.edgeDist);
        const plateHeight = plateBevel * (1.0 - recipe.plateTiltVariation * 0.38 + plateRand * recipe.plateTiltVariation * 0.38);
        const subCrack = ridgeFbmTile(uW, v, cols, Math.max(2, vCells), 3, recipe.seed + 61);
        baseH = plateHeight * 0.72 + subCrack * 0.28;
        creviceMask = 1.0 - smoothstep(0.04, 0.24, vor.edgeDist);
      } else if (recipe.patternMode === 'wave_fissures') {
        const wavePhase = uW * cols * Math.PI * 2.0 + (fbmTile(uW, v, 5, 3, 4, recipe.seed + 29) - 0.5) * 6.5 * (0.35 + recipe.directionalWarp);
        const wave = 0.5 + 0.5 * Math.sin(wavePhase);
        const ridge = ridgeFbmTile(uW, v, Math.max(6, Math.round(cols * 0.8)), Math.max(1, Math.round(vCells * 0.5)), 4, recipe.seed + 71);
        plateRand = fbmTile(uW, v, Math.max(4, Math.round(cols * 0.5)), 2, 2, recipe.seed + 83);
        baseH = wave * 0.45 + ridge * 0.55;
        creviceMask = 1.0 - smoothstep(0.15, 0.48, baseH);
      } else {
        // birch_lenticels: pale smooth papery bark with sharp dark horizontal lenticels + basal darkening
        const paperBase = fbmTile(uW, v, 6, 4, 3, recipe.seed + 13);
        const lentNoise = fbmTile(u, v + dirWarpU * 0.3, Math.max(4, Math.round(cols * 0.5)), Math.max(16, cols * 3), 3, recipe.seed + 97);
        const lentMask = smoothstep(0.66, 0.80, lentNoise);
        const peelLine = ridgeFbmTile(u, v, 3, Math.max(6, Math.round(cols * 0.8)), 2, recipe.seed + 103);
        plateRand = paperBase;
        baseH = 0.72 + paperBase * 0.16 - lentMask * 0.42 - (1.0 - peelLine) * 0.12;
        creviceMask = Math.max(lentMask * 0.92, (1.0 - smoothstep(0.0, 0.20, v)) * 0.45);
      }

      // 4. Slope Blur edge chipping + secondary high-frequency dry wood micro-grain
      const microGrain = fbmTile(uW, v, 80, Math.max(8, Math.round(80 * recipe.verticalStretch)), 2, recipe.seed + 131);
      const chipNoise = fbmTile(u + 0.43, v + 0.17, 24, 14, 2, recipe.seed + 149);
      const edgeBreak = (1.0 - smoothstep(0.32, 0.70, chipNoise)) * recipe.slopeBlurBreakup * 0.18 * (0.4 + creviceMask * 0.6);

      // 5. Cavity Moss & Exposed Ridge Lichen masks
      const mossNoise = fbmTile(u + 0.61, v + 0.23, 7, 7, 4, recipe.seed + 163);
      const mossMask =
        recipe.mossAmount > 0.01
          ? smoothstep(0.68 - recipe.mossAmount * 0.42, 0.84 - recipe.mossAmount * 0.32, mossNoise) *
            (0.35 + creviceMask * 0.65)
          : 0;

      const lichenNoise = fbmTile(u + 0.17, v + 0.77, 10, 10, 3, recipe.seed + 179);
      const lichenMask =
        recipe.lichenAmount > 0.01
          ? smoothstep(0.72 - recipe.lichenAmount * 0.38, 0.88 - recipe.lichenAmount * 0.28, lichenNoise) *
            smoothstep(0.42, 0.72, baseH)
          : 0;

      // Final combined Height (with knot bulge, polar rings, micro-grain, and raised moss)
      const h = Math.max(
        0.02,
        Math.min(
          1.0,
          baseH +
            (microGrain - 0.5) * 0.14 * recipe.microBumpStrength +
            knotBulge +
            knotRings * 0.32 -
            edgeBreak +
            mossMask * 0.14
        )
      );

      const idx = y * size + x;
      heightField[idx] = h;

      // 6. 3-Stop Gradient Map (Color Ramp) + Wood Knots + Moss + Lichen
      const toneT = Math.max(0, Math.min(1, h + (plateRand - 0.5) * 0.14 * recipe.plateTiltVariation));
      let r: number;
      let g: number;
      let b: number;
      if (toneT < 0.42) {
        const k = toneT / 0.42;
        r = dR + (mR - dR) * k;
        g = dG + (mG - dG) * k;
        b = dB + (mB - dB) * k;
      } else {
        const k = (toneT - 0.42) / 0.58;
        r = mR + (lR - mR) * k;
        g = mG + (lG - mG) * k;
        b = mB + (lB - mB) * k;
      }

      // Deepen crevices for strong contrast
      const crevDark = creviceMask * 0.68;
      r = r * (1 - crevDark) + dR * crevDark;
      g = g * (1 - crevDark) + dG * crevDark;
      b = b * (1 - crevDark) + dB * crevDark;

      // Exposed warmer wood on knot rings
      if (knotRings > 0.02) {
        const kAmt = Math.min(0.62, knotRings * 0.85);
        r = r * (1 - kAmt) + (mR * 1.15) * kAmt;
        g = g * (1 - kAmt) + (mG * 1.10) * kAmt;
        b = b * (1 - kAmt) + (mB * 1.02) * kAmt;
      }

      // Blend Moss & Lichen
      if (mossMask > 0.01) {
        r = r * (1 - mossMask) + mossR * mossMask;
        g = g * (1 - mossMask) + mossG * mossMask;
        b = b * (1 - mossMask) + mossB * mossMask;
      }
      if (lichenMask > 0.01) {
        const lAmt = lichenMask * 0.82;
        r = r * (1 - lAmt) + lichR * lAmt;
        g = g * (1 - lAmt) + lichG * lAmt;
        b = b * (1 - lAmt) + lichB * lAmt;
      }

      // Physical crevice AO
      const ao = 0.48 + 0.52 * smoothstep(0.06, 0.62, h);
      const rough = Math.max(0.72, Math.min(0.98, 0.82 + creviceMask * 0.14 + mossMask * 0.08 - lichenMask * 0.05));

      const pIdx = idx * 4;
      albedoData.data[pIdx] = Math.max(0, Math.min(255, Math.round(r * ao * 255)));
      albedoData.data[pIdx + 1] = Math.max(0, Math.min(255, Math.round(g * ao * 255)));
      albedoData.data[pIdx + 2] = Math.max(0, Math.min(255, Math.round(b * ao * 255)));
      albedoData.data[pIdx + 3] = 255;

      const rByte = Math.round(rough * 255);
      roughData.data[pIdx] = rByte;
      roughData.data[pIdx + 1] = rByte;
      roughData.data[pIdx + 2] = rByte;
      roughData.data[pIdx + 3] = 255;

      const aoByte = Math.round(ao * 255);
      aoData.data[pIdx] = aoByte;
      aoData.data[pIdx + 1] = aoByte;
      aoData.data[pIdx + 2] = aoByte;
      aoData.data[pIdx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);
  aoCtx.putImageData(aoData, 0, 0);

  // Pass 2: Full 3x3 Sobel Anisotropic Normal Map + Displacement Map
  const strength = recipe.normalStrength;
  const anisoY = recipe.anisoY;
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
      const c = heightField[y * size + x];
      const r = heightField[y * size + xNext];
      const bl = heightField[yNext * size + xPrev];
      const b = heightField[yNext * size + x];
      const br = heightField[yNext * size + xNext];

      const dx = ((tl + 2 * l + bl) - (tr + 2 * r + br)) * 0.25 * strength;
      const dy = ((tl + 2 * t + tr) - (bl + 2 * b + br)) * 0.25 * strength * anisoY;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const pIdx = (y * size + x) * 4;
      normalData.data[pIdx] = Math.round(((dx * invLen) * 0.5 + 0.5) * 255);
      normalData.data[pIdx + 1] = Math.round(((dy * invLen) * 0.5 + 0.5) * 255);
      normalData.data[pIdx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      normalData.data[pIdx + 3] = 255;

      const dByte = Math.max(0, Math.min(255, Math.round(c * 255)));
      dispData.data[pIdx] = dByte;
      dispData.data[pIdx + 1] = dByte;
      dispData.data[pIdx + 2] = dByte;
      dispData.data[pIdx + 3] = 255;
    }
  }
  normalCtx.putImageData(normalData, 0, 0);
  dispCtx.putImageData(dispData, 0, 0);

  return {
    albedoCanvas,
    normalCanvas,
    roughnessCanvas: roughCanvas,
    displacementCanvas: dispCanvas,
    aoCanvas,
  };
}

export interface SavedProBarkEntry {
  key: string;
  label: string;
  recipe: ProBarkRecipe;
  createdAt: number;
}

const PRO_BARK_RECIPES_KEY = 'arborea_pro_bark_recipes_v1';
const MAX_SAVED_PRO_BARK_RECIPES = 40;

export function makeProBarkKey(recipe: ProBarkRecipe): string {
  return `custom_pro_bark_${recipe.patternMode}_${Math.round(recipe.seed)}`;
}

export function listSavedProBarkRecipes(): SavedProBarkEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PRO_BARK_RECIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedProBarkEntry =>
        Boolean(item && typeof item.key === 'string' && item.recipe && typeof item.recipe.patternMode === 'string')
    );
  } catch {
    return [];
  }
}

export function saveProBarkRecipeToRegistry(
  key: string,
  recipe: ProBarkRecipe,
  label?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const current = listSavedProBarkRecipes().filter((entry) => entry.key !== key);
    const resolvedLabel =
      (label && label.trim()) || `Pro Bark (${recipe.patternMode} #${Math.round(recipe.seed)})`;
    const nextEntry: SavedProBarkEntry = {
      key,
      label: resolvedLabel,
      recipe: { ...recipe },
      createdAt: Date.now(),
    };
    const nextList = [nextEntry, ...current].slice(0, MAX_SAVED_PRO_BARK_RECIPES);
    localStorage.setItem(PRO_BARK_RECIPES_KEY, JSON.stringify(nextList));
  } catch {
    // ignore storage quota errors
  }
}

export function loadProBarkRecipeFromRegistry(key: string): SavedProBarkEntry | null {
  if (!key) return null;
  const saved = listSavedProBarkRecipes().find((entry) => entry.key === key);
  if (saved) return saved;
  const preset = PRO_BARK_PRESETS.find((p) => makeProBarkKey(p.recipe) === key);
  if (preset) {
    return {
      key,
      label: preset.label,
      recipe: { ...preset.recipe },
      createdAt: 0,
    };
  }
  return null;
}

function seededRand(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function randRange(seed: number, salt: number, min: number, max: number, decimals = 2): number {
  const v = min + seededRand(seed, salt) * (max - min);
  const f = Math.pow(10, decimals);
  return Math.round(v * f) / f;
}

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = ((hDeg % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, sPct)) / 100;
  const l = Math.max(0, Math.min(100, lPct)) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(Math.max(0, Math.min(255, x * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

/**
 * Procedurally synthesizes a botanically grounded random ProBarkRecipe across 8 natural bark archetypes
 * for use in Shader Editor & Taller 3D.
 */
export function generateRandomProBarkRecipe(seedOverride?: number): {
  recipe: ProBarkRecipe;
  label: string;
} {
  const seed = Math.round(seedOverride ?? Math.floor(Math.random() * 90000) + 1000);
  const familyIdx = Math.floor(seededRand(seed, 1) * 8);

  const mossColor = hslToHex(
    randRange(seed, 51, 78, 118, 1),
    randRange(seed, 52, 34, 58, 1),
    randRange(seed, 53, 20, 32, 1)
  );
  const lichenColor = hslToHex(
    randRange(seed, 54, 72, 110, 1),
    randRange(seed, 55, 14, 30, 1),
    randRange(seed, 56, 62, 76, 1)
  );

  let patternMode: ProBarkPatternMode = 'strips_cypress';
  let familyName = 'Ciprés Fibroso';
  let stripColumns = 16;
  let verticalStretch = 0.35;
  let directionalWarp = 0.4;
  let slopeBlurBreakup = 0.5;
  let plateTiltVariation = 0.55;
  let knotCount = 2;
  let knotSize = 0.09;
  let knotVectorWarp = 0.7;
  let mossAmount = 0.2;
  let lichenAmount = 0.15;
  let microBumpStrength = 0.5;
  let normalStrength = 4.2;
  let anisoY = 0.65;
  let colorLight = '#b0a596';
  let colorMid = '#755a40';
  let colorDark = '#1d150e';

  switch (familyIdx) {
    case 0: {
      // 1. Ciprés / Secuoya Fibrosa
      patternMode = 'strips_cypress';
      familyName = seededRand(seed, 2) > 0.5 ? 'Ciprés Fibroso' : 'Secuoya Rojiza';
      stripColumns = Math.round(randRange(seed, 3, 18, 32, 0));
      verticalStretch = randRange(seed, 4, 0.24, 0.46);
      directionalWarp = randRange(seed, 5, 0.22, 0.48);
      slopeBlurBreakup = randRange(seed, 6, 0.35, 0.62);
      plateTiltVariation = randRange(seed, 7, 0.48, 0.78);
      knotCount = Math.round(randRange(seed, 8, 1, 3, 0));
      knotSize = randRange(seed, 9, 0.06, 0.11);
      knotVectorWarp = randRange(seed, 10, 0.55, 0.85);
      mossAmount = randRange(seed, 11, 0.08, 0.32);
      lichenAmount = randRange(seed, 12, 0.06, 0.24);
      microBumpStrength = randRange(seed, 13, 0.42, 0.72);
      normalStrength = randRange(seed, 14, 3.8, 5.4, 1);
      anisoY = randRange(seed, 15, 0.32, 0.56);
      const baseHue = familyName.includes('Secuoya') ? randRange(seed, 16, 14, 24, 1) : randRange(seed, 16, 26, 36, 1);
      const sat = familyName.includes('Secuoya') ? randRange(seed, 17, 34, 52, 1) : randRange(seed, 17, 14, 28, 1);
      colorLight = hslToHex(baseHue + 3, sat * 0.65, randRange(seed, 18, 58, 70, 1));
      colorMid = hslToHex(baseHue, sat, randRange(seed, 19, 34, 46, 1));
      colorDark = hslToHex(baseHue - 4, sat * 0.85, randRange(seed, 20, 10, 17, 1));
      break;
    }
    case 1: {
      // 2. Pino / Conífera en Placas Escamosas
      patternMode = 'voronoi_chebychev';
      familyName = 'Pino en Placas';
      stripColumns = Math.round(randRange(seed, 3, 7, 14, 0));
      verticalStretch = randRange(seed, 4, 0.24, 0.42);
      directionalWarp = randRange(seed, 5, 0.18, 0.40);
      slopeBlurBreakup = randRange(seed, 6, 0.45, 0.72);
      plateTiltVariation = randRange(seed, 7, 0.58, 0.88);
      knotCount = Math.round(randRange(seed, 8, 0, 2, 0));
      knotSize = randRange(seed, 9, 0.06, 0.10);
      knotVectorWarp = randRange(seed, 10, 0.45, 0.75);
      mossAmount = randRange(seed, 11, 0.05, 0.25);
      lichenAmount = randRange(seed, 12, 0.05, 0.22);
      microBumpStrength = randRange(seed, 13, 0.45, 0.70);
      normalStrength = randRange(seed, 14, 4.4, 6.2, 1);
      anisoY = randRange(seed, 15, 0.68, 0.90);
      const h = randRange(seed, 16, 18, 30, 1);
      const s = randRange(seed, 17, 26, 46, 1);
      colorLight = hslToHex(h + 4, s * 0.8, randRange(seed, 18, 48, 60, 1));
      colorMid = hslToHex(h, s, randRange(seed, 19, 24, 34, 1));
      colorDark = hslToHex(h - 4, s * 0.75, randRange(seed, 20, 6, 12, 1));
      break;
    }
    case 2: {
      // 3. Roble / Encina de Fisuras Profundas y Musgo
      patternMode = 'wave_fissures';
      familyName = 'Roble Fisurado';
      stripColumns = Math.round(randRange(seed, 3, 10, 18, 0));
      verticalStretch = randRange(seed, 4, 0.30, 0.52);
      directionalWarp = randRange(seed, 5, 0.42, 0.74);
      slopeBlurBreakup = randRange(seed, 6, 0.52, 0.80);
      plateTiltVariation = randRange(seed, 7, 0.45, 0.72);
      knotCount = Math.round(randRange(seed, 8, 1, 4, 0));
      knotSize = randRange(seed, 9, 0.08, 0.13);
      knotVectorWarp = randRange(seed, 10, 0.65, 0.90);
      mossAmount = randRange(seed, 11, 0.28, 0.72);
      lichenAmount = randRange(seed, 12, 0.15, 0.45);
      microBumpStrength = randRange(seed, 13, 0.50, 0.78);
      normalStrength = randRange(seed, 14, 4.6, 6.4, 1);
      anisoY = randRange(seed, 15, 0.55, 0.78);
      const h = randRange(seed, 16, 26, 38, 1);
      const s = randRange(seed, 17, 10, 24, 1);
      colorLight = hslToHex(h, s * 0.7, randRange(seed, 18, 48, 58, 1));
      colorMid = hslToHex(h, s, randRange(seed, 19, 25, 34, 1));
      colorDark = hslToHex(h, s * 0.8, randRange(seed, 20, 7, 13, 1));
      break;
    }
    case 3: {
      // 4. Abedul / Álamo / Cerezo con Lenticelas
      patternMode = 'birch_lenticels';
      const subRoll = seededRand(seed, 2);
      const isCherry = subRoll > 0.68;
      const isAspen = !isCherry && subRoll > 0.35;
      familyName = isCherry ? 'Cerezo Satinado' : isAspen ? 'Álamo Temblón' : 'Abedul Níveo';
      stripColumns = Math.round(randRange(seed, 3, 9, 16, 0));
      verticalStretch = randRange(seed, 4, 0.38, 0.62);
      directionalWarp = randRange(seed, 5, 0.10, 0.28);
      slopeBlurBreakup = randRange(seed, 6, 0.22, 0.44);
      plateTiltVariation = randRange(seed, 7, 0.22, 0.48);
      knotCount = Math.round(randRange(seed, 8, 1, 3, 0));
      knotSize = randRange(seed, 9, 0.06, 0.10);
      knotVectorWarp = randRange(seed, 10, 0.40, 0.68);
      mossAmount = randRange(seed, 11, 0.06, 0.28);
      lichenAmount = randRange(seed, 12, 0.12, 0.34);
      microBumpStrength = randRange(seed, 13, 0.24, 0.44);
      normalStrength = randRange(seed, 14, 2.5, 4.0, 1);
      anisoY = randRange(seed, 15, 0.74, 0.94);
      if (isCherry) {
        const h = randRange(seed, 16, 12, 22, 1);
        colorLight = hslToHex(h + 4, randRange(seed, 17, 36, 52, 1), randRange(seed, 18, 44, 56, 1));
        colorMid = hslToHex(h, randRange(seed, 19, 32, 46, 1), randRange(seed, 20, 24, 34, 1));
        colorDark = hslToHex(h - 4, 28, 9);
      } else if (isAspen) {
        const h = randRange(seed, 16, 52, 74, 1);
        colorLight = hslToHex(h, randRange(seed, 17, 10, 20, 1), randRange(seed, 18, 70, 82, 1));
        colorMid = hslToHex(h, randRange(seed, 19, 12, 22, 1), randRange(seed, 20, 50, 62, 1));
        colorDark = hslToHex(34, 16, 14);
      } else {
        colorLight = hslToHex(randRange(seed, 16, 34, 46, 1), randRange(seed, 17, 10, 18, 1), randRange(seed, 18, 82, 91, 1));
        colorMid = hslToHex(34, 16, randRange(seed, 19, 64, 74, 1));
        colorDark = hslToHex(28, 18, 12);
      }
      break;
    }
    case 4: {
      // 5. Olivo / Sabina Milenaria Retorcida y Nudosa
      patternMode = 'wave_fissures';
      familyName = 'Olivo Milenario';
      stripColumns = Math.round(randRange(seed, 3, 12, 22, 0));
      verticalStretch = randRange(seed, 4, 0.28, 0.48);
      directionalWarp = randRange(seed, 5, 0.62, 0.92);
      slopeBlurBreakup = randRange(seed, 6, 0.45, 0.76);
      plateTiltVariation = randRange(seed, 7, 0.48, 0.78);
      knotCount = Math.round(randRange(seed, 8, 3, 6, 0));
      knotSize = randRange(seed, 9, 0.08, 0.15);
      knotVectorWarp = randRange(seed, 10, 0.72, 0.96);
      mossAmount = randRange(seed, 11, 0.05, 0.25);
      lichenAmount = randRange(seed, 12, 0.18, 0.46);
      microBumpStrength = randRange(seed, 13, 0.45, 0.75);
      normalStrength = randRange(seed, 14, 4.2, 6.0, 1);
      anisoY = randRange(seed, 15, 0.44, 0.68);
      const h = randRange(seed, 16, 34, 48, 1);
      const s = randRange(seed, 17, 8, 18, 1);
      colorLight = hslToHex(h, s * 0.7, randRange(seed, 18, 56, 68, 1));
      colorMid = hslToHex(h, s, randRange(seed, 19, 34, 44, 1));
      colorDark = hslToHex(h - 6, s + 4, randRange(seed, 20, 11, 18, 1));
      break;
    }
    case 5: {
      // 6. Corteza Tropical Liquenosa (Ceiba / Ficus / Haya)
      patternMode = 'voronoi_chebychev';
      familyName = 'Ceiba Liquenosa';
      stripColumns = Math.round(randRange(seed, 3, 10, 18, 0));
      verticalStretch = randRange(seed, 4, 0.36, 0.60);
      directionalWarp = randRange(seed, 5, 0.14, 0.36);
      slopeBlurBreakup = randRange(seed, 6, 0.28, 0.54);
      plateTiltVariation = randRange(seed, 7, 0.18, 0.40);
      knotCount = Math.round(randRange(seed, 8, 1, 3, 0));
      knotSize = randRange(seed, 9, 0.06, 0.11);
      knotVectorWarp = randRange(seed, 10, 0.45, 0.74);
      mossAmount = randRange(seed, 11, 0.18, 0.48);
      lichenAmount = randRange(seed, 12, 0.32, 0.68);
      microBumpStrength = randRange(seed, 13, 0.30, 0.56);
      normalStrength = randRange(seed, 14, 2.2, 3.8, 1);
      anisoY = randRange(seed, 15, 0.65, 0.90);
      const h = randRange(seed, 16, 32, 52, 1);
      const s = randRange(seed, 17, 10, 22, 1);
      colorLight = hslToHex(h, s * 0.7, randRange(seed, 18, 60, 72, 1));
      colorMid = hslToHex(h, s, randRange(seed, 19, 40, 52, 1));
      colorDark = hslToHex(h - 6, s, randRange(seed, 20, 16, 24, 1));
      break;
    }
    case 6: {
      // 7. Alcornoque / Corcho Rugoso Agrietado
      patternMode = 'wave_fissures';
      familyName = 'Alcornoque Corcho';
      stripColumns = Math.round(randRange(seed, 3, 8, 15, 0));
      verticalStretch = randRange(seed, 4, 0.34, 0.58);
      directionalWarp = randRange(seed, 5, 0.36, 0.66);
      slopeBlurBreakup = randRange(seed, 6, 0.65, 0.92);
      plateTiltVariation = randRange(seed, 7, 0.55, 0.85);
      knotCount = Math.round(randRange(seed, 8, 0, 2, 0));
      knotSize = randRange(seed, 9, 0.07, 0.12);
      knotVectorWarp = randRange(seed, 10, 0.55, 0.80);
      mossAmount = randRange(seed, 11, 0.08, 0.30);
      lichenAmount = randRange(seed, 12, 0.16, 0.42);
      microBumpStrength = randRange(seed, 13, 0.60, 0.90);
      normalStrength = randRange(seed, 14, 5.0, 6.6, 1);
      anisoY = randRange(seed, 15, 0.58, 0.82);
      const h = randRange(seed, 16, 22, 34, 1);
      const s = randRange(seed, 17, 22, 38, 1);
      colorLight = hslToHex(h + 4, s * 0.75, randRange(seed, 18, 52, 64, 1));
      colorMid = hslToHex(h, s, randRange(seed, 19, 30, 42, 1));
      colorDark = hslToHex(h - 4, s * 0.8, randRange(seed, 20, 7, 13, 1));
      break;
    }
    default: {
      // 8. Madera Alpina / Bristlecone Erosionada
      patternMode = 'strips_cypress';
      familyName = 'Madera Alpina';
      stripColumns = Math.round(randRange(seed, 3, 14, 26, 0));
      verticalStretch = randRange(seed, 4, 0.25, 0.44);
      directionalWarp = randRange(seed, 5, 0.48, 0.82);
      slopeBlurBreakup = randRange(seed, 6, 0.44, 0.74);
      plateTiltVariation = randRange(seed, 7, 0.42, 0.72);
      knotCount = Math.round(randRange(seed, 8, 2, 5, 0));
      knotSize = randRange(seed, 9, 0.08, 0.14);
      knotVectorWarp = randRange(seed, 10, 0.68, 0.94);
      mossAmount = randRange(seed, 11, 0.02, 0.16);
      lichenAmount = randRange(seed, 12, 0.10, 0.35);
      microBumpStrength = randRange(seed, 13, 0.52, 0.80);
      normalStrength = randRange(seed, 14, 4.0, 5.8, 1);
      anisoY = randRange(seed, 15, 0.36, 0.60);
      const h = randRange(seed, 16, 28, 42, 1);
      const s = randRange(seed, 17, 8, 20, 1);
      colorLight = hslToHex(h, s * 0.55, randRange(seed, 18, 66, 78, 1));
      colorMid = hslToHex(h, s, randRange(seed, 19, 42, 54, 1));
      colorDark = hslToHex(h - 4, s * 0.7, randRange(seed, 20, 14, 22, 1));
      break;
    }
  }

  return {
    recipe: {
      patternMode,
      seed,
      stripColumns,
      verticalStretch,
      directionalWarp,
      slopeBlurBreakup,
      plateTiltVariation,
      knotCount,
      knotSize,
      knotVectorWarp,
      mossAmount,
      mossColor,
      lichenAmount,
      lichenColor,
      colorLight,
      colorMid,
      colorDark,
      microBumpStrength,
      normalStrength,
      anisoY,
    },
    label: `${familyName} #${seed}`,
  };
}
