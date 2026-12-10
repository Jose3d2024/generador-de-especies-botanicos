import {
  buildPartsLibraryPayloadForAI,
} from '../partsLibrary';

import {
  PreparedPlantImage,
  SpeciesIdentificationPass,
} from './aiTypes';

import {
  mapIdentificationToModularBlueprint,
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
  AiProviderConfig,
  isVisionCapableModelName,
} from './providerConfig';

/**
 * Direct Browser -> Local Ollama / LM Studio VLM Call:
 * Uses the 2-Stage Kingdom-First prompt so the LLM first identifies the Macro-Category
 * (Flor, Suculenta/Cactus, Árbol/Bonsái, Planta/Helecho, Hongo/Seta, Coral/Marino, Carnívora, Cristal/Xeno)
 * and only chooses stems & canopies allowed within that category!
 */
export async function tryBrowserDirectLocalAiDesign(
  prepared: PreparedPlantImage,
  userNotes: string,
  aiConfig: AiProviderConfig,
  forceTryOllamaOnCloudFail = false,
  confirmedId?: SpeciesIdentificationPass | null
): Promise<{ result: any; providerUsed: string } | null> {
  const provider = forceTryOllamaOnCloudFail ? 'ollama' : aiConfig.provider;
  if (provider !== 'ollama' && provider !== 'lmstudio' && provider !== 'llamacpp_openai') {
    return null;
  }

  let fastBase64 = prepared.imageBase64;
  if (typeof document !== 'undefined') {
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
        fastBase64 = c.toDataURL('image/jpeg', 0.78).split(',')[1] || fastBase64;
      }
    } catch {
      // use prepared.imageBase64
    }
  }

  const vf = prepared.visionFeatures;
  const bp = prepared.photoSculptData;
  const hasExplicitKingdomTag = /\[reino:\s*[a-z0-9_]+\]/i.test(userNotes || '');
  const stage1Heuristic = detectBotanicalKingdomFromPhoto(vf, bp, userNotes);
  const effectiveStage1Kingdom: BotanicalKingdomId =
    !hasExplicitKingdomTag && confirmedId?.kingdom && BOTANICAL_KINGDOM_CATALOG[confirmedId.kingdom]
      ? confirmedId.kingdom
      : stage1Heuristic.kingdom;
  const stage1 = {
    ...stage1Heuristic,
    kingdom: effectiveStage1Kingdom,
  };

  const kMetaStage1 = BOTANICAL_KINGDOM_CATALOG[stage1.kingdom];
  const relevantLibraryParts = buildPartsLibraryPayloadForAI(
    10,
    kMetaStage1.allowedCanopies,
    kMetaStage1.allowedStems
  );
  const confirmedBlueprintHint = confirmedId
    ? mapIdentificationToModularBlueprint(confirmedId)
    : null;
  const confirmedIdBlock = confirmedId
    ? `\nIDENTIFICACIÓN CONFIRMADA (PASO 1):
- Especie: "${confirmedId.speciesCommon}" (${confirmedId.scientificName}), Reino="${confirmedId.kingdom}"
- Anatomía base sugerida: trunkShape="${confirmedId.trunkShape}" -> "${confirmedBlueprintHint?.stemStructure}", canopyType="${confirmedId.canopyType}" -> "${confirmedBlueprintHint?.canopyElement}", bark="${confirmedBlueprintHint?.barkType}", tonalMode="${confirmedBlueprintHint?.tonalMode}"
- Colores reales del sujeto: trunk=${confirmedId.trueColors.trunk}, foliageOrPetals=${confirmedId.trueColors.foliageOrPetals}, accent=${confirmedId.trueColors.accent}${
        confirmedId.canopyType === 'unique_shape'
          ? '\n- IMPORTANTE: El Paso 1 marcó "unique_shape": sintetiza una pieza NUEVA con "procedural_lathe_head" ("latheProfileRadii") o "custom_spline_leaf_crown" ("petalContourProfile").'
          : ''
      }`
    : '';

  const libraryPartsHint =
    relevantLibraryParts.length > 0
      ? `\nPIEZAS REUTILIZABLES DE LA BIBLIOTECA (úsalas si encajan):\n${relevantLibraryParts
          .map((p) => `- [${p.category}] "${p.name}": ${JSON.stringify(p.element)}`)
          .join('\n')}`
      : '';

  const validBarksStr =
    'birch_lenticels | amber_peeling_bark | paperbark_melaleuca | exfoliating_plates | bungeana_white_camouflage | plated_conifer | orange_fissure_pine | deep_fissured | ancient_crag_oak | stringybark_cedar | twisted_juniper_fibers | smooth_beech_lichen | lichen_crust_stone | eucalyptus_rainbow | mossy_deadwood | ceiba_spiny_bark | palm_ringed_bark | bamboo_culm | cactus_ribs | smooth_ash';

  const validShadersStr =
    'natural_botanical | bioluminescent_abyss | voronoi_cracked | iridescent_chitin | translucent_jelly | tri_tone_xenogradient | striated_banded | cel_concept_art | spectral_thermal | spotted_orchid_mottled | velvet_spore_dust | veined_vascular_rib | phosphor_mycelial_rim | freckled_polka_spots | jaguar_rosette_mottled | zebra_tiger_stripes | stained_glass_venation | marbled_polychrome_swirl | picotee_rimmed_petal | cosmic_speckled_dust | iridescent_dragon_scales | chlorophyll_variegated | caladium_neon_vein | dalmatian_ink_splatter | rainbow_umbel_spectrum | obsidian_gold_ember_rim | nebula_biolum_crystal | translucent_crystal_glass | biolum_translucent_fungi';

  const synthesisRule = `
REGLA DE PIEZAS NUEVAS VS BIBLIOTECA:
- Si la silueta encaja con una pieza nativa o de la biblioteca, reutilízala directamente.
- Si la forma de la flor/hoja/cáliz NO existe en la biblioteca, sintetiza una pieza NUEVA eligiendo:
  1) "canopyElement": "procedural_lathe_head", "synthesizedHeadTopology": "revolved_lathe_chalice" y añade "latheProfileRadii": [6 números entre 0.08 y 1.25 de base a ápice] (para cálices, setas raras, jarras, urnas).
  2) "canopyElement": "custom_spline_leaf_crown", "synthesizedHeadTopology": "spline_petal_corona" y añade "petalContourProfile": [7 números entre 0.05 y 1.25], "petalCupping": (-0.5..0.9), "petalTwistDeg": (0..65), "petalMarginWave": (0..0.4) (para hojas o pétalos con silueta única).`;

  const buildUnbiasedKingdomGuide = (): string =>
    BOTANICAL_KINGDOM_LIST.map(
      (k) =>
        `- "${k.id}" (${k.label}) | subfamilies: ${k.subfamilies.map((s) => s.id).join(', ')} | stems: ${k.allowedStems.slice(0, 5).join(', ')} | canopies: ${k.allowedCanopies.join(', ')}`
    ).join('\n');

  let promptText = '';
  if (hasExplicitKingdomTag) {
    const kMeta = kMetaStage1;
    const subIds = kMeta.subfamilies.map((s) => s.id).join(' | ');
    const allowedStemsStr = kMeta.allowedStems.join(' | ');
    const allowedCanopiesStr = kMeta.allowedCanopies.join(' | ');
    promptText = `PASO 1: El usuario eligió el REINO "${stage1.kingdom}" y SUBTIPO "${stage1.subfamily !== 'auto' ? stage1.subfamily : subIds}".
PASO 2: A partir de esa categoría (${kMeta.label}), elige ÚNICAMENTE piezas 3D compatibles o sintetiza una pieza nueva según la regla:${confirmedIdBlock}${libraryPartsHint}${synthesisRule}

Devuelve SOLO JSON válido:
{
  "kingdom": "${stage1.kingdom}",
  "subfamily": "${stage1.subfamily !== 'auto' ? stage1.subfamily : subIds}",
  "identifiedName": "Nombre descriptivo en español de la especie de la imagen",
  "scientificName": "Nombre científico",
  "reasoningSummary": "1º Qué tipo de organismo es (${kMeta.shortLabel}) y 2º su morfología",
  "recommendedBase": "${kMeta.defaultBase}",
  "recommendedBg": "dark_studio",
  "customElement": {
    "name": "Nombre parte",
    "stemStructure": "${allowedStemsStr}",
    "canopyElement": "${allowedCanopiesStr} | procedural_lathe_head | custom_spline_leaf_crown",
    "surfaceElement": "smooth_striated | moss_lichen_bark | fleshy_tubercles_warts | cactus_areole_spine_bursts | rhomboid_pinecone_scales | biolum_nodule_pustules | braided_vines | curved_thorns_spines | shelf_fungi_conks",
    "hangingElement": "none | weeping_filaments | aerial_root_curtains | mycelial_fuzz | curling_tendrils",
    "synthesizedHeadTopology": "none | spherical_umbel_rays | revolved_lathe_chalice | layered_petal_starburst | hanging_bell_raceme | spline_petal_corona",
    "synthesizedTipPrimitive": "none",
    "synthesizedBasalFoliage": "none | long_grass_blades | broad_rosette_leaves",
    "stemCount": ${bp.maxBranchColumns ?? 1},
    "lobeCount": ${bp.lobeCount ?? 7},
    "petalOpenness": 0.72
  },
  "params": {
    "barkType": "${validBarksStr}",
    "tonalMode": "${validShadersStr}",
    "emissiveIntensity": 0.0,
    "wetnessGloss": 0.35,
    "iridescenceAmount": 0.15,
    "patternScale": 1.15,
    "patternContrast": 0.8,
    "translucency": 0.0,
    "multiColorEnabled": false,
    "height": ${Number(Math.max(3.0, Math.min(6.0, bp.aspectRatio * 3.4)).toFixed(1))},
    "radius": 0.34,
    "colorTrunk": "${vf.colorTrunk}",
    "colorLeafMain": "${vf.colorLeafMain}",
    "colorLeafTip": "${vf.colorLeafTip}",
    "colorFlower": "${vf.colorFlower}",
    "colorAccent": "${vf.colorAccent}"
  }
}${userNotes ? `\nNotas del usuario: ${userNotes}` : ''}`;
  } else {
    promptText = `Observa la IMAGEN directamente. Identifica primero la especie u organismo real que aparece en la fotografía (flor, seta/hongo, suculenta/cactus, helecho/planta foliar, coral marino, planta carnívora, cristal/xeno o árbol/bonsái). NO devuelvas bonsái ni "cloud_bonsai_pads" salvo que la imagen muestre claramente un árbol leñoso en miniatura.

8 REINOS Y PIEZAS COMPATIBLES (elige primero el reino real y luego un subtipo + piezas de ese reino):
${buildUnbiasedKingdomGuide()}${confirmedIdBlock}${libraryPartsHint}${synthesisRule}

Devuelve SOLO JSON válido con esta estructura exacta:
{
  "kingdom": "flower | succulent_cactus | herb_fern_plant | fungus_mushroom | coral_marine | carnivorous_trap | alien_crystal_xeno | tree_bonsai",
  "subfamily": "id_exacto_del_subtipo_dentro_del_reino",
  "identifiedName": "Nombre real en español de la flor, seta, planta, coral o árbol de la foto",
  "scientificName": "Nombre científico real o aproximado",
  "reasoningSummary": "1º Qué organismo exacto se ve en la imagen y 2º su morfología",
  "recommendedBase": "mossy_forest_floor | desert_dunes | alpine_granite | temperate_forest | aquatic_reef_seabed | exoplanetary_crater",
  "recommendedBg": "dark_studio",
  "customElement": {
    "name": "Nombre de parte",
    "stemStructure": "tallo_compatible_del_reino",
    "canopyElement": "copa_o_flor_o_sombrero_compatible_del_reino | procedural_lathe_head | custom_spline_leaf_crown",
    "surfaceElement": "smooth_striated | moss_lichen_bark | fleshy_tubercles_warts | cactus_areole_spine_bursts | rhomboid_pinecone_scales | biolum_nodule_pustules | braided_vines | curved_thorns_spines | shelf_fungi_conks",
    "hangingElement": "none | weeping_filaments | aerial_root_curtains | mycelial_fuzz | curling_tendrils",
    "synthesizedHeadTopology": "none | spherical_umbel_rays | revolved_lathe_chalice | layered_petal_starburst | hanging_bell_raceme | spline_petal_corona",
    "synthesizedTipPrimitive": "none",
    "synthesizedBasalFoliage": "none | long_grass_blades | broad_rosette_leaves",
    "stemCount": ${bp.maxBranchColumns ?? 1},
    "lobeCount": ${bp.lobeCount ?? 7},
    "petalOpenness": 0.72
  },
  "params": {
    "barkType": "${validBarksStr}",
    "tonalMode": "${validShadersStr}",
    "emissiveIntensity": 0.0,
    "wetnessGloss": 0.35,
    "iridescenceAmount": 0.15,
    "patternScale": 1.15,
    "patternContrast": 0.8,
    "translucency": 0.0,
    "multiColorEnabled": false,
    "height": ${Number(Math.max(3.0, Math.min(6.0, bp.aspectRatio * 3.4)).toFixed(1))},
    "radius": 0.34,
    "colorTrunk": "${vf.colorTrunk}",
    "colorLeafMain": "${vf.colorLeafMain}",
    "colorLeafTip": "${vf.colorLeafTip}",
    "colorFlower": "${vf.colorFlower}",
    "colorAccent": "${vf.colorAccent}"
  }
}${userNotes ? `\nNotas del usuario: ${userNotes}` : ''}`;
  }

  const parseLooseJson = (raw: string): any | null => {
    const clean = raw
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
  };

  try {
    if (provider === 'ollama') {
      const base = (aiConfig.endpointUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      let model = aiConfig.modelName || 'qwen2.5vl:3b';
      let hasVisionModelListInfo = false;

      // Query installed Ollama models and ALWAYS prefer a Vision-capable model over text-only models
      try {
        const tagsR = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2000) });
        if (tagsR.ok) {
          const tagsD = await tagsR.json();
          const list: string[] = Array.isArray(tagsD?.models)
            ? tagsD.models.map((m: any) => String(m.name || m.model || '')).filter(Boolean)
            : [];
          if (list.length > 0) {
            hasVisionModelListInfo = true;
            const exactOrPrefix = !forceTryOllamaOnCloudFail
              ? list.find((m) => m === model || m.startsWith(`${model}:`))
              : undefined;
            const preferredVision = list.find((m) => isVisionCapableModelName(m));
            if (exactOrPrefix && isVisionCapableModelName(exactOrPrefix)) {
              model = exactOrPrefix;
            } else if (preferredVision) {
              model = preferredVision;
            } else {
              model = exactOrPrefix || list[0];
            }
          }
        }
      } catch {
        // continue with configured model
      }

      const paletteOnlyHint = `\nReferencia neutra de paleta extraída de la foto (confía primero en lo que ves en la imagen): proporción=${bp.aspectRatio}, base=${vf.colorTrunk}, cuerpo=${vf.colorLeafMain}, punta=${vf.colorLeafTip}, flor=${vf.colorFlower}, acento=${vf.colorAccent}.`;
      const neutralTextContext = `${promptText}\n\nMEDICIONES NEUTRAS 2D (el modelo no soporta imagen directa):
- Proporción Alto/Ancho: ${bp.aspectRatio} (fin de tallo: ${Math.round((bp.stemTopFrac ?? 0.28) * 100)}%)
- Ramificación/Columnas: ${bp.maxBranchColumns ?? 1} columnas (${bp.hasMultiBranchGaps ? 'elementos separados con huecos' : 'silueta compacta'})
- Contorno: spikiness=${vf.edgeSpikiness}, islasSuperiores=${vf.upperCapIslands}, moteado=${vf.capSpotVariance}, talloVerdeBasal=${vf.hasGreenBasalStem ?? false}
- Paleta Extraída: base=${vf.colorTrunk}, principal=${vf.colorLeafMain}, punta=${vf.colorLeafTip}, flor=${vf.colorFlower}, acento=${vf.colorAccent} (tono=${vf.dominantHueCategory}, ratioNaranja=${vf.warmOrangeRatio}).`;

      const isQwen3Vl = /qwen3-?vl/i.test(model);

      const callOllama = async (sendImage: boolean, useJsonFormat: boolean, sendThinkFlag = true) => {
        const bodyObj: any = {
          model,
          stream: false,
          keep_alive: '15m',
          options: { temperature: aiConfig.temperature ?? 0.15, num_predict: 700, num_ctx: 4096 },
          messages: [
            sendImage
              ? {
                  role: 'user',
                  content: `${promptText}${paletteOnlyHint}`,
                  images: [fastBase64],
                }
              : {
                  role: 'user',
                  content: neutralTextContext,
                },
          ],
        };
        if (sendThinkFlag) bodyObj.think = false;
        if (useJsonFormat) bodyObj.format = 'json';
        return fetch(`${base}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(90000),
          body: JSON.stringify(bodyObj),
        }).catch(() => null);
      };

      const shouldSendImage = !hasVisionModelListInfo || isVisionCapableModelName(model);
      let usedTextOnlyFallback = !shouldSendImage;
      // En qwen3-vl evitamos format:'json' en el primer intento para que no se bloquee con la imagen
      let r = await callOllama(shouldSendImage, !isQwen3Vl, true);

      if (r && !r.ok && (r.status === 400 || r.status === 500)) {
        const errText = await r.text().catch(() => '');
        const lowerErr = errText.toLowerCase();
        const unsupportedImg =
          lowerErr.includes('multimodal') ||
          lowerErr.includes('does not support image') ||
          lowerErr.includes('vision');
        if (shouldSendImage && !unsupportedImg) {
          r = await callOllama(true, false, false);
        }
        if (r && !r.ok && r.status === 400) {
          r = await callOllama(false, !isQwen3Vl, false);
          usedTextOnlyFallback = true;
        }
      }

      if (!r || !r.ok) return null;
      const d = await r.json();
      const rawReply =
        d?.message?.content || d?.response || d?.message?.thinking || '';
      let parsed = parseLooseJson(rawReply);
      if (!parsed || !(parsed.customElement || parsed.identifiedName || parsed.kingdom)) {
        // Esquema estricto/estructurado falló → reintenta con format:'json' simple
        const rSimple = await callOllama(shouldSendImage, true, false);
        if (rSimple && rSimple.ok) {
          const dSimple = await rSimple.json();
          const rawSimple =
            dSimple?.message?.content || dSimple?.response || dSimple?.message?.thinking || '';
          parsed = parseLooseJson(rawSimple);
        }
      }
      if (parsed && (parsed.customElement || parsed.identifiedName || parsed.kingdom)) {
        return {
          result: parsed,
          providerUsed: usedTextOnlyFallback
            ? `Ollama Local (${model} · solo texto)`
            : `Ollama Local (${model} · Visión)`,
        };
      }
    } else {
      const base = (
        aiConfig.endpointUrl ||
        (provider === 'lmstudio' ? 'http://127.0.0.1:1234/v1' : 'http://127.0.0.1:8080/v1')
      ).replace(/\/+$/, '');
      const url = base.endsWith('/v1') ? `${base}/chat/completions` : `${base}/v1/chat/completions`;
      const model = aiConfig.modelName || 'local-vision-model';
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(55000),
        body: JSON.stringify({
          model,
          temperature: aiConfig.temperature ?? 0.25,
          max_tokens: 420,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: promptText },
                { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${fastBase64}` } },
              ],
            },
          ],
        }),
      });
      if (!r.ok) return null;
      const d = await r.json();
      const parsed = parseLooseJson(d?.choices?.[0]?.message?.content || '');
      if (parsed && (parsed.customElement || parsed.identifiedName || parsed.kingdom)) {
        return { result: parsed, providerUsed: `LM Studio Directo (${model})` };
      }
    }
  } catch {
    return null;
  }
  return null;
}
