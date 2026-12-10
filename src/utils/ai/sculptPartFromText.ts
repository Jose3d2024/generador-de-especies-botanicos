/**
 * Asistente IA de Esculpido por Texto para el Taller 3D (Botanical Part Studio).
 *
 * Reutiliza la configuración de proveedores IA (Ollama local, LM Studio / llama.cpp
 * compatible OpenAI, o la IA en nube del servidor) para convertir una instrucción
 * en lenguaje natural en parches de parámetros aplicables en vivo a la pieza activa.
 */

import type {
  CustomBotanicalElement,
  CustomLeafDesign,
  CustomFlowerDesign,
  TreeParams,
  StemStructureType,
  CanopyElementType,
  SurfaceElementType,
  HangingElementType,
  BarkType,
  TonalShaderMode,
} from '../../types/botany';
import { clampFlowerDesign } from '../../data/flowerLibrary';
import {
  STEM_STRUCTURE_META,
  CANOPY_ELEMENT_META,
  SURFACE_ELEMENT_META,
  HANGING_ELEMENT_META,
  CURATED_BARK_TYPES,
  BARK_TYPE_META,
} from '../../data/speciesCatalog';
import { TONAL_SHADER_META } from '../../data/tonalPresets';
import type { AiProviderConfig } from './providerConfig';

export type SculptPartTab = 'stem' | 'branches' | 'canopy' | 'surface' | 'hanging' | 'leaf' | 'flower';

export interface SculptPartRequest {
  activeTab: SculptPartTab;
  userText: string;
  currentElement: Partial<CustomBotanicalElement>;
  currentLeaf?: Partial<CustomLeafDesign> | null;
  currentParams: Partial<TreeParams>;
  aiConfig: AiProviderConfig;
}

export interface SculptPartResult {
  elementPatch: Partial<CustomBotanicalElement>;
  leafPatch: Partial<CustomLeafDesign>;
  flowerPatch: Partial<CustomFlowerDesign>;
  paramsPatch: Partial<TreeParams>;
  suggestedName: string;
  reasoning: string;
  providerUsed: string;
}

const ELEMENT_KEYS: Array<keyof CustomBotanicalElement> = [
  'stemStructure',
  'canopyElement',
  'surfaceElement',
  'hangingElement',
  'crossSectionProfile',
  'fluteCount',
  'radialDepth',
  'radialSides',
  'twistAngle',
  'taperRatio',
  'trunkBentS',
  'trunkCurvePoints',
  'trunkRadiusProfile',
  'crossSectionPoints',
  'trunkLeanAngle',
  'stemCount',
  'branchSpread',
  'branchDroop',
  'primaryBranchCount',
  'branchChaos',
  'stemBraidTurns',
  'stemBraidFusion',
  'internodeRingCount',
  'internodeRingRelief',
  'internodeZigzag',
  'buttressCount',
  'buttressHeight',
  'buttressProjection',
  'buttressFlare',
  'ringMarking',
  'basalLean',
  'forkHeight',
  'organicAxisNoise',
  'petalOpenness',
  'petalCupping',
  'petalTwistDeg',
  'petalMarginWave',
  'latheProfileRadii',
  'petalContourProfile',
  'synthesizedHeadTopology',
  'synthesizedTipPrimitive',
  'synthesizedBasalFoliage',
  'capDomeHeight',
  'capSpotDensity',
  'gillCount',
  'spiralTurns',
  'spiralArms',
  'filamentCount',
  'filamentLength',
  'padLayers',
  'lobeCount',
  'cupDepth',
  'leafSerration',
  'thornDensity',
  'thornLength',
  'thornCurvature',
  'trunkRadius',
  'trunkHeight',
];

const LEAF_KEYS: Array<keyof CustomLeafDesign> = [
  'spiralCurl',
  'spiralRadius',
  'radialWings',
  'pitcherHollow',
  'rimLift',
  'archBend',
  'crossCup',
  'twistDeg',
  'marginWave',
  'leafContourPoints',
  'aspectRatio',
  'asymmetry',
  'lobeCount',
  'marginDepth',
  'marginFrequency',
  'fenestrationCount',
  'fenestrationDepth',
  'leafletPairs',
  'attachAngleDeg',
  'thickness',
  'colorBase',
  'colorTip',
  'colorVein',
  'colorEdge',
  'colorVariegation',
  'glossiness',
  'translucency',
  'marginStyle',
  'venation',
  'shaderStyle',
  'compoundMode',
];

const PARAM_KEYS: Array<keyof TreeParams> = [
  'height',
  'radius',
  'trunkClearHeight',
  'crownWidthRatio',
  'taper',
  'flare',
  'branchCount',
  'gravity',
  'apicalDominance',
  'leafScale',
  'leafDensity',
  'vineFlowerDensity',
  'needleDensity',
  'colorTrunk',
  'colorLeafMain',
  'colorLeafTip',
  'colorFlower',
  'colorAccent',
  'barkType',
  'tonalMode',
  'barkRoughness',
  'barkNormalRelief',
  'wetnessGloss',
  'translucency',
  'refractionIOR',
  'subsurfaceThickness',
  'emissiveIntensity',
  'iridescenceAmount',
  'patternScale',
  'patternContrast',
  'hueShift',
  'multiColorEnabled',
  'multiColorPalette',
  'multiColorVariation',
];

const STEM_STRUCTURE_IDS = Object.keys(STEM_STRUCTURE_META) as StemStructureType[];
const CANOPY_ELEMENT_IDS = Object.keys(CANOPY_ELEMENT_META) as CanopyElementType[];
const SURFACE_ELEMENT_IDS = Object.keys(SURFACE_ELEMENT_META) as SurfaceElementType[];
const HANGING_ELEMENT_IDS = Object.keys(HANGING_ELEMENT_META) as HangingElementType[];
const TONAL_MODE_IDS = Object.keys(TONAL_SHADER_META) as TonalShaderMode[];
const BARK_TYPE_IDS = CURATED_BARK_TYPES as BarkType[];

const joinIds = (ids: readonly string[]) => ids.join(',');

function shortHint(label: string, maxWords = 4): string {
  return (label || '')
    .replace(/^[0-9.✨\s]+/, '')
    .replace(/[()]/g, '')
    .split(/[\/,&]/)[0]
    .trim()
    .split(/\s+/)
    .slice(0, maxWords)
    .join(' ')
    .toLowerCase();
}

function joinIdsWithHints<T extends string>(
  ids: readonly T[],
  meta: Record<T, { label: string }>
): string {
  return ids.map((id) => `${id}(${shortHint(meta[id]?.label || id)})`).join(',');
}

function joinBarkIdsWithHints(ids: readonly string[]): string {
  return ids
    .map((id) => {
      const label = (BARK_TYPE_META as any)[id]?.label || id;
      return `${id}(${shortHint(label, 3)})`;
    })
    .join(',');
}

const TAB_GUIDANCE: Record<SculptPartTab, string> = {
  stem: `stemStructure IDs: ${joinIdsWithHints(STEM_STRUCTURE_IDS, STEM_STRUCTURE_META)}`,
  branches: `stemStructure IDs: ${joinIdsWithHints(STEM_STRUCTURE_IDS, STEM_STRUCTURE_META)}`,
  canopy: `canopyElement IDs: ${joinIdsWithHints(CANOPY_ELEMENT_IDS, CANOPY_ELEMENT_META)}`,
  surface: `surfaceElement IDs: ${joinIdsWithHints(SURFACE_ELEMENT_IDS, SURFACE_ELEMENT_META)}`,
  hanging: `hangingElement IDs: ${joinIdsWithHints(HANGING_ELEMENT_IDS, HANGING_ELEMENT_META)}`,
  leaf: `leaf patch (sin IDs de estructura)`,
  flower: `flower patch (flor 3D paramétrica): symmetry(actinomorphic|zygomorphic|tubular_trumpet|campanulate|papilionaceous|capitulum_composite|alien_jar), pattern(solid|base_tip_gradient|contrasting_veins|mottled_orchid|central_eye_throat|bioluminescent), inflorescence(solitary|raceme_spike|umbel|corymb|dense_capitulum)`,
};

function buildDynamicCatalog(tab: SculptPartTab): string {
  return `IDs válidos (id=pista semántica): ${TAB_GUIDANCE[tab]}\nbarkType: ${joinBarkIdsWithHints(BARK_TYPE_IDS)}\ntonalMode: ${joinIds(TONAL_MODE_IDS)}`;
}

function parseLooseJson(raw: string): any | null {
  const clean = (raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const i0 = clean.indexOf('{');
  if (i0 === -1) return null;
  const i1 = clean.lastIndexOf('}');
  const sub = (i1 > i0 ? clean.slice(i0, i1 + 1) : clean.slice(i0))
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/[\u0000-\u0019]+/g, ' ');
  try {
    return JSON.parse(sub);
  } catch {
    return null;
  }
}

/**
 * Rebuilds JSON that Ollama cut off with done_reason="length" (num_predict hit).
 * Scans the fragment, closes open strings/objects/arrays, and if that is not
 * valid JSON it trims back to the previous comma and retries. This lets us keep
 * every complete key before the truncation point instead of losing the reply.
 */
function lastCommaOutsideString(input: string): number {
  let inString = false;
  let escaped = false;
  let last = -1;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === ',') last = i;
  }
  return last;
}

function closeJsonFragment(input: string): string | null {
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}' || ch === ']') {
      if (!stack.length) return null;
      stack.pop();
    }
  }
  if (!stack.length && !inString) return input;
  let out = input.replace(/[\s,]+$/, '');
  if (/:$/.test(out)) out += 'null';
  if (inString) out += '"';
  for (let i = stack.length - 1; i >= 0; i--) out += stack[i] === '{' ? '}' : ']';
  return out;
}

export function repairTruncatedJson(raw: string): any | null {
  const clean = (raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const i0 = clean.indexOf('{');
  if (i0 === -1) return null;
  let fragment = clean.slice(i0);
  for (let attempt = 0; attempt < 80; attempt++) {
    const closed = closeJsonFragment(fragment);
    if (closed) {
      const candidate = closed.replace(/,\s*([}\]])/g, '$1').replace(/[\u0000-\u0019]+/g, ' ');
      try {
        const parsed = JSON.parse(candidate);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // keep trimming
      }
    }
    const cut = lastCommaOutsideString(fragment);
    if (cut <= 0) break;
    fragment = fragment.slice(0, cut);
  }
  return null;
}

function pickKnown<T extends object>(
  source: any,
  keys: Array<keyof T>
): Partial<T> {
  const out: Partial<T> = {};
  if (!source || typeof source !== 'object') return out;
  for (const key of keys) {
    const value = (source as any)[key];
    if (value === undefined || value === null) continue;
    if (typeof value === 'number' && !Number.isFinite(value)) continue;
    (out as any)[key] = value;
  }
  return out;
}

function clampNumber(value: unknown, min: number, max: number): number | undefined {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

function normalizeLeafContourPoints(value: unknown): Array<[number, number]> | undefined {
  if (!Array.isArray(value)) return undefined;
  const pts: Array<[number, number]> = [];
  for (const p of value) {
    let x: number | undefined;
    let y: number | undefined;
    if (Array.isArray(p) && p.length >= 2) {
      x = clampNumber(p[0], 0, 1);
      y = clampNumber(p[1], 0, 1);
    } else if (p && typeof p === 'object') {
      const po = p as any;
      x = clampNumber(po.x ?? po[0], 0, 1);
      y = clampNumber(po.y ?? po[1], 0, 1);
    }
    if (x === undefined || y === undefined) continue;
    pts.push([x, y]);
    if (pts.length >= 16) break;
  }
  return pts.length >= 8 ? pts : undefined;
}


function normalizeFlowerPatch(flower: any): Partial<CustomFlowerDesign> {
  if (!flower || typeof flower !== 'object') return {};
  // accept petalContourPoints in [[x,y]] or {x,y}
  const f: any = { ...flower };
  if (Array.isArray(f.petalContourPoints)) {
    const pts = f.petalContourPoints.map((p: any) => {
      if (Array.isArray(p) && p.length >= 2) return { x: Number(p[0]), y: Number(p[1]) };
      if (p && typeof p === 'object') return { x: Number(p.x), y: Number(p.y) };
      return null;
    }).filter((p: any) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
    if (pts.length >= 4) f.petalContourPoints = pts;
    else delete f.petalContourPoints;
  }
  // map common aliases
  if (f.flowerColorBase && !f.colorPetalBase) f.colorPetalBase = f.flowerColorBase;
  if (f.flowerColorTip && !f.colorPetalTip) f.colorPetalTip = f.flowerColorTip;
  if (f.colorFlowerBase && !f.colorPetalBase) f.colorPetalBase = f.colorFlowerBase;
  if (f.colorFlowerTip && !f.colorPetalTip) f.colorPetalTip = f.colorFlowerTip;
  try {
    const cleaned = clampFlowerDesign(f);
    // only keep keys that were actually present-ish to avoid overwriting everything? but clamp fills defaults.
    // return full cleaned patch; merging with current happens in UI.
    // strip id/name metadata
    const { id, name, isBuiltin, createdAt, description, ...rest } = cleaned as any;
    // keep contour points from cleaned
    return rest as Partial<CustomFlowerDesign>;
  } catch {
    return {};
  }
}
function normalizeLeafPatch(leaf: any): Partial<CustomLeafDesign> {
  const patch = pickKnown<CustomLeafDesign>(leaf, LEAF_KEYS);
  const spiral = clampNumber(patch.spiralCurl, 0, 1);
  if (spiral !== undefined) patch.spiralCurl = spiral;
  const pitcher = clampNumber(patch.pitcherHollow, 0, 1);
  if (pitcher !== undefined) patch.pitcherHollow = pitcher;
  const rim = clampNumber(patch.rimLift, 0, 1);
  if (rim !== undefined) patch.rimLift = rim;
  const wings = clampNumber(patch.radialWings, 1, 6);
  if (wings !== undefined) patch.radialWings = Math.round(wings);
  const arch = clampNumber(patch.archBend, -1, 1);
  if (arch !== undefined) patch.archBend = arch;
  const cross = clampNumber(patch.crossCup, -1, 1);
  if (cross !== undefined) patch.crossCup = cross;
  const twist = clampNumber(patch.twistDeg, -180, 180);
  if (twist !== undefined) patch.twistDeg = twist;
  const marginWave = clampNumber(patch.marginWave, 0, 1);
  if (marginWave !== undefined) patch.marginWave = marginWave;
  const contour = normalizeLeafContourPoints((patch as any).leafContourPoints);
  if (contour) (patch as any).leafContourPoints = contour;
  else delete (patch as any).leafContourPoints;
  return patch;
}

// Alias de rescate: si el modelo devuelve sizeMultiplier en leaf, mapear a leafScale (params).
function extractLeafScaleAlias(leaf: any): number | undefined {
  if (!leaf || typeof leaf !== 'object') return undefined;
  const v = clampNumber((leaf as any).sizeMultiplier ?? (leaf as any).leafScale ?? (leaf as any).size, 0.05, 5);
  return v;
}

function normalizeTrunkRadiusProfile(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const raw = value
    .slice(0, 12)
    .map((n) => (typeof n === 'string' ? Number(n) : n))
    .filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
  if (raw.length < 8) return undefined;

  const maxVal = Math.max(...raw.map((n) => Math.abs(n)), 0);
  const scaled = maxVal > 2.5 && maxVal > 0 ? raw.map((n) => n / maxVal) : raw;

  const pts = scaled
    .map((n) => clampNumber(n, 0.2, 2.2))
    .filter((n): n is number => n !== undefined);
  return pts.length >= 8 ? pts : undefined;
}

function normalizeCrossSectionPoints(value: unknown): Array<{ x: number; y: number }> | undefined {
  if (!Array.isArray(value)) return undefined;
  const raw: Array<{ x: number; y: number }> = [];
  for (const p of value) {
    let x: number | undefined;
    let y: number | undefined;
    if (Array.isArray(p) && p.length >= 2) {
      const nx = typeof p[0] === 'string' ? Number(p[0]) : p[0];
      const ny = typeof p[1] === 'string' ? Number(p[1]) : p[1];
      x = typeof nx === 'number' && Number.isFinite(nx) ? nx : undefined;
      y = typeof ny === 'number' && Number.isFinite(ny) ? ny : undefined;
    } else if (p && typeof p === 'object') {
      const po = p as any;
      const nx = typeof (po.x ?? po[0]) === 'string' ? Number(po.x ?? po[0]) : (po.x ?? po[0]);
      const ny = typeof (po.y ?? po[1]) === 'string' ? Number(po.y ?? po[1]) : (po.y ?? po[1]);
      x = typeof nx === 'number' && Number.isFinite(nx) ? nx : undefined;
      y = typeof ny === 'number' && Number.isFinite(ny) ? ny : undefined;
    }
    if (x === undefined || y === undefined) continue;
    raw.push({ x, y });
    if (raw.length >= 16) break;
  }
  if (raw.length < 6) return undefined;

  // Si la IA devuelve valores grandes (ej. > 2.5), auto-normalizar dividiendo por el máximo (mantiene la forma) en lugar de descartar/recortar.
  const maxAbs = raw.reduce((m, p) => Math.max(m, Math.abs(p.x), Math.abs(p.y)), 0);
  const scaled = maxAbs > 2.5 && maxAbs > 0 ? raw.map((p) => ({ x: p.x / maxAbs, y: p.y / maxAbs })) : raw;

  const pts = scaled
    .map((p) => {
      const x = clampNumber(p.x, -1.0, 1.0);
      const y = clampNumber(p.y, -1.0, 1.0);
      if (x === undefined || y === undefined) return null;
      return { x, y };
    })
    .filter((p): p is { x: number; y: number } => p !== null);

  return pts.length >= 6 ? pts : undefined;
}

function normalizeElementPatch(element: any): Partial<CustomBotanicalElement> {
  const patch = pickKnown<CustomBotanicalElement>(element, ELEMENT_KEYS);

  // Validate structure IDs against real catalogs; keep valid values so they are applied.
  if (typeof patch.stemStructure === 'string') {
    const v = patch.stemStructure.trim() as StemStructureType;
    if (STEM_STRUCTURE_IDS.includes(v)) patch.stemStructure = v;
    else delete patch.stemStructure;
  }
  if (typeof patch.canopyElement === 'string') {
    const v = patch.canopyElement.trim() as CanopyElementType;
    if (CANOPY_ELEMENT_IDS.includes(v)) patch.canopyElement = v;
    else delete patch.canopyElement;
  }
  if (typeof patch.surfaceElement === 'string') {
    const v = patch.surfaceElement.trim() as SurfaceElementType;
    if (SURFACE_ELEMENT_IDS.includes(v)) patch.surfaceElement = v;
    else delete patch.surfaceElement;
  }
  if (typeof patch.hangingElement === 'string') {
    const v = patch.hangingElement.trim() as HangingElementType;
    if (HANGING_ELEMENT_IDS.includes(v)) patch.hangingElement = v;
    else delete patch.hangingElement;
  }

  if (typeof patch.trunkCurvePoints !== 'undefined') {
    const pts = patch.trunkCurvePoints;
    patch.trunkCurvePoints = Array.isArray(pts)
      ? pts
          .slice(0, 12)
          .map((n) => clampNumber(n, -0.6, 0.6))
          .filter((n): n is number => n !== undefined)
      : undefined;
    if (patch.trunkCurvePoints && patch.trunkCurvePoints.length < 4) {
      delete patch.trunkCurvePoints;
    }
  }

  const radiusProfile = normalizeTrunkRadiusProfile((patch as any).trunkRadiusProfile);
  if (radiusProfile) (patch as any).trunkRadiusProfile = radiusProfile;
  else delete (patch as any).trunkRadiusProfile;

  const crossPts = normalizeCrossSectionPoints((patch as any).crossSectionPoints);
  if (crossPts) {
    (patch as any).crossSectionPoints = crossPts;
    if (!patch.crossSectionProfile) patch.crossSectionProfile = 'custom_polygon';
  } else {
    delete (patch as any).crossSectionPoints;
  }

  const clampFields: Array<[keyof CustomBotanicalElement, number, number]> = [
    ['fluteCount', 2, 24],
    ['radialDepth', 0, 1],
    ['radialSides', 3, 32],
    ['twistAngle', -3.2, 3.2],
    ['taperRatio', 0.05, 1.5],
    ['trunkBentS', -1, 1],
    ['trunkLeanAngle', -1.2, 1.2],
    ['stemCount', 1, 12],
    ['branchSpread', 0, 2],
    ['branchDroop', -1, 1.5],
    ['primaryBranchCount', 0, 24],
    ['branchChaos', 0, 1],
    ['stemBraidTurns', 0, 8],
    ['stemBraidFusion', 0, 1],
    ['internodeRingCount', 0, 40],
    ['internodeRingRelief', 0, 1],
    ['internodeZigzag', 0, 1],
    ['buttressCount', 0, 16],
    ['buttressHeight', 0, 1],
    ['buttressProjection', 0, 2],
    ['buttressFlare', 0, 2],
    ['ringMarking', 0, 1],
    ['basalLean', -1, 1],
    ['forkHeight', 0, 1],
    ['organicAxisNoise', 0, 1],
    ['petalOpenness', 0, 2],
    ['petalCupping', 0, 2],
    ['petalTwistDeg', -180, 180],
    ['petalMarginWave', 0, 1],
    ['capDomeHeight', 0, 2],
    ['capSpotDensity', 0, 1],
    ['gillCount', 0, 120],
    ['spiralTurns', 0, 20],
    ['spiralArms', 1, 12],
    ['filamentCount', 0, 200],
    ['filamentLength', 0, 5],
    ['padLayers', 0, 12],
    ['lobeCount', 1, 24],
    ['cupDepth', 0, 2],
    ['leafSerration', 0, 1],
    ['thornDensity', 0, 2],
    ['thornLength', 0, 2],
    ['thornCurvature', -2, 2],
    ['trunkRadius', 0.01, 10],
    ['trunkHeight', 0.1, 120],
  ];

  for (const [key, min, max] of clampFields) {
    const v = clampNumber((patch as any)[key], min, max);
    if (v === undefined) continue;
    // integer-ish fields
    if (['fluteCount', 'radialSides', 'stemCount', 'primaryBranchCount', 'internodeRingCount', 'buttressCount', 'gillCount', 'spiralArms', 'filamentCount', 'padLayers', 'lobeCount'].includes(String(key))) {
      (patch as any)[key] = Math.round(v);
    } else {
      (patch as any)[key] = v;
    }
  }

  return patch;
}

function wantsGiantScale(text: string): boolean {
  return /\b(gigante|gigantes|enorme|enormes|colosal|colosales|monumental|monumentales|masiv[oa]s?|tit[aá]nic[oa]s?|titanic|huge|giant|towering|mega|immens[eo]s?|inmens[oa]s?)\b/i.test(
    text || ''
  );
}

function normalizeParamsPatch(params: any, opts?: { allowGiantScale?: boolean }): Partial<TreeParams> {
  const patch = pickKnown<TreeParams>(params, PARAM_KEYS);
  const src = params && typeof params === 'object' ? (params as any) : {};

  // Alias de rescate: modelos pequeños inventan colorVeins / veinColor en vez de colorAccent.
  if (patch.colorAccent === undefined) {
    const veinColor = src.colorVeins ?? src.veinColor ?? src.colorVein;
    if (typeof veinColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(veinColor.trim())) {
      (patch as any).colorAccent = veinColor.trim().toLowerCase();
    }
  }

  // Alias de rescate: si piden neón/bioluminiscente (por texto o por tonalMode inventado), mapear al shader real.
  const tonalRaw = typeof src.tonalMode === 'string' ? src.tonalMode.trim().toLowerCase() : '';
  const intentText = JSON.stringify(src).toLowerCase();
  const wantsBiolum = /biolum|glow|lumin/.test(tonalRaw) || /biolum|luminiscen|brill/.test(intentText);
  const wantsNeonVein =
    /neon.*vein|vein.*neon|caladium/.test(tonalRaw) ||
    ((/neon|neón/.test(tonalRaw) || /ne[oó]n|venas/.test(intentText)) && /vein|vena/.test(intentText));
  const wantsNeon = /neon|neón/.test(tonalRaw) || /ne[oó]n/.test(intentText);

  if (typeof patch.tonalMode === 'string') {
    const v = patch.tonalMode.trim() as TonalShaderMode;
    if (TONAL_MODE_IDS.includes(v)) {
      patch.tonalMode = v;
    } else {
      // tonalMode inventado: intentar rescatar por intención
      if (wantsNeonVein || (wantsNeon && /vein|vena/.test(intentText))) {
        patch.tonalMode = 'caladium_neon_vein' as TonalShaderMode;
      } else if (wantsBiolum) {
        patch.tonalMode = 'bioluminescent_abyss' as TonalShaderMode;
      } else {
        delete patch.tonalMode;
      }
    }
  } else if (wantsNeonVein || (wantsNeon && /vein|vena/.test(intentText))) {
    patch.tonalMode = 'caladium_neon_vein' as TonalShaderMode;
  } else if (wantsBiolum) {
    patch.tonalMode = 'bioluminescent_abyss' as TonalShaderMode;
  }

  // Si el modo es de venas neón/bioluminiscente y no hay colorAccent, poner un acento coherente.
  if (patch.colorAccent === undefined) {
    if (patch.tonalMode === 'caladium_neon_vein') (patch as any).colorAccent = '#39ff14';
    else if (
      patch.tonalMode === 'bioluminescent_abyss' ||
      patch.tonalMode === 'nebula_biolum_crystal' ||
      patch.tonalMode === 'biolum_translucent_fungi'
    ) {
      (patch as any).colorAccent = '#7cff6b';
    }
  }

  if (typeof patch.barkType === 'string' && !BARK_TYPE_IDS.includes(patch.barkType as BarkType)) {
    delete patch.barkType;
  }
  if (typeof patch.tonalMode === 'string' && !TONAL_MODE_IDS.includes(patch.tonalMode as TonalShaderMode)) {
    delete patch.tonalMode;
  }

  // Escala proporcional: evita gigantismos por defecto; solo se amplía si el usuario pide algo gigante.
  const allowGiant = !!opts?.allowGiantScale;
  const heightMax = allowGiant ? 120 : 8.0;
  const heightMin = 0.8;
  const radiusMax = allowGiant ? 10 : 0.95;
  const radiusMin = 0.08;

  const numClamp: Array<[keyof TreeParams, number, number]> = [
    ['height', heightMin, heightMax],
    ['radius', radiusMin, radiusMax],
    ['trunkClearHeight', 0, 1],
    ['crownWidthRatio', 0.1, 3],
    ['taper', 0.1, 2],
    ['flare', 0, 3],
    ['branchCount', 0, 30],
    ['gravity', -1, 2],
    ['apicalDominance', 0, 2],
    ['leafScale', 0.05, 5],
    ['leafDensity', 0, 3],
    ['vineFlowerDensity', 0, 3],
    ['needleDensity', 0, 3],
    ['barkRoughness', 0, 1],
    ['barkNormalRelief', 0, 2],
    ['wetnessGloss', 0, 1],
    ['translucency', 0, 1],
    ['refractionIOR', 1, 2.5],
    ['subsurfaceThickness', 0, 2],
    ['emissiveIntensity', 0, 3],
    ['iridescenceAmount', 0, 1],
    ['patternScale', 0.05, 10],
    ['patternContrast', 0, 2],
    ['hueShift', -180, 180],
    ['multiColorVariation', 0, 1],
  ];
  for (const [k, min, max] of numClamp) {
    const v = clampNumber((patch as any)[k], min, max);
    if (v === undefined) continue;
    (patch as any)[k] = v;
  }

  const hexKeys: Array<keyof TreeParams> = ['colorTrunk', 'colorLeafMain', 'colorLeafTip', 'colorFlower', 'colorAccent'];
  for (const k of hexKeys) {
    const v = (patch as any)[k];
    if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim())) (patch as any)[k] = v.trim().toLowerCase();
    else if (typeof v === 'string') delete (patch as any)[k];
  }

  return patch;
}

const SYSTEM_PROMPT =
  'Eres un Technical Artist 3D botánico. Responde SIEMPRE con un único JSON válido y compacto en UNA sola línea, sin markdown ni explicaciones.';

function buildPrompt(req: SculptPartRequest): string {
  const catalog = buildDynamicCatalog(req.activeTab);
  const userText = (req.userText || '').trim().slice(0, 240);

  // Prompt compacto (<1800 chars) para evitar truncado de prompt_eval en Ollama.

  const example =
    req.activeTab === 'leaf'
      ? '{"name":"hoja","reasoning":"ok","leaf":{"spiralCurl":0,"radialWings":1,"pitcherHollow":0,"rimLift":0,"archBend":0.1,"twistDeg":-8,"marginWave":0.25,"leafContourPoints":[[0.5,0.0],[0.62,0.08],[0.78,0.22],[0.92,0.42],[0.74,0.58],[0.68,0.76],[0.56,0.92],[0.5,1.0],[0.44,0.92],[0.32,0.76],[0.26,0.58],[0.08,0.42],[0.22,0.22],[0.38,0.08]]},"params":{"leafScale":2.1,"colorLeafMain":"#2f7a3e","colorLeafTip":"#8fd97a","colorAccent":"#d7f5a2","tonalMode":"caladium_neon_vein"}}'
      : req.activeTab === 'flower'
      ? '{"name":"flor","reasoning":"ok","flower":{"symmetry":"zygomorphic","petalCount":5,"whorlLayers":1,"petalOpenness":0.9,"fusionRatio":0.05,"petalLength":0.9,"petalWidth":0.35,"petalCupping":0.15,"petalArch":0.1,"marginRuffle":0.1,"petalTwist":4,"lipPetalScale":1.8,"lipPetalDroop":0.5,"stamenCount":6,"stamenLength":0.3,"pistilLength":0.35,"stigmaLobes":3,"sepalCount":3,"sepalLength":0.4,"inflorescence":"solitary","pattern":"mottled_orchid","colorPetalBase":"#fdf4ff","colorPetalTip":"#e879f9","colorThroat":"#facc15","colorStamen":"#f59e0b","petalContourPoints":[[0.05,0],[0.28,0.18],[0.42,0.48],[0.28,0.82],[0.08,1],[0,0.7]]},"params":{"colorFlower":"#e879f9"}}'
      : req.activeTab === 'canopy'
      ? '{"name":"copa","reasoning":"ok","customElement":{"canopyElement":"hanging_bell_cluster","petalOpenness":0.8},"params":{"colorFlower":"#f472b6"}}'
      : req.activeTab === 'surface'
      ? '{"name":"corteza","reasoning":"ok","customElement":{"surfaceElement":"cactus_areole_spine_bursts","thornDensity":0.8},"params":{"barkType":"cactus_ribs"}}'
      : req.activeTab === 'hanging'
      ? '{"name":"colgantes","reasoning":"ok","customElement":{"hangingElement":"aerial_root_curtains","filamentCount":36},"params":{"colorLeafMain":"#6b8e4e"}}'
      : '{"name":"tronco","reasoning":"ok","customElement":{"stemStructure":"baobab_pachycaul_bottle","buttressFlare":0.7,"trunkRadius":0.35,"trunkRadiusProfile":[1.35,1.8,1.45,1.1,0.9,0.75,0.55,0.38],"crossSectionPoints":[[0.95,0.0],[0.48,0.72],[-0.28,0.86],[-0.9,0.25],[-0.82,-0.45],[-0.2,-0.92],[0.5,-0.78],[0.9,-0.2]]},"params":{"height":2.8,"radius":0.35,"barkType":"deep_fissured"}}';

  const leafKeysHint =
    req.activeTab === 'leaf'
      ? 'Claves hoja: spiralCurl(0-1),radialWings(1-6),pitcherHollow(0-1),rimLift(0-1),archBend,twistDeg,marginWave. Regla morfológica: deja spiralCurl:0, radialWings:1, pitcherHollow:0 y rimLift:0 salvo pedido explícito.\n'
      : req.activeTab === 'flower'
      ? 'Claves flor: symmetry(actinomorphic|zygomorphic|tubular_trumpet|campanulate|papilionaceous|capitulum_composite|alien_jar), petalCount(3-32), whorlLayers(1-8), layerScaleDecay, layerAngleOffset, petalOpenness(-0.3..1.4), fusionRatio(0-1), petalLength, petalWidth, petalThickness, marginRuffle, petalArch, petalCupping, petalTwist, lipPetalScale, lipPetalDroop, receptacleRadius/Height, stamenCount/Length/Spread, antherSize, pistilLength/Thickness, stigmaLobes, sepalCount/Length/Reflex, inflorescence(solitary|raceme_spike|umbel|corymb|dense_capitulum), floretCount, pedicelLength, pattern(solid|base_tip_gradient|contrasting_veins|mottled_orchid|central_eye_throat|bioluminescent), colorPetalBase/Tip/Throat/Stamen/Pistil(antherColor), translucency, velvetRoughness, petalContourPoints [[x,y]..] 8-16.\n'
      : '';

  const freeFormHint =
    req.activeTab === 'leaf'
      ? 'OBLIGATORIO en leaf: incluye leafContourPoints con 10-14 coordenadas [x,y] ORIGINALES.'
      : req.activeTab === 'flower'
      ? 'OBLIGATORIO en flower: incluye petalContourPoints con 8-14 puntos [x,y] (x=ancho mitad, y=largo 0-1) ORIGINALES según la descripción; define simetría, apertura, fusión, órganos y patrón.'
      : req.activeTab === 'stem'
      ? 'OBLIGATORIO en stem: incluye trunkRadiusProfile (8-10) y crossSectionPoints (8-12) ORIGINALES.'
      : 'Si la forma es especial/no convencional, genera trunkRadiusProfile y/o crossSectionPoints además de deformadores.';
  return `Instrucción: "${userText}"
Tab:${req.activeTab}
${catalog}
${leafKeysHint}${freeFormHint}
Responde SOLO JSON 1 línea (sin markdown). Devuelve SOLO claves que cambien (nunca todas). No inventes claves. No anides params en customElement. PROHIBIDO reciclar presets estáticos: esculpe geometría original acorde a la descripción.
Ej:${example}`;
}

function normalizeLocalUrl(url: string): string {
  // Windows resolves "localhost" to ::1 first; Ollama binds 127.0.0.1 only, which
  // produces "signal timed out" after the IPv6 connect hangs. Force IPv4.
  return (url || '').replace(/localhost/gi, '127.0.0.1');
}

function errorStack(err: unknown): string {
  if (err instanceof Error) return err.stack || `${err.name}: ${err.message}`;
  return String(err);
}

function logAiDebug(
  level: 'info' | 'request' | 'response' | 'error',
  message: string,
  data?: unknown
): void {
  const entry = { timestamp: new Date().toISOString(), level, message, data };
  try {
    if (level === 'error') console.error('[AI Sculpt]', message, data);
    else console.log('[AI Sculpt]', message, data);
  } catch {
    // console may be unavailable in some embedded runtimes
  }
  try {
    void fetch('/api/debug/ai-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // fetch unavailable (pure Node context): console log above already has it
  }
}

async function callOllama(req: SculptPartRequest, prompt: string) {
  const base = normalizeLocalUrl(req.aiConfig.endpointUrl || 'http://127.0.0.1:11434').replace(
    /\/+$/,
    ''
  );
  const model = req.aiConfig.modelName || 'qwen2.5vl:3b';
  const url = `${base}/api/chat`;
  const startedAt = Date.now();
  logAiDebug('request', 'Ollama chat request', {
    url,
    model,
    provider: req.aiConfig.provider,
    promptChars: prompt.length,
    numCtx: 4096,
    numPredict: 650,
    think: false,
  });
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(300000),
      body: JSON.stringify({
        model,
        stream: false,
        keep_alive: '15m',
        format: 'json',
        think: false,
        options: {
          temperature: req.aiConfig.temperature ?? 0.35,
          num_predict: 650,
          num_ctx: 4096,
          repeat_penalty: 1.18,
        },
        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT,
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
      }),
    });
    const elapsedMs = Date.now() - startedAt;
    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      logAiDebug('error', `Ollama HTTP ${response.status}`, {
        url,
        model,
        elapsedMs,
        errorBody: errorBody.slice(0, 4000),
      });
      throw new Error(`Ollama respondió ${response.status}. ¿Está corriendo "ollama serve"?`);
    }
    const rawText = await response.text();
    let data: any = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
    const text = data?.message?.content || data?.response || rawText;
    logAiDebug('response', 'Ollama raw response', {
      url,
      model,
      elapsedMs,
      rawResponse: rawText.slice(0, 6000),
      contentChars: typeof text === 'string' ? text.length : 0,
    });
    return {
      text,
      providerUsed: `Ollama Local (${model})`,
    };
  } catch (err) {
    logAiDebug('error', 'Ollama request failed', {
      url,
      model,
      elapsedMs: Date.now() - startedAt,
      stack: errorStack(err),
    });
    throw err;
  }
}

async function callOpenAiCompatible(req: SculptPartRequest, prompt: string) {
  const base = normalizeLocalUrl(
    req.aiConfig.endpointUrl ||
      (req.aiConfig.provider === 'lmstudio'
        ? 'http://127.0.0.1:1234/v1'
        : 'http://127.0.0.1:8080/v1')
  ).replace(/\/+$/, '');
  const url = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
  const model = req.aiConfig.modelName || 'local-model';
  const startedAt = Date.now();
  logAiDebug('request', 'OpenAI-compatible chat request', {
    url,
    model,
    provider: req.aiConfig.provider,
    promptChars: prompt.length,
  });
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(300000),
      body: JSON.stringify({
        model,
        temperature: req.aiConfig.temperature ?? 0.35,
        max_tokens: 560,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
      }),
    });
    const elapsedMs = Date.now() - startedAt;
    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      logAiDebug('error', `OpenAI-compatible HTTP ${response.status}`, {
        url,
        model,
        elapsedMs,
        errorBody: errorBody.slice(0, 4000),
      });
      throw new Error(`El proveedor local respondió ${response.status}.`);
    }
    const rawText = await response.text();
    let data: any = null;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
    const text = data?.choices?.[0]?.message?.content || '';
    logAiDebug('response', 'OpenAI-compatible raw response', {
      url,
      model,
      elapsedMs,
      rawResponse: rawText.slice(0, 6000),
      contentChars: typeof text === 'string' ? text.length : 0,
    });
    return {
      text,
      providerUsed:
        req.aiConfig.provider === 'lmstudio' ? `LM Studio (${model})` : `llama.cpp (${model})`,
    };
  } catch (err) {
    logAiDebug('error', 'OpenAI-compatible request failed', {
      url,
      model,
      elapsedMs: Date.now() - startedAt,
      stack: errorStack(err),
    });
    throw err;
  }
}

async function callCloud(req: SculptPartRequest, prompt: string) {
  const url = '/api/ai/design-from-text';
  const startedAt = Date.now();
  logAiDebug('request', 'Cloud design-from-text request', {
    url,
    provider: req.aiConfig.provider,
    promptChars: prompt.length,
  });
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(300000),
      body: JSON.stringify({
        description: `[ESCULTURA 3D · PESTAÑA ${req.activeTab}] ${req.userText}\n\n${prompt}`,
        customParts: [],
      }),
    });
    const rawText = await response.text();
    const elapsedMs = Date.now() - startedAt;
    let payload: any = null;
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }
    if (!response.ok || !payload?.ok || !payload?.result) {
      logAiDebug('error', 'Cloud sculpt failed', {
        url,
        elapsedMs,
        httpStatus: response.status,
        rawResponse: rawText.slice(0, 6000),
      });
      throw new Error(payload?.error || 'La IA en nube no pudo esculpir la pieza.');
    }
    const text = JSON.stringify(payload.result);
    logAiDebug('response', 'Cloud raw response', {
      url,
      elapsedMs,
      rawResponse: rawText.slice(0, 6000),
      contentChars: text.length,
    });
    return {
      text,
      providerUsed: payload.providerUsed || 'IA Nube (Texto → 3D)',
    };
  } catch (err) {
    logAiDebug('error', 'Cloud request failed', {
      url,
      elapsedMs: Date.now() - startedAt,
      stack: errorStack(err),
    });
    throw err;
  }
}

export async function sculptPartWithAI(req: SculptPartRequest): Promise<SculptPartResult> {
  const startedAt = Date.now();
  const text = (req.userText || '').trim();
  try {
    if (text.length < 2) {
      throw new Error('Describe qué quieres esculpir (ej: "haz el tronco más retorcido").');
    }

    const prompt = buildPrompt(req);
    const provider = req.aiConfig.provider;
    const model = req.aiConfig.modelName || '';
    const endpoint =
      provider === 'ollama'
        ? normalizeLocalUrl(req.aiConfig.endpointUrl || 'http://127.0.0.1:11434')
        : req.aiConfig.endpointUrl || '';
    logAiDebug('info', 'Sculpt started', {
      userText: text,
      activeTab: req.activeTab,
      provider,
      model,
      endpoint,
      promptChars: prompt.length,
      systemPromptChars: SYSTEM_PROMPT.length,
    });

    let reply: { text: string; providerUsed: string };
    if (provider === 'ollama') {
      reply = await callOllama(req, prompt);
    } else if (provider === 'lmstudio' || provider === 'llamacpp_openai') {
      reply = await callOpenAiCompatible(req, prompt);
    } else {
      reply = await callCloud(req, prompt);
    }

    let parsed = parseLooseJson(reply.text);
    if (!parsed) {
      // Autoreparación: si el JSON empieza por '{' pero se cortó (límite de tokens),
      // cerramos llaves/corchetes pendientes e intentamos recuperar los campos ya llegados.
      parsed = repairTruncatedJson(reply.text);
      if (parsed) {
        logAiDebug('info', 'Recovered truncated JSON response', {
          elapsedMs: Date.now() - startedAt,
          rawChars: reply.text.length,
        });
      }
    }
    if (!parsed && provider === 'ollama') {
      // Reintento con format json simple si el modelo devolvió texto con ruido
      logAiDebug('info', 'Ollama JSON parse failed, retrying once', {
        elapsedMs: Date.now() - startedAt,
        rawChars: reply.text.length,
      });
      const retry = await callOllama(req, prompt);
      parsed = parseLooseJson(retry.text);
      if (!parsed) {
        parsed = repairTruncatedJson(retry.text);
        if (parsed) {
          logAiDebug('info', 'Recovered truncated JSON response (retry)', {
            elapsedMs: Date.now() - startedAt,
            rawChars: retry.text.length,
          });
        }
      }
    }
    if (!parsed) {
      // Último intento de reparación antes de fallar (p. ej. JSON incompleto sin cierre).
      const raw = (reply.text || '').trim();
      if (raw.includes('{')) {
        parsed = repairTruncatedJson(raw);
        if (parsed) {
          logAiDebug('info', 'Recovered truncated JSON response (last-chance)', {
            elapsedMs: Date.now() - startedAt,
            rawChars: raw.length,
          });
        }
      }
    }
    if (!parsed) {
      throw new Error('La IA no devolvió un JSON válido. Prueba con una instrucción más concreta.');
    }

    // Some small models nest "leaf"/"params" inside customElement, and others return
    // a flat JSON at the root (e.g. qwen3-vl:2b). Accept both shapes.
    const allowGiantScale = wantsGiantScale(req.userText || '');
    const rawElement = parsed.customElement ?? parsed.element ?? parsed;
    const rawLeaf =
      parsed.leaf ?? parsed.leafPatch ?? (rawElement as any).leaf ?? (rawElement as any).leafPatch ?? parsed;
    const rawFlower =
      parsed.flower ?? parsed.flowerPatch ?? (rawElement as any).flower ?? (rawElement as any).flowerPatch ?? parsed;
    const rawParams =
      parsed.params ?? parsed.paramsPatch ?? (rawElement as any).params ?? (rawElement as any).paramsPatch ?? parsed;
    const elementPatch = normalizeElementPatch(rawElement);
    const leafPatch = normalizeLeafPatch(rawLeaf);
    const flowerPatch = normalizeFlowerPatch(rawFlower);
    const paramsPatch = normalizeParamsPatch(rawParams, { allowGiantScale });

    // Alias de rescate: sizeMultiplier (o leafScale/size) dentro de leaf -> params.leafScale
    const leafScaleAlias = extractLeafScaleAlias(rawLeaf);
    if (leafScaleAlias !== undefined && paramsPatch.leafScale === undefined) {
      paramsPatch.leafScale = leafScaleAlias;
    }

    // Flower: ensure canopy is flower when flowerPatch present
    if (Object.keys(flowerPatch).length > 0) {
      if (!elementPatch.canopyElement) (elementPatch as any).canopyElement = 'custom_flower_corolla';
      const anyFlower: any = rawFlower || {};
      if (typeof anyFlower.colorPetalTip === 'string' && !paramsPatch.colorFlower) (paramsPatch as any).colorFlower = anyFlower.colorPetalTip;
    }

    // Mirror AI-friendly aliases so macro geometry updates visibly in the viewer.
    if (typeof elementPatch.trunkRadius === 'number' && paramsPatch.radius === undefined) {
      paramsPatch.radius = elementPatch.trunkRadius;
    }
    if (typeof elementPatch.trunkHeight === 'number' && paramsPatch.height === undefined) {
      paramsPatch.height = elementPatch.trunkHeight;
    }
    // Escala proporcional: refuerza el tope también cuando los valores llegan por alias del elemento.
    if (!allowGiantScale) {
      if (typeof paramsPatch.height === 'number') paramsPatch.height = Math.min(8.0, Math.max(0.8, paramsPatch.height));
      if (typeof paramsPatch.radius === 'number') paramsPatch.radius = Math.min(0.95, Math.max(0.08, paramsPatch.radius));
      if (typeof elementPatch.trunkHeight === 'number') elementPatch.trunkHeight = Math.min(8.0, Math.max(0.8, elementPatch.trunkHeight));
      if (typeof elementPatch.trunkRadius === 'number') elementPatch.trunkRadius = Math.min(0.95, Math.max(0.08, elementPatch.trunkRadius));
    }

    if (
      Object.keys(elementPatch).length === 0 &&
      Object.keys(leafPatch).length === 0 &&
      Object.keys(flowerPatch).length === 0 &&
      Object.keys(paramsPatch).length === 0
    ) {
      throw new Error('La IA no devolvió parámetros aplicables. Reformula la instrucción.');
    }

    logAiDebug('info', 'Sculpt completed', {
      elapsedMs: Date.now() - startedAt,
      providerUsed: reply.providerUsed,
      elementKeys: Object.keys(elementPatch),
      leafKeys: Object.keys(leafPatch),
      flowerKeys: Object.keys(flowerPatch),
      paramsKeys: Object.keys(paramsPatch),
      suggestedName: typeof parsed.name === 'string' ? parsed.name.trim() : '',
    });

    return {
      elementPatch,
      leafPatch,
      flowerPatch,
      paramsPatch,
      suggestedName: typeof parsed.name === 'string' ? parsed.name.trim() : '',
      reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : '',
      providerUsed: reply.providerUsed,
    };
  } catch (err) {
    logAiDebug('error', 'Sculpt failed', {
      userText: text,
      activeTab: req.activeTab,
      provider: req.aiConfig.provider,
      model: req.aiConfig.modelName || '',
      elapsedMs: Date.now() - startedAt,
      stack: errorStack(err),
    });
    throw err;
  }
}
