import {
  CustomBotanicalElement,
} from '../../types/botany';

import {
  getUnifiedPartsLibrary,
} from '../partsLibrary';

import {
  PreparedPlantImage,
  SpeciesIdentificationPass,
} from './aiTypes';

import {
  BOTANICAL_KINGDOM_CATALOG,
  BotanicalKingdomId,
} from './kingdomCatalog';

import {
  AiProviderConfig,
  isVisionCapableModelName,
  loadAiProviderConfig,
} from './providerConfig';

export const TRUNK_SHAPE_LABELS: Record<SpeciesIdentificationPass['trunkShape'], string> = {
  bottle_swollen: 'Tronco Botella / Baobab',
  gnarled_curved: 'Tronco Retorcido en S / Bonsái',
  straight_tall: 'Tronco Alto / Simpodial',
  multi_stalk: 'Múltiples Tallos / Colonia',
  rosette_no_trunk: 'Roseta Basal (Sin Tronco)',
  vine_spiral: 'Liana / Espiral Trepadora',
  herbaceous_stalk: 'Tallo Herbáceo Esbelto',
};

export const CANOPY_TYPE_LABELS: Record<SpeciesIdentificationPass['canopyType'], string> = {
  blossom_pads: 'Copa Floral Densa',
  dense_leaves: 'Nubes / Copa Frondosa',
  needles: 'Acículas / Agujas Conífera',
  succulent_rosette: 'Roseta Suculenta / Espinas',
  mushroom_cap: 'Sombrero Fúngico / Setas',
  solitary_flower: 'Flor / Corola Esculpida',
  fronds: 'Frondas / Helecho / Palma',
  coral_fingers: 'Coral / Pólipos Marinos',
  unique_shape: 'Forma Única (Sintetizar Nueva Pieza)',
};

const VALID_TRUNK_SHAPES = new Set<SpeciesIdentificationPass['trunkShape']>([
  'bottle_swollen',
  'gnarled_curved',
  'straight_tall',
  'multi_stalk',
  'rosette_no_trunk',
  'vine_spiral',
  'herbaceous_stalk',
]);

const VALID_CANOPY_TYPES = new Set<SpeciesIdentificationPass['canopyType']>([
  'blossom_pads',
  'dense_leaves',
  'needles',
  'succulent_rosette',
  'mushroom_cap',
  'solitary_flower',
  'fronds',
  'coral_fingers',
  'unique_shape',
]);

export function shiftHexLightness(hex: string, deltaL: number): string {
  const clean = (hex || '#888888').replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round((parseInt(clean.slice(0, 2), 16) || 0) + deltaL * 255)));
  const g = Math.max(0, Math.min(255, Math.round((parseInt(clean.slice(2, 4), 16) || 0) + deltaL * 255)));
  const b = Math.max(0, Math.min(255, Math.round((parseInt(clean.slice(4, 6), 16) || 0) + deltaL * 255)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function mapIdentificationToModularBlueprint(idPass: SpeciesIdentificationPass): {
  subfamily: string;
  stemStructure: string;
  canopyElement: string;
  surfaceElement: string;
  hangingElement: string;
  foliageType: string;
  barkType: string;
  tonalMode: string;
  radius: number;
  branchSpread: number;
  leafScale: number;
  showRoots: boolean;
  colors: {
    colorTrunk: string;
    colorLeafMain: string;
    colorLeafTip: string;
    colorFlower: string;
    colorAccent: string;
  };
  matchedLibraryPartName?: string;
  matchedLibraryPartPatch?: Partial<CustomBotanicalElement>;
} {
  const stemMap: Record<SpeciesIdentificationPass['trunkShape'], string> = {
    bottle_swollen: 'baobab_pachycaul_bottle',
    gnarled_curved: 'ebony_fluted_bonsai_arch',
    straight_tall: 'sympodial_tree',
    multi_stalk: 'multi_stalk_umbel_colony',
    rosette_no_trunk: 'rosette_cluster',
    vine_spiral: 'spiral_volute_vine',
    herbaceous_stalk: 'herbaceous_curved_stalk',
  };

  const canopyMap: Record<SpeciesIdentificationPass['canopyType'], string> = {
    blossom_pads: 'cloud_bonsai_pads',
    dense_leaves: 'cloud_bonsai_pads',
    needles: 'conifer_needle_brushes',
    succulent_rosette: 'succulent_fleshy_rosettes',
    mushroom_cap: 'custom_fungi_cap',
    solitary_flower: 'lotus_magnolia_corolla_crown',
    fronds: 'pinnate_fern_palm_fronds',
    coral_fingers: 'coral_clavaria_fingers',
    unique_shape: 'procedural_lathe_head',
  };

  const isExplicitBonsai = /bons[aá]i|[eé]bano/i.test(idPass.speciesCommon || '');
  const idTextLower = `${idPass.speciesCommon || ''} ${idPass.scientificName || ''}`.toLowerCase();
  const isBloomingAgaveOrAloe =
    idPass.kingdom === 'succulent_cactus' &&
    (/agave|aloe|yucca|pita|maguey/.test(idTextLower) || (idPass.surfaceTraits || []).some((t) => /flower|espiga/i.test(t))) &&
    (idPass.trunkShape === 'herbaceous_stalk' || idPass.trunkShape === 'straight_tall');
  const isAnemoneCoral =
    idPass.kingdom === 'coral_marine' &&
    /an[eé]mona|tent[aá]culo|estrella|aseroe|actinia|medusa|p[oó]lipo/.test(idTextLower);
  const isSiphonCoral =
    idPass.kingdom === 'coral_marine' && /sif[oó]n|tubo|esponja|aplysina/.test(idTextLower);

  const stemStructure = idPass.isWeeping
    ? 'weeping_willow'
    : isBloomingAgaveOrAloe
    ? 'herbaceous_curved_stalk'
    : isAnemoneCoral
    ? 'scaled_armored_caudex'
    : idPass.kingdom === 'coral_marine' && idPass.trunkShape === 'herbaceous_stalk'
    ? 'segmented_siphon_tubes'
    : idPass.trunkShape === 'gnarled_curved' && !isExplicitBonsai
    ? 'sympodial_tree'
    : stemMap[idPass.trunkShape] || 'sympodial_tree';

  const isExplicitCrystal =
    idPass.kingdom === 'alien_crystal_xeno' &&
    (idPass.canopyType !== 'unique_shape' || /cristal|geoda|cuarzo|mineral|prisma/i.test(idTextLower));

  const explicitCanopyFromName =
    idPass.kingdom === 'flower'
      ? /pasiflora|passiflora|pasionaria|filamentos/.test(idTextLower)
        ? 'passionflower_filament_corona'
        : /orqu[ií]dea|orchid|phalaenopsis|cattleya|dendrobium/.test(idTextLower)
        ? 'spotted_orchid_labellum_corolla'
        : /protea/.test(idTextLower)
        ? 'king_protea_crown'
        : /umbela|allium|diente de le|agapanto|burbuja/.test(idTextLower)
        ? 'spherical_bubble_umbel'
        : /heliconia|platanillo|ave del para|strelitzia/.test(idTextLower)
        ? 'heliconia_bract_candelabra'
        : /cala|alcatraz|aro|espatifilo|arum|titan/.test(idTextLower)
        ? 'giant_arum_spathe_spadix'
        : /camp[aá]nula|dedalera|fucsia|campana/.test(idTextLower)
        ? 'hanging_bell_cluster'
        : /espiga|kniphofia|tritoma|antorcha|lupino|lavanda/.test(idTextLower)
        ? 'conical_floral_spike'
        : undefined
      : undefined;

  // En árboles/bonsáis nunca usar procedural_lathe_head (cálices) como copa; respetar unique_shape salvo cristales explícitos
  let canopyElement =
    isExplicitCrystal
      ? 'crystal_prism_crown'
      : isAnemoneCoral
      ? 'crater_tentacle_anemone'
      : isSiphonCoral
      ? 'perforated_blossom_urn'
      : isBloomingAgaveOrAloe
      ? 'conical_floral_spike'
      : explicitCanopyFromName
      ? explicitCanopyFromName
      : idPass.kingdom === 'tree_bonsai' && idPass.canopyType === 'unique_shape'
      ? 'cloud_bonsai_pads'
      : canopyMap[idPass.canopyType] || 'cloud_bonsai_pads';
  let matchedLibraryPartName: string | undefined;
  let matchedLibraryPartPatch: Partial<CustomBotanicalElement> | undefined;

  // Coincidencia previa en Biblioteca Unificada de Partes (evitando palabras genéricas como "corona", "flor", "hoja")
  if (!explicitCanopyFromName && idPass.canopyType !== 'unique_shape') {
    const genericStopWords = new Set([
      'corona', 'floral', 'flor', 'flores', 'planta', 'especie', 'estrellada',
      'moteada', 'moteado', 'hoja', 'hojas', 'copa', 'tallo', 'tronco', 'arbol',
      'árbol', 'arbusto', 'verde', 'roja', 'rojo', 'amarilla', 'amarillo', 'azul',
      'blanco', 'blanca', 'botanica', 'botánica', 'radiata', 'americana',
    ]);
    const tokens = `${idPass.speciesCommon} ${idPass.scientificName}`
      .toLowerCase()
      .split(/[^a-záéíóúñ0-9]+/)
      .filter((t) => t.length >= 4 && !genericStopWords.has(t));
    if (tokens.length > 0) {
      const lib = getUnifiedPartsLibrary();
      const hit = lib.find(
        (entry) =>
          entry.category === 'canopy' &&
          entry.customElementPatch?.canopyElement &&
          tokens.some(
            (tok) =>
              entry.name.toLowerCase().includes(tok) ||
              (entry.sourceSpeciesName || '').toLowerCase().includes(tok)
          )
      );
      if (hit?.customElementPatch?.canopyElement) {
        const kAllowed = BOTANICAL_KINGDOM_CATALOG[idPass.kingdom]?.allowedCanopies || [];
        if (kAllowed.includes(hit.customElementPatch.canopyElement)) {
          canopyElement = hit.customElementPatch.canopyElement;
          matchedLibraryPartName = hit.name;
          matchedLibraryPartPatch = {
            synthesizedTipPrimitive: hit.customElementPatch.synthesizedTipPrimitive,
            synthesizedBasalFoliage: hit.customElementPatch.synthesizedBasalFoliage,
            branchSpread: hit.customElementPatch.branchSpread,
            padLayers: hit.customElementPatch.padLayers,
            lobeCount: hit.customElementPatch.lobeCount,
          };
        }
      }
    }
  }

  // Sincronizar subfamily real para TODOS los reinos de modo que diagnóstico y overrides no caigan en 'auto'
  const subfamily =
    idPass.kingdom === 'succulent_cactus'
      ? idPass.trunkShape === 'bottle_swollen'
        ? 'caudex_rosette_tree'
        : isBloomingAgaveOrAloe || /agave|aloe|yucca|cuerno/i.test(idTextLower)
        ? 'horned_agave_aloe'
        : /cactus|card[oó]n|saguaro|column/i.test(idTextLower)
        ? 'columnar_cactus'
        : 'fleshy_rosette'
      : idPass.kingdom === 'fungus_mushroom'
      ? idPass.trunkShape === 'multi_stalk'
        ? 'mycena_cluster_colony'
        : 'classic_gilled_cap'
      : idPass.kingdom === 'flower'
      ? canopyElement === 'spotted_orchid_labellum_corolla' ||
        /orqu[ií]dea|orchid|phalaenopsis|lirio/i.test(idTextLower)
        ? 'orchid_zygomorphic'
        : canopyElement === 'spherical_bubble_umbel'
        ? 'spherical_umbel'
        : canopyElement === 'conical_floral_spike'
        ? 'conical_spike'
        : canopyElement === 'king_protea_crown'
        ? 'protea_crown'
        : canopyElement === 'heliconia_bract_candelabra'
        ? 'heliconia_candelabra'
        : canopyElement === 'hanging_bell_cluster' || idPass.isWeeping
        ? 'hanging_bell_raceme'
        : 'solitary_corolla'
      : idPass.kingdom === 'herb_fern_plant'
      ? idPass.canopyType === 'fronds' || /helecho|palmera|fronda/i.test(idTextLower)
        ? 'fern_palm_fronds'
        : 'caladium_heart_leaves'
      : idPass.kingdom === 'coral_marine'
      ? canopyElement === 'crater_tentacle_anemone'
        ? 'sea_anemone_tentacles'
        : canopyElement === 'perforated_blossom_urn' || stemStructure === 'segmented_siphon_tubes'
        ? 'tubular_siphon_coral'
        : 'branching_coral_fingers'
      : idPass.kingdom === 'carnivorous_trap'
      ? /nepenthes|jarra|sarracenia/i.test(idTextLower)
        ? 'nepenthes_pitchers'
        : 'venus_jaw_trap'
      : idPass.kingdom === 'alien_crystal_xeno'
      ? 'crystal_prism_geode'
      : idPass.trunkShape === 'bottle_swollen'
      ? 'baobab_drago_tree'
      : idPass.isWeeping
      ? 'weeping_wisteria_tree'
      : idPass.canopyType === 'needles'
      ? 'conifer_pine_bonsai'
      : idPass.canopyType === 'blossom_pads'
      ? 'flowering_canopy_tree'
      : isExplicitBonsai || idPass.trunkShape === 'gnarled_curved'
      ? 'cloud_bonsai'
      : 'flowering_canopy_tree';

  // Filtro anti-cielo azul + gradiente de 3 tonos para evitar copas planas de un solo hex
  const rawMain = idPass.trueColors?.foliageOrPetals || '#3f7a1d';
  const rawAccent = idPass.trueColors?.accent || '#f472b6';
  const hexClean = rawMain.replace('#', '');
  const r = parseInt(hexClean.slice(0, 2), 16) || 0;
  const g = parseInt(hexClean.slice(2, 4), 16) || 0;
  const b = parseInt(hexClean.slice(4, 6), 16) || 0;
  const accClean = rawAccent.replace('#', '');
  const ar = parseInt(accClean.slice(0, 2), 16) || 0;
  const ag = parseInt(accClean.slice(2, 4), 16) || 0;
  const ab = parseInt(accClean.slice(4, 6), 16) || 0;
  const accentIsSky = ab > ar + 24 && ab > ag + 8 && ab > 168;
  const accentIsDullBackgroundGreen =
    idPass.kingdom === 'flower' && ag > ar + 8 && ag >= ab && Math.max(ar, ag, ab) < 125;
  const mainIsSkyBlue =
    idPass.kingdom !== 'coral_marine' &&
    idPass.kingdom !== 'alien_crystal_xeno' &&
    b > r + 24 &&
    b > g + 8 &&
    (idPass.kingdom === 'tree_bonsai' || b > 168);

  const fallbackMainHex =
    idPass.kingdom === 'succulent_cactus'
      ? '#5e8249'
      : idPass.kingdom === 'flower'
      ? '#e28aa3'
      : idPass.kingdom === 'fungus_mushroom'
      ? '#d98a4e'
      : '#4e7c38';
  const fallbackAccentHex =
    idPass.kingdom === 'succulent_cactus' && isBloomingAgaveOrAloe
      ? '#d6a642'
      : idPass.kingdom === 'flower'
      ? accentIsDullBackgroundGreen && !mainIsSkyBlue
        ? shiftHexLightness(rawMain, 0.22)
        : '#f5c2d1'
      : shiftHexLightness(fallbackMainHex, 0.16);

  const colorLeafMain = mainIsSkyBlue ? (!accentIsSky ? rawAccent : fallbackMainHex) : rawMain;
  const safeAccent = accentIsSky || accentIsDullBackgroundGreen ? fallbackAccentHex : rawAccent;
  const colorLeafTip = isBloomingAgaveOrAloe
    ? shiftHexLightness(colorLeafMain, 0.14)
    : colorLeafMain.toLowerCase() === safeAccent.toLowerCase() || mainIsSkyBlue
    ? shiftHexLightness(colorLeafMain, 0.16)
    : safeAccent;
  const colorFlower = isBloomingAgaveOrAloe
    ? safeAccent
    : mainIsSkyBlue && accentIsSky
    ? fallbackAccentHex
    : shiftHexLightness(colorLeafMain, 0.06);
  const colorAccent = isBloomingAgaveOrAloe
    ? shiftHexLightness(safeAccent, 0.08)
    : shiftHexLightness(colorLeafTip, 0.08);

  const traitsStr = (idPass.surfaceTraits || []).join(' ').toLowerCase();
  const hasNoMoss = traitsStr.includes('no_moss') || traitsStr.includes('sin_musgo');
  const surfaceElement = isBloomingAgaveOrAloe
    ? 'smooth_striated'
    : isAnemoneCoral
    ? 'fleshy_tubercles_warts'
    : traitsStr.includes('thorn') || traitsStr.includes('spine') || traitsStr.includes('espina')
    ? 'curved_thorns_spines'
      : (traitsStr.includes('moss') || traitsStr.includes('lichen') || traitsStr.includes('musgo')) && !hasNoMoss
      ? 'moss_lichen_bark'
      : idPass.trunkShape === 'gnarled_curved' || traitsStr.includes('braided')
      ? 'braided_vines'
      : 'smooth_striated';

  const hangingElement = idPass.isWeeping ? 'weeping_filaments' : 'none';

  const foliageType =
    idPass.canopyType === 'blossom_pads' ||
    (mainIsSkyBlue && idPass.kingdom === 'tree_bonsai') ||
    traitsStr.includes('flowers')
      ? 'blossom_clusters'
      : idPass.canopyType === 'needles'
      ? 'needles_fascicle'
      : idPass.isWeeping
      ? 'weeping_strands'
      : idPass.canopyType === 'dense_leaves'
      ? 'broadleaf_palmate'
      : 'ai_custom_element';

  const barkType =
    idPass.trunkShape === 'bottle_swollen'
      ? idPass.kingdom === 'alien_crystal_xeno'
        ? 'deep_fissured'
        : 'smooth_beech_lichen'
      : idPass.trunkShape === 'gnarled_curved'
      ? 'twisted_juniper_fibers'
      : idPass.kingdom === 'tree_bonsai'
      ? 'deep_fissured'
      : 'smooth_ash';

  const tonalMode = idPass.isTranslucent
    ? idPass.kingdom === 'fungus_mushroom'
      ? 'biolum_translucent_fungi'
      : 'translucent_crystal_glass'
    : canopyElement === 'passionflower_filament_corona'
    ? 'picotee_rimmed_petal'
    : idPass.kingdom === 'coral_marine'
    ? isAnemoneCoral || idPass.isSpotted
      ? 'bioluminescent_abyss'
      : 'natural_botanical'
    : idPass.isSpotted &&
      idPass.kingdom !== 'tree_bonsai' &&
      canopyElement !== 'king_protea_crown'
    ? idPass.kingdom === 'succulent_cactus'
      ? 'dalmatian_ink_splatter'
      : 'spotted_orchid_mottled'
    : 'natural_botanical';

  return {
    subfamily,
    stemStructure,
    canopyElement,
    surfaceElement,
    hangingElement,
    foliageType,
    barkType,
    tonalMode,
    radius:
      idPass.trunkShape === 'bottle_swollen'
        ? 0.54
        : isAnemoneCoral
        ? 0.24
        : idPass.kingdom === 'flower'
        ? 0.06
        : idPass.trunkShape === 'rosette_no_trunk' || idPass.trunkShape === 'herbaceous_stalk' || isBloomingAgaveOrAloe
        ? 0.14
        : idPass.kingdom === 'tree_bonsai'
        ? 0.32
        : 0.18,
    branchSpread: idPass.trunkShape === 'bottle_swollen' ? 0.72 : 0.85,
    leafScale: isAnemoneCoral ? 1.38 : idPass.trunkShape === 'bottle_swollen' ? 1.18 : 1.15,
    showRoots:
      idPass.trunkShape !== 'rosette_no_trunk' &&
      !isBloomingAgaveOrAloe &&
      (idPass.kingdom === 'tree_bonsai' || idPass.trunkShape === 'bottle_swollen'),
    colors: {
      colorTrunk: idPass.trueColors?.trunk || '#583e2a',
      colorLeafMain,
      colorLeafTip,
      colorFlower,
      colorAccent,
    },
    matchedLibraryPartName,
    matchedLibraryPartPatch: isBloomingAgaveOrAloe
      ? {
          synthesizedBasalFoliage: 'spiny_succulent_claws',
          synthesizedTipPrimitive: 'micro_floret_star',
          stemCount: 1,
          basalLeafCount: 24,
          basalLeafLength: 1.05,
          ...(matchedLibraryPartPatch || {}),
        }
      : canopyElement === 'procedural_lathe_head'
      ? {
          synthesizedHeadTopology: 'revolved_lathe_chalice',
          synthesizedTipPrimitive: 'micro_floret_star',
          latheProfileRadii: [0.22, 0.28, 0.42, 0.68, 0.96, 1.18],
          petalOpenness: 0.84,
          ...(matchedLibraryPartPatch || {}),
        }
      : matchedLibraryPartPatch,
  };
}

export function buildHeuristicIdentificationFromPrepared(
  prepared: PreparedPlantImage
): SpeciesIdentificationPass {
  const vf = prepared.visionFeatures;
  const k = prepared.detectedKingdom;
  const sub = prepared.detectedSubfamily;

  const isTallBloomingAgave =
    k === 'succulent_cactus' &&
    sub === 'horned_agave_aloe' &&
    prepared.photoSculptData.aspectRatio >= 1.25;

  let trunkShape: SpeciesIdentificationPass['trunkShape'] = 'straight_tall';
  if (sub === 'baobab_drago_tree') trunkShape = 'bottle_swollen';
  else if (sub === 'cloud_bonsai' || sub === 'palmate_maple_tree' || vf.detectedArchetype === 'gnarled_bonsai_cloud') {
    trunkShape = 'gnarled_curved';
  } else if (k === 'fungus_mushroom' || sub === 'multi_stalk_umbel_colony') {
    trunkShape = 'multi_stalk';
  } else if (isTallBloomingAgave) {
    trunkShape = 'herbaceous_stalk';
  } else if (
    (k === 'succulent_cactus' && sub !== 'caudex_rosette_tree' && sub !== 'columnar_cactus') ||
    k === 'alien_crystal_xeno'
  ) {
    trunkShape = 'rosette_no_trunk';
  } else if (k === 'flower' || k === 'herb_fern_plant' || k === 'carnivorous_trap') {
    trunkShape = 'herbaceous_stalk';
  }

  let canopyType: SpeciesIdentificationPass['canopyType'] = 'dense_leaves';
  if (sub === 'flowering_canopy_tree' || sub === 'weeping_wisteria_tree') canopyType = 'blossom_pads';
  else if (sub === 'conifer_pine_bonsai') canopyType = 'needles';
  else if (k === 'succulent_cactus') canopyType = 'succulent_rosette';
  else if (k === 'fungus_mushroom') canopyType = 'mushroom_cap';
  else if (k === 'flower' || k === 'carnivorous_trap') canopyType = 'solitary_flower';
  else if (sub === 'fern_palm_fronds' || k === 'herb_fern_plant') canopyType = 'fronds';
  else if (k === 'coral_marine') canopyType = 'coral_fingers';
  else if (k === 'alien_crystal_xeno') canopyType = 'unique_shape';

  const kMeta = BOTANICAL_KINGDOM_CATALOG[k];
  const subMeta = kMeta.subfamilies.find((s) => s.id === sub);

  const isSkyBlueHex = (hex: string) => {
    const clean = (hex || '').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    return b > r + 22 && b > g + 8 && b > 168;
  };
  const hasDaylightSky =
    !vf.isDarkSceneBg &&
    (isSkyBlueHex(vf.colorLeafTip) || isSkyBlueHex(vf.colorAccent) || isSkyBlueHex(vf.colorFlower));

  const rawFoliageOrPetals =
    canopyType === 'blossom_pads' || k === 'flower' ? vf.colorFlower : vf.colorLeafMain;
  const cleanFoliageOrPetals =
    hasDaylightSky && k !== 'coral_marine' && k !== 'alien_crystal_xeno' && isSkyBlueHex(rawFoliageOrPetals)
      ? k === 'succulent_cactus'
        ? '#5e8249'
        : k === 'flower'
        ? '#e28aa3'
        : '#4e7c38'
      : rawFoliageOrPetals;
  const cleanAccent =
    hasDaylightSky && k !== 'coral_marine' && k !== 'alien_crystal_xeno' && isSkyBlueHex(vf.colorAccent)
      ? k === 'succulent_cactus'
        ? '#d6a642'
        : k === 'flower'
        ? '#f5c2d1'
        : '#7fa64b'
      : vf.colorAccent;

  return {
    speciesCommon: isTallBloomingAgave
      ? 'Agave en Floración'
      : subMeta
      ? subMeta.label
      : kMeta.shortLabel,
    scientificName: 'Botanica composita sp.',
    kingdom: k,
    trunkShape,
    canopyType,
    trueColors: {
      trunk: vf.colorTrunk,
      foliageOrPetals: cleanFoliageOrPetals,
      accent: cleanAccent,
    },
    surfaceTraits: canopyType === 'blossom_pads' ? ['flowers', 'no_moss'] : ['smooth_bark'],
    isTranslucent: !hasDaylightSky && vf.isDarkSceneBg && (vf.translucencyScore ?? 0) >= 0.48,
    isSpotted: !isTallBloomingAgave && vf.capSpotVariance >= 0.3,
    isWeeping: sub === 'weeping_willow_tree' || sub === 'weeping_wisteria_tree',
    providerUsed: 'Pre-escaneo Morfológico',
    confidencePct: prepared.detectedConfidencePct ?? 100,
    detectedKingdom: k,
  };
}

function sanitizeSpeciesIdentificationPass(
  raw: any,
  fallback: SpeciesIdentificationPass,
  providerUsed: string
): SpeciesIdentificationPass {
  const isHex = (v: unknown): v is string =>
    typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim());
  const kingdom: BotanicalKingdomId =
    typeof raw?.kingdom === 'string' && BOTANICAL_KINGDOM_CATALOG[raw.kingdom as BotanicalKingdomId]
      ? (raw.kingdom as BotanicalKingdomId)
      : fallback.kingdom;
  const trunkShape = VALID_TRUNK_SHAPES.has(raw?.trunkShape)
    ? (raw.trunkShape as SpeciesIdentificationPass['trunkShape'])
    : fallback.trunkShape;
  const canopyType = VALID_CANOPY_TYPES.has(raw?.canopyType)
    ? (raw.canopyType as SpeciesIdentificationPass['canopyType'])
    : fallback.canopyType;
  const tc = raw?.trueColors && typeof raw.trueColors === 'object' ? raw.trueColors : {};

  return {
    speciesCommon:
      typeof raw?.speciesCommon === 'string' && raw.speciesCommon.trim()
        ? raw.speciesCommon.trim().slice(0, 72)
        : fallback.speciesCommon,
    scientificName:
      typeof raw?.scientificName === 'string' && raw.scientificName.trim()
        ? raw.scientificName.trim().slice(0, 72)
        : fallback.scientificName,
    kingdom,
    trunkShape,
    canopyType,
    trueColors: {
      trunk: isHex(tc.trunk) ? tc.trunk.trim().toLowerCase() : fallback.trueColors.trunk,
      foliageOrPetals: isHex(tc.foliageOrPetals)
        ? tc.foliageOrPetals.trim().toLowerCase()
        : fallback.trueColors.foliageOrPetals,
      accent: isHex(tc.accent) ? tc.accent.trim().toLowerCase() : fallback.trueColors.accent,
    },
    surfaceTraits: Array.isArray(raw?.surfaceTraits)
      ? raw.surfaceTraits.filter((x: any) => typeof x === 'string').slice(0, 6)
      : fallback.surfaceTraits,
    isTranslucent:
      typeof raw?.isTranslucent === 'boolean' ? raw.isTranslucent : fallback.isTranslucent,
    isSpotted: typeof raw?.isSpotted === 'boolean' ? raw.isSpotted : fallback.isSpotted,
    isWeeping: typeof raw?.isWeeping === 'boolean' ? raw.isWeeping : fallback.isWeeping,
    providerUsed,
  };
}

function parseLooseJsonBlock(raw: string): any | null {
  const clean = (raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const i0 = clean.indexOf('{');
  if (i0 === -1) return null;
  const i1 = clean.lastIndexOf('}');
  let sub = (i1 > i0 ? clean.slice(i0, i1 + 1) : clean.slice(i0))
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/[\u0000-\u0019]+/g, ' ');
  try {
    return JSON.parse(sub);
  } catch {
    let braces = 0;
    let inS = false;
    for (let i = 0; i < sub.length; i++) {
      if (sub[i] === '"' && sub[i - 1] !== '\\') inS = !inS;
      if (!inS) {
        if (sub[i] === '{') braces++;
        else if (sub[i] === '}') braces--;
      }
    }
    if (inS) sub += '"';
    while (braces > 0) {
      sub += '}';
      braces--;
    }
    try {
      return JSON.parse(sub);
    } catch {
      return null;
    }
  }
}

export async function buildCompactPreviewBase64(prepared: PreparedPlantImage): Promise<string> {
  if (typeof document === 'undefined') return prepared.imageBase64;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = prepared.previewDataUrl;
    });
    const maxD = 384;
    const ratio = Math.min(1, maxD / Math.max(img.width || 384, img.height || 384));
    const c = document.createElement('canvas');
    c.width = Math.max(64, Math.round((img.width || 384) * ratio));
    c.height = Math.max(64, Math.round((img.height || 384) * ratio));
    const cx = c.getContext('2d');
    if (cx) {
      cx.fillStyle = '#0f172a';
      cx.fillRect(0, 0, c.width, c.height);
      cx.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.78).split(',')[1] || prepared.imageBase64;
    }
  } catch {
    // ignore resize failure
  }
  return prepared.imageBase64;
}

/**
 * Paso 1 Universal: Identificación botánica rápida (especie, forma física y 3 colores reales
 * ignorando cielo/rocas/fondo) antes de generar la geometría 3D.
 */
export async function identifySpeciesFirst(
  prepared: PreparedPlantImage,
  aiConfigOverride?: AiProviderConfig,
  userNotes = ''
): Promise<SpeciesIdentificationPass> {
  const aiConfig = aiConfigOverride || loadAiProviderConfig();
  const fallback = buildHeuristicIdentificationFromPrepared(prepared);

  if (aiConfig.provider === 'local_vision_offline') {
    return fallback;
  }

  const identifyPrompt = `Observa SOLO el espécimen botánico principal de la foto (ignora cielo, fondo o rocas).
Identifica la especie y su forma física devolviendo EXCLUSIVAMENTE este JSON compacto (sin texto extra):
{
  "speciesCommon": "Nombre común exacto en español (ej. Baobab en floración, Bonsái de Arce, Orquídea Tigre)",
  "scientificName": "Nombre científico",
  "kingdom": "tree_bonsai | flower | succulent_cactus | herb_fern_plant | fungus_mushroom | coral_marine | carnivorous_trap | alien_crystal_xeno",
  "trunkShape": "bottle_swollen | gnarled_curved | straight_tall | multi_stalk | rosette_no_trunk | vine_spiral | herbaceous_stalk",
  "canopyType": "blossom_pads | dense_leaves | needles | succulent_rosette | mushroom_cap | solitary_flower | fronds | coral_fingers | unique_shape",
  "trueColors": {
    "trunk": "#hex_real_tronco_o_tallo",
    "foliageOrPetals": "#hex_real_flores_o_hojas",
    "accent": "#hex_acento_real"
  },
  "surfaceTraits": ["smooth_bark | moss | thorns | flowers | no_moss"],
  "isTranslucent": false,
  "isSpotted": false,
  "isWeeping": false
}${userNotes ? `\nNota usuario: ${userNotes.trim()}` : ''}`;

  try {
    const fastBase64 = await buildCompactPreviewBase64(prepared);

    if (aiConfig.provider === 'ollama') {
      const base = (aiConfig.endpointUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      let model = aiConfig.modelName || 'qwen2.5vl:3b';
      try {
        const tagsR = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(1800) });
        if (tagsR.ok) {
          const tagsD = await tagsR.json();
          const list: string[] = Array.isArray(tagsD?.models)
            ? tagsD.models.map((m: any) => String(m.name || m.model || '')).filter(Boolean)
            : [];
          if (list.length > 0) {
            const match = list.find((m) => m === model || m.startsWith(`${model}:`));
            const preferred = list.find((m) => isVisionCapableModelName(m));
            model = (match && isVisionCapableModelName(match) ? match : preferred || match || list[0]);
          }
        }
      } catch {
        // keep configured model
      }

      if (isVisionCapableModelName(model)) {
        const isQwen3Vl = /qwen3-?vl/i.test(model);
        const runCall = (useJson: boolean, sendThink: boolean) => {
          const bodyObj: any = {
            model,
            stream: false,
            keep_alive: '15m',
            options: { temperature: 0.1, num_predict: 280, num_ctx: 2048 },
            messages: [
              { role: 'user', content: identifyPrompt, images: [fastBase64] },
            ],
          };
          if (sendThink) bodyObj.think = false;
          if (useJson) bodyObj.format = 'json';
          return fetch(`${base}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(45000),
            body: JSON.stringify(bodyObj),
          }).catch(() => null);
        };

        let r = await runCall(!isQwen3Vl, true);
        if (r && !r.ok && (r.status === 400 || r.status === 500)) {
          r = await runCall(false, false);
        }
        if (r && r.ok) {
          const d = await r.json();
          const parsed = parseLooseJsonBlock(
            d?.message?.content || d?.response || d?.message?.thinking || ''
          );
          if (parsed && (parsed.speciesCommon || parsed.kingdom || parsed.trunkShape)) {
            return sanitizeSpeciesIdentificationPass(parsed, fallback, `Ollama Paso 1 (${model})`);
          }
        }
      }
    } else if (aiConfig.provider === 'lmstudio' || aiConfig.provider === 'llamacpp_openai') {
      const base = (
        aiConfig.endpointUrl ||
        (aiConfig.provider === 'lmstudio' ? 'http://127.0.0.1:1234/v1' : 'http://127.0.0.1:8080/v1')
      ).replace(/\/+$/, '');
      const url = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
      const model = aiConfig.modelName || 'local-vision-model';
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          model,
          temperature: 0.15,
          max_tokens: 280,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: identifyPrompt },
                { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${fastBase64}` } },
              ],
            },
          ],
        }),
      }).catch(() => null);
      if (r && r.ok) {
        const d = await r.json();
        const parsed = parseLooseJsonBlock(d?.choices?.[0]?.message?.content || '');
        if (parsed && (parsed.speciesCommon || parsed.kingdom)) {
          return sanitizeSpeciesIdentificationPass(parsed, fallback, `${aiConfig.provider} Paso 1 (${model})`);
        }
      }
    }

    // Cloud / backend fast identify endpoint (using compact 384px image for fast vision latency)
    const serverRes = await fetch('/api/ai/identify-species', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(55000),
      body: JSON.stringify({
        imageBase64: fastBase64,
        mimeType: 'image/jpeg',
        userNotes: userNotes.trim(),
        visionFeatures: prepared.visionFeatures,
        aiConfig,
      }),
    }).catch(() => null);
    if (serverRes && serverRes.ok) {
      const data = await serverRes.json().catch(() => null);
      if (data?.identification) {
        return sanitizeSpeciesIdentificationPass(
          data.identification,
          fallback,
          data.providerUsed || 'Cloud IA Paso 1'
        );
      }
    }
  } catch {
    // Graceful offline fallback
  }

  return fallback;
}

export async function identifySpeciesBeforeBuilding(
  prepared: PreparedPlantImage,
  aiConfigOverride?: AiProviderConfig,
  userNotes = ''
): Promise<{ identification: SpeciesIdentificationPass; providerUsed: string } | null> {
  const aiConfig = aiConfigOverride || loadAiProviderConfig();
  if (aiConfig.provider === 'local_vision_offline') return null;
  const identification = await identifySpeciesFirst(prepared, aiConfig, userNotes);
  return {
    identification,
    providerUsed: identification.providerUsed || aiConfig.provider,
  };
}
