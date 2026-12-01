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

export const SPECIES_CATALOG: SpeciesPreset[] = mergeAndReplacePresets(
  BASE_SPECIES_CATALOG,
  [
    ...ARID_SAVANNA_PACK_PRESETS,
    ...NORTH_AMERICAN_PACK_PRESETS,
    ...AUTUMN_COLORS_PACK_PRESETS,
  ]
);
