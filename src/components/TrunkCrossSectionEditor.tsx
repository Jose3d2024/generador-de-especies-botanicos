import React, { useMemo, useRef, useState } from 'react';
import { sampleCustomCrossSectionRadius } from '../engine/composed/shared';

export interface TrunkCrossSectionEditorProps {
  points: Array<{ x: number; y: number }>;
  onChange: (nextPoints: Array<{ x: number; y: number }>) => void;
}

function buildRegularCirclePoints(count = 8): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    pts.push({
      x: Number(Math.cos(a).toFixed(3)),
      y: Number(Math.sin(a).toFixed(3)),
    });
  }
  return pts;
}

function buildRadiiPoints(radii: number[]): Array<{ x: number; y: number }> {
  return radii.map((r, i) => {
    const a = (i / radii.length) * Math.PI * 2;
    return {
      x: Number((Math.cos(a) * r).toFixed(3)),
      y: Number((Math.sin(a) * r).toFixed(3)),
    };
  });
}

const SECTION_PRESETS: Array<{ label: string; pts: Array<{ x: number; y: number }> }> = [
  { label: 'Circular', pts: buildRegularCirclePoints(8) },
  {
    label: 'Ã“valo / FasciaciÃ³n',
    pts: Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return {
        x: Number((Math.cos(a) * 1.35).toFixed(3)),
        y: Number((Math.sin(a) * 0.52).toFixed(3)),
      };
    }),
  },
  {
    label: 'Ficus Hendido',
    pts: buildRadiiPoints([1.22, 0.42, 1.08, 1.28, 0.36, 1.15, 0.52, 1.32, 0.38, 1.12, 1.24, 0.46]),
  },
  {
    label: 'Estrella Asim.',
    pts: buildRadiiPoints([1.36, 0.58, 1.18, 0.52, 1.42, 0.62, 1.12, 0.48, 1.28, 0.56]),
  },
  {
    label: 'Ceiba 5 Aletas',
    pts: buildRadiiPoints([1.42, 0.54, 1.4, 0.54, 1.42, 0.54, 1.38, 0.54, 1.42, 0.54]),
  },
];

export const TrunkCrossSectionEditor: React.FC<TrunkCrossSectionEditorProps> = ({
  points,
  onChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const safePoints = useMemo(() => {
    if (Array.isArray(points) && points.length >= 5) return points;
    return buildRegularCirclePoints(8);
  }, [points]);

  const count = safePoints.length;

  const smoothPathD = useMemo(() => {
    const steps = 64;
    const cmds: string[] = [];
    for (let s = 0; s < steps; s++) {
      const theta = (s / steps) * Math.PI * 2;
      const r = sampleCustomCrossSectionRadius(safePoints, theta);
      const px = Math.cos(theta) * r;
      const py = Math.sin(theta) * r;
      cmds.push(`${s === 0 ? 'M' : 'L'} ${px.toFixed(3)} ${py.toFixed(3)}`);
    }
    cmds.push('Z');
    return cmds.join(' ');
  }, [safePoints]);

  const clientToWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const p = pt.matrixTransform(ctm.inverse());
      return { x: p.x, y: p.y };
    }
    // Fallback (matches viewBox -1.8 -1.8 3.6 3.6)
    const rect = svg.getBoundingClientRect();
    const size = Math.max(1, Math.min(rect.width, rect.height));
    const ox = rect.left + (rect.width - size) / 2;
    const oy = rect.top + (rect.height - size) / 2;
    const nx = ((clientX - ox) / size) * 3.5 - 1.75;
    const ny = ((clientY - oy) / size) * 3.5 - 1.75;
    return { x: nx, y: ny };
  };

  const clampPointToSector = (idx: number, rawX: number, rawY: number) => {
    const baseAngle = (idx / count) * Math.PI * 2;
    const maxOffset = (Math.PI / count) * 0.75;
    let delta = Math.atan2(rawY, rawX) - baseAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const clampedAngle = baseAngle + Math.max(-maxOffset, Math.min(maxOffset, delta));
    const r = Math.max(0.22, Math.min(1.45, Math.hypot(rawX, rawY)));
    return {
      x: Number((Math.cos(clampedAngle) * r).toFixed(3)),
      y: Number((Math.sin(clampedAngle) * r).toFixed(3)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture error
    }
    const pt = clientToWorld(e.clientX, e.clientY);
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < count; i++) {
      const d = Math.hypot(pt.x - safePoints[i].x, pt.y - safePoints[i].y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    setActiveIdx(bestIdx);
    const next = [...safePoints];
    next[bestIdx] = clampPointToSector(bestIdx, pt.x, pt.y);
    onChange(next);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activeIdx === null) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    const next = [...safePoints];
    next[activeIdx] = clampPointToSector(activeIdx, pt.x, pt.y);
    onChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setActiveIdx(null);
  };

  const resampleCount = (nextCount: number) => {
    const clampedCount = Math.max(5, Math.min(16, nextCount));
    const nextPts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < clampedCount; i++) {
      const theta = (i / clampedCount) * Math.PI * 2;
      const r = sampleCustomCrossSectionRadius(safePoints, theta);
      nextPts.push({
        x: Number((Math.cos(theta) * r).toFixed(3)),
        y: Number((Math.sin(theta) * r).toFixed(3)),
      });
    }
    onChange(nextPts);
  };

  return (
    <div className="space-y-2 rounded-lg border border-emerald-500/35 bg-[#0b1119] p-2">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-semibold text-emerald-300">
          SecciÃ³n 2D por Puntos ({count})
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={count <= 5}
            onClick={() => resampleCount(count - 1)}
            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-200 hover:border-emerald-400 disabled:opacity-40 cursor-pointer"
            title="Reducir puntos de control"
          >
            - Punto
          </button>
          <button
            type="button"
            disabled={count >= 16}
            onClick={() => resampleCount(count + 1)}
            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-200 hover:border-emerald-400 disabled:opacity-40 cursor-pointer"
            title="AÃ±adir punto de control"
          >
            + Punto
          </button>
        </div>
      </div>

      <div className="w-full max-w-[260px] mx-auto">
        <svg
          ref={svgRef}
          viewBox="-1.8 -1.8 3.6 3.6"
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full aspect-square touch-none select-none rounded-lg border border-slate-700/80 bg-[#080e17] cursor-crosshair"
        >
          <circle cx={0} cy={0} r={0.5} fill="none" stroke="#1e293b" strokeWidth={0.018} strokeDasharray="0.06 0.06" />
          <circle cx={0} cy={0} r={1.0} fill="none" stroke="#334155" strokeWidth={0.022} strokeDasharray="0.08 0.06" />
          <circle cx={0} cy={0} r={1.45} fill="none" stroke="#243247" strokeWidth={0.016} strokeDasharray="0.05 0.05" />
          <line x1={-1.7} y1={0} x2={1.7} y2={0} stroke="#1e293b" strokeWidth={0.018} />
          <line x1={0} y1={-1.7} x2={0} y2={1.7} stroke="#1e293b" strokeWidth={0.018} />
          <path d={smoothPathD} fill="rgba(16, 185, 129, 0.22)" stroke="#34d399" strokeWidth={0.04} />
          {safePoints.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={activeIdx === idx ? 0.09 : 0.072}
              fill={activeIdx === idx ? '#fde047' : '#34d399'}
              stroke="#080e17"
              strokeWidth={0.022}
            />
          ))}
        </svg>
      </div>

      <div className="flex flex-wrap gap-1">
        {SECTION_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onChange(preset.pts)}
            className="rounded border border-slate-700 bg-[#111a27] px-1.5 py-0.5 text-[9px] text-slate-300 hover:border-emerald-400 hover:text-emerald-200 cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
};
