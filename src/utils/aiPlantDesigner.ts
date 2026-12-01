

export {
  AI_PROVIDER_META,
  isVisionCapableModelName,
  DEFAULT_AI_PROVIDER_CONFIG,
  loadAiProviderConfig,
  saveAiProviderConfig,
  detectLocalAiModels,
} from './ai/providerConfig';
export type {
  AiProviderId,
  AiProviderConfig,
} from './ai/providerConfig';
export {
  BOTANICAL_KINGDOM_CATALOG,
  BOTANICAL_KINGDOM_LIST,
} from './ai/kingdomCatalog';
export type {
  DetectedBotanicalArchetype,
  BotanicalKingdomId,
  BotanicalSubfamilyMeta,
  BotanicalKingdomMeta,
} from './ai/kingdomCatalog';
export {
  detectBotanicalKingdomFromPhoto,
} from './ai/kingdomDetection';
export type {
  ImageVisionFeatures,
  PreparedPlantImage,
  AiPlantDesignResult,
  SpeciesIdentificationPass,
} from './ai/aiTypes';
export {
  upgradeSynthesizedCustomElement,
  loadSavedCustomElements,
  saveCustomElementToApp,
  deleteCustomElementFromApp,
  loadSavedCustomSpecies,
  saveCustomSpeciesToApp,
  deleteCustomSpeciesFromApp,
  loadSavedPartsModules,
  replaceSavedPartModules,
  saveCustomPartModule,
  deleteSavedPartModule,
} from './ai/storage';
export type {
  PartModuleType,
  SavedPartModule,
} from './ai/storage';
export {
  preparePlantImageForAI,
} from './ai/imagePrep';
export {
  TRUNK_SHAPE_LABELS,
  CANOPY_TYPE_LABELS,
  mapIdentificationToModularBlueprint,
  buildHeuristicIdentificationFromPrepared,
  identifySpeciesFirst,
  identifySpeciesBeforeBuilding,
} from './ai/identification';
export {
  designPlantFromImageWithAI,
} from './ai/designFromImage';
export {
  extractSpatialBlueprintFromPhotoSculpt,
  convertSpatialBlueprintToSculptConfig,
} from './ai/spatialBlueprint';
export {
  designPlantFromTextWithAI,
} from './ai/designFromText';


