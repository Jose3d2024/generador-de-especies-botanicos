import {
  BARK_TYPE_META,
  TONAL_SHADER_META,
} from '../../data/speciesCatalog';

import {
  ImageVisionFeatures,
} from './aiTypes';

import {
  BotanicalKingdomMeta,
} from './kingdomCatalog';

export function sanitizeSynthesizedPartsAndShaders(
  rawCustomEl: any,
  aiParams: any,
  vf: ImageVisionFeatures,
  kMeta: BotanicalKingdomMeta
): void {
  const synthCompatibleCanopies = new Set([
    'procedural_lathe_head',
    'custom_spline_leaf_crown',
    'custom_flower_corolla',
    'custom_leaf_lamina',
  ]);
  const hasExplicitCuratedCanopy =
    typeof rawCustomEl.canopyElement === 'string' &&
    rawCustomEl.canopyElement.length > 0 &&
    !synthCompatibleCanopies.has(rawCustomEl.canopyElement);

  if (
    hasExplicitCuratedCanopy &&
    (rawCustomEl.synthesizedHeadTopology === 'revolved_lathe_chalice' ||
      rawCustomEl.synthesizedHeadTopology === 'spline_petal_corona')
  ) {
    rawCustomEl.synthesizedHeadTopology = 'none';
  }

  // 1. Validar síntesis paramétrica nueva (Lathe / Spline) sin pisar copas curadas explícitas
  if (
    !hasExplicitCuratedCanopy &&
    Array.isArray(rawCustomEl.latheProfileRadii) &&
    rawCustomEl.latheProfileRadii.length >= 4
  ) {
    rawCustomEl.latheProfileRadii = rawCustomEl.latheProfileRadii
      .slice(0, 8)
      .map((n: any) => Math.max(0.08, Math.min(1.45, Number(n) || 0.5)));
    if (!rawCustomEl.canopyElement) rawCustomEl.canopyElement = 'procedural_lathe_head';
    if (!rawCustomEl.stemStructure) rawCustomEl.stemStructure = kMeta.defaultStem;
    if (!rawCustomEl.synthesizedHeadTopology || rawCustomEl.synthesizedHeadTopology === 'none') {
      rawCustomEl.synthesizedHeadTopology = 'revolved_lathe_chalice';
    }
  }

  if (
    !hasExplicitCuratedCanopy &&
    Array.isArray(rawCustomEl.petalContourProfile) &&
    rawCustomEl.petalContourProfile.length >= 4
  ) {
    rawCustomEl.petalContourProfile = rawCustomEl.petalContourProfile
      .slice(0, 9)
      .map((n: any) => Math.max(0.04, Math.min(1.35, Number(n) || 0.45)));
    rawCustomEl.petalCupping = Math.max(-0.6, Math.min(0.95, Number(rawCustomEl.petalCupping ?? 0.35)));
    rawCustomEl.petalTwistDeg = Math.max(0, Math.min(90, Number(rawCustomEl.petalTwistDeg ?? 12)));
    rawCustomEl.petalMarginWave = Math.max(0, Math.min(0.48, Number(rawCustomEl.petalMarginWave ?? 0.14)));
    if (!rawCustomEl.canopyElement) rawCustomEl.canopyElement = 'custom_spline_leaf_crown';
    if (!rawCustomEl.stemStructure) rawCustomEl.stemStructure = kMeta.defaultStem;
    if (!rawCustomEl.synthesizedHeadTopology || rawCustomEl.synthesizedHeadTopology === 'none') {
      rawCustomEl.synthesizedHeadTopology = 'spline_petal_corona';
    }
  }

  // Corales/anémonas tuberculados opacos no deben convertirse en cristal blanco translúcido
  if (
    (rawCustomEl.canopyElement === 'coral_clavaria_fingers' ||
      rawCustomEl.canopyElement === 'crater_tentacle_anemone') &&
    aiParams.tonalMode === 'translucent_crystal_glass'
  ) {
    aiParams.tonalMode = 'velvet_spore_dust';
    aiParams.translucency = Math.min(0.16, Number(aiParams.translucency ?? 0));
  }
  if (
    rawCustomEl.canopyElement === 'coral_clavaria_fingers' &&
    rawCustomEl.surfaceElement === 'fleshy_tubercles_warts' &&
    aiParams.barkType === 'scifi_biolum_veins'
  ) {
    aiParams.barkType = 'deep_fissured';
  }

  // 2. Validar barkType contra BARK_TYPE_META (evita literales inventados por VLMs)
  if (!aiParams.barkType || !(aiParams.barkType in BARK_TYPE_META)) {
    aiParams.barkType = kMeta.defaultBark;
  }

  // 3. Validar tonalMode contra TONAL_SHADER_META y auto-seleccionar si el VLM lo dejó genérico
  if (!aiParams.tonalMode || !(aiParams.tonalMode in TONAL_SHADER_META)) {
    if ((vf.translucencyScore ?? 0) >= 0.52 && kMeta.id === 'fungus_mushroom') {
      aiParams.tonalMode = 'biolum_translucent_fungi';
    } else if (vf.iridescentScore >= 0.58) {
      aiParams.tonalMode = 'rainbow_umbel_spectrum';
    } else if (vf.capSpotVariance >= 0.3 && kMeta.id === 'flower') {
      aiParams.tonalMode = 'spotted_orchid_mottled';
    } else if (vf.capSpotVariance >= 0.3 && kMeta.id === 'succulent_cactus') {
      aiParams.tonalMode = 'dalmatian_ink_splatter';
    } else {
      aiParams.tonalMode = 'natural_botanical';
    }
  }

  // 4. Calibrar parámetros físicos del shader según el modo y la foto
  const mode = String(aiParams.tonalMode);
  const isBiolum = /biolum|nebula|phosphor|obsidian_gold/.test(mode);
  const isGlassOrJelly = /translucent|crystal|jelly/.test(mode);
  const isPatterned = /spotted|polka|jaguar|zebra|dalmatian|caladium|vein|picotee|variegated|voronoi/.test(mode);

  if (isBiolum) {
    aiParams.emissiveIntensity = Math.max(0.55, Number(aiParams.emissiveIntensity ?? 0.78));
  }
  if (isGlassOrJelly) {
    aiParams.translucency = Math.max(0.62, Number(aiParams.translucency ?? vf.translucencyScore ?? 0.74));
    aiParams.wetnessGloss = Math.max(0.72, Number(aiParams.wetnessGloss ?? 0.82));
    aiParams.refractionIOR = Number(aiParams.refractionIOR ?? (mode.includes('crystal') ? 1.5 : 1.38));
  }
  if (isPatterned) {
    aiParams.patternContrast = Math.max(0.78, Number(aiParams.patternContrast ?? 0.88));
    aiParams.patternScale = Number(aiParams.patternScale ?? 1.2);
  }
  if (vf.iridescentScore >= 0.45) {
    aiParams.iridescenceAmount = Math.max(0.45, Number(aiParams.iridescenceAmount ?? vf.iridescentScore));
  }
}
