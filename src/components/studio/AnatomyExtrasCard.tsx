import {
  BarkType,
  GrowthEngine,
} from '../../types/botany';
import {
  BARK_TYPE_META,
  CURATED_BARK_TYPES,
  ENGINE_META,
} from '../../data/speciesCatalog';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function AnatomyExtrasCard({ studio }: { studio: StudioState }) {
  const {
    params,
    updateParam,
  } = studio;
  return (
<details className="bg-[#131d2b] border border-slate-800/90 rounded-lg overflow-hidden group">
                    <summary className="px-3 py-2 bg-[#162130] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-400 select-none">
                      <span>5. Arquitectura Avanzada (Motor, Raíces y Corteza)</span>
                      <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                    </summary>
                    <div className="p-2.5 space-y-3">
                      <div className="bg-[#0d1624] border border-emerald-500/35 rounded-lg p-2.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-400">
                            Sistema Radicular (Cuello Radicular)
                          </span>
                          <label className="flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer">
                            <span>Mostrar</span>
                            <input
                              type="checkbox"
                              checked={params.showRoots}
                              onChange={(e) => updateParam('showRoots', e.target.checked)}
                              className="accent-emerald-500 w-4 h-4"
                            />
                          </label>
                        </div>

                        {params.showRoots && (
                          <>
                            <SliderControl
                              label="Cantidad de Raíces Principales"
                              value={params.rootCount ?? 5}
                              min={1}
                              max={16}
                              step={1}
                              onChange={(v) => updateParam('rootCount', v)}
                            />
                            <SliderControl
                              label="Extensión / Tamaño de Raíces"
                              value={params.rootLength ?? 1.2}
                              min={0.3}
                              max={3.5}
                              step={0.1}
                              unit="×"
                              onChange={(v) => updateParam('rootLength', v)}
                            />
                            <SliderControl
                              label="Grosor / Tablares de Raíz"
                              value={params.rootThickness ?? 1.0}
                              min={0.3}
                              max={2.2}
                              step={0.05}
                              unit="×"
                              onChange={(v) => updateParam('rootThickness', v)}
                            />
                            <SliderControl
                              label="Altura de Arranque (Superficial ↔ Zanco)"
                              value={params.rootArch ?? 0.35}
                              min={0.1}
                              max={2.0}
                              step={0.05}
                              unit="×"
                              onChange={(v) => updateParam('rootArch', v)}
                            />
                          </>
                        )}
                      </div>

                      <div className="bg-[#0d1624] border border-slate-800/80 rounded-lg p-2.5 space-y-2.5">
                        <div className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-400">
                          Motor de Crecimiento &amp; Fuste Principal
                        </div>

                        <select
                          value={params.engine}
                          onChange={(e) => updateParam('engine', e.target.value as GrowthEngine)}
                          className="w-full bg-[#0e151f] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200"
                        >
                          {(Object.keys(ENGINE_META) as GrowthEngine[]).map((eng) => (
                            <option key={eng} value={eng}>
                              {ENGINE_META[eng].label}
                            </option>
                          ))}
                        </select>

                        <SliderControl
                          label="Altura Base"
                          value={params.height}
                          min={1.2}
                          max={14}
                          step={0.2}
                          unit="m"
                          onChange={(v) => updateParam('height', v)}
                        />
                        <SliderControl
                          label="Radio Basal del Tronco"
                          value={params.radius}
                          min={0.08}
                          max={1.2}
                          step={0.02}
                          unit="m"
                          onChange={(v) => updateParam('radius', v)}
                        />
                        <SliderControl
                          label="Conicidad (Taper)"
                          value={params.taper}
                          min={0.45}
                          max={0.95}
                          step={0.02}
                          onChange={(v) => updateParam('taper', v)}
                        />
                        <SliderControl
                          label="Ensanchamiento Cuello (Buttress Flare)"
                          value={params.flare}
                          min={0.0}
                          max={1.5}
                          step={0.05}
                          onChange={(v) => updateParam('flare', v)}
                        />
                      </div>

                      <div className="bg-[#0d1624] border border-slate-800/80 rounded-lg p-2.5 space-y-2.5">
                        <div className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-400">
                          Ramificación, Dominancia &amp; Corteza
                        </div>
                        <SliderControl
                          label="Órdenes de Ramificación"
                          value={params.levels}
                          min={1}
                          max={5}
                          step={1}
                          onChange={(v) => updateParam('levels', v)}
                        />
                        <SliderControl
                          label="Ramas por Nodo"
                          value={params.branchCount}
                          min={1}
                          max={8}
                          step={1}
                          onChange={(v) => updateParam('branchCount', v)}
                        />
                        <SliderControl
                          label="Ángulo de Inserción"
                          value={params.angle}
                          min={12}
                          max={85}
                          step={1}
                          unit="°"
                          onChange={(v) => updateParam('angle', v)}
                        />
                        <SliderControl
                          label="Dominancia Apical (Guía Central)"
                          value={params.apicalDominance}
                          min={0.1}
                          max={0.95}
                          step={0.05}
                          onChange={(v) => updateParam('apicalDominance', v)}
                        />
                        <SliderControl
                          label="Gravitropismo (Péndulo ↔ Erecto)"
                          value={params.gravity}
                          min={-0.65}
                          max={0.65}
                          step={0.02}
                          onChange={(v) => updateParam('gravity', v)}
                        />
                        <SliderControl
                          label="Torsión / Nudosidad (Gnarl)"
                          value={params.gnarl}
                          min={0}
                          max={0.85}
                          step={0.02}
                          onChange={(v) => updateParam('gnarl', v)}
                        />

                        <select
                          value={params.barkType}
                          onChange={(e) => updateParam('barkType', e.target.value as BarkType)}
                          className="w-full bg-[#0e151f] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200"
                        >
                          {CURATED_BARK_TYPES.map((bt) => (
                            <option key={bt} value={bt}>
                              {BARK_TYPE_META[bt].label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </details>
  );
}
