import {
  buildPartsLibraryPayloadForAI,
} from '../partsLibrary';

import {
  AiPlantDesignResult,
  PreparedPlantImage,
  SpeciesIdentificationPass,
} from './aiTypes';

import {
  finalizeAiPlantDesignPayload,
} from './finalizePayload';

import {
  buildCompactPreviewBase64,
  buildHeuristicIdentificationFromPrepared,
  identifySpeciesFirst,
  mapIdentificationToModularBlueprint,
} from './identification';

import {
  BOTANICAL_KINGDOM_CATALOG,
  BotanicalKingdomId,
} from './kingdomCatalog';

import {
  detectBotanicalKingdomFromPhoto,
} from './kingdomDetection';

import {
  tryBrowserDirectLocalAiDesign,
} from './localAiDesign';

import {
  AiProviderConfig,
  loadAiProviderConfig,
} from './providerConfig';

export async function designPlantFromImageWithAI(
  prepared: PreparedPlantImage,
  userNotes: string,
  aiConfigOverride?: AiProviderConfig,
  reconstructFromPhoto = true,
  confirmedIdentification?: SpeciesIdentificationPass | null
): Promise<AiPlantDesignResult> {
  const aiConfig = aiConfigOverride || loadAiProviderConfig();
  const hasExplicitKingdom = /\[reino:\s*[a-z0-9_]+\]/i.test(userNotes || '');

  // Paso 1 Universal: Identificar primero especie + forma física + 3 colores reales (salvo modo offline o ya confirmado por IA/usuario)
  const hasRealConfirmedId =
    Boolean(confirmedIdentification) &&
    (Boolean(confirmedIdentification?.userEdited) ||
      !String(confirmedIdentification?.providerUsed || '').startsWith('Pre-escaneo'));
  const activeIdPass: SpeciesIdentificationPass = hasRealConfirmedId
    ? confirmedIdentification!
    : aiConfig.provider === 'local_vision_offline'
    ? buildHeuristicIdentificationFromPrepared(prepared)
    : await identifySpeciesFirst(prepared, aiConfig, userNotes);

  const idCameFromAiOrUser =
    hasRealConfirmedId ||
    !String(activeIdPass.providerUsed || '').startsWith('Pre-escaneo');
  const effectiveUserNotes =
    idCameFromAiOrUser && !hasExplicitKingdom
      ? `[reino:${activeIdPass.kingdom}] Especie identificada: ${activeIdPass.speciesCommon} (${activeIdPass.scientificName}), tronco=${activeIdPass.trunkShape}, copa=${activeIdPass.canopyType}. ${userNotes}`.trim()
      : userNotes;

  const stage1Initial = detectBotanicalKingdomFromPhoto(
    prepared.visionFeatures,
    prepared.photoSculptData,
    effectiveUserNotes
  );
  const routedKingdom: BotanicalKingdomId =
    !hasExplicitKingdom && BOTANICAL_KINGDOM_CATALOG[activeIdPass.kingdom]
      ? activeIdPass.kingdom
      : stage1Initial.kingdom;
  const kMetaInitial = BOTANICAL_KINGDOM_CATALOG[routedKingdom];
  const unifiedLibraryParts = buildPartsLibraryPayloadForAI(
    12,
    kMetaInitial.allowedCanopies,
    kMetaInitial.allowedStems
  );

  // 1. If user selected Local AI (Ollama / LM Studio), try direct browser connection first (448px image, 4096 ctx)!
  if (
    aiConfig.provider === 'ollama' ||
    aiConfig.provider === 'lmstudio' ||
    aiConfig.provider === 'llamacpp_openai'
  ) {
    const directLocal = await tryBrowserDirectLocalAiDesign(
      prepared,
      effectiveUserNotes,
      aiConfig,
      false,
      activeIdPass
    );
    if (directLocal) {
      return finalizeAiPlantDesignPayload(
        directLocal.result,
        directLocal.providerUsed,
        prepared,
        effectiveUserNotes,
        aiConfig,
        reconstructFromPhoto,
        activeIdPass
      );
    }
  }

  const enrichedVisionFeatures = {
    ...prepared.visionFeatures,
    maxBranchColumns: prepared.photoSculptData.maxBranchColumns ?? 1,
    hasMultiBranchGaps: prepared.photoSculptData.hasMultiBranchGaps ?? false,
    stemTopFrac: prepared.photoSculptData.stemTopFrac ?? 0.28,
  };

  const backendTimeoutMs =
    aiConfig.provider === 'local_vision_offline'
      ? 12000
      : aiConfig.provider === 'cloud_default'
      ? 85000
      : 125000;

  let payload: any = null;
  try {
    const step2ImageBase64 =
      aiConfig.provider !== 'local_vision_offline'
        ? await buildCompactPreviewBase64(prepared)
        : prepared.imageBase64;
    const response = await fetch('/api/ai/design-plant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(backendTimeoutMs),
      body: JSON.stringify({
        imageBase64: step2ImageBase64,
        mimeType: 'image/jpeg',
        userNotes: effectiveUserNotes.trim(),
        visionFeatures: enrichedVisionFeatures,
        aiConfig,
        customParts: unifiedLibraryParts,
        confirmedIdentification: activeIdPass,
      }),
    });
    payload = await response.json().catch(() => null);
  } catch {
    payload = null;
  }

  // 2. If Cloud or Server Ollama returned a fallback ("Síntesis Morfológica Local" or "Visión Local"),
  // automatically try the fast browser-direct Ollama path!
  if (
    payload &&
    typeof payload.providerUsed === 'string' &&
    (payload.providerUsed.includes('Cloud 4') ||
      payload.providerUsed.includes('Cloud 5') ||
      payload.providerUsed.includes('Cloud Timeout') ||
      payload.providerUsed.includes('Visión Local'))
  ) {
    const autoLocal = await tryBrowserDirectLocalAiDesign(
      prepared,
      effectiveUserNotes,
      aiConfig,
      true,
      activeIdPass
    );
    if (autoLocal) {
      payload = autoLocal;
    }
  }

  // 3. Si Step 2 no vino de un VLM real (error de red o Síntesis Morfológica Local / offline),
  // aplicar el Router Universal Paso 1→2 para preservar la especie/reino/partes del Paso 1.
  const isStep2UnconfirmedFallback =
    !payload ||
    !payload.result ||
    (typeof payload.providerUsed === 'string' &&
      (payload.providerUsed.includes('Síntesis Morfológica Local') ||
        payload.providerUsed.includes('Visión Local') ||
        payload.providerUsed === 'local_vision_offline'));

  if (isStep2UnconfirmedFallback) {
    const bpRouter = mapIdentificationToModularBlueprint(activeIdPass);
    payload = {
      providerUsed:
        aiConfig.provider === 'ollama'
          ? 'Router Universal Paso 1→2 (Ollama Local no completó Paso 2)'
          : 'Router Universal Paso 1→2',
      result: {
        _fromUniversalRouter: true,
        kingdom: activeIdPass.kingdom,
        subfamily: bpRouter.subfamily,
        identifiedName: activeIdPass.speciesCommon,
        scientificName: activeIdPass.scientificName,
        reasoningSummary: `Paso 1 (${activeIdPass.speciesCommon}) → Router Universal (${bpRouter.stemStructure} + ${bpRouter.canopyElement}${bpRouter.matchedLibraryPartName ? ` · Biblioteca: ${bpRouter.matchedLibraryPartName}` : ''}).`,
        customElement: {
          name: activeIdPass.speciesCommon,
          ...(bpRouter.matchedLibraryPartPatch || {}),
          stemStructure: bpRouter.stemStructure,
          canopyElement: bpRouter.canopyElement,
          surfaceElement: bpRouter.surfaceElement,
          hangingElement: bpRouter.hangingElement,
          branchSpread: bpRouter.branchSpread,
        },
        params: {
          engine: 'composed_custom',
          foliageType: bpRouter.foliageType,
          barkType: bpRouter.barkType,
          tonalMode: bpRouter.tonalMode,
          radius: bpRouter.radius,
          leafScale: bpRouter.leafScale,
          showRoots: bpRouter.showRoots,
          ...bpRouter.colors,
        },
      },
    };
  }

  return finalizeAiPlantDesignPayload(
    payload.result,
    payload.providerUsed,
    prepared,
    effectiveUserNotes,
    aiConfig,
    reconstructFromPhoto,
    activeIdPass
  );
}
