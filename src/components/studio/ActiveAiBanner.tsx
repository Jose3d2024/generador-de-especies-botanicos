import {
  BOTANICAL_KINGDOM_CATALOG,
} from '../../utils/aiPlantDesigner';
import type { StudioState } from '../../hooks/useStudioState';

export function ActiveAiBanner({ studio }: { studio: StudioState }) {
  const {
    params,
    activePhase,
    selectPhase,
    setSaveNotice,
    setAiModalOpen,
    activeAiDesignInfo,
    showAiStep2Inspector,
    setShowAiStep2Inspector,
    handleSaveCurrentSpeciesToCatalog,
  } = studio;
  return (
    <>
{activeAiDesignInfo && (activePhase === 'catalog' || activePhase === 'anatomy') && (
            <div className="rounded bg-[#13222e] border border-emerald-500/40 text-[11px] overflow-hidden">
              <div className="px-2 py-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={activeAiDesignInfo.previewDataUrl}
                    alt={activeAiDesignInfo.name}
                    className="w-7 h-7 rounded object-cover border border-emerald-400/40 shrink-0 bg-slate-950"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-emerald-200 truncate text-[11px]">
                      {activeAiDesignInfo.name}
                    </div>
                    <div className="text-[9px] text-slate-400 truncate">
                      {activeAiDesignInfo.providerUsed ? `${activeAiDesignInfo.providerUsed} · ` : ''}
                      {activeAiDesignInfo.scientificName}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleSaveCurrentSpeciesToCatalog}
                    className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[10px] cursor-pointer flex items-center gap-0.5"
                    title="Guardar esta especie en tu catálogo (categoría IA / Creadas)"
                  >
                    💾 Guardar
                  </button>
                  {activePhase === 'catalog' && (
                    <button
                      type="button"
                      onClick={() => selectPhase('anatomy')}
                      className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-semibold text-[10px] cursor-pointer"
                    >
                      Anatomía
                    </button>
                  )}
                      <button
                        onClick={() => setShowAiStep2Inspector((v) => !v)}
                        title="Inspeccionar qué piezas, shaders y colores decidió la IA (Paso 2)"
                        className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer border transition-colors ${
                          showAiStep2Inspector
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-semibold'
                            : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border-slate-700'
                        }`}
                      >
                        🔬 IA
                      </button>
                      <button
                        onClick={() => setAiModalOpen(true)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[10px] cursor-pointer border border-slate-700"
                      >
                        Foto
                      </button>
                    </div>
                  </div>

                  {showAiStep2Inspector && params.customElement && (
                    <div className="px-2 py-2 border-t border-cyan-500/30 bg-[#09111c] space-y-1.5 text-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold uppercase tracking-wider text-[9px] text-cyan-300">
                          🔬 Diagnóstico Paso 2 — Decisión IA
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const el = params.customElement;
                            const step2Json = {
                              name: activeAiDesignInfo.name,
                              scientificName: activeAiDesignInfo.scientificName,
                              providerUsed: activeAiDesignInfo.providerUsed,
                              classificationHierarchy: {
                                stage1Kingdom: activeAiDesignInfo.detectedKingdom,
                                stage2Subfamily: activeAiDesignInfo.detectedSubfamily,
                              },
                              parts: {
                                stemStructure: el?.stemStructure,
                                canopyElement: el?.canopyElement,
                                surfaceElement: el?.surfaceElement,
                                hangingElement: el?.hangingElement,
                                synthesizedHeadTopology: el?.synthesizedHeadTopology,
                                synthesizedTipPrimitive: el?.synthesizedTipPrimitive,
                                synthesizedBasalFoliage: el?.synthesizedBasalFoliage,
                              },
                              shaders: {
                                barkType: params.barkType,
                                tonalMode: params.tonalMode,
                                translucency: params.translucency,
                                multiColorEnabled: params.multiColorEnabled,
                              },
                              colors: {
                                colorTrunk: params.colorTrunk,
                                colorLeafMain: params.colorLeafMain,
                                colorLeafTip: params.colorLeafTip,
                                colorFlower: params.colorFlower,
                                colorAccent: params.colorAccent,
                                multiColorPalette: params.multiColorEnabled
                                  ? params.multiColorPalette
                                  : undefined,
                              },
                              geometry: {
                                height: params.height,
                                radius: params.radius,
                                leafScale: params.leafScale,
                                stemCount: el?.stemCount,
                                lobeCount: el?.lobeCount,
                                padLayers: el?.padLayers,
                                petalOpenness: el?.petalOpenness,
                                latheProfileRadii: el?.latheProfileRadii,
                                petalContourProfile: el?.petalContourProfile,
                              },
                            };
                            navigator.clipboard?.writeText(JSON.stringify(step2Json, null, 2));
                            setSaveNotice('JSON Paso 2 copiado al portapapeles.');
                            setTimeout(() => setSaveNotice(null), 2200);
                          }}
                          className="px-1.5 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[9px] text-cyan-200 cursor-pointer"
                        >
                          Copiar JSON
                        </button>
                      </div>

                      {activeAiDesignInfo.detectedKingdom && (
                        <div className="bg-violet-950/40 border border-violet-500/35 rounded px-2 py-1 text-[9px] flex items-center justify-between gap-1">
                          <span className="text-violet-200 font-semibold truncate">
                            1º Reino:{' '}
                            {BOTANICAL_KINGDOM_CATALOG[activeAiDesignInfo.detectedKingdom]?.icon}{' '}
                            {BOTANICAL_KINGDOM_CATALOG[activeAiDesignInfo.detectedKingdom]?.shortLabel}
                          </span>
                          <span className="text-emerald-300 font-mono truncate">
                            → 2º {activeAiDesignInfo.detectedSubfamily || 'auto'}
                          </span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-1 font-mono text-[9px]">
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">stem: </span>
                          <span className="text-emerald-300">{params.customElement.stemStructure}</span>
                        </div>
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">canopy: </span>
                          <span className="text-amber-300">{params.customElement.canopyElement}</span>
                        </div>
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">surface: </span>
                          <span className="text-slate-200">{params.customElement.surfaceElement}</span>
                        </div>
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">hanging: </span>
                          <span className="text-slate-200">{params.customElement.hangingElement}</span>
                        </div>
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">tip: </span>
                          <span className="text-violet-300">{params.customElement.synthesizedTipPrimitive || 'none'}</span>
                        </div>
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">basal: </span>
                          <span className="text-lime-300">{params.customElement.synthesizedBasalFoliage || 'none'}</span>
                        </div>
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">bark: </span>
                          <span className="text-slate-200">{params.barkType}</span>
                        </div>
                        <div className="bg-[#0e1928] px-1.5 py-0.5 rounded border border-slate-800 truncate">
                          <span className="text-slate-500">shader: </span>
                          <span className="text-sky-300">{params.tonalMode}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 text-[9px]">
                        {(
                          [
                            ['Tr', params.colorTrunk],
                            ['Mn', params.colorLeafMain],
                            ['Tp', params.colorLeafTip],
                            ['Fl', params.colorFlower],
                            ['Ac', params.colorAccent],
                          ] as const
                        ).map(([lbl, hex]) => (
                          <span
                            key={lbl}
                            className="inline-flex items-center gap-1 bg-[#0e1928] border border-slate-800 rounded px-1 py-0.5 font-mono"
                          >
                            <span
                              className="w-2 h-2 rounded-sm border border-white/25"
                              style={{ backgroundColor: hex }}
                            />
                            <span className="text-slate-400">{lbl}</span>
                            <span className="text-slate-200">{hex}</span>
                          </span>
                        ))}
                      </div>

                      {(params.multiColorEnabled || (params.translucency ?? 0) > 0.05) && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[9px]">
                          {params.multiColorEnabled && (
                            <span className="inline-flex items-center gap-1 bg-cyan-950/60 border border-cyan-500/40 rounded px-1.5 py-0.5 text-cyan-200 font-medium">
                              <span>🌈 Multicolor</span>
                              {(params.multiColorPalette || []).slice(0, 6).map((hx, idx) => (
                                <span
                                  key={idx}
                                  className="w-2 h-2 rounded-full border border-white/30"
                                  style={{ backgroundColor: hx }}
                                />
                              ))}
                            </span>
                          )}
                          {(params.translucency ?? 0) > 0.05 && (
                            <span className="inline-flex items-center gap-1 bg-sky-950/60 border border-sky-500/40 rounded px-1.5 py-0.5 text-sky-200 font-mono">
                              💎 Translúcido {Math.round((params.translucency ?? 0) * 100)}%
                            </span>
                          )}
                        </div>
                      )}

                      <div className="text-[9px] text-slate-400 font-mono">
                        H:{params.height}m · R:{params.radius} · stems:{params.customElement.stemCount ?? 1} · lobes:{params.customElement.lobeCount ?? 5} · open:{Math.round((params.customElement.petalOpenness ?? 0.6) * 100)}%
                      </div>
                    </div>
                  )}
                </div>
              )}
    </>
  );
}
