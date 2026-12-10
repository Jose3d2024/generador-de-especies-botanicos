import * as THREE from 'three';
import {
  BarkType,
  CustomSculptTreeConfig,
  IvyLeafShape,
  LocalDetailZone,
  PolygonLOD,
  SculptBaseContourProfile,
  SculptFruitType,
  SculptLeafShape,
  SculptLimbArchetype,
  SculptLimbNode,
  SculptRootStyle,
  SculptSeedType,
  SurfaceSculptStamp,
  TonalShaderMode,
  TreeParams,
  VeteranTrunkConfig,
  VineFlowerType,
} from '../types/botany';
import { ensureStandardAttributes, colorizeGeometryGradient } from './foliageGenerator';
import { isBarkWithIntrinsicColor } from './proceduralTextures';
import {
  VINE_LEAF_SHAPE_META,
  buildOrganicDeformedVineTube,
  buildSculptedVineFlower,
  buildSculptedVineLeaf,
} from './vineBotanyPrimitives';
import { buildCustomLeafGeometry } from './customLeafBuilder';
import { buildSculptPalmFibrousRootBole, buildSculptStiltArchRoots } from './sculptTreeRootGeometry';
import { resolveDeformedSculptLimbs } from './sculptTreeLimbResolver';
import { CanopyNode } from './volumetricCanopy';
import { evaluateParametricCurve } from '../utils/speedTreeCurves';
import {
  buildCapDome,
  buildConiferNeedleTuft,
  buildSculptPalmCrownHeart,
  buildSculptLeafGeometryByShape,
  buildSculptedFruitPrimitive,
  buildSculptedSeedPrimitive,
  mergeSimpleParts,
} from './sculptTreePrimitives';
import {
  applySpeedTreeWeldNormalBlend,
  buildCleanCutWoodCap,
  buildRealisticWoodLimbTube,
  buildSculptedWoodKnotAndVeterancyMeshes,
  buildWeldedRootExtensions,
  buildSmoothBranchSocketPoints,
  computeAdaptiveCurveSamples,
  computeAngledBranchCollarScale,
  createSynchronizedRootSpecs,
  evaluateTrunkButtressDeformation,
  type ChildBranchSocket,
  type ParentWeldInfo,
  type ResolvedSculptLimb,
  type RootButtressSpec,
  type WoodKnotSpec,
} from './sculptTreeWoodGeometry';

export {
  SCULPT_ROOT_STYLE_META,
  buildPresetRadialContour,
  SCULPT_CONTOUR_PRESETS,
  polygonToRadialContour,
  SCULPT_LEAF_SHAPE_META,
  SCULPT_SEED_TYPE_META,
  SCULPT_FRUIT_TYPE_META,
  createBlankSculptConfig,
  createStarterSculptConfig,
  createMegaTuleSculptConfig,
} from './sculptTreePresets';
export * from './sculptTreeWoodGeometry';
export { extractSculptConfigFromPreset } from './sculptTreePresetConverter';
export { buildSculptPalmFibrousRootBole };
export { resolveDeformedSculptLimbs };

export interface SculptWoodBucket {
  key: string;
  meshName: 'Trunk_And_Branches' | 'Sculpt_Roots';
  barkType: BarkType;
  colorHex: string;
  secondaryHex: string;
  roughness: number;
  geos: THREE.BufferGeometry[];
}

export interface SculptFoliageBucket {
  key: string;
  meshName: 'Sculpt_Leaves' | 'Sculpt_Flowers' | 'Sculpt_Seeds' | 'Sculpt_Fruits';
  tonalMode: TonalShaderMode;
  colorMain: string;
  colorTip: string;
  translucency: number;
  glossiness: number;
  geos: THREE.BufferGeometry[];
}

export interface GeneratedSculptTreeGeometries {
  trunkGeos: THREE.BufferGeometry[];
  rootGeos: THREE.BufferGeometry[];
  leafGeos: THREE.BufferGeometry[];
  flowerGeos: THREE.BufferGeometry[];
  seedGeos: THREE.BufferGeometry[];
  fruitGeos: THREE.BufferGeometry[];
  woodBuckets?: SculptWoodBucket[];
  foliageBuckets?: SculptFoliageBucket[];
  resolvedLimbs: ResolvedSculptLimb[];
  canopyNodes: CanopyNode[];
}

/**
 * Compact fibrous brown/green crownshaft & petiole sheath collar at a palm stipe apex.
 */
interface LimbAnchorPoint {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
  level: number;
  isTip: boolean;
  limb: SculptLimbNode;
  /** Normalised position along the owning limb (0 = base, 1 = tip) */
  t?: number;
  /** Local wood radius at this anchor so ornaments can sit on the bark surface */
  radius?: number;
}

function jitterColorHex(baseHex: string, amount: number, rand: () => number): string {
  if (amount <= 0.01) return baseHex;
  const c = new THREE.Color(baseHex);
  c.offsetHSL((rand() - 0.5) * amount * 0.14, (rand() - 0.5) * amount * 0.2, (rand() - 0.5) * amount * 0.25);
  return '#' + c.getHexString();
}

export function generateCustomSculptTreeGeometries(
  config: CustomSculptTreeConfig,
  p: TreeParams,
  lod: PolygonLOD,
  densityFactor: number,
  rand: () => number
): GeneratedSculptTreeGeometries {
  const trunkGeos: THREE.BufferGeometry[] = [];
  const rootGeos: THREE.BufferGeometry[] = [];
  const leafGeos: THREE.BufferGeometry[] = [];
  const flowerGeos: THREE.BufferGeometry[] = [];
  const seedGeos: THREE.BufferGeometry[] = [];
  const fruitGeos: THREE.BufferGeometry[] = [];
  const canopyNodes: CanopyNode[] = [];

  const resolvedMap = resolveDeformedSculptLimbs(config);
  const resolvedLimbs = Array.from(resolvedMap.values());
  if (resolvedLimbs.length === 0) {
    return {
      trunkGeos,
      rootGeos,
      leafGeos,
      flowerGeos,
      seedGeos,
      fruitGeos,
      resolvedLimbs,
      canopyNodes,
    };
  }

  const lodSegMult = lod === 'low' ? 0.6 : lod === 'medium' ? 0.85 : lod === 'high' ? 1.0 : 1.25;
  const radialSegBase = Math.max(5, Math.round((p.radialSegments || 10) * lodSegMult));
  const limbMapById = new Map<string, SculptLimbNode>(config.limbs.map((l) => [l.id, l]));
  const hasChildMap = new Set<string>();
  const hasTipChildMap = new Set<string>();
  config.limbs.forEach((l) => {
    if (l.parentId && l.kind !== 'root') {
      hasChildMap.add(l.parentId);
      if ((l.parentT ?? 0.5) >= 0.82) {
        hasTipChildMap.add(l.parentId);
      }
    }
  });

  // Calculate natural full-tree height across all non-root limbs so converted presets keep heightScale ≈ 1.0 (no 2.4x stretch!)
  let naturalTrunkHeight = 0;
  let naturalTrunkRadius = 0;
  resolvedLimbs.forEach((res) => {
    if (res.kind === 'trunk' && res.radiusStart > naturalTrunkRadius) {
      naturalTrunkRadius = res.radiusStart;
    }
    if (res.kind !== 'root') {
      res.points.forEach((pt) => {
        if (pt.y > naturalTrunkHeight) naturalTrunkHeight = pt.y;
      });
    }
  });
  if (naturalTrunkHeight < 0.5) naturalTrunkHeight = 5.0;
  if (naturalTrunkRadius <= 0) naturalTrunkRadius = 0.35;

  // Live scaling parameters driven by TreeParams p (so sliders directly modify trees created desde cero)
  const effHeight = p.height > 0 ? p.height : naturalTrunkHeight;
  const heightScale = effHeight / naturalTrunkHeight;
  const effRadius = p.radius > 0 ? p.radius : naturalTrunkRadius;
  const radiusScale = effRadius / naturalTrunkRadius;
  const widthScale = radiusScale * (1.0 + (heightScale - 1.0) * 0.15);

  const rootsVisible = (p.showRoots ?? true) && config.rootsEnabled;
  const effRootCount = p.rootCount !== undefined ? p.rootCount : (config.autoRootsCount ?? 5);
  const effRootLenMult = (p.rootLength ?? 1.2) * (config.rootLength ?? 1.0);
  const effRootThickMult = (p.rootThickness ?? 1.0) * (config.rootThickness ?? 1.0);
  const effLeafScale = (p.leafScale ?? 1.0);

  const effTrunkBark: BarkType = config.trunkBarkType || p.barkType || 'fissured';
  const effRootBark: BarkType = config.rootBarkType || p.barkType || 'fissured';

  const woodBucketsMap = new Map<string, SculptWoodBucket>();
  const foliageBucketsMap = new Map<string, SculptFoliageBucket>();

  const pushWoodBucket = (
    meshName: 'Trunk_And_Branches' | 'Sculpt_Roots',
    barkType: BarkType,
    colorHex: string,
    secondaryHex: string,
    roughness: number,
    geo: THREE.BufferGeometry
  ) => {
    if (meshName === 'Sculpt_Roots') rootGeos.push(geo);
    else trunkGeos.push(geo);

    const key = `${meshName}::${barkType}::${colorHex.toLowerCase()}::${secondaryHex.toLowerCase()}`;
    let bucket = woodBucketsMap.get(key);
    if (!bucket) {
      bucket = { key, meshName, barkType, colorHex, secondaryHex, roughness, geos: [] };
      woodBucketsMap.set(key, bucket);
    }
    bucket.geos.push(geo);
  };

  const pushFoliageBucket = (
    meshName: 'Sculpt_Leaves' | 'Sculpt_Flowers' | 'Sculpt_Seeds' | 'Sculpt_Fruits',
    tonalMode: TonalShaderMode,
    colorMain: string,
    colorTip: string,
    translucency: number,
    glossiness: number,
    geo: THREE.BufferGeometry
  ) => {
    if (meshName === 'Sculpt_Leaves') leafGeos.push(geo);
    else if (meshName === 'Sculpt_Flowers') flowerGeos.push(geo);
    else if (meshName === 'Sculpt_Seeds') seedGeos.push(geo);
    else fruitGeos.push(geo);

    const key = `${meshName}::${tonalMode}::${colorMain.toLowerCase()}::${colorTip.toLowerCase()}`;
    let bucket = foliageBucketsMap.get(key);
    if (!bucket) {
      bucket = { key, meshName, tonalMode, colorMain, colorTip, translucency, glossiness, geos: [] };
      foliageBucketsMap.set(key, bucket);
    }
    bucket.geos.push(geo);
  };

  const inferArchetypeFromLimb = (limb: SculptLimbNode | undefined, bk: BarkType): SculptLimbArchetype => {
    if (limb?.limbArchetype) return limb.limbArchetype;
    if (bk === 'palm_ringed_bark' || bk === 'palm_rings') return 'palm';
    if (bk === 'bamboo_culm') return 'bamboo';
    if (bk === 'cactus_ribs') return 'cactus';
    return 'wood';
  };

  const scaledResolvedLimbs: ResolvedSculptLimb[] = [];
  const scaledLimbById = new Map<string, ResolvedSculptLimb>();
  const childSocketsByParent = new Map<string, ChildBranchSocket[]>();
  const uvVOffsetByLimb = new Map<string, number>();
  const rootSpecsByTrunkId = new Map<string, RootButtressSpec[]>();
  const trunkRootStyleByTrunkId = new Map<string, Exclude<SculptRootStyle, 'auto'>>();
  const allAnchors: LimbAnchorPoint[] = [];

  // Pass A: Pre-scale limbs, apply Socket Snapping on daughter branches, collect Parent Bulges & inherited UV vStart
  resolvedLimbs.forEach((res) => {
    const raw = limbMapById.get(res.id);
    if (!raw) return;

    let scaledPoints = res.points.map((pt) =>
      res.kind === 'root'
        ? new THREE.Vector3(pt.x * effRootLenMult, pt.y * effRootLenMult, pt.z * effRootLenMult)
        : new THREE.Vector3(pt.x * widthScale, pt.y * heightScale, pt.z * widthScale)
    );
    const scaledRStart = res.radiusStart * (res.kind === 'root' ? effRootThickMult : radiusScale);
    const scaledREnd = Math.max(
      0.008,
      res.radiusEnd * (res.kind === 'root' ? effRootThickMult : radiusScale)
    );

    if (res.parentId && res.kind !== 'root') {
      const parentLimb = scaledLimbById.get(res.parentId);
      if (parentLimb) {
        const parentT = THREE.MathUtils.clamp(raw.parentT ?? 0.5, 0.04, 0.96);
        const parentRAtT = THREE.MathUtils.lerp(
          parentLimb.radiusStart,
          parentLimb.radiusEnd,
          Math.pow(parentT, 0.85)
        );
        // Socket Snapping: anchor branch core inside parent axis with perpendicular bark exit point
        scaledPoints = buildSmoothBranchSocketPoints(
          parentLimb.curve,
          parentT,
          parentRAtT,
          scaledPoints
        );

        // Register socket on parent limb so parent wood bulges organically around the emerging branch
        const coreOrigin = scaledPoints[0];
        const barkExit = scaledPoints[1] || coreOrigin.clone().add(new THREE.Vector3(1, 0, 0));
        const exitDir = new THREE.Vector3().subVectors(barkExit, coreOrigin);
        if (exitDir.lengthSq() > 1e-6) {
          exitDir.normalize();
          const list = childSocketsByParent.get(res.parentId) || [];
          list.push({ t: parentT, dir: exitDir, radius: scaledRStart });
          childSocketsByParent.set(res.parentId, list);
        }

        // Inherit continuous UV vStart from parent limb (compensating socket embed length so bark aligns right at exit)
        const parentVStart = uvVOffsetByLimb.get(res.parentId) ?? 0;
        const parentLen = Math.max(0.25, parentLimb.curve.getLength());
        const socketLen = scaledPoints.length >= 2 ? scaledPoints[0].distanceTo(scaledPoints[1]) : parentRAtT * 0.92;
        uvVOffsetByLimb.set(res.id, parentVStart + (parentT * parentLen - socketLen * 0.5) * 0.8);
      }
    }

    const scaledCurve = new THREE.CatmullRomCurve3(
      scaledPoints.length >= 2
        ? scaledPoints
        : [scaledPoints[0], scaledPoints[0].clone().add(new THREE.Vector3(0, 0.1, 0))]
    );
    const scaledRes: ResolvedSculptLimb = {
      id: res.id,
      kind: res.kind,
      level: res.level,
      parentId: res.parentId,
      points: scaledPoints,
      curve: scaledCurve,
      radiusStart: scaledRStart,
      radiusEnd: scaledREnd,
    };
    scaledResolvedLimbs.push(scaledRes);
    scaledLimbById.set(res.id, scaledRes);
  });

  // 1. Build sculpted wooden tubes (trunk / branch / twig / drawn roots)
  scaledResolvedLimbs.forEach((scaledRes) => {
    const res = scaledRes;
    const raw = limbMapById.get(res.id);
    if (!raw) return;

    const scaledPoints = scaledRes.points;
    const scaledCurve = scaledRes.curve;
    const scaledRStart = scaledRes.radiusStart;
    const scaledREnd = scaledRes.radiusEnd;

    if (res.kind === 'root') {
      if (!rootsVisible) return;
      const limbRootBark = raw.barkTypeOverride || effRootBark;
      const limbRootSec = raw.secondaryColorOverride || config.trunkSecondaryColor;
      const rootCol = raw.colorOverride || jitterColorHex(config.rootColor, config.rootColorVariation ?? 0.25, rand);
      const segs = Math.max(8, Math.round(12 * lodSegMult));
      const rootGeo = buildRealisticWoodLimbTube(scaledPoints, {
        rStart: scaledRStart * (config.rootThickness || 1.0),
        rEnd: Math.max(0.010, scaledREnd * (config.rootThickness || 1.0)),
        tubularSegs: segs,
        radialSegs: Math.max(5, radialSegBase - 2),
        roughnessAmt: Math.max(config.rootDeformation ?? 0.45, raw.gnarl ?? 0.3),
        colBaseHex: rootCol,
        colSecondaryHex: limbRootSec,
        isTrunk: false,
        hasParentCollar: true,
        isRoot: true,
        rand,
        barkType: limbRootBark,
      });
      pushWoodBucket('Sculpt_Roots', limbRootBark, rootCol, limbRootSec, config.trunkRoughness ?? 0.84, rootGeo);
      return;
    }

    const limbBark: BarkType = raw.barkTypeOverride || effTrunkBark;
    const limbArch: SculptLimbArchetype = inferArchetypeFromLimb(raw, limbBark);
    const limbColorHex = raw.colorOverride || config.trunkColor;
    const limbSecCol = raw.secondaryColorOverride || config.trunkSecondaryColor;
    const baseCol = raw.colorOverride
      ? raw.colorOverride
      : jitterColorHex(config.trunkColor, (config.trunkVariation ?? 0.35) * 0.4, rand);
    const orgTopo = p.organTopology?.enabled ? p.organTopology : undefined;
    const lenMult = !orgTopo
      ? 1.0
      : res.kind === 'trunk'
      ? orgTopo.trunkLengthMult
      : res.kind === 'branch'
      ? orgTopo.branchLengthMult
      : orgTopo.twigLengthMult;
    const radMult = !orgTopo
      ? 1.0
      : res.kind === 'trunk'
      ? orgTopo.trunkRadialMult
      : res.kind === 'branch'
      ? orgTopo.branchRadialMult
      : orgTopo.twigRadialMult;
    const isMegaSculptTrunk = res.kind === 'trunk' && scaledRStart >= 0.55;
    const tubeSegs = Math.max(
      4,
      Math.round(
        (res.kind === 'trunk'
          ? Math.max(isMegaSculptTrunk ? 26 : 12, Math.round((isMegaSculptTrunk ? 28 : 18) * lodSegMult))
          : res.kind === 'branch'
          ? Math.max(8, Math.round(13 * lodSegMult))
          : Math.max(6, Math.round(9 * lodSegMult))) * lenMult
      )
    );
    const rSegs = Math.max(
      5,
      Math.round(
        (res.kind === 'trunk'
          ? Math.max(isMegaSculptTrunk ? (scaledRStart >= 0.9 ? 36 : 26) : 12, radialSegBase)
          : res.kind === 'branch'
          ? Math.max(10, radialSegBase - 1)
          : Math.max(8, radialSegBase - 2)) * radMult
      )
    );

    const isTrunk = res.kind === 'trunk';
    const hasParentCollar = Boolean(res.parentId && !isTrunk);
    const parentScaledLimb = res.parentId ? scaledLimbById.get(res.parentId) : undefined;
    const clampedParentT = THREE.MathUtils.clamp(raw.parentT ?? 0.5, 0.04, 0.96);
    const parentRadiusAtFork = parentScaledLimb
      ? THREE.MathUtils.lerp(
          parentScaledLimb.radiusStart,
          parentScaledLimb.radiusEnd,
          Math.pow(clampedParentT, 0.85)
        )
      : undefined;
    const parentWeld: ParentWeldInfo | undefined =
      hasParentCollar && parentScaledLimb && parentRadiusAtFork !== undefined
        ? {
            center: parentScaledLimb.curve.getPointAt(clampedParentT).clone(),
            axis: parentScaledLimb.curve.getTangentAt(clampedParentT).clone().normalize(),
            radius: parentRadiusAtFork,
          }
        : undefined;

    // Collect manual & automatic wood knots for this limb
    const limbKnots: WoodKnotSpec[] = [];
    if (config.knots?.manualKnots && config.knots.manualKnots.length > 0) {
      for (const mk of config.knots.manualKnots) {
        if (mk.limbId === res.id) {
          limbKnots.push({
            t: mk.t,
            angleRad: mk.angleRad,
            radius: mk.radius * radiusScale,
            depth: mk.depth,
            type: mk.type ?? config.knots.knotType,
            stubLength: (mk.stubLength ?? config.knots.stubLength ?? 0.45) * radiusScale,
          });
        }
      }
    }

    if (config.knots?.enabled && (config.knots.density ?? 0.45) > 0.05) {
      const knotSizeScale = (config.knots.size ?? 0.85) * radiusScale;
      const knotHoleDepth = config.knots.holeDepth ?? 0.65;
      const density = config.knots.density ?? 0.45;

      if (isTrunk) {
        const maxAutoTrunkKnots = Math.max(1, Math.round(3 * density));
        for (let k = 0; k < maxAutoTrunkKnots; k++) {
          const kt = THREE.MathUtils.clamp(
            0.24 + (k / (maxAutoTrunkKnots + 0.4)) * 0.55 + (rand() - 0.5) * 0.08,
            0.15,
            0.85
          );
          const kAngle = (k * 2.39996 + rand() * 0.6) % (Math.PI * 2);
          const kRad = (0.75 + rand() * 0.35) * knotSizeScale;
          const kDepth = (0.55 + rand() * 0.35) * knotHoleDepth;
          const autoType: 'callus_scar' | 'branch_stub' | 'hollow_cavity' =
            kDepth > 0.72 ? 'hollow_cavity' : (k % 2 === 1 ? 'branch_stub' : 'callus_scar');
          limbKnots.push({
            t: kt,
            angleRad: kAngle,
            radius: kRad,
            depth: kDepth,
            type: autoType,
            stubLength: (config.knots.stubLength ?? 0.45) * radiusScale,
          });
        }
      } else if (res.kind === 'branch' && density > 0.25) {
        if (rand() < density * 0.7) {
          const kt = THREE.MathUtils.clamp(0.18 + rand() * 0.5, 0.15, 0.8);
          const kAngle = rand() * Math.PI * 2;
          const kRad = (0.45 + rand() * 0.3) * knotSizeScale;
          const kDepth = (0.4 + rand() * 0.35) * knotHoleDepth;
          limbKnots.push({
            t: kt,
            angleRad: kAngle,
            radius: kRad,
            depth: kDepth,
            type: config.knots.knotType ?? 'callus_scar',
            stubLength: (config.knots.stubLength ?? 0.35) * radiusScale,
          });
        }
      }
    }

    if (res.kind === 'trunk' && rootsVisible && effRootCount > 0) {
      const cfgRootStyle = config.rootStyle || 'auto';
      const resolvedRootStyle: Exclude<SculptRootStyle, 'auto'> | null =
        cfgRootStyle !== 'auto'
          ? cfgRootStyle
          : limbArch === 'palm'
          ? 'palm_fibrous'
          : limbArch === 'bamboo' || limbArch === 'cactus'
          ? null
          : 'buttress_wood';
      if (resolvedRootStyle) {
        trunkRootStyleByTrunkId.set(res.id, resolvedRootStyle);
        if (resolvedRootStyle === 'buttress_wood') {
          rootSpecsByTrunkId.set(
            res.id,
            createSynchronizedRootSpecs(
              Math.max(1, Math.min(12, Math.round(effRootCount))),
              scaledRStart,
              THREE.MathUtils.clamp(effRootLenMult, 0.35, 3.5),
              rand
            )
          );
        }
      }
    }

    const tubeGeo = buildRealisticWoodLimbTube(scaledPoints, {
      rStart: scaledRStart,
      rEnd: scaledREnd,
      tubularSegs: limbArch === 'palm' || limbArch === 'bamboo' ? Math.max(24, tubeSegs) : tubeSegs,
      radialSegs: limbArch === 'cactus' ? Math.max(20, rSegs) : rSegs,
      roughnessAmt: config.trunkRoughness ?? 0.84,
      colBaseHex: baseCol,
      colSecondaryHex: limbSecCol,
      isTrunk,
      hasParentCollar,
      isTipFork: hasParentCollar && clampedParentT >= 0.88,
      maxParentRadius: parentRadiusAtFork,
      parentWeld,
      hasChildrenAtTip: hasTipChildMap.has(res.id),
      emitWeldMask: true,
      rand,
      knots: limbArch === 'palm' || limbArch === 'bamboo' || limbArch === 'cactus' ? [] : limbKnots,
      childSockets: childSocketsByParent.get(res.id),
      uvVOffset: uvVOffsetByLimb.get(res.id) ?? 0,
      barkType: limbBark,
      limbArchetype: limbArch,
      veteranTrunk: limbArch === 'palm' || limbArch === 'bamboo' ? undefined : config.veteranTrunk,
      radiusProfileCurve:
        isTrunk && p.speedTreeCurves?.enabled ? p.speedTreeCurves.trunkRadiusProfile : undefined,
      basalFlareBoost:
        isTrunk && p.speedTreeCurves?.enabled ? (p.speedTreeCurves.basalFlareBoost ?? 0) : 0,
      curvatureOptimization: orgTopo?.curvatureOptimization ?? 0,
      surfaceSculptStamps: config.surfaceSculptStamps?.filter((s) => s.limbId === res.id),
      detailZones: config.detailZones?.filter((z) => z.limbId === res.id),
      preserveSculptInLod: config.preserveSculptInLod ?? true,
      rootButtressSpecs: isTrunk ? rootSpecsByTrunkId.get(res.id) : undefined,
      baseContour: isTrunk ? raw.baseContour : undefined,
    });
    pushWoodBucket('Trunk_And_Branches', limbBark, limbColorHex, limbSecCol, config.trunkRoughness ?? 0.84, tubeGeo);

    // Build true 3D high-relief botanical wood knots & veteran structures
    const extraWoodMeshes =
      limbArch === 'palm' || limbArch === 'bamboo' || limbArch === 'cactus'
        ? []
        : buildSculptedWoodKnotAndVeterancyMeshes(
            scaledRes,
            raw,
            limbKnots,
            config,
            lod,
            rand,
            isTrunk
              ? {
                  radiusProfileCurve: p.speedTreeCurves?.enabled ? p.speedTreeCurves.trunkRadiusProfile : undefined,
                  basalFlareBoost: p.speedTreeCurves?.enabled ? (p.speedTreeCurves.basalFlareBoost ?? 0) : 0,
                  hasSyncButtresses: Boolean(rootSpecsByTrunkId.get(res.id)?.length),
                }
              : undefined
          );
    extraWoodMeshes.forEach((em) =>
      pushWoodBucket('Trunk_And_Branches', limbBark, limbColorHex, limbSecCol, config.trunkRoughness ?? 0.84, em)
    );

    // Automatic crown twigs fan: Every terminal branch without children splits into fine leafy twigs
    const isTerminalLimb = !hasChildMap.has(res.id) && res.kind !== 'trunk';
    const subTwigDensity = THREE.MathUtils.clamp(config.autoSubTwigsDensity ?? 0.65, 0, 1);
    const allowAutoSubTwigs =
      limbArch !== 'palm' &&
      limbArch !== 'cactus' &&
      ((subTwigDensity > 0.05 && res.kind === 'branch') || isTerminalLimb);

    if (allowAutoSubTwigs) {
      const subCount = isTerminalLimb ? 3 : Math.max(2, Math.round(4 * subTwigDensity));
      const windRad = ((config.windDirectionDeg ?? 30) * Math.PI) / 180;
      const windBend = THREE.MathUtils.clamp(config.windStaticBend ?? 0, -1.0, 1.5);
      for (let st = 0; st < subCount; st++) {
        const ptT = THREE.MathUtils.lerp(
          isTerminalLimb ? 0.72 : 0.45,
          0.96,
          subCount > 1 ? st / (subCount - 1) : 0.8
        );
        const origin = scaledCurve.getPointAt(ptT);
        const tangent = scaledCurve.getTangentAt(ptT).normalize();
        const yaw = st * 2.39996 + rand() * 0.4;
        const sideDir = new THREE.Vector3(
          Math.cos(yaw) * 0.78 + tangent.x * 0.42,
          0.38 - (config.gravityStrength || 0) * 0.25 + (rand() - 0.5) * 0.15,
          Math.sin(yaw) * 0.78 + tangent.z * 0.42
        ).normalize();
        const len = Math.max(0.35, scaledCurve.getLength() * (isTerminalLimb ? 0.38 : 0.32));
        const mid = origin.clone().addScaledVector(sideDir, len * 0.52);
        mid.y -= (config.gravityStrength || 0) * len * 0.12;
        mid.x += Math.cos(windRad) * windBend * len * 0.15;
        mid.z += Math.sin(windRad) * windBend * len * 0.15;

        const tip = origin.clone().addScaledVector(sideDir, len);
        tip.y -= (config.gravityStrength || 0) * len * 0.28;
        tip.x += Math.cos(windRad) * windBend * len * 0.35;
        tip.z += Math.sin(windRad) * windBend * len * 0.35;

        const rSub0 = Math.max(0.012, THREE.MathUtils.lerp(scaledRStart, scaledREnd, ptT) * 0.48);
        const rSub1 = Math.max(0.008, rSub0 * 0.38);

        const subGeo = buildRealisticWoodLimbTube([origin, mid, tip], {
          rStart: rSub0,
          rEnd: rSub1,
          tubularSegs: 6,
          radialSegs: Math.max(4, radialSegBase - 3),
          roughnessAmt: (config.trunkRoughness ?? 0.84) * 0.5,
          colBaseHex: baseCol,
          colSecondaryHex: limbSecCol,
          isTrunk: false,
          hasParentCollar: true,
          rand,
          barkType: limbBark,
        });
        pushWoodBucket('Trunk_And_Branches', limbBark, limbColorHex, limbSecCol, config.trunkRoughness ?? 0.84, subGeo);

        const syntheticTwigNode: SculptLimbNode = {
          ...raw,
          id: `${res.id}_autotwig_${st}`,
          level: Math.max(2, (raw.level ?? 0) + 1),
          kind: 'twig',
        };
        const subDir = tip.clone().sub(mid).normalize();
        allAnchors.push({
          pos: tip,
          tangent: subDir,
          normal: new THREE.Vector3(0, 1, 0),
          level: syntheticTwigNode.level,
          isTip: true,
          limb: syntheticTwigNode,
          radius: rSub1,
          t: 1.0,
        });
        allAnchors.push({
          pos: mid,
          tangent: subDir,
          normal: new THREE.Vector3(0, 1, 0),
          level: syntheticTwigNode.level,
          isTip: false,
          limb: syntheticTwigNode,
          radius: rSub0,
          t: 0.5,
        });
        canopyNodes.push({
          position: tip.clone(),
          radius: Math.max(0.35, len * 0.75 * (config.leaves.scale || 1) * effLeafScale),
          direction: subDir.clone(),
        });
      }
    }

    // Palm trunks get fibrous crown heart collar + 16 arched 3D crown fronds radiating from apex
    const lenM = Math.max(0.3, scaledCurve.getLength());
    if (res.kind === 'trunk' && limbArch === 'palm' && !hasChildMap.has(res.id)) {
      const palmApexPos = scaledCurve.getPointAt(1.0);
      const palmApexTan = scaledCurve.getTangentAt(1.0).normalize();

      const heartGeo = buildSculptPalmCrownHeart(palmApexPos, palmApexTan, scaledREnd, rand);
      pushWoodBucket('Trunk_And_Branches', limbBark, limbColorHex, limbSecCol, config.trunkRoughness ?? 0.84, heartGeo);

      const palmLeafShape: SculptLeafShape =
        raw.leafShapeOverride ||
        (config.leaves.shape.startsWith('palm_') ? config.leaves.shape : 'palm_pinnate_coconut');
      const isTravelers = palmLeafShape === 'palm_travelers_ravenala';
      const frondFanCount = isTravelers ? 10 : 16;

      for (let pf = 0; pf < frondFanCount; pf++) {
        const tierFrac = pf / frondFanCount; // 0 = upper young crown -> 1 = lower mature outer fronds
        const yaw = isTravelers
          ? (pf % 2 === 0 ? 0 : Math.PI) + (rand() - 0.5) * 0.06
          : pf * 2.39996323 + (rand() - 0.5) * 0.18;
        const elev = isTravelers
          ? 0.25 + (Math.floor(pf / 2) / Math.max(1, Math.ceil(frondFanCount / 2))) * 1.1
          : tierFrac < 0.35
          ? 0.62 + (rand() - 0.5) * 0.14
          : tierFrac < 0.75
          ? 0.16 + (rand() - 0.5) * 0.14
          : -0.18 + (rand() - 0.5) * 0.10;
        const horiz = Math.cos(elev);
        const frondDir = new THREE.Vector3(
          Math.cos(yaw) * horiz,
          Math.sin(elev),
          Math.sin(yaw) * horiz
        ).normalize();
        const anchorLift = scaledREnd * (0.45 + (1 - tierFrac) * 0.85);
        const syntheticPalmFrond: SculptLimbNode = {
          ...raw,
          id: `${res.id}_palm_crown_${pf}`,
          level: 2,
          kind: 'twig',
          leafShapeOverride: palmLeafShape,
        };
        allAnchors.push({
          pos: palmApexPos
            .clone()
            .addScaledVector(palmApexTan, anchorLift)
            .add(new THREE.Vector3(Math.cos(yaw) * scaledREnd * 0.22, 0, Math.sin(yaw) * scaledREnd * 0.22)),
          tangent: frondDir,
          normal: new THREE.Vector3(0, 1, 0),
          level: 2,
          isTip: true,
          limb: syntheticPalmFrond,
          t: 1.0,
          radius: Math.max(0.08, scaledREnd * 0.85),
        });
      }
      canopyNodes.push({
        position: palmApexPos.clone(),
        radius: Math.max(1.2, lenM * 0.38 * (config.leaves.scale || 1) * effLeafScale),
        direction: palmApexTan,
      });
    } else {
      // Collect ornament/foliage attachment points along the drawn limb
      const stepSamples = Math.max(3, Math.min(12, Math.round(lenM * (res.kind === 'trunk' ? 2.2 : 4.2))));
      const upVec = new THREE.Vector3(0, 1, 0);
      for (let s = 1; s <= stepSamples; s++) {
        const t = s / stepSamples;
        const pos = scaledCurve.getPointAt(t);
        const tan = scaledCurve.getTangentAt(t).normalize();
        const nrm = new THREE.Vector3().crossVectors(tan, upVec);
        if (nrm.lengthSq() < 1e-4) nrm.set(1, 0, 0);
        else nrm.normalize();
        const isTip = s === stepSamples;
        allAnchors.push({
          pos,
          tangent: tan,
          normal: nrm,
          level: res.level,
          isTip,
          limb: raw,
          t,
          radius: THREE.MathUtils.lerp(scaledRStart, scaledREnd, t),
        });
        if (isTip) {
          canopyNodes.push({
            position: pos.clone(),
            radius: Math.max(0.32, lenM * 0.28 * (config.leaves.scale || 1) * effLeafScale),
            direction: tan.clone(),
          });
        }
      }
    }
  });

  // 2. SpeedTree Synchronized Buttress, Fibrous Palm Root-Bole, or Aerial Stilt Arch Roots
  if (rootsVisible && effRootCount > 0) {
    const trunks = scaledResolvedLimbs.filter((l) => l.kind === 'trunk');
    const thickScale = THREE.MathUtils.clamp(effRootThickMult, 0.35, 2.5);
    const rootDef = THREE.MathUtils.clamp(config.rootDeformation ?? 0.45, 0.05, 1.0);
    // Roots need enough radial rings to resolve the 5 longitudinal cords (not a 6-sided prism).
    const rootRadialSegs = Math.min(16, Math.max(12, radialSegBase + 4));
    const rootTubularSegs = Math.min(18, Math.max(12, Math.round(12 * lodSegMult)));

    trunks.forEach((tr) => {
      const style = trunkRootStyleByTrunkId.get(tr.id);
      if (!style) return;
      const rawTr = limbMapById.get(tr.id);
      const trRootBark: BarkType = rawTr?.barkTypeOverride || effRootBark;
      const trRootColBase: string = rawTr?.colorOverride || config.rootColor;
      const trSecCol: string = rawTr?.secondaryColorOverride || config.trunkSecondaryColor;
      const basePt = tr.curve.getPointAt(0);

      if (style === 'palm_fibrous') {
        const palmRootGeo = buildSculptPalmFibrousRootBole(basePt, tr.radiusStart, rand, {
          countMult: Math.max(0.45, effRootCount / 5) * lodSegMult,
          lenMult: THREE.MathUtils.clamp(effRootLenMult, 0.4, 2.5),
          thickMult: thickScale,
          baseHex: trRootColBase,
          tipHex: trSecCol,
        });
        pushWoodBucket('Sculpt_Roots', 'fibrous_redwood', trRootColBase, trSecCol, 0.88, palmRootGeo);
        return;
      }

      if (style === 'stilt_arch') {
        const stiltRoots = buildSculptStiltArchRoots(tr.curve, tr.radiusStart, rand, {
          count: effRootCount,
          lenMult: effRootLenMult,
          thickMult: thickScale,
          colBaseHex: trRootColBase,
          colSecondaryHex: trSecCol,
          barkType: trRootBark,
        });
        stiltRoots.forEach((sg) =>
          pushWoodBucket('Sculpt_Roots', trRootBark, trRootColBase, trSecCol, config.trunkRoughness ?? 0.84, sg)
        );
        return;
      }

      const specs = rootSpecsByTrunkId.get(tr.id);
      if (!specs || specs.length === 0) return;
      const weldedRoots = buildWeldedRootExtensions(
        basePt,
        tr.radiusStart,
        specs,
        (pts, tubeOpts) => {
          const rCol = jitterColorHex(trRootColBase, config.rootColorVariation ?? 0.28, rand);
          return buildRealisticWoodLimbTube(pts, {
            ...tubeOpts,
            colBaseHex: rCol,
            colSecondaryHex: trSecCol,
            barkType: trRootBark,
          });
        },
        rand,
        thickScale,
        0,
        rootTubularSegs,
        rootRadialSegs,
        {
          colBaseHex: trRootColBase,
          colSecondaryHex: trSecCol,
          roughnessAmt: rootDef,
          barkType: trRootBark,
        }
      );
      weldedRoots.forEach((rg) =>
        pushWoodBucket('Sculpt_Roots', trRootBark, trRootColBase, trSecCol, config.trunkRoughness ?? 0.84, rg)
      );
    });
  }

  // Helper to filter anchors by layer level, branch toggle, and soft cap for smooth 60fps performance
  const selectAnchorsForLayer = (
    layerKey: 'allowLeaves' | 'allowFlowers' | 'allowSeeds' | 'allowFruits',
    minLevel: number,
    onlyTips: boolean,
    density: number,
    maxInstances: number,
    outerOnly = false
  ): LimbAnchorPoint[] => {
    const isOrnament =
      layerKey === 'allowFlowers' || layerKey === 'allowSeeds' || layerKey === 'allowFruits';

    // 1. Candidate anchor extraction
    let candidates = allAnchors.filter((a) => {
      if (a.limb[layerKey] === false) return false;
      if (onlyTips && !a.isTip) return false;

      if (isOrnament) {
        // Exclude root limbs completely from flowers, fruits, and seeds
        if (a.limb.kind === 'root') return false;
        // Never allow flowers, fruits, or seeds directly on the trunk (level 0)
        if (a.limb.kind === 'trunk' || a.level === 0) return false;
        // On level 1 primary branches, never spawn inside the trunk crotch (t < 0.35)
        if (a.limb.kind === 'branch' && (a.t ?? 0) < 0.35 && !a.isTip) return false;
        return true;
      }

      return a.level >= minLevel;
    });

    if (layerKey === 'allowLeaves') {
      const hasTwigsOrTips = allAnchors.some(
        (a) => a.limb.kind === 'twig' || a.level >= 2 || a.isTip
      );
      if (hasTwigsOrTips) {
        // Direct 90% of foliage to the outer twigs and apical tips, keeping thick bare trunks clear
        const outerLeaves = allAnchors.filter(
          (a) =>
            a.limb.allowLeaves !== false &&
            (a.limb.kind === 'twig' ||
              a.level >= 2 ||
              (a.isTip && a.limb.kind !== 'trunk') ||
              (a.t ?? 0) >= 0.62)
        );
        if (outerLeaves.length > 0) candidates = outerLeaves;
      }
    }

    if (candidates.length === 0) {
      candidates = allAnchors.filter(
        (a) =>
          a.limb[layerKey] !== false &&
          a.limb.kind !== 'root' &&
          (isOrnament ? a.limb.kind !== 'trunk' && a.level > 0 : true)
      );
    }
    if (candidates.length === 0) {
      // Fallback: outer half of non-root limbs
      candidates = allAnchors.filter(
        (a) => a.limb.kind !== 'root' && ((a.t ?? 0) >= 0.4 || a.isTip)
      );
    }
    if (candidates.length === 0) return [];

    // Outer reach: prefer outer half of limbs and fine twigs
    if (outerOnly) {
      const outer = candidates.filter(
        (a) => (a.t ?? 1) >= 0.4 || a.isTip || a.limb.kind === 'twig'
      );
      if (outer.length > 0) candidates = outer;
    }

    // 2. Uniform round-robin distribution across ALL qualifying branches
    // Group candidate anchors per owning branch so every branch receives its fair share
    const groups = new Map<string, LimbAnchorPoint[]>();
    for (const a of candidates) {
      const branchKey = a.limb.id.replace(/_autotwig_\d+$/, '');
      const arr = groups.get(branchKey) || [];
      arr.push(a);
      groups.set(branchKey, arr);
    }

    const groupList = Array.from(groups.values());
    // Shuffle anchors within each limb group
    for (const g of groupList) {
      for (let i = g.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [g[i], g[j]] = [g[j], g[i]];
      }
    }
    // Shuffle the limb groups themselves
    for (let i = groupList.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [groupList[i], groupList[j]] = [groupList[j], groupList[i]];
    }

    const effDensity = THREE.MathUtils.clamp(density * densityFactor, 0.05, 2.5);

    if (isOrnament) {
      // Ensure EVERY branch in the canopy receives balanced ornaments!
      const perBranch = Math.max(1, Math.round(effDensity * 4.2));
      const out: LimbAnchorPoint[] = [];
      for (let pass = 0; pass < perBranch; pass++) {
        for (const g of groupList) {
          if (out.length >= maxInstances) break;
          out.push(g[pass % g.length]);
        }
        if (out.length >= maxInstances) break;
      }
      return out;
    }

    // Interleave across limbs in round-robin sequence: [limb0, limb1, limb2, limb0, limb1...]
    const interleaved: LimbAnchorPoint[] = [];
    const maxLen = groupList.reduce((m, g) => Math.max(m, g.length), 0);
    for (let k = 0; k < maxLen; k++) {
      for (const g of groupList) {
        if (k < g.length) interleaved.push(g[k]);
      }
    }

    const want = Math.max(
      1,
      Math.min(
        maxInstances,
        Math.round(candidates.length * THREE.MathUtils.clamp(effDensity * 0.72, 0.05, 2.0))
      )
    );

    const out: LimbAnchorPoint[] = [];
    for (let i = 0; i < want; i++) {
      out.push(interleaved[i % interleaved.length]);
    }
    return out;
  };

  // Places an ornament on the bark SURFACE at an angle around the limb (not on its axis),
  // with a small slide along the limb so repeated picks never overlap.
  const surfaceAnchorPos = (
    a: LimbAnchorPoint,
    idx: number,
    reach: number
  ): { pos: THREE.Vector3; out: THREE.Vector3; lateral: THREE.Vector3 } => {
    const tan = a.tangent.clone().normalize();
    const ref = Math.abs(tan.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const n1 = new THREE.Vector3().crossVectors(tan, ref).normalize();
    const n2 = new THREE.Vector3().crossVectors(tan, n1).normalize();
    const phi = idx * 2.39996 + (rand() - 0.5) * 1.5;
    const out = n1.multiplyScalar(Math.cos(phi)).addScaledVector(n2, Math.sin(phi)).normalize();
    const lateral = new THREE.Vector3().crossVectors(tan, out).normalize();
    const r = Math.max(0.022, (a.radius ?? 0.04)) * reach;
    const slide = (rand() - 0.5) * 0.16;
    const pos = a.pos.clone().addScaledVector(out, r).addScaledVector(tan, slide);
    return { pos, out, lateral };
  };

  const upAxis = new THREE.Vector3(0, 1, 0);
  const plusZ = new THREE.Vector3(0, 0, 1);
  const downAxis = new THREE.Vector3(0, -1, 0);

  // 3. Independent LEAVES layer (supports per-limb independent foliage shaders & shapes!)
  if (config.leaves.enabled) {
    const lCfg = config.leaves;
    const anchors = selectAnchorsForLayer(
      'allowLeaves',
      lCfg.minBranchLevel ?? 1,
      Boolean(lCfg.onlyOnTips),
      lCfg.density ?? 0.85,
      lod === 'low' ? 380 : lod === 'medium' ? 680 : lod === 'high' ? 1050 : 1500
    );

    const effScale = THREE.MathUtils.clamp((lCfg.scale ?? 0.85) * effLeafScale, 0.15, 4.5) * 0.56;
    const droopW = THREE.MathUtils.clamp((lCfg.gravityDroop ?? 0.12) + (config.gravityStrength || 0) * 0.28, -0.5, 1.2);
    const leafTmplCache = new Map<string, THREE.BufferGeometry[]>();

    anchors.forEach((a, idx) => {
      const lTonal: TonalShaderMode = a.limb.leafTonalModeOverride || lCfg.tonalMode || 'natural_botanical';
      const lShape = a.limb.leafShapeOverride || lCfg.shape;
      const lMain = a.limb.leafColorMainOverride || lCfg.colorMain;
      const lTip = a.limb.leafColorTipOverride || lCfg.colorTip;
      const tmplKey = `${lShape}::${lMain}::${lTip}`;

      let templates = leafTmplCache.get(tmplKey);
      if (!templates) {
        templates = [];
        for (let v = 0; v < 3; v++) {
          if (p.customLeaf && !a.limb.leafShapeOverride) {
            templates.push(buildCustomLeafGeometry(p.customLeaf, 0.72, lod, rand));
          } else {
            const cM = jitterColorHex(lMain, lCfg.variation ?? 0.25, rand);
            const cT = jitterColorHex(lTip, lCfg.variation ?? 0.25, rand);
            templates.push(buildSculptLeafGeometryByShape(lShape, cM, cT, lod, rand));
          }
        }
        leafTmplCache.set(tmplKey, templates);
      }

      const clone = templates[idx % templates.length].clone();
      const isPalmAnchor = a.limb.id.includes('_palm_crown_');
      const ang = idx * 2.399963 + (rand() - 0.5) * 0.45;
      const dir = isPalmAnchor
        ? a.tangent.clone().normalize()
        : new THREE.Vector3(
            Math.cos(ang) * 0.72 + a.tangent.x * 0.35,
            0.35 - droopW * 0.65 + (rand() - 0.5) * 0.25,
            Math.sin(ang) * 0.72 + a.tangent.z * 0.35
          ).normalize();
      const palmRadiusMult = isPalmAnchor ? THREE.MathUtils.clamp((a.radius || 0.14) / 0.14, 0.85, 2.2) : 1.0;
      const sc =
        effScale *
        (isPalmAnchor ? 2.65 * palmRadiusMult : 1.0) *
        (1.0 + (rand() - 0.5) * (lCfg.variation ?? 0.25) * (isPalmAnchor ? 0.2 : 0.55));
      let mat: THREE.Matrix4;
      if (isPalmAnchor) {
        // Explicit world-skyward orthonormal basis so 360-deg fronds arch & droop uniformly under gravity
        const fwd = dir.clone().normalize();
        const right = new THREE.Vector3().crossVectors(upAxis, fwd);
        if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
        else right.normalize();
        const up = new THREE.Vector3().crossVectors(fwd, right).normalize();
        mat = new THREE.Matrix4().makeBasis(right, up, fwd);
      } else {
        const q = new THREE.Quaternion().setFromUnitVectors(plusZ, dir);
        mat = new THREE.Matrix4().makeRotationFromQuaternion(q);
        mat.multiply(new THREE.Matrix4().makeRotationZ((rand() - 0.5) * 0.5));
      }
      mat.scale(new THREE.Vector3(sc, sc, sc));
      const { pos: lPos } = isPalmAnchor ? { pos: a.pos.clone() } : surfaceAnchorPos(a, idx, 1.08);
      mat.setPosition(lPos.x, lPos.y, lPos.z);
      clone.applyMatrix4(mat);
      pushFoliageBucket(
        'Sculpt_Leaves',
        lTonal,
        lMain,
        lTip,
        lCfg.translucency,
        lCfg.glossiness,
        clone
      );
    });
    leafTmplCache.forEach((arr) => arr.forEach((t) => t.dispose()));
  }

  // 4. Independent FLOWERS layer
  if (config.flowers.enabled) {
    const fCfg = config.flowers;
    const tmplCount = 3;
    const flowerTemplates: THREE.BufferGeometry[] = [];
    for (let v = 0; v < tmplCount; v++) {
      const cP = jitterColorHex(fCfg.colorPetal, fCfg.variation ?? 0.25, rand);
      const cC = jitterColorHex(fCfg.colorCenter, fCfg.variation ?? 0.2, rand);
      flowerTemplates.push(
        buildSculptedVineFlower(fCfg.type, cP, cC, config.leaves.colorMain || '#2e7d32', lod, rand)
      );
    }

    const anchors = selectAnchorsForLayer(
      'allowFlowers',
      fCfg.minBranchLevel ?? 1,
      false,
      fCfg.density ?? 0.45,
      lod === 'low' ? 36 : 72,
      true
    );

    const effScale = THREE.MathUtils.clamp((fCfg.scale ?? 0.72) * effLeafScale, 0.15, 4.5) * 0.68;
    const isRaceme = fCfg.type === 'wisteria_raceme' || fCfg.type === 'orchid_cascade';
    const droopW = THREE.MathUtils.clamp((fCfg.gravityDroop ?? 0.1) + (config.gravityStrength || 0) * 0.25, -0.4, 1.2);

    anchors.forEach((a, idx) => {
      const clone = flowerTemplates[idx % flowerTemplates.length].clone();
      const sc = effScale * (1.0 + (rand() - 0.5) * (fCfg.variation ?? 0.2) * 0.45);
      const mat = new THREE.Matrix4();

      // Ensure flowers sit strictly outside the wooden branch with an authentic pedicel stem
      const barkRad = Math.max(0.024, (a.radius ?? 0.04) * 1.45);
      const flowerClearance = Math.max(0.065, sc * 0.26);
      const { pos: attachPt, out: fOut, lateral: fLat } = surfaceAnchorPos(a, idx, 1.0);

      if (isRaceme) {
        const hangPt = attachPt.clone().addScaledVector(fOut, barkRad + 0.04);
        hangPt.y -= 0.02;
        mat.makeRotationY(idx * 2.39996 + rand() * 0.4);
        mat.scale(new THREE.Vector3(sc, sc, sc));
        mat.setPosition(hangPt.x, hangPt.y, hangPt.z);
      } else {
        // Point flower outward from branch surface normal, tilting gently upward toward the light
        const aim = fOut
          .clone()
          .multiplyScalar(0.72)
          .add(new THREE.Vector3(0, 0.65 - droopW * 0.42, 0))
          .normalize();

        const fPos = attachPt.clone().addScaledVector(fOut, barkRad + flowerClearance);
        fPos.addScaledVector(fLat, (rand() - 0.5) * barkRad * 0.4);

        // Slender green botanical pedicel stem connecting the branch bark to the flower
        const pedicelLen = barkRad * 0.4 + flowerClearance;
        const pedGeo = new THREE.CylinderGeometry(0.005 * sc, 0.008 * sc, pedicelLen, 4, 1);
        pedGeo.translate(0, pedicelLen * 0.5, 0);
        const qPed = new THREE.Quaternion().setFromUnitVectors(upAxis, aim);
        const mPed = new THREE.Matrix4().makeRotationFromQuaternion(qPed);
        mPed.setPosition(attachPt.x, attachPt.y, attachPt.z);
        pedGeo.applyMatrix4(mPed);
        const pedStd = ensureStandardAttributes(pedGeo);
        colorizeGeometryGradient(pedStd, '#2e6f21', '#4d7c0f', rand, 0.03);
        trunkGeos.push(pedStd);

        mat.makeRotationFromQuaternion(qPed);
        mat.scale(new THREE.Vector3(sc, sc, sc));
        mat.setPosition(fPos.x, fPos.y, fPos.z);
      }
      clone.applyMatrix4(mat);
      flowerGeos.push(clone);
    });
    flowerTemplates.forEach((t) => t.dispose());
  }

  // 5. Independent SEEDS layer
  if (config.seeds.enabled) {
    const sCfg = config.seeds;
    const tmplCount = 3;
    const seedTemplates: THREE.BufferGeometry[] = [];
    for (let v = 0; v < tmplCount; v++) {
      const cM = jitterColorHex(sCfg.colorMain, sCfg.variation ?? 0.25, rand);
      const cA = jitterColorHex(sCfg.colorAccent, sCfg.variation ?? 0.25, rand);
      seedTemplates.push(buildSculptedSeedPrimitive(sCfg.type, cM, cA, lod, rand));
    }

    const anchors = selectAnchorsForLayer(
      'allowSeeds',
      sCfg.minBranchLevel ?? 1,
      false,
      sCfg.density ?? 0.42,
      lod === 'low' ? 32 : 64,
      true
    );

    const effScale = THREE.MathUtils.clamp((sCfg.scale ?? 0.75) * effLeafScale, 0.15, 4.5) * 0.85;
    const droopW = THREE.MathUtils.clamp(sCfg.gravityDroop ?? 0.48, 0, 1);

    anchors.forEach((a, idx) => {
      const clone = seedTemplates[idx % seedTemplates.length].clone();
      const sc = effScale * (1.0 + (rand() - 0.5) * (sCfg.variation ?? 0.25) * 0.4);
      const barkRad = Math.max(0.024, (a.radius ?? 0.04) * 1.35);
      const { pos: attachPt, out: sOut, lateral: sLat } = surfaceAnchorPos(a, idx, 1.0);

      const aimDown = new THREE.Vector3(
        sOut.x * (1 - droopW) * 0.5 + (rand() - 0.5) * 0.18,
        -0.88,
        sOut.z * (1 - droopW) * 0.5 + (rand() - 0.5) * 0.18
      ).normalize();

      const seedClearance = Math.max(0.04, sc * 0.14);
      const sPos = attachPt.clone().addScaledVector(sOut, barkRad + seedClearance);
      sPos.addScaledVector(sLat, (rand() - 0.5) * barkRad * 0.5);

      const q = new THREE.Quaternion().setFromUnitVectors(downAxis, aimDown);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(q);
      mat.multiply(new THREE.Matrix4().makeRotationY(idx * 2.39996));
      mat.scale(new THREE.Vector3(sc, sc, sc));
      mat.setPosition(sPos.x, sPos.y, sPos.z);
      clone.applyMatrix4(mat);
      seedGeos.push(clone);
    });
    seedTemplates.forEach((t) => t.dispose());
  }

  // 6. Independent FRUITS layer
  if (config.fruits.enabled) {
    const frCfg = config.fruits;
    const tmplCount = 3;
    const fruitTemplates: THREE.BufferGeometry[] = [];
    for (let v = 0; v < tmplCount; v++) {
      const cM = jitterColorHex(frCfg.colorMain, frCfg.variation ?? 0.24, rand);
      const cH = jitterColorHex(frCfg.colorHighlight, frCfg.variation ?? 0.2, rand);
      fruitTemplates.push(buildSculptedFruitPrimitive(frCfg.type, cM, cH, lod, rand));
    }

    const anchors = selectAnchorsForLayer(
      'allowFruits',
      frCfg.minBranchLevel ?? 1,
      false,
      frCfg.density ?? 0.4,
      lod === 'low' ? 24 : 54,
      true
    );

    const effScale = THREE.MathUtils.clamp((frCfg.scale ?? 0.75) * effLeafScale, 0.15, 4.5) * 0.92;
    const hangGrav = THREE.MathUtils.clamp(frCfg.gravityDroop ?? 0.82, 0.1, 1.0);

    anchors.forEach((a, idx) => {
      const clone = fruitTemplates[idx % fruitTemplates.length].clone();
      const sc = effScale * (1.0 + (rand() - 0.5) * (frCfg.variation ?? 0.24) * 0.4);

      const barkRad = Math.max(0.024, (a.radius ?? 0.04) * 1.35);
      const { pos: attachPt, out: frOut, lateral: frLat } = surfaceAnchorPos(a, idx, 1.0);

      // Realistic peduncle drop with organic variation in hanging length
      const peduncleLen = Math.max(0.055, sc * (0.16 + rand() * 0.16));
      const hangSwing = (rand() - 0.5) * 0.22;
      const aimDown = new THREE.Vector3(
        frOut.x * (1.0 - hangGrav) * 0.45 + hangSwing,
        -1.0,
        frOut.z * (1.0 - hangGrav) * 0.45 + hangSwing
      ).normalize();

      const frPos = attachPt.clone().addScaledVector(frOut, barkRad * 0.35 + peduncleLen * 0.35);
      frPos.y -= peduncleLen;
      frPos.addScaledVector(frLat, (rand() - 0.5) * barkRad * 0.6);

      // Realistic slender botanical peduncle stem connecting the bark to the fruit!
      const peduncleGeo = new THREE.CylinderGeometry(0.005 * sc, 0.007 * sc, peduncleLen, 4, 1);
      peduncleGeo.translate(0, -peduncleLen * 0.5, 0);
      const qPed = new THREE.Quaternion().setFromUnitVectors(downAxis, aimDown);
      const mPed = new THREE.Matrix4().makeRotationFromQuaternion(qPed);
      mPed.setPosition(attachPt.x, attachPt.y, attachPt.z);
      peduncleGeo.applyMatrix4(mPed);
      const pStd = ensureStandardAttributes(peduncleGeo);
      colorizeGeometryGradient(pStd, '#3f6212', '#65a30d', rand, 0.03);
      trunkGeos.push(pStd);

      const q = new THREE.Quaternion().setFromUnitVectors(downAxis, aimDown);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(q);
      mat.scale(new THREE.Vector3(sc, sc, sc));
      mat.setPosition(frPos.x, frPos.y, frPos.z);
      clone.applyMatrix4(mat);
      fruitGeos.push(clone);
    });
    fruitTemplates.forEach((t) => t.dispose());
  }

  // Populate remaining flower/seed/fruit buckets when enabled
  if (flowerGeos.length > 0) {
    flowerGeos.forEach((fg) =>
      pushFoliageBucket(
        'Sculpt_Flowers',
        config.flowers.tonalMode,
        config.flowers.colorPetal,
        config.flowers.colorCenter,
        config.flowers.translucency,
        config.flowers.glossiness,
        fg
      )
    );
  }
  if (seedGeos.length > 0) {
    seedGeos.forEach((sg) =>
      pushFoliageBucket(
        'Sculpt_Seeds',
        config.seeds.tonalMode,
        config.seeds.colorMain,
        config.seeds.colorAccent,
        0.04,
        config.seeds.glossiness,
        sg
      )
    );
  }
  if (fruitGeos.length > 0) {
    fruitGeos.forEach((fg) =>
      pushFoliageBucket(
        'Sculpt_Fruits',
        config.fruits.tonalMode,
        config.fruits.colorMain,
        config.fruits.colorHighlight,
        config.fruits.translucency,
        config.fruits.glossiness,
        fg
      )
    );
  }

  return {
    trunkGeos,
    rootGeos,
    leafGeos,
    flowerGeos,
    seedGeos,
    fruitGeos,
    woodBuckets: Array.from(woodBucketsMap.values()),
    foliageBuckets: Array.from(foliageBucketsMap.values()),
    resolvedLimbs: scaledResolvedLimbs,
    canopyNodes,
  };
}

