import * as THREE from 'three';
import { BOTANICAL_DIMENSIONS_M, getMetricLeafScale } from '../utils/metricUnits';

import {
  TreeParams,
  QualitySettings,
  ProceduralBranchNodeInfo,
} from '../types/botany';

import {
  generateFoliageCluster,
  createSucculentBlade,
  FoliageGenOptions,
} from './foliageGenerator';

import {
  generateCactusGeometry,
} from './cactusGenerator';

import {
  generateAlienFloraGeometry,
} from './alienFloraGenerator';

import {
  generateMossFungiGeometry,
} from './mossFungiGenerator';

import {
  generateAquaticGeometry,
} from './aquaticGenerator';

import {
  generateComposedBotanicalGeometry,
} from './composedElementGenerator';

import {
  buildCustomLeafCluster,
  buildCustomLeafGeometry,
} from './customLeafBuilder';

import {
  CanopyNode,
  evaluateCrownEnvelopeRatio,
  generateVolumetricStyleCanopy,
} from './volumetricCanopy';

import {
  applyFreehandSplineDeformation,
  applyPruningAndShadeCulling,
} from './sculptingVineTools';

import {
  buildCleanCutWoodCap,
  buildRealisticWoodLimbTube,
  buildSculptedWoodKnotAndVeterancyMeshes,
  buildWeldedRootExtensions,
  ChildBranchSocket,
  createBlankSculptConfig,
  createSynchronizedRootSpecs,
  generateCustomSculptTreeGeometries,
  GeneratedSculptTreeGeometries,
  ParentWeldInfo,
  ParentWeldUvFrame,
  RootButtressSpec,
  WoodKnotSpec,
} from './sculptTreeBuilder';

import {
  computeEcosystemBaseRadius,
  getEcosystemRockObstacles,
} from './ecosystemBaseGenerator';

import {
  evaluateParametricCurve,
} from '../utils/speedTreeCurves';

import {
  buildCurvedLeafCardGeometry,
} from './leafCardBaker';

import {
  buildModularTwigVariants,
  CanopyLightVoxelGrid,
  computeBendByWeightSteering,
} from './groveSimulation';

import {
  buildCabbageDriedSkirt,
  buildDatePalmCrownCollar,
  buildPalmCrownHeartAndCoconuts,
  buildPalmFibrousRootBole,
} from './tree/palmBuilders';

import {
  LOD_MULTIPLIER,
  applySpatialForcesToMatrix,
  createPRNG,
  createTrunkSegment,
  shiftColorHue,
} from './tree/treeHelpers';

export {
  buildBotanicalMaterials,
} from './tree/botanicalMaterials';

export type { GeneratedTreeResult } from './tree/treeAssembly';
import type { GeneratedTreeResult } from './tree/treeAssembly';
import { assembleGeneratedTree } from './tree/treeAssembly';

export function generateProceduralTree(
  p: TreeParams,
  q: QualitySettings,
  windUniform: { value: number },
  maxAnisotropy = 4
): GeneratedTreeResult {
  const t0 = performance.now();
  const selSeeds = p.selectiveSeeds;
  const effectiveTrunkSeed = selSeeds?.trunkSeed ?? p.seed;
  const effectiveBranchSeed = selSeeds?.branchesSeed ?? p.seed;
  const effectiveFoliageSeed = selSeeds?.foliageSeed ?? p.seed;
  const rand = createPRNG(effectiveTrunkSeed);
  const foliageRand = createPRNG(effectiveFoliageSeed + 1013);
  const hashNodeSeed = (baseSeed: number, nodeId: string): number => {
    let h = (baseSeed | 0) ^ 0x9e3779b9;
    for (let i = 0; i < nodeId.length; i++) {
      h = Math.imul(h ^ nodeId.charCodeAt(i), 0x85ebca6b);
      h = (h ^ (h >>> 13)) | 0;
    }
    return Math.abs(h) % 2147483640 + 1;
  };
  const proceduralBranchNodes: ProceduralBranchNodeInfo[] = [];
  const groveSim = p.groveSim?.enabled ? p.groveSim : undefined;
  const lightGrid = groveSim
    ? new CanopyLightVoxelGrid(Math.max(0.55, (p.height || 6.5) * 0.11))
    : null;
  const densityFactor = q.meshDensity ?? 1.0;
  const lodMult = THREE.MathUtils.clamp(
    LOD_MULTIPLIER[q.polygonLod] * densityFactor,
    0.15,
    2.2
  );
  const radialSegsBase = Math.max(
    3,
    Math.round((p.radialSegments || 10) * lodMult)
  );
  const branchStepsBase = Math.max(
    1,
    Math.round((p.curveSteps || 4) * lodMult)
  );

  const GOLDEN_ANGLE = 2.39996323;
  const hShift = p.hueShift ?? 0;
  const colTrunk = shiftColorHue(p.colorTrunk, hShift);
  const colLeafMain = shiftColorHue(p.colorLeafMain, hShift);
  const colLeafTip = shiftColorHue(p.colorLeafTip, hShift);
  const colFlower = shiftColorHue(p.colorFlower, hShift);

  const trunkGeos: THREE.BufferGeometry[] = [];
  const foliageGeos: THREE.BufferGeometry[] = [];
  const canopyNodes: CanopyNode[] = [];

  const isVolumetricStyle = p.representationStyle !== 'botanical_leaves';
  const hasMetricLeafBounds =
    p.engine === 'sympodial' ||
    p.engine === 'weeping' ||
    p.engine === 'shrub' ||
    p.engine === 'rosette' ||
    p.engine === 'cactus' ||
    p.engine === 'bamboo';
  const metricLeafScale =
    hasMetricLeafBounds ? getMetricLeafScale(p.leafScale, p.height) : p.leafScale;

  const foliageOpts: FoliageGenOptions = {
    foliageType: p.foliageType,
    customElement: p.customElement,
    customLeaf: p.customLeaf,
    scale: metricLeafScale,
    density: p.leafDensity,
    widthRatio: hasMetricLeafBounds ? Math.min(1, p.leafWidthRatio) : p.leafWidthRatio,
    bend: p.leafBend,
    petalOpenness: p.petalOpenness ?? p.customElement?.petalOpenness,
    colorMain: colLeafMain,
    colorTip: colLeafTip,
    colorFlower: colFlower,
    season: p.season,
    lod: q.polygonLod,
    needleLength: THREE.MathUtils.clamp(
      p.needleLength,
      BOTANICAL_DIMENSIONS_M.minLeafLength /
        (metricLeafScale * BOTANICAL_DIMENSIONS_M.coniferNeedleLength),
      Math.min(BOTANICAL_DIMENSIONS_M.maxLeafLength, p.height * 0.12) /
        (metricLeafScale * BOTANICAL_DIMENSIONS_M.coniferNeedleLength)
    ),
    needleDensity: p.needleDensity,
    fascicleCount: p.fascicleCount,
    needleSpreadAngle: p.needleSpreadAngle,
    pineConeDensity: p.pineConeDensity,
    rand: foliageRand,
  };

  // Pre-build reusable botanical foliage cluster archetypes when in botanical_leaves mode
  const clusterVariants: THREE.BufferGeometry[] = [];
  if (
    !isVolumetricStyle &&
    p.foliageType !== 'none' &&
    p.engine !== 'palm' &&
    p.engine !== 'rosette' &&
    p.engine !== 'alien_xenobotany' &&
    p.engine !== 'moss_fungi_rock' &&
    p.engine !== 'aquatic_coral_algae' &&
    p.engine !== 'composed_custom' &&
    p.engine !== 'custom_sculpt'
  ) {
    if (p.leafCardBake?.enabled) {
      // SpeedTree Game LOD: ultra-low-poly 4-6 triangle curved PBR Leaf Cards
      const cardScale = (p.leafScale || 1.0) * (p.leafCardBake.cardScale ?? 1.15);
      const cardTris = p.leafCardBake.cardTriangles ?? 4;
      clusterVariants.push(buildCurvedLeafCardGeometry(cardScale, cardTris));
    } else if (groveSim?.instancedTwigsEnabled && !p.foliageType.startsWith('needles_')) {
      // The Grove Instanced Modular Twigs: pre-assembled curved woody shoot + 8..20 leaves (~150 tris)
      clusterVariants.push(...buildModularTwigVariants(p, groveSim, foliageRand));
    } else {
      const varCount = q.polygonLod === 'low' ? 2 : 3;
      for (let v = 0; v < varCount; v++) {
        const cl = generateFoliageCluster(foliageOpts);
        if (cl) clusterVariants.push(cl);
      }
    }
  }

  const pickCluster = (scaleFactor: number): THREE.BufferGeometry | null => {
    if (clusterVariants.length === 0) return null;
    const idx = Math.floor(foliageRand() * clusterVariants.length);
    const clone = clusterVariants[idx].clone();
    clone.scale(scaleFactor, scaleFactor, scaleFactor);
    return clone;
  };

  const recordCanopyNode = (mat: THREE.Matrix4, radius: number) => {
    const pos = new THREE.Vector3().setFromMatrixPosition(mat);
    const dir = new THREE.Vector3(0, 1, 0)
      .applyMatrix4(new THREE.Matrix4().extractRotation(mat))
      .normalize();
    canopyNodes.push({
      position: pos,
      radius: Math.max(0.25, radius),
      direction: dir,
    });
  };

  const snapAnchorToBodySurface = (
    rawPt: THREE.Vector3,
    rawDir: THREE.Vector3 | null,
    bodyGeos?: THREE.BufferGeometry[],
    liftY = 0
  ): { pos: THREE.Vector3; dir: THREE.Vector3 } => {
    let bestPos = rawPt.clone();
    if (bodyGeos && bodyGeos.length > 0) {
      let bestDistSq = Infinity;
      for (const bg of bodyGeos) {
        const pos = bg.attributes.position;
        if (!pos) continue;
        const stride = Math.max(1, Math.floor(pos.count / 120));
        for (let i = 0; i < pos.count; i += stride) {
          const vx = pos.getX(i);
          const vy = pos.getY(i) + liftY;
          const vz = pos.getZ(i);
          const dSq =
            (vx - rawPt.x) * (vx - rawPt.x) +
            (vy - rawPt.y) * (vy - rawPt.y) +
            (vz - rawPt.z) * (vz - rawPt.z);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestPos.set(vx, vy, vz);
          }
        }
      }
    }
    const radialOut = new THREE.Vector3(bestPos.x, 0, bestPos.z);
    if (radialOut.lengthSq() > 1e-4) {
      radialOut.normalize();
    } else {
      radialOut.set(0, 1, 0);
    }
    const fallbackDir = new THREE.Vector3(
      radialOut.x * 0.55,
      0.84,
      radialOut.z * 0.55
    ).normalize();
    const dir =
      rawDir && rawDir.lengthSq() > 1e-4
        ? rawDir.clone().normalize().lerp(fallbackDir, 0.25).normalize()
        : fallbackDir;
    // Socket slightly into the stem surface so no gap is ever visible
    bestPos.addScaledVector(dir, -0.025);
    return { pos: bestPos, dir };
  };

  const routeDetailGeometriesOrVolumetricNodes = (
    detailGeos: THREE.BufferGeometry[],
    liftY = 0,
    fallbackBodyGeos?: THREE.BufferGeometry[],
    explicitCanopyNodes?: {
      pos: THREE.Vector3;
      dir: THREE.Vector3;
      stemRadius?: number;
      radius?: number;
    }[]
  ) => {
    if (!isVolumetricStyle) {
      if (p.customLeaf && (!p.isolatedPartPreview || p.isolatedPartPreview === 'none')) {
        const anchors: { pos: THREE.Vector3; dir: THREE.Vector3; scaleMult: number }[] = [];
        const maxAnchors = q.polygonLod === 'low' ? 14 : q.polygonLod === 'medium' ? 22 : 30;

        if (explicitCanopyNodes && explicitCanopyNodes.length > 0) {
          const step = Math.max(1, Math.floor(explicitCanopyNodes.length / maxAnchors));
          const isSparsePachycaul = explicitCanopyNodes.length <= 10;
          for (let i = 0; i < explicitCanopyNodes.length && anchors.length < maxAnchors; i += step) {
            const cn = explicitCanopyNodes[i];
            const rawTarget = cn.pos.clone().add(new THREE.Vector3(0, liftY, 0));
            const snapped = snapAnchorToBodySurface(rawTarget, cn.dir, fallbackBodyGeos, liftY);
            anchors.push({ pos: snapped.pos, dir: snapped.dir, scaleMult: 1.05 });

            // For sparse caudex / palm / rosette branch tips, add 2 angled companion rosettes at the same welded tip
            if (isSparsePachycaul && anchors.length + 2 <= maxAnchors) {
              const sideA = new THREE.Vector3(-snapped.dir.z, 0.35, snapped.dir.x).normalize();
              const sideB = new THREE.Vector3(snapped.dir.z, 0.35, -snapped.dir.x).normalize();
              anchors.push({
                pos: snapped.pos.clone(),
                dir: snapped.dir.clone().lerp(sideA, 0.42).normalize(),
                scaleMult: 0.88,
              });
              anchors.push({
                pos: snapped.pos.clone(),
                dir: snapped.dir.clone().lerp(sideB, 0.42).normalize(),
                scaleMult: 0.88,
              });
            }
          }
          detailGeos.forEach((dg) => dg.dispose());
        } else if (detailGeos.length > 0) {
          const step = Math.max(1, Math.floor(detailGeos.length / maxAnchors));
          for (let i = 0; i < detailGeos.length && anchors.length < maxAnchors; i += step) {
            const dg = detailGeos[i];
            dg.computeBoundingSphere();
            if (dg.boundingSphere && Number.isFinite(dg.boundingSphere.center.x)) {
              const rawPt = dg.boundingSphere.center.clone().add(new THREE.Vector3(0, liftY, 0));
              const snapped = snapAnchorToBodySurface(rawPt, null, fallbackBodyGeos, liftY);
              anchors.push({ pos: snapped.pos, dir: snapped.dir, scaleMult: 0.95 });
            }
          }
          detailGeos.forEach((dg) => dg.dispose());
        } else if (fallbackBodyGeos && fallbackBodyGeos.length > 0) {
          for (const bg of fallbackBodyGeos) {
            bg.computeBoundingBox();
            const minY = bg.boundingBox ? bg.boundingBox.min.y : 0;
            const maxY = bg.boundingBox ? bg.boundingBox.max.y : p.height;
            const cutY = minY + (maxY - minY) * 0.55;
            const pos = bg.attributes.position;
            const stride = Math.max(1, Math.floor(pos.count / 16));
            for (let i = 0; i < pos.count && anchors.length < maxAnchors; i += stride) {
              const py = pos.getY(i);
              if (py >= cutY) {
                const rawPt = new THREE.Vector3(pos.getX(i), py + liftY, pos.getZ(i));
                const snapped = snapAnchorToBodySurface(rawPt, null, fallbackBodyGeos, liftY);
                anchors.push({ pos: snapped.pos, dir: snapped.dir, scaleMult: 0.95 });
              }
            }
          }
        }
        if (anchors.length === 0) {
          const snapped = snapAnchorToBodySurface(
            new THREE.Vector3(0, p.height * 0.72 + liftY, 0),
            new THREE.Vector3(0, 1, 0),
            fallbackBodyGeos,
            liftY
          );
          anchors.push({ pos: snapped.pos, dir: snapped.dir, scaleMult: 1.0 });
        }
        const templates = [
          buildCustomLeafCluster(p.customLeaf, p.leafScale * 0.95, p.leafDensity, q.polygonLod, foliageRand),
          buildCustomLeafCluster(p.customLeaf, p.leafScale * 0.88, p.leafDensity, q.polygonLod, foliageRand),
        ];
        const upAxis = new THREE.Vector3(0, 1, 0);
        const alignQuat = new THREE.Quaternion();
        const rotMat = new THREE.Matrix4();
        anchors.forEach((anchor, idx) => {
          const clone = templates[idx % templates.length].clone();
          const sc = (0.84 + foliageRand() * 0.32) * anchor.scaleMult;
          clone.scale(sc, sc, sc);
          clone.rotateY(idx * 2.39996 + foliageRand() * 0.35);
          alignQuat.setFromUnitVectors(upAxis, anchor.dir);
          rotMat.makeRotationFromQuaternion(alignQuat);
          clone.applyMatrix4(rotMat);
          clone.translate(anchor.pos.x, anchor.pos.y, anchor.pos.z);
          foliageGeos.push(clone);
        });
        templates.forEach((t) => t.dispose());
        return;
      }

      detailGeos.forEach((dg) => {
        if (liftY > 0.01) dg.translate(0, liftY, 0);
        foliageGeos.push(dg);
      });
      return;
    }

    const sourceGeos =
      detailGeos.length > 0 ? detailGeos : fallbackBodyGeos || [];
    const cellSize = Math.max(0.38, p.height * 0.14);
    const buckets = new Map<
      string,
      { sumPos: THREE.Vector3; sumRad: number; maxRad: number; count: number }
    >();

    sourceGeos.forEach((dg) => {
      if (liftY > 0.01 && detailGeos.length > 0) dg.translate(0, liftY, 0);
      dg.computeBoundingSphere();
      if (dg.boundingSphere && Number.isFinite(dg.boundingSphere.center.x)) {
        const c = dg.boundingSphere.center;
        const r = Math.max(0.18, dg.boundingSphere.radius);
        const key = `${Math.round(c.x / cellSize)}_${Math.round(c.y / cellSize)}_${Math.round(c.z / cellSize)}`;
        const existing = buckets.get(key);
        if (existing) {
          existing.sumPos.add(c);
          existing.sumRad += r;
          existing.maxRad = Math.max(existing.maxRad, r);
          existing.count++;
        } else {
          buckets.set(key, {
            sumPos: c.clone(),
            sumRad: r,
            maxRad: r,
            count: 1,
          });
        }
      }
      if (detailGeos.length > 0) {
        dg.dispose();
      }
    });

    buckets.forEach((b) => {
      const center = b.sumPos.multiplyScalar(1 / b.count);
      const avgRad = b.sumRad / b.count;
      const clusterBonus = Math.min(0.65, Math.sqrt(b.count) * 0.14);
      const effRad = THREE.MathUtils.clamp(
        Math.max(b.maxRad * 0.85, avgRad + clusterBonus) * (0.75 + p.leafScale * 0.25),
        0.32,
        Math.max(0.85, p.height * 0.28)
      );
      canopyNodes.push({
        position: center,
        radius: effRad,
        direction: new THREE.Vector3(0, 1, 0),
      });
    });

    if (canopyNodes.length === 0) {
      canopyNodes.push({
        position: new THREE.Vector3(0, p.height * 0.68, 0),
        radius: Math.max(0.6, p.height * 0.26 * p.leafScale),
        direction: new THREE.Vector3(0, 1, 0),
      });
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. TRUE DOWNWARD-CURVING BUTTRESS, SURFACE & STILT ROOTS
  //    The trunk starts AT the root collar (trunkStartY) and divides directly
  //    into the roots—so the trunk cylinder NEVER sticks down below the roots!
  // ═══════════════════════════════════════════════════════════════════════════
  const rootCount = Math.round(p.rootCount ?? 5);
  const hasBasalRoots =
    p.showRoots &&
    rootCount > 0 &&
    p.engine !== 'palm' &&
    p.engine !== 'cactus' &&
    p.engine !== 'rosette' &&
    p.engine !== 'bamboo' &&
    p.engine !== 'moss_fungi_rock' &&
    p.engine !== 'aquatic_coral_algae' &&
    p.engine !== 'composed_custom' &&
    p.engine !== 'custom_sculpt';

  const rootArchMult = p.rootArch ?? 0.35;
  const collarY = hasBasalRoots
    ? Math.max(0.14, p.radius * (0.28 + rootArchMult * 1.15))
    : 0;
  // SpeedTree Synchronized Buttresses: sink trunk base cleanly underground (y = -0.15) so NO flat rim/disc
  // ever shows above the grass, and flare directly into star-fluted buttress ribs aligned 1:1 with welded roots!
  const trunkStartY = hasBasalRoots ? -0.15 : 0;

  // Tree Aging / Veteranization System: unify p.aging (Anatomía) & p.sculptTree.veteranTrunk (Modelar 3D)
  const vt = p.sculptTree?.veteranTrunk;
  const vtAge = vt ? THREE.MathUtils.clamp(vt.treeAge ?? 0, 0, 1) : 0;
  const agingLevel = Math.max(
    p.aging?.enabled ? THREE.MathUtils.clamp(p.aging.level ?? 0.55, 0, 1) : 0,
    vtAge
  );
  const agingBrokenRatio = p.aging?.brokenBranchesRatio ?? (vtAge > 0.2 ? 0.65 + vtAge * 0.65 : 1.0);
  const agingKnotsDensity = p.aging?.knotsDensity ?? (vtAge > 0.15 ? 0.8 + vtAge * 0.8 : 1.0);
  const agingDeadwoodRatio = p.aging?.deadwoodTips ?? (vtAge > 0.3 ? 0.7 + vtAge * 0.6 : 1.0);
  const adventitiousRootsAmt = Math.max(
    p.aging?.adventitiousRoots ?? 0,
    vt?.adventitiousRoots ?? 0
  );

  let synchronizedRootSpecs: RootButtressSpec[] | undefined;

  if (
    p.showRoots &&
    rootCount > 0 &&
    p.engine !== 'moss_fungi_rock' &&
    p.engine !== 'aquatic_coral_algae' &&
    p.engine !== 'composed_custom' &&
    p.engine !== 'custom_sculpt'
  ) {
    const multiTrunkCnt = Math.max(1, Math.min(5, Math.round(p.multiTrunkCount ?? 1)));
    const multiBaseScale = 1.0 + Math.min(0.65, (multiTrunkCnt - 1) * 0.22);
    const agingRadBoost = (p.radius || 0.28) > 0.95 ? agingLevel * 0.22 : agingLevel * 0.90;
    const agedBaseRadius = (p.radius || 0.28) * (1.0 + agingRadBoost) * multiBaseScale;
    const agedRootCount = Math.min(16, rootCount + Math.round(agingLevel * 3) + (multiTrunkCnt > 1 ? Math.min(3, multiTrunkCnt) : 0));
    const agedRootSpread = (p.rootLength ?? 1.2) * (1.0 + agingLevel * 0.55);
    const rootThickMult = p.rootThickness ?? 1.0;
    const rootElev = THREE.MathUtils.clamp(p.rootElevation ?? 0.35, 0, 1);
    const rSegs = Math.max(8, radialSegsBase);

    // PRNG aislado exclusivamente para las raíces: cambiar el nº/grosor/extensión de raíces
    // JAMÁS alterará el estado del PRNG principal ni moverá las ramas de la copa.
    const rootRand = createPRNG(((p.seed || 4210) * 1664525 + 1013904223) >>> 0);

    synchronizedRootSpecs = createSynchronizedRootSpecs(
      agedRootCount,
      agedBaseRadius,
      agedRootSpread,
      rootRand
    );

    const isUltraLOD = q.polygonLod === 'ultra';
    const isHighLOD = q.polygonLod === 'high';
    const rootTubularSegs = isUltraLOD ? 24 : isHighLOD ? 20 : 14;
    const rootRadialSegs = isUltraLOD ? 14 : isHighLOD ? 12 : 10;
    const dioramaRadius = computeEcosystemBaseRadius(p, q);
    const rockObstacles = getEcosystemRockObstacles(
      q.ecosystemBase ?? 'auto',
      p,
      q
    );
    const weldedRoots = buildWeldedRootExtensions(
      new THREE.Vector3(0, 0, 0),
      agedBaseRadius,
      synchronizedRootSpecs,
      (pts, tubeOpts) =>
        buildRealisticWoodLimbTube(pts, {
          ...tubeOpts,
          emitWeldMask: true,
          patternScale: p.patternScale,
        }),
      rootRand,
      rootThickMult,
      agingLevel,
      rootTubularSegs,
      rootRadialSegs,
      {
        colBaseHex: colTrunk,
        colSecondaryHex: colTrunk,
        roughnessAmt: (p.barkRoughness ?? 0.8) * 0.45 * (1.0 + agingLevel * 0.65),
        barkType: p.barkType,
        rootElevation: rootElev,
        rockObstacles,
        dioramaRadius,
      }
    );
    trunkGeos.push(...weldedRoots);
  }

  let customSculptRes: GeneratedSculptTreeGeometries | null = null;

  const isPalmEngine = p.engine === 'palm';

  const agingTrunkKnots: WoodKnotSpec[] | undefined =
    !isPalmEngine && agingLevel > 0.22
      ? (() => {
          const count = Math.max(1, Math.min(4, Math.round(agingLevel * 4 * agingKnotsDensity)));
          const list: WoodKnotSpec[] = [];
          for (let k = 0; k < count; k++) {
            const tPos = 0.22 + (k / Math.max(1, count)) * 0.58;
            const ang = k * 2.35 + (rand() - 0.5) * 0.4;
            // Reserve dramatic hollow cavities for Centenario/Milenario (>= 68%); Adulto gets subtle healed scars
            const isCrater = agingLevel >= 0.68 && k % 2 === 1;
            list.push({
              t: tPos,
              angleRad: ang,
              radius: 0.35 + agingLevel * 0.42 + rand() * 0.12,
              depth: isCrater ? 0.58 + agingLevel * 0.32 : 0.24 + agingLevel * 0.22,
              type: isCrater ? 'hollow_cavity' : 'callus_scar',
            });
          }
          return list;
        })()
      : undefined;
  const agingVeteranTrunk =
    !isPalmEngine && (agingLevel > 0.12 || vt)
      ? {
          enabled: true,
          treeAge: agingLevel,
          fissureDepth: vt?.fissureDepth ?? agingLevel * 0.72,
          mossCoverage: vt?.mossCoverage ?? (agingLevel > 0.25 ? (agingLevel - 0.25) * 0.85 : 0),
          lichenCoverage: vt?.lichenCoverage ?? (agingLevel > 0.45 ? (agingLevel - 0.45) * 0.9 : 0),
          hollowTrunkCavity: vt?.hollowTrunkCavity ?? (agingLevel > 0.78 ? (agingLevel - 0.78) * 1.8 : 0),
          barkPeeling: vt?.barkPeeling ?? (agingLevel > 0.55 ? (agingLevel - 0.55) * 0.8 : 0),
          bracketFungi: vt?.bracketFungi ?? (agingLevel > 0.48 ? (agingLevel - 0.48) * 1.4 : 0),
          resinExudation: vt?.resinExudation ?? (agingLevel > 0.35 ? (agingLevel - 0.35) * 0.7 : 0),
          defensiveSpines: vt?.defensiveSpines ?? 0,
          knotsCount: agingTrunkKnots?.length ?? 0,
        }
      : undefined;

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. ENGINE-SPECIFIC GROWTH ALGORITHMS (Including Alien Xenobotany)
  // ═══════════════════════════════════════════════════════════════════════════
  if (p.engine === 'custom_sculpt') {
    const sculptCfg = p.sculptTree || createBlankSculptConfig();
    customSculptRes = generateCustomSculptTreeGeometries(
      sculptCfg,
      p,
      q.polygonLod,
      densityFactor,
      rand
    );
    canopyNodes.push(...customSculptRes.canopyNodes);
    if (isVolumetricStyle) {
      trunkGeos.push(...customSculptRes.trunkGeos, ...customSculptRes.rootGeos);
      routeDetailGeometriesOrVolumetricNodes(
        [
          ...customSculptRes.leafGeos,
          ...customSculptRes.flowerGeos,
          ...customSculptRes.seedGeos,
          ...customSculptRes.fruitGeos,
        ],
        0,
        customSculptRes.trunkGeos
      );
    }
  } else if (p.engine === 'composed_custom') {
    const composedRes = generateComposedBotanicalGeometry(
      {
        ...p,
        colorTrunk: colTrunk,
        colorLeafMain: colLeafMain,
        colorLeafTip: colLeafTip,
        colorFlower: colFlower,
      },
      q.polygonLod,
      densityFactor,
      rand
    );
    trunkGeos.push(...composedRes.bodyGeometries);
    routeDetailGeometriesOrVolumetricNodes(
      composedRes.detailGeometries,
      0,
      composedRes.bodyGeometries,
      composedRes.canopyNodes
    );
  } else if (p.engine === 'moss_fungi_rock') {
    const mossRes = generateMossFungiGeometry(
      {
        ...p,
        colorTrunk: colTrunk,
        colorLeafMain: colLeafMain,
        colorLeafTip: colLeafTip,
        colorFlower: colFlower,
      },
      q.polygonLod,
      densityFactor,
      rand
    );
    trunkGeos.push(...mossRes.bodyGeometries);
    routeDetailGeometriesOrVolumetricNodes(
      mossRes.detailGeometries,
      0,
      mossRes.bodyGeometries
    );
  } else if (p.engine === 'aquatic_coral_algae') {
    const aquaticRes = generateAquaticGeometry(
      {
        ...p,
        colorTrunk: colTrunk,
        colorLeafMain: colLeafMain,
        colorLeafTip: colLeafTip,
        colorFlower: colFlower,
      },
      q.polygonLod,
      densityFactor,
      rand
    );
    trunkGeos.push(...aquaticRes.bodyGeometries);
    routeDetailGeometriesOrVolumetricNodes(
      aquaticRes.detailGeometries,
      0,
      aquaticRes.bodyGeometries
    );
  } else if (p.engine === 'alien_xenobotany') {
    const alienRes = generateAlienFloraGeometry(
      {
        ...p,
        colorTrunk: colTrunk,
        colorLeafMain: colLeafMain,
        colorLeafTip: colLeafTip,
        colorFlower: colFlower,
      },
      q.polygonLod,
      rand,
      densityFactor
    );
    // If basal stilt roots are active, lift the central alien body so it rests atop the root collar
    const alienLiftY = hasBasalRoots ? trunkStartY * 0.85 : 0;
    alienRes.bodyGeometries.forEach((bg) => {
      if (alienLiftY > 0.01) bg.translate(0, alienLiftY, 0);
      trunkGeos.push(bg);
    });
    routeDetailGeometriesOrVolumetricNodes(
      alienRes.detailGeometries,
      alienLiftY,
      alienRes.bodyGeometries
    );
  } else if (p.engine === 'cactus') {
    const cactusRes = generateCactusGeometry(
      {
        ...p,
        colorTrunk: colTrunk,
        colorLeafMain: colLeafMain,
        colorLeafTip: colLeafTip,
        colorFlower: colFlower,
      },
      q.polygonLod,
      rand
    );
    trunkGeos.push(...cactusRes.bodyGeometries);
    if (!isVolumetricStyle) {
      foliageGeos.push(...cactusRes.detailGeometries);
      if (p.foliageType !== 'none' && clusterVariants.length > 0) {
        const crown = pickCluster(0.85);
        if (crown) {
          crown.translate(0, p.height, 0);
          foliageGeos.push(crown);
        }
      }
    } else {
      routeDetailGeometriesOrVolumetricNodes(
        cactusRes.detailGeometries,
        0,
        cactusRes.bodyGeometries
      );
    }
  } else if (p.engine === 'rosette') {
    const rosetteBlades: THREE.BufferGeometry[] = [];
    const layers = 4;
    const perLayer = Math.max(6, 5 + p.leafDensity * 2);
    for (let layer = 0; layer < layers; layer++) {
      const lt = layer / (layers - 1);
      const startY = p.height * 0.08 * lt;
      const tilt = 1.25 - lt * 0.85;
      for (let i = 0; i < perLayer; i++) {
        const yaw = (i / perLayer) * Math.PI * 2 + layer * 0.45 + (rand() - 0.5) * 0.15;
        const bladeLen =
          p.height * (0.65 + rand() * 0.25) * (1 - lt * 0.28) * (p.leafScale * 0.75);
        const bladeW = p.radius * 0.65 * (1 - lt * 0.2);

        const blade = p.customLeaf
          ? buildCustomLeafGeometry(p.customLeaf, bladeLen, q.polygonLod, rand)
          : p.foliageType === 'succulent_rosette'
          ? createSucculentBlade(bladeLen, bladeW, colLeafMain, colLeafTip, rand)
          : generateFoliageCluster({ ...foliageOpts, scale: bladeLen * 0.6 });

        if (blade) {
          const m = new THREE.Matrix4().makeTranslation(0, startY, 0);
          m.multiply(new THREE.Matrix4().makeRotationY(yaw));
          m.multiply(new THREE.Matrix4().makeRotationX(tilt));
          blade.applyMatrix4(m);
          rosetteBlades.push(blade);
        }
      }
    }
    routeDetailGeometriesOrVolumetricNodes(rosetteBlades, 0);
  } else if (p.engine === 'bamboo') {
    const culmCount = Math.max(1, Math.round(p.multiTrunkCount ?? 9));
    for (let c = 0; c < culmCount; c++) {
      const dist = c === 0 ? 0 : 0.28 + rand() * 0.95;
      const ang = (c / culmCount) * Math.PI * 2 + rand() * 0.4;
      const mat = new THREE.Matrix4().makeTranslation(
        Math.cos(ang) * dist,
        0,
        Math.sin(ang) * dist
      );
      mat.multiply(new THREE.Matrix4().makeRotationZ((rand() - 0.5) * 0.12));
      mat.multiply(new THREE.Matrix4().makeRotationX((rand() - 0.5) * 0.12));

      const culmH = p.height * (0.72 + rand() * 0.35);
      const nodes = p.levels + 4;
      const internodeLen = culmH / nodes;
      let rad = p.radius * (0.78 + rand() * 0.3);

      for (let n = 0; n < nodes; n++) {
        const nextRad = rad * Math.pow(p.taper, 0.35);
        const seg = createTrunkSegment(
          rad,
          nextRad,
          internodeLen,
          radialSegsBase,
          colTrunk,
          0,
          true,
          rand
        );
        seg.applyMatrix4(mat);
        trunkGeos.push(seg);

        mat.multiply(new THREE.Matrix4().makeTranslation(0, internodeLen, 0));
        mat.multiply(new THREE.Matrix4().makeRotationZ((rand() - 0.5) * p.noise * 0.18));

        if (n >= Math.floor(nodes * 0.35)) {
          recordCanopyNode(mat, p.leafScale * 0.65);
          if (!isVolumetricStyle) {
            const sprayCount = n >= nodes - 2 ? 2 : 1;
            for (let sp = 0; sp < sprayCount; sp++) {
              const leaves = pickCluster(0.65 + (n / nodes) * 0.35);
              if (leaves) {
                const lm = mat.clone();
                lm.multiply(new THREE.Matrix4().makeRotationY((n + sp) * GOLDEN_ANGLE));
                lm.multiply(new THREE.Matrix4().makeRotationZ(0.65));
                leaves.applyMatrix4(lm);
                foliageGeos.push(leaves);
              }
            }
          }
        }
        rad = nextRad;
      }
    }
  } else if (p.engine === 'palm') {
    const presetKey = (p.presetId || '').toLowerCase();
    const isTravelersPalm =
      presetKey.includes('ravenala') || presetKey.includes('traveler') || presetKey.includes('viajero');
    const isMountainCabbage =
      presetKey.includes('mountain_cabbage') || presetKey.includes('cordyline');
    const isDatePalm =
      presetKey.includes('palm_date') ||
      presetKey.includes('phoenix') ||
      presetKey.includes('dactylifera') ||
      presetKey.includes('datilera') ||
      presetKey.includes('pygmy');
    const isPygmyDate = presetKey.includes('pygmy') || presetKey.includes('roebelenii');
    const isQueenPalm =
      presetKey.includes('palm_queen') || presetKey.includes('syagrus') || presetKey.includes('roystonea');
    const isCoralFanPalm =
      presetKey.includes('fan_blossom') || presetKey.includes('pritchardia');
    const isWashingtonia = presetKey.includes('washingtonia');

    if (isMountainCabbage) {
      const stemCount = 6;
      const effHeight = Math.max(1.8, p.height * (0.85 + agingLevel * 0.35));
      for (let s = 0; s < stemCount; s++) {
        const isCenter = s === 0;
        const yaw = (s / Math.max(1, stemCount - 1)) * Math.PI * 2 + (rand() - 0.5) * 0.35;
        const leanDir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).normalize();
        const hFactor = isCenter ? 1.0 : 0.64 + (s % 3) * 0.12 + rand() * 0.08;
        const stemH = effHeight * hFactor;
        const stemR = Math.max(0.055, p.radius * (0.52 + (isCenter ? 0.12 : 0)) * (0.9 + rand() * 0.18));
        const maxLean = isCenter
          ? 0.08 + (p.noise ?? 0.35) * 0.15
          : 0.24 + (p.noise ?? 0.35) * 0.38 + (s % 2) * 0.08;

        const segs = 20;
        const stemPts: THREE.Vector3[] = [];
        const stemRadii: number[] = [];
        const baseOffset = isCenter
          ? new THREE.Vector3(0, -0.06, 0)
          : new THREE.Vector3(leanDir.x * stemR * 1.4, -0.06, leanDir.z * stemR * 1.4);
        const curPos = baseOffset.clone();
        const curDir = new THREE.Vector3(0, 1, 0);
        const stepH = stemH / segs;

        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          stemPts.push(curPos.clone());
          stemRadii.push(Math.max(0.035, stemR * (1.0 - t * (1 - Math.max(0.45, p.taper)))));
          if (i < segs) {
            const pitch = maxLean * THREE.MathUtils.smoothstep(t, 0.0, 0.25) * (1.0 - t * 0.25);
            curDir.set(leanDir.x * Math.sin(pitch), Math.cos(pitch), leanDir.z * Math.sin(pitch)).normalize();
            curPos.addScaledVector(curDir, stepH);
          }
        }

        const stemGeo = buildRealisticWoodLimbTube(stemPts, {
          rStart: stemRadii[0],
          rEnd: stemRadii[stemRadii.length - 1],
          customRadii: stemRadii,
          tubularSegs: segs,
          radialSegs: Math.max(10, radialSegsBase),
          roughnessAmt: 0.12,
          colBaseHex: colTrunk,
          colSecondaryHex: '#4f3b2a',
          isTrunk: true,
          hasParentCollar: false,
          emitWeldMask: true,
          rand,
          barkType: p.barkType,
        });
        trunkGeos.push(stemGeo);

        const topPos = stemPts[stemPts.length - 1];
        const topQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), curDir);
        const crownMat = new THREE.Matrix4().compose(topPos, topQuat, new THREE.Vector3(1, 1, 1));

        // Falda densa de hojas secas pajizas bajo la roseta verde
        const skirtGeo = buildCabbageDriedSkirt(
          stemRadii[stemRadii.length - 1],
          stemH * (0.34 + rand() * 0.08),
          rand
        );
        skirtGeo.applyMatrix4(crownMat);
        trunkGeos.push(skirtGeo);

        const crownScale = p.leafScale * (0.85 + hFactor * 0.22);
        recordCanopyNode(crownMat, crownScale);
        if (!isVolumetricStyle) {
          const crownGeo = generateFoliageCluster({
            ...foliageOpts,
            scale: crownScale,
            isMountainCabbage: true,
          });
          if (crownGeo) {
            crownGeo.applyMatrix4(crownMat);
            foliageGeos.push(crownGeo);
          }
        }
      }
    } else {
    const palmHeightMult = 0.82 + agingLevel * 0.45;
    const effHeight = Math.max(1.2, (p.height - trunkStartY) * palmHeightMult);
    const totalRings = Math.max(48, Math.round(effHeight * 8.0));
    const palmPts: THREE.Vector3[] = [];
    const palmRadii: number[] = [];

    const palmBaseY = -0.16;
    const currPos = new THREE.Vector3(0, palmBaseY, 0);
    const curveDir = p.angle !== undefined ? THREE.MathUtils.degToRad(p.angle) : rand() * Math.PI * 2;
    const leanDir = new THREE.Vector3(Math.cos(curveDir), 0, Math.sin(curveDir)).normalize();
    const curveStrength = THREE.MathUtils.clamp(p.noise ?? 0.42, 0, 1.4);
    const sCurveAmt = THREE.MathUtils.clamp(p.gnarl ?? 0.32, 0, 1);
    const leanScale = isTravelersPalm
      ? 0.12
      : isPygmyDate
      ? 0.65
      : isDatePalm || isWashingtonia || isCoralFanPalm
      ? 0.22
      : isQueenPalm
      ? 0.35
      : 1.0;
    const maxLean = curveStrength * 0.95 * leanScale;
    const currDir = new THREE.Vector3(0, 1, 0);

    const stepH = (effHeight - palmBaseY) / totalRings;

    for (let i = 0; i <= totalRings; i++) {
      const t = i / totalRings;
      palmPts.push(currPos.clone());

      // Conicidad natural: palmera joven más ancha, vieja más alta y esbelta
      const palmRadiusScale = 1.08 - agingLevel * 0.14;
      const baseTaperR = p.radius * palmRadiusScale * Math.pow(Math.max(0.32, p.taper), t);

      // Cuello radicular oscuro con leve retracción en [0.00 .. 0.22m] + ensanchamiento basal sutil (sin globo exagerado)
      const yWorld = currPos.y;
      const bulbCenterY = Math.max(0.32, p.radius * 1.45);
      const bulbWidthY = Math.max(0.24, p.radius * 1.15);
      const bulbRound =
        Math.exp(-Math.pow((yWorld - bulbCenterY) / bulbWidthY, 2)) * (0.24 + agingLevel * 0.08);
      const neckPinch = yWorld < 0.20 ? (1 - Math.max(0, yWorld) / 0.20) * 0.22 : 0;
      const bulbProfile = Math.max(0.76, 1.0 + bulbRound - neckPinch);

      // Anillos irregulares + leve erosión por edad
      const scarCycle = ((t * effHeight) / 0.17) % 1;
      const scarWave = Math.sin(t * effHeight * 37.0) * 0.018;
      const scarRidge = isTravelersPalm
        ? 1.0
        : 1.0 + (1.0 - scarCycle) * (0.055 + agingLevel * 0.03) + scarWave;

      // Ligero estrechamiento del capitel verde (crownshaft) o engrosamiento en piña (Phoenix)
      const phoenixPineapple =
        isDatePalm && t > 0.78 && t < 0.96
          ? 1.0 + Math.sin(((t - 0.78) / 0.18) * Math.PI) * 0.24
          : 1.0;
      const crownshaftNeck = t > 0.93 && !isTravelersPalm && !isDatePalm ? 0.92 : 1.0;

      palmRadii.push(Math.max(0.035, baseTaperR * bulbProfile * scarRidge * phoenixPineapple * crownshaftNeck));

      if (i < totalRings) {
        // Nace vertical bajo el suelo para asentar el bulbo redondo, y se inclina suavemente en arco / S
        const leanIn = THREE.MathUtils.smoothstep(yWorld, 0.02, 0.55);
        const archOut = Math.pow(Math.max(0, 1.0 - Math.max(0, t - 0.10) / 0.90), 1.35 - sCurveAmt * 0.45);
        const sExtra = sCurveAmt * 0.28 * Math.sin(THREE.MathUtils.clamp((t - 0.08) / 0.45, 0, 1) * Math.PI);
        const pitch = maxLean * leanIn * (archOut + sExtra);
        currDir.set(
          leanDir.x * Math.sin(pitch),
          Math.cos(pitch),
          leanDir.z * Math.sin(pitch)
        ).normalize();
        currPos.addScaledVector(currDir, stepH);
      }
    }

    const palmTrunkGeo = buildRealisticWoodLimbTube(palmPts, {
      rStart: palmRadii[0],
      rEnd: palmRadii[palmRadii.length - 1],
      customRadii: palmRadii,
      tubularSegs: Math.max(48, totalRings),
      radialSegs: Math.max(24, radialSegsBase),
      roughnessAmt: 0.08,
      colBaseHex: colTrunk,
      colSecondaryHex: '#4a3b32',
      isTrunk: true,
      hasParentCollar: false,
      emitWeldMask: true,
      rand,
      barkType: p.barkType,
    });

    // Tintar cuello radicular oscuro (#1c1612) con borde deshilachado irregular, zona basal húmeda (#5e5347), zona alta blanqueada por sol/salitre (#9e968c) y capitel verde
    const posAttr = palmTrunkGeo.attributes.position;
    const colAttr = palmTrunkGeo.attributes.color;
    const cRootBoss = new THREE.Color('#1c1612');
    const cDampBase = new THREE.Color('#5e5347');
    const cSunBleached = new THREE.Color('#9e968c');
    const cCrownshaft = new THREE.Color('#4d7c2a');
    const tmpC = new THREE.Color();

    for (let v = 0; v < posAttr.count; v++) {
      const px = posAttr.getX(v);
      const py = posAttr.getY(v);
      const pz = posAttr.getZ(v);
      const hNorm = THREE.MathUtils.clamp((py - trunkStartY) / effHeight, 0, 1);
      const theta = Math.atan2(pz, px);
      const frayedEdgeY = 0.22 + Math.sin(theta * 11.0) * 0.035;
      tmpC.fromBufferAttribute(colAttr, v);
      if (py < frayedEdgeY) {
        const darkW = Math.min(1, (1 - Math.max(0, py) / frayedEdgeY) * 0.96);
        tmpC.lerp(cRootBoss, darkW);
      } else if (py - trunkStartY < 1.5) {
        const dampW = 1 - THREE.MathUtils.clamp((py - trunkStartY - 0.25) / 1.25, 0, 1);
        tmpC.lerp(cDampBase, dampW * 0.45);
      } else if (hNorm < 0.90 && agingLevel > 0.25) {
        const bleachW = THREE.MathUtils.clamp((hNorm - 0.2) / 0.65, 0, 1) * agingLevel * 0.42;
        tmpC.lerp(cSunBleached, bleachW);
      }
      if (hNorm > 0.92 && !isTravelersPalm) {
        tmpC.lerp(cCrownshaft, ((hNorm - 0.92) / 0.08) * 0.85);
      }
      colAttr.setXYZ(v, tmpC.r, tmpC.g, tmpC.b);
    }
    colAttr.needsUpdate = true;
    trunkGeos.push(palmTrunkGeo);

    // Cepellón de raicillas adventicias fibrosas en el cuello radicular (root boss)
    trunkGeos.push(buildPalmFibrousRootBole(new THREE.Vector3(0, 0, 0), p.radius, rand, agingLevel));

    const topPos = palmPts[palmPts.length - 1];
    const topQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), currDir);
    const crownMat = new THREE.Matrix4().compose(topPos, topQuat, new THREE.Vector3(1, 1, 1));

    // Cogollo fibroso marrón / piña de dátiles rematando el estípite
    if (!isWashingtonia && !isCoralFanPalm) {
      const heartGeo =
        isDatePalm && !isPygmyDate
          ? buildDatePalmCrownCollar(palmRadii[palmRadii.length - 1], rand)
          : buildPalmCrownHeartAndCoconuts(
              palmRadii[palmRadii.length - 1],
              rand,
              isTravelersPalm || isQueenPalm || isPygmyDate
            );
      heartGeo.applyMatrix4(crownMat);
      trunkGeos.push(heartGeo);
    }

    recordCanopyNode(crownMat, p.leafScale * 1.45);
    if (!isVolumetricStyle) {
      const crownGeo = generateFoliageCluster({
        ...foliageOpts,
        scale: p.leafScale * 1.25,
        isTravelersPalm,
        isDatePalm,
        isQueenPalm,
        isCoralFanPalm,
      });
      if (crownGeo) {
        crownGeo.applyMatrix4(crownMat);
        foliageGeos.push(crownGeo);
      }
    }
    }
  } else if (p.engine === 'monopodial') {
    // ═════════════════════════════════════════════════════════════════════════
    // MONOPODIAL CONIFERS (Pines, Firs, Spruces, Giant Sequoia, Cedar, Cypress)
    // Multi-order boughs with horizontal left/right secondary branchlets and
    // 360° volumetric foliage pads clothing the branches & tips!
    // ═════════════════════════════════════════════════════════════════════════
    const orgTopoMono = p.organTopology?.enabled ? p.organTopology : undefined;
    const tierCount = Math.max(
      4,
      Math.min(
        24,
        Math.round((p.levels * 2 + 3) * (orgTopoMono ? orgTopoMono.trunkLengthMult : 1.0))
      )
    );
    const bareBaseRatio = THREE.MathUtils.clamp(p.trunkClearHeight || 0.16, 0.03, 0.62);
    const monoAgedHMult = agingLevel > 0.72 ? 1.0 - (agingLevel - 0.72) * 0.42 : 1.0;
    const totalH = Math.max(1.5, (p.height - trunkStartY) * monoAgedHMult);
    const stepH = totalH / tierCount;
    const branchAngleRad = THREE.MathUtils.degToRad(p.angle);

    const trunkMat = new THREE.Matrix4().makeTranslation(0, trunkStartY, 0);
    const monoTrunkPts: THREE.Vector3[] = [new THREE.Vector3().setFromMatrixPosition(trunkMat)];
    const monoBaseRad = p.radius * (1.0 + agingLevel * 0.90);
    let currRad = monoBaseRad;
    const stCurves = p.speedTreeCurves?.enabled ? p.speedTreeCurves : undefined;
    const spForces = p.spatialForces?.enabled ? p.spatialForces : undefined;

    for (let t = 0; t < tierCount; t++) {
      const heightFrac = t / tierCount;
      const monoBasalBoost =
        stCurves && (stCurves.basalFlareBoost ?? 0) > 0.005 && heightFrac < 0.36
          ? 1.0 + Math.pow(1 - heightFrac / 0.36, 2.2) * (stCurves.basalFlareBoost ?? 0)
          : 1.0;
      const nextRad = stCurves
        ? Math.max(
            0.02,
            p.radius *
              THREE.MathUtils.clamp(
                evaluateParametricCurve(stCurves.trunkRadiusProfile, (t + 1) / tierCount),
                0.06,
                1.5
              ) *
              monoBasalBoost
          )
        : Math.max(0.025, p.radius * Math.pow(1 - heightFrac * 0.91, 0.85));

      trunkMat.multiply(new THREE.Matrix4().makeTranslation(0, stepH, 0));
      trunkMat.multiply(
        new THREE.Matrix4().makeRotationFromEuler(
          new THREE.Euler(
            (rand() - 0.5) * p.noise * 0.07,
            0,
            (rand() - 0.5) * p.noise * 0.07
          )
        )
      );
      if (spForces) {
        const tf = applySpatialForcesToMatrix(trunkMat, 0, heightFrac, spForces);
        if (tf.pruned) break;
      }
      monoTrunkPts.push(new THREE.Vector3().setFromMatrixPosition(trunkMat));

      if (heightFrac >= bareBaseRatio) {
        const crownProgress =
          (heightFrac - bareBaseRatio) / Math.max(0.05, 1 - bareBaseRatio);
        const envelopeFactor = stCurves
          ? 0.2 + 1.45 * evaluateParametricCurve(stCurves.parentLengthCurve, crownProgress)
          : evaluateCrownEnvelopeRatio(p.crownShape || 'conical', crownProgress);
        const boughLen =
          p.height *
          (p.crownWidthRatio || 0.38) *
          1.12 *
          envelopeFactor *
          (0.86 + rand() * 0.26);
        const boughRad = Math.max(
          0.014,
          Math.min(currRad * 0.42, p.radius * 0.22) * Math.min(1.3, envelopeFactor)
        );
        const whorlsInTier = Math.max(
          3,
          Math.round((p.whorlBranches || 5) * (1 - crownProgress * 0.28))
        );
        const tierSpin = t * GOLDEN_ANGLE + (rand() - 0.5) * 0.2;

        for (let w = 0; w < whorlsInTier; w++) {
          if (p.pruneRatio > 0.02 && rand() < p.pruneRatio * 0.5) continue;

          const yaw =
            tierSpin + (w / whorlsInTier) * Math.PI * 2 + (rand() - 0.5) * 0.28;
          const bMat = trunkMat.clone();
          bMat.multiply(new THREE.Matrix4().makeRotationY(yaw));
          // Upper tiers angle slightly more upward than lower tiers (or follow Parent Angle Curve)
          const angleCurveMult = stCurves
            ? 0.3 + 1.35 * evaluateParametricCurve(stCurves.parentAngleCurve, crownProgress)
            : 1.0 - crownProgress * 0.32;
          const tierTilt = branchAngleRad * angleCurveMult;
          bMat.multiply(new THREE.Matrix4().makeRotationZ(tierTilt));

          const bSteps = Math.max(
            2,
            Math.round(branchStepsBase * (orgTopoMono ? orgTopoMono.branchLengthMult : 1.0))
          );
          const bStepLen = boughLen / bSteps;
          let bCurrRad = boughRad;
          let boughPruned = false;
          // The Grove Pine Interior Clearing: keep inner 58% of boughs bare (shadow-pruned deadwood) so outer bottle-brush tips shine
          const clearInnerPineCanopy = Boolean(
            groveSim?.onlyOnTips ||
              (p.foliageType.startsWith('needles_') && (groveSim?.dropWeak ?? 0) > 0.35)
          );

          for (let bs = 0; bs < bSteps; bs++) {
            const bt = bs / bSteps;
            const allowFoliageHere = !clearInnerPineCanopy || bt >= 0.58 || bs === bSteps - 1;
            if (spForces) {
              const bf = applySpatialForcesToMatrix(bMat, 1, bt, spForces);
              if (bf.pruned) {
                boughPruned = true;
                break;
              }
            }
            // Taper smoothly to a fine woody twig at the tip (no thick cut stubs!)
            const bNextRad =
              bs === bSteps - 1 ? Math.max(0.006, boughRad * 0.12) : bCurrRad * 0.64;
            const monoBoughRadial = Math.max(
              4,
              Math.round(radialSegsBase * 0.55 * (orgTopoMono ? orgTopoMono.branchRadialMult : 1.0))
            );
            const bSeg = createTrunkSegment(
              bCurrRad,
              bNextRad,
              bStepLen * 1.04,
              monoBoughRadial,
              colTrunk,
              0,
              false,
              rand,
              p.barkType,
              bs === 0
            );
            bSeg.applyMatrix4(bMat);
            trunkGeos.push(bSeg);

            const shootScale =
              (0.56 + envelopeFactor * 0.62) * (1.0 - bt * 0.22);

            // Generate secondary lateral branchlets & 3D foliage pads spreading LEFT and RIGHT (±Z in branch space)
            for (const side of [-1, 1]) {
              const latFrac = 0.35 + rand() * 0.35;
              const latMat = bMat.clone();
              latMat.multiply(
                new THREE.Matrix4().makeTranslation(0, bStepLen * latFrac, 0)
              );
              // Rotate around branch's local X axis to fan out horizontally LEFT (-Z) and RIGHT (+Z)!
              const sideSpreadAngle = side * (0.68 + (1 - bt) * 0.25 + (rand() - 0.5) * 0.16);
              latMat.multiply(new THREE.Matrix4().makeRotationX(sideSpreadAngle));
              // Slight natural droop or lift on lateral wing
              latMat.multiply(
                new THREE.Matrix4().makeRotationZ(
                  p.gravity * 0.18 + (rand() - 0.5) * 0.18
                )
              );

              const latLen = bStepLen * (1.15 - bt * 0.25) * (0.85 + rand() * 0.25);
              if (bs < bSteps - 1 && bCurrRad > 0.018) {
                const latTwig = createTrunkSegment(
                  bCurrRad * 0.45,
                  Math.max(0.005, bCurrRad * 0.14),
                  latLen,
                  4,
                  colTrunk,
                  0,
                  false,
                  rand
                );
                latTwig.applyMatrix4(latMat);
                trunkGeos.push(latTwig);
              }

              if (!isVolumetricStyle && allowFoliageHere) {
                // Lateral foliage pad extending along the left/right secondary branchlet (outer tips only when cleared)
                const latShoot = pickCluster(shootScale * (0.76 + foliageRand() * 0.18));
                if (latShoot) {
                  const sm = latMat.clone();
                  sm.multiply(
                    new THREE.Matrix4().makeTranslation(0, latLen * (clearInnerPineCanopy ? 0.65 : 0.35), 0)
                  );
                  sm.multiply(
                    new THREE.Matrix4().makeRotationY((foliageRand() - 0.5) * 0.8)
                  );
                  latShoot.applyMatrix4(sm);
                  foliageGeos.push(latShoot);
                }
              } else if (isVolumetricStyle && allowFoliageHere) {
                const nodeMat = latMat.clone();
                nodeMat.multiply(
                  new THREE.Matrix4().makeTranslation(0, latLen * 0.65, 0)
                );
                recordCanopyNode(nodeMat, p.leafScale * shootScale * 0.65);
              }
            }

            // Additional radial / dorsal-ventral foliage cushion wrapping around the main bough (outer tips only when cleared)
            if (!isVolumetricStyle && bs >= 1 && allowFoliageHere) {
              const wrapShoot = pickCluster(shootScale * 0.72);
              if (wrapShoot) {
                const wm = bMat.clone();
                wm.multiply(
                  new THREE.Matrix4().makeTranslation(0, bStepLen * 0.65, 0)
                );
                // Alternate left-upper, right-upper, and forward-draping around the branch axis
                wm.multiply(
                  new THREE.Matrix4().makeRotationY(
                    (bs + w) * GOLDEN_ANGLE + foliageRand() * 0.6
                  )
                );
                wm.multiply(
                  new THREE.Matrix4().makeRotationX(0.38 + (foliageRand() - 0.5) * 0.35)
                );
                wrapShoot.applyMatrix4(wm);
                foliageGeos.push(wrapShoot);
              }
            }

            bMat.multiply(new THREE.Matrix4().makeTranslation(0, bStepLen, 0));
            // Natural conifer bough J-curve (Bend by Weight droop in inner span + upward sun-seeking tips)
            const curveGravBias = stCurves
              ? (0.5 - evaluateParametricCurve(stCurves.branchGravityProfile, bt)) * 0.48
              : 0;
            const groveJBias = groveSim
              ? bt < 0.55
                ? groveSim.bendByWeight * 0.24
                : -groveSim.shootUpwardLift * 0.30
              : 0;
            const distalUpCurve = (bt >= 0.5 ? -0.14 : p.gravity * 0.18) + curveGravBias + groveJBias;
            bMat.multiply(
              new THREE.Matrix4().makeRotationZ(
                distalUpCurve + (rand() - 0.5) * p.gnarl * 0.12
              )
            );
            bMat.multiply(
              new THREE.Matrix4().makeRotationX((rand() - 0.5) * p.noise * 0.1)
            );
            bCurrRad = bNextRad;
          }

          if (boughPruned) continue;
          recordCanopyNode(bMat, p.leafScale * (0.5 + envelopeFactor * 0.55));

          // Dense 3-way terminal fan at the tip of the bough so the wooden end is 100% covered in needles/scales
          if (!isVolumetricStyle) {
            const tipBaseScale = (0.58 + envelopeFactor * 0.62) * 0.84;
            const tipFanAngles = [-0.55, 0, 0.55];
            for (const fanAng of tipFanAngles) {
              const tipShoot = pickCluster(
                tipBaseScale * (fanAng === 0 ? 1.0 : 0.82)
              );
              if (tipShoot) {
                const tm = bMat.clone();
                tm.multiply(new THREE.Matrix4().makeRotationX(fanAng));
                tm.multiply(
                  new THREE.Matrix4().makeRotationZ(-0.18 + (foliageRand() - 0.5) * 0.2)
                );
                tm.multiply(
                  new THREE.Matrix4().makeRotationY((foliageRand() - 0.5) * 0.5)
                );
                tipShoot.applyMatrix4(tm);
                foliageGeos.push(tipShoot);
              }
            }
          }
        }
      }

      currRad = nextRad;
    }

    // Apical leader foliage dome crowning the top of the conifer so the apex is lush and rounded
    if (!isVolumetricStyle) {
      for (let ap = 0; ap < 3; ap++) {
        const apShoot = pickCluster(0.84 + ap * 0.14);
        if (apShoot) {
          const am = trunkMat.clone();
          am.multiply(new THREE.Matrix4().makeTranslation(0, -stepH * 0.22 + ap * stepH * 0.10, 0));
          am.multiply(new THREE.Matrix4().makeRotationY((ap / 3) * Math.PI * 2 + foliageRand() * 0.4));
          am.multiply(new THREE.Matrix4().makeRotationZ(ap === 0 ? 0.08 : 0.34));
          apShoot.applyMatrix4(am);
          foliageGeos.push(apShoot);
        }
      }
    }

    // Build entire monopodial trunk as ONE continuous indexed mesh (zero horizontal tier seams, synchronized buttresses!)
    if (monoTrunkPts.length >= 2) {
      const isUltraLOD = densityFactor >= 1.75;
      const isHighLOD = !isUltraLOD && (q.polygonLod === 'high' || densityFactor >= 1.2);
      const monoTubular = Math.max(
        isUltraLOD ? 76 : isHighLOD ? 42 : 20,
        Math.round(tierCount * 3 * (orgTopoMono ? orgTopoMono.trunkLengthMult : 1.0))
      );
      const monoRadial = Math.max(
        isUltraLOD ? 48 : isHighLOD ? 28 : 14,
        Math.round(radialSegsBase * (orgTopoMono ? orgTopoMono.trunkRadialMult : 1.0))
      );
      const monoTrunkGeo = buildRealisticWoodLimbTube(monoTrunkPts, {
        rStart: monoBaseRad,
        rEnd: Math.max(0.02, currRad),
        tubularSegs: monoTubular,
        radialSegs: monoRadial,
        roughnessAmt: (p.barkRoughness ?? 0.8) * 0.42,
        colBaseHex: colTrunk,
        colSecondaryHex: colTrunk,
        isTrunk: true,
        hasParentCollar: false,
        hasChildrenAtTip: false,
        emitWeldMask: true,
        rand,
        barkType: p.barkType,
        radiusProfileCurve: stCurves ? stCurves.trunkRadiusProfile : undefined,
        basalFlareBoost: stCurves ? (stCurves.basalFlareBoost ?? 0) : 0,
        curvatureOptimization: isUltraLOD ? 0.15 : isHighLOD ? 0.45 : 0.62,
        rootButtressSpecs: synchronizedRootSpecs,
        knots: agingTrunkKnots,
        veteranTrunk: agingVeteranTrunk,
      });
      trunkGeos.push(monoTrunkGeo);
      if (
        agingVeteranTrunk &&
        ((agingVeteranTrunk.bracketFungi ?? 0) > 0.05 ||
          (agingVeteranTrunk.resinExudation ?? 0) > 0.05 ||
          (agingVeteranTrunk.defensiveSpines ?? 0) > 0.05 ||
          (agingVeteranTrunk.barkPeeling ?? 0) > 0.05 ||
          (agingTrunkKnots?.length ?? 0) > 0)
      ) {
        const monoCurve = new THREE.CatmullRomCurve3(monoTrunkPts, false, 'centripetal', 0.5);
        const monoVetGeos = buildSculptedWoodKnotAndVeterancyMeshes(
          {
            id: 'mono_trunk',
            kind: 'trunk',
            level: 0,
            parentId: null,
            points: monoTrunkPts,
            curve: monoCurve,
            radiusStart: monoBaseRad,
            radiusEnd: Math.max(0.02, currRad),
          },
          {
            id: 'mono_trunk',
            kind: 'trunk',
            parentId: null,
            parentT: 0,
            level: 0,
            points: monoTrunkPts.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z })),
            radiusStart: monoBaseRad,
            radiusEnd: Math.max(0.02, currRad),
            gnarl: p.gnarl,
            gravityWeight: 0,
          },
          agingTrunkKnots ?? [],
          {
            ...createBlankSculptConfig(),
            trunkColor: colTrunk,
            trunkSecondaryColor: colTrunk,
            veteranTrunk: agingVeteranTrunk,
          },
          q.polygonLod,
          rand,
          {
            radiusProfileCurve: stCurves ? stCurves.trunkRadiusProfile : undefined,
            basalFlareBoost: stCurves ? (stCurves.basalFlareBoost ?? 0) : 0,
            hasSyncButtresses: Boolean(synchronizedRootSpecs?.length),
          }
        );
        trunkGeos.push(...monoVetGeos);
      }
    }

    // Lush Apical Leader Crown at the top of the conifer
    recordCanopyNode(trunkMat, p.leafScale * 0.72);
    if (!isVolumetricStyle) {
      const leaderTuft = pickCluster(0.75);
      if (leaderTuft) {
        leaderTuft.applyMatrix4(trunkMat);
        foliageGeos.push(leaderTuft);
      }
      for (let a = 0; a < 4; a++) {
        const subLeader = pickCluster(0.62);
        if (subLeader) {
          const am = trunkMat.clone();
          am.multiply(
            new THREE.Matrix4().makeTranslation(0, -stepH * 0.25, 0)
          );
          am.multiply(new THREE.Matrix4().makeRotationY((a / 4) * Math.PI * 2));
          am.multiply(new THREE.Matrix4().makeRotationZ(0.52));
          subLeader.applyMatrix4(am);
          foliageGeos.push(subLeader);
        }
      }
    }
  } else {
    const maxLevels = Math.max(2, Math.min(5, p.levels));
    const branchAngleRad = THREE.MathUtils.degToRad(p.angle);
    const multiTrunks = Math.max(1, Math.min(5, Math.round(p.multiTrunkCount ?? 1)));
    const stems = p.engine === 'shrub' ? Math.max(3, p.branchCount + 1) : multiTrunks;
    const apicalDom = THREE.MathUtils.clamp(p.apicalDominance ?? 0.55, 0.1, 0.95);
    const isConiferFoliage = p.foliageType.startsWith('needles_');
    const stCurves = p.speedTreeCurves?.enabled ? p.speedTreeCurves : undefined;
    const spForces = p.spatialForces?.enabled ? p.spatialForces : undefined;
    const orgTopo = p.organTopology?.enabled ? p.organTopology : undefined;

    // Crown Lift y presupuesto foliar uniforme SOLO para especies colosales (p.radius > 0.95) o multi-tronco extremo (>2).
    // Los árboles normales (Abedul, Roble, Arce, Pino, etc.) mantienen el 100% de su follaje original en toda la copa.
    const isColossalTree = (p.radius || 0.25) > 0.95;
    const isTuleWall = isColossalTree && (p.radius || 0.25) > 1.45;
    const floorLimitY = p.height >= 2.5 ? 0.28 : Math.min(0.28, p.height * 0.12);
    const minCrownY = isColossalTree
      ? p.height * 0.24
      : p.height >= 2.5
      ? 0.35
      : Math.min(0.35, Math.max(0.08, p.height * 0.14));

    let foliageSpawnProb = 1.0;
    let foliageBudgetScaleComp = 1.0;
    if (!isVolumetricStyle && (isColossalTree || stems > 2)) {
      const sampleClusterGeo = pickCluster(1.0);
      const sampleClusterTris = sampleClusterGeo
        ? sampleClusterGeo.index
          ? Math.floor(sampleClusterGeo.index.count / 3)
          : Math.floor((sampleClusterGeo.getAttribute('position')?.count ?? 0) / 3)
        : 60;
      sampleClusterGeo?.dispose();
      const baseBudget =
        q.polygonLod === 'ultra' ? 235_000 : q.polygonLod === 'high' ? 165_000 : 120_000;
      const foliageTriBudget = Math.round(baseBudget * (isColossalTree ? 1.65 : 1.0));
      const lodStepScale = Math.max(1.0, branchStepsBase / 3.0);
      const lateralMult =
        (1.45 + THREE.MathUtils.clamp(p.proportionalSteps ?? 0, 0, 1) * 3.2) * lodStepScale;
      const effRootForks = isColossalTree ? Math.max(stems, p.trunkSplitCount ?? 1) : stems;
      const estTerminalNodes =
        effRootForks * Math.pow(Math.max(2, p.branchCount), Math.max(1, maxLevels - 2)) * lateralMult;
      const maxEstimatedClusters = isConiferFoliage ? 3 : 4;
      const estClustersPerNode = Math.max(
        1,
        Math.min(maxEstimatedClusters, Math.round(p.leafDensity * 0.5))
      );
      const estTotalFoliageTris = estTerminalNodes * estClustersPerNode * Math.max(24, sampleClusterTris);
      if (estTotalFoliageTris > foliageTriBudget) {
        foliageSpawnProb = THREE.MathUtils.clamp(foliageTriBudget / estTotalFoliageTris, 0.28, 1.0);
        foliageBudgetScaleComp = THREE.MathUtils.clamp(Math.pow(1.0 / foliageSpawnProb, 0.25), 1.0, 1.38);
      }
    }

    const minMajorLimbRad = Math.max(0.042, (p.radius || 0.25) * 0.18);
    const majorLimbCapsules: { a: THREE.Vector3; b: THREE.Vector3; r: number; nodeId: string }[] = [];
    const isRigidSculpturalFoliage =
      p.foliageType === 'alien_umbrella_caps' ||
      p.foliageType === 'alien_pitcher_traps' ||
      p.foliageType === 'alien_spore_bulbs' ||
      p.foliageType === 'succulent_rosette' ||
      (p.foliageType === 'ai_custom_element' &&
        p.customElement?.canopyElement !== 'cloud_bonsai_pads' &&
        p.customElement?.canopyElement !== 'conifer_needle_brushes' &&
        p.customElement?.canopyElement !== 'stem_hugging_leaves' &&
        p.customElement?.canopyElement !== 'custom_leaf_lamina');
    const placedRigidTipSpheres: { pos: THREE.Vector3; r: number }[] = [];

    function growSympodial(
      matrix: THREE.Matrix4,
      level: number,
      length: number,
      radius: number,
      radialSegs: number,
      parentWeld?: ParentWeldInfo,
      nodeId = 'T0',
      isLeaderContinuation = false,
      isTipFork = false
    ) {
      const ov = p.branchOverrides?.[nodeId];
      const currMat = matrix.clone();
      let parentWeldUvFrame: ParentWeldUvFrame | undefined;

      // Apply individual branch node orientation overrides (Pitch / Yaw)
      if (ov?.yawDeg) {
        currMat.multiply(new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(ov.yawDeg)));
      }
      if (ov?.pitchDeg) {
        currMat.multiply(new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(ov.pitchDeg)));
      }

      // En árboles colosales (no mural Tule), el fuste maestro se divide a media altura (~38-44% de p.height).
      // En isTuleWall, baseLen ya aplicó p.trunkSplitHeight (~0.33), evitando doble multiplicación.
      const trunkHeightRatio =
        level === 0 && isColossalTree && !isTuleWall
          ? THREE.MathUtils.clamp(p.trunkSplitHeight || 0.38, 0.34, 0.44)
          : 1.0;
      const effLength = Math.max(0.15, length * trunkHeightRatio * (ov?.lengthMult ?? 1.0));
      const effRadius = Math.max(0.0028, radius * (ov?.radiusMult ?? 1.0));
      const branchOrderLengthScale = Math.pow(0.84, level);
      const preserveParentTipFrame =
        isLeaderContinuation &&
        isTuleWall &&
        level === 1 &&
        Boolean(parentWeld?.uvFrame) &&
        !ov?.yawDeg &&
        !ov?.pitchDeg;
      const startPos = new THREE.Vector3().setFromMatrixPosition(currMat);
      const startDir = new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();

      // If pruned via individual node editing, still record metadata so user can restore it, then exit
      if (ov?.pruned) {
        if (level <= 2) {
          const ghostEnd = startPos.clone().addScaledVector(startDir, effLength * 0.5);
          proceduralBranchNodes.push({
            nodeId,
            level,
            label: level === 0 ? 'Tronco' : level === 1 ? `Rama ${nodeId}` : `Subrama ${nodeId}`,
            startPos: [startPos.x, startPos.y, startPos.z],
            midPos: [
              (startPos.x + ghostEnd.x) * 0.5,
              (startPos.y + ghostEnd.y) * 0.5,
              (startPos.z + ghostEnd.z) * 0.5,
            ],
            endPos: [ghostEnd.x, ghostEnd.y, ghostEnd.z],
            radius: effRadius,
            pruned: true,
          });
        }
        return;
      }

      // Per-level independent PRNG when selectiveSeeds is active so locking trunk never shifts branches
      const nodeRand =
        selSeeds && level > 0
          ? createPRNG(hashNodeSeed(effectiveBranchSeed, nodeId))
          : rand;

      // Tree Aging: snapped/broken primary or secondary limbs (35-45% truncated into thick splintered stumps without emptying tree)
      const agingBreakProb =
        agingLevel > 0.18 && (level === 1 || level === 2) && !isLeaderContinuation
          ? agingLevel * agingBrokenRatio * (level === 1 ? 0.42 : 0.28)
          : 0;
      const wasBrokenByAging = agingBreakProb > 0 && nodeRand() < agingBreakProb;
      const effLenAged = wasBrokenByAging ? effLength * (0.35 + nodeRand() * 0.25) : effLength;

      const steps = isColossalTree
        ? level === 0
          ? branchStepsBase + 2
          : level <= 2
          ? Math.max(5, branchStepsBase + 2)
          : Math.max(3, branchStepsBase)
        : level === 0
        ? branchStepsBase + 1
        : Math.max(2, branchStepsBase - 1);
      const stepLen = effLenAged / steps;
      let currRad = effRadius;
      let wasPrunedByForce = false;
      const activeLatW =
        level === 0 ? THREE.MathUtils.clamp(p.trunkLateralWidth ?? 1.0, 0.5, 2.5) : 1.0;
      const wallEllipX = (level === 0 && isTuleWall ? 1.62 : 1.0) * activeLatW;
      const wallEllipZ = level === 0 && isTuleWall ? 0.74 : 1.0;

      // Collect continuous 3D centerline points for the entire branch (eliminates all segment cuts & gaps!)
      const branchPts: THREE.Vector3[] = [];
      const childSockets: ChildBranchSocket[] = [];
      let emittedRadialSegs = radialSegs;
      if (level > 0) {
        const parentR = parentWeld ? parentWeld.radius : effRadius / 0.72;
        const isLateralBranch = nodeId.includes('_S');
        if (isLateralBranch) {
          // Lateral branch: start at ~42% of parent radius inside the trunk (never past the bark skin, never crossing the far side)
          const lateralEmbed = Math.min(stepLen * 0.28, parentR * 0.42);
          branchPts.push(startPos.clone().addScaledVector(startDir, lateralEmbed));
        } else {
          // Tule tip pillars start at their assigned embed point; other forks tuck farther into the parent.
          const tipTuck =
            (isLeaderContinuation || isTipFork) && level === 1 && isTuleWall
              ? 0
              : Math.min(
                  stepLen * 0.34,
                  Math.max(0.018, effRadius * (isLeaderContinuation ? 0.75 : 1.15))
                );
          branchPts.push(startPos.clone().addScaledVector(startDir, -tipTuck));
        }
      } else {
        branchPts.push(startPos);
      }

      let branchAreaScale = 1.0;
      for (let s = 0; s < steps; s++) {
        const stepFrac = (s + 1) / steps;
        const branchTaper = isColossalTree
          ? level === 0
            ? 0.56
            : level === 1
            ? 0.36 // Brazos primarios cónicos
            : level === 2
            ? 0.32
            : 0.28
          : p.taper;
        let nextRad =
          level === 0 && stCurves
            ? Math.max(
                0.012,
                effRadius *
                  branchAreaScale *
                  THREE.MathUtils.clamp(
                    evaluateParametricCurve(stCurves.trunkRadiusProfile, stepFrac),
                    0.06,
                    1.35
                  )
              )
            : currRad * Math.pow(branchTaper, 1 / steps);

        if (spForces && !(preserveParentTipFrame && s === 0)) {
          const sf = applySpatialForcesToMatrix(currMat, level, stepFrac, spForces);
          if (sf.pruned) {
            wasPrunedByForce = true;
            break;
          }
        }

        // The Grove Bio-Simulation: Bend by Weight (cantilever droop + upward young shoots) & Favor Bright (Light Voxel Grid)
        if (groveSim && level > 0 && !(preserveParentTipFrame && s === 0)) {
          const gPos = new THREE.Vector3().setFromMatrixPosition(currMat);
          const gDir = new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();
          const gSteer = computeBendByWeightSteering(
            gDir,
            effLength,
            currRad,
            stepFrac,
            level >= maxLevels - 1,
            groveSim.bendByWeight,
            groveSim.shootUpwardLift
          );
          if (lightGrid && groveSim.favorBright > 0.01) {
            const { brightDir } = lightGrid.sampleLightAndGradient(gPos);
            gSteer.addScaledVector(brightDir, groveSim.favorBright * 0.42);
          }
          if (gSteer.lengthSq() > 1e-6) {
            const targetDir = gDir.clone().add(gSteer).normalize();
            const rotQ = new THREE.Quaternion().setFromUnitVectors(gDir, targetDir);
            const rotMat = new THREE.Matrix4().makeRotationFromQuaternion(rotQ);
            currMat.setPosition(0, 0, 0);
            currMat.premultiply(rotMat);
            currMat.setPosition(gPos);
          }
        }

        // Clothe sub-terminal branches laterally for conifer needles AND feathery Modular Instanced Twigs (e.g. Silver Birch!)
        const clotheLateralTwigs = Boolean(
          groveSim?.instancedTwigsEnabled &&
            !groveSim.onlyOnTips &&
            level >= (maxLevels >= 5 ? maxLevels - 1 : maxLevels - 2) &&
            s > 0
        );
        const stepPosNow = new THREE.Vector3().setFromMatrixPosition(currMat);
        const passInteriorClean = !isColossalTree || stepFrac >= 0.32 || level >= maxLevels - 2;
        const passCrownLift = stepPosNow.y >= minCrownY;
        if (
          !isVolumetricStyle &&
          (isConiferFoliage || clotheLateralTwigs || isColossalTree) &&
          level >= (isConiferFoliage && maxLevels >= 5 && !isColossalTree ? maxLevels - 1 : maxLevels - 2) &&
          s > 0 &&
          passInteriorClean &&
          passCrownLift
        ) {
          for (const side of [-1, 1]) {
            if (foliageSpawnProb < 0.99 && foliageRand() > foliageSpawnProb * 0.85) continue;
            const midScale =
              (clotheLateralTwigs
                ? 0.72 + foliageRand() * 0.28
                : isColossalTree && !isConiferFoliage
                ? 0.78 + foliageRand() * 0.28
                : 0.65 + foliageRand() * 0.22) * foliageBudgetScaleComp;
            const midCluster = pickCluster(midScale);
            if (midCluster) {
              const mm = currMat.clone();
              mm.multiply(
                new THREE.Matrix4().makeTranslation(0, stepLen * 0.5, 0)
              );
              // En árboles colosales/llorones, inclinar suavemente los brotes terminales hacia abajo (cascada)
              const droopTilt = isColossalTree ? 0.42 : 0;
              mm.multiply(
                new THREE.Matrix4().makeRotationX(side * (0.65 + foliageRand() * 0.35) + droopTilt)
              );
              mm.multiply(
                new THREE.Matrix4().makeRotationY(foliageRand() * Math.PI * 2)
              );
              midCluster.applyMatrix4(mm);
              foliageGeos.push(midCluster);
            }
          }
        }

        currMat.multiply(new THREE.Matrix4().makeTranslation(0, stepLen, 0));
        if (level > 0) {
          const groundClearanceY =
            level >= 1
              ? Math.max(floorLimitY, p.height * Math.max(0.18, (p.trunkClearHeight ?? 0.24) * 0.72))
              : floorLimitY;
          const effFloorY = isColossalTree ? Math.max(minCrownY, groundClearanceY) : groundClearanceY;
          const stepWorldPos = new THREE.Vector3().setFromMatrixPosition(currMat);
          if (stepWorldPos.y < effFloorY) {
            // 1. Sube la posición si ya bajó del límite
            stepWorldPos.y = effFloorY;
            currMat.setPosition(stepWorldPos);
            // 2. Endereza la dirección de crecimiento hacia la horizontal para que no siga clavándose
            const curAxis = new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();
            if (curAxis.y < 0.05) {
              const flatAxis = new THREE.Vector3(curAxis.x, 0.08, curAxis.z);
              if (flatAxis.lengthSq() > 1e-5) {
                flatAxis.normalize();
                const qLevel = new THREE.Quaternion().setFromUnitVectors(curAxis, flatAxis);
                currMat.setPosition(0, 0, 0);
                currMat.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(qLevel));
                currMat.setPosition(stepWorldPos);
              }
            }
          }
        }
        if (level === 0 || (level <= 2 && currRad >= minMajorLimbRad)) {
          const prevSegPt = branchPts[branchPts.length - 1];
          const candPt = new THREE.Vector3().setFromMatrixPosition(currMat);
          const parentId = nodeId.includes('_') ? nodeId.slice(0, nodeId.lastIndexOf('_')) : '';
          if (majorLimbCapsules.length > 0 && !(level === 0 && stems === 1)) {
            for (const cap of majorLimbCapsules) {
              if (cap.nodeId === nodeId) continue;
              if (s === 0 && cap.nodeId === parentId) continue;
              if (level === 0 && s <= 1) continue;
              const ab = cap.b.clone().sub(cap.a);
              const abLenSq = ab.lengthSq();
              const tProj =
                abLenSq > 1e-6
                  ? THREE.MathUtils.clamp(candPt.clone().sub(cap.a).dot(ab) / abLenSq, 0, 1)
                  : 0;
              const cp = cap.a.clone().addScaledVector(ab, tProj);
              const minClear = (currRad + cap.r) * 1.16;
              const dist = candPt.distanceTo(cp);
              if (dist < minClear) {
                const pushDir = candPt.clone().sub(cp);
                if (pushDir.lengthSq() < 1e-6) {
                  pushDir.set(Math.sin(s + 1.3), 0.25, Math.cos(s + 1.3));
                }
                pushDir.normalize();
                candPt.copy(cp).addScaledVector(pushDir, minClear);
                currMat.setPosition(candPt);
                const curAxis = new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();
                const steered = curAxis.clone().lerp(pushDir, 0.38).normalize();
                const qSteer = new THREE.Quaternion().setFromUnitVectors(curAxis, steered);
                currMat.setPosition(0, 0, 0);
                currMat.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(qSteer));
                currMat.setPosition(candPt);
              }
            }
          }
          majorLimbCapsules.push({
            a: prevSegPt.clone(),
            b: candPt.clone(),
            r: currRad,
            nodeId,
          });
        }
        branchPts.push(new THREE.Vector3().setFromMatrixPosition(currMat));

        const leaderStraightness = level === 0 ? 1.0 - apicalDom * 0.65 : 1.0;
        const gChaos = THREE.MathUtils.clamp(p.branchChaos ?? 0, 0, 1);
        const gAsym = THREE.MathUtils.clamp(p.branchAsymmetry ?? 0, 0, 1);
        const agedGnarl = p.gnarl + agingLevel * 0.32 + gChaos * (level === 0 ? 0.25 : 0.72);
        const curveStrength =
          (level === 0 ? agedGnarl * 0.35 : p.noise * 0.55 + agedGnarl * 0.42 + gAsym * 0.28) *
          leaderStraightness;
        // Organic sudden elbow/kink + helical corkscrew twist when branchChaos > 0 (clamped to avoid pinched tubes)
        const kinkImpulse =
          gChaos > 0.02 && level > 0 && nodeRand() < 0.28 + gChaos * 0.22
            ? (nodeRand() > 0.5 ? 1 : -1) * gChaos * 0.30
            : 0;
        const helixRoll =
          gChaos > 0.02 && level > 0
            ? Math.sin((s / Math.max(1, steps)) * Math.PI * 2.5 + level * 1.7) * gChaos * 0.32
            : 0;
        currMat.multiply(
          new THREE.Matrix4().makeRotationFromEuler(
            new THREE.Euler(
              (nodeRand() - 0.5) * curveStrength + kinkImpulse,
              (nodeRand() - 0.5) * (curveStrength * 0.55 + gAsym * 0.35) + helixRoll,
              (nodeRand() - 0.5) * curveStrength + (gAsym > 0.02 ? (nodeRand() - 0.42) * gAsym * 0.28 : 0)
            )
          )
        );

        if (level > 0) {
          if (isColossalTree) {
            const curveGravDelta = stCurves
              ? (evaluateParametricCurve(stCurves.branchGravityProfile, (s + 0.5) / steps) - 0.5) * 1.1
              : 0;
            const baseGrav =
              p.engine === 'weeping' ? Math.max(0.45, Math.abs(p.gravity)) : p.gravity;
            const rawGrav = baseGrav + (ov?.droopDelta ?? 0) + curveGravDelta + agingLevel * 0.18;

            // Gravedad real en espacio mundo hacia -Y (independiente del yaw acumulado de la rama)
            const posG = new THREE.Vector3().setFromMatrixPosition(currMat);
            const curAxis = new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();
            const targetDown = new THREE.Vector3(0, -1, 0);
            const stepNorm = 4.0 / Math.max(3, steps);
            let droopStrength = THREE.MathUtils.clamp(
              rawGrav * 0.16 * stepNorm * (level / Math.max(1, maxLevels - 1)),
              -0.22,
              0.28
            );
            // Freno Crown Lift: impide que las ramas de árboles colosales caigan hasta tocar el suelo
            if (posG.y < minCrownY * 1.25 && droopStrength > 0) {
              droopStrength = posG.y < minCrownY ? -0.12 : droopStrength * 0.15;
            }

            if (Math.abs(droopStrength) > 0.001) {
              const targetVec = droopStrength >= 0 ? targetDown : new THREE.Vector3(0, 1, 0);
              const newAxis = curAxis.clone().lerp(targetVec, Math.abs(droopStrength)).normalize();
              const rotQuat = new THREE.Quaternion().setFromUnitVectors(curAxis, newAxis);
              const rotMat = new THREE.Matrix4().makeRotationFromQuaternion(rotQuat);
              currMat.setPosition(0, 0, 0);
              currMat.premultiply(rotMat);
              currMat.setPosition(posG);
            }
          } else {
            const gravEffect =
              (p.engine === 'weeping' ? Math.min(-0.25, p.gravity) : p.gravity) +
              (ov?.droopDelta ?? 0) +
              agingLevel * 0.38;
            const curveGravDelta = stCurves
              ? (evaluateParametricCurve(stCurves.branchGravityProfile, (s + 0.5) / steps) - 0.5) * 1.4
              : 0;
            currMat.multiply(new THREE.Matrix4().makeRotationX(-(gravEffect + curveGravDelta) * 0.24));

            // En Abedul Plateado (Betula pendula), solo las ramillas terminales no líderes cuelgan
            // ligeramente en la punta (0.08), manteniendo la copa erguida y aireada.
            if (p.barkType === 'birch_lenticels' && level >= maxLevels - 1 && !isLeaderContinuation) {
              const posB = new THREE.Vector3().setFromMatrixPosition(currMat);
              const curAxisB = new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();
              const pendDrop = 0.08;
              const newAxisB = curAxisB.clone().lerp(new THREE.Vector3(0, -1, 0), pendDrop).normalize();
              const qPend = new THREE.Quaternion().setFromUnitVectors(curAxisB, newAxisB);
              currMat.setPosition(0, 0, 0);
              currMat.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(qPend));
              currMat.setPosition(posB);
            }
          }

          // Repulsión contra el terreno tras aplicar la gravedad para que ramas bajas
          // se enderecen en paralelo al césped en lugar de clavarse en el diorama.
          const postGravPos = new THREE.Vector3().setFromMatrixPosition(currMat);
          const groundClearanceY =
            level >= 1
              ? Math.max(floorLimitY, p.height * Math.max(0.18, (p.trunkClearHeight ?? 0.24) * 0.72))
              : floorLimitY;
          const effFloorY = isColossalTree ? Math.max(minCrownY, groundClearanceY) : groundClearanceY;
          if (postGravPos.y < effFloorY + 0.12) {
            if (postGravPos.y < effFloorY) {
              postGravPos.y = effFloorY;
              currMat.setPosition(postGravPos);
            }
            const curAxis = new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();
            if (curAxis.y < 0.05) {
              const flatAxis = new THREE.Vector3(curAxis.x, 0.08, curAxis.z);
              if (flatAxis.lengthSq() > 1e-5) {
                flatAxis.normalize();
                const qLevel = new THREE.Quaternion().setFromUnitVectors(curAxis, flatAxis);
                currMat.setPosition(0, 0, 0);
                currMat.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(qLevel));
                currMat.setPosition(postGravPos);
              }
            }
          }
        }

        const splitStartStep =
          isColossalTree && level >= 1
            ? 1
            : Math.floor(steps * (p.trunkClearHeight || p.trunkSplitHeight || 0.3));
        const propStepStrength = THREE.MathUtils.clamp(p.proportionalSteps ?? 0, 0, 1);
        const isProportionalTier =
          isColossalTree && level === 1
            ? true
            : propStepStrength > 0.15
            ? s % 2 === 0
            : true;
        const baseSideProb = isColossalTree
          ? Math.min(0.88, (0.68 + propStepStrength * 0.25) * (4.0 / Math.max(4.0, steps)))
          : 0.68 + propStepStrength * 0.25;
        // En árboles de 5 niveles, modera brotes laterales intermedios en el penúltimo nivel (L3 -> L4)
        // para que las ramillas finas nazcan en ramilletes limpios sin multiplicar ×5 los triángulos.
        const sideSpawnProb =
          maxLevels >= 5 && level >= maxLevels - 2
            ? baseSideProb * (isColossalTree ? 0.48 : 0.35)
            : baseSideProb;
        if (
          level < maxLevels - 1 &&
          !(level === 0 && isTuleWall) &&
          s >= splitStartStep &&
          s < steps - 1 &&
          isProportionalTier &&
          rand() < sideSpawnProb
        ) {
          const whorlBranchesHere = isColossalTree
            ? level === 1 && propStepStrength > 0.45 && s === 1
              ? 2
              : 1
            : propStepStrength > 0.45 && level <= 1
            ? Math.min(3, Math.round(1 + propStepStrength * 2))
            : 1;
          for (let wb = 0; wb < whorlBranchesHere; wb++) {
            if (!(p.pruneRatio > 0.02 && rand() < p.pruneRatio * 0.6)) {
              const sideMat = currMat.clone();
              const parentHeightT = THREE.MathUtils.clamp(
                (s - splitStartStep) / Math.max(1, steps - 1 - splitStartStep),
                0,
                1
              );
              const parentAngleMult = stCurves
                ? 0.32 + 1.35 * evaluateParametricCurve(stCurves.parentAngleCurve, parentHeightT)
                : 0.95;
              const yaw =
                s * GOLDEN_ANGLE +
                (wb / whorlBranchesHere) * Math.PI * 2 +
                rand() * (1 - propStepStrength * 0.7);
              sideMat.multiply(new THREE.Matrix4().makeRotationY(yaw));
              sideMat.multiply(
                new THREE.Matrix4().makeRotationZ(branchAngleRad * parentAngleMult)
              );

              const posNow = new THREE.Vector3().setFromMatrixPosition(currMat);
              const parentAxisNow = new THREE.Vector3(0, 1, 0)
                .transformDirection(currMat)
                .normalize();
              const normCrownH = THREE.MathUtils.clamp(
                (posNow.y - p.height * 0.2) / Math.max(0.5, p.height * 0.8),
                0,
                1
              );
              const envScale = stCurves
                ? 0.25 + 1.45 * evaluateParametricCurve(stCurves.parentLengthCurve, parentHeightT)
                : 0.65 +
                  evaluateCrownEnvelopeRatio(
                    p.crownShape || 'spherical',
                    normCrownH
                  ) *
                    0.55;

              const lateralRadRatio = level === 0 ? 0.52 : level === 1 ? 0.48 : 0.40;
              const sideBranchRad =
                level === 0 && isColossalTree ? nextRad * 0.36 : nextRad * lateralRadRatio;
              const rawSideMult = p.decay * 0.82 * envScale;
              const safeSideMult = isColossalTree ? Math.min(0.70, rawSideMult) : rawSideMult;
              const sideBranchLen =
                level === 0 && isColossalTree
                  ? (p.height * 0.42) * THREE.MathUtils.clamp(envScale * 0.75, 0.68, 0.98)
                  : effLength * safeSideMult * branchOrderLengthScale;

              const sideWeldUvFrame = level === 0 && isTuleWall
                ? (() => {
                    const reference = new THREE.Vector3(0, 0, 1);
                    if (Math.abs(parentAxisNow.dot(reference)) > 0.9) reference.set(1, 0, 0);
                    const normal = new THREE.Vector3()
                      .crossVectors(parentAxisNow, reference)
                      .normalize();
                    const binormal = new THREE.Vector3()
                      .crossVectors(parentAxisNow, normal)
                      .normalize();
                    let parentArcLength = 0;
                    for (let pointIndex = 1; pointIndex < branchPts.length; pointIndex++) {
                      parentArcLength += branchPts[pointIndex].distanceTo(branchPts[pointIndex - 1]);
                    }
                    const tileSize = 0.48;
                    const ellipseA = nextRad * wallEllipX;
                    const ellipseB = nextRad * wallEllipZ;
                    const perimeter =
                      wallEllipX === 1.0 && wallEllipZ === 1.0
                        ? 2 * Math.PI * nextRad
                        : Math.PI *
                          (3 * (ellipseA + ellipseB) -
                            Math.sqrt((3 * ellipseA + ellipseB) * (ellipseA + 3 * ellipseB)));
                    return {
                      center: posNow.clone(),
                      axis: parentAxisNow.clone(),
                      normal,
                      binormal,
                      vAtTip: parentArcLength / tileSize,
                      perimeterScale: Math.max(0.35, perimeter / tileSize),
                      tileSize,
                      uStart: 0,
                      ellipseScaleX: wallEllipX,
                      ellipseScaleZ: wallEllipZ,
                    };
                  })()
                : undefined;
              const childNodeId = `${nodeId}_S${s}_${wb}`;
              const geoCountBeforeChild = trunkGeos.length;
              growSympodial(
                sideMat,
                level + 1,
                sideBranchLen,
                sideBranchRad,
                Math.max(3, radialSegs - 2),
                {
                  center: posNow.clone(),
                  axis: parentAxisNow,
                  radius: nextRad,
                  ellipseScaleX: wallEllipX,
                  ellipseScaleZ: wallEllipZ,
                  uvFrame: sideWeldUvFrame,
                },
                childNodeId
              );
              if (trunkGeos.length > geoCountBeforeChild) {
                childSockets.push({
                  t: THREE.MathUtils.clamp((s + 1) / steps, 0.02, 0.98),
                  dir: new THREE.Vector3(0, 1, 0).transformDirection(sideMat).normalize(),
                  radius: sideBranchRad,
                });
                if (isColossalTree && level <= 1) {
                  const areaLoss = Math.min(
                    0.35,
                    (sideBranchRad * sideBranchRad) / Math.max(1e-4, nextRad * nextRad)
                  );
                  const forkTaper = Math.sqrt(Math.max(0.65, 1.0 - areaLoss * 0.75));
                  if (level === 0 && stCurves) {
                    branchAreaScale *= forkTaper;
                  } else {
                    nextRad *= forkTaper;
                  }
                }
              }
            }
          }
        }

        currRad = nextRad;
      }

      const hasCentralTuleLeader = level === 0 && isTuleWall;
      const hasLeaderContinuationAtTip =
        hasCentralTuleLeader && !wasPrunedByForce && !wasBrokenByAging && level < maxLevels - 1;
      const leaderTargetRadius = hasLeaderContinuationAtTip
        ? currRad * THREE.MathUtils.clamp(Math.sqrt(wallEllipX * wallEllipZ), 0.92, 1.12)
        : currRad;

      // Emit ONE continuous smooth wood tube for this entire trunk/branch (zero cuts, concave organic collar, round silhouette)
      if (branchPts.length >= 2) {
        const lenMult = !orgTopo
          ? 1.0
          : level === 0
          ? orgTopo.trunkLengthMult
          : level === 1
          ? orgTopo.branchLengthMult
          : orgTopo.twigLengthMult;
        const radMult = !orgTopo
          ? 1.0
          : level === 0
          ? orgTopo.trunkRadialMult
          : level === 1
          ? orgTopo.branchRadialMult
          : orgTopo.twigRadialMult;
        // Smart Per-Level Subdivision (HIGH vs ULTRA): crisp round trunk with 55%+ fewer wood triangles!
        const isUltraLOD = densityFactor >= 1.75;
        const isHighLOD = !isUltraLOD && (q.polygonLod === 'high' || densityFactor >= 1.2);
        const baseTubular =
          level === 0
            ? Math.max(isUltraLOD ? 76 : isHighLOD ? 42 : 18, steps * 4)
            : level === 1
            ? Math.max(isUltraLOD ? 24 : isHighLOD ? 13 : 8, steps * 2)
            : Math.max(isUltraLOD ? 10 : 6, steps * 2);
        const baseRadial =
          level === 0
            ? Math.max(isUltraLOD ? 48 : isHighLOD ? 28 : 14, radialSegs)
            : level === 1
            ? Math.max(isUltraLOD ? 16 : isHighLOD ? 10 : 7, Math.max(6, radialSegs - 4))
            : Math.max(5, Math.min(7, radialSegs - 6));
        const knotRadBoost = level === 0 && agingLevel > 0.3 ? 6 : 0;
        const knotTubBoost = level === 0 && agingLevel > 0.3 ? 8 : 0;
        const effTubular = Math.max(4, Math.round(baseTubular * lenMult) + knotTubBoost);
        const colossalFluteMinRadial = level === 0 && effRadius > 0.85 ? 56 : 5;
        const effRadial = Math.max(colossalFluteMinRadial, Math.round(baseRadial * radMult) + knotRadBoost);
        emittedRadialSegs = effRadial;
        // Suavizar ramas rotas por envejecimiento: tono madera seca/ocre apagado (#5c4632 / #4a3525)
        // en lugar de aparecer como manchas negras puras en medio de la copa verde.
        const limbBaseCol =
          wasBrokenByAging && level >= 1
            ? '#' + new THREE.Color(colTrunk).lerp(new THREE.Color('#5c4632'), 0.55).getHexString()
            : colTrunk;
        const limbSecCol =
          wasBrokenByAging && level >= 1
            ? '#' + new THREE.Color(colTrunk).lerp(new THREE.Color('#4a3525'), 0.45).getHexString()
            : colTrunk;
        const limbTube = buildRealisticWoodLimbTube(branchPts, {
          rStart: effRadius,
          rEnd: Math.max(0.0022, hasLeaderContinuationAtTip ? leaderTargetRadius : currRad),
          tubularSegs:
            level === 1
              ? Math.max(effTubular * 2, 18)
              : level === 2
              ? Math.max(Math.round(effTubular * 1.6), 12)
              : (p.branchChaos ?? 0) > 0.25
              ? Math.max(effTubular, 10)
              : effTubular,
          radialSegs: effRadial,
          roughnessAmt: (p.barkRoughness ?? 0.8) * 0.42,
          colBaseHex: limbBaseCol,
          colSecondaryHex: limbSecCol,
          isTrunk: level === 0,
          trunkLateralWidth: level === 0 ? (p.trunkLateralWidth ?? 1.0) : 1.0,
          hasParentCollar: level > 0,
          maxParentRadius: parentWeld ? parentWeld.radius : level > 0 ? effRadius / 0.72 : undefined,
          isLeaderContinuation,
          isTipFork,
          isTulePerimeterFork: isTuleWall && level === 1 && isTipFork,
          parentWeld,
          matchParentRing: preserveParentTipFrame,
          hasChildrenAtTip: !wasPrunedByForce && !wasBrokenByAging && level < maxLevels - 1,
          hasLeaderContinuationAtTip,
          hasCleanCutTip: wasBrokenByAging,
          emitWeldMask: true,
          rand: nodeRand,
          childSockets,
          barkType: p.barkType,
          limbArchetype: level === 0 && isTuleWall ? 'tule_fluted' : undefined,
          radiusProfileCurve: level === 0 && stCurves ? stCurves.trunkRadiusProfile : undefined,
          basalFlareBoost: level === 0 && stCurves ? (stCurves.basalFlareBoost ?? 0) : 0,
          curvatureOptimization:
            orgTopo?.curvatureOptimization ?? (isUltraLOD ? 0.15 : isHighLOD ? 0.48 : 0.65),
          rootButtressSpecs: level === 0 ? synchronizedRootSpecs : undefined,
          rootElevation: level === 0 ? THREE.MathUtils.clamp(p.rootElevation ?? 0.35, 0, 1) : 0,
          knots: level === 0 ? agingTrunkKnots : undefined,
          veteranTrunk: level === 0 ? agingVeteranTrunk : undefined,
        });
        emittedRadialSegs = (limbTube.userData.radialSegments as number | undefined) ?? effRadial;
        parentWeldUvFrame = limbTube.userData.parentWeldUvFrame as ParentWeldUvFrame | undefined;
        trunkGeos.push(limbTube);
        if (
          level === 0 &&
          agingVeteranTrunk &&
          branchPts.length >= 2 &&
          ((agingVeteranTrunk.bracketFungi ?? 0) > 0.05 ||
            (agingVeteranTrunk.resinExudation ?? 0) > 0.05 ||
            (agingVeteranTrunk.defensiveSpines ?? 0) > 0.05 ||
            (agingVeteranTrunk.barkPeeling ?? 0) > 0.05 ||
            (agingTrunkKnots?.length ?? 0) > 0)
        ) {
          const trunkCurve = new THREE.CatmullRomCurve3(branchPts, false, 'centripetal', 0.5);
          const symVetGeos = buildSculptedWoodKnotAndVeterancyMeshes(
            {
              id: nodeId,
              kind: 'trunk',
              level: 0,
              parentId: null,
              points: branchPts,
              curve: trunkCurve,
              radiusStart: effRadius,
              radiusEnd: Math.max(0.005, currRad),
            },
            {
              id: nodeId,
              kind: 'trunk',
              parentId: null,
              parentT: 0,
              level: 0,
              points: branchPts.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z })),
              radiusStart: effRadius,
              radiusEnd: Math.max(0.005, currRad),
              gnarl: p.gnarl,
              gravityWeight: 0,
            },
            agingTrunkKnots ?? [],
            {
              ...createBlankSculptConfig(),
              trunkColor: colTrunk,
              trunkSecondaryColor: colTrunk,
              veteranTrunk: agingVeteranTrunk,
            },
            q.polygonLod,
            nodeRand,
            {
              radiusProfileCurve: stCurves ? stCurves.trunkRadiusProfile : undefined,
              basalFlareBoost: stCurves ? (stCurves.basalFlareBoost ?? 0) : 0,
              hasSyncButtresses: Boolean(synchronizedRootSpecs?.length),
            }
          );
          trunkGeos.push(...symVetGeos);
        }
        if (wasBrokenByAging && branchPts.length >= 2) {
          const snapCurve = new THREE.CatmullRomCurve3(branchPts, false, 'centripetal', 0.5);
          const snapTip = snapCurve.getPointAt(1.0);
          const snapDir = snapCurve.getTangentAt(1.0).normalize();
          trunkGeos.push(
            buildCleanCutWoodCap(snapTip, snapDir, Math.max(0.008, currRad), effRadial, nodeRand)
          );
        }

        // Hanging aerial prop-roots (Ficus benghalensis / Banyan) dropping in curtains from horizontal primary limbs
        if (
          level === 1 &&
          !wasBrokenByAging &&
          !wasPrunedByForce &&
          adventitiousRootsAmt > 0.50 &&
          branchPts.length >= 3
        ) {
          const aerialCount = Math.max(4, Math.min(8, Math.round(adventitiousRootsAmt * 7.5)));
          for (let ar = 0; ar < aerialCount; ar++) {
            const frac = 0.25 + (ar / Math.max(1, aerialCount)) * 0.48 + (nodeRand() - 0.5) * 0.06;
            const idxF = THREE.MathUtils.clamp(frac, 0.20, 0.80) * (branchPts.length - 1);
            const i0 = Math.floor(idxF);
            const i1 = Math.min(branchPts.length - 1, i0 + 1);
            const anchor = branchPts[i0].clone().lerp(branchPts[i1], idxF - i0);
            if (anchor.y < 0.85) continue;
            const reachesGround = nodeRand() < 0.55;
            const targetY = reachesGround ? -0.08 : anchor.y * (0.22 + nodeRand() * 0.42);
            const dropH = anchor.y - targetY;
            if (dropH < 0.65) continue;
            const swayX = (nodeRand() - 0.5) * 0.16;
            const swayZ = (nodeRand() - 0.5) * 0.16;
            const footX = anchor.x + swayX * 0.2;
            const footZ = anchor.z - swayZ * 0.2;
            const aerialPts = [
              anchor.clone(),
              new THREE.Vector3(anchor.x + swayX * 0.5, anchor.y - dropH * 0.35, anchor.z + swayZ * 0.5),
              new THREE.Vector3(anchor.x - swayX * 0.4, anchor.y - dropH * 0.72, anchor.z + swayZ * 0.6),
              new THREE.Vector3(footX, targetY, footZ),
            ];
            const arRad = reachesGround
              ? THREE.MathUtils.clamp(0.030 + nodeRand() * 0.020, 0.024, currRad * 0.48)
              : THREE.MathUtils.clamp(0.014 + nodeRand() * 0.010, 0.012, currRad * 0.28);

            // Cuando la raíz aérea toca tierra, añade un flare cónico invertido en la base
            // para parecer una columna secundaria anclada al terreno (firma del baniano).
            const aerialCustomRadii = reachesGround
              ? Array.from({ length: 12 }, (_, idx) => {
                  const u = idx / 11;
                  const baseFlare = u > 0.78 ? Math.pow((u - 0.78) / 0.22, 1.8) * 1.15 : 0;
                  return arRad * (0.95 + u * 0.18 + baseFlare);
                })
              : undefined;

            const aerialGeo = buildRealisticWoodLimbTube(aerialPts, {
              rStart: arRad,
              rEnd: reachesGround ? arRad * 2.15 : arRad * 0.55,
              customRadii: aerialCustomRadii,
              tubularSegs: 11,
              radialSegs: reachesGround ? 7 : 6,
              roughnessAmt: (p.barkRoughness ?? 0.7) * 0.35,
              colBaseHex: colTrunk,
              colSecondaryHex: colTrunk,
              isTrunk: false,
              isRoot: reachesGround,
              hasParentCollar: false,
              emitWeldMask: true,
              rand: nodeRand,
              barkType: p.barkType,
            });
            trunkGeos.push(aerialGeo);

            // Lanza 2-3 raicillas cortas radiales en el punto de impacto para anclar el pie al suelo
            if (reachesGround) {
              const footRootletCount = 2 + (nodeRand() < 0.5 ? 1 : 0);
              const baseAng = nodeRand() * Math.PI * 2;
              for (let fr = 0; fr < footRootletCount; fr++) {
                const rAng = baseAng + (fr / footRootletCount) * Math.PI * 2 + (nodeRand() - 0.5) * 0.45;
                const rLen = Math.max(0.22, arRad * (7.5 + nodeRand() * 4.5));
                const dx = Math.cos(rAng);
                const dz = Math.sin(rAng);
                const footPts = [
                  new THREE.Vector3(footX, 0.14, footZ),
                  new THREE.Vector3(footX + dx * rLen * 0.45, 0.05, footZ + dz * rLen * 0.45),
                  new THREE.Vector3(footX + dx * rLen, -0.09, footZ + dz * rLen),
                ];
                const footGeo = buildRealisticWoodLimbTube(footPts, {
                  rStart: arRad * 0.72,
                  rEnd: 0.005,
                  tubularSegs: 6,
                  radialSegs: 5,
                  roughnessAmt: (p.barkRoughness ?? 0.7) * 0.4,
                  colBaseHex: colTrunk,
                  colSecondaryHex: colTrunk,
                  isTrunk: false,
                  isRoot: true,
                  hasParentCollar: false,
                  emitWeldMask: true,
                  rand: nodeRand,
                  barkType: p.barkType,
                });
                trunkGeos.push(footGeo);
              }
            }
          }
        }

        // Record clickable branch node metadata (Trunk, Level 1 primary branches, Level 2 secondary branches)
        if (level <= 2 && branchPts.length >= 2) {
          const p0 = branchPts[0];
          const pMid = branchPts[Math.floor(branchPts.length * 0.5)];
          const pEnd = branchPts[branchPts.length - 1];
          proceduralBranchNodes.push({
            nodeId,
            level,
            label: level === 0 ? 'Tronco Principal' : level === 1 ? `Rama ${nodeId}` : `Subrama ${nodeId}`,
            startPos: [p0.x, p0.y, p0.z],
            midPos: [pMid.x, pMid.y, pMid.z],
            endPos: [pEnd.x, pEnd.y, pEnd.z],
            radius: effRadius,
            pruned: false,
          });
        }
      }

      if (wasPrunedByForce || wasBrokenByAging) return;

      const isTip = level >= maxLevels - 1;
      const isSubTip =
        (level === maxLevels - 2 || (isColossalTree && level === maxLevels - 3)) &&
        !groveSim?.onlyOnTips &&
        !(maxLevels >= 5 && groveSim?.instancedTwigsEnabled);

      // Tree Aging stag-heading: bare weathered deadwood tips in upper crown when aging > 52%
      const tipWorldPos = new THREE.Vector3().setFromMatrixPosition(currMat);
      const isStagDeadwoodTip =
        agingLevel > 0.52 &&
        level >= 1 &&
        tipWorldPos.y > p.height * 0.70 &&
        nodeRand() < (agingLevel - 0.52) * 1.45 * agingDeadwoodRatio;

      // When onlyOnTips is enabled, keep level 0/1 interior branches completely bare (The Grove backlit architecture)
      const blockedByOnlyOnTips = Boolean(groveSim?.onlyOnTips && level < Math.min(2, maxLevels - 1));

      // The Grove Light Voxel Grid (Drop Weak): shaded interior branches shed foliage to become bare dead twigs
      let isShadedDeadInterior = false;
      if (groveSim && lightGrid && level > 0 && groveSim.dropWeak > 0.04) {
        const availLight = lightGrid.sampleLight(tipWorldPos);
        if (availLight < groveSim.dropWeak * 0.72) {
          isShadedDeadInterior = true;
        }
      }

      const tipBelowCrownLift = tipWorldPos.y < minCrownY;
      const tipInsideColossalVault =
        isColossalTree &&
        !isTip &&
        tipWorldPos.y < p.height * 0.36 &&
        Math.hypot(tipWorldPos.x, tipWorldPos.z) < p.radius * 0.95;

      if (
        (isTip || isSubTip) &&
        !isShadedDeadInterior &&
        !blockedByOnlyOnTips &&
        !isStagDeadwoodTip &&
        !tipBelowCrownLift &&
        !tipInsideColossalVault
      ) {
        recordCanopyNode(currMat, p.leafScale * (isTip ? 0.92 : 0.72));
        if (lightGrid) {
          lightGrid.registerShade(new THREE.Vector3().setFromMatrixPosition(currMat), isTip ? 0.38 : 0.24);
        }

        if (!isVolumetricStyle && isTip) {
          const folMult = orgTopo ? orgTopo.foliageDetailMult : 1.0;
          // Optimización de recursos: en lugar de multiplicar clústeres microscópicos, usamos
          // clústeres mejor escalados al grosor del árbol (más cobertura visual con menos triángulos).
          const maxTipClusters = p.customLeaf
            ? maxLevels >= 5
              ? 2
              : 3
            : isConiferFoliage && maxLevels >= 5
            ? 3
            : 4;
          const clusterCount = isRigidSculpturalFoliage
            ? isTip
              ? 1
              : 0
            : isTip
            ? Math.max(1, Math.min(maxTipClusters, Math.round(p.leafDensity * 0.5 * folMult)))
            : p.customLeaf && maxLevels >= 5
            ? 1
            : folMult < 0.65
            ? 1
            : 2;
          // Compensa la escala foliar en árboles grandes/de ramas gruesas (Baniano, Roble, Ficus, Tule)
          // para evitar copas ralas sin disparar el conteo de polígonos.
          const baseCrownSizeBoost =
            p.height > 7.5 || p.radius > 0.38
              ? THREE.MathUtils.clamp(1.08 + (p.radius - 0.25) * 0.35, 1.08, 1.38)
              : 1.06;
          const densityScaleBoost = THREE.MathUtils.clamp(p.leafDensity / 4, 0.25, 1);
          const crownSizeBoost =
            THREE.MathUtils.lerp(1, baseCrownSizeBoost, densityScaleBoost) * foliageBudgetScaleComp;
          for (let c = 0; c < clusterCount; c++) {
            if (foliageSpawnProb < 0.99) {
              if (c > 0 && foliageRand() > foliageSpawnProb) continue;
              if (c === 0 && foliageRand() > Math.min(1.0, foliageSpawnProb * 1.8)) continue;
            }
            const seasonScale = p.season === 'winter' ? 0.55 : 1.0;
            const sc = (isColossalTree ? 0.95 + foliageRand() * 0.35 : 0.86 + foliageRand() * 0.36) * seasonScale * crownSizeBoost;
            const leafGeo = pickCluster(sc);
            if (leafGeo) {
              const lm = currMat.clone();
              if (c > 0) {
                lm.multiply(
                  new THREE.Matrix4().makeTranslation(
                    isColossalTree ? (foliageRand() - 0.5) * stepLen * 0.48 : 0,
                    -stepLen * Math.min(isColossalTree ? 0.85 : 0.75, c * (isColossalTree ? 0.26 : 0.22)),
                    isColossalTree ? (foliageRand() - 0.5) * stepLen * 0.48 : 0
                  )
                );
              }
              if (isColossalTree) {
                // Cortina llorona suave hacia abajo para Ahuehuete / bóveda monumental densa
                const lmPos = new THREE.Vector3().setFromMatrixPosition(lm);
                const curUp = new THREE.Vector3(0, 1, 0).transformDirection(lm).normalize();
                const droopMix = isConiferFoliage ? 0.52 + foliageRand() * 0.22 : 0.36 + foliageRand() * 0.20;
                const hangDir = curUp
                  .clone()
                  .lerp(new THREE.Vector3(0, -1, 0), droopMix)
                  .normalize();
                const qHang = new THREE.Quaternion().setFromUnitVectors(curUp, hangDir);
                lm.setPosition(0, 0, 0);
                lm.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(qHang));
                lm.setPosition(lmPos);
                lm.multiply(new THREE.Matrix4().makeRotationY(foliageRand() * Math.PI * 2));
                if (!isConiferFoliage) {
                  lm.multiply(new THREE.Matrix4().makeRotationZ((foliageRand() - 0.5) * 0.35));
                }
              } else if (
                p.engine !== 'weeping' &&
                p.foliageType !== 'weeping_strands'
              ) {
                lm.multiply(
                  new THREE.Matrix4().makeRotationY(foliageRand() * Math.PI * 2)
                );
                lm.multiply(
                  new THREE.Matrix4().makeRotationZ((foliageRand() - 0.5) * 0.55)
                );
                lm.multiply(
                  new THREE.Matrix4().makeRotationX((foliageRand() - 0.5) * 0.55)
                );
              }
              const lmFinalPos = new THREE.Vector3().setFromMatrixPosition(lm);
              if (isRigidSculpturalFoliage) {
                const estHeadR = Math.max(0.18, p.leafScale * sc * 0.48);
                let skipHead = false;
                let fitScale = 1.0;
                for (const prevH of placedRigidTipSpheres) {
                  const dH = lmFinalPos.distanceTo(prevH.pos);
                  const minH = (estHeadR + prevH.r) * 0.88;
                  if (dH < minH) {
                    if (dH <= prevH.r * 1.12) {
                      skipHead = true;
                      break;
                    }
                    fitScale = Math.min(fitScale, Math.max(0.45, (dH - prevH.r * 0.95) / estHeadR));
                  }
                }
                if (skipHead) {
                  leafGeo.dispose();
                  continue;
                }
                if (fitScale < 0.98) {
                  leafGeo.scale(fitScale, fitScale, fitScale);
                }
                placedRigidTipSpheres.push({ pos: lmFinalPos.clone(), r: estHeadR * fitScale });
              }
              leafGeo.applyMatrix4(lm);
              foliageGeos.push(leafGeo);
            }
          }
        }
      }

      if (isTip || (isShadedDeadInterior && !groveSim?.keepDeadShadedTwigs)) return;

      const splitForks = Math.max(1, Math.min(6, Math.round(p.trunkSplitCount ?? 1)));
      const children =
        level === 0
          ? Math.max(2, p.branchCount, splitForks)
          : rand() < 0.65
          ? p.branchCount
          : Math.max(2, p.branchCount - 1);
      const baseSpin = rand() * Math.PI * 2;
      const tipParentCenter =
        parentWeldUvFrame?.center.clone() ??
        new THREE.Vector3().setFromMatrixPosition(currMat);
      const tipParentAxis =
        parentWeldUvFrame?.axis.clone() ??
        new THREE.Vector3(0, 1, 0).transformDirection(currMat).normalize();
      const tipSkinRadius = hasCentralTuleLeader ? leaderTargetRadius : currRad * 0.92;
      const tipEllipX = parentWeldUvFrame?.ellipseScaleX ?? wallEllipX;
      const tipEllipZ = parentWeldUvFrame?.ellipseScaleZ ?? wallEllipZ;
      for (let i = 0; i < children; i++) {
        if (i > 0 && !(level === 0 && isTuleWall) && p.pruneRatio > 0.02 && rand() < p.pruneRatio) continue;

        const childMat = currMat.clone();
        const isCentralLeader = hasCentralTuleLeader && i === 0;
        const isCodominantSplit = level === 0 && splitForks > 1 && i < splitForks;
        const isApicalContinuation = !isCodominantSplit && i === 0 && (level === 0 || apicalDom > 0.55);
        const topAngleCurveMult = stCurves
          ? 0.35 + 1.3 * evaluateParametricCurve(stCurves.parentAngleCurve, 1.0)
          : 1.0;
        const tiltAngle =
          (isCodominantSplit
            ? branchAngleRad * (0.55 + rand() * 0.2)
            : isApicalContinuation
            ? branchAngleRad * Math.max(0.18, (1.0 - apicalDom * 0.78) * (level === 0 ? 0.65 : 1.0))
            : branchAngleRad * (0.85 + rand() * 0.32)) * topAngleCurveMult;

        const uSpread = children > 1 ? (i / (children - 1)) * 2 - 1 : 0; // -1 (izq) .. +1 (der)
        let childParentWeld: ParentWeldInfo = {
          center: tipParentCenter.clone(),
          axis: tipParentAxis,
          radius: tipSkinRadius,
          ellipseScaleX: tipEllipX,
          ellipseScaleZ: tipEllipZ,
          uvFrame: parentWeldUvFrame,
        };
        if (level === 0 && isTuleWall) {
          // Strict geometric containment: crestOffsetR + safeBoughR <= tipSkinRadius * 0.88
          // guarantees NO master bough base or weld collar can EVER overhang outside the trunk silhouette!
          const perimeterIdx = isCentralLeader ? 0 : i - 1;
          const perimeterCount = Math.max(1, children - (hasCentralTuleLeader ? 1 : 0));
          const thetaCrest = (perimeterIdx / perimeterCount) * Math.PI * 2 + 0.25;
          const safeBoughR = Math.min(tipSkinRadius * 0.56, effRadius * 0.34);
          const crestOffsetR = isCentralLeader ? 0 : Math.max(0, tipSkinRadius * 0.86 - safeBoughR);
          const pillarDropY = isCentralLeader ? 0 : tipSkinRadius * 0.18;
          const pillarOrigin = new THREE.Vector3(
            tipParentCenter.x + Math.cos(thetaCrest) * crestOffsetR * tipEllipX,
            tipParentCenter.y - pillarDropY,
            tipParentCenter.z + Math.sin(thetaCrest) * crestOffsetR * tipEllipZ
          );
          if (isCentralLeader) {
            if (parentWeldUvFrame) {
              childMat.makeBasis(
                parentWeldUvFrame.binormal,
                tipParentAxis,
                parentWeldUvFrame.normal
              );
            } else {
              childMat.makeRotationFromQuaternion(
                new THREE.Quaternion().setFromUnitVectors(
                  new THREE.Vector3(0, 1, 0),
                  tipParentAxis
                )
              );
            }
          }
          childMat.setPosition(pillarOrigin);
          // Upward-first tangential emergence (>=75% vertical component) before curving outward
          const emergeTilt = isCentralLeader
            ? 0
            : 0.18 + (perimeterIdx % 2) * 0.08 + rand() * 0.06;
          if (!isCentralLeader) {
            childMat.multiply(new THREE.Matrix4().makeRotationY(-thetaCrest + Math.PI * 0.5));
            childMat.multiply(new THREE.Matrix4().makeRotationZ(-emergeTilt));
          }
          childParentWeld = {
            center: tipParentCenter.clone(),
            axis: tipParentAxis,
            radius: tipSkinRadius,
            ellipseScaleX: tipEllipX,
            ellipseScaleZ: tipEllipZ,
            uvFrame: parentWeldUvFrame,
          };
        } else {
          childMat.multiply(
            new THREE.Matrix4().makeRotationY(
              baseSpin + (i / children) * Math.PI * 2 + (rand() - 0.5) * 0.35
            )
          );
          childMat.multiply(new THREE.Matrix4().makeRotationZ(tiltAngle));
          // Embed every child branch slightly backward into its parent so angled forks NEVER show an air gap
          const embedBack = level === 0 && isColossalTree ? currRad * 0.65 : Math.max(0.025, currRad * 0.50);
          childMat.multiply(new THREE.Matrix4().makeTranslation(0, -embedBack, 0));
        }

        const topLenCurveMult = stCurves
          ? 0.3 + 1.3 * evaluateParametricCurve(stCurves.parentLengthCurve, 1.0)
          : 1.0;
        const lenFactor =
          (isCodominantSplit
            ? 0.98 + rand() * 0.14
            : isApicalContinuation
            ? 1.08
            : 0.88 + rand() * 0.22) * topLenCurveMult;
        const isLeaderChild =
          level === 0 && isTuleWall
            ? isCentralLeader
            : isApicalContinuation || i === 0;
        // Las continuaciones heredan el radio terminal; las horquillas laterales conservan radios menores para evitar solaparse.
        const apicalRadRatio = isLeaderChild
          ? level === 0
            ? 0.82
            : 0.74
          : isCodominantSplit
          ? 0.68
          : level <= 1
          ? 0.56
          : 0.44;
        // Dominancia asimétrica entre ramas hermanas: 1-2 gruesas dominantes, medianas y alguna subordinada más fina
        const asymAmt = THREE.MathUtils.clamp(p.branchAsymmetry ?? 0.35, 0, 1);
        const siblingRankScale =
          !isLeaderChild && children >= 3 && asymAmt > 0.05
            ? i === 1
              ? 1.0 + asymAmt * 0.16
              : i === 2
              ? 1.0 - asymAmt * 0.22
              : Math.max(0.48, 0.78 - asymAmt * 0.28 + rand() * 0.18)
            : 1.0;
        const siblingLengthScale =
          level === 0 || isLeaderChild
            ? 1.0
            : Math.max(0.68, 1.0 - Math.abs(uSpread) * 0.18 - asymAmt * 0.10);
        const childBaseRad = isLeaderChild
          ? leaderTargetRadius
          : level === 0 && isTuleWall
            ? Math.max(tipSkinRadius * 0.54, effRadius * (Math.abs(uSpread) < 0.45 ? 0.40 : 0.34)) * siblingRankScale
            : level === 0 && isColossalTree
            ? Math.max(currRad * 0.68, effRadius * 0.32) * siblingRankScale
            : Math.min(currRad * 0.75, currRad * apicalRadRatio * siblingRankScale);
        const rawApicalMult = p.decay * lenFactor;
        const safeApicalMult = isColossalTree ? Math.min(0.70, rawApicalMult) : rawApicalMult;
        const childBranchLen =
          level === 0 && isTuleWall
            ? (p.height * 0.38) *
              THREE.MathUtils.clamp(p.decay / 0.64, 0.82, 1.12) *
              THREE.MathUtils.clamp(lenFactor * 0.82, 0.74, 1.02)
            : level === 0 && isColossalTree
            ? (p.height * 0.46) * THREE.MathUtils.clamp(lenFactor * 0.82, 0.74, 1.04)
            : effLength * safeApicalMult * branchOrderLengthScale;
        growSympodial(
          childMat,
          level + 1,
          childBranchLen * siblingLengthScale,
          childBaseRad,
          isLeaderChild && level === 0 && isTuleWall
            ? emittedRadialSegs
            : level === 0
            ? Math.max(24, radialSegs)
            : Math.max(8, radialSegs - 2),
          childParentWeld,
          `${nodeId}_${i}`,
          isLeaderChild,
          !isLeaderChild
        );
      }
    }

    const spreadAmt = THREE.MathUtils.clamp(p.multiTrunkSpread ?? 0.48, 0.12, 0.95);
    const multiSpin = rand() * Math.PI * 2;
    for (let st = 0; st < stems; st++) {
      const isMultiTree = stems > 1 && p.engine !== 'shrub';
      const stemAgingBoost = p.radius > 0.95 ? agingLevel * 0.22 : agingLevel * 0.90;
      const baseRadFull =
        p.radius *
        (p.engine === 'shrub' ? 0.65 : 1.0) *
        (1.0 + stemAgingBoost);
      // En multi-tronco (Sokan / Kabudachi): tronco líder más grueso (1.0×), secundarios 0.76..0.90×
      const trunkRankScale = !isMultiTree
        ? 1.0
        : st === 0
        ? 0.96
        : Math.max(0.68, 0.88 - (st - 1) * 0.06 + (rand() - 0.5) * 0.08);
      const baseRad = baseRadFull * trunkRankScale;

      const stemMat = new THREE.Matrix4().makeTranslation(0, trunkStartY, 0);
      if (stems > 1) {
        const ang = multiSpin + (st / stems) * Math.PI * 2 + (rand() - 0.5) * 0.38;
        if (isMultiTree) {
          // Nacen fusionados dentro de la misma base/raíz común con un ligero desplazamiento para soldarse en V
          const fuseOff = baseRadFull * 0.24;
          const trunkLatW = THREE.MathUtils.clamp(p.trunkLateralWidth ?? 1.0, 0.5, 2.5);
          stemMat.setPosition(
            Math.cos(ang) * fuseOff * trunkLatW,
            trunkStartY,
            Math.sin(ang) * fuseOff
          );
          stemMat.multiply(new THREE.Matrix4().makeRotationY(ang));
          // For colossal fused bundles (stems >= 5, e.g. Árbol del Tule), keep columns tightly fused and nearly vertical
          // all the way up to trunkSplitHeight before fanning out into master boughs (zero mid-trunk gaps!)
          const isFusedBundle = stems >= 5 && baseRadFull >= 0.55;
          const tiltRad = isFusedBundle
            ? (st === 0 ? 0.11 + (rand() - 0.5) * 0.04 : 0.055 + (rand() - 0.5) * 0.03)
            : (st === 0 ? 0.68 : 1.0) * (0.16 + spreadAmt * 0.48) + (rand() - 0.5) * 0.08;
          stemMat.multiply(new THREE.Matrix4().makeRotationZ(-tiltRad));
        } else {
          stemMat.multiply(new THREE.Matrix4().makeRotationY(ang));
          stemMat.multiply(new THREE.Matrix4().makeRotationZ(0.22 + rand() * 0.25));
        }
      }
      const agedHeightMult = agingLevel > 0.72 ? 1.0 - (agingLevel - 0.72) * 0.42 : 1.0;
      const effTreeH = Math.max(1.2, (p.height - trunkStartY) * agedHeightMult * (isMultiTree && st > 0 ? 0.84 + rand() * 0.14 : 1.0));
      const splitRatio = THREE.MathUtils.clamp(p.trunkSplitHeight ?? 0.35, 0.15, 0.75);
      const baseLen =
        effTreeH *
        (p.engine === 'shrub'
          ? 0.36
          : (p.trunkSplitCount ?? 1) > 1
          ? splitRatio
          : isMultiTree
          ? Math.max(0.34, splitRatio)
          : 0.42);
      growSympodial(stemMat, 0, baseLen, baseRad, radialSegsBase, undefined, `T${st}`);
    }
  }

  clusterVariants.forEach((v) => v.dispose());

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. VOLUMETRIC REPRESENTATION MODES (All 7 Styles across all engines)
  // ═══════════════════════════════════════════════════════════════════════════
  if (
    isVolumetricStyle &&
    (canopyNodes.length > 0 ||
      p.representationStyle === 'architectural_envelope' ||
      p.foliageType !== 'none')
  ) {
    const volGeo = generateVolumetricStyleCanopy({
      style: p.representationStyle,
      crownShape: p.crownShape || 'spherical',
      nodes: canopyNodes,
      treeHeight: p.height,
      trunkClearHeight: p.trunkClearHeight || 0.28,
      crownWidthRatio: p.crownWidthRatio || 0.42,
      metaballThreshold: p.metaballThreshold || 0.95,
      metaballResolution: p.metaballResolution || 18,
      clusterNoise: p.clusterNoise ?? 0.25,
      clusterFlatten: p.clusterFlatten ?? 0.25,
      subdivisionDetail: p.subdivisionDetail ?? 1,
      smoothShading: p.smoothShading ?? true,
      colorMain: colLeafMain,
      colorTip: colLeafTip,
      season: p.season,
      lod: q.polygonLod,
      rand,
    });
    if (volGeo) {
      foliageGeos.push(volGeo);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3B. INTERACTIVE FREEHAND SPLINE & SHADE PRUNING PASS
  // ═══════════════════════════════════════════════════════════════════════════
  // 1) Freehand Mode Spline Deformation (hand-drawn or preset trunk/stem curve)
  if (p.freehandSplinePts && p.freehandSplinePts.length >= 2) {
    applyFreehandSplineDeformation(trunkGeos, foliageGeos, p.freehandSplinePts, p.height);
  }

  // 2) Interactive Trim Brush + Shade Pruning + Deadwood Stripping
  const useCustomSculptMultiLayer = p.engine === 'custom_sculpt' && customSculptRes !== null && !isVolumetricStyle;

  const { prunedTrunkGeos, prunedFoliageGeos } = useCustomSculptMultiLayer
    ? { prunedTrunkGeos: [] as THREE.BufferGeometry[], prunedFoliageGeos: [] as THREE.BufferGeometry[] }
    : applyPruningAndShadeCulling(trunkGeos, foliageGeos, p, rand);

  // Tope de seguridad poligonal para copas colosales: si se supera el presupuesto, ralea con razón áurea
  // y amplía ligeramente cada clúster conservado alrededor de su centroide para mantener cobertura densa.
  if (!useCustomSculptMultiLayer && (p.radius || 0.25) > 0.95 && prunedFoliageGeos.length > 0) {
    const maxColossalFolTris =
      q.polygonLod === 'ultra' ? 320_000 : q.polygonLod === 'high' ? 215_000 : 145_000;
    const triCounts = prunedFoliageGeos.map((g) =>
      g.index ? Math.floor(g.index.count / 3) : Math.floor((g.attributes.position?.count ?? 0) / 3)
    );
    const totalColFolTris = triCounts.reduce((acc, c) => acc + c, 0);
    if (totalColFolTris > maxColossalFolTris) {
      const keepRatio = maxColossalFolTris / totalColFolTris;
      const expandScale = Math.min(1.28, Math.pow(1 / keepRatio, 0.32));
      const keptGeos: THREE.BufferGeometry[] = [];
      for (let i = 0; i < prunedFoliageGeos.length; i++) {
        const g = prunedFoliageGeos[i];
        if ((i * 0.61803398875) % 1 < keepRatio) {
          const posAttr = g.attributes.position as THREE.BufferAttribute | undefined;
          if (posAttr && posAttr.count > 0 && expandScale > 1.005) {
            let cx = 0;
            let cy = 0;
            let cz = 0;
            for (let vi = 0; vi < posAttr.count; vi++) {
              cx += posAttr.getX(vi);
              cy += posAttr.getY(vi);
              cz += posAttr.getZ(vi);
            }
            cx /= posAttr.count;
            cy /= posAttr.count;
            cz /= posAttr.count;
            for (let vi = 0; vi < posAttr.count; vi++) {
              posAttr.setXYZ(
                vi,
                cx + (posAttr.getX(vi) - cx) * expandScale,
                cy + (posAttr.getY(vi) - cy) * expandScale,
                cz + (posAttr.getZ(vi) - cz) * expandScale
              );
            }
            posAttr.needsUpdate = true;
          }
          keptGeos.push(g);
        } else {
          g.dispose();
        }
      }
      prunedFoliageGeos.length = 0;
      prunedFoliageGeos.push(...keptGeos);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  return assembleGeneratedTree({
    p,
    q,
    windUniform,
    maxAnisotropy,
    t0,
    rand,
    proceduralBranchNodes,
    useCustomSculptMultiLayer,
    customSculptRes,
    prunedTrunkGeos,
    prunedFoliageGeos,
  });
}
