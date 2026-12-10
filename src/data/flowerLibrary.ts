import type { CustomFlowerDesign, FlowerContourPoint } from '../types/botany';

export const DEFAULT_FLOWER_CONTOUR: FlowerContourPoint[] = [
  { x: 0.08, y: 0.0 },
  { x: 0.24, y: 0.12 },
  { x: 0.42, y: 0.28 },
  { x: 0.52, y: 0.48 },
  { x: 0.46, y: 0.72 },
  { x: 0.30, y: 0.9 },
  { x: 0.12, y: 1.0 },
  { x: 0.0, y: 0.84 },
];

export const DEFAULT_CUSTOM_FLOWER_DESIGN: CustomFlowerDesign = {
  id: 'flower_default',
  name: 'Flor Base',
  isBuiltin: true,
  description: 'Flor paramétrica base editable.',
  symmetry: 'actinomorphic',
  petalCount: 6,
  whorlLayers: 1,
  layerScaleDecay: 0.82,
  layerAngleOffset: 18,
  petalOpenness: 0.72,
  fusionRatio: 0.08,
  petalContourPoints: DEFAULT_FLOWER_CONTOUR,
  petalLength: 0.9,
  petalWidth: 0.42,
  petalThickness: 0.05,
  marginRuffle: 0.12,
  petalArch: 0.28,
  petalCupping: 0.22,
  petalTwist: 6,
  lipPetalScale: 1.0,
  lipPetalDroop: 0.1,
  receptacleRadius: 0.12,
  receptacleHeight: 0.08,
  receptacleTexture: 0.35,
  stamenCount: 12,
  stamenLength: 0.28,
  stamenSpread: 0.25,
  antherSize: 0.035,
  antherColor: '#facc15',
  pistilLength: 0.34,
  pistilThickness: 0.03,
  stigmaLobes: 3,
  sepalCount: 5,
  sepalLength: 0.32,
  sepalReflex: 0.35,
  sepalColor: '#4d7c2f',
  inflorescence: 'solitary',
  floretCount: 1,
  pedicelLength: 0.55,
  pattern: 'base_tip_gradient',
  colorPetalBase: '#fde2f3',
  colorPetalTip: '#ec4899',
  colorThroat: '#fef08a',
  colorStamen: '#f59e0b',
  colorPistil: '#84cc16',
  translucency: 0.35,
  velvetRoughness: 0.45,
};

function cloneFlower(f: CustomFlowerDesign): CustomFlowerDesign {
  return { ...f, petalContourPoints: f.petalContourPoints.map((p) => ({ ...p })) };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function clampFlowerDesign(f: Partial<CustomFlowerDesign>): CustomFlowerDesign {
  const d = { ...DEFAULT_CUSTOM_FLOWER_DESIGN, ...f };
  d.petalCount = Math.round(clamp(d.petalCount, 3, 32));
  d.whorlLayers = Math.round(clamp(d.whorlLayers, 1, 8));
  d.layerScaleDecay = clamp(d.layerScaleDecay, 0.3, 1.0);
  d.layerAngleOffset = clamp(d.layerAngleOffset, 0, 90);
  d.petalOpenness = clamp(d.petalOpenness, -0.3, 1.4);
  d.fusionRatio = clamp(d.fusionRatio, 0, 1);
  d.petalLength = clamp(d.petalLength, 0.15, 2.2);
  d.petalWidth = clamp(d.petalWidth, 0.08, 1.6);
  d.petalThickness = clamp(d.petalThickness, 0.005, 0.25);
  d.marginRuffle = clamp(d.marginRuffle, 0, 1);
  d.petalArch = clamp(d.petalArch, -1, 1);
  d.petalCupping = clamp(d.petalCupping, -1, 1);
  d.petalTwist = clamp(d.petalTwist, -90, 90);
  d.lipPetalScale = clamp(d.lipPetalScale, 0.5, 3.0);
  d.lipPetalDroop = clamp(d.lipPetalDroop, -0.5, 2.0);
  d.receptacleRadius = clamp(d.receptacleRadius, 0.02, 0.8);
  d.receptacleHeight = clamp(d.receptacleHeight, 0.01, 0.8);
  d.receptacleTexture = clamp(d.receptacleTexture, 0, 1);
  d.stamenCount = Math.round(clamp(d.stamenCount, 0, 60));
  d.stamenLength = clamp(d.stamenLength, 0.02, 1.5);
  d.stamenSpread = clamp(d.stamenSpread, 0, 1.5);
  d.antherSize = clamp(d.antherSize, 0.005, 0.2);
  d.pistilLength = clamp(d.pistilLength, 0.02, 1.8);
  d.pistilThickness = clamp(d.pistilThickness, 0.005, 0.2);
  d.stigmaLobes = Math.round(clamp(d.stigmaLobes, 1, 5));
  d.sepalCount = Math.round(clamp(d.sepalCount, 0, 12));
  d.sepalLength = clamp(d.sepalLength, 0.02, 1.5);
  d.sepalReflex = clamp(d.sepalReflex, -0.5, 1.5);
  d.floretCount = Math.round(clamp(d.floretCount, 1, 25));
  d.pedicelLength = clamp(d.pedicelLength, 0.05, 2.5);
  d.translucency = clamp(d.translucency, 0, 1);
  d.velvetRoughness = clamp(d.velvetRoughness, 0, 1);
  const pts = (d.petalContourPoints || DEFAULT_FLOWER_CONTOUR).slice(0, 16).map((p) => ({
    x: clamp(Number(p.x) || 0, 0, 1),
    y: clamp(Number(p.y) || 0, 0, 1),
  }));
  d.petalContourPoints = pts.length >= 4 ? pts : DEFAULT_FLOWER_CONTOUR.map((p) => ({ ...p }));
  return d;
}

export function makeFlowerDesign(overrides: Partial<CustomFlowerDesign> & { id: string; name: string }): CustomFlowerDesign {
  return clampFlowerDesign({ ...DEFAULT_CUSTOM_FLOWER_DESIGN, ...overrides, petalContourPoints: (overrides.petalContourPoints || DEFAULT_FLOWER_CONTOUR).map(p=>({...p})) });
}

export const FLOWER_PRESETS: CustomFlowerDesign[] = [
  makeFlowerDesign({
    id: 'flower_rose_double', name: 'Rosa doble', symmetry: 'actinomorphic', petalCount: 10, whorlLayers: 5,
    layerScaleDecay: 0.82, layerAngleOffset: 14, petalOpenness: 0.62, fusionRatio: 0.02,
    petalLength: 0.72, petalWidth: 0.58, petalCupping: 0.45, petalArch: 0.18, marginRuffle: 0.25,
    stamenCount: 18, pistilLength: 0.18, sepalCount: 5, sepalLength: 0.28, sepalReflex: 0.1,
    pattern: 'base_tip_gradient', colorPetalBase: '#fff1f2', colorPetalTip: '#e11d48', colorThroat: '#fde68a', colorStamen: '#f59e0b',
    petalContourPoints: [{x:0.05,y:0},{x:0.35,y:0.1},{x:0.62,y:0.35},{x:0.58,y:0.72},{x:0.35,y:0.95},{x:0.08,y:1},{x:0,y:0.7}],
  }),
  makeFlowerDesign({
    id: 'flower_orchid_mottled', name: 'Orquídea moteada', symmetry: 'zygomorphic', petalCount: 5, whorlLayers: 1,
    petalOpenness: 0.95, fusionRatio: 0.0, petalLength: 0.85, petalWidth: 0.36, petalCupping: 0.1, petalArch: 0.05,
    lipPetalScale: 1.9, lipPetalDroop: 0.55, stamenCount: 1, pistilLength: 0.22, stigmaLobes: 1,
    sepalCount: 3, sepalLength: 0.6, sepalReflex: 0.1, pattern: 'mottled_orchid',
    colorPetalBase: '#fdf4ff', colorPetalTip: '#e879f9', colorThroat: '#facc15', colorStamen: '#f59e0b', colorPistil: '#a3e635',
    petalContourPoints: [{x:0.05,y:0},{x:0.3,y:0.2},{x:0.42,y:0.5},{x:0.28,y:0.85},{x:0.06,y:1},{x:0,y:0.6}],
  }),
  makeFlowerDesign({
    id: 'flower_lily_trumpet', name: 'Lirio trompeta', symmetry: 'tubular_trumpet', petalCount: 6, whorlLayers: 1,
    petalOpenness: 0.85, fusionRatio: 0.55, petalLength: 1.1, petalWidth: 0.38, petalCupping: -0.15, petalArch: 0.35,
    marginRuffle: 0.18, stamenCount: 6, stamenLength: 0.65, pistilLength: 0.75, stigmaLobes: 3,
    sepalCount: 0, pattern: 'base_tip_gradient', colorPetalBase: '#fff7ed', colorPetalTip: '#fb923c', colorThroat: '#fde047',
    petalContourPoints: [{x:0.06,y:0},{x:0.2,y:0.15},{x:0.34,y:0.45},{x:0.38,y:0.75},{x:0.2,y:0.95},{x:0.04,y:1},{x:0,y:0.6}],
  }),
  makeFlowerDesign({
    id: 'flower_daisy_sunflower', name: 'Margarita / Girasol', symmetry: 'capitulum_composite', petalCount: 18, whorlLayers: 1,
    petalOpenness: 1.0, fusionRatio: 0.0, petalLength: 0.7, petalWidth: 0.18, petalCupping: 0.05, petalArch: 0.05,
    receptacleRadius: 0.28, receptacleHeight: 0.16, receptacleTexture: 0.95, stamenCount: 0, pistilLength: 0.05,
    sepalCount: 10, sepalLength: 0.18, inflorescence: 'dense_capitulum', floretCount: 1,
    pattern: 'central_eye_throat', colorPetalBase: '#fef08a', colorPetalTip: '#facc15', colorThroat: '#78350f', colorStamen: '#a16207',
    petalContourPoints: [{x:0.04,y:0},{x:0.16,y:0.2},{x:0.2,y:0.55},{x:0.14,y:0.9},{x:0.04,y:1},{x:0,y:0.6}],
  }),
  makeFlowerDesign({
    id: 'flower_passion_complex', name: 'Pasiflora compleja', symmetry: 'actinomorphic', petalCount: 10, whorlLayers: 2,
    layerScaleDecay: 0.9, layerAngleOffset: 18, petalOpenness: 1.0, petalLength: 0.8, petalWidth: 0.28,
    receptacleRadius: 0.14, receptacleHeight: 0.08, stamenCount: 5, stamenLength: 0.35, stamenSpread: 0.5,
    antherSize: 0.05, pistilLength: 0.42, pistilThickness: 0.04, stigmaLobes: 3,
    sepalCount: 5, sepalLength: 0.55, pattern: 'contrasting_veins', colorPetalBase: '#f5f3ff', colorPetalTip: '#c4b5fd', colorThroat: '#4c1d95', colorStamen: '#84cc16',
    petalContourPoints: [{x:0.05,y:0},{x:0.24,y:0.2},{x:0.34,y:0.55},{x:0.2,y:0.9},{x:0.04,y:1},{x:0,y:0.6}],
  }),
  makeFlowerDesign({
    id: 'flower_lotus', name: 'Flor de Loto', symmetry: 'actinomorphic', petalCount: 12, whorlLayers: 3,
    layerScaleDecay: 0.76, layerAngleOffset: 12, petalOpenness: 0.78, petalLength: 0.95, petalWidth: 0.36,
    petalCupping: 0.32, petalArch: 0.18, receptacleRadius: 0.18, receptacleHeight: 0.2, receptacleTexture: 0.6,
    stamenCount: 24, stamenLength: 0.18, pistilLength: 0.08, sepalCount: 4, sepalLength: 0.55,
    pattern: 'base_tip_gradient', colorPetalBase: '#fff1f2', colorPetalTip: '#f9a8d4', colorThroat: '#fef08a', colorStamen: '#fde047',
    petalContourPoints: [{x:0.03,y:0},{x:0.22,y:0.15},{x:0.38,y:0.45},{x:0.32,y:0.8},{x:0.12,y:1},{x:0,y:0.7}],
  }),
  makeFlowerDesign({
    id: 'flower_bell_hanging', name: 'Campánula colgante', symmetry: 'campanulate', petalCount: 5, whorlLayers: 1,
    petalOpenness: 0.35, fusionRatio: 0.72, petalLength: 0.85, petalWidth: 0.45, petalCupping: -0.35, petalArch: -0.15,
    stamenCount: 5, stamenLength: 0.35, pistilLength: 0.45, sepalCount: 5, sepalLength: 0.22, sepalReflex: 0.6,
    inflorescence: 'raceme_spike', floretCount: 5, pedicelLength: 0.35,
    pattern: 'central_eye_throat', colorPetalBase: '#ede9fe', colorPetalTip: '#8b5cf6', colorThroat: '#ddd6fe',
    petalContourPoints: [{x:0.08,y:0},{x:0.35,y:0.12},{x:0.55,y:0.45},{x:0.52,y:0.82},{x:0.25,y:1},{x:0,y:0.7}],
  }),
  makeFlowerDesign({
    id: 'flower_alien_biolum', name: 'Flor Alienígena Bioluminiscente', symmetry: 'alien_jar', petalCount: 7, whorlLayers: 2,
    layerScaleDecay: 0.7, layerAngleOffset: 28, petalOpenness: 0.55, fusionRatio: 0.35,
    petalLength: 1.0, petalWidth: 0.34, petalCupping: 0.5, petalArch: 0.45, petalTwist: 18, marginRuffle: 0.45,
    receptacleRadius: 0.16, receptacleHeight: 0.22, receptacleTexture: 0.7,
    stamenCount: 14, stamenLength: 0.45, stamenSpread: 0.8, antherSize: 0.05, antherColor: '#67e8f9',
    pistilLength: 0.55, stigmaLobes: 4, sepalCount: 4, sepalLength: 0.5, sepalReflex: -0.1,
    inflorescence: 'solitary', pattern: 'bioluminescent',
    colorPetalBase: '#1e1b4b', colorPetalTip: '#22d3ee', colorThroat: '#a78bfa', colorStamen: '#67e8f9', colorPistil: '#86efac',
    translucency: 0.72, velvetRoughness: 0.2,
    petalContourPoints: [{x:0.04,y:0},{x:0.26,y:0.1},{x:0.44,y:0.32},{x:0.36,y:0.62},{x:0.5,y:0.86},{x:0.18,y:1},{x:0,y:0.65}],
  }),
  makeFlowerDesign({
    id: 'flower_hibiscus_tropical', name: 'Hibisco Tropical', symmetry: 'actinomorphic', petalCount: 5, whorlLayers: 1,
    petalOpenness: 1.05, fusionRatio: 0.08, petalLength: 1.0, petalWidth: 0.82, petalThickness: 0.04,
    marginRuffle: 0.35, petalArch: 0.12, petalCupping: 0.08, petalTwist: 4,
    receptacleRadius: 0.1, receptacleHeight: 0.06, stamenCount: 18, stamenLength: 0.85, stamenSpread: 0.18,
    antherSize: 0.025, antherColor: '#fbbf24', pistilLength: 0.95, pistilThickness: 0.035, stigmaLobes: 5,
    sepalCount: 5, sepalLength: 0.38, sepalReflex: 0.25, sepalColor: '#65a30d',
    inflorescence: 'solitary', pattern: 'central_eye_throat',
    colorPetalBase: '#fff1f2', colorPetalTip: '#ef4444', colorThroat: '#7f1d1d', colorStamen: '#facc15', colorPistil: '#dc2626',
    translucency: 0.28, velvetRoughness: 0.35,
    petalContourPoints: [{x:0.04,y:0},{x:0.38,y:0.08},{x:0.72,y:0.28},{x:0.85,y:0.55},{x:0.72,y:0.82},{x:0.38,y:0.98},{x:0.08,y:1},{x:0,y:0.7}],
  }),
  makeFlowerDesign({
    id: 'flower_tulip_cup', name: 'Tulipan', symmetry: 'actinomorphic', petalCount: 6, whorlLayers: 1,
    petalOpenness: 0.42, fusionRatio: 0.12, petalLength: 1.05, petalWidth: 0.48, petalThickness: 0.06,
    marginRuffle: 0.02, petalArch: 0.22, petalCupping: 0.55, petalTwist: 0,
    receptacleRadius: 0.08, receptacleHeight: 0.05, stamenCount: 6, stamenLength: 0.32, stamenSpread: 0.12,
    antherSize: 0.04, antherColor: '#1f2937', pistilLength: 0.28, pistilThickness: 0.05, stigmaLobes: 3,
    sepalCount: 0, sepalLength: 0.2, sepalReflex: 0.1,
    inflorescence: 'solitary', pattern: 'base_tip_gradient',
    colorPetalBase: '#fef08a', colorPetalTip: '#f97316', colorThroat: '#fde047', colorStamen: '#374151', colorPistil: '#84cc16',
    translucency: 0.2, velvetRoughness: 0.3,
    petalContourPoints: [{x:0.03,y:0},{x:0.22,y:0.12},{x:0.42,y:0.38},{x:0.48,y:0.68},{x:0.34,y:0.92},{x:0.1,y:1},{x:0,y:0.75}],
  }),
  makeFlowerDesign({
    id: 'flower_poppy_wild', name: 'Amapola Silvestre', symmetry: 'actinomorphic', petalCount: 4, whorlLayers: 1,
    petalOpenness: 1.1, fusionRatio: 0.0, petalLength: 0.95, petalWidth: 0.9, petalThickness: 0.02,
    marginRuffle: 0.55, petalArch: 0.05, petalCupping: 0.12, petalTwist: 2,
    receptacleRadius: 0.1, receptacleHeight: 0.05, stamenCount: 28, stamenLength: 0.22, stamenSpread: 0.35,
    antherSize: 0.02, antherColor: '#111827', pistilLength: 0.12, pistilThickness: 0.09, stigmaLobes: 5,
    sepalCount: 2, sepalLength: 0.35, sepalReflex: 0.8, sepalColor: '#4d7c0f',
    inflorescence: 'solitary', pattern: 'central_eye_throat',
    colorPetalBase: '#fee2e2', colorPetalTip: '#dc2626', colorThroat: '#111827', colorStamen: '#1f2937', colorPistil: '#365314',
    translucency: 0.45, velvetRoughness: 0.25,
    petalContourPoints: [{x:0.02,y:0},{x:0.4,y:0.06},{x:0.78,y:0.28},{x:0.92,y:0.58},{x:0.72,y:0.88},{x:0.32,y:1},{x:0.04,y:0.95},{x:0,y:0.65}],
  }),
  makeFlowerDesign({
    id: 'flower_gerbera_vivid', name: 'Gerbera Vivida', symmetry: 'capitulum_composite', petalCount: 22, whorlLayers: 2,
    layerScaleDecay: 0.72, layerAngleOffset: 10, petalOpenness: 1.05, fusionRatio: 0.0,
    petalLength: 0.78, petalWidth: 0.16, petalThickness: 0.03, marginRuffle: 0.02, petalArch: 0.04, petalCupping: 0.02,
    receptacleRadius: 0.22, receptacleHeight: 0.1, receptacleTexture: 0.85,
    stamenCount: 0, stamenLength: 0.05, pistilLength: 0.04, stigmaLobes: 1,
    sepalCount: 12, sepalLength: 0.2, sepalReflex: 0.15, sepalColor: '#65a30d',
    inflorescence: 'dense_capitulum', floretCount: 1, pattern: 'central_eye_throat',
    colorPetalBase: '#fff7ed', colorPetalTip: '#f43f5e', colorThroat: '#78350f', colorStamen: '#a16207', colorPistil: '#713f12',
    translucency: 0.18, velvetRoughness: 0.35,
    petalContourPoints: [{x:0.03,y:0},{x:0.14,y:0.18},{x:0.2,y:0.52},{x:0.16,y:0.86},{x:0.05,y:1},{x:0,y:0.65}],
  }),
  makeFlowerDesign({
    id: 'flower_plumeria_frangipani', name: 'Plumeria (Frangipani)', symmetry: 'actinomorphic', petalCount: 5, whorlLayers: 1,
    petalOpenness: 0.95, fusionRatio: 0.05, petalLength: 0.95, petalWidth: 0.5, petalThickness: 0.05,
    marginRuffle: 0.08, petalArch: 0.1, petalCupping: 0.18, petalTwist: -6,
    receptacleRadius: 0.06, receptacleHeight: 0.04, stamenCount: 5, stamenLength: 0.12, stamenSpread: 0.1,
    antherSize: 0.02, antherColor: '#f59e0b', pistilLength: 0.14, pistilThickness: 0.02, stigmaLobes: 2,
    sepalCount: 5, sepalLength: 0.16, sepalReflex: 0.2, sepalColor: '#84cc16',
    inflorescence: 'umbel', floretCount: 6, pedicelLength: 0.45, pattern: 'base_tip_gradient',
    colorPetalBase: '#fffbeb', colorPetalTip: '#fde68a', colorThroat: '#f59e0b', colorStamen: '#fbbf24', colorPistil: '#a3e635',
    translucency: 0.25, velvetRoughness: 0.4,
    petalContourPoints: [{x:0.03,y:0},{x:0.28,y:0.12},{x:0.52,y:0.38},{x:0.58,y:0.68},{x:0.38,y:0.92},{x:0.1,y:1},{x:0,y:0.72}],
  }),
  makeFlowerDesign({
    id: 'flower_magnolia_grandiflora', name: 'Magnolia', symmetry: 'actinomorphic', petalCount: 6, whorlLayers: 2,
    layerScaleDecay: 0.86, layerAngleOffset: 30, petalOpenness: 0.7, fusionRatio: 0.04,
    petalLength: 1.15, petalWidth: 0.62, petalThickness: 0.09, marginRuffle: 0.05, petalArch: 0.2, petalCupping: 0.38,
    receptacleRadius: 0.12, receptacleHeight: 0.18, receptacleTexture: 0.45,
    stamenCount: 24, stamenLength: 0.2, stamenSpread: 0.25, antherSize: 0.03, antherColor: '#d97706',
    pistilLength: 0.22, pistilThickness: 0.05, stigmaLobes: 3,
    sepalCount: 3, sepalLength: 0.7, sepalReflex: 0.35, sepalColor: '#a3a380',
    inflorescence: 'solitary', pattern: 'solid',
    colorPetalBase: '#fffaf5', colorPetalTip: '#f5f5f4', colorThroat: '#fde68a', colorStamen: '#ca8a04', colorPistil: '#a3e635',
    translucency: 0.15, velvetRoughness: 0.55,
    petalContourPoints: [{x:0.04,y:0},{x:0.3,y:0.12},{x:0.52,y:0.38},{x:0.56,y:0.7},{x:0.36,y:0.94},{x:0.1,y:1},{x:0,y:0.72}],
  }),
  makeFlowerDesign({
    id: 'flower_cherry_blossom', name: 'Flor de Cerezo (Sakura)', symmetry: 'actinomorphic', petalCount: 5, whorlLayers: 1,
    petalOpenness: 0.95, fusionRatio: 0.0, petalLength: 0.55, petalWidth: 0.42, petalThickness: 0.02,
    marginRuffle: 0.18, petalArch: 0.08, petalCupping: 0.1, petalTwist: 0,
    receptacleRadius: 0.04, receptacleHeight: 0.03, stamenCount: 18, stamenLength: 0.32, stamenSpread: 0.35,
    antherSize: 0.015, antherColor: '#be185d', pistilLength: 0.36, pistilThickness: 0.015, stigmaLobes: 1,
    sepalCount: 5, sepalLength: 0.14, sepalReflex: 0.45, sepalColor: '#86a35b',
    inflorescence: 'corymb', floretCount: 5, pedicelLength: 0.6, pattern: 'base_tip_gradient',
    colorPetalBase: '#fff1f2', colorPetalTip: '#f9a8d4', colorThroat: '#fce7f3', colorStamen: '#db2777', colorPistil: '#65a30d',
    translucency: 0.4, velvetRoughness: 0.25,
    petalContourPoints: [{x:0.02,y:0},{x:0.26,y:0.1},{x:0.46,y:0.38},{x:0.44,y:0.72},{x:0.28,y:0.92},{x:0.12,y:0.98},{x:0.08,y:0.86},{x:0,y:0.7}],
  }),
  makeFlowerDesign({
    id: 'flower_marigold_double', name: 'Calendula / Cempasuchil', symmetry: 'actinomorphic', petalCount: 14, whorlLayers: 5,
    layerScaleDecay: 0.8, layerAngleOffset: 12, petalOpenness: 0.75, fusionRatio: 0.02,
    petalLength: 0.6, petalWidth: 0.28, petalThickness: 0.03, marginRuffle: 0.35, petalArch: 0.12, petalCupping: 0.18,
    receptacleRadius: 0.12, receptacleHeight: 0.1, receptacleTexture: 0.6,
    stamenCount: 6, stamenLength: 0.1, stamenSpread: 0.2, antherSize: 0.02, antherColor: '#b45309',
    pistilLength: 0.12, pistilThickness: 0.02, stigmaLobes: 2,
    sepalCount: 8, sepalLength: 0.28, sepalReflex: 0.1, sepalColor: '#4d7c0f',
    inflorescence: 'dense_capitulum', floretCount: 1, pattern: 'base_tip_gradient',
    colorPetalBase: '#fef08a', colorPetalTip: '#f97316', colorThroat: '#ea580c', colorStamen: '#b45309', colorPistil: '#84cc16',
    translucency: 0.12, velvetRoughness: 0.5,
    petalContourPoints: [{x:0.04,y:0},{x:0.26,y:0.12},{x:0.4,y:0.42},{x:0.36,y:0.78},{x:0.2,y:0.96},{x:0.06,y:1},{x:0,y:0.72}],
  }),
  makeFlowerDesign({
    id: 'flower_cosmos_bicolor', name: 'Cosmos Bicolor', symmetry: 'actinomorphic', petalCount: 8, whorlLayers: 1,
    petalOpenness: 1.0, fusionRatio: 0.0, petalLength: 0.85, petalWidth: 0.42, petalThickness: 0.02,
    marginRuffle: 0.22, petalArch: 0.06, petalCupping: 0.05, petalTwist: 0,
    receptacleRadius: 0.14, receptacleHeight: 0.08, receptacleTexture: 0.8,
    stamenCount: 10, stamenLength: 0.12, stamenSpread: 0.2, antherSize: 0.02, antherColor: '#f59e0b',
    pistilLength: 0.1, pistilThickness: 0.02, stigmaLobes: 2,
    sepalCount: 8, sepalLength: 0.2, sepalReflex: 0.2, sepalColor: '#65a30d',
    inflorescence: 'solitary', pattern: 'central_eye_throat',
    colorPetalBase: '#fdf2f8', colorPetalTip: '#db2777', colorThroat: '#facc15', colorStamen: '#d97706', colorPistil: '#84cc16',
    translucency: 0.3, velvetRoughness: 0.3,
    petalContourPoints: [{x:0.03,y:0},{x:0.28,y:0.1},{x:0.44,y:0.35},{x:0.46,y:0.65},{x:0.32,y:0.9},{x:0.1,y:1},{x:0,y:0.75}],
  }),

];

export function randomizeFlowerDesign(base: CustomFlowerDesign, intensity: 'subtle' | 'natural' | 'extreme', rand: () => number): CustomFlowerDesign {
  const k = intensity === 'subtle' ? 0.15 : intensity === 'natural' ? 0.45 : 1;
  const jitter = (v: number, range: number, min: number, max: number) => clamp(v + (rand() - 0.5) * 2 * range * k, min, max);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const next = cloneFlower(base);
  if (intensity !== 'subtle' && rand() < 0.35 * k) next.symmetry = pick(['actinomorphic','zygomorphic','tubular_trumpet','campanulate','papilionaceous','capitulum_composite','alien_jar']);
  next.petalCount = Math.round(jitter(next.petalCount, 8, 3, 32));
  next.whorlLayers = Math.round(jitter(next.whorlLayers, 3, 1, 8));
  next.layerScaleDecay = jitter(next.layerScaleDecay, 0.25, 0.3, 1);
  next.layerAngleOffset = jitter(next.layerAngleOffset, 40, 0, 90);
  next.petalOpenness = jitter(next.petalOpenness, 0.7, -0.3, 1.4);
  next.fusionRatio = jitter(next.fusionRatio, 0.6, 0, 1);
  next.petalLength = jitter(next.petalLength, 0.45, 0.15, 2.2);
  next.petalWidth = jitter(next.petalWidth, 0.35, 0.08, 1.6);
  next.marginRuffle = jitter(next.marginRuffle, 0.6, 0, 1);
  next.petalArch = jitter(next.petalArch, 0.8, -1, 1);
  next.petalCupping = jitter(next.petalCupping, 0.8, -1, 1);
  next.petalTwist = jitter(next.petalTwist, 40, -90, 90);
  next.lipPetalScale = jitter(next.lipPetalScale, 1.2, 0.5, 3.0);
  next.lipPetalDroop = jitter(next.lipPetalDroop, 0.8, -0.5, 2.0);
  next.receptacleRadius = jitter(next.receptacleRadius, 0.18, 0.02, 0.8);
  next.receptacleHeight = jitter(next.receptacleHeight, 0.18, 0.01, 0.8);
  next.stamenCount = Math.round(jitter(next.stamenCount, 18, 0, 60));
  next.stamenLength = jitter(next.stamenLength, 0.25, 0.02, 1.5);
  next.pistilLength = jitter(next.pistilLength, 0.25, 0.02, 1.8);
  next.stigmaLobes = Math.round(jitter(next.stigmaLobes, 2, 1, 5));
  next.sepalCount = Math.round(jitter(next.sepalCount, 5, 0, 12));
  next.sepalLength = jitter(next.sepalLength, 0.25, 0.02, 1.5);
  next.sepalReflex = jitter(next.sepalReflex, 0.6, -0.5, 1.5);
  next.floretCount = Math.round(jitter(next.floretCount, 8, 1, 25));
  next.pedicelLength = jitter(next.pedicelLength, 0.6, 0.05, 2.5);
  next.translucency = jitter(next.translucency, 0.5, 0, 1);
  next.velvetRoughness = jitter(next.velvetRoughness, 0.5, 0, 1);
  if (intensity !== 'subtle' && rand() < 0.4) next.pattern = pick(['solid','base_tip_gradient','contrasting_veins','mottled_orchid','central_eye_throat','bioluminescent']);
  if (intensity !== 'subtle' && rand() < 0.3) next.inflorescence = pick(['solitary','raceme_spike','umbel','corymb','dense_capitulum']);
  // jitter contour gently
  next.petalContourPoints = next.petalContourPoints.map((p, i) => (i === 0 ? { x: clamp(p.x, 0, 0.2), y: 0 } : {
    x: clamp(p.x + (rand() - 0.5) * 0.18 * k, 0, 1),
    y: clamp(p.y + (rand() - 0.5) * 0.12 * k, 0, 1),
  }));
  return clampFlowerDesign(next);
}

