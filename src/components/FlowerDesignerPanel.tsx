import { useMemo, useState } from 'react';
import { DEFAULT_CUSTOM_FLOWER_DESIGN, FLOWER_PRESETS, clampFlowerDesign, randomizeFlowerDesign } from '../data/flowerLibrary';
import type { CustomFlowerDesign, FlowerContourPoint, FlowerInflorescenceType, FlowerPatternType, FlowerSymmetryType } from '../types/botany';

interface Props {
  value: CustomFlowerDesign;
  onChange: (next: CustomFlowerDesign) => void;
  onApplyToTree: (next: CustomFlowerDesign) => void;
  onSaveToLibrary?: (next: CustomFlowerDesign) => void;
}

const SYMMETRY_OPTIONS: Array<{ value: FlowerSymmetryType; label: string }> = [
  { value: 'actinomorphic', label: 'Actinomorfa (Radial)' },
  { value: 'zygomorphic', label: 'Zigomorfa (Bilateral / Orquídea)' },
  { value: 'tubular_trumpet', label: 'Tubular / Trompeta' },
  { value: 'campanulate', label: 'Campanulada' },
  { value: 'papilionaceous', label: 'Papilionácea (Guisante)' },
  { value: 'capitulum_composite', label: 'Capítulo / Compuesta (Margarita / Girasol)' },
  { value: 'alien_jar', label: 'Alienígena / Jarro' },
];

const INFLO_OPTIONS: Array<{ value: FlowerInflorescenceType; label: string }> = [
  { value: 'solitary', label: 'Solitaria' },
  { value: 'raceme_spike', label: 'Racimo / Espiga' },
  { value: 'umbel', label: 'Umbela (Paraguas)' },
  { value: 'corymb', label: 'Corimbo' },
  { value: 'dense_capitulum', label: 'Capítulo Denso' },
];

const PATTERN_OPTIONS: Array<{ value: FlowerPatternType; label: string }> = [
  { value: 'solid', label: 'Sólido' },
  { value: 'base_tip_gradient', label: 'Gradiente Base-Punta' },
  { value: 'contrasting_veins', label: 'Nervaduras Contrastadas' },
  { value: 'mottled_orchid', label: 'Moteado / Atigrado Orquídea' },
  { value: 'central_eye_throat', label: 'Ojo Central / Garganta' },
  { value: 'bioluminescent', label: 'Bioluminiscente' },
];

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-0.5 text-[10px] text-slate-300">
      <div className="flex items-center justify-between gap-2"><span>{label}</span><span className="text-slate-400 tabular-nums">{value.toFixed(step < 1 ? 2 : 0)}</span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-pink-400" />
    </label>
  );
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
      <span>{label}</span>
      <span className="flex items-center gap-1">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-6 w-8 cursor-pointer rounded border border-slate-700 bg-transparent p-0" />
        <span className="text-[9px] text-slate-500">{value}</span>
      </span>
    </label>
  );
}

function ContourEditor({ points, onChange }: { points: FlowerContourPoint[]; onChange: (pts: FlowerContourPoint[]) => void }) {
  const W = 260;
  const H = 220;
  // Extra padding so end labels (punta/base/borde) and handles never clip.
  const padX = 28;
  const padY = 22;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const toSvg = (p: FlowerContourPoint) => ({ x: padX + p.x * innerW, y: padY + (1 - p.y) * innerH });
  const fromSvg = (x: number, y: number): FlowerContourPoint => ({
    x: Math.max(0, Math.min(1, (x - padX) / innerW)),
    y: Math.max(0, Math.min(1, 1 - (y - padY) / innerH)),
  });

  const svgPts = points.map(toSvg);
  const pathD = svgPts.length ? `M ${toSvg({x:0,y:0}).x} ${toSvg({x:0,y:0}).y} L ${svgPts.map(p=>`${p.x} ${p.y}`).join(' L ')} L ${toSvg({x:0,y:1}).x} ${toSvg({x:0,y:1}).y}` : '';
  const mirrorD = svgPts.length ? `M ${toSvg({x:0,y:0}).x} ${toSvg({x:0,y:0}).y} L ${svgPts.map(p=>`${padX + (padX - (p.x - padX))} ${p.y}`).join(' L ')} L ${toSvg({x:0,y:1}).x} ${toSvg({x:0,y:1}).y}` : '';

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const p = fromSvg(e.clientX - rect.left, e.clientY - rect.top);
    const next = points.map((pt, i) => (i === dragIdx ? p : pt));
    // keep base anchored
    next[0] = { ...next[0], y: 0 };
    next[next.length - 1] = { ...next[next.length - 1], x: Math.min(next[next.length - 1].x, 0.35) };
    onChange(next);
  };

  return (
    <div className="rounded border border-slate-700 bg-[#0b1119] p-2">
      <div className="mb-1 flex items-center justify-between text-[10px] text-slate-300">
        <span className="font-semibold text-pink-200">Editor de contorno del pétalo (mitad)</span>
        <div className="flex gap-1">
          <button type="button" className="rounded border border-slate-700 px-1.5 py-0.5 text-[9px] hover:bg-slate-800" onClick={() => {
            if (points.length >= 16) return;
            const mid = points[Math.floor(points.length/2)];
            const next = [...points];
            next.splice(Math.floor(points.length/2), 0, { x: Math.min(1, mid.x + 0.05), y: Math.min(1, mid.y + 0.06) });
            onChange(next);
          }}>+ punto</button>
          <button type="button" className="rounded border border-slate-700 px-1.5 py-0.5 text-[9px] hover:bg-slate-800" onClick={() => { if (points.length > 4) onChange(points.slice(0,-1)); }}>- punto</button>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="block h-auto w-full rounded bg-[#0f1724] touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDragIdx(null)}
        onPointerLeave={() => setDragIdx(null)}
      >
        {/* axis */}
        <line x1={padX} y1={padY} x2={padX} y2={H-padY} stroke="#334155" strokeDasharray="3 3" />
        <line x1={padX} y1={H-padY} x2={W-padX} y2={H-padY} stroke="#334155" strokeDasharray="3 3" />
        <text x={padX+4} y={padY-6} fontSize="9" fill="#64748b">punta</text>
        <text x={padX+4} y={H-padY+14} fontSize="9" fill="#64748b">base</text>
        <text x={W-padX-30} y={H-padY+14} fontSize="9" fill="#64748b">borde</text>
        {/* mirrored ghost */}
        <path d={mirrorD} fill="rgba(244,114,182,0.08)" stroke="#7e2a53" strokeWidth="1" />
        {/* main */}
        <path d={pathD} fill="rgba(244,114,182,0.18)" stroke="#f472b6" strokeWidth="1.5" />
        {svgPts.map((p, i) => (
          <g key={i}>
            <line x1={padX} y1={p.y} x2={p.x} y2={p.y} stroke="#334155" strokeWidth="0.5" />
            <circle
              cx={p.x} cy={p.y} r={dragIdx === i ? 6 : 4}
              fill={dragIdx === i ? '#fb7185' : '#f9a8d4'}
              stroke="#fff" strokeWidth="0.8"
              onPointerDown={(ev) => { ev.preventDefault(); (ev.target as any).setPointerCapture?.(ev.pointerId); setDragIdx(i); }}
              style={{ cursor: 'grab' }}
            />
          </g>
        ))}
      </svg>
      <p className="mt-1 text-[9px] text-slate-500">Arrastra los puntos para definir la silueta (mitad derecha). Se espeja automáticamente.</p>
    </div>
  );
}

export function FlowerDesignerPanel({ value, onChange, onApplyToTree, onSaveToLibrary }: Props) {
  const [randomIntensity, setRandomIntensity] = useState<'subtle' | 'natural' | 'extreme'>('natural');
  const d = useMemo(() => clampFlowerDesign(value || DEFAULT_CUSTOM_FLOWER_DESIGN), [value]);

  const patch = (p: Partial<CustomFlowerDesign>) => {
    const next = clampFlowerDesign({ ...d, ...p });
    onChange(next);
  };

  const applyPreset = (preset: CustomFlowerDesign) => {
    const next = clampFlowerDesign({ ...preset, id: d.id, name: preset.name, isBuiltin: false });
    onChange(next);
    onApplyToTree(next);
  };

  const doRandom = () => {
    const next = randomizeFlowerDesign(d, randomIntensity, Math.random);
    next.name = d.name;
    onChange(next);
    onApplyToTree(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-md border border-pink-500/35 bg-pink-950/20 px-2 py-1.5">
        <div className="text-[10px] text-pink-200"><span className="font-semibold">🎲 Aleatorizar Flor</span></div>
        <div className="flex items-center gap-1.5">
          <div className="flex rounded border border-slate-700 bg-[#0b1119] p-0.5 text-[9px]">
            {(['subtle','natural','extreme'] as const).map((lvl) => (
              <button key={lvl} type="button" onClick={() => setRandomIntensity(lvl)}
                className={`rounded px-1.5 py-0.5 ${randomIntensity===lvl ? 'bg-pink-500/30 text-pink-200 font-bold' : 'text-slate-400 hover:text-slate-200'}`}>
                {lvl==='subtle'?'Sutil':lvl==='natural'?'Natural':'Extremo'}
              </button>
            ))}
          </div>
          <button type="button" onClick={doRandom} className="rounded border border-pink-400/60 bg-pink-500/20 px-2 py-1 text-[10px] font-bold text-pink-100 hover:bg-pink-500/35">🎲</button>
        </div>
      </div>

      <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#0b1119] p-2">
        <div className="text-[10px] font-semibold text-slate-200">Presets florales</div>
        <div className="grid grid-cols-2 gap-1.5">
          {FLOWER_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => applyPreset(p)}
              className="rounded border border-slate-700 bg-[#111a27] px-2 py-1.5 text-left text-[10px] text-slate-200 hover:border-pink-400/60 hover:text-pink-200">
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Bloque 1 */}
      <details open className="rounded-lg border border-slate-800 bg-[#111a27] p-2">
        <summary className="cursor-pointer select-none text-[11px] font-semibold text-pink-200">1. Arquitectura de la Corola y Simetría</summary>
        <div className="mt-2 space-y-2">
          <label className="flex flex-col gap-1 text-[10px] text-slate-300">
            <span>Tipo de Simetría / Arquetipo</span>
            <select value={d.symmetry} onChange={(e) => patch({ symmetry: e.target.value as FlowerSymmetryType })} className="rounded border border-slate-700 bg-[#0b1119] px-2 py-1.5 text-[11px] text-slate-100">
              {SYMMETRY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Slider label="Pétalos por verticilo" value={d.petalCount} min={3} max={32} step={1} onChange={(v)=>patch({petalCount:v})} />
            <Slider label="Capas / verticilos" value={d.whorlLayers} min={1} max={8} step={1} onChange={(v)=>patch({whorlLayers:v})} />
            <Slider label="Decaimiento tamaño capas" value={d.layerScaleDecay} min={0.3} max={1} step={0.01} onChange={(v)=>patch({layerScaleDecay:v})} />
            <Slider label="Desfase angular capas (°)" value={d.layerAngleOffset} min={0} max={90} step={1} onChange={(v)=>patch({layerAngleOffset:v})} />
            <Slider label="Apertura (capullo→abierta)" value={d.petalOpenness} min={-0.3} max={1.4} step={0.01} onChange={(v)=>patch({petalOpenness:v})} />
            <Slider label="Fusión base (tubo/campana)" value={d.fusionRatio} min={0} max={1} step={0.01} onChange={(v)=>patch({fusionRatio:v})} />
          </div>
        </div>
      </details>

      {/* Bloque 2 */}
      <details open className="rounded-lg border border-slate-800 bg-[#111a27] p-2">
        <summary className="cursor-pointer select-none text-[11px] font-semibold text-pink-200">2. Esculpido Individual del Pétalo</summary>
        <div className="mt-2 space-y-2">
          <ContourEditor points={d.petalContourPoints} onChange={(pts) => patch({ petalContourPoints: pts })} />
          <div className="grid grid-cols-2 gap-2">
            <Slider label="Largo pétalo" value={d.petalLength} min={0.15} max={2.2} step={0.01} onChange={(v)=>patch({petalLength:v})} />
            <Slider label="Ancho pétalo" value={d.petalWidth} min={0.08} max={1.6} step={0.01} onChange={(v)=>patch({petalWidth:v})} />
            <Slider label="Grosor / carnosidad" value={d.petalThickness} min={0.005} max={0.25} step={0.005} onChange={(v)=>patch({petalThickness:v})} />
            <Slider label="Rizado de borde" value={d.marginRuffle} min={0} max={1} step={0.01} onChange={(v)=>patch({marginRuffle:v})} />
            <Slider label="Arco longitudinal" value={d.petalArch} min={-1} max={1} step={0.01} onChange={(v)=>patch({petalArch:v})} />
            <Slider label="Cupping (cuchara)" value={d.petalCupping} min={-1} max={1} step={0.01} onChange={(v)=>patch({petalCupping:v})} />
            <Slider label="Torsión helicoidal (°)" value={d.petalTwist} min={-90} max={90} step={1} onChange={(v)=>patch({petalTwist:v})} />
            <Slider label="Escala labelo (bilateral)" value={d.lipPetalScale} min={0.5} max={3} step={0.01} onChange={(v)=>patch({lipPetalScale:v})} />
            <Slider label="Caída labelo" value={d.lipPetalDroop} min={-0.5} max={2} step={0.01} onChange={(v)=>patch({lipPetalDroop:v})} />
          </div>
        </div>
      </details>

      {/* Bloque 3 */}
      <details className="rounded-lg border border-slate-800 bg-[#111a27] p-2">
        <summary className="cursor-pointer select-none text-[11px] font-semibold text-pink-200">3. Órganos Reproductores (Estambres, Pistilo, Receptáculo)</summary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Slider label="Radio receptáculo" value={d.receptacleRadius} min={0.02} max={0.8} step={0.01} onChange={(v)=>patch({receptacleRadius:v})} />
          <Slider label="Altura receptáculo" value={d.receptacleHeight} min={0.01} max={0.8} step={0.01} onChange={(v)=>patch({receptacleHeight:v})} />
          <Slider label="Textura granulada receptáculo" value={d.receptacleTexture} min={0} max={1} step={0.01} onChange={(v)=>patch({receptacleTexture:v})} />
          <Slider label="Cantidad estambres" value={d.stamenCount} min={0} max={60} step={1} onChange={(v)=>patch({stamenCount:v})} />
          <Slider label="Largo estambres" value={d.stamenLength} min={0.02} max={1.5} step={0.01} onChange={(v)=>patch({stamenLength:v})} />
          <Slider label="Apertura estambres" value={d.stamenSpread} min={0} max={1.5} step={0.01} onChange={(v)=>patch({stamenSpread:v})} />
          <Slider label="Tamaño anteras" value={d.antherSize} min={0.005} max={0.2} step={0.005} onChange={(v)=>patch({antherSize:v})} />
          <Slider label="Largo pistilo" value={d.pistilLength} min={0.02} max={1.8} step={0.01} onChange={(v)=>patch({pistilLength:v})} />
          <Slider label="Grosor pistilo" value={d.pistilThickness} min={0.005} max={0.2} step={0.005} onChange={(v)=>patch({pistilThickness:v})} />
          <Slider label="Lóbulos estigma" value={d.stigmaLobes} min={1} max={5} step={1} onChange={(v)=>patch({stigmaLobes:v})} />
          <div className="col-span-2"><ColorRow label="Color anteras" value={d.antherColor} onChange={(v)=>patch({antherColor:v})} /></div>
        </div>
      </details>

      {/* Bloque 4 */}
      <details className="rounded-lg border border-slate-800 bg-[#111a27] p-2">
        <summary className="cursor-pointer select-none text-[11px] font-semibold text-pink-200">4. Cáliz, Brácteas e Inflorescencia</summary>
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Slider label="Cantidad sépalos" value={d.sepalCount} min={0} max={12} step={1} onChange={(v)=>patch({sepalCount:v})} />
            <Slider label="Largo sépalos" value={d.sepalLength} min={0.02} max={1.5} step={0.01} onChange={(v)=>patch({sepalLength:v})} />
            <Slider label="Reflejo sépalos" value={d.sepalReflex} min={-0.5} max={1.5} step={0.01} onChange={(v)=>patch({sepalReflex:v})} />
            <div className="flex items-end"><ColorRow label="Color sépalo" value={d.sepalColor} onChange={(v)=>patch({sepalColor:v})} /></div>
          </div>
          <label className="flex flex-col gap-1 text-[10px] text-slate-300">
            <span>Modo Inflorescencia</span>
            <select value={d.inflorescence} onChange={(e)=>patch({inflorescence: e.target.value as FlowerInflorescenceType})} className="rounded border border-slate-700 bg-[#0b1119] px-2 py-1.5 text-[11px] text-slate-100">
              {INFLO_OPTIONS.map((o)=><option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Slider label="Cantidad flores (ramillete)" value={d.floretCount} min={1} max={25} step={1} onChange={(v)=>patch({floretCount:v})} />
            <Slider label="Largo pedicelo" value={d.pedicelLength} min={0.05} max={2.5} step={0.01} onChange={(v)=>patch({pedicelLength:v})} />
          </div>
        </div>
      </details>

      {/* Bloque 5 */}
      <details className="rounded-lg border border-slate-800 bg-[#111a27] p-2">
        <summary className="cursor-pointer select-none text-[11px] font-semibold text-pink-200">5. Coloración Floral, Patrones y Shaders</summary>
        <div className="mt-2 space-y-2">
          <label className="flex flex-col gap-1 text-[10px] text-slate-300">
            <span>Patrón</span>
            <select value={d.pattern} onChange={(e)=>patch({pattern: e.target.value as FlowerPatternType})} className="rounded border border-slate-700 bg-[#0b1119] px-2 py-1.5 text-[11px] text-slate-100">
              {PATTERN_OPTIONS.map((o)=><option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <div className="space-y-1.5">
            <ColorRow label="Color base pétalo" value={d.colorPetalBase} onChange={(v)=>patch({colorPetalBase:v})} />
            <ColorRow label="Color punta pétalo" value={d.colorPetalTip} onChange={(v)=>patch({colorPetalTip:v})} />
            <ColorRow label="Color garganta / venas" value={d.colorThroat} onChange={(v)=>patch({colorThroat:v})} />
            <ColorRow label="Color estambres" value={d.colorStamen} onChange={(v)=>patch({colorStamen:v})} />
            <ColorRow label="Color pistilo" value={d.colorPistil} onChange={(v)=>patch({colorPistil:v})} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Slider label="Translucidez (SSS pétalo)" value={d.translucency} min={0} max={1} step={0.01} onChange={(v)=>patch({translucency:v})} />
            <Slider label="Rugosidad aterciopelada" value={d.velvetRoughness} min={0} max={1} step={0.01} onChange={(v)=>patch({velvetRoughness:v})} />
          </div>
        </div>
      </details>

      <div className="flex gap-2">
        <button type="button" onClick={() => onApplyToTree(d)} className="flex-1 rounded-md border border-emerald-400/50 bg-emerald-500/15 px-2 py-2 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25">
          Aplicar al árbol
        </button>
        {onSaveToLibrary && (
          <button type="button" onClick={() => onSaveToLibrary(d)} className="rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-2 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25">
            Guardar
          </button>
        )}
      </div>
    </div>
  );
}

export default FlowerDesignerPanel;
