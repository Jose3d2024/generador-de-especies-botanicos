import React from 'react';
import { SculptLeafShape, TonalShaderMode } from '../types/botany';
import { SCULPT_LEAF_SHAPE_META } from '../engine/sculptTreeBuilder';

const LEAF_SHAPE_GROUPS: Array<{ id: 'palms' | 'broadleaf' | 'tropical' | 'conifers'; label: string }> = [
  { id: 'palms', label: '🌴 Palmeras y Frondas Tropicales' },
  { id: 'broadleaf', label: '🌳 Frondosas, Roble y Trepadoras' },
  { id: 'tropical', label: '🌿 Bambú, Helechos & Suculentas' },
  { id: 'conifers', label: '🌲 Coníferas (Acículas y Escamas)' },
];

export function renderSculptLeafShapeOptgroups() {
  const keys = Object.keys(SCULPT_LEAF_SHAPE_META) as SculptLeafShape[];
  return LEAF_SHAPE_GROUPS.map((grp) => (
    <optgroup key={grp.id} label={grp.label}>
      {keys
        .filter((k) => SCULPT_LEAF_SHAPE_META[k].group === grp.id)
        .map((k) => (
          <option key={k} value={k}>
            {SCULPT_LEAF_SHAPE_META[k].label}
          </option>
        ))}
    </optgroup>
  ));
}

export interface CompactSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (val: number) => void;
}

export const CompactSlider: React.FC<CompactSliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}) => (
  <div className="space-y-0.5">
    <div className="flex items-center justify-between text-[10px]">
      <span className="text-slate-300">{label}</span>
      <span className="font-mono text-emerald-300">
        {Number(value).toFixed(step < 0.05 ? 2 : step < 1 ? 2 : 0)}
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
      className="w-full accent-emerald-400 cursor-pointer h-1.5"
    />
  </div>
);

export function getTonalShaderPreviewStyle(
  mode: TonalShaderMode,
  cMain: string,
  cTip: string,
  cFlow: string,
  cAccent: string
): React.CSSProperties {
  switch (mode) {
    case 'bioluminescent_abyss':
      return {
        background: `radial-gradient(circle at 50% 50%, ${cTip}, ${cMain} 55%, #07111e 100%)`,
        boxShadow: `inset 0 0 8px ${cTip}`,
      };
    case 'voronoi_cracked':
      return {
        background: `repeating-linear-gradient(60deg, ${cMain} 0 4px, #111827 4px 6px), repeating-linear-gradient(-60deg, ${cTip}88 0 4px, transparent 4px 6px)`,
        backgroundBlendMode: 'screen',
      };
    case 'iridescent_chitin':
      return {
        background: `linear-gradient(135deg, #22d3ee, #a855f7 45%, #ec4899 75%, ${cTip})`,
      };
    case 'translucent_jelly':
      return {
        background: `radial-gradient(circle at 30% 25%, #ffffffaa, ${cTip}bb 35%, ${cMain}aa 85%)`,
      };
    case 'tri_tone_xenogradient':
      return {
        background: `linear-gradient(0deg, ${cMain} 0%, ${cFlow} 50%, ${cTip} 100%)`,
      };
    case 'striated_banded':
      return {
        background: `repeating-linear-gradient(12deg, ${cMain} 0 4px, ${cTip} 4px 7px, ${cFlow} 7px 10px)`,
      };
    case 'cel_concept_art':
      return {
        background: `linear-gradient(135deg, ${cTip} 0 38%, ${cMain} 38% 76%, #0f172a 76% 100%)`,
      };
    case 'spectral_thermal':
      return {
        background: 'linear-gradient(135deg, #311068 0%, #c026d3 35%, #f97316 70%, #fde047 100%)',
      };
    case 'spotted_orchid_mottled':
    case 'freckled_polka_spots':
    case 'dalmatian_ink_splatter':
      return {
        backgroundColor: cMain,
        backgroundImage: `radial-gradient(${mode === 'dalmatian_ink_splatter' ? '#0f172a' : cFlow} 22%, transparent 25%), radial-gradient(${cTip} 18%, transparent 21%)`,
        backgroundSize: '12px 12px',
        backgroundPosition: '0 0, 6px 6px',
      };
    case 'jaguar_rosette_mottled':
      return {
        backgroundColor: cMain,
        backgroundImage: `radial-gradient(circle, ${cTip} 20%, #1e1b18 22% 40%, transparent 43%)`,
        backgroundSize: '14px 14px',
      };
    case 'zebra_tiger_stripes':
    case 'veined_vascular_rib':
    case 'caladium_neon_vein':
      return {
        background: `repeating-linear-gradient(125deg, ${cMain} 0 4px, ${cTip} 4px 6px, ${cFlow} 6px 9px)`,
      };
    case 'velvet_spore_dust':
    case 'cosmic_speckled_dust':
      return {
        background: `radial-gradient(circle at 30% 35%, ${cTip}cc, transparent 40%), radial-gradient(circle at 72% 68%, ${cFlow}cc, transparent 35%), ${cMain}`,
      };
    case 'phosphor_mycelial_rim':
      return {
        background: `radial-gradient(circle, #0b1220 45%, ${cTip} 95%)`,
      };
    case 'stained_glass_venation':
      return {
        background: `conic-gradient(from 30deg, ${cMain}, ${cTip}, ${cFlow}, ${cAccent}, ${cMain})`,
      };
    case 'marbled_polychrome_swirl':
    case 'rainbow_umbel_spectrum':
      return {
        background: `linear-gradient(120deg, ${cMain} 0%, ${cTip} 33%, ${cFlow} 66%, ${cAccent} 100%)`,
      };
    case 'picotee_rimmed_petal':
      return {
        background: `radial-gradient(circle, ${cMain} 48%, ${cFlow} 78%, ${cTip} 100%)`,
      };
    case 'iridescent_dragon_scales':
      return {
        background: `repeating-linear-gradient(135deg, ${cMain} 0 5px, ${cTip} 5px 8px), linear-gradient(90deg, #0ea5e955, #a855f755)`,
      };
    case 'chlorophyll_variegated':
      return {
        background: `linear-gradient(115deg, ${cMain} 0 48%, #fef3c7 48% 68%, ${cTip} 68% 100%)`,
      };
    case 'obsidian_gold_ember_rim':
      return {
        background: 'radial-gradient(circle, #111827 42%, #d97706 78%, #fde047 100%)',
      };
    case 'nebula_biolum_crystal':
      return {
        background: 'radial-gradient(circle at 40% 40%, #f472b6, #6366f1 50%, #0f172a 100%)',
      };
    case 'translucent_crystal_glass':
      return {
        background: `linear-gradient(135deg, #ffffffdd 0%, ${cTip}aa 38%, #38bdf899 75%, ${cMain}bb 100%)`,
        boxShadow: 'inset 0 0 6px #ffffff88',
      };
    case 'biolum_translucent_fungi':
      return {
        background: `radial-gradient(circle at 50% 65%, ${cTip}, ${cFlow}aa 55%, ${cMain}bb 100%)`,
      };
    case 'natural_botanical':
    default:
      return {
        background: `linear-gradient(135deg, ${cMain} 0%, ${cTip} 100%)`,
      };
  }
}
