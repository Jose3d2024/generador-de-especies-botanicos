import React from 'react';
import {
  QualitySettings,
} from '../../types/botany';

export const CATEGORIES = [
  'Todas',
  'Flora Prehistórica (Paleozoico & Mesozoico)',
  'Creadas por IA & Combinación de Elementos',
  'Mundo Acuático (Corales & Algas)',
  'Musgos, Líquenes & Hongos (Roca 3D)',
  'Xenobotánica & Extraterrestres',
  'Frondosos & Planifolios',
  'Coníferas & Aciculares',
  'Ornamentales & Floración',
  'Palmeras & Tropicales',
  'Sabana & Zonas Áridas',
  'Norteamérica & Bosques Templados',
  'Otoño & Follaje Cromático',
  'Cactáceas & Suculentas',
];

export const cleanPartName = (raw: string) => (raw || '').replace(/^\d+\.\s*✨?\s*/, '').split('(')[0].trim();

export const DEFAULT_QUALITY: QualitySettings = {
  polygonLod: 'high',
  meshDensity: 1.0,
  shaderQuality: 'pbr_subsurface',
  textureQuality: 'med_512',
  viewportMode: 'lit',
  backgroundColor: '#0c131d',
  groundColor: '#101824',
  hdriEnvironment: 'none',
  hdriBlurriness: 0.04,
  hdriExposure: 1.15,
  hdriRotationDeg: 0,
  showGroundDisk: true,
  ecosystemBase: 'auto',
  ecosystemBaseScale: 1.0,
  includeBaseInExport: true,
  showGrid: true,
  showCompassSolar: false,
  shadowsEnabled: true,
  shadowIntensity: 0.88,
  showDimensions: false,
  showScaleRef: false,
  autoRotate: false,
  autoFrameCamera: true,
};

export interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}) => (
  <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-slate-300 font-medium truncate pr-2">{label}</span>
      <span className="font-mono text-emerald-400 tabular-nums shrink-0">
        {Number.isInteger(step) ? value : value.toFixed(step < 0.05 ? 2 : 1)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="studio-slider"
    />
  </div>
);

export const speciesThumbKey = (sp: { id: string; params: unknown }): string => {
  // Params hash in the key: any preset change automatically invalidates its stale cached thumbnail
  const str = JSON.stringify(sp.params ?? {});
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return 'species_v7_' + sp.id + '_' + h.toString(36);
};
