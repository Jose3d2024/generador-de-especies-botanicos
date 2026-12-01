import { SpeciesPreset } from '../types/botany';
import { FRONDOSOS_PRESETS } from './catalog/frondosos';
import { CONIFERAS_PRESETS } from './catalog/coniferas';
import { ORNAMENTALES_PALMERAS_PRESETS } from './catalog/ornamentalesPalmeras';
import { CACTUS_XENO_PRESETS } from './catalog/cactusXeno';
import { MOSS_AQUATIC_PRESETS } from './catalog/mossAquatic';
import { MIXED_A_PRESETS } from './catalog/mixedA';
import { MIXED_B_PRESETS } from './catalog/mixedB';
import { MIXED_C_PRESETS } from './catalog/mixedC';
import { PREHISTORIC_PRESETS } from './catalog/prehistoric';

export const BASE_SPECIES_CATALOG: SpeciesPreset[] = [
  ...FRONDOSOS_PRESETS,
  ...CONIFERAS_PRESETS,
  ...ORNAMENTALES_PALMERAS_PRESETS,
  ...CACTUS_XENO_PRESETS,
  ...MOSS_AQUATIC_PRESETS,
  ...MIXED_A_PRESETS,
  ...MIXED_B_PRESETS,
  ...MIXED_C_PRESETS,
  ...PREHISTORIC_PRESETS,
];
