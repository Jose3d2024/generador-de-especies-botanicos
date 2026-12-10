import React, { useRef, useState } from 'react';
import { X, RotateCcw, Sparkles, Wind, Trees, Check } from 'lucide-react';
import { TreeParams } from '../types/botany';

export type BonsaiStyleId =
  | 'moyogi'
  | 'fukinagashi'
  | 'kengai'
  | 'shakan'
  | 'chokkan'
  | 'kabudachi';

interface BonsaiStylePreset {
  id: BonsaiStyleId;
  name: string;
  jp: string;
  desc: string;
  patch: (base: TreeParams) => Partial<TreeParams>;
}

const BONSAI_STYLES: BonsaiStylePreset[] = [
  {
    id: 'moyogi',
    name: 'Moyogi',
    jp: 'Vertical Informal (S)',
    desc: 'Tronco sinuoso en S, nebari ancho y nubes escalonadas.',
    patch: (base) => ({
      engine: 'sympodial',
      crownShape: 'umbrella',
      height: 1.15,
      radius: 0.19,
      taper: 0.48,
      flare: 0.65,
      trunkClearHeight: 0.24,
      trunkSplitHeight: 0.26,
      crownWidthRatio: 1.35,
      multiTrunkCount: 1,
      levels: 4,
      branchCount: 3,
      angle: 62,
      decay: 0.66,
      noise: 0.36,
      gravity: 0.22,
      apicalDominance: 0.28,
      gnarl: 0.68,
      branchChaos: 0.62,
      branchAsymmetry: 0.65,
      tertiaryTwigs: 0.65,
      trunkFlutingDepth: 0.45,
      showRoots: true,
      rootCount: 9,
      rootLength: 0.55,
      rootThickness: 0.95,
      rootArch: 0.14,
      leafScale: 0.48,
      leafDensity: 7,
      spatialForces: {
        ...(base.spatialForces || {
          enabled: false,
          directionalWindStrength: 0,
          directionalWindAzimuthDeg: 0,
          phototropism: 0.2,
          curlStrength: 0,
          twistStrength: 0,
          meshForceEnabled: false,
          meshForceShape: 'sphere',
          meshForceMode: 'repel',
          meshForceStrength: 0,
          meshForcePosX: 0,
          meshForcePosY: 2,
          meshForcePosZ: 0,
          meshForceRadius: 1.5,
          meshForceShowGizmo: false,
        }),
        enabled: false,
        directionalWindStrength: 0,
      },
      aging: {
        enabled: true,
        level: 0.48,
        brokenBranchesRatio: 0.04,
        knotsDensity: 0.65,
        deadwoodTips: 0.15,
        barkDeterioration: 0.55,
      },
    }),
  },
  {
    id: 'fukinagashi',
    name: 'Fukinagashi',
    jp: 'Azotado por el Viento',
    desc: 'Tronco y ramas barridos dramáticamente en una dirección.',
    patch: (base) => ({
      engine: 'sympodial',
      crownShape: 'hemispherical',
      height: 1.05,
      radius: 0.16,
      taper: 0.46,
      flare: 0.62,
      trunkClearHeight: 0.28,
      trunkSplitHeight: 0.28,
      crownWidthRatio: 1.48,
      multiTrunkCount: 1,
      levels: 4,
      branchCount: 3,
      angle: 56,
      decay: 0.68,
      noise: 0.42,
      gravity: 0.15,
      apicalDominance: 0.22,
      gnarl: 0.78,
      branchChaos: 0.75,
      branchAsymmetry: 0.85,
      tertiaryTwigs: 0.70,
      trunkFlutingDepth: 0.55,
      showRoots: true,
      rootCount: 8,
      rootLength: 0.62,
      rootThickness: 0.92,
      rootArch: 0.18,
      leafScale: 0.45,
      leafDensity: 6,
      spatialForces: {
        ...(base.spatialForces || {
          enabled: true,
          directionalWindStrength: 0.82,
          directionalWindAzimuthDeg: 35,
          phototropism: 0.15,
          curlStrength: 0.18,
          twistStrength: 0.22,
          meshForceEnabled: false,
          meshForceShape: 'sphere',
          meshForceMode: 'repel',
          meshForceStrength: 0,
          meshForcePosX: 0,
          meshForcePosY: 2,
          meshForcePosZ: 0,
          meshForceRadius: 1.5,
          meshForceShowGizmo: false,
        }),
        enabled: true,
        directionalWindStrength: 0.82,
        directionalWindAzimuthDeg: 35,
        curlStrength: 0.18,
      },
      aging: {
        enabled: true,
        level: 0.62,
        brokenBranchesRatio: 0.08,
        knotsDensity: 0.75,
        deadwoodTips: 0.35,
        barkDeterioration: 0.68,
      },
    }),
  },
  {
    id: 'kengai',
    name: 'Kengai',
    jp: 'Cascada Colgante',
    desc: 'Ramas y ápice arqueados cayendo con elegancia hacia abajo.',
    patch: () => ({
      engine: 'weeping',
      crownShape: 'hemispherical',
      height: 0.95,
      radius: 0.17,
      taper: 0.50,
      flare: 0.58,
      trunkClearHeight: 0.22,
      trunkSplitHeight: 0.24,
      crownWidthRatio: 1.45,
      multiTrunkCount: 1,
      levels: 4,
      branchCount: 3,
      angle: 72,
      decay: 0.70,
      noise: 0.38,
      gravity: 0.82,
      apicalDominance: 0.18,
      gnarl: 0.74,
      branchChaos: 0.68,
      branchAsymmetry: 0.75,
      tertiaryTwigs: 0.68,
      trunkFlutingDepth: 0.50,
      showRoots: true,
      rootCount: 10,
      rootLength: 0.58,
      rootThickness: 0.96,
      rootArch: 0.22,
      leafScale: 0.44,
      leafDensity: 7,
      aging: {
        enabled: true,
        level: 0.52,
        brokenBranchesRatio: 0.05,
        knotsDensity: 0.68,
        deadwoodTips: 0.22,
        barkDeterioration: 0.58,
      },
    }),
  },
  {
    id: 'shakan',
    name: 'Shakan',
    jp: 'Tronco Inclinado',
    desc: 'Inclinación pronunciada con raíces de contrapeso marcadas.',
    patch: (base) => ({
      engine: 'sympodial',
      crownShape: 'umbrella',
      height: 1.25,
      radius: 0.18,
      taper: 0.45,
      flare: 0.72,
      trunkClearHeight: 0.28,
      trunkSplitHeight: 0.30,
      crownWidthRatio: 1.32,
      multiTrunkCount: 1,
      levels: 4,
      branchCount: 3,
      angle: 60,
      decay: 0.65,
      noise: 0.30,
      gravity: 0.24,
      apicalDominance: 0.30,
      gnarl: 0.55,
      branchChaos: 0.52,
      branchAsymmetry: 0.72,
      tertiaryTwigs: 0.55,
      trunkFlutingDepth: 0.42,
      showRoots: true,
      rootCount: 10,
      rootLength: 0.65,
      rootThickness: 1.02,
      rootArch: 0.16,
      leafScale: 0.48,
      leafDensity: 7,
      spatialForces: {
        ...(base.spatialForces || {
          enabled: true,
          directionalWindStrength: 0.45,
          directionalWindAzimuthDeg: 20,
          phototropism: 0.25,
          curlStrength: 0.08,
          twistStrength: 0.10,
          meshForceEnabled: false,
          meshForceShape: 'sphere',
          meshForceMode: 'repel',
          meshForceStrength: 0,
          meshForcePosX: 0,
          meshForcePosY: 2,
          meshForcePosZ: 0,
          meshForceRadius: 1.5,
          meshForceShowGizmo: false,
        }),
        enabled: true,
        directionalWindStrength: 0.45,
        directionalWindAzimuthDeg: 20,
      },
    }),
  },
  {
    id: 'chokkan',
    name: 'Chokkan',
    jp: 'Vertical Formal',
    desc: 'Fuste recto con gran conicidad y pisos horizontales simétricos.',
    patch: (base) => ({
      engine: 'monopodial',
      crownShape: 'conical',
      height: 1.35,
      radius: 0.20,
      taper: 0.38,
      flare: 0.75,
      trunkClearHeight: 0.26,
      trunkSplitHeight: 0.28,
      crownWidthRatio: 1.15,
      multiTrunkCount: 1,
      levels: 4,
      branchCount: 4,
      angle: 74,
      decay: 0.62,
      noise: 0.16,
      gravity: 0.18,
      apicalDominance: 0.78,
      gnarl: 0.28,
      branchChaos: 0.25,
      branchAsymmetry: 0.25,
      tertiaryTwigs: 0.45,
      trunkFlutingDepth: 0.35,
      showRoots: true,
      rootCount: 11,
      rootLength: 0.56,
      rootThickness: 0.98,
      rootArch: 0.10,
      leafScale: 0.46,
      leafDensity: 8,
      spatialForces: {
        ...(base.spatialForces || {
          enabled: false,
          directionalWindStrength: 0,
          directionalWindAzimuthDeg: 0,
          phototropism: 0.2,
          curlStrength: 0,
          twistStrength: 0,
          meshForceEnabled: false,
          meshForceShape: 'sphere',
          meshForceMode: 'repel',
          meshForceStrength: 0,
          meshForcePosX: 0,
          meshForcePosY: 2,
          meshForcePosZ: 0,
          meshForceRadius: 1.5,
          meshForceShowGizmo: false,
        }),
        enabled: false,
        directionalWindStrength: 0,
      },
    }),
  },
  {
    id: 'kabudachi',
    name: 'Kabudachi',
    jp: 'Multi-Tronco / Bosque',
    desc: 'Varios troncos saliendo de una misma base nebari común.',
    patch: () => ({
      engine: 'sympodial',
      crownShape: 'umbrella',
      height: 1.20,
      radius: 0.14,
      taper: 0.50,
      flare: 0.68,
      trunkClearHeight: 0.22,
      trunkSplitHeight: 0.22,
      crownWidthRatio: 1.42,
      multiTrunkCount: 3,
      levels: 4,
      branchCount: 3,
      angle: 56,
      decay: 0.66,
      noise: 0.32,
      gravity: 0.20,
      apicalDominance: 0.32,
      gnarl: 0.58,
      branchChaos: 0.52,
      branchAsymmetry: 0.65,
      tertiaryTwigs: 0.58,
      trunkFlutingDepth: 0.40,
      showRoots: true,
      rootCount: 12,
      rootLength: 0.60,
      rootThickness: 0.92,
      rootArch: 0.14,
      leafScale: 0.45,
      leafDensity: 7,
    }),
  },
];

interface Props {
  params: TreeParams;
  onPatchParams: (patch: Partial<TreeParams>) => void;
  onClose: () => void;
  showTempNotice: (msg: string) => void;
}

export const BonsaiStudioModal: React.FC<Props> = ({
  params,
  onPatchParams,
  onClose,
  showTempNotice,
}) => {
  const originalSnapshotRef = useRef<TreeParams>({ ...params });
  const [activeStyle, setActiveStyle] = useState<BonsaiStyleId | null>(null);

  const applyStyle = (style: BonsaiStylePreset) => {
    setActiveStyle(style.id);
    onPatchParams(style.patch(params));
    showTempNotice(`🪴 Estilo Bonsái "${style.name} (${style.jp})" aplicado a esta especie`);
  };

  const handleRestoreOriginal = () => {
    setActiveStyle(null);
    onPatchParams(originalSnapshotRef.current);
    showTempNotice('↺ Proporciones originales de la especie restauradas');
  };

  const windStrength = params.spatialForces?.directionalWindStrength ?? 0;
  const agingLevel = params.aging?.level ?? 0;
  const deadwoodTips = params.aging?.deadwoodTips ?? 0;

  return (
    <div className="fixed top-14 right-4 bottom-4 z-50 w-88 max-w-[92vw] rounded-2xl bg-[#0a121c]/95 backdrop-blur-md border border-emerald-500/35 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-950/60 to-slate-900/60">
        <div className="flex items-center gap-2">
          <Trees className="w-4 h-4 text-emerald-400" />
          <div>
            <h2 className="text-xs font-bold text-slate-100">Estudio Bonsái Universal</h2>
            <p className="text-[10px] text-slate-400">Transforma cualquier especie en bonsái en tiempo real</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 custom-scrollbar">
        {/* 6 Japanese Bonsai Styles */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            Estilos Clásicos Japoneses (1 Clic)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {BONSAI_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => applyStyle(st)}
                className={`text-left p-2 rounded-xl border transition-all cursor-pointer ${
                  activeStyle === st.id
                    ? 'bg-emerald-900/50 border-emerald-400 text-white shadow'
                    : 'bg-[#101926] hover:bg-slate-800/80 border-slate-800 text-slate-200'
                }`}
              >
                <div className="text-[11px] font-bold">{st.name}</div>
                <div className="text-[9px] text-emerald-300/90 leading-tight">{st.jp}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 1. Proportions & Nebari */}
        <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
            1. Proporciones y Nebari (Raíces)
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Altura Bonsái</span>
              <span className="font-mono text-emerald-400">{params.height.toFixed(2)}m</span>
            </div>
            <input type="range" min={0.45} max={2.8} step={0.05} value={Math.min(2.8, params.height)}
              onChange={(e) => onPatchParams({ height: Number(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Grosor del Tronco</span>
              <span className="font-mono text-emerald-400">{params.radius.toFixed(2)}m</span>
            </div>
            <input type="range" min={0.06} max={0.55} step={0.01} value={Math.min(0.55, params.radius)}
              onChange={(e) => onPatchParams({ radius: Number(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Conicidad (Taper)</span>
              <span className="font-mono text-emerald-400">{params.taper.toFixed(2)}</span>
            </div>
            <input type="range" min={0.25} max={0.85} step={0.02} value={params.taper}
              onChange={(e) => onPatchParams({ taper: Number(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Ensanchamiento Nebari (Flare)</span>
              <span className="font-mono text-emerald-400">{params.flare.toFixed(2)}</span>
            </div>
            <input type="range" min={0.1} max={1.0} step={0.05} value={params.flare}
              onChange={(e) => onPatchParams({ flare: Number(e.target.value), showRoots: true })}
              className="w-full accent-emerald-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Troncos desde Raíz (Kabudachi)</span>
              <span className="font-mono text-emerald-400">{params.multiTrunkCount ?? 1}</span>
            </div>
            <input type="range" min={1} max={5} step={1} value={params.multiTrunkCount ?? 1}
              onChange={(e) => onPatchParams({ multiTrunkCount: Number(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer" />
          </div>
        </div>

        {/* 2. Form, Twist & Wind */}
        <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
            <Wind className="w-3 h-3" />
            2. Curvatura, Caos y Viento
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Torsión S / Nudosidad (Gnarl)</span>
              <span className="font-mono text-amber-400">{params.gnarl.toFixed(2)}</span>
            </div>
            <input type="range" min={0} max={1} step={0.05} value={params.gnarl}
              onChange={(e) => onPatchParams({ gnarl: Number(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Caos y Codos en Ramas</span>
              <span className="font-mono text-amber-400">{(params.branchChaos ?? 0).toFixed(2)}</span>
            </div>
            <input type="range" min={0} max={1} step={0.05} value={params.branchChaos ?? 0}
              onChange={(e) => onPatchParams({ branchChaos: Number(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Viento Direccional (Fukinagashi)</span>
              <span className="font-mono text-amber-400">{windStrength.toFixed(2)}</span>
            </div>
            <input type="range" min={0} max={1} step={0.05} value={windStrength}
              onChange={(e) => {
                const v = Number(e.target.value);
                onPatchParams({
                  spatialForces: {
                    ...(params.spatialForces || {
                      enabled: v > 0.02,
                      directionalWindStrength: v,
                      directionalWindAzimuthDeg: 30,
                      phototropism: 0.2,
                      curlStrength: 0.1,
                      twistStrength: 0.1,
                      meshForceEnabled: false,
                      meshForceShape: 'sphere',
                      meshForceMode: 'repel',
                      meshForceStrength: 0,
                      meshForcePosX: 0,
                      meshForcePosY: 2,
                      meshForcePosZ: 0,
                      meshForceRadius: 1.5,
                      meshForceShowGizmo: false,
                    }),
                    enabled: v > 0.02,
                    directionalWindStrength: v,
                  },
                });
              }}
              className="w-full accent-amber-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Caída / Cascada (Gravedad)</span>
              <span className="font-mono text-amber-400">{params.gravity.toFixed(2)}</span>
            </div>
            <input type="range" min={-0.3} max={1.0} step={0.05} value={params.gravity}
              onChange={(e) => onPatchParams({ gravity: Number(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer" />
          </div>
        </div>

        {/* 3. Foliage Pads & Jin/Shari Aging */}
        <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-lime-400">
            3. Nubes de Follaje y Jin / Shari (Edad)
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Escala de Hoja Miniatura</span>
              <span className="font-mono text-lime-400">{params.leafScale.toFixed(2)}×</span>
            </div>
            <input type="range" min={0.22} max={1.2} step={0.04} value={params.leafScale}
              onChange={(e) => onPatchParams({ leafScale: Number(e.target.value) })}
              className="w-full accent-lime-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Densidad de Nubes</span>
              <span className="font-mono text-lime-400">{params.leafDensity}</span>
            </div>
            <input type="range" min={2} max={10} step={1} value={params.leafDensity}
              onChange={(e) => onPatchParams({ leafDensity: Number(e.target.value) })}
              className="w-full accent-lime-500 cursor-pointer" />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Envejecimiento / Jin (Madera Muerta)</span>
              <span className="font-mono text-lime-400">{Math.round(agingLevel * 100)}%</span>
            </div>
            <input type="range" min={0} max={1} step={0.05} value={agingLevel}
              onChange={(e) => {
                const v = Number(e.target.value);
                onPatchParams({
                  aging: {
                    enabled: v > 0.02,
                    level: v,
                    brokenBranchesRatio: v * 0.12,
                    knotsDensity: 0.4 + v * 0.55,
                    deadwoodTips: Math.max(deadwoodTips, v * 0.4),
                    barkDeterioration: v * 0.8,
                  },
                });
              }}
              className="w-full accent-lime-500 cursor-pointer" />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-slate-800 bg-[#080f18] flex items-center gap-2">
        <button
          type="button"
          onClick={handleRestoreOriginal}
          className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restaurar
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          Listo
        </button>
      </div>
    </div>
  );
};
