import {
  DEFAULT_TREE_PARAMS,
  BACKGROUND_PRESETS,
} from '../../data/speciesCatalog';

import {
  CustomBotanicalElement,
  GrowthEngine,
  SpatialPlantBlueprint,
  SpeciesPreset,
  TreeParams,
} from '../../types/botany';

import {
  DEFAULT_CUSTOM_ELEMENT,
} from '../../engine/composedElementGenerator';

import {
  registerAiNovelPartsIfNew,
} from '../partsLibrary';

import {
  AiPlantDesignResult,
  PreparedPlantImage,
  SpeciesIdentificationPass,
} from './aiTypes';

import {
  mapIdentificationToModularBlueprint,
  shiftHexLightness,
} from './identification';

import {
  BOTANICAL_KINGDOM_CATALOG,
  BOTANICAL_KINGDOM_LIST,
  BotanicalKingdomId,
} from './kingdomCatalog';

import {
  detectBotanicalKingdomFromPhoto,
} from './kingdomDetection';

import {
  inferKingdomFromAiResult,
} from './kingdomInference';

import {
  AI_PROVIDER_META,
  AiProviderConfig,
} from './providerConfig';

import {
  sanitizeSynthesizedPartsAndShaders,
} from './sanitizeParts';

import {
  convertSpatialBlueprintToSculptConfig,
  extractSpatialBlueprintFromPhotoSculpt,
} from './spatialBlueprint';

import {
  saveCustomElementToApp,
  saveCustomSpeciesToApp,
  upgradeSynthesizedCustomElement,
} from './storage';

export function finalizeAiPlantDesignPayload(
  res: any,
  providerUsedRaw: string | undefined,
  prepared: PreparedPlantImage,
  userNotes: string,
  aiConfig: AiProviderConfig,
  reconstructFromPhoto: boolean,
  confirmedIdentification?: SpeciesIdentificationPass | null
): AiPlantDesignResult {
  const payload = { providerUsed: providerUsedRaw };
  const aiParams = res.params || {};
  const rawCustomEl = res.customElement || {};

  const isLocalFallbackResult =
    typeof payload.providerUsed === 'string' &&
    (payload.providerUsed.includes('Síntesis Morfológica Local') ||
      payload.providerUsed.includes('Visión Local') ||
      payload.providerUsed === 'local_vision_offline');

  const vfNow = prepared.visionFeatures;
  const bpNow = prepared.photoSculptData;
  const notesLower = (userNotes || '').toLowerCase();

  // ─────────────────────────────────────────────────────────────────────────
  // STAGE 1: DETERMINE PRIMARY MACRO-CATEGORY (REINO / TIPO BOTÁNICO)
  // Respect explicit [reino:...], then confirmed Step-1 SpeciesIdentificationPass, then Step-2 VLM.
  // ─────────────────────────────────────────────────────────────────────────
  const hasExplicitKingdomTag = /\[reino:\s*[a-z0-9_]+\]/i.test(notesLower);
  const hasExplicitSubTag = /\[subfamilia:\s*[a-z0-9_]+\]/i.test(notesLower);
  const stage1 = detectBotanicalKingdomFromPhoto(vfNow, bpNow, userNotes);
  const photoAutoStage1 = detectBotanicalKingdomFromPhoto(vfNow, bpNow, '');

  const idBlueprint = confirmedIdentification
    ? mapIdentificationToModularBlueprint(confirmedIdentification)
    : null;
  const confirmedKingdom =
    confirmedIdentification?.kingdom && BOTANICAL_KINGDOM_CATALOG[confirmedIdentification.kingdom]
      ? confirmedIdentification.kingdom
      : null;

  const isPlaceholderAiResult =
    res?.identifiedName === 'Espécimen Modular IA' ||
    rawCustomEl?.canopyElement === 'photo_sculpted_reconstruction';
  const inferredAiKingdom =
    !isLocalFallbackResult && !isPlaceholderAiResult ? inferKingdomFromAiResult(res) : null;
  const activeKingdom: BotanicalKingdomId = hasExplicitKingdomTag
    ? stage1.kingdom
    : confirmedKingdom || inferredAiKingdom || stage1.kingdom;
  const kMeta = BOTANICAL_KINGDOM_CATALOG[activeKingdom];

  // ─────────────────────────────────────────────────────────────────────────
  // STAGE 2: RESOLVE SUBFAMILY STRICTLY WITHIN THE ACTIVE KINGDOM
  // ─────────────────────────────────────────────────────────────────────────
  let resolvedSubfamily = 'auto';
  if (hasExplicitSubTag && stage1.subfamily !== 'auto') {
    resolvedSubfamily = stage1.subfamily;
  } else if (idBlueprint && idBlueprint.subfamily !== 'auto') {
    resolvedSubfamily = idBlueprint.subfamily;
  } else if (
    !isLocalFallbackResult &&
    typeof res?.subfamily === 'string' &&
    kMeta.subfamilies.some((s) => s.id === res.subfamily)
  ) {
    resolvedSubfamily = res.subfamily;
  } else if (
    isLocalFallbackResult &&
    stage1.kingdom === activeKingdom &&
    stage1.subfamily !== 'auto'
  ) {
    resolvedSubfamily = stage1.subfamily;
  } else if (photoAutoStage1.kingdom === activeKingdom && photoAutoStage1.subfamily !== 'auto') {
    resolvedSubfamily = photoAutoStage1.subfamily;
  } else {
    // Pick the best subfamily inside activeKingdom using 1024px tomography metrics
    const hasMulti = (bpNow.maxBranchColumns ?? 1) >= 2 && bpNow.hasMultiBranchGaps;
    if (activeKingdom === 'flower') {
      const isPendulousHeliconia =
        (vfNow.dominantHueCategory === 'crimson' || vfNow.dominantHueCategory === 'golden') &&
        bpNow.aspectRatio >= 1.15 &&
        (vfNow.topDensityRatio <= 0.54 ||
          (vfNow.edgeSpikiness >= 0.26 && vfNow.upperWidthRatio <= 0.62 && vfNow.lowerWidthRatio >= 0.24));
      resolvedSubfamily =
        vfNow.iridescentScore >= 0.45 || vfNow.detectedArchetype === 'umbel_bubble_flower'
          ? 'spherical_umbel'
          : bpNow.aspectRatio >= 1.48 && vfNow.warmOrangeRatio >= 0.16 && vfNow.upperWidthRatio <= 0.46
          ? 'conical_spike'
          : isPendulousHeliconia
          ? 'heliconia_candelabra'
          : vfNow.edgeSpikiness >= 0.36 && bpNow.aspectRatio <= 1.25
          ? 'protea_crown'
          : vfNow.capSpotVariance >= 0.25
          ? 'orchid_zygomorphic'
          : 'solitary_corolla';
    } else if (activeKingdom === 'succulent_cactus') {
      resolvedSubfamily = hasMulti
        ? 'caudex_rosette_tree'
        : vfNow.detectedArchetype === 'spiny_claw_rosette' || vfNow.edgeSpikiness >= 0.38
        ? 'horned_agave_aloe'
        : bpNow.aspectRatio >= 1.55
        ? 'columnar_cactus'
        : 'fleshy_rosette';
    } else if (activeKingdom === 'tree_bonsai') {
      resolvedSubfamily =
        vfNow.dominantHueCategory === 'violet' && vfNow.upperWidthRatio >= 0.52
          ? 'weeping_wisteria_tree'
          : vfNow.dominantHueCategory === 'green' && vfNow.edgeSpikiness >= 0.34
          ? 'conifer_pine_bonsai'
          : (vfNow.warmOrangeRatio >= 0.22 && vfNow.edgeSpikiness >= 0.36) ||
            (vfNow.dominantHueCategory === 'crimson' && vfNow.edgeSpikiness >= 0.28)
          ? 'palmate_maple_tree'
          : vfNow.dominantHueCategory === 'green' &&
            vfNow.edgeSpikiness < 0.34 &&
            (vfNow.lowerWidthRatio >= 0.36 || bpNow.aspectRatio <= 1.12)
          ? 'weeping_willow_tree'
          : 'cloud_bonsai';
    } else if (activeKingdom === 'herb_fern_plant') {
      resolvedSubfamily =
        vfNow.detectedArchetype === 'mossy_deadwood_trunk'
          ? 'moss_deadwood'
          : vfNow.edgeSpikiness >= 0.36
          ? 'fern_palm_fronds'
          : bpNow.aspectRatio >= 1.65
          ? 'bamboo_segmented'
          : 'caladium_heart_leaves';
    } else if (activeKingdom === 'fungus_mushroom') {
      resolvedSubfamily =
        vfNow.edgeSpikiness >= 0.32
          ? 'lacy_veil_mushroom'
          : hasMulti || vfNow.upperCapIslands >= 2.2
          ? 'mycena_cluster_colony'
          : 'classic_gilled_cap';
    } else if (activeKingdom === 'coral_marine') {
      resolvedSubfamily = hasMulti
        ? 'branching_coral_fingers'
        : bpNow.aspectRatio >= 1.35
        ? 'tubular_siphon_coral'
        : 'sea_anemone_tentacles';
    } else if (activeKingdom === 'carnivorous_trap') {
      resolvedSubfamily =
        bpNow.aspectRatio >= 1.45 ? 'nepenthes_pitchers' : 'venus_jaw_trap';
    } else {
      resolvedSubfamily =
        vfNow.edgeSpikiness >= 0.34 ? 'crystal_prism_geode' : 'biolum_plasma_globes';
    }
  }

  const isDesaturatedHex = (hex?: string): boolean => {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return true;
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    const s = max === min ? 0 : l > 0.5 ? d / (2 - max - min) : d / (max + min);
    return s < 0.32 || (l > 0.72 && s < 0.48);
  };

  const isValidHex = (h?: string): boolean => Boolean(h && /^#[0-9a-f]{6}$/i.test(h.trim()));

  const isDullBgGreenHex = (hex?: string): boolean => {
    if (!isValidHex(hex)) return false;
    const h = hex!.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16) || 0;
    const g = parseInt(h.slice(2, 4), 16) || 0;
    const b = parseInt(h.slice(4, 6), 16) || 0;
    return g > r + 8 && g >= b && Math.max(r, g, b) < 130;
  };

  const useVlmColors = !isLocalFallbackResult && isValidHex(aiParams.colorLeafMain);
  const idColors = confirmedIdentification?.trueColors;
  const routerColors = idBlueprint?.colors;
  const safeIdMain = routerColors?.colorLeafMain || idColors?.foliageOrPetals;

  if (!useVlmColors) {
    aiParams.colorTrunk = (routerColors?.colorTrunk || (idColors && isValidHex(idColors.trunk) ? idColors.trunk : vfNow.colorTrunk)) || aiParams.colorTrunk;
    aiParams.colorLeafMain =
      safeIdMain && isValidHex(safeIdMain)
        ? safeIdMain
        : isDesaturatedHex(vfNow.colorLeafMain) && !isDesaturatedHex(vfNow.colorFlower)
        ? vfNow.colorFlower
        : vfNow.colorLeafMain || aiParams.colorLeafMain;
    aiParams.colorLeafTip =
      (routerColors && isValidHex(routerColors.colorLeafTip) ? routerColors.colorLeafTip : null) ||
      (idColors && isValidHex(idColors.accent) ? idColors.accent : null) ||
      (isDesaturatedHex(vfNow.colorLeafTip) && !isDesaturatedHex(vfNow.colorUpper)
        ? vfNow.colorUpper
        : vfNow.colorLeafTip || aiParams.colorLeafTip);
    aiParams.colorFlower =
      (routerColors && isValidHex(routerColors.colorFlower) ? routerColors.colorFlower : null) ||
      (safeIdMain && isValidHex(safeIdMain) ? safeIdMain : vfNow.colorFlower) ||
      aiParams.colorFlower;
    aiParams.colorAccent =
      (routerColors && isValidHex(routerColors.colorAccent) ? routerColors.colorAccent : null) ||
      (idColors && isValidHex(idColors.accent) ? idColors.accent : vfNow.colorAccent) ||
      aiParams.colorAccent;
  } else {
    aiParams.colorTrunk = isValidHex(aiParams.colorTrunk)
      ? aiParams.colorTrunk
      : routerColors?.colorTrunk || idColors?.trunk || vfNow.colorTrunk;
    aiParams.colorLeafTip = isValidHex(aiParams.colorLeafTip)
      ? aiParams.colorLeafTip
      : routerColors?.colorLeafTip || idColors?.accent || vfNow.colorLeafTip;
    aiParams.colorFlower = isValidHex(aiParams.colorFlower)
      ? aiParams.colorFlower
      : routerColors?.colorFlower || safeIdMain || vfNow.colorFlower;
    aiParams.colorAccent = isValidHex(aiParams.colorAccent)
      ? aiParams.colorAccent
      : routerColors?.colorAccent || idColors?.accent || vfNow.colorAccent;
  }

  // Prioritize vivid flower/cap color from the photo palette over dull olive/moss greens on flowers & mushrooms
  if (activeKingdom === 'flower' || activeKingdom === 'fungus_mushroom') {
    const vividCandidate =
      (Array.isArray(vfNow.extractedMultiPalette) &&
      vfNow.extractedMultiPalette.length > 0 &&
      isValidHex(vfNow.extractedMultiPalette[0]) &&
      !isDullBgGreenHex(vfNow.extractedMultiPalette[0])
        ? vfNow.extractedMultiPalette[0]
        : null) ||
      (isValidHex(vfNow.colorUpper) && !isDullBgGreenHex(vfNow.colorUpper)
        ? vfNow.colorUpper
        : null);
    if (vividCandidate && (!isValidHex(aiParams.colorFlower) || isDullBgGreenHex(aiParams.colorFlower))) {
      aiParams.colorFlower = vividCandidate;
    }
    if (vividCandidate && isDullBgGreenHex(aiParams.colorLeafMain)) {
      aiParams.colorLeafMain = vividCandidate;
    }
  }

  // Filter out dull background olive/moss green from accent/palette on non-green floral/xeno/chalice crowns
  const isWarmOrVividFloralHead =
    (activeKingdom === 'flower' ||
      activeKingdom === 'alien_crystal_xeno' ||
      rawCustomEl.synthesizedHeadTopology === 'revolved_lathe_chalice' ||
      rawCustomEl.canopyElement === 'procedural_lathe_head') &&
    isValidHex(aiParams.colorLeafMain) &&
    !isDullBgGreenHex(aiParams.colorLeafMain);

  if (isWarmOrVividFloralHead && isDullBgGreenHex(aiParams.colorAccent)) {
    aiParams.colorAccent = isValidHex(aiParams.colorLeafTip) && !isDullBgGreenHex(aiParams.colorLeafTip)
      ? aiParams.colorLeafTip
      : shiftHexLightness(aiParams.colorFlower || aiParams.colorLeafMain, 0.22);
  }

  if (Array.isArray(aiParams.multiColorPalette)) {
    const cleanTrunkLow = (aiParams.colorTrunk || '').toLowerCase();
    const cleanedPalette = aiParams.multiColorPalette.filter((hex: string) => {
      if (!isValidHex(hex)) return false;
      const low = hex.trim().toLowerCase();
      if (isWarmOrVividFloralHead && (isDullBgGreenHex(low) || low === cleanTrunkLow)) {
        return false;
      }
      return true;
    });
    aiParams.multiColorPalette = cleanedPalette;
    if (
      rawCustomEl.synthesizedHeadTopology === 'revolved_lathe_chalice' ||
      rawCustomEl.canopyElement === 'procedural_lathe_head' ||
      cleanedPalette.length < 2
    ) {
      aiParams.multiColorEnabled = false;
    }
  }

  if (
    rawCustomEl.stemStructure === 'baobab_pachycaul_bottle' &&
    (rawCustomEl.synthesizedHeadTopology === 'revolved_lathe_chalice' ||
      rawCustomEl.canopyElement === 'procedural_lathe_head')
  ) {
    const hVal = Math.max(2.6, Number(aiParams.height || 4.1));
    aiParams.radius = Math.min(Number(aiParams.radius || 0.36), Math.max(0.28, hVal * 0.11));
    if (aiParams.barkType === 'ancient_crag_oak') {
      aiParams.barkType = 'deep_fissured';
    }
    if (rawCustomEl.surfaceElement === 'fleshy_tubercles_warts') {
      rawCustomEl.surfaceElement = 'smooth_striated';
    }
  }

  // Filter sky-blue tint out of tree_bonsai leaf/flower colors while preserving 3-tone gradient
  if (activeKingdom === 'tree_bonsai' && isValidHex(aiParams.colorLeafMain)) {
    const ch = aiParams.colorLeafMain.replace('#', '');
    const cr = parseInt(ch.slice(0, 2), 16) || 0;
    const cg = parseInt(ch.slice(2, 4), 16) || 0;
    const cb = parseInt(ch.slice(4, 6), 16) || 0;
    if (cb > cr + 25 && cb > cg + 10) {
      const pinkFallback =
        (routerColors && isValidHex(routerColors.colorLeafMain) ? routerColors.colorLeafMain : null) ||
        (isValidHex(aiParams.colorAccent) ? aiParams.colorAccent : null) ||
        (idColors && isValidHex(idColors.accent) ? idColors.accent : null) ||
        '#c96f98';
      const tipTone = shiftHexLightness(pinkFallback, 0.16);
      aiParams.colorLeafMain = pinkFallback;
      aiParams.colorFlower = shiftHexLightness(pinkFallback, 0.06);
      aiParams.colorLeafTip = tipTone;
      aiParams.colorAccent = shiftHexLightness(tipTone, 0.08);
      aiParams.foliageType = 'blossom_clusters';
    }
  }

  if (!isLocalFallbackResult) {
    sanitizeSynthesizedPartsAndShaders(rawCustomEl, aiParams, vfNow, kMeta);
  }

  const allKnownCanopies = new Set<string>([
    ...BOTANICAL_KINGDOM_LIST.flatMap((k) => k.allowedCanopies),
    'procedural_lathe_head',
    'custom_spline_leaf_crown',
    'photo_sculpted_reconstruction',
  ]);
  const allKnownStems = new Set<string>([
    ...BOTANICAL_KINGDOM_LIST.flatMap((k) => k.allowedStems),
    'segmented_siphon_tubes',
  ]);
  const hasValidAiParts =
    !isPlaceholderAiResult &&
    typeof rawCustomEl.canopyElement === 'string' &&
    allKnownCanopies.has(rawCustomEl.canopyElement) &&
    typeof rawCustomEl.stemStructure === 'string' &&
    allKnownStems.has(rawCustomEl.stemStructure);

  const isFromUniversalRouter = Boolean(
    res._fromUniversalRouter ||
      String(payload.providerUsed || '').includes('Router Universal')
  );

  // Only overwrite VLM anatomy with the deterministic template when the VLM did NOT return valid parts (or when running offline fallback),
  // and NEVER overwrite an already-mapped Universal Router Paso 1->2 payload!
  const shouldApplyHierarchicalBlueprint =
    !isFromUniversalRouter &&
    (isLocalFallbackResult || !hasValidAiParts);

  if (isFromUniversalRouter && !res.recommendedBase) {
    res.recommendedBase = kMeta.defaultBase;
  }

  if (shouldApplyHierarchicalBlueprint) {
    // Clean any synthesized bubble/chalice overrides before applying the Kingdom->Subfamily blueprint
    rawCustomEl.synthesizedHeadTopology = 'none';
    rawCustomEl.synthesizedTipPrimitive = 'none';
    rawCustomEl.synthesizedBasalFoliage = 'none';
    rawCustomEl.hangingElement = 'none';
    res.recommendedBase = kMeta.defaultBase;

    switch (`${activeKingdom}::${resolvedSubfamily}`) {
      // 1. FLOWER / INFLORESCENCE
      case 'flower::solitary_corolla':
        res.identifiedName = 'Corola Floral / Loto de Cáliz Abierto';
        res.scientificName = 'Nelumbo magnoliaeflora';
        rawCustomEl.stemStructure = 'swollen_ovary_calyx_stem';
        rawCustomEl.canopyElement = 'lotus_magnolia_corolla_crown';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedBasalFoliage = 'broad_rosette_leaves';
        rawCustomEl.lobeCount = Math.max(6, bpNow.lobeCount || 8);
        rawCustomEl.petalOpenness = 0.76;
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'picotee_rimmed_petal';
        break;
      case 'flower::heliconia_candelabra':
        res.identifiedName = 'Heliconia Péndula / Candelabro Tropical';
        res.scientificName = 'Heliconia rostrata';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'heliconia_bract_candelabra';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedBasalFoliage = 'broad_rosette_leaves';
        rawCustomEl.petalOpenness = 0.68;
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'picotee_rimmed_petal';
        if (isDesaturatedHex(aiParams.colorTrunk)) aiParams.colorTrunk = '#2e6f21';
        if (isDesaturatedHex(aiParams.colorLeafMain)) aiParams.colorLeafMain = '#dc2626';
        if (isDesaturatedHex(aiParams.colorLeafTip)) aiParams.colorLeafTip = '#facc15';
        if (isDesaturatedHex(aiParams.colorFlower)) aiParams.colorFlower = '#ef4444';
        if (isDesaturatedHex(aiParams.colorAccent)) aiParams.colorAccent = '#84cc16';
        break;
      case 'flower::orchid_zygomorphic':
        res.identifiedName = 'Orquídea Moteada de Labelo Simétrico';
        res.scientificName = 'Phalaenopsis maculata';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'spotted_orchid_labellum_corolla';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedBasalFoliage = 'broad_rosette_leaves';
        rawCustomEl.petalOpenness = 0.88;
        rawCustomEl.stemCount = 1;
        rawCustomEl.lobeCount = 5;
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'spotted_orchid_mottled';
        aiParams.height = 1.15;
        aiParams.radius = 0.055;
        break;
      case 'flower::spherical_umbel':
        res.identifiedName = 'Umbela Esférica Radial (Allium / Diente de León)';
        res.scientificName = 'Allium sphaerocephalon';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'spherical_bubble_umbel';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedHeadTopology = 'spherical_umbel_rays';
        rawCustomEl.synthesizedTipPrimitive = 'iridescent_bubble';
        rawCustomEl.synthesizedBasalFoliage = 'long_grass_blades';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'flower::conical_spike':
        res.identifiedName = 'Tritoma / Antorcha Escamosa (Kniphofia)';
        res.scientificName = 'Kniphofia uvaria';
        rawCustomEl.stemStructure = 'multi_stalk_umbel_colony';
        rawCustomEl.canopyElement = 'conical_floral_spike';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedBasalFoliage = 'long_grass_blades';
        rawCustomEl.stemCount = Math.max(1, Math.min(6, bpNow.maxBranchColumns || 3));
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'flower::protea_crown':
        res.identifiedName = 'Protea Rey de Corona Escultórica';
        res.scientificName = 'Protea cynaroides';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'king_protea_crown';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'picotee_rimmed_petal';
        break;
      case 'flower::hanging_bell_raceme':
        res.identifiedName = 'Racimo Floral de Campánulas Péndulas';
        res.scientificName = 'Campanula pendula';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'hanging_bell_cluster';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedTipPrimitive = 'cupped_bell_calyx';
        rawCustomEl.synthesizedBasalFoliage = 'broad_rosette_leaves';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'picotee_rimmed_petal';
        break;

      // 2. SUCCULENT / CAUDEX / CACTUS
      case 'succulent_cactus::caudex_rosette_tree':
        res.identifiedName = 'Árbol Caudex Suculento de Rosetas Lavanda';
        res.scientificName = 'Graptopetalum caudiciforme';
        rawCustomEl.stemStructure = 'caudex_rosette_branch_tree';
        rawCustomEl.canopyElement = 'succulent_fleshy_rosettes';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.stemCount = 6;
        rawCustomEl.lobeCount = 12;
        rawCustomEl.petalOpenness = 0.76;
        aiParams.barkType = 'cork_oak_quercus';
        aiParams.tonalMode = 'velvet_spore_dust';
        break;
      case 'succulent_cactus::fleshy_rosette':
        res.identifiedName =
          vfNow.capSpotVariance >= 0.24
            ? 'Suculenta Dálmata Rosa Moteada'
            : 'Roseta Suculenta Echeveria Carnosa';
        res.scientificName =
          vfNow.capSpotVariance >= 0.24 ? 'Echeveria maculata rosea' : 'Echeveria elegans';
        rawCustomEl.stemStructure = 'rosette_cluster';
        rawCustomEl.canopyElement = 'succulent_fleshy_rosettes';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.lobeCount = 12;
        aiParams.barkType = 'cork_oak_quercus';
        aiParams.tonalMode =
          vfNow.capSpotVariance >= 0.24 ? 'dalmatian_ink_splatter' : 'velvet_spore_dust';
        break;
      case 'succulent_cactus::horned_agave_aloe':
        if (bpNow.aspectRatio >= 1.2) {
          res.identifiedName = 'Agave en Floración';
          res.scientificName = 'Agave americana';
          rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
          rawCustomEl.canopyElement = 'conical_floral_spike';
          rawCustomEl.surfaceElement = 'smooth_striated';
          rawCustomEl.synthesizedTipPrimitive = 'micro_floret_star';
          rawCustomEl.synthesizedBasalFoliage = 'spiny_succulent_claws';
          rawCustomEl.stemCount = 1;
          rawCustomEl.basalLeafCount = 24;
          rawCustomEl.basalLeafLength = 1.05;
          aiParams.barkType = 'smooth_ash';
          aiParams.tonalMode = 'natural_botanical';
          aiParams.colorLeafMain = '#5c7b77';
          aiParams.colorLeafTip = '#809f9b';
          aiParams.colorFlower = '#e5ba18';
          aiParams.colorAccent = '#f9ce2c';
        } else {
          res.identifiedName = 'Roseta Suculenta de Cuernos Espirales';
          res.scientificName = 'Echeveria cornuta';
          rawCustomEl.stemStructure = 'rosette_cluster';
          rawCustomEl.canopyElement = 'curled_horn_rosette';
          rawCustomEl.surfaceElement = 'armored_dragon_scales';
          aiParams.barkType = 'cork_oak_quercus';
          aiParams.tonalMode = 'obsidian_gold_ember_rim';
        }
        break;
      case 'succulent_cactus::columnar_cactus':
        res.identifiedName = 'Cactus Columnar Acanalado de Espinas';
        res.scientificName = 'Carnegiea echinata';
        rawCustomEl.stemStructure = 'thorny_horn_crown';
        rawCustomEl.canopyElement = 'thorn_spur_clusters';
        rawCustomEl.surfaceElement = 'cactus_areole_spine_bursts';
        aiParams.barkType = 'cactus_ribs';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'succulent_cactus::globular_dragon_orb':
        res.identifiedName = 'Cactus Globular / Orbe Espinoso';
        res.scientificName = 'Echinocactus grusonii';
        rawCustomEl.stemStructure = 'scaled_armored_caudex';
        rawCustomEl.canopyElement = 'spiny_crater_dragon_orb';
        rawCustomEl.surfaceElement = 'cactus_areole_spine_bursts';
        aiParams.barkType = 'cactus_ribs';
        aiParams.tonalMode = 'natural_botanical';
        break;

      // 3. TREE / BONSAI
      case 'tree_bonsai::cloud_bonsai': {
        res.identifiedName = 'Bonsái de Ébano Acanalado y Copas de Nubes';
        res.scientificName = 'Ebenus tortuosa bonsai';
        rawCustomEl.stemStructure = 'ebony_fluted_bonsai_arch';
        rawCustomEl.canopyElement = 'cloud_bonsai_pads';
        rawCustomEl.surfaceElement = 'braided_vines';
        // Si la foto es vertical (H/W >= 1.25), compacta la apertura horizontal de las ramas
        rawCustomEl.branchSpread = bpNow.aspectRatio >= 1.25 ? 0.66 : 0.84;
        aiParams.barkType = 'twisted_juniper_fibers';
        aiParams.tonalMode = 'natural_botanical';
        aiParams.leafScale = 1.28;
        if (
          vfNow.dominantHueCategory === 'crimson' ||
          vfNow.dominantHueCategory === 'golden' ||
          vfNow.warmOrangeRatio >= 0.12
        ) {
          aiParams.foliageType = 'broadleaf_palmate';
          rawCustomEl.lobeCount = 5;
        } else if (vfNow.dominantHueCategory === 'green' && vfNow.edgeSpikiness >= 0.32) {
          aiParams.foliageType = 'needles_fascicle';
        } else if (vfNow.dominantHueCategory === 'green' && vfNow.lowerWidthRatio >= 0.34) {
          aiParams.foliageType = 'weeping_strands';
        } else {
          aiParams.foliageType = 'broadleaf_ovate';
        }
        break;
      }
      case 'tree_bonsai::conifer_pine_bonsai':
        res.identifiedName = 'Bonsái de Pino / Enebro sobre Roca';
        res.scientificName = 'Juniperus chinensis bonsai';
        rawCustomEl.stemStructure = 'ebony_fluted_bonsai_arch';
        rawCustomEl.canopyElement = 'conifer_needle_brushes';
        rawCustomEl.surfaceElement = 'moss_lichen_bark';
        aiParams.barkType = 'gnarled_olive_burl';
        aiParams.tonalMode = 'natural_botanical';
        aiParams.foliageType = 'needles_fascicle';
        break;
      case 'tree_bonsai::palmate_maple_tree':
        res.identifiedName = 'Bonsái de Arce Japonés Palmeado (Acer palmatum)';
        res.scientificName = 'Acer palmatum autumnale';
        rawCustomEl.stemStructure = 'gnarled_bonsai';
        rawCustomEl.canopyElement = 'palmate_maple_star_leaves';
        rawCustomEl.surfaceElement = 'moss_lichen_bark';
        rawCustomEl.lobeCount = 7;
        aiParams.barkType = 'fissured';
        aiParams.tonalMode = 'natural_botanical';
        aiParams.foliageType = 'broadleaf_palmate';
        break;
      case 'tree_bonsai::flowering_canopy_tree':
        res.identifiedName = 'Árbol Monumental en Floración';
        res.scientificName = 'Jacaranda / Tabebuia florens';
        rawCustomEl.stemStructure = 'sympodial_tree';
        rawCustomEl.canopyElement = 'cloud_bonsai_pads';
        rawCustomEl.surfaceElement = 'moss_lichen_bark';
        rawCustomEl.hangingElement = 'none';
        rawCustomEl.branchDroop = 0.14;
        aiParams.barkType = 'mossy_deadwood';
        aiParams.tonalMode = 'natural_botanical';
        aiParams.foliageType = 'blossom_clusters';
        // Si las flores violetas/rosas quedaron en colorLeafTip, pasarlas a colorFlower y colorLeafMain
        if (aiParams.colorLeafTip && aiParams.colorLeafTip !== '#65a30d') {
          aiParams.colorFlower = aiParams.colorLeafTip;
          aiParams.colorLeafMain = aiParams.colorLeafTip;
        }
        break;
      case 'tree_bonsai::weeping_wisteria_tree':
        res.identifiedName = 'Bonsái de Glicinia / Wisteria en Cascada';
        res.scientificName = 'Wisteria floribunda rosea';
        rawCustomEl.stemStructure = 'weeping_willow';
        rawCustomEl.canopyElement = 'hanging_bell_cluster';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.hangingElement = 'weeping_filaments';
        rawCustomEl.synthesizedTipPrimitive = 'cupped_bell_calyx';
        rawCustomEl.filamentCount = 26;
        rawCustomEl.filamentLength = 1.4;
        rawCustomEl.branchDroop = 0.62;
        aiParams.barkType = 'fissured';
        aiParams.tonalMode = 'picotee_rimmed_petal';
        aiParams.foliageType = 'blossom_clusters';
        break;
      case 'tree_bonsai::weeping_willow_tree':
        res.identifiedName = 'Sauce Llorón Bonsái en Cascada';
        res.scientificName = 'Salix babylonica bonsai';
        rawCustomEl.stemStructure = 'weeping_willow';
        rawCustomEl.canopyElement = 'cloud_bonsai_pads';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.hangingElement = 'weeping_filaments';
        rawCustomEl.filamentCount = 26;
        rawCustomEl.branchDroop = 0.65;
        aiParams.barkType = 'fissured';
        aiParams.tonalMode = 'natural_botanical';
        aiParams.foliageType = 'weeping_strands';
        break;
      case 'tree_bonsai::baobab_drago_tree':
        res.identifiedName = 'Árbol Pachycaul Baobab / Drago Escultórico';
        res.scientificName = 'Adansonia dracaena';
        rawCustomEl.stemStructure = 'baobab_pachycaul_bottle';
        rawCustomEl.canopyElement = 'cloud_bonsai_pads';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'cork_oak_quercus';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'tree_bonsai::prehistoric_lepidodendron':
        res.identifiedName = 'Lepidodendron Carbonífero (Árbol Escama)';
        res.scientificName = 'Lepidodendron aculeatum';
        rawCustomEl.stemStructure = 'lepidodendron_scale_pillar';
        rawCustomEl.canopyElement = 'prehistoric_strap_cycad_crown';
        rawCustomEl.surfaceElement = 'rhomboid_pinecone_scales';
        rawCustomEl.hangingElement = 'hanging_pods_berries';
        rawCustomEl.stemCount = 3;
        rawCustomEl.leafSerration = 0.78;
        rawCustomEl.petalOpenness = 0.35;
        aiParams.barkType = 'sequoia_ridge';
        aiParams.tonalMode = 'natural_botanical';
        aiParams.ecosystemBase = 'mossy_forest_floor';
        break;
      case 'tree_bonsai::prehistoric_cycad_bennett':
        res.identifiedName = 'Williamsonia / Cícada Acorazada Mesozoica';
        res.scientificName = 'Williamsonia gigas';
        rawCustomEl.stemStructure = 'scaled_armored_caudex';
        rawCustomEl.canopyElement = 'prehistoric_strap_cycad_crown';
        rawCustomEl.surfaceElement = 'armored_dragon_scales';
        rawCustomEl.lobeCount = 5;
        rawCustomEl.petalOpenness = 0.7;
        rawCustomEl.cupDepth = 0.45;
        aiParams.barkType = 'dragon_bark';
        aiParams.tonalMode = 'tri_tone_xenogradient';
        break;

      // 4. HERB / FERN / FOLIAGE PLANT
      case 'herb_fern_plant::caladium_heart_leaves':
        res.identifiedName = 'Caladium Acorazonado de Nervaduras Vivas';
        res.scientificName = 'Caladium bicolor';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'caladium_heart_leaf_cluster';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'caladium_neon_vein';
        break;
      case 'herb_fern_plant::monstera_fenestrated':
        res.identifiedName = 'Monstera Tropical de Hojas Fenestradas';
        res.scientificName = 'Monstera deliciosa';
        rawCustomEl.stemStructure = 'creeping_rhizome_runners';
        rawCustomEl.canopyElement = 'fenestrated_monstera_leaves';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'herb_fern_plant::fern_palm_fronds':
        res.identifiedName = 'Helecho / Palmera de Corona Pinnada';
        res.scientificName = 'Cyathea pinnata';
        rawCustomEl.stemStructure = 'scaled_armored_caudex';
        rawCustomEl.canopyElement = 'pinnate_fern_palm_fronds';
        rawCustomEl.surfaceElement = 'rhomboid_pinecone_scales';
        aiParams.barkType = 'pine_plates';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'herb_fern_plant::bamboo_segmented':
        res.identifiedName = 'Bambú Segmentado de Penachos Lanceolados';
        res.scientificName = 'Phyllostachys aurea';
        rawCustomEl.stemStructure = 'segmented_bamboo_equisetum';
        rawCustomEl.canopyElement = 'stem_hugging_leaves';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'herb_fern_plant::moss_deadwood':
        res.identifiedName = 'Tronco Serpentino con Manto de Musgo Briófito';
        res.scientificName = 'Bryophyta lignicola';
        rawCustomEl.stemStructure = 'serpentine_mossy_deadwood';
        rawCustomEl.canopyElement = 'moss_velvet_mantle';
        rawCustomEl.surfaceElement = 'moss_lichen_bark';
        rawCustomEl.synthesizedTipPrimitive = 'bryophyte_moss_pad';
        aiParams.barkType = 'mossy_deadwood';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'herb_fern_plant::prehistoric_calamites_equisetum':
        res.identifiedName = 'Calamites / Equiseto Arborescente Carbonífero';
        res.scientificName = 'Calamites striata';
        rawCustomEl.stemStructure = 'segmented_bamboo_equisetum';
        rawCustomEl.canopyElement = 'whorled_calamites_plumes';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.padLayers = 5;
        rawCustomEl.spiralArms = 5;
        aiParams.barkType = 'bamboo_culm';
        aiParams.tonalMode = 'natural_botanical';
        aiParams.ecosystemBase = 'mossy_forest_floor';
        break;
      case 'herb_fern_plant::prehistoric_pioneer_monolith':
        res.identifiedName = 'Monolito Devónico Prototaxites / Pionera Cooksonia';
        res.scientificName = 'Prototaxites loganii';
        rawCustomEl.stemStructure = 'prehistoric_monolith_spire';
        rawCustomEl.canopyElement = 'moss_velvet_mantle';
        rawCustomEl.surfaceElement = 'moss_lichen_bark';
        rawCustomEl.stemCount = 1;
        aiParams.barkType = 'lichen_stone';
        aiParams.tonalMode = 'mineral_sandstone_strata';
        aiParams.leafScale = 0.42;
        break;

      // 5. FUNGUS / MUSHROOM
      case 'fungus_mushroom::classic_gilled_cap':
        res.identifiedName = 'Seta de Sombrero Acampanado y Láminas Radiales';
        res.scientificName = 'Amanita silvatica';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'custom_fungi_cap';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = (vfNow.translucencyScore ?? 0) >= 0.45 ? 'biolum_translucent_fungi' : 'freckled_polka_spots';
        if ((vfNow.translucencyScore ?? 0) >= 0.45) {
          aiParams.translucency = vfNow.translucencyScore;
          aiParams.refractionIOR = 1.38;
          aiParams.subsurfaceThickness = 0.85;
          aiParams.wetnessGloss = 0.78;
        }
        break;
      case 'fungus_mushroom::mycena_cluster_colony': {
        res.identifiedName = 'Colonia de Setas / Micenas en Racimo';
        res.scientificName = 'Mycena chlorophos';
        rawCustomEl.stemStructure = 'multi_stalk_umbel_colony';
        rawCustomEl.canopyElement = 'custom_fungi_cap';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.stemCount = Math.max(3, Math.min(8, (bpNow.maxBranchColumns || 3) + 2));
        aiParams.barkType = 'smooth_ash';
        const multiCol = vfNow.isMultiColorSpecimen && (vfNow.extractedMultiPalette?.length ?? 0) >= 2;
        if (multiCol) {
          aiParams.multiColorEnabled = true;
          aiParams.multiColorPalette = vfNow.extractedMultiPalette;
          aiParams.multiColorVariation = 0.35;
        }
        const wantsTranslucent =
          (vfNow.translucencyScore ?? 0) >= 0.42 ||
          /transl[uú]cid|cristal|vidrio|gelatin|transparente|biolumin/.test(userNotes.toLowerCase());
        if (wantsTranslucent) {
          aiParams.translucency = Math.max(0.62, Math.min(0.88, vfNow.translucencyScore ?? 0.72));
          aiParams.refractionIOR = 1.38;
          aiParams.subsurfaceThickness = 0.85;
          aiParams.wetnessGloss = 0.78;
          aiParams.tonalMode = 'biolum_translucent_fungi';
        } else {
          aiParams.tonalMode = 'velvet_spore_dust';
        }
        if (vfNow.capSpotVariance < 0.24) {
          rawCustomEl.capSpotDensity = 0.0;
        }
        break;
      }
      case 'fungus_mushroom::lacy_veil_mushroom':
        res.identifiedName = 'Seta Imperial de Velo de Encaje y Púas';
        res.scientificName = 'Phallus indusiatus';
        rawCustomEl.stemStructure = 'multi_stalk_umbel_colony';
        rawCustomEl.canopyElement = 'lacy_veil_spiked_mushroom';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedTipPrimitive = 'spotted_spore_dome';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'freckled_polka_spots';
        break;
      case 'fungus_mushroom::tiered_pagoda_mushroom':
        res.identifiedName = 'Seta Pagoda Estratificada en Pisos';
        res.scientificName = 'Podoserpula miranda';
        rawCustomEl.stemStructure = 'multi_stalk_umbel_colony';
        rawCustomEl.canopyElement = 'terraced_pagoda_caps';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'velvet_spore_dust';
        break;

      // 6. CORAL / MARINE
      case 'coral_marine::branching_coral_fingers':
        res.identifiedName = 'Coral Ramificado de Arrecife (Acropora / Clavaria)';
        res.scientificName = 'Acropora cervicornis';
        rawCustomEl.stemStructure = 'dichotomous_dragon_tree';
        rawCustomEl.canopyElement = 'coral_clavaria_fingers';
        rawCustomEl.surfaceElement = 'biolum_nodule_pustules';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'coral_marine::tubular_siphon_coral':
        res.identifiedName = 'Colonia de Coral Tubular / Esponja de Sifones';
        res.scientificName = 'Aplysina fistularis';
        rawCustomEl.stemStructure = 'segmented_siphon_tubes';
        rawCustomEl.canopyElement = 'perforated_blossom_urn';
        rawCustomEl.surfaceElement = 'biolum_nodule_pustules';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'coral_marine::sea_anemone_tentacles':
        res.identifiedName = 'Anémona Marina de Tentáculos Radiales';
        res.scientificName = 'Actinia equina';
        rawCustomEl.stemStructure = 'scaled_armored_caudex';
        rawCustomEl.canopyElement = 'crater_tentacle_anemone';
        rawCustomEl.surfaceElement = 'fleshy_tubercles_warts';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'bioluminescent_abyss';
        break;

      // 7. CARNIVOROUS TRAP
      case 'carnivorous_trap::venus_jaw_trap':
        res.identifiedName = 'Venus Atrapamoscas de Fauces Dentadas';
        res.scientificName = 'Dionaea muscipula';
        rawCustomEl.stemStructure = 'herbaceous_curved_stalk';
        rawCustomEl.canopyElement = 'toothed_venus_jaw_trap';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedBasalFoliage = 'broad_rosette_leaves';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'natural_botanical';
        break;
      case 'carnivorous_trap::nepenthes_pitchers':
        res.identifiedName = 'Planta Carnívora de Jarras Colgantes (Nepenthes)';
        res.scientificName = 'Nepenthes rajah';
        rawCustomEl.stemStructure = 'spiral_volute_vine';
        rawCustomEl.canopyElement = 'carnivorous_nepenthes_pitchers';
        rawCustomEl.surfaceElement = 'smooth_striated';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'spotted_orchid_mottled';
        break;
      case 'carnivorous_trap::sundew_tentacles':
        res.identifiedName = 'Drosera de Tentáculos Glandulares de Rocío';
        res.scientificName = 'Drosera capensis';
        rawCustomEl.stemStructure = 'rosette_cluster';
        rawCustomEl.canopyElement = 'crater_tentacle_anemone';
        rawCustomEl.surfaceElement = 'smooth_striated';
        rawCustomEl.synthesizedTipPrimitive = 'dewy_droplet';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'picotee_rimmed_petal';
        break;

      // 8. ALIEN / CRYSTAL / XENO
      case 'alien_crystal_xeno::crystal_prism_geode':
        res.identifiedName = 'Geoda Botánica de Prismas de Cristal';
        res.scientificName = 'Crystallaria prismatica';
        rawCustomEl.stemStructure = 'thorny_horn_crown';
        rawCustomEl.canopyElement = 'crystal_prism_crown';
        rawCustomEl.surfaceElement = 'armored_dragon_scales';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'nebula_biolum_crystal';
        break;
      case 'alien_crystal_xeno::biolum_plasma_globes':
        res.identifiedName = 'Flora Abisal de Orbes Bioluminiscentes';
        res.scientificName = 'Luminescens abyssalis';
        rawCustomEl.stemStructure = 'scifi_tendril_cradle';
        rawCustomEl.canopyElement = 'scifi_biolum_plasma_globes';
        rawCustomEl.surfaceElement = 'biolum_nodule_pustules';
        aiParams.barkType = 'smooth_ash';
        aiParams.tonalMode = 'bioluminescent_abyss';
        break;
      default:
        res.identifiedName = res.identifiedName || `${kMeta.shortLabel} (${resolvedSubfamily})`;
        rawCustomEl.stemStructure = kMeta.defaultStem;
        rawCustomEl.canopyElement = kMeta.defaultCanopy;
        aiParams.barkType = kMeta.defaultBark;
        aiParams.tonalMode = 'natural_botanical';
        break;
    }

    res.reasoningSummary = `1º Clasificación Primaria: ${kMeta.icon} ${kMeta.label} → 2º Subtipo: ${resolvedSubfamily}. ${stage1.reason}`;

    // Overlay universal anatomical router from confirmed Step-1 SpeciesIdentificationPass
    if (confirmedIdentification && idBlueprint && !hasExplicitSubTag) {
      res.identifiedName = confirmedIdentification.speciesCommon || res.identifiedName;
      res.scientificName = confirmedIdentification.scientificName || res.scientificName;
      if (
        confirmedIdentification.trunkShape === 'bottle_swollen' ||
        confirmedIdentification.trunkShape === 'rosette_no_trunk' ||
        confirmedIdentification.trunkShape === 'vine_spiral' ||
        confirmedIdentification.isWeeping ||
        confirmedIdentification.canopyType === 'unique_shape' ||
        Boolean(idBlueprint.matchedLibraryPartName)
      ) {
        rawCustomEl.stemStructure = idBlueprint.stemStructure as any;
        rawCustomEl.canopyElement = idBlueprint.canopyElement as any;
        rawCustomEl.surfaceElement = idBlueprint.surfaceElement as any;
        rawCustomEl.hangingElement = idBlueprint.hangingElement as any;
        aiParams.barkType = idBlueprint.barkType;
        aiParams.tonalMode = idBlueprint.tonalMode;
        aiParams.foliageType = idBlueprint.foliageType;
        aiParams.radius = idBlueprint.radius;
        if (
          confirmedIdentification.canopyType === 'unique_shape' &&
          confirmedIdentification.kingdom !== 'tree_bonsai'
        ) {
          rawCustomEl.synthesizedHeadTopology = 'revolved_lathe_chalice';
        }
      }
      res.reasoningSummary = `Paso 1 (${confirmedIdentification.speciesCommon}) → Router Universal (${rawCustomEl.stemStructure} + ${rawCustomEl.canopyElement}${idBlueprint.matchedLibraryPartName ? ` · Biblioteca: ${idBlueprint.matchedLibraryPartName}` : ''}).`;
    }
  }

  // Safety guard: trees/bonsais should never keep procedural_lathe_head chalices or spotted_orchid shader
  if (activeKingdom === 'tree_bonsai') {
    if (rawCustomEl.canopyElement === 'procedural_lathe_head') {
      rawCustomEl.canopyElement = 'cloud_bonsai_pads';
      rawCustomEl.synthesizedHeadTopology = 'none';
    }
    if (aiParams.tonalMode === 'spotted_orchid_mottled') {
      aiParams.tonalMode = 'natural_botanical';
    }
  }

  sanitizeSynthesizedPartsAndShaders(rawCustomEl, aiParams, vfNow, kMeta);

  // Hongos / colonias de setas: proporciones compactas, sin pencas basales y sin tronco negro puro
  if (activeKingdom === 'fungus_mushroom') {
    const baseHeight = Number(aiParams.height ?? bpNow.aspectRatio * 3.4) || 1.2;
    aiParams.height = Number(Math.min(1.8, Math.max(0.9, baseHeight)).toFixed(2));
    rawCustomEl.synthesizedBasalFoliage = 'none';

    const hexToRgb = (hex: string) => ({
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
    });
    const trunkHex = aiParams.colorTrunk;
    const isPureBlack = typeof trunkHex === 'string' && isValidHex(trunkHex) &&
      (() => {
        const { r, g, b } = hexToRgb(trunkHex);
        return r + g + b <= 6;
      })();
    const flowerMix = aiParams.colorFlower || vfNow.colorFlower;
    if (isPureBlack && typeof trunkHex === 'string' && isValidHex(trunkHex) && typeof flowerMix === 'string' && isValidHex(flowerMix)) {
      const trunk = hexToRgb(trunkHex);
      const flower = hexToRgb(flowerMix);
      const mix = (a: number, b: number) => Math.round(a * 0.65 + b * 0.35);
      aiParams.colorTrunk =
        '#' +
        [mix(trunk.r, flower.r), mix(trunk.g, flower.g), mix(trunk.b, flower.b)]
          .map((c) => c.toString(16).padStart(2, '0'))
          .join('');
    }
  }

  const customElId = `el_ai_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;
  const customPresetId = `ai_species_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;

  const baseElement: CustomBotanicalElement = upgradeSynthesizedCustomElement({
    ...DEFAULT_CUSTOM_ELEMENT,
    ...rawCustomEl,
    id: customElId,
    name: res.identifiedName || 'Elemento Botánico IA',
    scientificName: res.scientificName || 'Botanica composita sp.',
    description:
      res.reasoningSummary ||
      'Elemento 3D generado en modo híbrido: esqueleto botánico IA + envolvente 3D y mapa cromático real de la foto.',
    createdAt: Date.now(),
    photoSculptData: {
      ...prepared.photoSculptData,
      photoEnvelopeStrength: reconstructFromPhoto ? 0.78 : 0.0,
    },
    trunkCurvePoints: prepared.photoSculptData.trunkCurvePoints,
    trunkLeanAngle: prepared.photoSculptData.trunkLeanAngle,
  });

  // Guard against false-positive hanging filaments on non-weeping bonsai/trees/flowers/succulents
  // Check only the species name + user notes + explicit weeping/vine/aerial-root stem structures
  const nameAndNotes = `${res.identifiedName || ''} ${res.scientificName || ''} ${userNotes || ''}`.toLowerCase();
  const allowsHangingFilaments =
    prepared.visionFeatures.detectedArchetype === 'weeping_tree' ||
    prepared.visionFeatures.detectedArchetype === 'spiral_volute_vine' ||
    baseElement.stemStructure === 'weeping_willow' ||
    baseElement.stemStructure === 'strangler_root_cage' ||
    baseElement.stemStructure === 'spiral_volute_vine' ||
    baseElement.canopyElement === 'lacy_veil_spiked_mushroom' ||
    baseElement.canopyElement === 'carnivorous_nepenthes_pitchers' ||
    /llor[oó]n|weeping|wisteria|glicinia|banyan|ficus|ra[ií]ces a[eé]reas|aerial root|zarcill|tendril|musgo espa[nñ]ol|spanish moss|velo|encaje|jarra|pitcher/.test(
      nameAndNotes
    );

  const sanitizedBaseElement: CustomBotanicalElement =
    !allowsHangingFilaments &&
    baseElement.hangingElement &&
    baseElement.hangingElement !== 'none'
      ? {
          ...baseElement,
          hangingElement: 'none',
          filamentCount: 0,
        }
      : baseElement;

  // HYBRID MODE: Let the VLM control real botanical anatomy (branches, needles, petals, spines, caps)
  // while injecting photoSculptData as a 3D bounding envelope + 32×32 real pixel color map!
  // Only fall back to pure 'photo_sculpted_reconstruction' if the VLM returned a generic placeholder.
  const isGenericFallbackCanopy =
    !sanitizedBaseElement.canopyElement ||
    sanitizedBaseElement.canopyElement === 'photo_sculpted_reconstruction' ||
    sanitizedBaseElement.canopyElement === 'custom_leaf_lamina' ||
    sanitizedBaseElement.canopyElement === 'custom_flower_corolla';

  const useDirectPhotoMesh =
    reconstructFromPhoto &&
    isGenericFallbackCanopy &&
    activeKingdom === 'flower' &&
    !hasValidAiParts &&
    !isFromUniversalRouter &&
    !isLocalFallbackResult;
  const sliceCountLabel = prepared.photoSculptData.slices.length;
  const colorGridLabel = `${prepared.photoSculptData.colorGridW}×${prepared.photoSculptData.colorGridH}`;

  const createdElement: CustomBotanicalElement = reconstructFromPhoto
    ? {
        ...sanitizedBaseElement,
        canopyElement: useDirectPhotoMesh
          ? 'photo_sculpted_reconstruction'
          : sanitizedBaseElement.canopyElement,
        lobeCount: sanitizedBaseElement.lobeCount || prepared.photoSculptData.lobeCount,
        petalOpenness: sanitizedBaseElement.petalOpenness ?? 0.68,
        photoSculptData: {
          ...prepared.photoSculptData,
          photoEnvelopeStrength: 0.78,
        },
        trunkCurvePoints: prepared.photoSculptData.trunkCurvePoints,
        trunkLeanAngle: prepared.photoSculptData.trunkLeanAngle,
        aiNewPartsReport: useDirectPhotoMesh
          ? `Reconstrucción 3D multi-intervalo desde la foto (Flood-Fill HD + ${sliceCountLabel} cortes + ${prepared.photoSculptData.maxBranchColumns ?? 1} columnas + mapa de color ${colorGridLabel}). ${sanitizedBaseElement.aiNewPartsReport || ''}`.trim()
          : `Modo Híbrido IA + Foto: esqueleto "${sanitizedBaseElement.stemStructure}" + copa "${sanitizedBaseElement.canopyElement}" moldeados por la envolvente 3D (${sliceCountLabel} cortes, ${prepared.photoSculptData.maxBranchColumns ?? 1} columnas) y color real ${colorGridLabel} en follaje. ${sanitizedBaseElement.aiNewPartsReport || ''}`.trim(),
      }
    : sanitizedBaseElement;

  const bgPreset =
    BACKGROUND_PRESETS.find((b) => b.id === res.recommendedBg) || BACKGROUND_PRESETS[0];

  const isMossResult =
    createdElement.canopyElement === 'moss_velvet_mantle' ||
    createdElement.stemStructure === 'serpentine_mossy_deadwood';

  // Preserve true dark/rich trunk color extracted from the clean Flood-Fill foreground (e.g., #262625 black ebony)
  const hexLum = (hex?: string): number => {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return 0.5;
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    return r * 0.299 + g * 0.587 + b * 0.114;
  };
  const photoTrunkHex = prepared.visionFeatures.colorTrunk;
  const resolvedTrunkHex =
    reconstructFromPhoto &&
    photoTrunkHex &&
    hexLum(photoTrunkHex) < 0.28 &&
    hexLum(aiParams.colorTrunk) > hexLum(photoTrunkHex) + 0.12
      ? photoTrunkHex
      : aiParams.colorTrunk || photoTrunkHex || DEFAULT_TREE_PARAMS.colorTrunk;

  // Avoid pastel wash-out from generic gradient shaders (like tri_tone_xenogradient) when projecting real 32x32 photo colors
  const washedOutInHybrid =
    reconstructFromPhoto &&
    !aiParams.multiColorEnabled &&
    (aiParams.tonalMode === 'tri_tone_xenogradient' || aiParams.tonalMode === 'translucent_jelly');

  const notesLow = (userNotes || '').toLowerCase();
  const noteWantsMulti = /multicolor|varios colores|distintos colores|arco[ií]ris/.test(notesLow);
  const noteWantsTranslucent = /transl[uú]cid|cristal|vidrio|gelatin|transparente/.test(notesLow);
  const multiPaletteFinal =
    aiParams.multiColorPalette && aiParams.multiColorPalette.length >= 2
      ? aiParams.multiColorPalette
      : prepared.visionFeatures.extractedMultiPalette;
  const multiEnabledFinal =
    Boolean(aiParams.multiColorEnabled) ||
    noteWantsMulti ||
    (Boolean(prepared.visionFeatures.isMultiColorSpecimen) &&
      (createdElement.stemStructure === 'multi_stalk_umbel_colony' ||
        createdElement.canopyElement === 'custom_fungi_cap'));
  const translucencyFinal =
    aiParams.translucency !== undefined
      ? aiParams.translucency
      : noteWantsTranslucent
      ? 0.76
      : 0;

  const shouldHaveWoodyRoots =
    activeKingdom === 'tree_bonsai' ||
    createdElement.stemStructure === 'caudex_rosette_branch_tree' ||
    createdElement.stemStructure === 'baobab_pachycaul_bottle' ||
    createdElement.stemStructure === 'strangler_root_cage' ||
    createdElement.stemStructure === 'mangrove_stilt_arch';

  // Build the Spatial Plant Blueprint (skeletal curves + foliage nodes)
  const spatialBlueprint: SpatialPlantBlueprint =
    Array.isArray(res.branches) && res.branches.length > 0
      ? {
          identifiedName: res.identifiedName,
          scientificName: res.scientificName,
          reasoningSummary: res.reasoningSummary,
          branches: res.branches,
          foliageNodes: res.foliageNodes,
          leafShape: res.leafShape,
          flowerType: res.flowerType,
          colorTrunk: resolvedTrunkHex,
          colorLeafMain: aiParams.colorLeafMain || prepared.visionFeatures.colorLeafMain,
          colorLeafTip: aiParams.colorLeafTip || prepared.visionFeatures.colorLeafTip,
          colorFlower: aiParams.colorFlower || prepared.visionFeatures.colorFlower,
          colorAccent: aiParams.colorAccent || prepared.visionFeatures.colorAccent,
          barkType: aiParams.barkType,
          tonalMode: aiParams.tonalMode,
        }
      : extractSpatialBlueprintFromPhotoSculpt(prepared);

  const sculptConfig = convertSpatialBlueprintToSculptConfig(spatialBlueprint, {
    height: aiParams.height || prepared.photoSculptData.aspectRatio * 3.5,
    radius: aiParams.radius || 0.32,
    colorTrunk: resolvedTrunkHex,
    colorLeafMain: aiParams.colorLeafMain || prepared.visionFeatures.colorLeafMain,
    colorLeafTip: aiParams.colorLeafTip || prepared.visionFeatures.colorLeafTip,
    colorFlower: aiParams.colorFlower || prepared.visionFeatures.colorFlower,
    colorAccent: aiParams.colorAccent || prepared.visionFeatures.colorAccent,
    barkType: isMossResult ? 'mossy_deadwood' : aiParams.barkType,
    tonalMode: aiParams.tonalMode,
    leafScale: aiParams.leafScale || 1.0,
    gnarl: aiParams.gnarl ?? 0.35,
  });

  const isDirectWoodySculpt =
    activeKingdom === 'tree_bonsai' &&
    reconstructFromPhoto &&
    Boolean(
      aiParams.engine === 'custom_sculpt' ||
      (Array.isArray(res.branches) && res.branches.length > 0)
    );

  const resolvedEngine: GrowthEngine = isDirectWoodySculpt ? 'custom_sculpt' : 'composed_custom';

  const mergedParams: TreeParams = {
    ...DEFAULT_TREE_PARAMS,
    ...aiParams,
    customLeaf: null,
    showRoots: shouldHaveWoodyRoots,
    colorTrunk: resolvedTrunkHex,
    engine: resolvedEngine,
    sculptTree: sculptConfig,
    foliageType: aiParams.foliageType || 'ai_custom_element',
    tonalMode:
      useDirectPhotoMesh || washedOutInHybrid
        ? 'natural_botanical'
        : noteWantsTranslucent && aiParams.tonalMode === 'natural_botanical'
        ? 'translucent_crystal_glass'
        : aiParams.tonalMode || DEFAULT_TREE_PARAMS.tonalMode,
    multiColorEnabled: multiEnabledFinal,
    multiColorPalette:
      multiPaletteFinal && multiPaletteFinal.length >= 2
        ? multiPaletteFinal
        : DEFAULT_TREE_PARAMS.multiColorPalette,
    multiColorVariation: aiParams.multiColorVariation ?? 0.35,
    translucency: translucencyFinal,
    barkType: isMossResult ? 'mossy_deadwood' : aiParams.barkType || DEFAULT_TREE_PARAMS.barkType,
    radius:
      activeKingdom === 'flower'
        ? Number((aiParams.radius || 0.055).toFixed(3))
        : createdElement.canopyElement === 'crater_tentacle_anemone'
        ? Math.max(0.18, Math.min(0.32, Number(aiParams.radius || 0.24)))
        : aiParams.radius || DEFAULT_TREE_PARAMS.radius,
    height: reconstructFromPhoto
      ? Number(
          Math.max(
            activeKingdom === 'flower'
              ? 0.75
              : createdElement.canopyElement === 'crater_tentacle_anemone'
              ? 1.5
              : 2.6,
            Math.min(
              activeKingdom === 'flower'
                ? 1.6
                : createdElement.canopyElement === 'crater_tentacle_anemone'
                ? 2.8
                : 6.4,
              aiParams.height
                ? aiParams.height * 0.55 + prepared.photoSculptData.aspectRatio * (activeKingdom === 'flower' ? 1.15 : createdElement.canopyElement === 'crater_tentacle_anemone' ? 1.85 : 3.5) * 0.45
                : prepared.photoSculptData.aspectRatio * (activeKingdom === 'flower' ? 1.15 : createdElement.canopyElement === 'crater_tentacle_anemone' ? 1.85 : 3.5)
            )
          ).toFixed(1)
        )
      : aiParams.height || (activeKingdom === 'flower' ? 1.15 : DEFAULT_TREE_PARAMS.height),
    presetId: customPresetId,
    seed: Math.floor(1000 + Math.random() * 9000),
    representationStyle: 'botanical_leaves',
    customElement: createdElement,
  };

  const createdPreset: SpeciesPreset = {
    id: customPresetId,
    name: `${res.identifiedName} (IA)`,
    scientificName: res.scientificName || 'Botanica composita sp.',
    category: 'Creadas por IA & Combinación de Elementos',
    description:
      res.reasoningSummary ||
      'Especie diseñada por IA a partir de imagen mediante combinación de elementos 3D.',
    params: { ...mergedParams },
  };

  saveCustomElementToApp(createdElement);
  saveCustomSpeciesToApp(createdPreset);

  // Inspect every slot (canopy, stem, surface, hanging, tip, basal) against the Unified Parts Library
  // and automatically register any newly generated part that does not already exist!
  const partLibraryReport = registerAiNovelPartsIfNew(
    createdElement,
    mergedParams,
    res.identifiedName || createdElement.name || 'Espécimen IA'
  );

  return {
    identifiedName: res.identifiedName || 'Espécimen Botánico IA',
    scientificName: res.scientificName || 'Botanica composita sp.',
    reasoningSummary: res.reasoningSummary || '',
    recommendedBase: res.recommendedBase || kMeta.defaultBase || 'auto',
    recommendedBgId: bgPreset.id,
    backgroundHex: bgPreset.bg,
    groundHex: bgPreset.ground,
    params: mergedParams,
    createdElement,
    createdPreset,
    providerUsed: payload.providerUsed || AI_PROVIDER_META[aiConfig.provider].shortLabel,
    detectedKingdom: activeKingdom,
    detectedSubfamily: resolvedSubfamily,
    partLibraryReport,
  };
}
