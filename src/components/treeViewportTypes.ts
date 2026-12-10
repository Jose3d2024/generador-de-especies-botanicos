import type {
  FreehandSplinePoint,
  IvySeedPoint,
  LocalDetailZone,
  ManualWoodKnot,
  MeshStats,
  ProceduralBranchNodeInfo,
  QualitySettings,
  SculptControlPoint,
  SculptLimbKind,
  SculptLimbNode,
  StudioLightingConfig,
  SurfaceSculptMode,
  SurfaceSculptStamp,
  TrimmedPruneSphere,
  TreeParams,
} from '../types/botany';
import type { RenderViewMode } from '../engine/canopyAOBaker';
import type { OptimizeBotanicalOptions, OptimizationStats } from '../engine/botanicalMeshOptimizer';
import type { CanopyAOResult } from '../engine/canopyAOBaker';

export type CameraPreset = 'overview' | 'front' | 'crown' | 'trunk' | 'top';
export type ViewportHitPart = 'trunk' | 'canopy' | 'roots' | 'ecosystem_base';
export type FreehandToolMode =
  | 'none'
  | 'spline_draw'
  | 'trim_brush'
  | 'ivy_seed'
  | 'sculpt_trunk'
  | 'sculpt_branch'
  | 'sculpt_root'
  | 'sculpt_edit'
  | 'wood_knot'
  | 'surface_sculpt'
  | 'paint_detail';

export interface TreeViewportHandle {
  computeCanopyAO: (strength?: number, variation?: number) => CanopyAOResult | null;
  setRenderViewMode: (mode: RenderViewMode) => void;
  exportGLB: () => void;
  exportOBJ: () => void;
  captureSnapshot: () => void;
  captureThumbnail: (width?: number, height?: number) => string;
  setCameraPreset: (preset: CameraPreset) => void;
  optimizeTreeMesh: (options?: OptimizeBotanicalOptions) => Promise<OptimizationStats | null>;
}

export interface CaptureReadyInfo {
  presetId: string;
  speciesFound: boolean;
  stats: MeshStats;
  timestamp: number;
}

declare global {
  interface Window {
    __ARBOREA_CAPTURE_READY__?: boolean;
    __ARBOREA_CAPTURE_INFO__?: CaptureReadyInfo;
  }
}

export interface TreeViewportProps {
  renderViewMode?: RenderViewMode;
  onRenderViewModeChange?: (mode: RenderViewMode) => void;
  params: TreeParams;
  quality: QualitySettings;
  onStatsUpdate: (stats: MeshStats) => void;
  onPartClick?: (part: ViewportHitPart) => void;
  selectedPart?: ViewportHitPart | null;
  onBackgroundClick?: () => void;
  freehandTool?: FreehandToolMode;
  trimBrushRadiusM?: number;
  onFreehandSplineChange?: (pts: FreehandSplinePoint[]) => void;
  onAddTrimSphere?: (sp: TrimmedPruneSphere) => void;
  onAddIvySeedPoint?: (pt: IvySeedPoint) => void;
  onAddWoodKnot?: (knot: ManualWoodKnot) => void;
  onRemoveWoodKnot?: (knotId: string) => void;
  selectedSculptLimbId?: string | null;
  sculptFocusActiveLimbOnly?: boolean;
  sculptBrushRadius?: number;
  onAddSculptLimb?: (limb: SculptLimbNode) => void;
  onSelectSculptLimb?: (limbId: string | null) => void;
  onUpdateSculptLimbPoint?: (
    limbId: string,
    pointIndex: number,
    pos: SculptControlPoint,
    isFinal: boolean
  ) => void;
  isCanvasBlank?: boolean;
  cacheVersion?: number;
  captureMode?: boolean;
  requestedSpeciesFound?: boolean;
  onDropShader?: (
    hitPart: ViewportHitPart | null,
    shaderKind: string,
    shaderId: string
  ) => void;
  selectedProceduralBranchId?: string | null;
  proceduralBranchPickMode?: boolean;
  onSelectProceduralBranch?: (nodeId: string | null) => void;
  onProceduralBranchNodesReady?: (nodes: ProceduralBranchNodeInfo[]) => void;
  surfaceSculptMode?: SurfaceSculptMode;
  surfaceSculptRadius?: number;
  surfaceSculptFalloff?: number;
  surfaceSculptStrength?: number;
  onAddSurfaceSculptStamp?: (stamp: SurfaceSculptStamp) => void;
  onAddLocalDetailZone?: (zone: LocalDetailZone) => void;
}
