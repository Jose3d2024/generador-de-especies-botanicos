import {
  Wind,
  Camera,
} from 'lucide-react';
import {
  RepresentationStyle,
  CrownEnvelopeShape,
  PolygonLOD,
  EcosystemBaseType,
} from '../../types/botany';
import {
  REPRESENTATION_STYLE_META,
  CROWN_SHAPE_META,
  BACKGROUND_PRESETS,
  ECOSYSTEM_BASE_META,
} from '../../data/speciesCatalog';
import {
  HDRI_ENVIRONMENT_META,
  HDRI_ENVIRONMENT_ORDER,
} from '../../engine/proceduralHdriEnvironments';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function ScenePhase({ studio }: { studio: StudioState }) {
  const {
    params,
    quality,
    activePhase,
    viewportRef,
    baseSectionRef,
    highlightedPart,
    updateParam,
    updateQuality,
    applyBackgroundPreset,
    applyHdriEnvironment,
  } = studio;
  return (
    <>
{activePhase === 'scene' && (
                <div className="flex flex-col gap-3">
                  {/* Card 1: Integrated 3D Ecosystem Bases */}
                  <div
                    ref={baseSectionRef}
                    className={`bg-[#11202b] border rounded-lg p-3 space-y-3 transition-all ${
                      highlightedPart === 'ecosystem_base'
                        ? 'border-cyan-400 ring-2 ring-cyan-400/70 shadow-lg'
                        : 'border-cyan-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                        Bases de Ecosistema 3D (Terreno Integrado)
                      </span>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer">
                        <span>Visible</span>
                        <input
                          type="checkbox"
                          checked={quality.showGroundDisk}
                          onChange={(e) => updateQuality('showGroundDisk', e.target.checked)}
                          className="accent-cyan-400 w-3.5 h-3.5"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {(Object.keys(ECOSYSTEM_BASE_META) as EcosystemBaseType[]).map((eb) => {
                        const meta = ECOSYSTEM_BASE_META[eb];
                        const isCur = quality.ecosystemBase === eb;
                        return (
                          <button
                            key={eb}
                            type="button"
                            onClick={() => {
                              updateQuality('showGroundDisk', true);
                              updateQuality('ecosystemBase', eb);
                            }}
                            title={meta.description}
                            className={`px-2 py-1.5 rounded border text-left flex items-center justify-between gap-1.5 text-[11px] cursor-pointer transition-all ${
                              isCur
                                ? 'bg-cyan-950/70 border-cyan-400 text-cyan-200 font-semibold'
                                : 'bg-[#0b151d] border-slate-700/80 text-slate-300 hover:border-cyan-500/50'
                            }`}
                          >
                            <span className="truncate">{meta.short}</span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <span
                                className="w-2.5 h-2.5 rounded-xs border border-white/25"
                                style={{ backgroundColor: meta.swatchA }}
                              />
                              <span
                                className="w-2.5 h-2.5 rounded-xs border border-white/25"
                                style={{ backgroundColor: meta.swatchB }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      {ECOSYSTEM_BASE_META[quality.ecosystemBase || 'auto'].description}
                    </p>

                    <SliderControl
                      label="Escala / Amplitud de la Base"
                      value={quality.ecosystemBaseScale ?? 1.0}
                      min={0.4}
                      max={2.4}
                      step={0.05}
                      unit="×"
                      onChange={(v) => updateQuality('ecosystemBaseScale', v)}
                    />

                    <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                      <span>Incluir Base 3D al Exportar (.GLB / .OBJ)</span>
                      <input
                        type="checkbox"
                        checked={quality.includeBaseInExport ?? true}
                        onChange={(e) => updateQuality('includeBaseInExport', e.target.checked)}
                        className="accent-cyan-400 w-4 h-4"
                      />
                    </label>
                  </div>

                  {/* Card 2A: 360° HDRI Panoramic Environments (Forests, Deserts, Mountains, Seabed) */}
                  <div className="bg-[#111c2b] border border-emerald-500/45 rounded-lg p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                        🌅 Fondos Panorámicos HDRI 360° (IBL)
                      </span>
                      <span className="text-[9.5px] font-mono text-emerald-400">
                        {HDRI_ENVIRONMENT_META[quality.hdriEnvironment || 'none'].short}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {HDRI_ENVIRONMENT_ORDER.map((hdriId) => {
                        const meta = HDRI_ENVIRONMENT_META[hdriId];
                        const isCur = (quality.hdriEnvironment || 'none') === hdriId;
                        return (
                          <button
                            key={hdriId}
                            type="button"
                            onClick={() => applyHdriEnvironment(hdriId, false)}
                            title={meta.description}
                            className={`rounded-lg border overflow-hidden text-left transition-all cursor-pointer flex flex-col ${
                              isCur
                                ? 'border-emerald-400 ring-1 ring-emerald-400/70 bg-emerald-950/60'
                                : 'border-slate-700/80 bg-[#0b131e] hover:border-emerald-500/50'
                            }`}
                          >
                            <div
                              className="w-full h-9 relative flex items-center justify-between px-1.5 border-b border-slate-800/80"
                              style={{ background: meta.previewGradient }}
                            >
                              <span className="text-xs drop-shadow">{meta.icon}</span>
                              {hdriId !== 'none' && (
                                <span className="px-1 py-0.2 rounded bg-slate-950/75 text-[8px] font-mono text-emerald-300">
                                  360°
                                </span>
                              )}
                            </div>
                            <div className="px-1.5 py-1">
                              <div className="text-[10px] font-semibold text-slate-100 leading-tight truncate">
                                {meta.short}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      {HDRI_ENVIRONMENT_META[quality.hdriEnvironment || 'none'].description}
                    </p>

                    {(quality.hdriEnvironment || 'none') !== 'none' && (
                      <div className="space-y-2 pt-1.5 border-t border-slate-800/90">
                        <SliderControl
                          label="Exposición / Luz Ambiental HDRI"
                          value={quality.hdriExposure ?? 1.15}
                          min={0.4}
                          max={2.2}
                          step={0.05}
                          unit="×"
                          onChange={(v) => updateQuality('hdriExposure', v)}
                        />
                        <SliderControl
                          label="Desenfoque de Fondo (DOF)"
                          value={quality.hdriBlurriness ?? 0.04}
                          min={0.0}
                          max={0.6}
                          step={0.02}
                          onChange={(v) => updateQuality('hdriBlurriness', v)}
                        />
                        <SliderControl
                          label="Rotación Horizontal Panorama 360°"
                          value={quality.hdriRotationDeg ?? 0}
                          min={0}
                          max={360}
                          step={5}
                          unit="°"
                          onChange={(v) => updateQuality('hdriRotationDeg', v)}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            applyHdriEnvironment(quality.hdriEnvironment || 'none', true)
                          }
                          className="w-full py-1 px-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 text-[10px] font-semibold cursor-pointer"
                        >
                          🌍 Sincronizar Base 3D con este Bioma HDRI
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Card 2B: Solid Studio Background, Grid & Viewport Helpers */}
                  <div className="bg-[#151e2c] border border-slate-800/80 rounded-lg p-3 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      Color de Fondo Sólido, Rejilla y Ayudas
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {BACKGROUND_PRESETS.map((bgp) => {
                        const isCurrent =
                          (quality.hdriEnvironment || 'none') === 'none' &&
                          quality.backgroundColor.toLowerCase() === bgp.bg.toLowerCase();
                        return (
                          <button
                            key={bgp.id}
                            type="button"
                            onClick={() => applyBackgroundPreset(bgp)}
                            className={`px-2 py-1.5 rounded border text-left flex items-center justify-between gap-2 text-[11px] cursor-pointer transition-all ${
                              isCurrent
                                ? 'bg-emerald-950/60 border-emerald-400 text-emerald-300 font-semibold'
                                : 'bg-[#0e151f] border-slate-700/80 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <span className="truncate">{bgp.name}</span>
                            <span
                              className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                              style={{ backgroundColor: bgp.bg }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <div className="flex items-center justify-between bg-[#0e151f] border border-slate-700/80 rounded px-2 py-1">
                        <span className="text-[11px] text-slate-300">Fondo Libre</span>
                        <input
                          type="color"
                          value={quality.backgroundColor}
                          onChange={(e) => {
                            updateQuality('hdriEnvironment', 'none');
                            updateQuality('backgroundColor', e.target.value);
                          }}
                          className="w-7 h-5 rounded cursor-pointer bg-transparent"
                        />
                      </div>
                      <div className="flex items-center justify-between bg-[#0e151f] border border-slate-700/80 rounded px-2 py-1">
                        <span className="text-[11px] text-slate-300">Color Suelo CAD</span>
                        <input
                          type="color"
                          value={quality.groundColor}
                          onChange={(e) => updateQuality('groundColor', e.target.value)}
                          className="w-7 h-5 rounded cursor-pointer bg-transparent"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                      <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                        <span>Rejilla métrica del suelo (1 x 1 m, tecla G)</span>
                        <input
                          type="checkbox"
                          checked={quality.showGrid}
                          onChange={(e) => updateQuality('showGrid', e.target.checked)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                        <span>Malla de Alambre (Wireframe)</span>
                        <input
                          type="checkbox"
                          checked={quality.viewportMode === 'wireframe'}
                          onChange={(e) =>
                            updateQuality('viewportMode', e.target.checked ? 'wireframe' : 'lit')
                          }
                          className="accent-emerald-500 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                        <span>Rosa de los Vientos y Sol</span>
                        <input
                          type="checkbox"
                          checked={quality.showCompassSolar}
                          onChange={(e) => updateQuality('showCompassSolar', e.target.checked)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                        <span>Cotas de Altura y Diámetro</span>
                        <input
                          type="checkbox"
                          checked={quality.showDimensions}
                          onChange={(e) => updateQuality('showDimensions', e.target.checked)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                        <span>Referencia humana (1,8 m)</span>
                        <input
                          type="checkbox"
                          checked={quality.showScaleRef}
                          onChange={(e) => updateQuality('showScaleRef', e.target.checked)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                      </label>
                      <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                        <span>Mostrar Raíces 3D</span>
                        <input
                          type="checkbox"
                          checked={params.showRoots}
                          onChange={(e) => updateParam('showRoots', e.target.checked)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Card 3: Sun Lighting, Real Shadows & Animated Wind */}
                  <div className="bg-[#151e2c] border border-slate-800/80 rounded-lg p-3 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      Iluminación Solar, Sombras y Viento
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuality('shadowsEnabled', !(quality.shadowsEnabled ?? true))
                        }
                        className={`px-2 py-1.5 rounded border text-[11px] font-semibold cursor-pointer flex items-center justify-between transition-all ${
                          quality.shadowsEnabled ?? true
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#0e151f] border-slate-700 text-slate-400'
                        }`}
                      >
                        <span>🌓 Sombras 3D</span>
                        <span className="font-mono text-[10px]">
                          {quality.shadowsEnabled ?? true ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateQuality('showCompassSolar', !quality.showCompassSolar)
                        }
                        className={`px-2 py-1.5 rounded border text-[11px] font-semibold cursor-pointer flex items-center justify-between transition-all ${
                          quality.showCompassSolar
                            ? 'bg-yellow-500/25 border-yellow-400 text-yellow-200'
                            : 'bg-[#0e151f] border-slate-700 text-slate-400'
                        }`}
                      >
                        <span>☀️ Bola Sol 3D</span>
                        <span className="font-mono text-[10px]">
                          {quality.showCompassSolar ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>

                    {(quality.shadowsEnabled ?? true) && (
                      <SliderControl
                        label="Intensidad de Sombras Proyectadas"
                        value={Math.round((quality.shadowIntensity ?? 0.88) * 100)}
                        min={15}
                        max={100}
                        step={5}
                        unit="%"
                        onChange={(v) =>
                          updateQuality('shadowIntensity', Number((v / 100).toFixed(2)))
                        }
                      />
                    )}

                    <SliderControl
                      label="Elevación Solar"
                      value={params.sunElevation}
                      min={10}
                      max={88}
                      step={1}
                      unit="°"
                      onChange={(v) => updateParam('sunElevation', v)}
                    />
                    <SliderControl
                      label="Acimut Solar (Brújula)"
                      value={params.sunAzimuth}
                      min={0}
                      max={360}
                      step={2}
                      unit="°"
                      onChange={(v) => updateParam('sunAzimuth', v)}
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-300 flex items-center gap-1.5">
                        <Wind className="w-3.5 h-3.5 text-emerald-400" /> Animación de Viento
                      </span>
                      <input
                        type="checkbox"
                        checked={params.windEnabled}
                        onChange={(e) => updateParam('windEnabled', e.target.checked)}
                        className="accent-emerald-500 w-4 h-4 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Card 4: 7 3D Representation Styles & Envelope */}
                  <div className="bg-[#151e2c] border border-slate-800/80 rounded-lg p-3 space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      7 Estilos de Representación 3D &amp; Envolvente
                    </div>
                    {(Object.keys(REPRESENTATION_STYLE_META) as RepresentationStyle[]).map((st) => {
                      const info = REPRESENTATION_STYLE_META[st];
                      const active = params.representationStyle === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateParam('representationStyle', st)}
                          className={`w-full text-left p-2 rounded border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-emerald-950/60 border-emerald-500'
                              : 'bg-[#0e151f] border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold text-slate-100">{info.short}</div>
                            <div className="text-[10px] text-slate-400 line-clamp-1">
                              {info.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}

                    <select
                      value={params.crownShape}
                      onChange={(e) =>
                        updateParam('crownShape', e.target.value as CrownEnvelopeShape)
                      }
                      className="w-full bg-[#0e151f] border border-slate-700 rounded px-2 py-1.5 text-xs text-slate-200"
                    >
                      {(Object.keys(CROWN_SHAPE_META) as CrownEnvelopeShape[]).map((sh) => (
                        <option key={sh} value={sh}>
                          {CROWN_SHAPE_META[sh].label}
                        </option>
                      ))}
                    </select>

                    <SliderControl
                      label="Opacidad de Copa (Rayos X)"
                      value={params.canopyOpacity}
                      min={0.2}
                      max={1.0}
                      step={0.05}
                      onChange={(v) => updateParam('canopyOpacity', v)}
                    />
                  </div>

                  {/* Card 5: Vertex Density / LOD & Direct Export */}
                  <div className="bg-[#132229] border border-emerald-500/40 rounded-lg p-3 space-y-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      Densidad de Vértices / LOD &amp; Exportación
                    </div>

                    <SliderControl
                      label="Densidad de Vértices (Low Polígonos ↔ Máx)"
                      value={quality.meshDensity}
                      min={0.2}
                      max={2.0}
                      step={0.05}
                      unit="×"
                      onChange={(v) => updateQuality('meshDensity', v)}
                    />

                    <div className="grid grid-cols-4 gap-1">
                      {(['low', 'medium', 'high', 'ultra'] as PolygonLOD[]).map((lod) => (
                        <button
                          key={lod}
                          type="button"
                          onClick={() => updateQuality('polygonLod', lod)}
                          className={`py-1 rounded border text-[11px] font-mono uppercase cursor-pointer ${
                            quality.polygonLod === lod
                              ? 'bg-emerald-500 text-slate-950 font-bold border-emerald-400'
                              : 'bg-[#0e151f] text-slate-300 border-slate-700'
                          }`}
                        >
                          {lod}
                        </button>
                      ))}
                    </div>

                    <SliderControl
                      label="Segmentos Radiales Tronco / Tallo"
                      value={params.radialSegments}
                      min={4}
                      max={20}
                      step={1}
                      onChange={(v) => updateParam('radialSegments', v)}
                    />

                    <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-0.5">
                      <span>Normales Suavizadas Orgánicas (Smooth Shading)</span>
                      <input
                        type="checkbox"
                        checked={params.smoothShading}
                        onChange={(e) => updateParam('smoothShading', e.target.checked)}
                        className="accent-emerald-500 w-4 h-4"
                      />
                    </label>

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => viewportRef.current?.exportGLB()}
                        className="py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] cursor-pointer"
                      >
                        .GLB
                      </button>
                      <button
                        type="button"
                        onClick={() => viewportRef.current?.exportOBJ()}
                        className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-[11px] cursor-pointer"
                      >
                        .OBJ
                      </button>
                      <button
                        type="button"
                        onClick={() => viewportRef.current?.captureSnapshot()}
                        className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3 h-3 text-emerald-400" /> PNG
                      </button>
                    </div>
                  </div>
                </div>
              )}
    </>
  );
}
