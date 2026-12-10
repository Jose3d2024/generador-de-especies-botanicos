import {
  CustomBotanicalElement,
  EcosystemBaseType,
  PhotoSculptBlueprint,
  SpeciesPreset,
  TreeParams,
} from '../../types/botany';

import {
  BotanicalKingdomId,
  DetectedBotanicalArchetype,
} from './kingdomCatalog';

export interface ImageVisionFeatures {
  colorTrunk: string;
  colorLeafMain: string;
  colorLeafTip: string;
  colorFlower: string;
  colorAccent: string;
  aspectRatio: number;
  centerOpenness: number;
  topDensityRatio: number;
  edgeSpikiness: number;
  dominantHueCategory: 'green' | 'crimson' | 'violet' | 'golden' | 'cyan' | 'earthy';
  // Advanced 2D slice tomography & morphological measurements
  isDarkSceneBg: boolean;
  upperCapIslands: number;
  midStemIslands: number;
  vividClusterCount: number;
  capSpotVariance: number;
  trunkSCurve: number;
  upperWidthRatio: number;
  lowerWidthRatio: number;
  apexWidthRatio?: number;
  midBulgeRatio?: number;
  warmOrangeRatio: number;
  hasEnclosedCenterHole: boolean;
  iridescentScore: number;
  hasGreenBasalStem: boolean;
  silhouetteRadii: number[];
  colorUpper: string;
  colorLower: string;
  detectedArchetype: DetectedBotanicalArchetype;
  extractedMultiPalette?: string[];
  isMultiColorSpecimen?: boolean;
  translucencyScore?: number;
}

export interface PreparedPlantImage {
  previewDataUrl: string;
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
  visionFeatures: ImageVisionFeatures;
  photoSculptData: PhotoSculptBlueprint;
  debugMaskDataUrl?: string;
  debugColorGridDataUrl?: string;
  scanResolution?: string;
  foregroundCoveragePct?: number;
  /** Stage 1 Auto-Detected Primary Kingdom (Flor, Suculenta/Cactus, Árbol/Bonsái, Planta/Helecho, Hongo, Coral, Carnívora, Cristal) */
  detectedKingdom: BotanicalKingdomId;
  /** Stage 2 Auto-Detected Subfamily inside that Kingdom */
  detectedSubfamily: string;
  detectedConfidencePct: number;
  detectedKingdomReason: string;
}

export interface AiPlantDesignResult {
  identifiedName: string;
  scientificName: string;
  reasoningSummary: string;
  recommendedBase: EcosystemBaseType;
  recommendedBgId: string;
  backgroundHex: string;
  groundHex: string;
  params: TreeParams;
  createdElement: CustomBotanicalElement;
  createdPreset: SpeciesPreset;
  providerUsed?: string;
  detectedKingdom?: BotanicalKingdomId;
  detectedSubfamily?: string;
  partLibraryReport?: {
    newlySavedNames: string[];
    reusedNames: string[];
  };
}

export interface SpeciesIdentificationPass {
  speciesCommon: string;
  scientificName: string;
  kingdom: BotanicalKingdomId;
  trunkShape:
    | 'bottle_swollen'
    | 'gnarled_curved'
    | 'straight_tall'
    | 'multi_stalk'
    | 'rosette_no_trunk'
    | 'vine_spiral'
    | 'herbaceous_stalk';
  canopyType:
    | 'blossom_pads'
    | 'dense_leaves'
    | 'needles'
    | 'succulent_rosette'
    | 'mushroom_cap'
    | 'solitary_flower'
    | 'fronds'
    | 'coral_fingers'
    | 'unique_shape';
  trueColors: {
    trunk: string;
    foliageOrPetals: string;
    accent: string;
  };
  surfaceTraits?: string[];
  isTranslucent?: boolean;
  isSpotted?: boolean;
  isWeeping?: boolean;
  userEdited?: boolean;
  providerUsed?: string;
  confidencePct?: number;
  detectedKingdom?: BotanicalKingdomId;
}
