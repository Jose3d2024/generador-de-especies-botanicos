import type {
  StemStructureType,
  CanopyElementType,
  SurfaceElementType,
  HangingElementType,
} from './botany';

export type PartStudioTabId = 'stem' | 'branches' | 'canopy' | 'surface' | 'hanging' | 'leaf';

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface RadiusEnvelopeNode {
  /** Normalized height 0.0 (base) to 1.0 (apex) */
  t: number;
  /** Radius at this height */
  radius: number;
  /** Optional twist angle offset in radians */
  twist?: number;
}

export interface StemRecipeConfig {
  structure: StemStructureType;
  baseSides: number; // 3 to 64
  profileMode: 'circular' | 'fluted' | 'concave' | 'convex' | 'custom_polygon';
  fluteCount: number; // 3 to 24
  fluteDepth: number; // 0.0 to 1.0
  buttressRatio: number; // 0.0 to 0.5
  custom2DProfile: Point2D[];
  spineCurve: Point3D[];
  radiusEnvelope: RadiusEnvelopeNode[];
  segmentRings: number;
}

export interface BranchRecipeConfig {
  recursionLevels: number; // 1 to 5
  phyllotaxy: 'alternate' | 'opposite' | 'whorled' | 'spiral_golden';
  insertAngleDeg: number; // 10 to 110
  rollAngleDeg: number; // 0 to 360
  gravitropism: number; // -1.0 to 1.0
  phototropism: number; // -1.0 to 1.0
  blendingType: 'smooth_welded' | 'bark_collar';
  taperRatio: number; // 0.1 to 1.0
}

export interface CanopyRecipeConfig {
  envelopeShape: 'spherical' | 'conical' | 'umbrella' | 'columnar' | 'cloud_layered' | 'irregular';
  envelopeDeformers: Point3D[]; // Lattice points
  layerDensity: number; // 1 to 10
  clusterScaleByHeight: boolean;
  hybridMode: 'clustered_mesh' | 'instanced_points';
}

export interface SurfaceRecipeConfig {
  barkPattern: 'smooth' | 'longitudinal_fissures' | 'scaly_plates' | 'ringed_nodes' | 'thorny_bosses';
  depthByHeight: Point2D[]; // (height, depth)
  nodesAndKnotsCount: number;
  mossCoverage: number; // 0.0 to 1.0
  northBias: boolean;
}

export interface HangingRecipeConfig {
  curveType: 'catenary_gravity' | 'dual_anchored' | 'free_pendulum';
  lengthMin: number;
  lengthMax: number;
  filamentType: 'single_thread' | 'twisted_helix' | 'leaf_chain' | 'floral_cluster';
  segmentCount: number;
}

export interface LeafRecipeConfig {
  contourPoints: Point2D[]; // 2D Spline silhouette
  marginType: 'entire' | 'serrated' | 'dentate' | 'undulate' | 'spiny';
  marginFrequency: number;
  marginDepth: number;
  petioleLength: number;
  petioleThickness: number;
  petioleInsertAngleDeg: number;
  camberDeg: number; // Longitudinal arc
  cuppingDeg: number; // V-fold
  twistDeg: number; // Helical twist
  waveAmplitude: number; // Edge ruffle
}

export interface BotanicalPartRecipe {
  id: string;
  name: string;
  category: PartStudioTabId;
  stem: StemRecipeConfig;
  branches: BranchRecipeConfig;
  canopy: CanopyRecipeConfig;
  surface: SurfaceRecipeConfig;
  hanging: HangingRecipeConfig;
  leaf: LeafRecipeConfig;
  socketAnchor: Point3D;
  socketDirection: Point3D;
  thumbnailDataUrl?: string;
  createdAt: number;
}

export function createDefaultPartRecipe(name: string, category: PartStudioTabId): BotanicalPartRecipe {
  return {
    id: `recipe_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    category,
    stem: {
      structure: 'sympodial_tree',
      baseSides: 12,
      profileMode: 'fluted',
      fluteCount: 8,
      fluteDepth: 0.25,
      buttressRatio: 0.2,
      custom2DProfile: [
        { x: 1, y: 0 },
        { x: 0.7, y: 0.7 },
        { x: 0, y: 1 },
        { x: -0.7, y: 0.7 },
        { x: -1, y: 0 },
        { x: -0.7, y: -0.7 },
        { x: 0, y: -1 },
        { x: 0.7, y: -0.7 },
      ],
      spineCurve: [
        { x: 0, y: 0, z: 0 },
        { x: 0.1, y: 2.5, z: 0.05 },
        { x: -0.05, y: 5.0, z: -0.02 },
      ],
      radiusEnvelope: [
        { t: 0.0, radius: 0.45 },
        { t: 0.2, radius: 0.32 },
        { t: 0.6, radius: 0.22 },
        { t: 1.0, radius: 0.12 },
      ],
      segmentRings: 16,
    },
    branches: {
      recursionLevels: 3,
      phyllotaxy: 'spiral_golden',
      insertAngleDeg: 45,
      rollAngleDeg: 0,
      gravitropism: 0.2,
      phototropism: 0.5,
      blendingType: 'smooth_welded',
      taperRatio: 0.65,
    },
    canopy: {
      envelopeShape: 'spherical',
      envelopeDeformers: [],
      layerDensity: 5,
      clusterScaleByHeight: true,
      hybridMode: 'clustered_mesh',
    },
    surface: {
      barkPattern: 'longitudinal_fissures',
      depthByHeight: [
        { x: 0, y: 1 },
        { x: 1, y: 0.3 },
      ],
      nodesAndKnotsCount: 2,
      mossCoverage: 0.15,
      northBias: true,
    },
    hanging: {
      curveType: 'catenary_gravity',
      lengthMin: 1.0,
      lengthMax: 2.5,
      filamentType: 'single_thread',
      segmentCount: 20,
    },
    leaf: {
      contourPoints: [
        { x: 0, y: 0 },
        { x: 0.35, y: 0.3 },
        { x: 0.25, y: 0.7 },
        { x: 0, y: 1 },
        { x: -0.25, y: 0.7 },
        { x: -0.35, y: 0.3 },
        { x: 0, y: 0 },
      ],
      marginType: 'serrated',
      marginFrequency: 8,
      marginDepth: 0.08,
      petioleLength: 0.3,
      petioleThickness: 0.03,
      petioleInsertAngleDeg: 45,
      camberDeg: 15,
      cuppingDeg: 20,
      twistDeg: 10,
      waveAmplitude: 0.05,
    },
    socketAnchor: { x: 0, y: 0.05, z: 0 },
    socketDirection: { x: 0, y: 1, z: 0 },
    createdAt: Date.now(),
  };
}
