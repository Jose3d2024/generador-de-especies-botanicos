import {
  PhotoSculptBlueprint,
} from '../../types/botany';

import {
  buildPartsLibraryPayloadForAI,
} from '../partsLibrary';

import {
  AiPlantDesignResult,
  ImageVisionFeatures,
  PreparedPlantImage,
} from './aiTypes';

import {
  finalizeAiPlantDesignPayload,
} from './finalizePayload';

import {
  BOTANICAL_KINGDOM_CATALOG,
  BOTANICAL_KINGDOM_LIST,
  BotanicalKingdomId,
} from './kingdomCatalog';

import {
  AiProviderConfig,
  loadAiProviderConfig,
} from './providerConfig';

function createTextOnlyPreparedStub(
  description: string,
  colors?: Partial<ImageVisionFeatures>,
  kingdom: BotanicalKingdomId = 'tree_bonsai',
  subfamily = 'auto'
): PreparedPlantImage {
  const vf: ImageVisionFeatures = {
    colorTrunk: colors?.colorTrunk || '#583e2a',
    colorLeafMain: colors?.colorLeafMain || '#3f7a1d',
    colorLeafTip: colors?.colorLeafTip || '#7cb524',
    colorFlower: colors?.colorFlower || '#f472b6',
    colorAccent: colors?.colorAccent || '#facc15',
    aspectRatio: 1.25,
    centerOpenness: 0.35,
    topDensityRatio: 0.58,
    edgeSpikiness: 0.25,
    dominantHueCategory: 'green',
    isDarkSceneBg: false,
    upperCapIslands: 1.5,
    midStemIslands: 1.0,
    vividClusterCount: 2,
    capSpotVariance: 0.15,
    trunkSCurve: 0.2,
    upperWidthRatio: 0.65,
    lowerWidthRatio: 0.32,
    warmOrangeRatio: 0.05,
    hasEnclosedCenterHole: false,
    iridescentScore: 0.1,
    hasGreenBasalStem: false,
    silhouetteRadii: [0.3, 0.35, 0.6, 0.85, 0.9, 0.5],
    colorUpper: colors?.colorLeafTip || '#7cb524',
    colorLower: colors?.colorTrunk || '#583e2a',
    detectedArchetype: 'sympodial_broadleaf_tree',
  };

  const photoSculptData: PhotoSculptBlueprint = {
    aspectRatio: 1.25,
    stemTopFrac: 0.28,
    isRadialLobes: false,
    edgeSpikiness: 0.25,
    lobeCount: 7,
    maxBranchColumns: 1,
    hasMultiBranchGaps: false,
    photoEnvelopeStrength: 0,
    slices: [],
    colorGridW: 0,
    colorGridH: 0,
    colorGridHex: [],
  };

  return {
    previewDataUrl: '',
    imageBase64: '',
    mimeType: 'image/jpeg',
    fileName: description.slice(0, 40),
    visionFeatures: vf,
    photoSculptData,
    detectedKingdom: kingdom,
    detectedSubfamily: subfamily,
    detectedConfidencePct: 100,
    detectedKingdomReason: 'Generado directamente desde descripción textual con Gemini.',
  };
}

/**
 * Crea cualquier especie 3D directamente a partir de su nombre o descripción textual usando Gemini 2.5 Flash.
 * Reutiliza piezas existentes de la biblioteca o sintetiza nuevas (Lathe / Spline) y las guarda automáticamente.
 */
export async function designPlantFromTextWithAI(
  description: string,
  preferredKingdom?: BotanicalKingdomId | 'auto'
): Promise<AiPlantDesignResult> {
  const cleanDesc = (description || '').trim();
  if (cleanDesc.length < 2) {
    throw new Error('Describe la especie que quieres fabricar (ej. "Agave americana en floración amarilla").');
  }

  const kingdomGuide = BOTANICAL_KINGDOM_LIST.map(
    (k) =>
      `- "${k.id}" (${k.label}) | subfamilies: ${k.subfamilies.map((s) => s.id).join(', ')} | stems: ${k.allowedStems.join(', ')} | canopies: ${k.allowedCanopies.join(', ')}`
  ).join('\n');

  const kFilter =
    preferredKingdom && preferredKingdom !== 'auto'
      ? BOTANICAL_KINGDOM_CATALOG[preferredKingdom]
      : null;

  const customParts = buildPartsLibraryPayloadForAI(
    14,
    kFilter?.allowedCanopies,
    kFilter?.allowedStems
  );

  const userPrompt =
    preferredKingdom && preferredKingdom !== 'auto'
      ? `[reino:${preferredKingdom}] ${cleanDesc}`
      : cleanDesc;

  const response = await fetch('/api/ai/design-from-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(35000),
    body: JSON.stringify({
      description: userPrompt,
      kingdomGuide,
      customParts,
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok || !payload?.result) {
    throw new Error(payload?.error || 'Gemini no pudo generar la especie desde texto.');
  }

  const res = payload.result;
  const resolvedKingdom: BotanicalKingdomId =
    typeof res?.kingdom === 'string' && BOTANICAL_KINGDOM_CATALOG[res.kingdom as BotanicalKingdomId]
      ? (res.kingdom as BotanicalKingdomId)
      : preferredKingdom && preferredKingdom !== 'auto'
      ? preferredKingdom
      : 'tree_bonsai';
  const stubPrepared = createTextOnlyPreparedStub(
    cleanDesc,
    {
      colorTrunk: res?.params?.colorTrunk,
      colorLeafMain: res?.params?.colorLeafMain,
      colorLeafTip: res?.params?.colorLeafTip,
      colorFlower: res?.params?.colorFlower,
      colorAccent: res?.params?.colorAccent,
    },
    resolvedKingdom,
    typeof res?.subfamily === 'string' ? res.subfamily : 'auto'
  );

  const cloudCfg: AiProviderConfig = {
    ...loadAiProviderConfig(),
    provider: 'cloud_default',
  };

  return finalizeAiPlantDesignPayload(
    res,
    payload.providerUsed || 'Gemini 2.5 Flash (Texto → 3D)',
    stubPrepared,
    userPrompt,
    cloudCfg,
    false,
    null
  );
}
