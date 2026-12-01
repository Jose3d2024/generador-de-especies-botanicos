import {
  PhotoSculptBlueprint,
} from '../../types/botany';

import {
  ImageVisionFeatures,
} from './aiTypes';

import {
  BOTANICAL_KINGDOM_CATALOG,
  BotanicalKingdomId,
} from './kingdomCatalog';

/**
 * STAGE 1 AUTOMATIC CLASSIFIER:
 * Examines the 1024px Flood-Fill silhouette, 32 multi-interval slices, trunk/crown transition,
 * spikiness, island topology, and 5-color foreground palette (plus optional user notes)
 * to FIRST determine if the image is a Flower, Succulent/Cactus, Tree/Bonsai, Herb/Fern,
 * Fungus/Mushroom, Coral/Marine, Carnivorous Trap, or Alien/Crystal.
 */
export function detectBotanicalKingdomFromPhoto(
  vf: ImageVisionFeatures,
  bp: PhotoSculptBlueprint,
  userNotes = ''
): {
  kingdom: BotanicalKingdomId;
  subfamily: string;
  confidencePct: number;
  reason: string;
} {
  const notes = (userNotes || '').toLowerCase();

  // 1. Check explicit tags [reino:...] and [subfamilia:...] or legacy [familia:...]
  const kingdomTagMatch = notes.match(/\[reino:\s*([a-z0-9_]+)\]/i);
  const subTagMatch = notes.match(/\[subfamilia:\s*([a-z0-9_]+)\]/i);
  if (kingdomTagMatch && BOTANICAL_KINGDOM_CATALOG[kingdomTagMatch[1] as BotanicalKingdomId]) {
    const kId = kingdomTagMatch[1] as BotanicalKingdomId;
    const kMeta = BOTANICAL_KINGDOM_CATALOG[kId];
    const subId =
      subTagMatch && kMeta.subfamilies.some((s) => s.id === subTagMatch[1])
        ? subTagMatch[1]
        : 'auto';
    return {
      kingdom: kId,
      subfamily: subId,
      confidencePct: 100,
      reason: `Categoría seleccionada: ${kMeta.icon} ${kMeta.label}`,
    };
  }

  // Keyword detection from free-text notes
  if (/coral|an[eé]mona|arrecife|esponja marina|gorgonia|acropora|alga|kelp/.test(notes)) {
    const sub = /an[eé]mona|tent[aá]cul/.test(notes)
      ? 'sea_anemone_tentacles'
      : /tubo|sif[oó]n|esponja/.test(notes)
      ? 'tubular_siphon_coral'
      : 'branching_coral_fingers';
    return {
      kingdom: 'coral_marine',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Coral / Flora Marina por descripción.',
    };
  }
  if (/venus|atrapamoscas|carn[ií]vor|nepenthes|sarracenia|drosera|fauces/.test(notes)) {
    const sub = /nepenthes|jarra|sarracenia/.test(notes)
      ? 'nepenthes_pitchers'
      : /drosera|roc[ií]o/.test(notes)
      ? 'sundew_tentacles'
      : 'venus_jaw_trap';
    return {
      kingdom: 'carnivorous_trap',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Planta Carnívora / Trampa.',
    };
  }
  if (/seta|hongo|micelio|amanita|micena|espora|velo|pagoda|boletus/.test(notes)) {
    const sub = /velo|encaje|phallus/.test(notes)
      ? 'lacy_veil_mushroom'
      : /pagoda|pisos/.test(notes)
      ? 'tiered_pagoda_mushroom'
      : /colonia|racimo|micena/.test(notes)
      ? 'mycena_cluster_colony'
      : 'classic_gilled_cap';
    return {
      kingdom: 'fungus_mushroom',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Hongo / Seta.',
    };
  }
  if (/cristal|geoda|cuarzo|xeno|alien|plasma|voronoi/.test(notes)) {
    const sub = /plasma|orbe/.test(notes)
      ? 'biolum_plasma_globes'
      : /voronoi|vaina/.test(notes)
      ? 'voronoi_ova_pods'
      : 'crystal_prism_geode';
    return {
      kingdom: 'alien_crystal_xeno',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Cristal / Xenobotánica.',
    };
  }
  if (/suculenta|caudex|echeveria|graptopetalum|cactus|agave|aloe|d[aá]lmata|cuernos/.test(notes)) {
    const sub = /caudex|lavanda|[aá]rbol suculento/.test(notes)
      ? 'caudex_rosette_tree'
      : /cuerno|agave|aloe/.test(notes)
      ? 'horned_agave_aloe'
      : /columnar|card[oó]n|saguaro/.test(notes)
      ? 'columnar_cactus'
      : /globular|equinocactus/.test(notes)
      ? 'globular_dragon_orb'
      : 'fleshy_rosette';
    return {
      kingdom: 'succulent_cactus',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Suculenta / Caudex / Cactus.',
    };
  }
  if (/calamites|asterophyllites|equiseto|prototaxites|cooksonia|rhynia|alethopteris|dicroidium/.test(notes)) {
    const sub = /calamites|asterophyllites|equiseto/.test(notes)
      ? 'prehistoric_calamites_equisetum'
      : /prototaxites|cooksonia|rhynia/.test(notes)
      ? 'prehistoric_pioneer_monolith'
      : 'fern_palm_fronds';
    return {
      kingdom: 'herb_fern_plant',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Flora Prehistórica (Paleozoico/Triásico).',
    };
  }
  if (/lepidodendron|sigillaria|stigmaria|williamsonia|cycadeoidea|cordaites|glossopteris|bjuvia|tempskya|prehist/.test(notes)) {
    const sub = /lepidodendron|sigillaria|stigmaria/.test(notes)
      ? 'prehistoric_lepidodendron'
      : 'prehistoric_cycad_bennett';
    return {
      kingdom: 'tree_bonsai',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Árbol / Licópodo o Cícada Prehistórica.',
    };
  }
  if (/bons[aá]i|[aá]rbol|pino|enebro|arce|sauce|glicinia|wisteria|[eé]bano|baobab|drago/.test(notes)) {
    const sub = /glicinia|wisteria/.test(notes)
      ? 'weeping_wisteria_tree'
      : /sauce|llor[oó]n/.test(notes)
      ? 'weeping_willow_tree'
      : /pino|enebro|con[ií]fera/.test(notes)
      ? 'conifer_pine_bonsai'
      : /arce|palmatum/.test(notes)
      ? 'palmate_maple_tree'
      : /baobab|drago/.test(notes)
      ? 'baobab_drago_tree'
      : 'cloud_bonsai';
    return {
      kingdom: 'tree_bonsai',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Árbol / Bonsái Leñoso.',
    };
  }
  if (/caladium|monstera|helecho|palmera|c[ií]cada|bamb[uú]|musgo/.test(notes)) {
    const sub = /caladium|acorazonad/.test(notes)
      ? 'caladium_heart_leaves'
      : /monstera|fenestrad/.test(notes)
      ? 'monstera_fenestrated'
      : /bamb[uú]|ca[nñ]a/.test(notes)
      ? 'bamboo_segmented'
      : /musgo|bri[oó]fit/.test(notes)
      ? 'moss_deadwood'
      : 'fern_palm_fronds';
    return {
      kingdom: 'herb_fern_plant',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Planta Foliar / Helecho.',
    };
  }
  if (/heliconia|platanillo|ave del para[ií]so|strelitzia|p[eé]ndula|flor.*loto|loto|magnolia|pasiflora|orqu[ií]dea|umbela|burbuja|allium|kniphofia|antorcha|espiga|protea|camp[aá]nula|flor/.test(notes)) {
    const sub = /heliconia|platanillo|ave del para[ií]so|strelitzia|p[eé]ndula/.test(notes)
      ? 'heliconia_candelabra'
      : /kniphofia|antorcha|espiga/.test(notes)
      ? 'conical_spike'
      : /protea/.test(notes)
      ? 'protea_crown'
      : /orqu[ií]dea|labelo/.test(notes)
      ? 'orchid_zygomorphic'
      : /umbela|burbuja|allium|diente de le/.test(notes)
      ? 'spherical_umbel'
      : /camp[aá]nula|colgante/.test(notes)
      ? 'hanging_bell_raceme'
      : 'solitary_corolla';
    return {
      kingdom: 'flower',
      subfamily: sub,
      confidencePct: 98,
      reason: 'Detectado como Flor / Inflorescencia.',
    };
  }

  // 2. Pure Computer-Vision 1024px Flood-Fill + 32-Slice Hierarchical Classification
  const hexToRgb = (h: string) => {
    const clean = (h || '#22c55e').replace('#', '');
    return {
      r: parseInt(clean.slice(0, 2), 16) || 0,
      g: parseInt(clean.slice(2, 4), 16) || 0,
      b: parseInt(clean.slice(4, 6), 16) || 0,
    };
  };
  const cTrunkRgb = hexToRgb(vf.colorTrunk);
  const cMainRgb = hexToRgb(vf.colorLeafMain);
  const cTipRgb = hexToRgb(vf.colorLeafTip);
  const trunkLum = (cTrunkRgb.r * 0.299 + cTrunkRgb.g * 0.587 + cTrunkRgb.b * 0.114) / 255;
  const maxTrunkC = Math.max(cTrunkRgb.r, cTrunkRgb.g, cTrunkRgb.b);
  const minTrunkC = Math.min(cTrunkRgb.r, cTrunkRgb.g, cTrunkRgb.b);
  const trunkSat = maxTrunkC > 0 ? (maxTrunkC - minTrunkC) / maxTrunkC : 0;
  const isGreenTrunk = cTrunkRgb.g > cTrunkRgb.r + 14 && cTrunkRgb.g > cTrunkRgb.b + 10;
  const isWoodyTrunk = !vf.hasGreenBasalStem && !isGreenTrunk && trunkSat < 0.44 && trunkLum < 0.56;
  const isDarkEbonyTrunk = isWoodyTrunk && trunkLum < 0.27;
  const hasTrueWoodyTreeSilhouette =
    isWoodyTrunk &&
    (bp.stemTopFrac ?? 0.28) >= 0.22 &&
    vf.lowerWidthRatio <= 0.28 &&
    vf.upperWidthRatio >= 0.48;

  const isPinkOrVioletCanopy =
    (cMainRgb.r > cMainRgb.g + 18 && cMainRgb.b >= cMainRgb.g - 10) ||
    (cTipRgb.r > cTipRgb.g + 22 && cTipRgb.b >= cTipRgb.g - 10) ||
    vf.dominantHueCategory === 'violet';
  const hasLavenderCoolPetals =
    cTipRgb.b >= cTipRgb.g - 4 &&
    cMainRgb.b >= cMainRgb.g - 6 &&
    cMainRgb.r <= cMainRgb.b + 28 &&
    vf.dominantHueCategory !== 'green';

  // 0. Priority: Woody / Mossy Multi-Branch Tree (including flowering Jacaranda/Wisteria/Sakura) BEFORE flower/orchid/fungi
  const isSingleCenteredStalk =
    (bp.maxBranchColumns ?? 1) <= 1 &&
    !bp.hasMultiBranchGaps &&
    (bp.stemTopFrac ?? 0.28) >= 0.24 &&
    vf.lowerWidthRatio < 0.42;
  const looksLikeTranslucentFungiColony =
    (vf.translucencyScore ?? 0) >= 0.48 &&
    vf.edgeSpikiness < 0.26 &&
    vf.lowerWidthRatio <= 0.38 &&
    !vf.hasGreenBasalStem &&
    vf.upperCapIslands >= 2.1;
  // Detectar si el "azul" de la foto es en realidad cielo diurno (luminoso + fondo claro)
  const tipRgb = hexToRgb(vf.colorLeafTip);
  const accentRgb = hexToRgb(vf.colorAccent);
  const hasDaylightSky =
    !vf.isDarkSceneBg &&
    ((tipRgb.b > tipRgb.r + 20 && tipRgb.b > 170) ||
      (accentRgb.b > accentRgb.r + 20 && accentRgb.b > 170));

  // 0A. Solo tratar como cristal/seta translúcida si NO es una foto de exterior con cielo diurno
  const isTranslucentOrXeno =
    !hasDaylightSky &&
    vf.isDarkSceneBg &&
    ((vf.translucencyScore ?? 0) >= 0.48 || (vf.iridescentScore ?? 0) >= 0.58);

  if (isTranslucentOrXeno && !isWoodyTrunk) {
    const isFungi = vf.topDensityRatio >= 0.46 && vf.lowerWidthRatio <= 0.48 && !vf.hasGreenBasalStem;
    return {
      kingdom: isFungi ? 'fungus_mushroom' : 'alien_crystal_xeno',
      subfamily: isFungi ? 'mycena_cluster_colony' : 'crystal_prism_geode',
      confidencePct: 89,
      reason: isFungi
        ? 'Espécimen translúcido con sombrero superior (seta/hongo).'
        : 'Espécimen translúcido o iridiscente (cristal/flora exótica).',
    };
  }

  // 0B. Árbol/Bonsái multi-rama: EXIGE tronco leñoso real y base más estrecha que el ancho total
  const isWoodyMultiBranchTreePriority =
    !looksLikeTranslucentFungiColony &&
    !isTranslucentOrXeno &&
    isWoodyTrunk &&
    !vf.hasGreenBasalStem &&
    (bp.maxBranchColumns ?? 1) >= 2 &&
    bp.hasMultiBranchGaps &&
    vf.lowerWidthRatio <= 0.45;

  if (isWoodyMultiBranchTreePriority) {
    // 1. Baobab / Tronco botella vertical liso
    if (bp.aspectRatio >= 1.5 && vf.edgeSpikiness <= 0.12 && !isDarkEbonyTrunk) {
      return {
        kingdom: 'tree_bonsai',
        subfamily: 'baobab_drago_tree',
        confidencePct: 92,
        reason: 'Tronco botella paquicaule vertical con copa superior (Baobab / Adenium).',
      };
    }

    // 2. Bonsái de tronco oscuro (ébano)
    if (isDarkEbonyTrunk && !isPinkOrVioletCanopy && vf.dominantHueCategory !== 'violet') {
      const isAutumnMaple =
        vf.dominantHueCategory === 'crimson' ||
        (vf.dominantHueCategory === 'golden' && vf.edgeSpikiness >= 0.25);
      return {
        kingdom: 'tree_bonsai',
        subfamily: isAutumnMaple ? 'palmate_maple_tree' : 'cloud_bonsai',
        confidencePct: 94,
        reason: isAutumnMaple
          ? 'Bonsái leñoso de tronco oscuro con follaje otoñal/carmesí.'
          : 'Bonsái escultural de tronco oscuro acanalado con nubes de follaje.',
      };
    }

    // 3. Árbol en floración (violeta/rosa) vs árbol simpodial
    const hasFloweringCanopy =
      vf.dominantHueCategory === 'violet' || isPinkOrVioletCanopy;

    return {
      kingdom: 'tree_bonsai',
      subfamily: hasFloweringCanopy ? 'flowering_canopy_tree' : 'cloud_bonsai',
      confidencePct: 92,
      reason: hasFloweringCanopy
        ? 'Árbol leñoso multi-rama en floración (copa floral sobre tronco maderable).'
        : 'Árbol o bonsái leñoso multi-rama con copa frondosa.',
    };
  }

  // 1. Fungi / Mushroom colonies & caps (evaluated BEFORE trees so smooth/multi-color clusters aren't hijacked by bonsai)
  if (
    !hasDaylightSky &&
    !vf.hasGreenBasalStem &&
    vf.edgeSpikiness < 0.35 &&
    vf.dominantHueCategory !== 'green' &&
    (vf.detectedArchetype === 'fungi_umbel_colony' ||
      (vf.isMultiColorSpecimen &&
        (vf.isDarkSceneBg || vf.upperCapIslands >= 1.8 || (bp.maxBranchColumns ?? 1) >= 2)) ||
      (vf.isDarkSceneBg &&
        (vf.upperCapIslands >= 2.1 ||
          ((bp.maxBranchColumns ?? 1) >= 3 &&
            (bp.stemTopFrac ?? 0.28) >= 0.22 &&
            vf.lowerWidthRatio <= 0.36))) ||
      ((vf.translucencyScore ?? 0) >= 0.42 && (bp.stemTopFrac ?? 0.28) >= 0.16))
  ) {
    const isMultiMycena =
      (bp.maxBranchColumns ?? 1) >= 2 || vf.upperCapIslands >= 2.0 || vf.isMultiColorSpecimen;
    return {
      kingdom: 'fungus_mushroom',
      subfamily: isMultiMycena ? 'mycena_cluster_colony' : 'classic_gilled_cap',
      confidencePct: 92,
      reason: isMultiMycena
        ? 'Colonia de setas / hongos multicolores o translúcidos sobre múltiples estípites.'
        : 'Estípite basal con sombrero superior acampanado característico de Hongo / Seta.',
    };
  }

  // 2. Mossy deadwood trunk
  if (vf.detectedArchetype === 'mossy_deadwood_trunk') {
    return {
      kingdom: 'herb_fern_plant',
      subfamily: 'moss_deadwood',
      confidencePct: 90,
      reason: 'Tronco serpentino con cobertura briófita verde de musgo.',
    };
  }

  // 3. Spherical umbel / dandelion / allium bubble flower (no activar por falso iridescentScore en cielo diurno)
  if (vf.detectedArchetype === 'umbel_bubble_flower' || (!hasDaylightSky && vf.iridescentScore >= 0.48)) {
    return {
      kingdom: 'flower',
      subfamily: 'spherical_umbel',
      confidencePct: 92,
      reason: 'Tallo esbelto coronado por una inflorescencia esférica radial (umbela).',
    };
  }

  // 4. Coral / Marine branching or reef structures
  if (
    vf.dominantHueCategory === 'cyan' &&
    !vf.hasGreenBasalStem &&
    vf.edgeSpikiness >= 0.32 &&
    !isDarkEbonyTrunk
  ) {
    return {
      kingdom: 'coral_marine',
      subfamily: 'branching_coral_fingers',
      confidencePct: 88,
      reason: 'Bifurcación múltiple en abanico con cromatismo marino cian/arrecife.',
    };
  }

  // 5A. Roseta suculenta basal ancha con escapo floral alto (ej. Agave americana / Aloe en floración)
  if (
    !isDarkEbonyTrunk &&
    !hasTrueWoodyTreeSilhouette &&
    vf.dominantHueCategory !== 'crimson' &&
    (bp.stemTopFrac ?? 0.28) <= 0.28 &&
    vf.lowerWidthRatio >= 0.34 &&
    vf.upperWidthRatio <= Math.max(0.62, vf.lowerWidthRatio * 0.92) &&
    (vf.detectedArchetype === 'spiny_claw_rosette' ||
      vf.edgeSpikiness >= 0.20 ||
      (hasDaylightSky && vf.dominantHueCategory === 'golden' && vf.upperCapIslands >= 3.0)) &&
    (vf.dominantHueCategory === 'green' ||
      vf.dominantHueCategory === 'golden' ||
      vf.warmOrangeRatio >= 0.1 ||
      hasDaylightSky)
  ) {
    return {
      kingdom: 'succulent_cactus',
      subfamily: 'horned_agave_aloe',
      confidencePct: 91,
      reason: 'Roseta basal ancha de pencas radiales con escapo floral elevado (Agave / Aloe en floración).',
    };
  }

  // 5. Compact low-stem rosette / succulent / protea / leafy clump
  if (bp.aspectRatio <= 1.24 && (bp.stemTopFrac ?? 0.28) <= 0.24 && !hasTrueWoodyTreeSilhouette) {
    if (
      vf.dominantHueCategory === 'green' &&
      (vf.warmOrangeRatio >= 0.12 || cMainRgb.r > 95) &&
      vf.edgeSpikiness < 0.38
    ) {
      return {
        kingdom: 'herb_fern_plant',
        subfamily: 'caladium_heart_leaves',
        confidencePct: 88,
        reason: 'Mata foliar compacta de hojas anchas acorazonadas con nervaduras.',
      };
    }

    if (vf.detectedArchetype === 'spiny_claw_rosette') {
      return {
        kingdom: 'succulent_cactus',
        subfamily: 'horned_agave_aloe',
        confidencePct: 91,
        reason: 'Roseta suculenta de pencas cónicas puntiagudas dispuestas en espiral.',
      };
    }

    if (
      vf.dominantHueCategory === 'green' &&
      !isPinkOrVioletCanopy &&
      (vf.edgeSpikiness >= 0.34 || ((bp.maxBranchColumns ?? 1) >= 2 && bp.hasMultiBranchGaps))
    ) {
      return {
        kingdom: 'herb_fern_plant',
        subfamily: vf.edgeSpikiness >= 0.34 ? 'fern_palm_fronds' : 'caladium_heart_leaves',
        confidencePct: 90,
        reason: 'Mata foliar o helecho verde compacto con frondas / hojas desplegadas.',
      };
    }

    if (isPinkOrVioletCanopy && vf.capSpotVariance >= 0.24) {
      return {
        kingdom: 'succulent_cactus',
        subfamily: 'fleshy_rosette',
        confidencePct: 91,
        reason: 'Roseta suculenta compacta de hojas carnosas moteadas.',
      };
    }

    if (isPinkOrVioletCanopy && vf.edgeSpikiness >= 0.36) {
      return {
        kingdom: 'flower',
        subfamily: 'protea_crown',
        confidencePct: 89,
        reason: 'Corona floral radial de brácteas puntiagudas tipo Protea.',
      };
    }

    return {
      kingdom: 'succulent_cactus',
      subfamily: 'fleshy_rosette',
      confidencePct: 87,
      reason: 'Roseta compacta sin tronco alto compatible con Suculenta / Echeveria.',
    };
  }

  // 6. Tall spike, tropical flowers, and green-stemmed colorful blossoms
  if (
    bp.aspectRatio >= 1.45 &&
    (vf.warmOrangeRatio >= 0.18 || vf.dominantHueCategory === 'golden' || vf.dominantHueCategory === 'crimson') &&
    vf.upperWidthRatio <= 0.46
  ) {
    return {
      kingdom: 'flower',
      subfamily: 'conical_spike',
      confidencePct: 90,
      reason: 'Inflorescencia vertical esbelta en espiga cónica cálida.',
    };
  }

  if (
    (vf.dominantHueCategory === 'crimson' || vf.dominantHueCategory === 'golden') &&
    bp.aspectRatio >= 1.15 &&
    !hasTrueWoodyTreeSilhouette &&
    (vf.topDensityRatio <= 0.54 ||
      (vf.edgeSpikiness >= 0.26 && vf.upperWidthRatio <= 0.62 && vf.lowerWidthRatio >= 0.24))
  ) {
    return {
      kingdom: 'flower',
      subfamily: 'heliconia_candelabra',
      confidencePct: 91,
      reason: 'Inflorescencia tropical péndula en zigzag de brácteas cálidas (Heliconia).',
    };
  }

  if (
    vf.hasGreenBasalStem &&
    (vf.dominantHueCategory === 'crimson' ||
      vf.dominantHueCategory === 'violet' ||
      vf.dominantHueCategory === 'golden' ||
      isPinkOrVioletCanopy)
  ) {
    const sub =
      vf.capSpotVariance >= 0.25
        ? 'orchid_zygomorphic'
        : vf.edgeSpikiness >= 0.36
        ? 'protea_crown'
        : 'solitary_corolla';
    return {
      kingdom: 'flower',
      subfamily: sub,
      confidencePct: 91,
      reason: 'Tallo verde basal coronado por flor o brácteas de color vivo.',
    };
  }

  // 7. Genuine Woody Trees & Bonsai (only with woody trunk + elevated crown silhouette)
  const hasWoodyMultiBranchTree =
    vf.detectedArchetype === 'gnarled_bonsai_cloud' ||
    vf.detectedArchetype === 'weeping_tree' ||
    (hasTrueWoodyTreeSilhouette && (bp.maxBranchColumns ?? 1) >= 2 && bp.hasMultiBranchGaps);

  if (hasWoodyMultiBranchTree) {
    const isWeepingPinkWisteria =
      isPinkOrVioletCanopy &&
      !isDarkEbonyTrunk &&
      (bp.stemTopFrac ?? 0.28) >= 0.20 &&
      vf.upperWidthRatio >= 0.55;

    const isSucculentCaudex =
      !isWeepingPinkWisteria &&
      !isDarkEbonyTrunk &&
      hasLavenderCoolPetals &&
      (bp.stemTopFrac ?? 0.28) <= 0.24 &&
      vf.upperCapIslands >= 2.8 &&
      vf.warmOrangeRatio < 0.14;

    if (isSucculentCaudex) {
      return {
        kingdom: 'succulent_cactus',
        subfamily: 'caudex_rosette_tree',
        confidencePct: 93,
        reason: 'Tronco caudex grueso ramificado en brazos cortos con rosetas carnosas pastel/lavanda.',
      };
    }

    if (isWeepingPinkWisteria) {
      return {
        kingdom: 'tree_bonsai',
        subfamily: 'weeping_wisteria_tree',
        confidencePct: 92,
        reason: 'Tronco leñoso con copa ancha y racimos florales colgantes en cascada.',
      };
    }

    if (vf.dominantHueCategory === 'green' && vf.edgeSpikiness >= 0.34) {
      return {
        kingdom: 'tree_bonsai',
        subfamily: 'conifer_pine_bonsai',
        confidencePct: 94,
        reason: 'Estructura leñosa multi-rama con follaje verde acicular de pino/conífera.',
      };
    }

    if (
      (!isDarkEbonyTrunk && vf.warmOrangeRatio >= 0.22 && vf.edgeSpikiness >= 0.38) ||
      (vf.dominantHueCategory === 'crimson' && vf.edgeSpikiness >= 0.28)
    ) {
      return {
        kingdom: 'tree_bonsai',
        subfamily: 'palmate_maple_tree',
        confidencePct: 94,
        reason: 'Árbol/bonsái ramificado con follaje estrellado otoñal o carmesí (arce japonés).',
      };
    }

    if (
      vf.dominantHueCategory === 'green' &&
      !isDarkEbonyTrunk &&
      vf.trunkSCurve < 0.22
    ) {
      if (vf.edgeSpikiness >= 0.34) {
        return {
          kingdom: 'herb_fern_plant',
          subfamily: 'fern_palm_fronds',
          confidencePct: 89,
          reason: 'Frondas o ramas foliares arqueadas de clorofila dominante.',
        };
      }
      return {
        kingdom: 'tree_bonsai',
        subfamily: 'weeping_willow_tree',
        confidencePct: 90,
        reason: 'Tronco leñoso con ramas arqueadas y follaje verde en caída suave.',
      };
    }

    if (
      vf.dominantHueCategory === 'green' &&
      vf.edgeSpikiness < 0.34 &&
      (vf.lowerWidthRatio >= 0.36 || bp.aspectRatio <= 1.12)
    ) {
      return {
        kingdom: 'tree_bonsai',
        subfamily: 'weeping_willow_tree',
        confidencePct: 91,
        reason: 'Tronco leñoso con ramas arqueadas y follaje verde en caída suave.',
      };
    }

    if (isDarkEbonyTrunk || (vf.trunkSCurve >= 0.20 && vf.dominantHueCategory !== 'crimson')) {
      return {
        kingdom: 'tree_bonsai',
        subfamily: 'cloud_bonsai',
        confidencePct: 92,
        reason: 'Tronco leñoso oscuro o retorcido con ramas separadas y almohadillas tipo bonsái.',
      };
    }
  }

  // 8. Green herbaceous / fern / palm foliage plant
  if (vf.dominantHueCategory === 'green' && !isPinkOrVioletCanopy) {
    const sub =
      vf.edgeSpikiness >= 0.34
        ? 'fern_palm_fronds'
        : bp.aspectRatio >= 1.65
        ? 'bamboo_segmented'
        : 'caladium_heart_leaves';
    return {
      kingdom: 'herb_fern_plant',
      subfamily: sub,
      confidencePct: 88,
      reason: 'Planta herbácea / foliar de clorofila dominante.',
    };
  }

  // 9. Default non-green specimen: comprobar primero roseta exterior espinosa o cielo diurno dorado con múltiples islas
  if (
    hasDaylightSky &&
    !isPinkOrVioletCanopy &&
    ((vf.edgeSpikiness >= 0.22 && vf.lowerWidthRatio >= 0.32) ||
      (vf.dominantHueCategory === 'golden' &&
        vf.upperCapIslands >= 3.0 &&
        vf.lowerWidthRatio >= 0.5 &&
        bp.aspectRatio >= 1.15))
  ) {
    return {
      kingdom: 'succulent_cactus',
      subfamily: 'horned_agave_aloe',
      confidencePct: 87,
      reason: 'Roseta basal espinosa o escapo floral dorado en escena diurna exterior (Agave / Aloe).',
    };
  }

  return {
    kingdom: 'flower',
    subfamily:
      vf.capSpotVariance >= 0.26
        ? 'orchid_zygomorphic'
        : vf.edgeSpikiness >= 0.36
        ? 'protea_crown'
        : 'solitary_corolla',
    confidencePct: 86,
    reason: 'Tallo floral coronado por corola / pétalos diferenciados.',
  };
}
