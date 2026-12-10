import {
  SpeciesPreset,
} from '../types/botany';

import {
  ARID_SAVANNA_PACK_PRESETS,
} from './aridSavannaPack';

import {
  NORTH_AMERICAN_PACK_PRESETS,
} from './northAmericanPack';

import {
  AUTUMN_COLORS_PACK_PRESETS,
} from './autumnColorsPack';

import {
  BASE_SPECIES_CATALOG,
} from './baseCatalog';
import { BOTANICAL_HEIGHT_RANGES_M } from '../utils/metricUnits';

export {
  REPRESENTATION_STYLE_META,
  CROWN_SHAPE_META,
  FOLIAGE_TYPE_META,
  CURATED_BARK_TYPES,
  BARK_TYPE_META,
  ENGINE_META,
  STEM_STRUCTURE_META,
  CANOPY_ELEMENT_META,
  SYNTHESIZED_TIP_META,
  SYNTHESIZED_BASAL_META,
  SURFACE_ELEMENT_META,
  HANGING_ELEMENT_META,
  ALIEN_ARCHETYPE_META,
  MOSS_FUNGI_ARCHETYPE_META,
  AQUATIC_ARCHETYPE_META,
  BACKGROUND_PRESETS,
  ECOSYSTEM_BASE_META,
} from './speciesMeta';
export {
  TONAL_SHADER_META,
  TONAL_PALETTE_PRESETS,
} from './tonalPresets';
export {
  DEFAULT_TREE_PARAMS,
} from './defaultTreeParams';

function mergeAndReplacePresets(
  base: SpeciesPreset[],
  incoming: SpeciesPreset[]
): SpeciesPreset[] {
  const incomingById = new Map(incoming.map((p) => [p.id, p]));
  const incomingByName = new Map(incoming.map((p) => [p.name.toLowerCase(), p]));
  const usedIds = new Set<string>();

  const updated = base.map((item) => {
    const match = incomingById.get(item.id) || incomingByName.get(item.name.toLowerCase());
    if (match) {
      usedIds.add(match.id);
      return match;
    }
    return item;
  });

  const added = incoming.filter((p) => !usedIds.has(p.id));
  return [...updated, ...added];
}

function getNaturalHeightRange(preset: SpeciesPreset) {
  const engine = preset.params.engine ?? 'sympodial';
  const name = `${preset.name} ${preset.scientificName}`;
  const structure = preset.params.customElement?.stemStructure;

  if (engine === 'shrub') return BOTANICAL_HEIGHT_RANGES_M.shrub;
  if (engine === 'rosette') return BOTANICAL_HEIGHT_RANGES_M.herb;
  if (engine === 'cactus') return BOTANICAL_HEIGHT_RANGES_M.cactus;
  if (engine === 'palm' && /dwarf|pygmy|banana|papaya|tree fern/i.test(name)) {
    return { min: 1, max: 8 };
  }
  if (engine === 'sympodial' || engine === 'monopodial' || engine === 'weeping' || engine === 'bamboo' || engine === 'palm') {
    if (/bonsai/i.test(name)) return { min: 0.2, max: 1 };
    return BOTANICAL_HEIGHT_RANGES_M.tree;
  }

  if (engine === 'composed_custom') {
    if (structure === 'herbaceous_curved_stalk' || structure === 'rosette_cluster') {
      return BOTANICAL_HEIGHT_RANGES_M.herb;
    }
    if (
      structure === 'gnarled_bonsai' ||
      structure === 'caudex_rosette_branch_tree' ||
      structure === 'scaled_armored_caudex' ||
      structure === 'cycadeoidea_armored_barrel'
    ) {
      return BOTANICAL_HEIGHT_RANGES_M.shrub;
    }
    if (
      structure === 'sympodial_tree' ||
      structure === 'weeping_willow' ||
      structure === 'segmented_bamboo_equisetum' ||
      structure === 'strangler_root_cage' ||
      structure === 'baobab_pachycaul_bottle' ||
      structure === 'mangrove_stilt_arch' ||
      structure === 'dichotomous_dragon_tree' ||
      structure === 'braided_helix_trunks' ||
      structure === 'hollow_ancient_snag' ||
      structure === 'lepidodendron_scale_pillar' ||
      structure === 'prehistoric_monolith_spire' ||
      structure === 'colossal_tule_buttress_mega_trunk' ||
      structure === 'monumental_ficus_macrophylla' ||
      structure === 'bennettitalean_branched_pillar'
    ) {
      return BOTANICAL_HEIGHT_RANGES_M.tree;
    }
  }

  return undefined;
}

export const SPECIES_CATALOG: SpeciesPreset[] = mergeAndReplacePresets(
  BASE_SPECIES_CATALOG,
  [
    ...ARID_SAVANNA_PACK_PRESETS,
    ...NORTH_AMERICAN_PACK_PRESETS,
    ...AUTUMN_COLORS_PACK_PRESETS,
  ]
).map((preset) => {
  const range = getNaturalHeightRange(preset);
  const height = preset.params.height;
  if (!range || height === undefined) return preset;
  return {
    ...preset,
    params: {
      ...preset.params,
      height: Math.round(Math.min(range.max, Math.max(range.min, height)) * 10) / 10,
    },
  };
});
