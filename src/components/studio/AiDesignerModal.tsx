import { useEffect } from 'react';
import {
  Upload,
  RefreshCw,
  Check,
  HardDrive,
  ImagePlus,
  Wand2,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  SpeciesIdentificationPass,
  TRUNK_SHAPE_LABELS,
  CANOPY_TYPE_LABELS,
  AiProviderId,
  AI_PROVIDER_META,
  BotanicalKingdomId,
  BOTANICAL_KINGDOM_CATALOG,
  BOTANICAL_KINGDOM_LIST,
} from '../../utils/aiPlantDesigner';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function AiDesignerModal({ studio }: { studio: StudioState }) {
  const {
    aiModalOpen,
    setAiModalOpen,
    aiConfigTabOpen,
    setAiConfigTabOpen,
    aiProviderConfig,
    detectedLocalModels,
    aiDetectStatus,
    aiPreparedImage,
    aiIdentification,
    setAiIdentification,
    aiIdentifying,
    aiSelectedKingdom,
    setAiSelectedKingdom,
    aiSelectedSubfamily,
    setAiSelectedSubfamily,
    aiUserNotes,
    setAiUserNotes,
    aiDirectPhotoSculpt,
    setAiDirectPhotoSculpt,
    aiLoading,
    aiError,
    textSpeciesPrompt,
    setTextSpeciesPrompt,
    isGeneratingText,
    aiFileInputRef,
    runStep1Identification,
    handleSelectAiImageFile,
    updateAiConfig,
    handleSelectAiProvider,
    handleDetectLocalModels,
    handleCreateFromText,
    handleRunAiPlantDesign,
  } = studio;
  useEffect(() => {
    if (aiIdentification && (aiIdentification.confidencePct ?? 0) >= 80 && !aiIdentification.userEdited) {
      setAiSelectedKingdom(aiIdentification.detectedKingdom ?? aiIdentification.kingdom);
    }
  }, [aiIdentification, setAiSelectedKingdom]);
  return (
    <>
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => !aiLoading && setAiModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-[#0f1723] border border-emerald-500/45 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#131e2e] border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                  <Wand2 className="w-4 h-4 text-emerald-300" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">
                    Diseñador Botánico IA & Configuración de Motor (Local / Nube)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Motor activo:{' '}
                    <span className="text-emerald-300 font-semibold">
                      {AI_PROVIDER_META[aiProviderConfig.provider].label}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setAiConfigTabOpen((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer border transition-colors ${
                    aiConfigTabOpen
                      ? 'bg-violet-500 text-slate-950 border-violet-400'
                      : 'bg-slate-800/90 hover:bg-slate-700 text-violet-200 border-violet-400/40'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  {aiConfigTabOpen ? 'Ver Subida de Imagen' : 'Configuración IA (Ollama / Local)'}
                </button>
                <button
                  onClick={() => !aiLoading && setAiModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  title="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3.5 overflow-y-auto studio-scroll">
              {/* PANEL DE CONFIGURACIÓN DE PROVEEDOR IA (Ollama, LM Studio, Llama.cpp, Offline, Nube) */}
              {aiConfigTabOpen && (
                <div className="bg-[#0b121c] border border-violet-500/45 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5 text-violet-400" />
                      Configuración de Motor IA (Ejecución en PC Local o Nube)
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-500/35">
                      Guardado en tu navegador
                    </span>
                  </div>

                  {/* Selector de Proveedor IA */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-300 block">
                      1. Selecciona con qué IA quieres que funcione la aplicación:
                    </label>
                    <div className="grid grid-cols-1 gap-1.5">
                      {(Object.keys(AI_PROVIDER_META) as AiProviderId[]).map((provId) => {
                        const meta = AI_PROVIDER_META[provId];
                        const isSelected = aiProviderConfig.provider === provId;
                        return (
                          <button
                            key={provId}
                            type="button"
                            onClick={() => handleSelectAiProvider(provId)}
                            className={`w-full text-left p-2.5 rounded-lg border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                              isSelected
                                ? 'bg-violet-950/60 border-violet-400 shadow-xs'
                                : 'bg-[#111926] border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    isSelected ? 'bg-emerald-400' : 'bg-slate-600'
                                  }`}
                                />
                                {meta.label}
                              </div>
                              <p className="text-[10px] text-slate-400 leading-snug">
                                {meta.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Opciones específicas para motores locales (Ollama, LM Studio, Llama.cpp / LocalAI) */}
                  {(aiProviderConfig.provider === 'ollama' ||
                    aiProviderConfig.provider === 'lmstudio' ||
                    aiProviderConfig.provider === 'llamacpp_openai') && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-800/90">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-medium text-slate-300">
                            2. URL del Servidor Local ({AI_PROVIDER_META[aiProviderConfig.provider].shortLabel}):
                          </label>
                          <button
                            type="button"
                            onClick={handleDetectLocalModels}
                            disabled={aiDetectStatus.loading}
                            className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${aiDetectStatus.loading ? 'animate-spin' : ''}`}
                            />
                            Detectar Modelos en mi PC
                          </button>
                        </div>
                        <input
                          type="text"
                          value={aiProviderConfig.endpointUrl}
                          onChange={(e) => updateAiConfig({ endpointUrl: e.target.value })}
                          placeholder={AI_PROVIDER_META[aiProviderConfig.provider].defaultEndpoint}
                          className="w-full bg-[#131d2b] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      {aiDetectStatus.message && (
                        <div
                          className={`px-2.5 py-1.5 rounded text-[11px] border flex items-center gap-1.5 ${
                            aiDetectStatus.ok
                              ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                              : 'bg-amber-950/60 border-amber-500/50 text-amber-200'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>{aiDetectStatus.message}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-300 block">
                            3. Modelos Sugeridos / Detectados:
                          </label>
                          <select
                            value={
                              (detectedLocalModels.length > 0
                                ? detectedLocalModels
                                : AI_PROVIDER_META[aiProviderConfig.provider].suggestedModels
                              ).includes(aiProviderConfig.modelName)
                                ? aiProviderConfig.modelName
                                : 'custom'
                            }
                            onChange={(e) => {
                              if (e.target.value !== 'custom') {
                                updateAiConfig({ modelName: e.target.value });
                              }
                            }}
                            className="w-full bg-[#131d2b] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200"
                          >
                            {(detectedLocalModels.length > 0
                              ? detectedLocalModels
                              : AI_PROVIDER_META[aiProviderConfig.provider].suggestedModels
                            ).map((mName) => (
                              <option key={mName} value={mName}>
                                {mName}
                              </option>
                            ))}
                            <option value="custom">Otro modelo personalizado...</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-300 block">
                            Nombre exacto del modelo:
                          </label>
                          <input
                            type="text"
                            value={aiProviderConfig.modelName}
                            onChange={(e) => updateAiConfig({ modelName: e.target.value })}
                            placeholder="Ej: llama3.2-vision, llava, qwen2.5-vl..."
                            className="w-full bg-[#131d2b] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <div className="text-[10px] text-slate-400 bg-[#111926] border border-slate-800 rounded p-2">
                        💡 {AI_PROVIDER_META[aiProviderConfig.provider].helpHint}
                      </div>
                    </div>
                  )}

                  {/* Temperatura y Fallback */}
                  <div className="pt-2 border-t border-slate-800/90 space-y-2">
                    <SliderControl
                      label="Temperatura Creativa del Modelo IA"
                      value={aiProviderConfig.temperature}
                      min={0.0}
                      max={1.0}
                      step={0.05}
                      onChange={(v) => updateAiConfig({ temperature: v })}
                    />

                    <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-1">
                      <span>
                        Respaldo morfológico automático si el servidor local está apagado
                      </span>
                      <input
                        type="checkbox"
                        checked={aiProviderConfig.autoFallback}
                        onChange={(e) => updateAiConfig({ autoFallback: e.target.checked })}
                        className="accent-emerald-500 w-4 h-4"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Gemini Text-to-3D Generator (no photo needed) */}
              <div className="rounded-xl border border-emerald-500/35 bg-[#0a1420] p-3 space-y-2 text-left">
                <label className="text-xs font-semibold text-emerald-300 block">
                  ✨ Crear cualquier especie por descripción (Gemini 2.5 Flash · Sin foto)
                </label>
                <textarea
                  rows={2}
                  value={textSpeciesPrompt}
                  onChange={(e) => setTextSpeciesPrompt(e.target.value)}
                  disabled={isGeneratingText || aiLoading}
                  placeholder='Ej: "Agave americana en floración amarilla con roseta azulada" o "Seta bioluminiscente azul con velo de encaje"'
                  className="w-full rounded-lg bg-[#070d15] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 resize-none"
                />
                <button
                  type="button"
                  disabled={isGeneratingText || aiLoading || !textSpeciesPrompt.trim()}
                  onClick={handleCreateFromText}
                  className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs py-2 transition cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  {isGeneratingText
                    ? 'Diseñando especie y piezas 3D con Gemini...'
                    : '✨ Describir y Fabricar 3D con Gemini'}
                </button>
              </div>

              {/* Drag & Drop / Click File Zone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) handleSelectAiImageFile(dropped);
                }}
                onClick={() => !aiLoading && aiFileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700 hover:border-emerald-400/70 rounded-xl bg-[#0a1019] p-4 transition-colors cursor-pointer flex flex-col items-center justify-center gap-2 text-center"
              >
                {aiPreparedImage ? (
                  <div className="flex items-center gap-3.5 w-full text-left">
                    <img
                      src={aiPreparedImage.previewDataUrl}
                      alt="Imagen subida"
                      className="w-24 h-24 rounded-lg object-cover border border-emerald-500/40 shrink-0 bg-slate-900"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-emerald-300">
                        Imagen lista para análisis botánico 3D
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">
                        Se analizará con{' '}
                        <strong className="text-violet-300">
                          {AI_PROVIDER_META[aiProviderConfig.provider].shortLabel}
                          {aiProviderConfig.provider === 'ollama' ||
                          aiProviderConfig.provider === 'lmstudio' ||
                          aiProviderConfig.provider === 'llamacpp_openai'
                            ? ` (${aiProviderConfig.modelName})`
                            : ''}
                        </strong>
                        .
                      </p>
                      <span className="inline-block text-[11px] text-sky-400 underline">
                        Cambiar imagen o arrastrar otra...
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="w-10 h-10 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
                      <ImagePlus className="w-5 h-5 text-emerald-300" />
                    </div>
                    <div className="text-xs font-semibold text-slate-200">
                      Haz clic para subir o arrastra aquí una imagen
                    </div>
                    <p className="text-[11px] text-slate-400 max-w-sm">
                      Admite fotos reales, láminas botánicas o bocetos de árboles, pinos, cactus, palmeras, musgos, setas, corales o algas (JPG, PNG, WEBP).
                    </p>
                  </>
                )}
              </div>

              {/* Interactive Step 1 Identification Card (Universal 2-Step Pipeline: Identify first -> Build 3D next) */}
              {aiPreparedImage && aiIdentification && (
                <div className="bg-[#08131d] border border-emerald-500/45 rounded-lg p-2.5 space-y-2 text-left">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-[10.5px] font-semibold text-emerald-300 flex items-center gap-1.5">
                      <span>
                        {aiIdentifying ? '⏳' : '✨'} Paso 1: Identificación Botánica Universal
                      </span>
                      {aiIdentification.providerUsed && !aiIdentifying && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] text-emerald-200 font-normal">
                          {aiIdentification.providerUsed}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={aiIdentifying || aiLoading}
                      onClick={() => void runStep1Identification(aiPreparedImage, aiUserNotes)}
                      className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-50 border border-emerald-400/40 text-[10px] font-medium text-emerald-200 cursor-pointer"
                    >
                      {aiIdentifying ? 'Identificando...' : '🔄 Re-identificar'}
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-200 bg-[#0d1826] border border-slate-700/80 rounded px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      Detectado:{' '}
                      <strong className="text-emerald-200">
                        {aiIdentification.speciesCommon}
                      </strong>{' '}
                      <span className="text-slate-400 italic">
                        ({aiIdentification.scientificName})
                      </span>{' '}
                      · {TRUNK_SHAPE_LABELS[aiIdentification.trunkShape]} ·{' '}
                      {CANOPY_TYPE_LABELS[aiIdentification.canopyType]}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px]">
                    <div>
                      <label className="text-[9.5px] text-slate-400 block mb-0.5">
                        Especie detectada (editable)
                      </label>
                      <input
                        type="text"
                        value={aiIdentification.speciesCommon}
                        onChange={(e) =>
                          setAiIdentification((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  speciesCommon: e.target.value,
                                  userEdited: true,
                                  providerUsed: 'Editado por usuario',
                                }
                              : prev
                          )
                        }
                        className="w-full bg-[#0d1522] border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                    <div>
                      <label className="text-[9.5px] text-slate-400 block mb-0.5">
                        Reino botánico
                      </label>
                      <select
                        value={aiIdentification.kingdom}
                        onChange={(e) =>
                          setAiIdentification((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  kingdom: e.target.value as BotanicalKingdomId,
                                  userEdited: true,
                                  providerUsed: 'Editado por usuario',
                                }
                              : prev
                          )
                        }
                        className="w-full bg-[#0d1522] border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
                      >
                        {BOTANICAL_KINGDOM_LIST.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.icon} {k.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[9.5px] text-slate-400 block mb-0.5">
                        Forma de tronco / tallo
                      </label>
                      <select
                        value={aiIdentification.trunkShape}
                        onChange={(e) =>
                          setAiIdentification((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  trunkShape: e.target.value as SpeciesIdentificationPass['trunkShape'],
                                  userEdited: true,
                                  providerUsed: 'Editado por usuario',
                                }
                              : prev
                          )
                        }
                        className="w-full bg-[#0d1522] border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
                      >
                        {Object.entries(TRUNK_SHAPE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[9.5px] text-slate-400 block mb-0.5">
                        Tipo de copa / flor
                      </label>
                      <select
                        value={aiIdentification.canopyType}
                        onChange={(e) =>
                          setAiIdentification((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  canopyType: e.target.value as SpeciesIdentificationPass['canopyType'],
                                  userEdited: true,
                                  providerUsed: 'Editado por usuario',
                                }
                              : prev
                          )
                        }
                        className="w-full bg-[#0d1522] border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
                      >
                        {Object.entries(CANOPY_TYPE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px]">
                    <span className="text-slate-400">Colores reales del sujeto:</span>
                    {(
                      [
                        ['trunk', 'Tronco'],
                        ['foliageOrPetals', 'Copa/Flor'],
                        ['accent', 'Acento'],
                      ] as const
                    ).map(([field, label]) => (
                      <label
                        key={field}
                        className="flex items-center gap-1 bg-[#0d1522] border border-slate-700 rounded px-1.5 py-0.5 cursor-pointer"
                      >
                        <input
                          type="color"
                          value={aiIdentification.trueColors[field]}
                          onChange={(e) =>
                            setAiIdentification((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    userEdited: true,
                                    providerUsed: 'Editado por usuario',
                                    trueColors: {
                                      ...prev.trueColors,
                                      [field]: e.target.value,
                                    },
                                  }
                                : prev
                            )
                          }
                          className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                        />
                        <span className="text-slate-300">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 1 Visual Diagnostic Inspector: see EXACTLY what the 2D scanner extracted BEFORE sending to AI */}
              {aiPreparedImage && (
                <div className="bg-[#090f18] border border-cyan-500/35 rounded-lg p-2.5 space-y-2 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                      🔬 Diagnóstico Paso 1: Datos Extraídos de la Foto ({aiPreparedImage.scanResolution || 'HD'})
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const diagPayload = {
                          scanResolution: aiPreparedImage.scanResolution,
                          foregroundCoveragePct: aiPreparedImage.foregroundCoveragePct,
                          stage1Classification: {
                            detectedKingdom: aiPreparedImage.detectedKingdom,
                            detectedSubfamily: aiPreparedImage.detectedSubfamily,
                            confidencePct: aiPreparedImage.detectedConfidencePct,
                            reason: aiPreparedImage.detectedKingdomReason,
                            activeKingdom:
                              aiSelectedKingdom === 'auto'
                                ? aiPreparedImage?.detectedKingdom || 'flower'
                                : aiSelectedKingdom,
                            activeSubfamily: aiSelectedSubfamily,
                          },
                          visionFeatures: aiPreparedImage.visionFeatures,
                          photoSculptSummary: {
                            aspectRatio: aiPreparedImage.photoSculptData.aspectRatio,
                            stemTopFrac: aiPreparedImage.photoSculptData.stemTopFrac,
                            maxBranchColumns: aiPreparedImage.photoSculptData.maxBranchColumns,
                            hasMultiBranchGaps: aiPreparedImage.photoSculptData.hasMultiBranchGaps,
                            isRadialLobes: aiPreparedImage.photoSculptData.isRadialLobes,
                            lobeCount: aiPreparedImage.photoSculptData.lobeCount,
                            slicesCount: aiPreparedImage.photoSculptData.slices.length,
                            colorGrid: `${aiPreparedImage.photoSculptData.colorGridW}x${aiPreparedImage.photoSculptData.colorGridH}`,
                          },
                        };
                        navigator.clipboard?.writeText(JSON.stringify(diagPayload, null, 2));
                      }}
                      className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[10px] font-medium text-cyan-200 cursor-pointer"
                    >
                      Copiar JSON
                    </button>
                  </div>

                  {/* Stage 1 Auto-Detection Banner */}
                  <div className="bg-emerald-950/35 border border-emerald-500/40 rounded-md px-2.5 py-1.5 flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-emerald-200">
                        1º Detectado: {BOTANICAL_KINGDOM_CATALOG[aiPreparedImage.detectedKingdom].icon}{' '}
                        {BOTANICAL_KINGDOM_CATALOG[aiPreparedImage.detectedKingdom].label}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-mono text-emerald-200">
                        {aiPreparedImage.detectedConfidencePct}% confianza
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300">
                      {aiPreparedImage.detectedKingdomReason}
                    </div>
                  </div>

                  {/* 3-Column Visual Comparison: Original vs Flood-Fill+32 Slices vs 32x32 Color Map */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-[#0d1522] rounded p-1 border border-slate-800 text-center">
                      <img
                        src={aiPreparedImage.previewDataUrl}
                        alt="Original"
                        className="w-full h-24 object-contain rounded bg-slate-950"
                      />
                      <div className="text-[9px] text-slate-400 mt-1">Foto Original</div>
                    </div>
                    <div className="bg-[#0d1522] rounded p-1 border border-slate-800 text-center">
                      {aiPreparedImage.debugMaskDataUrl ? (
                        <img
                          src={aiPreparedImage.debugMaskDataUrl}
                          alt="Máscara Flood-Fill y 32 Cortes"
                          className="w-full h-24 object-contain rounded bg-slate-950"
                        />
                      ) : (
                        <div className="w-full h-24 flex items-center justify-center text-[10px] text-slate-500">N/A</div>
                      )}
                      <div className="text-[9px] text-emerald-300 mt-1">
                        Flood-Fill + {aiPreparedImage.photoSculptData.slices.length} Cortes
                      </div>
                    </div>
                    <div className="bg-[#0d1522] rounded p-1 border border-slate-800 text-center">
                      {aiPreparedImage.debugColorGridDataUrl ? (
                        <img
                          src={aiPreparedImage.debugColorGridDataUrl}
                          alt="Mapa cromático 32x32"
                          style={{ imageRendering: 'pixelated' }}
                          className="w-full h-24 object-contain rounded bg-slate-950"
                        />
                      ) : (
                        <div className="w-full h-24 flex items-center justify-center text-[10px] text-slate-500">N/A</div>
                      )}
                      <div className="text-[9px] text-amber-300 mt-1">
                        Color {aiPreparedImage.photoSculptData.colorGridW}×{aiPreparedImage.photoSculptData.colorGridH}
                      </div>
                    </div>
                  </div>

                  {/* Key Extracted Morphological Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                    <div className="bg-[#0e1726] px-2 py-1 rounded border border-slate-800">
                      <span className="text-slate-500 block">Arquetipo 2D</span>
                      <span className="text-slate-200 font-semibold truncate block">
                        {aiPreparedImage.visionFeatures.detectedArchetype}
                      </span>
                    </div>
                    <div className="bg-[#0e1726] px-2 py-1 rounded border border-slate-800">
                      <span className="text-slate-500 block">Sujeto / Fondo</span>
                      <span className="text-emerald-300 font-semibold">
                        {aiPreparedImage.foregroundCoveragePct ?? '?'}% primer plano
                      </span>
                    </div>
                    <div className="bg-[#0e1726] px-2 py-1 rounded border border-slate-800">
                      <span className="text-slate-500 block">Columnas / Ramas</span>
                      <span className="text-cyan-300 font-semibold">
                        {aiPreparedImage.photoSculptData.maxBranchColumns ?? 1} cols ·{' '}
                        {aiPreparedImage.photoSculptData.hasMultiBranchGaps ? 'Multi-rama' : 'Compacto'}
                      </span>
                    </div>
                    <div className="bg-[#0e1726] px-2 py-1 rounded border border-slate-800">
                      <span className="text-slate-500 block">Fin Tallo / Ratio</span>
                      <span className="text-amber-300 font-semibold">
                        {Math.round((aiPreparedImage.photoSculptData.stemTopFrac ?? 0.28) * 100)}% · H/W{' '}
                        {aiPreparedImage.photoSculptData.aspectRatio}
                      </span>
                    </div>
                  </div>

                  {/* 5 Extracted Palette Swatches */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {(
                      [
                        ['Tronco', aiPreparedImage.visionFeatures.colorTrunk],
                        ['Principal', aiPreparedImage.visionFeatures.colorLeafMain],
                        ['Punta', aiPreparedImage.visionFeatures.colorLeafTip],
                        ['Flor', aiPreparedImage.visionFeatures.colorFlower],
                        ['Acento', aiPreparedImage.visionFeatures.colorAccent],
                      ] as const
                    ).map(([label, hex]) => (
                      <div
                        key={label}
                        className="flex items-center gap-1 bg-[#0e1726] border border-slate-800 rounded px-1.5 py-0.5"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-slate-400">{label}:</span>
                        <span className="font-mono text-slate-200">{hex}</span>
                      </div>
                    ))}
                  </div>
                  <div className="text-[9px] text-slate-500 leading-snug">
                    Leyenda máscara: <span className="text-emerald-300">verde</span> = 1 bloque,{' '}
                    <span className="text-cyan-300">cian</span> = ramas separadas detectadas,{' '}
                    <span className="text-amber-300">amarillo</span> = corte tallo/copa.
                  </div>
                </div>
              )}

              {/* Direct Photo-to-3D Reconstruction vs Catalog Assembly Toggle */}
              <div className="bg-[#0a1019] border border-emerald-500/35 rounded-lg p-2.5 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  Modo de Generación 3D
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAiDirectPhotoSculpt(true)}
                    className={`px-2 py-1.5 rounded text-[11px] font-semibold border cursor-pointer transition-colors text-left ${
                      aiDirectPhotoSculpt
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-[#111926] border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🎯 Modo Híbrido Fiel a Foto
                    <div className="text-[9px] font-normal text-slate-300/80 mt-0.5">
                      Anatomía IA + envolvente 32 cortes + color 32×32
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiDirectPhotoSculpt(false)}
                    className={`px-2 py-1.5 rounded text-[11px] font-semibold border cursor-pointer transition-colors text-left ${
                      !aiDirectPhotoSculpt
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-[#111926] border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    🧩 Piezas del Catálogo IA
                    <div className="text-[9px] font-normal text-slate-300/80 mt-0.5">
                      Ensambla partes modulares existentes + shaders
                    </div>
                  </button>
                </div>
              </div>

              {/* TWO-STAGE HIERARCHICAL CLASSIFICATION: 1º REINO / TIPO PRINCIPAL -> 2º SUBTIPO / FAMILIA */}
              <div className="bg-[#0a1019] border border-violet-500/40 rounded-lg p-2.5 space-y-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                      1º ¿De qué se trata la imagen? (Reino / Categoría Principal)
                    </div>
                    {aiPreparedImage && (
                      <span className="text-[9px] text-emerald-300 font-medium">
                        Pre-escaneo: {BOTANICAL_KINGDOM_CATALOG[aiPreparedImage.detectedKingdom].icon}{' '}
                        {BOTANICAL_KINGDOM_CATALOG[aiPreparedImage.detectedKingdom].shortLabel}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAiSelectedKingdom('auto');
                      setAiSelectedSubfamily('auto');
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                      aiSelectedKingdom === 'auto'
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100 shadow-sm'
                        : 'bg-[#111927] border-slate-700/80 text-slate-300 hover:border-emerald-400/50'
                    }`}
                  >
                    <span className="text-xs font-semibold">
                      ✨ Automático (Detectar Especie con IA Visión)
                    </span>
                    {aiPreparedImage && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-medium text-emerald-200 shrink-0">
                        Pre-escaneo: {BOTANICAL_KINGDOM_CATALOG[aiPreparedImage.detectedKingdom].icon}{' '}
                        {BOTANICAL_KINGDOM_CATALOG[aiPreparedImage.detectedKingdom].shortLabel}
                      </span>
                    )}
                  </button>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {BOTANICAL_KINGDOM_LIST.map((kMeta) => {
                      const isSelected = aiSelectedKingdom === kMeta.id;
                      const isAutoDetected = aiPreparedImage?.detectedKingdom === kMeta.id;
                      return (
                        <button
                          key={kMeta.id}
                          type="button"
                          onClick={() => {
                            setAiSelectedKingdom(kMeta.id);
                            setAiSelectedSubfamily('auto');
                          }}
                          className={`px-2 py-1.5 rounded-lg text-left border cursor-pointer transition-all flex flex-col justify-between ${
                            isSelected
                              ? 'bg-violet-500/30 border-violet-400 text-violet-100 shadow-sm'
                              : 'bg-[#111927] border-slate-700/80 text-slate-300 hover:border-violet-400/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">
                              {kMeta.icon} {kMeta.shortLabel}
                            </span>
                            {isAutoDetected && (
                              <span className="px-1 py-0.2 rounded bg-emerald-500/25 border border-emerald-400/50 text-[8px] font-bold text-emerald-200 shrink-0">
                                AUTO
                              </span>
                            )}
                          </div>
                          <div className="text-[8.5px] text-slate-400 line-clamp-1 mt-0.5">
                            {kMeta.subfamilies.map((s) => s.label.split(' ')[0]).join(' · ')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* STAGE 2: Subtypes strictly belonging to the selected Kingdom */}
                {aiSelectedKingdom === 'auto' ? (
                  <div className="pt-2 border-t border-slate-800/90 text-[10px] text-slate-300 bg-emerald-950/20 rounded-md px-2.5 py-2 border border-emerald-500/25">
                    La IA Visión analizará la fotografía libremente para identificar la especie exacta, reino y subtipo (puedes pulsar cualquier categoría arriba solo si deseas forzarla).
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-800/90 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        2º Subtipo / Morfología dentro de «{BOTANICAL_KINGDOM_CATALOG[aiSelectedKingdom].label}»
                      </div>
                      <span className="text-[9px] text-slate-400">
                        Restringe tallos, copas y cortezas a este grupo
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAiSelectedSubfamily('auto')}
                        className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border cursor-pointer transition-colors ${
                          aiSelectedSubfamily === 'auto'
                            ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                            : 'bg-[#121b2a] border-slate-700/80 text-slate-300 hover:border-emerald-400/50'
                        }`}
                      >
                        ✨ Auto dentro de {BOTANICAL_KINGDOM_CATALOG[aiSelectedKingdom].shortLabel}
                        {aiPreparedImage &&
                          aiPreparedImage.detectedKingdom === aiSelectedKingdom &&
                          aiPreparedImage.detectedSubfamily !== 'auto' && (
                            <span className="ml-1 text-emerald-300 font-normal">
                              (
                              {BOTANICAL_KINGDOM_CATALOG[aiSelectedKingdom].subfamilies.find(
                                (s) => s.id === aiPreparedImage.detectedSubfamily
                              )?.label || aiPreparedImage.detectedSubfamily}
                              )
                            </span>
                          )}
                      </button>

                      {BOTANICAL_KINGDOM_CATALOG[aiSelectedKingdom].subfamilies.map((sub) => {
                        const isSubSelected = aiSelectedSubfamily === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            title={sub.description}
                            onClick={() => setAiSelectedSubfamily(sub.id)}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-medium border cursor-pointer transition-colors ${
                              isSubSelected
                                ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100 font-semibold'
                                : 'bg-[#121b2a] border-slate-700/80 text-slate-300 hover:border-emerald-400/50'
                            }`}
                          >
                            {sub.icon} {sub.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Refinement Notes */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300 block">
                  Indicaciones opcionales para el diseño 3D (opcional):
                </label>
                <textarea
                  value={aiUserNotes}
                  onChange={(e) => setAiUserNotes(e.target.value)}
                  disabled={aiLoading}
                  rows={2}
                  placeholder="Ej: haz el tronco más retorcido, enfatiza las flores rosas, o añade base de arrecife..."
                  className="w-full bg-[#0a1019] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              {aiError && (
                <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}
            </div>

            <div className="px-4 py-3 bg-[#131e2e] border-t border-slate-800 flex items-center justify-between gap-2">
              <button
                onClick={() => aiFileInputRef.current?.click()}
                disabled={aiLoading}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                Elegir Archivo
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => !aiLoading && setAiModalOpen(false)}
                  disabled={aiLoading}
                  className="px-3 py-1.5 rounded-lg text-slate-300 hover:bg-slate-800 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  Cerrar
                </button>
                <button
                  onClick={handleRunAiPlantDesign}
                  disabled={!aiPreparedImage || aiLoading}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-sm"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Analizando con {AI_PROVIDER_META[aiProviderConfig.provider].shortLabel}...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5" />
                      Diseñar 3D ({AI_PROVIDER_META[aiProviderConfig.provider].shortLabel})
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
