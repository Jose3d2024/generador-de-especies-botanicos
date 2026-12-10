import * as THREE from 'three';
import {
  BarkType,
  CustomSculptTreeConfig,
  SculptBaseContourProfile,
  SculptFruitType,
  SculptLeafShape,
  SculptLimbKind,
  SculptLimbNode,
  SculptRootStyle,
  SculptSeedType,
} from '../types/botany';
import { VINE_LEAF_SHAPE_META } from './vineBotanyPrimitives';

export const SCULPT_ROOT_STYLE_META: Record<SculptRootStyle, { label: string }> = {
  auto: { label: '✨ Automático (Según Especie del Tronco)' },
  buttress_wood: { label: '🌳 Raíces Tabulares / Leñosas' },
  palm_fibrous: { label: '🌴 Cepellón Fibroso de Palmera (Adventicias)' },
  stilt_arch: { label: '🕸️ Raíces Zanco / Aéreas (Manglar / Pandanus)' },
};

const CONTOUR_BINS = 72;

export function buildPresetRadialContour(
  lobeCount: number,
  valleyDepth: number,
  asymmetry = 0.12,
  phase = 0.25
): number[] {
  const bins: number[] = [];
  for (let k = 0; k < CONTOUR_BINS; k++) {
    const theta = (k / CONTOUR_BINS) * Math.PI * 2;
    const primary = Math.cos(theta * lobeCount + phase + Math.sin(theta * 2) * asymmetry * 1.4);
    const harmonic = Math.cos(theta * (lobeCount * 2 - 1) - phase * 1.3) * 0.24;
    const bulge = Math.sin(theta * 3 + 0.7) * asymmetry;
    const shaped = primary >= 0 ? Math.pow(primary, 0.75) : -Math.pow(-primary, 1.35);
    const r = 1.0 + (shaped * 0.72 + harmonic + bulge) * valleyDepth;
    bins.push(Number(THREE.MathUtils.clamp(r, 0.24, 2.25).toFixed(3)));
  }
  return bins;
}

export const SCULPT_CONTOUR_PRESETS: Array<{
  id: string;
  label: string;
  profile: SculptBaseContourProfile;
}> = [
  {
    id: 'tule_star',
    label: '⭐ Tule / Ciprés (8 Lóbulos)',
    profile: {
      radialProfile: buildPresetRadialContour(8, 0.44, 0.14, 0.2),
      blendHeightFrac: 0.82,
      reliefScale: 1.05,
    },
  },
  {
    id: 'ceiba_buttress',
    label: '🏛️ Ceiba / Tabular (5 Contrabuertes)',
    profile: {
      radialProfile: buildPresetRadialContour(5, 0.56, 0.16, 0.5),
      blendHeightFrac: 0.65,
      reliefScale: 1.15,
    },
  },
  {
    id: 'strangler_folds',
    label: '🌀 Estrangulador / Pliegues (11 Flancos)',
    profile: {
      radialProfile: buildPresetRadialContour(11, 0.38, 0.18, 0.9),
      blendHeightFrac: 0.94,
      reliefScale: 1.0,
    },
  },
  {
    id: 'organic_burl',
    label: '🪵 Orgánico Asimétrico',
    profile: {
      radialProfile: buildPresetRadialContour(4, 0.34, 0.35, 1.1),
      blendHeightFrac: 0.75,
      reliefScale: 0.95,
    },
  },
];

/**
 * Converts a closed 2D top-down polygon (coordinates around center (0,0))
 * into a smooth 72-bin polar radial multiplier table [0, 2*PI).
 */
export function polygonToRadialContour(
  points: Array<{ x: number; y: number }>,
  numBins = CONTOUR_BINS
): number[] {
  if (!points || points.length < 3) {
    return Array.from({ length: numBins }, () => 1.0);
  }
  const closed = [...points, points[0]];
  const rawBins: number[] = new Array(numBins).fill(0);
  const hitFlags: boolean[] = new Array(numBins).fill(false);

  for (let k = 0; k < numBins; k++) {
    const theta = (k / numBins) * Math.PI * 2;
    const dx = Math.cos(theta);
    // Pad canvas Y points downward (+Z); theta sin corresponds to -Y on pad so orientation matches 3D viewer!
    const dy = -Math.sin(theta);
    let maxDist = 0;

    for (let i = 0; i < closed.length - 1; i++) {
      const x1 = closed[i].x;
      const y1 = closed[i].y;
      const x2 = closed[i + 1].x;
      const y2 = closed[i + 1].y;
      const sx = x2 - x1;
      const sy = y2 - y1;
      const denom = dx * sy - dy * sx;
      if (Math.abs(denom) < 1e-6) continue;
      const t = (x1 * sy - y1 * sx) / denom;
      const u = (x1 * dy - y1 * dx) / denom;
      if (t > 1e-4 && u >= -0.02 && u <= 1.02) {
        if (t > maxDist) maxDist = t;
      }
    }
    if (maxDist > 1e-4) {
      rawBins[k] = maxDist;
      hitFlags[k] = true;
    }
  }

  // Fill any unhit ray angles by angular neighbor interpolation
  const anyHit = hitFlags.some(Boolean);
  if (!anyHit) {
    return Array.from({ length: numBins }, () => 1.0);
  }
  for (let k = 0; k < numBins; k++) {
    if (!hitFlags[k]) {
      let fwd = 1;
      while (fwd < numBins && !hitFlags[(k + fwd) % numBins]) fwd++;
      let bwd = 1;
      while (bwd < numBins && !hitFlags[(k - bwd + numBins) % numBins]) bwd++;
      const rF = rawBins[(k + fwd) % numBins];
      const rB = rawBins[(k - bwd + numBins) % numBins];
      rawBins[k] = (rF * bwd + rB * fwd) / Math.max(1, fwd + bwd);
    }
  }

  // Normalize so mean radius = 1.0 (Grosor Base controls overall physical trunk size)
  const meanR = rawBins.reduce((a, b) => a + b, 0) / numBins;
  const norm = rawBins.map((v) => v / Math.max(0.05, meanR));

  // One light circular smoothing pass removes jitter without blunting deep fluted bays
  return norm.map((_, k) => {
    const prev = norm[(k - 1 + numBins) % numBins];
    const curr = norm[k];
    const next = norm[(k + 1) % numBins];
    return Number(THREE.MathUtils.clamp(prev * 0.18 + curr * 0.64 + next * 0.18, 0.22, 2.35).toFixed(3));
  });
}

export function samplePolarContour(radialProfile: number[], theta: number): number {
  const n = radialProfile.length;
  if (n === 0) return 1.0;
  let normTheta = theta % (Math.PI * 2);
  if (normTheta < 0) normTheta += Math.PI * 2;
  const f = (normTheta / (Math.PI * 2)) * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const frac = f - Math.floor(f);
  return THREE.MathUtils.lerp(radialProfile[i0], radialProfile[i1], frac);
}

export const SCULPT_LEAF_SHAPE_META: Record<
  SculptLeafShape,
  { label: string; group: 'palms' | 'broadleaf' | 'conifers' | 'tropical' }
> = {
  palm_pinnate_coconut: {
    label: '1. 🌴 Palma Pinnada Arqueada (Cocotero / Cocos)',
    group: 'palms',
  },
  palm_date_phoenix: {
    label: '2. 🌴 Palma Datilera / Canaria Plumosa (Phoenix)',
    group: 'palms',
  },
  palm_fan_washingtonia: {
    label: '3. 🌴 Palma en Abanico Costapalmada (Washingtonia / Sabal)',
    group: 'palms',
  },
  palm_queen_syagrus: {
    label: '4. 🌴 Palma Reina Colgante en Cortina (Syagrus)',
    group: 'palms',
  },
  palm_travelers_ravenala: {
    label: '5. 🌴 Palma del Viajero / Ave del Paraíso (Ravenala)',
    group: 'palms',
  },
  palm_cycad_stiff: {
    label: '6. 🌴 Cícada / Palma Sagú Coriácea Rígida (Cycas)',
    group: 'palms',
  },
  palm_banana_musa: {
    label: '7. 🍌 Hoja Ancha de Platanera / Banano (Musa)',
    group: 'palms',
  },
  broadleaf_oak_lobed: {
    label: '8. 🌳 Hoja Lobulada de Roble / Encina (Quercus)',
    group: 'broadleaf',
  },
  broadleaf_ovate: {
    label: '9. 🌳 Hoja Ovalada Aserrada (Haya / Abedul / Álamo)',
    group: 'broadleaf',
  },
  english_ivy_5lobe: { label: `10. ${VINE_LEAF_SHAPE_META.english_ivy_5lobe.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  heart_cordate: { label: `11. ${VINE_LEAF_SHAPE_META.heart_cordate.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  grape_vine_lobed: { label: `12. ${VINE_LEAF_SHAPE_META.grape_vine_lobed.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  morning_glory_ivy: { label: `13. ${VINE_LEAF_SHAPE_META.morning_glory_ivy.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  passionfruit_trilobe: { label: `14. ${VINE_LEAF_SHAPE_META.passionfruit_trilobe.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  jasmine_compound: { label: `15. ${VINE_LEAF_SHAPE_META.jasmine_compound.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  maple_palmate: { label: `16. ${VINE_LEAF_SHAPE_META.maple_palmate.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  lanceolate_willow: { label: `17. ${VINE_LEAF_SHAPE_META.lanceolate_willow.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  ginkgo_fan: { label: `18. ${VINE_LEAF_SHAPE_META.ginkgo_fan.label.replace(/^\d+\.\s*/, '')}`, group: 'broadleaf' },
  monstera_fenestrated: { label: `19. ${VINE_LEAF_SHAPE_META.monstera_fenestrated.label.replace(/^\d+\.\s*/, '')}`, group: 'tropical' },
  fern_pinna: { label: `20. ${VINE_LEAF_SHAPE_META.fern_pinna.label.replace(/^\d+\.\s*/, '')}`, group: 'tropical' },
  bamboo_culm_spray: {
    label: '21. 🎋 Follaje Plumoso en Ramillete (Bambú)',
    group: 'tropical',
  },
  succulent_rosette_agave: {
    label: '22. 🌵 Pencas Carnosas en Espada (Agave / Yuca / Aloe)',
    group: 'tropical',
  },
  conifer_needles: {
    label: '23. 🌲 Acículas / Agujas de Conífera (Abeto / Pino)',
    group: 'conifers',
  },
  conifer_scales: {
    label: '24. 🌲 Escamas Imbricadas de Conífera (Ciprés / Secuoya)',
    group: 'conifers',
  },
};

export const SCULPT_SEED_TYPE_META: Record<
  Exclude<SculptSeedType, 'none'>,
  { label: string; defaultMain: string; defaultAccent: string }
> = {
  winged_samaras: {
    label: '1. Sámaras Aladas (Arce / Fresno)',
    defaultMain: '#a3a83b',
    defaultAccent: '#d97706',
  },
  pine_cones: {
    label: '2. Piñas Leñosas / Estróbilos Escamosos',
    defaultMain: '#6b4226',
    defaultAccent: '#b4783e',
  },
  hanging_pods: {
    label: '3. Vainas Colgantes / Legumbres',
    defaultMain: '#4d7c0f',
    defaultAccent: '#ca8a04',
  },
  dandelion_pappus: {
    label: '4. Vilanos Plumosos / Estrellas de Dispersión',
    defaultMain: '#e2e8f0',
    defaultAccent: '#fef08a',
  },
  acorns_nuts: {
    label: '5. Bellotas / Avellanas con Cúpula',
    defaultMain: '#784824',
    defaultAccent: '#b48a3e',
  },
};

export const SCULPT_FRUIT_TYPE_META: Record<
  Exclude<SculptFruitType, 'none'>,
  { label: string; defaultMain: string; defaultHighlight: string }
> = {
  apple_pome: {
    label: '1. Pomos / Manzanas con Pedúnculo y Cáliz',
    defaultMain: '#dc2626',
    defaultHighlight: '#fde047',
  },
  berry_clusters: {
    label: '2. Racimos de Bayas Silvestres / Uvas',
    defaultMain: '#581c87',
    defaultHighlight: '#a855f7',
  },
  hanging_drupes: {
    label: '3. Drupas / Cerezas Pareadas Colgantes',
    defaultMain: '#be123c',
    defaultHighlight: '#fb7185',
  },
  pomegranate_crowned: {
    label: '4. Granadas / Frutos Coronados Costillados',
    defaultMain: '#9f1239',
    defaultHighlight: '#f97316',
  },
  citrus_globes: {
    label: '5. Cítricos / Naranjas & Limones con Hojita',
    defaultMain: '#ea580c',
    defaultHighlight: '#facc15',
  },
  exotic_lantern_pods: {
    label: '6. Cápsulas / Faroles Exóticos Costillados',
    defaultMain: '#d97706',
    defaultHighlight: '#fef08a',
  },
};

export function createBlankSculptConfig(): CustomSculptTreeConfig {
  return {
    limbs: [],
    activeLimbArchetype: 'wood',
    rootsEnabled: true,
    rootStyle: 'auto',
    autoRootsCount: 5,
    rootBarkType: 'fissured',
    rootColor: '#4f3524',
    rootColorVariation: 0.28,
    rootLength: 1.15,
    rootThickness: 1.0,
    rootDeformation: 0.45,
    trunkBarkType: 'fissured',
    trunkColor: '#5c4033',
    trunkSecondaryColor: '#75573e',
    trunkRoughness: 0.84,
    trunkVariation: 0.36,
    branchTaper: 0.65,
    gravityStrength: 0.15,
    windDirectionDeg: 30,
    windStaticBend: 0.0,
    autoSubTwigsDensity: 0.65,
    leaves: {
      enabled: true,
      shape: 'jasmine_compound',
      density: 0.85,
      scale: 0.85,
      colorMain: '#2e7d32',
      colorTip: '#84cc16',
      variation: 0.28,
      tonalMode: 'natural_botanical',
      translucency: 0.14,
      glossiness: 0.26,
      gravityDroop: 0.12,
      onlyOnTips: true,
      minBranchLevel: 2,
    },
    flowers: {
      enabled: false,
      type: 'climbing_rose_rosette',
      density: 0.45,
      scale: 0.72,
      colorPetal: '#f472b6',
      colorCenter: '#fde047',
      variation: 0.25,
      tonalMode: 'natural_botanical',
      translucency: 0.22,
      glossiness: 0.34,
      gravityDroop: 0.1,
      minBranchLevel: 1,
    },
    seeds: {
      enabled: false,
      type: 'winged_samaras',
      density: 0.42,
      scale: 0.75,
      colorMain: '#a3a83b',
      colorAccent: '#d97706',
      variation: 0.25,
      tonalMode: 'natural_botanical',
      glossiness: 0.22,
      gravityDroop: 0.48,
      minBranchLevel: 1,
    },
    fruits: {
      enabled: false,
      type: 'apple_pome',
      density: 0.4,
      scale: 0.75,
      colorMain: '#dc2626',
      colorHighlight: '#fde047',
      variation: 0.24,
      tonalMode: 'natural_botanical',
      translucency: 0.08,
      glossiness: 0.48,
      gravityDroop: 0.82,
      minBranchLevel: 1,
    },
    knots: {
      enabled: true,
      density: 0.45,
      size: 0.85,
      holeDepth: 0.65,
      stubLength: 0.45,
      knotType: 'callus_scar',
      manualKnots: [],
    },
    veteranTrunk: {
      treeAge: 0.45,
      lenticelsIntensity: 0.35,
      fissureDepth: 0.45,
      barkPeeling: 0.25,
      defensiveSpines: 0.0,
      leafScars: 0.30,
      resinExudation: 0.20,
      adventitiousRoots: 0.0,
      lichenCoverage: 0.35,
      mossCoverage: 0.40,
      bracketFungi: 0.0,
      hollowTrunkCavity: 0.0,
    },
  };
}

export function createStarterSculptConfig(): CustomSculptTreeConfig {
  const base = createBlankSculptConfig();
  const trunkId = 'limb_starter_trunk';
  const branchIds = [
    'limb_starter_b1',
    'limb_starter_b2',
    'limb_starter_b3',
    'limb_starter_b4',
  ];
  const limbs: SculptLimbNode[] = [
    {
      id: trunkId,
      kind: 'trunk',
      parentId: null,
      parentT: 0,
      level: 0,
      points: [
        { x: 0, y: 0, z: 0 },
        { x: -0.14, y: 1.05, z: 0.08 },
        { x: 0.16, y: 2.25, z: -0.06 },
        { x: 0.04, y: 3.35, z: 0.04 },
      ],
      radiusStart: 0.26,
      radiusEnd: 0.1,
      gnarl: 0.32,
      gravityWeight: 0,
    },
    {
      id: branchIds[0],
      kind: 'branch',
      parentId: trunkId,
      parentT: 0.56,
      level: 1,
      points: [
        { x: 0.05, y: 1.82, z: -0.02 },
        { x: -0.68, y: 2.25, z: 0.38 },
        { x: -1.36, y: 2.68, z: 0.72 },
      ],
      radiusStart: 0.11,
      radiusEnd: 0.042,
      gnarl: 0.34,
      gravityWeight: 0,
    },
    {
      id: branchIds[1],
      kind: 'branch',
      parentId: trunkId,
      parentT: 0.72,
      level: 1,
      points: [
        { x: 0.12, y: 2.4, z: -0.04 },
        { x: 0.72, y: 2.86, z: -0.45 },
        { x: 1.42, y: 3.32, z: -0.78 },
      ],
      radiusStart: 0.095,
      radiusEnd: 0.036,
      gnarl: 0.34,
      gravityWeight: 0,
    },
    {
      id: branchIds[2],
      kind: 'branch',
      parentId: trunkId,
      parentT: 0.84,
      level: 1,
      points: [
        { x: 0.09, y: 2.82, z: 0.0 },
        { x: -0.45, y: 3.35, z: -0.62 },
        { x: -0.98, y: 3.88, z: -1.12 },
      ],
      radiusStart: 0.085,
      radiusEnd: 0.032,
      gnarl: 0.3,
      gravityWeight: 0,
    },
    {
      id: branchIds[3],
      kind: 'branch',
      parentId: trunkId,
      parentT: 0.96,
      level: 1,
      points: [
        { x: 0.05, y: 3.22, z: 0.03 },
        { x: 0.38, y: 3.85, z: 0.56 },
        { x: 0.78, y: 4.42, z: 0.92 },
      ],
      radiusStart: 0.078,
      radiusEnd: 0.028,
      gnarl: 0.28,
      gravityWeight: 0,
    },
    {
      id: 'limb_starter_tw1',
      kind: 'twig',
      parentId: branchIds[0],
      parentT: 0.6,
      level: 2,
      points: [
        { x: -0.78, y: 2.34, z: 0.42 },
        { x: -1.16, y: 2.66, z: -0.05 },
        { x: -1.55, y: 2.95, z: -0.42 },
      ],
      radiusStart: 0.038,
      radiusEnd: 0.015,
      gnarl: 0.25,
      gravityWeight: 0,
    },
    {
      id: 'limb_starter_tw2',
      kind: 'twig',
      parentId: branchIds[1],
      parentT: 0.58,
      level: 2,
      points: [
        { x: 0.82, y: 2.94, z: -0.48 },
        { x: 1.24, y: 3.24, z: 0.14 },
        { x: 1.62, y: 3.55, z: 0.62 },
      ],
      radiusStart: 0.036,
      radiusEnd: 0.014,
      gnarl: 0.25,
      gravityWeight: 0,
    },
    {
      id: 'limb_starter_tw3',
      kind: 'twig',
      parentId: branchIds[2],
      parentT: 0.62,
      level: 2,
      points: [
        { x: -0.56, y: 3.46, z: -0.72 },
        { x: 0.06, y: 3.88, z: -0.96 },
        { x: 0.58, y: 4.22, z: -1.12 },
      ],
      radiusStart: 0.032,
      radiusEnd: 0.012,
      gnarl: 0.25,
      gravityWeight: 0,
    },
    {
      id: 'limb_starter_tw4',
      kind: 'twig',
      parentId: branchIds[3],
      parentT: 0.64,
      level: 2,
      points: [
        { x: 0.48, y: 3.98, z: 0.65 },
        { x: -0.04, y: 4.35, z: 0.92 },
        { x: -0.52, y: 4.65, z: 1.08 },
      ],
      radiusStart: 0.03,
      radiusEnd: 0.012,
      gnarl: 0.25,
      gravityWeight: 0,
    },
  ];
  return {
    ...base,
    limbs,
    autoSubTwigsDensity: 0.35,
  };
}

/**
 * Starter editable sculpted Mega-Trunk (Árbol del Tule / Ahuehuete style):
 * Colossal wide deeply-fluted trunk base with woody burl knots, fused cathedral ribs & spreading boughs.
 */
export function createMegaTuleSculptConfig(): CustomSculptTreeConfig {
  const base = createBlankSculptConfig();
  const trunkId = 'limb_tule_mega_trunk';
  const branchConfigs = [
    { id: 'limb_tule_b1', yaw: 0.25, len: 3.8, startY: 3.9, endY: 6.4, r0: 0.56, r1: 0.16 },
    { id: 'limb_tule_b2', yaw: 1.35, len: 4.1, startY: 4.2, endY: 6.8, r0: 0.52, r1: 0.15 },
    { id: 'limb_tule_b3', yaw: 2.45, len: 3.9, startY: 3.8, endY: 6.3, r0: 0.55, r1: 0.16 },
    { id: 'limb_tule_b4', yaw: 3.55, len: 4.3, startY: 4.4, endY: 7.0, r0: 0.50, r1: 0.14 },
    { id: 'limb_tule_b5', yaw: 4.65, len: 3.7, startY: 4.0, endY: 6.5, r0: 0.54, r1: 0.15 },
    { id: 'limb_tule_b6', yaw: 5.55, len: 3.6, startY: 4.5, endY: 7.1, r0: 0.48, r1: 0.14 },
  ];

  const limbs: SculptLimbNode[] = [
    {
      id: trunkId,
      kind: 'trunk',
      parentId: null,
      parentT: 0,
      level: 0,
      points: [
        { x: 0, y: 0, z: 0 },
        { x: 0.12, y: 1.5, z: -0.06 },
        { x: -0.08, y: 3.2, z: 0.10 },
        { x: 0.05, y: 5.2, z: -0.04 },
      ],
      radiusStart: 1.55,
      radiusEnd: 0.78,
      gnarl: 0.42,
      gravityWeight: 0.05,
      limbArchetype: 'tule_fluted',
      barkTypeOverride: 'stringybark_cedar',
      colorOverride: '#a38e78',
      secondaryColorOverride: '#bfab95',
    },
  ];

  branchConfigs.forEach((b, idx) => {
    const tAttach = THREE.MathUtils.clamp(b.startY / 5.2, 0.55, 0.94);
    const sx = Math.cos(b.yaw) * 0.55;
    const sz = Math.sin(b.yaw) * 0.55;
    limbs.push({
      id: b.id,
      kind: 'branch',
      parentId: trunkId,
      parentT: Number(tAttach.toFixed(2)),
      level: 1,
      points: [
        { x: sx, y: b.startY, z: sz },
        {
          x: Math.cos(b.yaw + 0.12) * b.len * 0.55,
          y: THREE.MathUtils.lerp(b.startY, b.endY, 0.58),
          z: Math.sin(b.yaw + 0.12) * b.len * 0.55,
        },
        {
          x: Math.cos(b.yaw - 0.08) * b.len,
          y: b.endY,
          z: Math.sin(b.yaw - 0.08) * b.len,
        },
      ],
      radiusStart: b.r0,
      radiusEnd: b.r1,
      gnarl: 0.36,
      gravityWeight: 0.12,
    });

    const twYaw = b.yaw + (idx % 2 === 0 ? 0.38 : -0.38);
    const twStart = {
      x: Math.cos(b.yaw + 0.12) * b.len * 0.58,
      y: THREE.MathUtils.lerp(b.startY, b.endY, 0.62),
      z: Math.sin(b.yaw + 0.12) * b.len * 0.58,
    };
    limbs.push({
      id: `${b.id}_tw`,
      kind: 'twig',
      parentId: b.id,
      parentT: 0.58,
      level: 2,
      points: [
        twStart,
        {
          x: twStart.x + Math.cos(twYaw) * 1.15,
          y: twStart.y + 0.85,
          z: twStart.z + Math.sin(twYaw) * 1.15,
        },
        {
          x: twStart.x + Math.cos(twYaw) * 2.15,
          y: twStart.y + 1.45,
          z: twStart.z + Math.sin(twYaw) * 2.15,
        },
      ],
      radiusStart: Number((b.r0 * 0.38).toFixed(3)),
      radiusEnd: 0.04,
      gnarl: 0.32,
      gravityWeight: 0.18,
    });
  });

  return {
    ...base,
    limbs,
    rootsEnabled: true,
    autoRootsCount: 10,
    rootBarkType: 'stringybark_cedar',
    rootColor: '#8f7b67',
    rootLength: 1.55,
    rootThickness: 1.35,
    rootDeformation: 0.62,
    trunkBarkType: 'stringybark_cedar',
    trunkColor: '#a38e78',
    trunkSecondaryColor: '#bfab95',
    trunkRoughness: 0.88,
    trunkVariation: 0.52,
    autoSubTwigsDensity: 0.72,
    knots: {
      enabled: true,
      density: 0.75,
      size: 1.25,
      holeDepth: 0.72,
      stubLength: 0.55,
      knotType: 'callus_scar',
      manualKnots: [
        { id: 'tule_burl_1', limbId: trunkId, t: 0.32, angleRad: 0.45, radius: 1.35, depth: 0.35, type: 'callus_scar' },
        { id: 'tule_burl_2', limbId: trunkId, t: 0.44, angleRad: 2.35, radius: 1.15, depth: 0.45, type: 'branch_stub' },
        { id: 'tule_burl_3', limbId: trunkId, t: 0.24, angleRad: 4.25, radius: 1.25, depth: 0.80, type: 'hollow_cavity' },
      ],
    },
    veteranTrunk: {
      treeAge: 0.92,
      lenticelsIntensity: 0.25,
      fissureDepth: 0.95,
      barkPeeling: 0.65,
      defensiveSpines: 0.0,
      leafScars: 0.35,
      resinExudation: 0.15,
      adventitiousRoots: 0.35,
      lichenCoverage: 0.52,
      mossCoverage: 0.48,
      bracketFungi: 0.25,
      hollowTrunkCavity: 0.35,
    },
    leaves: {
      ...base.leaves,
      enabled: true,
      shape: 'conifer_needles',
      density: 1.15,
      scale: 1.22,
      colorMain: '#2d572c',
      colorTip: '#8eb84e',
    },
  };
}

/**
 * Resolves hierarchical parent anchoring + gravity + wind deformation across all sculpted limbs.
 * Ensures child branches remain welded to parent curves whenever trunk nodes or physics move.
 */
