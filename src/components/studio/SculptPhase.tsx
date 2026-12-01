import {
  SculptTreeDesignerPanel,
} from '../SculptTreeDesignerPanel';
import {
  createBlankSculptConfig,
} from '../../engine/sculptTreeBuilder';
import {
  FREEHAND_SPLINE_PRESETS,
} from '../../engine/sculptingVineTools';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function SculptPhase({ studio }: { studio: StudioState }) {
  const {
    params,
    setParams,
    activePhase,
    selectPhase,
    freehandTool,
    setFreehandTool,
    trimBrushRadiusM,
    setTrimBrushRadiusM,
    selectedSculptLimbId,
    setSelectedSculptLimbId,
    surfaceSculptMode,
    setSurfaceSculptMode,
    surfaceSculptRadius,
    setSurfaceSculptRadius,
    surfaceSculptFalloff,
    setSurfaceSculptFalloff,
    surfaceSculptStrength,
    setSurfaceSculptStrength,
    sculptFocusActiveLimb,
    setSculptFocusActiveLimb,
    sculptBrushRadius,
    setSculptBrushRadius,
    showTempNotice,
    handleClearCustomLeaf,
    updateParam,
    handleStartSculptFromScratch,
    handleLoadStarterSculptTemplate,
    handleConvertPresetToSculpt,
    activateSculptTool,
    handleUpdateSculptConfig,
    handleUpdateSculptLimb,
    handleDeleteSculptLimb,
  } = studio;
  return (
    <>
{activePhase === 'sculpt' && (
                <div className="flex flex-col gap-3">
                  <SculptTreeDesignerPanel
                    sculptConfig={params.sculptTree ?? createBlankSculptConfig()}
                    isActiveEngine={params.engine === 'custom_sculpt'}
                    freehandTool={freehandTool}
                    onSetFreehandTool={activateSculptTool}
                    selectedLimbId={selectedSculptLimbId}
                    onSelectLimb={setSelectedSculptLimbId}
                    focusActiveLimbOnly={sculptFocusActiveLimb}
                    onToggleFocusMode={setSculptFocusActiveLimb}
                    sculptBrushRadius={sculptBrushRadius}
                    onChangeBrushRadius={setSculptBrushRadius}
                    windEnabled={params.windEnabled}
                    windStrength={params.windStrength}
                    windTurbulence={params.windTurbulence}
                    onChangeWindAnim={(patch) => {
                      setParams((prev) => ({
                        ...prev,
                        ...patch,
                      }));
                    }}
                    onStartFromScratch={handleStartSculptFromScratch}
                    onLoadStarterTemplate={handleLoadStarterSculptTemplate}
                    onConvertCurrentPreset={handleConvertPresetToSculpt}
                    onUpdateConfig={handleUpdateSculptConfig}
                    onUpdateLimb={handleUpdateSculptLimb}
                    onDeleteLimb={handleDeleteSculptLimb}
                    hasCustomLeafActive={Boolean(params.customLeaf)}
                    customLeafName={params.customLeaf?.name}
                    onOpenLeafDesigner={() => selectPhase('leaves')}
                    onClearCustomLeaf={handleClearCustomLeaf}
                    surfaceSculptMode={surfaceSculptMode}
                    surfaceSculptRadius={surfaceSculptRadius}
                    surfaceSculptFalloff={surfaceSculptFalloff}
                    surfaceSculptStrength={surfaceSculptStrength}
                    onChangeSurfaceSculpt={(patch) => {
                      if (patch.mode !== undefined) setSurfaceSculptMode(patch.mode);
                      if (patch.radius !== undefined) setSurfaceSculptRadius(patch.radius);
                      if (patch.falloff !== undefined) setSurfaceSculptFalloff(patch.falloff);
                      if (patch.strength !== undefined) setSurfaceSculptStrength(patch.strength);
                    }}
                  />

                  {params.engine !== 'custom_sculpt' && (
                    <details className="bg-[#121c2c] border border-cyan-500/35 rounded-lg overflow-hidden group">
                      <summary className="px-3 py-2 bg-[#162438] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-cyan-300 select-none">
                        <span>Herramientas Rápidas sobre Presets (Spline &amp; Poda 3D)</span>
                        <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">
                          ▾
                        </span>
                      </summary>
                      <div className="p-2.5 space-y-3">
                        {/* A. Freehand Mode Spline Drawing & Presets */}
                        <div className="bg-[#0d1624] border border-emerald-500/30 rounded-lg p-2 space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                              ✏️ Modo Mano Alzada (Freehand Spline)
                            </span>
                            {(params.freehandSplinePts?.length ?? 0) >= 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateParam('freehandSplinePts', []);
                                  setFreehandTool('none');
                                  showTempNotice('Curva Spline restablecida a vertical');
                                }}
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-amber-300 border border-slate-700 cursor-pointer"
                              >
                                Reset Spline
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setFreehandTool((prev) =>
                                prev === 'spline_draw' ? 'none' : 'spline_draw'
                              )
                            }
                            className={`w-full py-1.5 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                              freehandTool === 'spline_draw'
                                ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-sm'
                                : 'bg-[#132032] text-emerald-200 border-emerald-500/40 hover:bg-emerald-500/20'
                            }`}
                          >
                            {freehandTool === 'spline_draw'
                              ? '🟢 Dibujando Tronco en Visor 3D (Arrastra el ratón)...'
                              : '✏️ Dibujar Curva de Tronco a Mano Alzada en el Visor'}
                          </button>
                          <div className="grid grid-cols-3 gap-1">
                            {FREEHAND_SPLINE_PRESETS.map((spPreset) => {
                              const isActive =
                                spPreset.points.length === 0
                                  ? !params.freehandSplinePts || params.freehandSplinePts.length === 0
                                  : JSON.stringify(params.freehandSplinePts) ===
                                    JSON.stringify(spPreset.points);
                              return (
                                <button
                                  key={spPreset.id}
                                  type="button"
                                  title={spPreset.description}
                                  onClick={() => {
                                    updateParam('freehandSplinePts', spPreset.points);
                                    showTempNotice(`Spline: ${spPreset.label}`);
                                  }}
                                  className={`px-1.5 py-1 rounded text-[9.5px] font-medium border cursor-pointer truncate ${
                                    isActive
                                      ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100 font-semibold'
                                      : 'bg-[#131d2c] border-slate-700/80 text-slate-300 hover:border-emerald-400/50'
                                  }`}
                                >
                                  {spPreset.icon} {spPreset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* B. Interactive Trim Brush & Solar Shade Pruning */}
                        <div className="bg-[#0d1624] border border-rose-500/30 rounded-lg p-2 space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                              ✂️ Poda Interactiva &amp; Sombra Interior
                            </span>
                            {(params.trimmedPruneSpheres?.length ?? 0) > 0 && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateParam(
                                      'trimmedPruneSpheres',
                                      (params.trimmedPruneSpheres || []).slice(0, -1)
                                    )
                                  }
                                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[9px] text-slate-200 border border-slate-700 cursor-pointer"
                                >
                                  ↩️ Deshacer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateParam('trimmedPruneSpheres', []);
                                    showTempNotice('Copa restaurada');
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-rose-950/80 hover:bg-rose-900 text-[9px] text-rose-200 border border-rose-500/40 cursor-pointer"
                                >
                                  Restaurar ({params.trimmedPruneSpheres?.length})
                                </button>
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setFreehandTool((prev) =>
                                prev === 'trim_brush' ? 'none' : 'trim_brush'
                              )
                            }
                            className={`w-full py-1.5 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                              freehandTool === 'trim_brush'
                                ? 'bg-rose-500 text-white border-rose-300 shadow-sm'
                                : 'bg-[#1b1525] text-rose-200 border-rose-500/40 hover:bg-rose-500/20'
                            }`}
                          >
                            {freehandTool === 'trim_brush'
                              ? '🔴 Pincel de Poda Activo (Pasa el ratón por las ramas)...'
                              : '✂️ Activar Pincel de Poda (Trim Brush) en el Visor 3D'}
                          </button>
                          {freehandTool === 'trim_brush' && (
                            <SliderControl
                              label="Radio del Pincel de Poda 3D"
                              value={trimBrushRadiusM}
                              min={0.35}
                              max={2.2}
                              step={0.05}
                              unit="m"
                              onChange={(v) => setTrimBrushRadiusM(v)}
                            />
                          )}
                          <SliderControl
                            label="☀️ Poda por Sombra Interior (Shade Pruning)"
                            value={Math.round((params.shadePruning ?? 0) * 100)}
                            min={0}
                            max={85}
                            step={5}
                            unit="%"
                            onChange={(v) => updateParam('shadePruning', Number((v / 100).toFixed(2)))}
                          />
                          <SliderControl
                            label="🪵 Ramas Secas / Desgajadas (Deadwood Jin)"
                            value={Math.round((params.brokenDeadBranches ?? 0) * 100)}
                            min={0}
                            max={70}
                            step={5}
                            unit="%"
                            onChange={(v) =>
                              updateParam('brokenDeadBranches', Number((v / 100).toFixed(2)))
                            }
                          />
                          <SliderControl
                            label="🔱 Bifurcación de Tronco (Trunk Splitting)"
                            value={params.trunkSplitCount ?? 1}
                            min={1}
                            max={4}
                            step={1}
                            onChange={(v) => updateParam('trunkSplitCount', v)}
                          />
                          <SliderControl
                            label="📐 Pasos Proporcionales en Pisos (Whorls)"
                            value={Math.round((params.proportionalSteps ?? 0) * 100)}
                            min={0}
                            max={100}
                            step={5}
                            unit="%"
                            onChange={(v) =>
                              updateParam('proportionalSteps', Number((v / 100).toFixed(2)))
                            }
                          />
                        </div>
                      </div>
                    </details>
                  )}
                </div>
              )}
    </>
  );
}
