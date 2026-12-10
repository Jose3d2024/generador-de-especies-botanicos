import {
  Sparkles,
} from 'lucide-react';
import {
  FoliageType,
  BarkType,
  CustomBotanicalElement,
  StemStructureType,
  CanopyElementType,
  SurfaceElementType,
  HangingElementType,
  SynthesizedTipPrimitive,
  SynthesizedBasalFoliageType,
} from '../../types/botany';
import {
  BARK_TYPE_META,
  CURATED_BARK_TYPES,
  STEM_STRUCTURE_META,
  CANOPY_ELEMENT_META,
  SURFACE_ELEMENT_META,
  HANGING_ELEMENT_META,
  SYNTHESIZED_TIP_META,
  SYNTHESIZED_BASAL_META,
} from '../../data/speciesCatalog';
import {
  PartVisualThumb,
  PartThumbKind,
} from '../BotanicalVisualThumb';
import {
  getPartSubGroup,
} from '../../utils/partsLibrary';
import {
  saveCustomElementToApp,
  saveCustomPartModule,
} from '../../utils/aiPlantDesigner';
import { renderIsolatedSavedPartThumbnail } from '../../utils/real3DThumbRenderer';
import {
  cleanPartName,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function AnatomyPartsCard({ studio }: { studio: StudioState }) {
  const {
    params,
    setLibrarySubTab,
    selectPhase,
    customElements,
    setCustomElements,
    savedPartModules,
    setSavedPartModules,
    newPartNameInput,
    setNewPartNameInput,
    activePartPicker,
    setActivePartPicker,
    showTempNotice,
    updateParam,
    handleAssignBarkShader,
    inferDefaultCustomElement,
    updateCustomPart,
  } = studio;
  return (
<details open className="bg-[#131d2b] border border-emerald-500/40 rounded-lg overflow-hidden group">
                    <summary className="px-3 py-2 bg-[#162334] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-400 select-none">
                      <span>1. Piezas Modulares del Objeto ({customElements.length} IA)</span>
                      <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                    </summary>
                    <div className="p-2.5 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLibrarySubTab('parts');
                          selectPhase('library');
                        }}
                        className="w-full py-1 px-2 rounded bg-[#0d141d] hover:bg-amber-950/40 border border-amber-500/35 text-[10px] text-amber-200 font-medium flex items-center justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          Ver tarjetas visuales de Partes guardadas ({savedPartModules.length})
                        </span>
                        <span className="text-amber-400">Abrir →</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newPartNameInput}
                          onChange={(e) => setNewPartNameInput(e.target.value)}
                          placeholder="Nombre opcional para guardar parte..."
                          className="flex-1 min-w-0 bg-[#0d141d] border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          onClick={() => {
                            const currentElem: CustomBotanicalElement = params.customElement || {
                              id: `elem_custom_${Date.now()}`,
                              name: `Elemento Modular #${params.seed}`,
                              scientificName: 'Botanica modularis sp.',
                              description: 'Combinación personalizada de tallo, superficie, copa y filamentos.',
                              createdAt: Date.now(),
                              stemStructure: 'multi_stalk_umbel_colony',
                              canopyElement: 'custom_fungi_cap',
                              surfaceElement: 'smooth_striated',
                              hangingElement: 'weeping_filaments',
                              lobeCount: 6,
                              cupDepth: 0.45,
                              spiralTurns: 1.35,
                              spiralArms: 8,
                              stemCount: 8,
                              trunkBentS: 0.32,
                              branchSpread: 0.65,
                              branchDroop: 0.18,
                              capDomeHeight: 0.56,
                              capSpotDensity: 0.85,
                              gillCount: 24,
                              petalOpenness: 0.35,
                              leafSerration: 0.4,
                              thornDensity: 0.15,
                              thornLength: 0.9,
                              filamentCount: 24,
                              filamentLength: 1.2,
                              padLayers: 6,
                            };
                            const autoLabel = `${STEM_STRUCTURE_META[currentElem.stemStructure]?.label.split(' ')[0] || 'Parte'} + ${CANOPY_ELEMENT_META[currentElem.canopyElement]?.label.split(' ')[0] || 'Copa'} #${params.seed}`;
                            const finalName = newPartNameInput.trim() || autoLabel;
                            const toSave: CustomBotanicalElement = {
                              ...currentElem,
                              id: `elem_user_${Date.now()}`,
                              name: finalName,
                              createdAt: Date.now(),
                            };
                            const updated = saveCustomElementToApp(toSave);
                            setCustomElements(updated);
                            const thumbUrl = renderIsolatedSavedPartThumbnail('canopy', toSave, params) || undefined;
                            const updatedModules = saveCustomPartModule(
                              finalName,
                              'canopy',
                              toSave,
                              undefined,
                              undefined,
                              undefined,
                              thumbUrl,
                              true
                            );
                            setSavedPartModules(updatedModules);
                            setNewPartNameInput('');
                            updateParam('engine', 'composed_custom');
                            updateParam('foliageType', 'ai_custom_element');
                            updateParam('customElement', toSave);
                            showTempNotice(`Parte "${finalName}" guardada en biblioteca IA`);
                          }}
                          className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-[10px] font-semibold cursor-pointer shrink-0"
                        >
                          + Guardar Parte
                        </button>
                      </div>

                      {(() => {
                        const cleanPartName = (raw: string) =>
                          raw.replace(/^\d+\.\s*✨?\s*/, '').split('(')[0].trim();

                        const inferred = inferDefaultCustomElement(params);
                        const curStem = inferred.stemStructure;
                        const curCanopy = inferred.canopyElement;
                        const curSurface = inferred.surfaceElement;
                        const curHanging = inferred.hangingElement;
                        const curTip = inferred.synthesizedTipPrimitive || 'none';
                        const curBasal = inferred.synthesizedBasalFoliage || 'none';
                        const curBark = params.barkType;

                        const slots: Array<{
                          kind: PartThumbKind;
                          title: string;
                          value: string;
                          label: string;
                          fullWidth?: boolean;
                        }> = [
                          {
                            kind: 'stem',
                            title: 'Tallo / Tronco',
                            value: curStem,
                            label: cleanPartName(STEM_STRUCTURE_META[curStem]?.label || curStem),
                          },
                          {
                            kind: 'canopy',
                            title: 'Copa / Flor',
                            value: curCanopy,
                            label: cleanPartName(CANOPY_ELEMENT_META[curCanopy]?.label || curCanopy),
                          },
                          {
                            kind: 'surface',
                            title: 'Superficie',
                            value: curSurface,
                            label: cleanPartName(SURFACE_ELEMENT_META[curSurface]?.label || curSurface),
                          },
                          {
                            kind: 'hanging',
                            title: 'Colgantes',
                            value: curHanging,
                            label: cleanPartName(HANGING_ELEMENT_META[curHanging]?.label || curHanging),
                          },
                          {
                            kind: 'tip',
                            title: 'Puntas',
                            value: curTip,
                            label: cleanPartName(SYNTHESIZED_TIP_META[curTip]?.label || curTip),
                          },
                          {
                            kind: 'basal',
                            title: 'Base',
                            value: curBasal,
                            label: cleanPartName(SYNTHESIZED_BASAL_META[curBasal]?.label || curBasal),
                          },
                          {
                            kind: 'bark',
                            title: 'Shader Corteza',
                            value: curBark,
                            label: cleanPartName(BARK_TYPE_META[curBark]?.label || curBark),
                            fullWidth: true,
                          },
                        ];

                        const pickerOptions: Record<
                          PartThumbKind,
                          Array<{ id: string; label: string }>
                        > = {
                          stem: (Object.keys(STEM_STRUCTURE_META) as StemStructureType[]).map((k) => ({
                            id: k,
                            label: cleanPartName(STEM_STRUCTURE_META[k].label),
                          })),
                          canopy: (Object.keys(CANOPY_ELEMENT_META) as CanopyElementType[]).map((k) => ({
                            id: k,
                            label: cleanPartName(CANOPY_ELEMENT_META[k].label),
                          })),
                          surface: (Object.keys(SURFACE_ELEMENT_META) as SurfaceElementType[]).map((k) => ({
                            id: k,
                            label: cleanPartName(SURFACE_ELEMENT_META[k].label),
                          })),
                          hanging: (Object.keys(HANGING_ELEMENT_META) as HangingElementType[]).map((k) => ({
                            id: k,
                            label: cleanPartName(HANGING_ELEMENT_META[k].label),
                          })),
                          tip: (Object.keys(SYNTHESIZED_TIP_META) as SynthesizedTipPrimitive[]).map((k) => ({
                            id: k,
                            label: cleanPartName(SYNTHESIZED_TIP_META[k].label),
                          })),
                          basal: (Object.keys(SYNTHESIZED_BASAL_META) as SynthesizedBasalFoliageType[]).map((k) => ({
                            id: k,
                            label: cleanPartName(SYNTHESIZED_BASAL_META[k].label),
                          })),
                          bark: CURATED_BARK_TYPES.map((k) => ({
                            id: k,
                            label: cleanPartName(BARK_TYPE_META[k].label),
                          })),
                          flower: [{ id: 'custom_flower_corolla', label: 'Flor personalizada' }],
                        };

                        const activeSlot = slots.find((s) => s.kind === activePartPicker);

                        return (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-1.5">
                              {slots.map((slot) => {
                                const isOpen = activePartPicker === slot.kind;
                                return (
                                  <button
                                    key={slot.kind}
                                    onClick={() =>
                                      setActivePartPicker(isOpen ? null : slot.kind)
                                    }
                                    className={`${
                                      slot.fullWidth ? 'col-span-2' : ''
                                    } flex items-center gap-2 p-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                                      isOpen
                                        ? 'bg-emerald-950/60 border-emerald-400'
                                        : 'bg-[#0d141d] border-slate-700/80 hover:border-emerald-500/50'
                                    }`}
                                    title={`Elegir ${slot.title} visualmente`}
                                  >
                                    <PartVisualThumb
                                      kind={slot.kind}
                                      value={slot.value}
                                      colorTrunk={params.colorTrunk}
                                      colorMain={params.colorLeafMain}
                                      colorTip={params.colorLeafTip}
                                      colorFlower={params.colorFlower}
                                      colorAccent={params.colorAccent}
                                      size={32}
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
                                        {slot.title}
                                      </div>
                                      <div className="text-[10px] text-slate-100 font-medium truncate">
                                        {slot.label}
                                      </div>
                                    </div>
                                    <span className="text-[10px] text-slate-400 shrink-0">
                                      {isOpen ? '▴' : '▾'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {activePartPicker && activeSlot && (
                              <div className="bg-[#0a1018] border border-emerald-500/45 rounded-lg p-2 space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-semibold text-emerald-300">
                                    Elige {activeSlot.title} ({pickerOptions[activePartPicker].length})
                                  </span>
                                  <button
                                    onClick={() => setActivePartPicker(null)}
                                    className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                                  >
                                    Cerrar ✕
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-64 overflow-y-auto studio-scroll pr-0.5">
                                  {(() => {
                                    const subMap = new Map<string, Array<{ id: string; label: string }>>();
                                    for (const opt of pickerOptions[activePartPicker]) {
                                      const gTitle = getPartSubGroup(activePartPicker, opt.id);
                                      if (!subMap.has(gTitle)) subMap.set(gTitle, []);
                                      subMap.get(gTitle)!.push(opt);
                                    }
                                    return Array.from(subMap.entries()).map(([gTitle, opts]) => (
                                      <div key={gTitle} className="space-y-1">
                                        <div className="text-[9px] font-semibold uppercase tracking-wider text-emerald-300/90 px-1 pt-0.5 flex items-center justify-between border-b border-slate-800/80 pb-0.5">
                                          <span>{gTitle}</span>
                                          <span className="text-slate-500 font-mono">{opts.length}</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-1.5">
                                          {opts.map((opt) => {
                                            const selected = activeSlot.value === opt.id;
                                            return (
                                              <button
                                                key={opt.id}
                                                draggable={true}
                                                onDragStart={(e) => {
                                                  e.dataTransfer.setData('application/arborea-bark', opt.id);
                                                  e.dataTransfer.setData('application/arborea-shader-kind', activePartPicker || 'bark');
                                                  e.dataTransfer.setData('application/arborea-shader-id', opt.id);
                                                  e.dataTransfer.setData('application/arborea-shader-label', opt.label);
                                                  e.dataTransfer.setData('text/plain', opt.id);
                                                  e.dataTransfer.effectAllowed = 'copy';
                                                }}
                                                onClick={() => {
                                                  if (activePartPicker === 'stem') {
                                                    updateCustomPart({ stemStructure: opt.id as StemStructureType });
                                                  } else if (activePartPicker === 'canopy') {
                                                    const nextCanopy = opt.id as CanopyElementType;
                                                    updateCustomPart({
                                                      canopyElement: nextCanopy,
                                                      synthesizedHeadTopology:
                                                        nextCanopy === 'procedural_lathe_head'
                                                          ? 'revolved_lathe_chalice'
                                                          : nextCanopy === 'custom_spline_leaf_crown'
                                                          ? 'spline_petal_corona'
                                                          : 'none',
                                                    });
                                                  } else if (activePartPicker === 'surface') {
                                                    updateCustomPart({ surfaceElement: opt.id as SurfaceElementType });
                                                  } else if (activePartPicker === 'hanging') {
                                                    updateCustomPart({ hangingElement: opt.id as HangingElementType });
                                                  } else if (activePartPicker === 'tip') {
                                                    updateCustomPart({ synthesizedTipPrimitive: opt.id as SynthesizedTipPrimitive });
                                                  } else if (activePartPicker === 'basal') {
                                                    updateCustomPart({ synthesizedBasalFoliage: opt.id as SynthesizedBasalFoliageType });
                                                  } else if (activePartPicker === 'bark') {
                                                    handleAssignBarkShader(opt.id as BarkType);
                                                  }
                                                }}
                                                className={`flex flex-col items-center gap-1 p-1.5 rounded border text-center cursor-pointer transition-colors ${
                                                  selected
                                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                                    : 'bg-[#111926] border-slate-800 hover:border-slate-600 text-slate-300'
                                                }`}
                                                title={opt.label}
                                              >
                                                <PartVisualThumb
                                                  kind={activePartPicker}
                                                  value={opt.id}
                                                  colorTrunk={params.colorTrunk}
                                                  colorMain={params.colorLeafMain}
                                                  colorTip={params.colorLeafTip}
                                                  colorFlower={params.colorFlower}
                                                  colorAccent={params.colorAccent}
                                                  size={38}
                                                />
                                                <span className="text-[9px] leading-tight line-clamp-2 w-full">
                                                  {opt.label}
                                                </span>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    ));
                                  })()}
                                </div>
                              </div>
                            )}

                            {/* Quick Bonsai / Canopy Leaf Type Selector */}
                            {params.engine === 'composed_custom' &&
                              (curCanopy === 'cloud_bonsai_pads' || curCanopy === 'custom_leaf_lamina') && (
                                <div className="bg-[#0d141d] border border-emerald-500/35 rounded-md p-2 space-y-1">
                                  <div className="flex items-center justify-between text-[10px]">
                                    <span className="font-semibold text-emerald-300">
                                      🍃 Tipo de Hoja en Copa / Bonsái
                                    </span>
                                    <span className="text-[9px] text-slate-400">
                                      {curCanopy === 'cloud_bonsai_pads' ? 'Ramillos 3D' : 'Láminas'}
                                    </span>
                                  </div>
                                  <select
                                    value={params.foliageType}
                                    onChange={(e) =>
                                      updateParam('foliageType', e.target.value as FoliageType)
                                    }
                                    className="w-full bg-[#131d2b] border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-100 cursor-pointer"
                                  >
                                    <option value="broadleaf_ovate">
                                      Ramillo Fino Bonsái (Compuesto)
                                    </option>
                                    <option value="broadleaf_palmate">
                                      Arce Japonés Palmeado (5 Puntas)
                                    </option>
                                    <option value="weeping_strands">
                                      Sauce Llorón / Hojas Colgantes
                                    </option>
                                    <option value="needles_fascicle">
                                      Acículas de Pino / Enebro
                                    </option>
                                    <option value="broadleaf_lanceolate">
                                      Hoja Lanceolada Esbelta
                                    </option>
                                    <option value="broadleaf_heart">
                                      Hoja Cordiforme / Corazón
                                    </option>
                                    <option value="broadleaf_ginkgo">
                                      Abanico Bilobulado (Ginkgo)
                                    </option>
                                    <option value="fronds_fern">
                                      Fronda Pinnada / Helecho
                                    </option>
                                    <option value="blossom_clusters">
                                      Ramillete con Flores 3D
                                    </option>
                                    <option value="ai_custom_element">
                                      Automático según Lóbulos
                                    </option>
                                  </select>
                                </div>
                              )}

                            {/* Live Flower / Bud Openness Quick-Slider in Section 1 */}
                            {([
                              'custom_flower_corolla',
                              'radiating_floret_head',
                              'lotus_magnolia_corolla_crown',
                              'passionflower_filament_corona',
                              'heliconia_bract_candelabra',
                              'custom_spline_leaf_crown',
                              'hanging_bell_cluster',
                              'succulent_fleshy_rosettes',
                              'dehiscent_seed_pods_coronas',
                              'procedural_lathe_head',
                              'conical_floral_spike',
                              'spotted_orchid_labellum_corolla',
                              'giant_arum_spathe_spadix',
                              'toothed_venus_jaw_trap',
                              'crater_tentacle_anemone',
                              'perforated_blossom_urn',
                              'caladium_heart_leaf_cluster',
                              'king_protea_crown',
                              'curled_horn_rosette',
                              'spiny_crater_dragon_orb',
                              'curled_witchhat_mushroom_cap',
                              'spherical_bubble_umbel',
                            ].includes(curCanopy) ||
                              params.foliageType === 'blossom_clusters' ||
                              curTip === 'micro_floret_star' ||
                              curTip === 'cupped_bell_calyx') && (
                              <div className="bg-[#0b1522] border border-pink-500/35 rounded-lg p-2 space-y-1.5 shadow-sm">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-semibold text-pink-300 flex items-center gap-1.5">
                                    <span>🌸</span> Apertura de Flor / Capullo
                                  </span>
                                  <span className="text-[10px] font-mono text-pink-200 font-bold">
                                    {Math.round(
                                      (params.customElement?.petalOpenness ?? params.petalOpenness ?? 0.65) * 100
                                    )}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  step={2}
                                  value={Math.round(
                                    (params.customElement?.petalOpenness ?? params.petalOpenness ?? 0.65) * 100
                                  )}
                                  onChange={(e) => {
                                    const val = Number((Number(e.target.value) / 100).toFixed(2));
                                    updateCustomPart({ petalOpenness: val });
                                    updateParam('petalOpenness', val);
                                  }}
                                  className="w-full accent-pink-500 cursor-pointer h-1.5 bg-slate-700 rounded-lg"
                                />
                                <div className="grid grid-cols-3 gap-1">
                                  {[
                                    { label: 'Capullo (0%)', val: 0 },
                                    { label: 'Copa (50%)', val: 0.5 },
                                    { label: 'Abierta (100%)', val: 1 },
                                  ].map((preset) => {
                                    const cur = params.customElement?.petalOpenness ?? params.petalOpenness ?? 0.65;
                                    const active = Math.abs(cur - preset.val) < 0.08;
                                    return (
                                      <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() => {
                                          updateCustomPart({ petalOpenness: preset.val });
                                          updateParam('petalOpenness', preset.val);
                                        }}
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-medium transition border cursor-pointer ${
                                          active
                                            ? 'bg-pink-500/30 border-pink-400 text-pink-200 font-bold'
                                            : 'bg-[#131f2e] border-slate-700/70 text-slate-300 hover:border-pink-400/50'
                                        }`}
                                      >
                                        {preset.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {params.customElement?.aiNewPartsReport && (
                        <div className="bg-emerald-950/40 border border-emerald-500/30 rounded px-2 py-1.5 text-[10px] text-emerald-200/90 leading-snug">
                          <span className="font-semibold text-emerald-300">Síntesis IA → 3D: </span>
                          {params.customElement.aiNewPartsReport}
                        </div>
                      )}
                    </div>
                  </details>
  );
}
