import {
  BarkType,
  ProceduralVineStyle,
  IvyLeafShape,
  VineFlowerType,
} from '../../types/botany';
import {
  BARK_TYPE_META,
  CURATED_BARK_TYPES,
} from '../../data/speciesCatalog';
import {
  VINE_FLOWER_TYPE_META,
  VINE_LEAF_SHAPE_META,
} from '../../engine/vineBotanyPrimitives';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function VineBasicsSection({ studio }: { studio: StudioState }) {
  const {
    params,
    setParams,
    updateParam,
  } = studio;
  return (
<details open className="bg-[#121c2c] border border-lime-500/40 rounded-lg overflow-hidden group">
                    <summary className="px-3 py-2 bg-[#162724] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-lime-300 select-none">
                      <span>1. Lianas y Trepadoras con Física</span>
                      <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                    </summary>
                    <div className="p-2.5 space-y-2.5">
                      {/* C. Physics-Based Vine & Root Generator */}
                      <div className="bg-[#0d1624] border border-lime-500/35 rounded-lg p-2 space-y-2">
                        <label className="flex items-center justify-between text-[11px] font-semibold text-lime-300 cursor-pointer">
                          <span>🌿 Generador de Lianas y Trepadoras con Física</span>
                          <input
                            type="checkbox"
                            checked={Boolean(params.vineEnabled)}
                            onChange={(e) => updateParam('vineEnabled', e.target.checked)}
                            className="accent-lime-400 w-4 h-4"
                          />
                        </label>
                        {params.vineEnabled && (() => {
                          const curStyle = params.vineStyle || 'climbing_ivy';
                          const defaultLeafShape: IvyLeafShape =
                            curStyle === 'strangler_banyan_web'
                              ? 'monstera_fenestrated'
                              : curStyle === 'hanging_catenary_lianas'
                              ? 'heart_cordate'
                              : curStyle === 'flowering_wisteria_vines'
                              ? 'jasmine_compound'
                              : 'english_ivy_5lobe';
                          const activeLeafShape = params.vineLeafShape || defaultLeafShape;
                          const activeFlowerType: VineFlowerType =
                            params.vineFlowerType !== undefined
                              ? params.vineFlowerType
                              : curStyle === 'flowering_wisteria_vines'
                              ? 'wisteria_raceme'
                              : 'none';
                          const flowerMeta = VINE_FLOWER_TYPE_META[activeFlowerType];
                          return (
                            <div className="space-y-2.5 pt-1.5 border-t border-slate-800">
                              <div className="grid grid-cols-2 gap-1">
                                {(
                                  [
                                    ['climbing_ivy', '🍃 Hiedra Trepadora'],
                                    ['hanging_catenary_lianas', '🌴 Lianas Catenaria'],
                                    ['strangler_banyan_web', '🌳 Raíces Banyan'],
                                    ['flowering_wisteria_vines', '🌸 Lianas Floridas'],
                                  ] as [ProceduralVineStyle, string][]
                                ).map(([vStyle, vLabel]) => (
                                  <button
                                    key={vStyle}
                                    type="button"
                                    onClick={() =>
                                      setParams((prev) => ({
                                        ...prev,
                                        vineStyle: vStyle,
                                        ...(vStyle === 'flowering_wisteria_vines' &&
                                        (prev.vineFlowerType ?? 'none') === 'none'
                                          ? { vineFlowerType: 'wisteria_raceme' as VineFlowerType }
                                          : {}),
                                        ...(vStyle === 'strangler_banyan_web' && !prev.vineBarkType
                                          ? { vineBarkType: 'strangler_vine_lattice' as BarkType }
                                          : {}),
                                      }))
                                    }
                                    className={`px-2 py-1 rounded text-[10px] font-medium border cursor-pointer text-left truncate ${
                                      curStyle === vStyle
                                        ? 'bg-lime-500/25 border-lime-400 text-lime-100 font-semibold'
                                        : 'bg-[#121c2b] border-slate-700 text-slate-300 hover:border-lime-400/50'
                                    }`}
                                  >
                                    {vLabel}
                                  </button>
                                ))}
                              </div>

                              {/* 1) Raíces, Tallos & Deformidad Orgánica */}
                              <div className="bg-[#111b2a] border border-slate-700/80 rounded p-2 space-y-1.5">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                                  1. Raíces, Tallos & Deformidad Orgánica
                                </div>
                                <SliderControl
                                  label="Cantidad de Lianas / Raíces"
                                  value={params.vineCount ?? 6}
                                  min={2}
                                  max={16}
                                  step={1}
                                  onChange={(v) => updateParam('vineCount', v)}
                                />
                                <SliderControl
                                  label="Caída por Gravedad (Catenaria)"
                                  value={params.vineGravityDroop ?? 0.65}
                                  min={0.0}
                                  max={1.5}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateParam('vineGravityDroop', v)}
                                />
                                <SliderControl
                                  label="Adhesión Helicoidal al Tronco"
                                  value={Math.round((params.vineTrunkAdhesion ?? 0.78) * 100)}
                                  min={15}
                                  max={100}
                                  step={5}
                                  unit="%"
                                  onChange={(v) =>
                                    updateParam('vineTrunkAdhesion', Number((v / 100).toFixed(2)))
                                  }
                                />
                                <SliderControl
                                  label="Deformidad / Nudosidad de Raíces y Tallos"
                                  value={params.vineRootDeformation ?? 0.8}
                                  min={0.0}
                                  max={1.5}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateParam('vineRootDeformation', v)}
                                />
                                <div className="space-y-1">
                                  <label className="text-[10px] text-slate-300 block">
                                    Corteza / Textura de Raíces y Lianas
                                  </label>
                                  <select
                                    value={
                                      params.vineBarkType ||
                                      (curStyle === 'strangler_banyan_web'
                                        ? 'strangler_vine_lattice'
                                        : 'mossy_deadwood')
                                    }
                                    onChange={(e) =>
                                      updateParam('vineBarkType', e.target.value as BarkType)
                                    }
                                    className="w-full bg-[#131d2d] border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-200 focus:border-lime-400 outline-none"
                                  >
                                    {CURATED_BARK_TYPES.map((bKey) => (
                                      <option key={bKey} value={bKey}>
                                        {BARK_TYPE_META[bKey].label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="grid grid-cols-2 gap-2 pt-0.5">
                                  <label className="flex items-center justify-between text-[10px] text-slate-300">
                                    <span>Tallo / Raíz:</span>
                                    <input
                                      type="color"
                                      value={
                                        params.vineStemColor ||
                                        (curStyle === 'strangler_banyan_web'
                                          ? '#5c4028'
                                          : '#4a3a26')
                                      }
                                      onChange={(e) =>
                                        updateParam('vineStemColor', e.target.value)
                                      }
                                      className="w-10 h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                    />
                                  </label>
                                  <label className="flex items-center justify-between text-[10px] text-slate-300">
                                    <span>Musgo / Grieta:</span>
                                    <input
                                      type="color"
                                      value={
                                        params.vineStemSecondaryColor ||
                                        (curStyle === 'strangler_banyan_web'
                                          ? '#3d5a2b'
                                          : '#354f24')
                                      }
                                      onChange={(e) =>
                                        updateParam('vineStemSecondaryColor', e.target.value)
                                      }
                                      className="w-10 h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                    />
                                  </label>
                                </div>
                              </div>

                              {/* 2) Hojas de Enredadera (11 Especies) */}
                              <div className="bg-[#111b2a] border border-slate-700/80 rounded p-2 space-y-1.5">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                                  2. Hojas de Enredadera (11 Especies)
                                </div>
                                <select
                                  value={activeLeafShape}
                                  onChange={(e) =>
                                    updateParam('vineLeafShape', e.target.value as IvyLeafShape)
                                  }
                                  className="w-full bg-[#131d2d] border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-200 focus:border-emerald-400 outline-none"
                                >
                                  {(
                                    Object.entries(VINE_LEAF_SHAPE_META) as [
                                      IvyLeafShape,
                                      { label: string },
                                    ][]
                                  ).map(([lKey, lMeta]) => (
                                    <option key={lKey} value={lKey}>
                                      {lMeta.label}
                                    </option>
                                  ))}
                                </select>
                                {activeLeafShape !== 'none' && (
                                  <>
                                    <SliderControl
                                      label="Densidad de Hojas en Liana"
                                      value={params.vineFoliageDensity ?? 0.85}
                                      min={0.0}
                                      max={1.5}
                                      step={0.05}
                                      unit="×"
                                      onChange={(v) => updateParam('vineFoliageDensity', v)}
                                    />
                                    <SliderControl
                                      label="Tamaño de Hojas"
                                      value={params.vineLeafScale ?? 1.0}
                                      min={0.4}
                                      max={2.0}
                                      step={0.05}
                                      unit="×"
                                      onChange={(v) => updateParam('vineLeafScale', v)}
                                    />
                                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                                      <label className="flex items-center justify-between text-[10px] text-slate-300">
                                        <span>Hoja Base:</span>
                                        <input
                                          type="color"
                                          value={params.vineColor || '#2d6a3e'}
                                          onChange={(e) =>
                                            updateParam('vineColor', e.target.value)
                                          }
                                          className="w-10 h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                        />
                                      </label>
                                      <label className="flex items-center justify-between text-[10px] text-slate-300">
                                        <span>Hoja Punta:</span>
                                        <input
                                          type="color"
                                          value={params.vineLeafTipColor || '#66bb6a'}
                                          onChange={(e) =>
                                            updateParam('vineLeafTipColor', e.target.value)
                                          }
                                          className="w-10 h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                        />
                                      </label>
                                    </div>
                                  </>
                                )}
                              </div>

                              {/* 3) Flores 3D Acompañantes (con las Hojas) */}
                              <div className="bg-[#111b2a] border border-slate-700/80 rounded p-2 space-y-1.5">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-pink-300">
                                  3. Flores 3D Acompañantes (con las Hojas)
                                </div>
                                <select
                                  value={activeFlowerType}
                                  onChange={(e) => {
                                    const ft = e.target.value as VineFlowerType;
                                    const meta = VINE_FLOWER_TYPE_META[ft];
                                    setParams((prev) => ({
                                      ...prev,
                                      vineFlowerType: ft,
                                      vineFlowerColor: meta.defaultPetal,
                                      vineFlowerCenterColor: meta.defaultCenter,
                                    }));
                                  }}
                                  className="w-full bg-[#131d2d] border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-200 focus:border-pink-400 outline-none"
                                >
                                  {(
                                    Object.entries(VINE_FLOWER_TYPE_META) as [
                                      VineFlowerType,
                                      { label: string; defaultPetal: string; defaultCenter: string },
                                    ][]
                                  ).map(([fKey, fMeta]) => (
                                    <option key={fKey} value={fKey}>
                                      {fMeta.label}
                                    </option>
                                  ))}
                                </select>
                                {activeFlowerType !== 'none' && (
                                  <>
                                    <SliderControl
                                      label="Densidad de Flores"
                                      value={params.vineFlowerDensity ?? 0.65}
                                      min={0.1}
                                      max={1.5}
                                      step={0.05}
                                      unit="×"
                                      onChange={(v) => updateParam('vineFlowerDensity', v)}
                                    />
                                    <SliderControl
                                      label="Tamaño de Flores"
                                      value={params.vineFlowerScale ?? 1.0}
                                      min={0.4}
                                      max={2.0}
                                      step={0.05}
                                      unit="×"
                                      onChange={(v) => updateParam('vineFlowerScale', v)}
                                    />
                                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                                      <label className="flex items-center justify-between text-[10px] text-slate-300">
                                        <span>Pétalos:</span>
                                        <input
                                          type="color"
                                          value={params.vineFlowerColor || flowerMeta.defaultPetal}
                                          onChange={(e) =>
                                            updateParam('vineFlowerColor', e.target.value)
                                          }
                                          className="w-10 h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                        />
                                      </label>
                                      <label className="flex items-center justify-between text-[10px] text-slate-300">
                                        <span>Centro / Garg.:</span>
                                        <input
                                          type="color"
                                          value={
                                            params.vineFlowerCenterColor ||
                                            flowerMeta.defaultCenter
                                          }
                                          onChange={(e) =>
                                            updateParam('vineFlowerCenterColor', e.target.value)
                                          }
                                          className="w-10 h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                        />
                                      </label>
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </details>
  );
}
