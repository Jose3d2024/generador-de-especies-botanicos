import {
  Palette,
} from 'lucide-react';
import {
  TonalShaderMode,
} from '../../types/botany';
import {
  TONAL_SHADER_META,
  TONAL_PALETTE_PRESETS,
} from '../../data/speciesCatalog';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function ShadersPhase({ studio }: { studio: StudioState }) {
  const {
    params,
    setParams,
    setIsCanvasBlank,
    activePhase,
    showTempNotice,
    updateParam,
    applyTonalPalette,
    randomizePolychromeMottledStyle,
    tonalModeNow,
  } = studio;
  return (
    <>
{activePhase === 'shaders' && (
                <div className="flex flex-col gap-3">
                  {/* Card 1: GLSL Shaders + 5 Pigments + Surface Parameters */}
                  <div className="bg-[#151e2c] border border-fuchsia-500/35 rounded-lg p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-fuchsia-400" />
                        Shaders Orgánicos ({Object.keys(TONAL_SHADER_META).length} Modos GLSL)
                      </span>
                      <button
                        type="button"
                        onClick={randomizePolychromeMottledStyle}
                        title="Combinar aleatoriamente 5 colores vivos + shader moteado/vetado"
                        className="px-2 py-1 rounded bg-gradient-to-r from-fuchsia-600 to-emerald-600 hover:from-fuchsia-500 hover:to-emerald-500 text-[10px] font-bold text-white shrink-0 cursor-pointer shadow"
                      >
                        🎲 Mezclar
                      </button>
                    </div>

                    <select
                      value={tonalModeNow}
                      onChange={(e) =>
                        updateParam('tonalMode', e.target.value as TonalShaderMode)
                      }
                      className="w-full bg-[#0e151f] border border-fuchsia-500/45 rounded px-2 py-1.5 text-xs text-fuchsia-200 font-medium cursor-pointer"
                    >
                      {(Object.keys(TONAL_SHADER_META) as TonalShaderMode[]).map((tm) => (
                        <option key={tm} value={tm}>
                          {TONAL_SHADER_META[tm].short} — {TONAL_SHADER_META[tm].label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      {TONAL_SHADER_META[tonalModeNow].description}
                    </p>

                    <div className="grid grid-cols-5 gap-1.5 pt-0.5">
                      {[
                        { label: 'Tronco', key: 'colorTrunk' as const, val: params.colorTrunk },
                        { label: 'Cuerpo', key: 'colorLeafMain' as const, val: params.colorLeafMain },
                        { label: 'Punta', key: 'colorLeafTip' as const, val: params.colorLeafTip },
                        { label: 'Centro', key: 'colorFlower' as const, val: params.colorFlower },
                        {
                          label: 'Motas',
                          key: 'colorAccent' as const,
                          val: params.colorAccent || params.colorFlower,
                        },
                      ].map((cp) => (
                        <label
                          key={cp.key}
                          className="flex flex-col items-center gap-1 text-[9.5px] text-slate-300 cursor-pointer"
                        >
                          <span className="truncate">{cp.label}</span>
                          <input
                            type="color"
                            value={cp.val}
                            onChange={(e) => updateParam(cp.key, e.target.value)}
                            className="w-full h-6 rounded cursor-pointer bg-transparent border border-slate-700"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <SliderControl
                        label="Escala Motas / Venas"
                        value={params.patternScale ?? 1.0}
                        min={0.25}
                        max={3.0}
                        step={0.05}
                        unit="×"
                        onChange={(v) => updateParam('patternScale', v)}
                      />
                      <SliderControl
                        label="Contraste Patrón"
                        value={params.patternContrast ?? 0.55}
                        min={0}
                        max={1.0}
                        step={0.05}
                        onChange={(v) => updateParam('patternContrast', v)}
                      />
                    </div>

                    <SliderControl
                      label="Rotación de Matiz / Tonalidad Global (Hue)"
                      value={params.hueShift ?? 0}
                      min={-180}
                      max={180}
                      step={5}
                      unit="°"
                      onChange={(v) => updateParam('hueShift', v)}
                    />
                    <SliderControl
                      label="Intensidad Bioluminiscente / Emisiva"
                      value={params.emissiveIntensity ?? 0.25}
                      min={0}
                      max={2.5}
                      step={0.05}
                      onChange={(v) => updateParam('emissiveIntensity', v)}
                    />
                    <SliderControl
                      label="Iridiscencia / Cambio Angular"
                      value={params.iridescenceAmount ?? 0.2}
                      min={0}
                      max={1.0}
                      step={0.05}
                      onChange={(v) => updateParam('iridescenceAmount', v)}
                    />
                    <SliderControl
                      label="Humedad / Brillo Mucílago (Clearcoat)"
                      value={params.wetnessGloss ?? 0.2}
                      min={0}
                      max={1.0}
                      step={0.05}
                      onChange={(v) => updateParam('wetnessGloss', v)}
                    />
                  </div>

                  {/* Card 2: Multi-Color Per Instance (Mushrooms, Flowers, Canopy) */}
                  <div className="bg-[#101927] border border-cyan-500/35 rounded-lg p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(params.multiColorEnabled)}
                          onChange={(e) => updateParam('multiColorEnabled', e.target.checked)}
                          className="rounded border-slate-600 accent-cyan-400 w-3.5 h-3.5"
                        />
                        <span>🌈 Color Distinto por Seta / Flor / Copa</span>
                      </label>
                      <div className="flex items-center gap-1 shrink-0">
                        {[
                          {
                            label: 'Biol.',
                            cols: ['#22d3ee', '#f59e0b', '#ec4899', '#a855f7', '#34d399', '#fb7185'],
                          },
                          {
                            label: 'Bosque',
                            cols: ['#10b981', '#84cc16', '#facc15', '#f97316', '#06b6d4', '#a78bfa'],
                          },
                          {
                            label: 'Coral',
                            cols: ['#f43f5e', '#fb923c', '#fde047', '#ec4899', '#38bdf8', '#c084fc'],
                          },
                          {
                            label: 'Otoño',
                            cols: ['#dc2626', '#ea580c', '#d97706', '#eab308', '#991b1b', '#fb7185'],
                          },
                        ].map((arm) => (
                          <button
                            key={arm.label}
                            type="button"
                            onClick={() => {
                              setIsCanvasBlank(false);
                              setParams((prev) => ({
                                ...prev,
                                multiColorEnabled: true,
                                multiColorPalette: arm.cols,
                              }));
                              showTempNotice(`Armonía multicolor "${arm.label}" aplicada`);
                            }}
                            className="px-1.5 py-0.5 rounded bg-slate-800/90 hover:bg-cyan-500/25 border border-slate-700 text-[9px] text-slate-200 cursor-pointer"
                          >
                            {arm.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-6 gap-1.5">
                      {(
                        params.multiColorPalette && params.multiColorPalette.length >= 2
                          ? params.multiColorPalette
                          : ['#22d3ee', '#f59e0b', '#ec4899', '#a855f7', '#34d399', '#fb7185']
                      )
                        .slice(0, 6)
                        .map((hexCol, cIdx, arr) => (
                          <input
                            key={cIdx}
                            type="color"
                            value={hexCol}
                            title={`Tono instancia #${cIdx + 1}`}
                            onChange={(e) => {
                              const nextPal = [...arr];
                              nextPal[cIdx] = e.target.value;
                              setIsCanvasBlank(false);
                              setParams((prev) => ({
                                ...prev,
                                multiColorEnabled: true,
                                multiColorPalette: nextPal,
                              }));
                            }}
                            className="w-full h-6 rounded cursor-pointer bg-transparent border border-slate-700"
                          />
                        ))}
                    </div>

                    <SliderControl
                      label="Variación Tonal entre Piezas"
                      value={params.multiColorVariation ?? 0.35}
                      min={0}
                      max={1.0}
                      step={0.05}
                      onChange={(v) => updateParam('multiColorVariation', v)}
                    />
                  </div>

                  {/* Card 3: Physical PBR Translucency & Refraction */}
                  <div className="bg-[#101927] border border-sky-500/35 rounded-lg p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      <span className="text-[11px] font-semibold text-sky-200">
                        💎 Material Translúcido &amp; Refracción PBR
                      </span>
                      <div className="flex items-center gap-1">
                        {[
                          {
                            label: 'Opaco',
                            mode: 'natural_botanical' as TonalShaderMode,
                            tr: 0,
                            ior: 1.38,
                            wet: 0.2,
                          },
                          {
                            label: '🍄 Seta',
                            mode: 'biolum_translucent_fungi' as TonalShaderMode,
                            tr: 0.72,
                            ior: 1.36,
                            wet: 0.78,
                          },
                          {
                            label: '💎 Cristal',
                            mode: 'translucent_crystal_glass' as TonalShaderMode,
                            tr: 0.86,
                            ior: 1.52,
                            wet: 0.92,
                          },
                          {
                            label: '💧 Gel',
                            mode: 'translucent_jelly' as TonalShaderMode,
                            tr: 0.62,
                            ior: 1.4,
                            wet: 0.88,
                          },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setIsCanvasBlank(false);
                              setParams((prev) => ({
                                ...prev,
                                tonalMode: preset.mode,
                                translucency: preset.tr,
                                refractionIOR: preset.ior,
                                wetnessGloss: preset.wet,
                              }));
                            }}
                            className={`px-1.5 py-0.5 rounded border text-[9.5px] cursor-pointer ${
                              Math.abs((params.translucency ?? 0) - preset.tr) < 0.08 &&
                              params.tonalMode === preset.mode
                                ? 'bg-sky-500/30 border-sky-400 text-sky-100 font-semibold'
                                : 'bg-slate-800/90 border-slate-700 text-slate-300 hover:border-sky-400/60'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <SliderControl
                      label="Translucidez / Transmisión PBR"
                      value={params.translucency ?? 0}
                      min={0}
                      max={1.0}
                      step={0.05}
                      onChange={(v) => updateParam('translucency', v)}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <SliderControl
                        label="Refracción (IOR)"
                        value={params.refractionIOR ?? 1.38}
                        min={1.05}
                        max={2.0}
                        step={0.02}
                        onChange={(v) => updateParam('refractionIOR', v)}
                      />
                      <SliderControl
                        label="Grosor Subsup."
                        value={params.subsurfaceThickness ?? 0.95}
                        min={0.15}
                        max={2.5}
                        step={0.05}
                        onChange={(v) => updateParam('subsurfaceThickness', v)}
                      />
                    </div>
                  </div>

                  {/* Card 4: Curated One-Click Multi-Color & Mottled Tonal Palettes */}
                  <div className="bg-[#151e2c] border border-slate-800/80 rounded-lg p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                        {TONAL_PALETTE_PRESETS.length} Tonalidades y Moteados (1 Clic)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 max-h-80 overflow-y-auto studio-scroll pr-0.5">
                      {TONAL_PALETTE_PRESETS.map((pal) => (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() => applyTonalPalette(pal)}
                          className="p-2 rounded border border-slate-800 bg-[#0e151f] hover:border-emerald-500/60 text-left flex flex-col gap-1 cursor-pointer transition-all"
                        >
                          <div className="text-[11px] font-semibold text-slate-100 truncate">
                            {pal.name}
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] text-emerald-400 truncate">
                              {pal.badge}
                            </span>
                            <div className="flex items-center gap-0.5">
                              <span
                                className="w-2 h-2 rounded-xs"
                                style={{ backgroundColor: pal.colorTrunk }}
                              />
                              <span
                                className="w-2 h-2 rounded-xs"
                                style={{ backgroundColor: pal.colorLeafMain }}
                              />
                              <span
                                className="w-2 h-2 rounded-xs"
                                style={{ backgroundColor: pal.colorLeafTip }}
                              />
                              <span
                                className="w-2 h-2 rounded-xs"
                                style={{ backgroundColor: pal.colorFlower }}
                              />
                              <span
                                className="w-2 h-2 rounded-xs"
                                style={{ backgroundColor: pal.colorAccent }}
                              />
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
    </>
  );
}
