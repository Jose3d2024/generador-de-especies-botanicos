import {
  BarkType,
  TonalShaderMode,
  IvyStemShape,
  IvyLeafShape,
  IvyOrnamentType,
} from '../../types/botany';
import {
  BARK_TYPE_META,
  CURATED_BARK_TYPES,
  TONAL_SHADER_META,
} from '../../data/speciesCatalog';
import {
  DEFAULT_IVY_CONFIG,
  IVY_STYLE_PRESETS,
  IVY_LEAF_SHAPE_META,
  IVY_ORNAMENT_META,
  IVY_STEM_SHAPE_META,
} from '../../engine/climbingIvyEngine';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function VineIvySection({ studio }: { studio: StudioState }) {
  const {
    params,
    freehandTool,
    setFreehandTool,
    showTempNotice,
    updateIvyConfig,
  } = studio;
  return (
    <>
{(() => {
                    const ivy = { ...DEFAULT_IVY_CONFIG, ...(params.ivyConfig || {}) };
                    const seedPts = ivy.seedPoints || [];
                    return (
                      <details
                        open
                        className="bg-[#121c2c] border border-lime-500/40 rounded-lg overflow-hidden group"
                      >
                        <summary className="px-3 py-2 bg-[#162724] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-lime-300 select-none">
                          <span>2. Enredadera Adherente 3D (Hiedra sobre Malla)</span>
                          <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                        </summary>
                        <div className="p-2.5 space-y-2.5">
                          {/* Enable Toggle */}
                          <label className="flex items-center justify-between bg-[#0d1624] border border-lime-500/35 rounded-lg px-2.5 py-2 text-[11px] font-semibold text-lime-200 cursor-pointer">
                            <span>🪴 Activar Hiedra Adherente 3D sobre especie actual</span>
                            <input
                              type="checkbox"
                              checked={ivy.enabled}
                              onChange={(e) => {
                                const on = e.target.checked;
                                updateIvyConfig({ enabled: on });
                                if (!on && freehandTool === 'ivy_seed') {
                                  setFreehandTool('none');
                                }
                              }}
                              className="accent-lime-400 w-4 h-4 cursor-pointer"
                            />
                          </label>

                          {/* 6 Style Presets */}
                          <div className="space-y-1">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Estilos Preconfigurados de Hiedra
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              {IVY_STYLE_PRESETS.map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => {
                                    updateIvyConfig(preset.config);
                                    showTempNotice(`Estilo Hiedra: ${preset.label}`);
                                  }}
                                  className={`px-2 py-1.5 rounded text-[10px] border text-left cursor-pointer transition-colors flex items-center justify-between gap-1 ${
                                    ivy.enabled && ivy.presetId === preset.id
                                      ? 'bg-lime-500/25 border-lime-400 text-lime-100 font-semibold'
                                      : 'bg-[#0e1726] border-slate-700 text-slate-300 hover:border-lime-500/50'
                                  }`}
                                >
                                  <span className="truncate">{preset.label}</span>
                                  <span className="text-[8px] px-1 py-0.5 rounded bg-slate-800 text-lime-300 shrink-0">
                                    {preset.badge}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>

                          {ivy.enabled && (
                            <>
                              {/* Seed Placement */}
                              <div className="bg-[#0d1624] border border-slate-700/80 rounded-lg p-2 space-y-2">
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="font-semibold uppercase tracking-wider text-emerald-300">
                                    Semillas de Brote ({seedPts.length > 0 ? `${seedPts.length} clic 3D` : `${ivy.seedCount} auto`})
                                  </span>
                                  {seedPts.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateIvyConfig({ seedPoints: [] });
                                        showTempNotice('Semillas manuales borradas (modo automático)');
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-[9px] cursor-pointer"
                                    >
                                      Limpiar semillas
                                    </button>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFreehandTool((prev) =>
                                      prev === 'ivy_seed' ? 'none' : 'ivy_seed'
                                    )
                                  }
                                  className={`w-full py-1.5 px-2.5 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                                    freehandTool === 'ivy_seed'
                                      ? 'bg-lime-500 text-slate-950 border-lime-300 shadow-sm'
                                      : 'bg-[#132220] text-lime-200 border-lime-500/40 hover:bg-lime-500/20'
                                  }`}
                                >
                                  {freehandTool === 'ivy_seed'
                                    ? '🌱 Modo Siembra Activo — Haz clic en la malla 3D'
                                    : '🌱 Sembrar Hiedra en Malla (Clic 3D)'}
                                </button>
                                <label className="flex items-center justify-between text-[10px] text-slate-300 cursor-pointer">
                                  <span>Trepar también sobre copa, flores y hojas</span>
                                  <input
                                    type="checkbox"
                                    checked={ivy.climbCanopy}
                                    onChange={(e) =>
                                      updateIvyConfig({ climbCanopy: e.target.checked })
                                    }
                                    className="accent-lime-400 cursor-pointer"
                                  />
                                </label>
                                {seedPts.length === 0 && (
                                  <SliderControl
                                    label="Brotes Automáticos en Base"
                                    value={ivy.seedCount}
                                    min={1}
                                    max={10}
                                    step={1}
                                    onChange={(v) => updateIvyConfig({ seedCount: v })}
                                  />
                                )}
                              </div>

                              {/* Stem, Leaf & Flower/Seed Morphology */}
                              <div className="bg-[#0d1624] border border-slate-700/80 rounded-lg p-2 space-y-2">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-lime-300">
                                  Morfología: Tallos, Hojas & Flores / Semillas
                                </div>
                                <div className="grid grid-cols-2 gap-1">
                                  {(
                                    Object.entries(IVY_STEM_SHAPE_META) as [
                                      IvyStemShape,
                                      { label: string; desc: string },
                                    ][]
                                  ).map(([sKey, sMeta]) => (
                                    <button
                                      key={sKey}
                                      type="button"
                                      title={sMeta.desc}
                                      onClick={() => updateIvyConfig({ stemShape: sKey })}
                                      className={`px-2 py-1 rounded text-[10px] border text-left truncate cursor-pointer ${
                                        ivy.stemShape === sKey
                                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100 font-semibold'
                                          : 'bg-[#121c2b] border-slate-700 text-slate-300 hover:border-emerald-500/50'
                                      }`}
                                    >
                                      {sMeta.label}
                                    </button>
                                  ))}
                                </div>
                                <SliderControl
                                  label="Grosor de Liana / Tallo"
                                  value={ivy.stemRadius}
                                  min={0.01}
                                  max={0.07}
                                  step={0.002}
                                  unit="m"
                                  onChange={(v) => updateIvyConfig({ stemRadius: v })}
                                />

                                <div className="space-y-1 pt-1 border-t border-slate-800/80">
                                  <label className="text-[10px] text-slate-300 block">
                                    Forma de Hoja de Hiedra
                                  </label>
                                  <select
                                    value={ivy.leafShape}
                                    onChange={(e) =>
                                      updateIvyConfig({
                                        leafShape: e.target.value as IvyLeafShape,
                                      })
                                    }
                                    className="w-full bg-[#131d2d] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 focus:border-lime-400 outline-none"
                                  >
                                    {(
                                      Object.entries(IVY_LEAF_SHAPE_META) as [
                                        IvyLeafShape,
                                        { label: string },
                                      ][]
                                    ).map(([lKey, lMeta]) => (
                                      <option key={lKey} value={lKey}>
                                        {lMeta.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                {ivy.leafShape !== 'none' && (
                                  <>
                                    <SliderControl
                                      label="Densidad de Hojas"
                                      value={Math.round(ivy.leafProbability * 100)}
                                      min={5}
                                      max={100}
                                      step={5}
                                      unit="%"
                                      onChange={(v) =>
                                        updateIvyConfig({
                                          leafProbability: Number((v / 100).toFixed(2)),
                                        })
                                      }
                                    />
                                    <SliderControl
                                      label="Tamaño de Hoja"
                                      value={ivy.leafSize}
                                      min={0.06}
                                      max={0.42}
                                      step={0.01}
                                      unit="m"
                                      onChange={(v) => updateIvyConfig({ leafSize: v })}
                                    />
                                  </>
                                )}

                                <div className="space-y-1 pt-1 border-t border-slate-800/80">
                                  <label className="text-[10px] text-slate-300 block">
                                    Flores, Bayas & Semillas
                                  </label>
                                  <select
                                    value={ivy.ornamentType}
                                    onChange={(e) =>
                                      updateIvyConfig({
                                        ornamentType: e.target.value as IvyOrnamentType,
                                      })
                                    }
                                    className="w-full bg-[#131d2d] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 focus:border-lime-400 outline-none"
                                  >
                                    {(
                                      Object.entries(IVY_ORNAMENT_META) as [
                                        IvyOrnamentType,
                                        { label: string },
                                      ][]
                                    ).map(([oKey, oMeta]) => (
                                      <option key={oKey} value={oKey}>
                                        {oMeta.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                {ivy.ornamentType !== 'none' && (
                                  <>
                                    <SliderControl
                                      label="Densidad de Flores / Semillas"
                                      value={Math.round(ivy.ornamentDensity * 100)}
                                      min={5}
                                      max={100}
                                      step={5}
                                      unit="%"
                                      onChange={(v) =>
                                        updateIvyConfig({
                                          ornamentDensity: Number((v / 100).toFixed(2)),
                                        })
                                      }
                                    />
                                    <SliderControl
                                      label="Escala de Flores / Semillas"
                                      value={ivy.ornamentSize}
                                      min={0.4}
                                      max={2.0}
                                      step={0.05}
                                      unit="×"
                                      onChange={(v) => updateIvyConfig({ ornamentSize: v })}
                                    />
                                  </>
                                )}
                              </div>

                              {/* Independent Shader & Color Controls */}
                              <div className="bg-[#0d1624] border border-slate-700/80 rounded-lg p-2 space-y-2">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-purple-300">
                                  Shader & Material Independiente
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] text-slate-300 block">
                                    Shader Tonal de Hojas y Flores (Ivy)
                                  </label>
                                  <select
                                    value={ivy.tonalMode}
                                    onChange={(e) =>
                                      updateIvyConfig({
                                        tonalMode: e.target.value as TonalShaderMode,
                                      })
                                    }
                                    className="w-full bg-[#131d2d] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 focus:border-purple-400 outline-none"
                                  >
                                    {(
                                      Object.entries(TONAL_SHADER_META) as [
                                        TonalShaderMode,
                                        { label: string; short: string; description: string },
                                      ][]
                                    ).map(([tKey, tMeta]) => (
                                      <option key={tKey} value={tKey}>
                                        {tMeta.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] text-slate-300 block">
                                    Shader / Textura del Tallo (Ivy)
                                  </label>
                                  <select
                                    value={ivy.barkType}
                                    onChange={(e) =>
                                      updateIvyConfig({
                                        barkType: e.target.value as BarkType,
                                      })
                                    }
                                    className="w-full bg-[#131d2d] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 focus:border-purple-400 outline-none"
                                  >
                                    {CURATED_BARK_TYPES.map((bKey) => (
                                      <option key={bKey} value={bKey}>
                                        {BARK_TYPE_META[bKey].label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="grid grid-cols-4 gap-1.5 pt-1">
                                  <label className="flex flex-col items-center gap-0.5 text-[9px] text-slate-300">
                                    <span>Tallo</span>
                                    <input
                                      type="color"
                                      value={ivy.colorStem}
                                      onChange={(e) =>
                                        updateIvyConfig({ colorStem: e.target.value })
                                      }
                                      className="w-full h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                    />
                                  </label>
                                  <label className="flex flex-col items-center gap-0.5 text-[9px] text-slate-300">
                                    <span>Hoja Base</span>
                                    <input
                                      type="color"
                                      value={ivy.colorLeafBase}
                                      onChange={(e) =>
                                        updateIvyConfig({ colorLeafBase: e.target.value })
                                      }
                                      className="w-full h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                    />
                                  </label>
                                  <label className="flex flex-col items-center gap-0.5 text-[9px] text-slate-300">
                                    <span>Hoja Punta</span>
                                    <input
                                      type="color"
                                      value={ivy.colorLeafTip}
                                      onChange={(e) =>
                                        updateIvyConfig({ colorLeafTip: e.target.value })
                                      }
                                      className="w-full h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                    />
                                  </label>
                                  <label className="flex flex-col items-center gap-0.5 text-[9px] text-slate-300">
                                    <span>Flor / Semilla</span>
                                    <input
                                      type="color"
                                      value={ivy.colorOrnament}
                                      onChange={(e) =>
                                        updateIvyConfig({ colorOrnament: e.target.value })
                                      }
                                      className="w-full h-5 rounded cursor-pointer bg-transparent border border-slate-700"
                                    />
                                  </label>
                                </div>
                                <SliderControl
                                  label="Brillo Emisivo / Biolum (Ivy)"
                                  value={ivy.glowIntensity}
                                  min={0}
                                  max={2}
                                  step={0.05}
                                  onChange={(v) => updateIvyConfig({ glowIntensity: v })}
                                />
                                <SliderControl
                                  label="Humedad / Brillo Ceroso"
                                  value={ivy.glossiness}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateIvyConfig({ glossiness: v })}
                                />
                                <SliderControl
                                  label="Iridiscencia Película Delgada"
                                  value={ivy.iridescence}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateIvyConfig({ iridescence: v })}
                                />
                              </div>

                              {/* Growth Physics Controls */}
                              <details className="bg-[#0d1624] border border-slate-700/80 rounded-lg overflow-hidden">
                                <summary className="px-2.5 py-1.5 cursor-pointer text-[10px] font-semibold uppercase tracking-wider text-sky-300 select-none flex items-center justify-between">
                                  <span>Física de Crecimiento sobre Malla</span>
                                  <span className="text-slate-400">▾</span>
                                </summary>
                                <div className="p-2 space-y-2 border-t border-slate-800/80">
                                  <SliderControl
                                    label="Longitud / Iteraciones"
                                    value={ivy.maxIterations}
                                    min={15}
                                    max={130}
                                    step={2}
                                    onChange={(v) => updateIvyConfig({ maxIterations: v })}
                                  />
                                  <SliderControl
                                    label="Tamaño de Paso (ivySize)"
                                    value={ivy.ivySize}
                                    min={0.06}
                                    max={0.28}
                                    step={0.01}
                                    unit="m"
                                    onChange={(v) => updateIvyConfig({ ivySize: v })}
                                  />
                                  <SliderControl
                                    label="Adhesión a la Malla"
                                    value={ivy.adhesionWeight}
                                    min={0.1}
                                    max={2.5}
                                    step={0.05}
                                    onChange={(v) => updateIvyConfig({ adhesionWeight: v })}
                                  />
                                  <SliderControl
                                    label="Radio Máx. de Atracción"
                                    value={ivy.maxAdhesionDist}
                                    min={0.25}
                                    max={1.8}
                                    step={0.05}
                                    unit="m"
                                    onChange={(v) => updateIvyConfig({ maxAdhesionDist: v })}
                                  />
                                  <SliderControl
                                    label="Gravedad / Caída Péndula"
                                    value={ivy.gravityWeight}
                                    min={0}
                                    max={2}
                                    step={0.05}
                                    onChange={(v) => updateIvyConfig({ gravityWeight: v })}
                                  />
                                  <SliderControl
                                    label="Inercia Direccional (Primary)"
                                    value={ivy.primaryWeight}
                                    min={0.1}
                                    max={1.5}
                                    step={0.05}
                                    onChange={(v) => updateIvyConfig({ primaryWeight: v })}
                                  />
                                  <SliderControl
                                    label="Meandro Aleatorio (Random)"
                                    value={ivy.randomWeight}
                                    min={0}
                                    max={2}
                                    step={0.05}
                                    onChange={(v) => updateIvyConfig({ randomWeight: v })}
                                  />
                                  <SliderControl
                                    label="Probabilidad de Bifurcación"
                                    value={Math.round(ivy.branchingProbability * 100)}
                                    min={0}
                                    max={45}
                                    step={2}
                                    unit="%"
                                    onChange={(v) =>
                                      updateIvyConfig({
                                        branchingProbability: Number((v / 100).toFixed(2)),
                                      })
                                    }
                                  />
                                  <SliderControl
                                    label="Máx. Longitud Flotante sin Apoyo"
                                    value={ivy.maxFloatLength}
                                    min={0.2}
                                    max={2.2}
                                    step={0.05}
                                    unit="m"
                                    onChange={(v) => updateIvyConfig({ maxFloatLength: v })}
                                  />
                                </div>
                              </details>
                            </>
                          )}
                        </div>
                      </details>
                    );
                  })()}
    </>
  );
}
