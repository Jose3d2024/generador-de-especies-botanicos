import {
  Wand2,
} from 'lucide-react';
import {
  CustomBotanicalElement,
} from '../../types/botany';
import {
  VisualPartProfileEditor,
} from '../VisualPartProfileEditor';
import {
  saveCustomElementToApp,
  saveCustomPartModule,
} from '../../utils/aiPlantDesigner';
import { renderIsolatedSavedPartThumbnail } from '../../utils/real3DThumbRenderer';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function AnatomyBodyCard({ studio }: { studio: StudioState }) {
  const {
    params,
    setCustomElements,
    setSavedPartModules,
    newPartNameInput,
    setNewPartNameInput,
    showTempNotice,
    updateParam,
    updateCustomPart,
  } = studio;
  return (
<details className="bg-[#131d2b] border border-amber-500/40 rounded-lg overflow-hidden group">
                    <summary className="px-3 py-2 bg-[#1a2232] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-300 select-none">
                      <span className="flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5 text-amber-400" />
                        Creador Visual de Nuevas Partes (IA)
                      </span>
                      <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                    </summary>
                    <div className="p-2.5 space-y-2.5">
                      <p className="text-[10px] text-slate-400 leading-snug">
                        Esculpe una silueta 3D nueva por <strong className="text-amber-200">Revolución</strong> o <strong className="text-emerald-200">Curva Spline</strong> y guárdala para que la IA la reutilice.
                      </p>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() =>
                            updateCustomPart({
                              canopyElement: 'procedural_lathe_head',
                              synthesizedHeadTopology: 'revolved_lathe_chalice',
                              latheProfileRadii:
                                params.customElement?.latheProfileRadii?.length &&
                                params.customElement.latheProfileRadii.length >= 4
                                  ? params.customElement.latheProfileRadii
                                  : [0.16, 0.68, 0.88, 0.56, 0.78, 0.92],
                            })
                          }
                          className={`py-1 px-2 rounded text-[10px] font-semibold border cursor-pointer ${
                            params.customElement?.canopyElement === 'procedural_lathe_head'
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[#0d141d] text-amber-200 border-amber-500/35 hover:border-amber-400'
                          }`}
                        >
                          Modo Revolución 3D
                        </button>
                        <button
                          onClick={() =>
                            updateCustomPart({
                              canopyElement: 'custom_spline_leaf_crown',
                              synthesizedHeadTopology: 'spline_petal_corona',
                              petalContourProfile:
                                params.customElement?.petalContourProfile?.length &&
                                params.customElement.petalContourProfile.length >= 4
                                  ? params.customElement.petalContourProfile
                                  : [0.14, 0.62, 0.98, 0.72, 0.94, 0.42, 0.08],
                            })
                          }
                          className={`py-1 px-2 rounded text-[10px] font-semibold border cursor-pointer ${
                            params.customElement?.canopyElement === 'custom_spline_leaf_crown'
                              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                              : 'bg-[#0d141d] text-emerald-200 border-emerald-500/35 hover:border-emerald-400'
                          }`}
                        >
                          Modo Hoja / Pétalo Spline
                        </button>
                      </div>

                      {params.customElement?.canopyElement === 'custom_spline_leaf_crown' ? (
                        <div className="space-y-2 bg-[#0d141d] border border-emerald-500/30 rounded p-2">
                          <VisualPartProfileEditor
                            mode="spline"
                            values={
                              Array.isArray(params.customElement?.petalContourProfile) &&
                              params.customElement.petalContourProfile.length >= 4
                                ? params.customElement.petalContourProfile
                                : [0.14, 0.62, 0.98, 0.72, 0.94, 0.42, 0.08]
                            }
                            minVal={0.04}
                            maxVal={1.35}
                            presets={[
                              { label: 'Orquídea', pts: [0.16, 0.75, 1.15, 0.62, 1.08, 0.52, 0.1] },
                              { label: 'Lanza', pts: [0.08, 0.42, 0.72, 0.68, 0.48, 0.24, 0.04] },
                              { label: 'Corazón', pts: [0.22, 0.95, 1.12, 0.88, 0.56, 0.26, 0.05] },
                              { label: 'Garra', pts: [0.45, 0.65, 0.48, 0.34, 0.22, 0.12, 0.03] },
                            ]}
                            onChange={(nextPts) =>
                              updateCustomPart({
                                canopyElement: 'custom_spline_leaf_crown',
                                synthesizedHeadTopology: 'spline_petal_corona',
                                petalContourProfile: nextPts,
                              })
                            }
                          />

                          <SliderControl
                            label="Acopamiento / Concavidad"
                            value={params.customElement?.petalCupping ?? 0.38}
                            min={-0.6}
                            max={0.95}
                            step={0.05}
                            onChange={(v) => updateCustomPart({ petalCupping: v })}
                          />
                          <SliderControl
                            label="Torsión Helicoidal"
                            value={params.customElement?.petalTwistDeg ?? 14}
                            min={0}
                            max={90}
                            step={2}
                            unit="°"
                            onChange={(v) => updateCustomPart({ petalTwistDeg: v })}
                          />
                          <SliderControl
                            label="Ondulación del Borde"
                            value={params.customElement?.petalMarginWave ?? 0.16}
                            min={0}
                            max={0.5}
                            step={0.02}
                            onChange={(v) => updateCustomPart({ petalMarginWave: v })}
                          />
                        </div>
                      ) : (
                        <div className="space-y-2 bg-[#0d141d] border border-amber-500/30 rounded p-2">
                          <VisualPartProfileEditor
                            mode="lathe"
                            values={
                              Array.isArray(params.customElement?.latheProfileRadii) &&
                              params.customElement.latheProfileRadii.length >= 4
                                ? params.customElement.latheProfileRadii
                                : [0.16, 0.68, 0.88, 0.56, 0.78, 0.92]
                            }
                            minVal={0.08}
                            maxVal={1.3}
                            presets={[
                              { label: 'Cáliz', pts: [0.16, 0.68, 0.88, 0.56, 0.78, 0.92] },
                              { label: 'Cono Espira', pts: [0.95, 0.76, 0.58, 0.4, 0.24, 0.1] },
                              { label: 'Campana', pts: [0.98, 0.74, 0.52, 0.42, 0.34, 0.14] },
                              { label: 'Odre / Bulbo', pts: [0.22, 0.92, 1.05, 0.78, 0.42, 0.55] },
                            ]}
                            onChange={(nextRadii) =>
                              updateCustomPart({
                                canopyElement: 'procedural_lathe_head',
                                synthesizedHeadTopology: 'revolved_lathe_chalice',
                                latheProfileRadii: nextRadii,
                              })
                            }
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newPartNameInput}
                          onChange={(e) => setNewPartNameInput(e.target.value)}
                          placeholder="Nombre de esta nueva parte..."
                          className="flex-1 min-w-0 bg-[#0d141d] border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          onClick={() => {
                            const currentElem: CustomBotanicalElement = params.customElement || {
                              id: `elem_custom_${Date.now()}`,
                              name: `Parte Revolución #${params.seed}`,
                              scientificName: 'Botanica modularis sp.',
                              description: 'Silueta esculpida con el Creador Visual de Partes.',
                              createdAt: Date.now(),
                              stemStructure: 'herbaceous_curved_stalk',
                              canopyElement: 'procedural_lathe_head',
                              surfaceElement: 'smooth_striated',
                              hangingElement: 'none',
                              synthesizedHeadTopology: 'revolved_lathe_chalice',
                              latheProfileRadii: [0.16, 0.68, 0.88, 0.56, 0.78, 0.92],
                              lobeCount: 6,
                              cupDepth: 0.45,
                              spiralTurns: 1.25,
                              spiralArms: 6,
                              stemCount: 1,
                              trunkBentS: 0.25,
                              branchSpread: 0.55,
                              branchDroop: 0.15,
                              capDomeHeight: 0.56,
                              capSpotDensity: 0.5,
                              gillCount: 20,
                              petalOpenness: 0.45,
                              leafSerration: 0.35,
                              thornDensity: 0.1,
                              thornLength: 0.8,
                              filamentCount: 12,
                              filamentLength: 1.0,
                              padLayers: 6,
                            };
                            const isSpline = currentElem.canopyElement === 'custom_spline_leaf_crown';
                            const finalName =
                              newPartNameInput.trim() ||
                              `${isSpline ? 'Hoja Spline' : 'Cáliz Revolución'} #${params.seed}`;
                            const toSave: CustomBotanicalElement = {
                              ...currentElem,
                              id: `elem_user_${Date.now()}`,
                              name: finalName,
                              createdAt: Date.now(),
                            };
                            setCustomElements(saveCustomElementToApp(toSave));
                            const thumbUrl = renderIsolatedSavedPartThumbnail('canopy', toSave, params) || undefined;
                            setSavedPartModules(
                              saveCustomPartModule(
                                finalName,
                                'canopy',
                                toSave,
                                undefined,
                                undefined,
                                undefined,
                                thumbUrl,
                                true
                              )
                            );
                            setNewPartNameInput('');
                            updateParam('engine', 'composed_custom');
                            updateParam('foliageType', 'ai_custom_element');
                            updateParam('customElement', toSave);
                            showTempNotice(`Nueva parte "${finalName}" guardada para la IA`);
                          }}
                          className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-[10px] font-semibold cursor-pointer shrink-0"
                        >
                          + Guardar para IA
                        </button>
                      </div>
                    </div>
                  </details>
  );
}
