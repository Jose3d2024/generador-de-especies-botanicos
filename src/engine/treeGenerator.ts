import * as THREE from 'three';

import {
  TreeParams,
  QualitySettings,
  MeshStats,
  TonalShaderMode,
  ProceduralBranchNodeInfo,
} from '../types/botany';

import {
  ensureStandardAttributes,
  generateFoliageCluster,
  createSucculentBlade,
  FoliageGenOptions,
} from './foliageGenerator';

import {
  generateCactusGeometry,
  mergeSafe,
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
  generatePhysicsVines,
} from './sculptingVineTools';

import {
  buildCleanCutWoodCap,
  buildRealisticWoodLimbTube,
  buildSculptedWoodKnotAndVeterancyMeshes,
  buildWeldedRootExtensions,
  createBlankSculptConfig,
  createSynchronizedRootSpecs,
  generateCustomSculptTreeGeometries,
  GeneratedSculptTreeGeometries,
  ParentWeldInfo,
  RootButtressSpec,
  WoodKnotSpec,
} from './sculptTreeBuilder';

import {
  DEFAULT_IVY_CONFIG,
  generateMeshCrawlingIvy,
} from './climbingIvyEngine';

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
  buildBotanicalMaterials,
} from './tree/botanicalMaterials';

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

export interface GeneratedTreeResult {
  group: THREE.Group;
  stats: MeshStats;
}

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
  const foliageRand = selSeeds ? createPRNG(effectiveFoliageSeed + 1013) : rand;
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

  const foliageOpts: FoliageGenOptions = {
    foliageType: p.foliageType,
    customElement: p.customElement,
    customLeaf: p.customLeaf,
    scale: p.leafScale,
    density: p.leafDensity,
    widthRatio: p.leafWidthRatio,
    bend: p.leafBend,
    petalOpenness: p.petalOpenness ?? p.customElement?.petalOpenness,
    colorMain: colLeafMain,
    colorTip: colLeafTip,
    colorFlower: colFlower,
    season: p.season,
    lod: q.polygonLod,
    needleLength: p.needleLength,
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
      if (p.customLeaf) {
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
          buildCustomLeafCluster(p.customLeaf, p.leafScale * 0.95, p.leafDensity, q.polygonLod, rand),
          buildCustomLeafCluster(p.customLeaf, p.leafScale * 0.88, p.leafDensity, q.polygonLod, rand),
        ];
        const upAxis = new THREE.Vector3(0, 1, 0);
        const alignQuat = new THREE.Quaternion();
        const rotMat = new THREE.Matrix4();
        anchors.forEach((anchor, idx) => {
          const clone = templates[idx % templates.length].clone();
          const sc = (0.84 + rand() * 0.32) * anchor.scaleMult;
          clone.scale(sc, sc, sc);
          clone.rotateY(idx * 2.39996 + rand() * 0.35);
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
    const agedBaseRadius = (p.radius || 0.28) * (1.0 + agingLevel * 0.90);
    const agedRootCount = Math.min(10, rootCount + Math.round(agingLevel * 3));
    const agedRootSpread = (p.rootLength ?? 1.2) * (1.0 + agingLevel * 0.55);
    const rootThickMult = p.rootThickness ?? 1.0;
    const rSegs = Math.max(8, radialSegsBase);

    synchronizedRootSpecs = createSynchronizedRootSpecs(
      agedRootCount,
      agedBaseRadius,
      agedRootSpread,
      rand
    );

    const weldedRoots = buildWeldedRootExtensions(
      new THREE.Vector3(0, 0, 0),
      agedBaseRadius,
      synchronizedRootSpecs,
      (pts, rStart, rEnd, isSubRoot) =>
        buildRealisticWoodLimbTube(pts, {
          rStart,
          rEnd,
          tubularSegs: isSubRoot ? 14 : 24,
          radialSegs: isSubRoot ? 8 : Math.min(14, Math.max(12, rSegs)),
          roughnessAmt: (p.barkRoughness ?? 0.8) * 0.45 * (1.0 + agingLevel * 0.65),
          colBaseHex: colTrunk,
          colSecondaryHex: colTrunk,
          isTrunk: false,
          hasParentCollar: true,
          isRoot: true,
          emitWeldMask: true,
          rand,
          barkType: p.barkType,
        }),
      rand,
      rootThickMult,
      agingLevel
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
    const culmCount = 4 + p.leafDensity;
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
                const latShoot = pickCluster(shootScale * (0.76 + rand() * 0.18));
                if (latShoot) {
                  const sm = latMat.clone();
                  sm.multiply(
                    new THREE.Matrix4().makeTranslation(0, latLen * (clearInnerPineCanopy ? 0.65 : 0.35), 0)
                  );
                  sm.multiply(
                    new THREE.Matrix4().makeRotationY((rand() - 0.5) * 0.8)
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
                    (bs + w) * GOLDEN_ANGLE + rand() * 0.6
                  )
                );
                wm.multiply(
                  new THREE.Matrix4().makeRotationX(0.38 + (rand() - 0.5) * 0.35)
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
                  new THREE.Matrix4().makeRotationZ(-0.18 + (rand() - 0.5) * 0.2)
                );
                tm.multiply(
                  new THREE.Matrix4().makeRotationY((rand() - 0.5) * 0.5)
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
          am.multiply(new THREE.Matrix4().makeRotationY((ap / 3) * Math.PI * 2 + rand() * 0.4));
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
    const stems = p.engine === 'shrub' ? Math.max(3, p.branchCount + 1) : 1;
    const apicalDom = THREE.MathUtils.clamp(p.apicalDominance ?? 0.55, 0.1, 0.95);
    const isConiferFoliage = p.foliageType.startsWith('needles_');
    const stCurves = p.speedTreeCurves?.enabled ? p.speedTreeCurves : undefined;
    const spForces = p.spatialForces?.enabled ? p.spatialForces : undefined;
    const orgTopo = p.organTopology?.enabled ? p.organTopology : undefined;

    function growSympodial(
      matrix: THREE.Matrix4,
      level: number,
      length: number,
      radius: number,
      radialSegs: number,
      parentWeld?: ParentWeldInfo,
      nodeId = 'T0',
      isLeaderContinuation = false
    ) {
      const ov = p.branchOverrides?.[nodeId];
      const currMat = matrix.clone();

      // Apply individual branch node orientation overrides (Pitch / Yaw)
      if (ov?.yawDeg) {
        currMat.multiply(new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(ov.yawDeg)));
      }
      if (ov?.pitchDeg) {
        currMat.multiply(new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(ov.pitchDeg)));
      }

      const effLength = Math.max(0.15, length * (ov?.lengthMult ?? 1.0));
      const effRadius = Math.max(0.008, radius * (ov?.radiusMult ?? 1.0));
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

      const steps = level === 0 ? branchStepsBase + 1 : Math.max(2, branchStepsBase - 1);
      const stepLen = effLenAged / steps;
      let currRad = effRadius;
      let wasPrunedByForce = false;

      // Collect continuous 3D centerline points for the entire branch (eliminates all segment cuts & gaps!)
      const branchPts: THREE.Vector3[] = [];
      if (level > 0) {
        const parentR = parentWeld ? parentWeld.radius : effRadius / 0.72;
        const isLateralBranch = nodeId.includes('_S');
        if (isLateralBranch) {
          // Lateral branch: start at ~42% of parent radius inside the trunk (never past the bark skin, never crossing the far side)
          const lateralEmbed = Math.min(stepLen * 0.28, parentR * 0.42);
          branchPts.push(startPos.clone().addScaledVector(startDir, lateralEmbed));
        } else {
          // Tip fork / leader continuation: start collinearly behind startPos (no short-chord duplicate point
          // so CatmullRomCurve3 never overshoots or twists, while burying the collar cleanly inside parent tip)
          const tipTuck = Math.min(
            stepLen * 0.34,
            Math.max(0.018, effRadius * (isLeaderContinuation ? 0.75 : 1.15))
          );
          branchPts.push(startPos.clone().addScaledVector(startDir, -tipTuck));
        }
      } else {
        branchPts.push(startPos);
      }

      for (let s = 0; s < steps; s++) {
        const stepFrac = (s + 1) / steps;
        const nextRad =
          level === 0 && stCurves
            ? Math.max(
                0.012,
                effRadius *
                  THREE.MathUtils.clamp(
                    evaluateParametricCurve(stCurves.trunkRadiusProfile, stepFrac),
                    0.06,
                    1.35
                  )
              )
            : currRad * Math.pow(p.taper, 1 / steps);

        if (spForces) {
          const sf = applySpatialForcesToMatrix(currMat, level, stepFrac, spForces);
          if (sf.pruned) {
            wasPrunedByForce = true;
            break;
          }
        }

        // The Grove Bio-Simulation: Bend by Weight (cantilever droop + upward young shoots) & Favor Bright (Light Voxel Grid)
        if (groveSim && level > 0) {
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
            level >= maxLevels - 2 &&
            s > 0
        );
        if (
          !isVolumetricStyle &&
          (isConiferFoliage || clotheLateralTwigs) &&
          level >= (isConiferFoliage && maxLevels >= 5 ? maxLevels - 1 : maxLevels - 2) &&
          s > 0
        ) {
          for (const side of [-1, 1]) {
            const midCluster = pickCluster(clotheLateralTwigs ? 0.72 + rand() * 0.28 : 0.68 + rand() * 0.25);
            if (midCluster) {
              const mm = currMat.clone();
              mm.multiply(
                new THREE.Matrix4().makeTranslation(0, stepLen * 0.5, 0)
              );
              mm.multiply(
                new THREE.Matrix4().makeRotationX(side * (0.65 + rand() * 0.35))
              );
              mm.multiply(
                new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2)
              );
              midCluster.applyMatrix4(mm);
              foliageGeos.push(midCluster);
            }
          }
        }

        currMat.multiply(new THREE.Matrix4().makeTranslation(0, stepLen, 0));
        branchPts.push(new THREE.Vector3().setFromMatrixPosition(currMat));

        const leaderStraightness = level === 0 ? 1.0 - apicalDom * 0.65 : 1.0;
        const agedGnarl = p.gnarl + agingLevel * 0.32;
        const curveStrength =
          (level === 0 ? agedGnarl * 0.35 : p.noise * 0.55 + agedGnarl * 0.35) *
          leaderStraightness;
        currMat.multiply(
          new THREE.Matrix4().makeRotationFromEuler(
            new THREE.Euler(
              (nodeRand() - 0.5) * curveStrength,
              (nodeRand() - 0.5) * curveStrength * 0.5,
              (nodeRand() - 0.5) * curveStrength
            )
          )
        );

        if (level > 0) {
          const gravEffect =
            (p.engine === 'weeping' ? Math.min(-0.25, p.gravity) : p.gravity) +
            (ov?.droopDelta ?? 0) +
            agingLevel * 0.38;
          const curveGravDelta = stCurves
            ? (evaluateParametricCurve(stCurves.branchGravityProfile, (s + 0.5) / steps) - 0.5) * 1.4
            : 0;
          currMat.multiply(new THREE.Matrix4().makeRotationX(-(gravEffect + curveGravDelta) * 0.24));
        }

        const splitStartStep = Math.floor(
          steps * (p.trunkClearHeight || p.trunkSplitHeight || 0.3)
        );
        const propStepStrength = THREE.MathUtils.clamp(p.proportionalSteps ?? 0, 0, 1);
        const isProportionalTier = propStepStrength > 0.15 ? s % 2 === 0 : true;
        if (
          level < maxLevels - 1 &&
          s >= splitStartStep &&
          s < steps - 1 &&
          isProportionalTier &&
          rand() < 0.68 + propStepStrength * 0.25
        ) {
          const whorlBranchesHere =
            propStepStrength > 0.45 && level <= 1 ? Math.min(3, Math.round(1 + propStepStrength * 2)) : 1;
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

              growSympodial(
                sideMat,
                level + 1,
                effLength * p.decay * 0.82 * envScale,
                nextRad * 0.72,
                Math.max(3, radialSegs - 2),
                {
                  center: posNow.clone(),
                  axis: parentAxisNow,
                  radius: nextRad,
                },
                `${nodeId}_S${s}_${wb}`
              );
            }
          }
        }

        currRad = nextRad;
      }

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
        const effRadial = Math.max(5, Math.round(baseRadial * radMult) + knotRadBoost);
        const limbTube = buildRealisticWoodLimbTube(branchPts, {
          rStart: effRadius,
          rEnd: Math.max(0.005, currRad),
          tubularSegs: effTubular,
          radialSegs: effRadial,
          roughnessAmt: (p.barkRoughness ?? 0.8) * 0.42,
          colBaseHex: colTrunk,
          colSecondaryHex: colTrunk,
          isTrunk: level === 0,
          hasParentCollar: level > 0,
          maxParentRadius: parentWeld ? parentWeld.radius : level > 0 ? effRadius / 0.72 : undefined,
          isLeaderContinuation,
          parentWeld,
          hasChildrenAtTip: !wasPrunedByForce && !wasBrokenByAging && level < maxLevels - 1,
          hasCleanCutTip: wasBrokenByAging,
          emitWeldMask: true,
          rand: nodeRand,
          barkType: p.barkType,
          radiusProfileCurve: level === 0 && stCurves ? stCurves.trunkRadiusProfile : undefined,
          basalFlareBoost: level === 0 && stCurves ? (stCurves.basalFlareBoost ?? 0) : 0,
          curvatureOptimization:
            orgTopo?.curvatureOptimization ?? (isUltraLOD ? 0.15 : isHighLOD ? 0.48 : 0.65),
          rootButtressSpecs: level === 0 ? synchronizedRootSpecs : undefined,
          knots: level === 0 ? agingTrunkKnots : undefined,
          veteranTrunk: level === 0 ? agingVeteranTrunk : undefined,
        });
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
            const reachesGround = nodeRand() < 0.45;
            const targetY = reachesGround ? -0.06 : anchor.y * (0.22 + nodeRand() * 0.42);
            const dropH = anchor.y - targetY;
            if (dropH < 0.65) continue;
            const swayX = (nodeRand() - 0.5) * 0.16;
            const swayZ = (nodeRand() - 0.5) * 0.16;
            const aerialPts = [
              anchor.clone(),
              new THREE.Vector3(anchor.x + swayX * 0.5, anchor.y - dropH * 0.35, anchor.z + swayZ * 0.5),
              new THREE.Vector3(anchor.x - swayX * 0.4, anchor.y - dropH * 0.72, anchor.z + swayZ * 0.6),
              new THREE.Vector3(anchor.x + swayX * 0.2, targetY, anchor.z - swayZ * 0.2),
            ];
            const arRad = reachesGround
              ? THREE.MathUtils.clamp(0.028 + nodeRand() * 0.018, 0.022, currRad * 0.48)
              : THREE.MathUtils.clamp(0.014 + nodeRand() * 0.010, 0.012, currRad * 0.28);
            const aerialGeo = buildRealisticWoodLimbTube(aerialPts, {
              rStart: arRad,
              rEnd: reachesGround ? arRad * 1.15 : arRad * 0.55,
              tubularSegs: 10,
              radialSegs: 6,
              roughnessAmt: (p.barkRoughness ?? 0.7) * 0.35,
              colBaseHex: colTrunk,
              colSecondaryHex: colTrunk,
              isTrunk: false,
              hasParentCollar: false,
              emitWeldMask: true,
              rand: nodeRand,
              barkType: p.barkType,
            });
            trunkGeos.push(aerialGeo);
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
      const isSubTip = level === maxLevels - 2 && p.leafDensity >= 3 && !groveSim?.onlyOnTips;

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

      if ((isTip || isSubTip) && !isShadedDeadInterior && !blockedByOnlyOnTips && !isStagDeadwoodTip) {
        recordCanopyNode(currMat, p.leafScale * (isTip ? 0.92 : 0.72));
        if (lightGrid) {
          lightGrid.registerShade(new THREE.Vector3().setFromMatrixPosition(currMat), isTip ? 0.38 : 0.24);
        }

        if (!isVolumetricStyle) {
          const folMult = orgTopo ? orgTopo.foliageDetailMult : 1.0;
          const maxTipClusters = p.customLeaf
            ? maxLevels >= 5
              ? 2
              : 3
            : isConiferFoliage && maxLevels >= 5
            ? 4
            : 6;
          const clusterCount = isTip
            ? Math.max(
                1,
                Math.min(
                  maxTipClusters,
                  Math.round(p.leafDensity * (isConiferFoliage ? 0.65 : 0.62) * folMult)
                )
              )
            : p.customLeaf && maxLevels >= 5
            ? 0
            : isConiferFoliage
            ? 1
            : folMult < 0.65
            ? 0
            : 1;
          for (let c = 0; c < clusterCount; c++) {
            const seasonScale = p.season === 'winter' ? 0.55 : 1.0;
            const sc = (0.78 + rand() * 0.38) * seasonScale;
            const leafGeo = pickCluster(sc);
            if (leafGeo) {
              const lm = currMat.clone();
              if (c > 0) {
                // Slide back along the wooden branch segment (0, -y, 0) instead of floating off to the side in mid-air!
                lm.multiply(
                  new THREE.Matrix4().makeTranslation(
                    0,
                    -stepLen * Math.min(0.75, c * 0.22),
                    0
                  )
                );
              }
              if (
                p.engine !== 'weeping' &&
                p.foliageType !== 'weeping_strands'
              ) {
                lm.multiply(
                  new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2)
                );
                lm.multiply(
                  new THREE.Matrix4().makeRotationZ((rand() - 0.5) * 0.55)
                );
                lm.multiply(
                  new THREE.Matrix4().makeRotationX((rand() - 0.5) * 0.55)
                );
              }
              leafGeo.applyMatrix4(lm);
              foliageGeos.push(leafGeo);
            }
          }
        }
      }

      if (isTip || (isShadedDeadInterior && !groveSim?.keepDeadShadedTwigs)) return;

      const splitForks = Math.max(1, Math.min(4, Math.round(p.trunkSplitCount ?? 1)));
      const children =
        level === 0
          ? Math.max(2, p.branchCount, splitForks)
          : rand() < 0.65
          ? p.branchCount
          : Math.max(2, p.branchCount - 1);
      const baseSpin = rand() * Math.PI * 2;
      const tipParentCenter = new THREE.Vector3().setFromMatrixPosition(currMat);
      const tipParentAxis = new THREE.Vector3(0, 1, 0)
        .transformDirection(currMat)
        .normalize();
      for (let i = 0; i < children; i++) {
        if (i > 0 && p.pruneRatio > 0.02 && rand() < p.pruneRatio) continue;

        const childMat = currMat.clone();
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

        childMat.multiply(
          new THREE.Matrix4().makeRotationY(
            baseSpin + (i / children) * Math.PI * 2 + (rand() - 0.5) * 0.35
          )
        );
        childMat.multiply(new THREE.Matrix4().makeRotationZ(tiltAngle));

        const topLenCurveMult = stCurves
          ? 0.3 + 1.3 * evaluateParametricCurve(stCurves.parentLengthCurve, 1.0)
          : 1.0;
        const lenFactor =
          (isCodominantSplit
            ? 0.98 + rand() * 0.14
            : isApicalContinuation
            ? 1.08
            : 0.88 + rand() * 0.22) * topLenCurveMult;
        const isLeaderChild = isApicalContinuation || i === 0;
        growSympodial(
          childMat,
          level + 1,
          effLength * p.decay * lenFactor,
          currRad * (isLeaderChild ? 1.0 : isCodominantSplit ? 0.92 : 0.84),
          Math.max(3, radialSegs - 2),
          {
            center: tipParentCenter.clone(),
            axis: tipParentAxis,
            radius: currRad,
          },
          `${nodeId}_${i}`,
          isLeaderChild
        );
      }
    }

    for (let st = 0; st < stems; st++) {
      const stemMat = new THREE.Matrix4().makeTranslation(0, trunkStartY, 0);
      if (stems > 1) {
        const ang = (st / stems) * Math.PI * 2 + rand() * 0.3;
        stemMat.multiply(new THREE.Matrix4().makeRotationY(ang));
        stemMat.multiply(
          new THREE.Matrix4().makeRotationZ(0.22 + rand() * 0.25)
        );
      }
      const agedHeightMult = agingLevel > 0.72 ? 1.0 - (agingLevel - 0.72) * 0.42 : 1.0;
      const effTreeH = Math.max(1.2, (p.height - trunkStartY) * agedHeightMult);
      const splitRatio = THREE.MathUtils.clamp(p.trunkSplitHeight ?? 0.35, 0.15, 0.75);
      const baseLen =
        effTreeH *
        (p.engine === 'shrub'
          ? 0.36
          : (p.trunkSplitCount ?? 1) > 1
          ? splitRatio
          : 0.42);
      const baseRad =
        p.radius *
        (p.engine === 'shrub' ? 0.65 : 1.0) *
        (1.0 + agingLevel * 0.90);
      growSympodial(stemMat, 0, baseLen, baseRad, radialSegsBase);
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

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. ASSEMBLE COMPOSITE THREE.GROUP & COMPUTE METRICS + DIMENSIONS
  // ═══════════════════════════════════════════════════════════════════════════
  const group = new THREE.Group();
  group.name = `Arborea_${p.presetId}_${p.seed}`;

  let trunkTris = 0;
  let foliageTris = 0;
  let totalVerts = 0;
  let drawCalls = 0;

  if (useCustomSculptMultiLayer && customSculptRes) {
    const sculptCfg = p.sculptTree || createBlankSculptConfig();
    group.userData.resolvedSculptLimbs = customSculptRes.resolvedLimbs;

    if (customSculptRes.resolvedLimbs.length === 0) {
      const ringGeo = new THREE.RingGeometry(0.42, 0.56, 36);
      ringGeo.rotateX(-Math.PI / 2);
      ringGeo.translate(0, 0.025, 0);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#34d399',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const guideRing = new THREE.Mesh(ringGeo, ringMat);
      guideRing.name = 'Sculpt_Origin_Guide';
      group.add(guideRing);

      const innerDot = new THREE.CircleGeometry(0.14, 20);
      innerDot.rotateX(-Math.PI / 2);
      innerDot.translate(0, 0.026, 0);
      const dotMesh = new THREE.Mesh(
        innerDot,
        new THREE.MeshBasicMaterial({
          color: '#a7f3d0',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        })
      );
      dotMesh.name = 'Sculpt_Origin_Guide_Dot';
      group.add(dotMesh);

      // Pre-warm bark & foliage textures and GPU shader programs so the first drawn stroke has 0ms compile latency
      const warmMats = buildBotanicalMaterials(
        {
          ...p,
          barkType: sculptCfg.trunkBarkType,
          barkRoughness: sculptCfg.trunkRoughness,
          colorTrunk: sculptCfg.trunkColor,
          tonalMode: sculptCfg.leaves.tonalMode || 'natural_botanical',
          colorLeafMain: sculptCfg.leaves.colorMain,
          colorLeafTip: sculptCfg.leaves.colorTip,
          translucency: sculptCfg.leaves.translucency,
          wetnessGloss: sculptCfg.leaves.glossiness,
          representationStyle: 'botanical_leaves',
        },
        q,
        windUniform,
        maxAnisotropy
      );
      const warmGeo = ensureStandardAttributes(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -5, 0),
        new THREE.Vector3(0.001, -5, 0),
        new THREE.Vector3(0, -5, 0.001),
      ]));
      const warmBark = new THREE.Mesh(warmGeo, warmMats.barkMaterial);
      warmBark.frustumCulled = false;
      warmBark.raycast = () => {};
      const warmFol = new THREE.Mesh(warmGeo.clone(), warmMats.foliageMaterial);
      warmFol.frustumCulled = false;
      warmFol.raycast = () => {};
      group.add(warmBark, warmFol);

      return {
        group,
        stats: {
          triangles: 0,
          vertices: 0,
          trunkTriangles: 0,
          foliageTriangles: 0,
          crownDiameterM: 3.5,
          treeHeightM: 4.5,
          drawCalls: 2,
          generationTimeMs: Math.round((performance.now() - t0) * 10) / 10,
        },
      };
    }

    // Apply interactive Trim Brush / Shade Pruning independently per layer
    const trunkTrimRes = applyPruningAndShadeCulling(customSculptRes.trunkGeos, [], p, rand);
    const rootTrimRes = applyPruningAndShadeCulling(customSculptRes.rootGeos, [], p, rand);
    const leafTrimRes = applyPruningAndShadeCulling([], customSculptRes.leafGeos, p, rand);
    const flowerTrimRes = applyPruningAndShadeCulling([], customSculptRes.flowerGeos, p, rand);
    const seedTrimRes = applyPruningAndShadeCulling([], customSculptRes.seedGeos, p, rand);
    const fruitTrimRes = applyPruningAndShadeCulling([], customSculptRes.fruitGeos, p, rand);

    prunedTrunkGeos.push(...trunkTrimRes.prunedTrunkGeos, ...rootTrimRes.prunedTrunkGeos);
    prunedFoliageGeos.push(...leafTrimRes.prunedFoliageGeos, ...flowerTrimRes.prunedFoliageGeos);

    const addWoodLayer = (
      geos: THREE.BufferGeometry[],
      meshName: string,
      barkType: TreeParams['barkType'],
      colorHex: string,
      roughness: number
    ) => {
      const merged = mergeSafe(geos);
      if (!merged) return;
      const layerMats = buildBotanicalMaterials(
        {
          ...p,
          barkType,
          barkRoughness: roughness,
          colorTrunk: colorHex,
          colorAccent: sculptCfg.trunkSecondaryColor,
          tonalMode: 'natural_botanical',
        },
        q,
        windUniform,
        maxAnisotropy
      );
      layerMats.foliageMaterial.dispose();
      const mesh = new THREE.Mesh(merged, layerMats.barkMaterial);
      mesh.name = meshName;
      mesh.castShadow = q.shaderQuality !== 'unlit';
      mesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(mesh);
      trunkTris += merged.index
        ? Math.round(merged.index.count / 3)
        : Math.round(merged.attributes.position.count / 3);
      totalVerts += merged.attributes.position.count;
      drawCalls++;
    };

    const addFoliageLayer = (
      geos: THREE.BufferGeometry[],
      meshName: string,
      layerTonal: TonalShaderMode,
      colMain: string,
      colTip: string,
      translucency: number,
      glossiness: number
    ) => {
      const merged = mergeSafe(geos);
      if (!merged) return;
      const layerMats = buildBotanicalMaterials(
        {
          ...p,
          customLeaf: meshName === 'Sculpt_Leaves' ? p.customLeaf : null,
          tonalMode: layerTonal,
          colorLeafMain: colMain,
          colorLeafTip: colTip,
          colorFlower: colTip,
          colorAccent: colTip,
          translucency,
          wetnessGloss: glossiness,
          representationStyle: 'botanical_leaves',
        },
        q,
        windUniform,
        maxAnisotropy
      );
      layerMats.barkMaterial.dispose();
      const mesh = new THREE.Mesh(merged, layerMats.foliageMaterial);
      mesh.name = meshName;
      mesh.castShadow = q.shaderQuality !== 'unlit';
      mesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(mesh);
      foliageTris += Math.round(merged.attributes.position.count / 3);
      totalVerts += merged.attributes.position.count;
      drawCalls++;
    };

    const effTrunkBark = p.barkType || sculptCfg.trunkBarkType || 'fissured';
    const effRootBark = p.barkType || sculptCfg.rootBarkType || 'fissured';

    addWoodLayer(
      trunkTrimRes.prunedTrunkGeos,
      'Trunk_And_Branches',
      effTrunkBark,
      sculptCfg.trunkColor,
      sculptCfg.trunkRoughness
    );
    addWoodLayer(
      rootTrimRes.prunedTrunkGeos,
      'Sculpt_Roots',
      effRootBark,
      sculptCfg.rootColor,
      sculptCfg.trunkRoughness
    );
    addFoliageLayer(
      leafTrimRes.prunedFoliageGeos,
      'Sculpt_Leaves',
      sculptCfg.leaves.tonalMode,
      sculptCfg.leaves.colorMain,
      sculptCfg.leaves.colorTip,
      sculptCfg.leaves.translucency,
      sculptCfg.leaves.glossiness
    );
    addFoliageLayer(
      flowerTrimRes.prunedFoliageGeos,
      'Sculpt_Flowers',
      sculptCfg.flowers.tonalMode,
      sculptCfg.flowers.colorPetal,
      sculptCfg.flowers.colorCenter,
      sculptCfg.flowers.translucency,
      sculptCfg.flowers.glossiness
    );
    addFoliageLayer(
      seedTrimRes.prunedFoliageGeos,
      'Sculpt_Seeds',
      sculptCfg.seeds.tonalMode,
      sculptCfg.seeds.colorMain,
      sculptCfg.seeds.colorAccent,
      0.04,
      sculptCfg.seeds.glossiness
    );
    addFoliageLayer(
      fruitTrimRes.prunedFoliageGeos,
      'Sculpt_Fruits',
      sculptCfg.fruits.tonalMode,
      sculptCfg.fruits.colorMain,
      sculptCfg.fruits.colorHighlight,
      sculptCfg.fruits.translucency,
      sculptCfg.fruits.glossiness
    );
  } else {
    const { barkMaterial, foliageMaterial } = buildBotanicalMaterials(p, q, windUniform, maxAnisotropy);

    const mergedTrunk = mergeSafe(prunedTrunkGeos);
    const mergedFoliage = mergeSafe(prunedFoliageGeos);

    if (mergedTrunk) {
      const trunkMesh = new THREE.Mesh(mergedTrunk, barkMaterial);
      trunkMesh.name = 'Trunk_And_Branches';
      trunkMesh.castShadow = q.shaderQuality !== 'unlit';
      trunkMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(trunkMesh);
      trunkTris = mergedTrunk.index
        ? Math.round(mergedTrunk.index.count / 3)
        : Math.round(mergedTrunk.attributes.position.count / 3);
      totalVerts += mergedTrunk.attributes.position.count;
      drawCalls++;
    } else {
      barkMaterial.dispose();
    }

    if (mergedFoliage) {
      const foliageMesh = new THREE.Mesh(mergedFoliage, foliageMaterial);
      foliageMesh.name = 'Foliage_And_Canopy';
      foliageMesh.castShadow = q.shaderQuality !== 'unlit';
      foliageMesh.receiveShadow = q.shaderQuality !== 'unlit';
      foliageMesh.renderOrder = p.canopyOpacity < 0.98 ? 2 : 0;
      group.add(foliageMesh);
      foliageTris = Math.round(mergedFoliage.attributes.position.count / 3);
      totalVerts += mergedFoliage.attributes.position.count;
      drawCalls++;
    } else {
      foliageMaterial.dispose();
    }
  }

  // 4A. Physics-Based Vine & Aerial Root Generator (independent bark/wood & leaf/flower materials)
  if (p.vineEnabled) {
    const { vineStemGeos, vineLeafGeos, vineFlowerGeos } = generatePhysicsVines(
      prunedTrunkGeos,
      prunedFoliageGeos,
      p,
      rand,
      q.polygonLod
    );
    const mergedVineStems = mergeSafe(vineStemGeos);
    const mergedVineLeaves = mergeSafe(vineLeafGeos);
    const mergedVineFlowers = mergeSafe(vineFlowerGeos);

    const vineParams: TreeParams = {
      ...p,
      barkType:
        p.vineBarkType ||
        (p.vineStyle === 'strangler_banyan_web'
          ? 'strangler_vine_lattice'
          : 'mossy_deadwood'),
      tonalMode: 'natural_botanical',
      colorTrunk: p.vineStemColor || '#5a3d28',
      colorLeafMain: p.vineColor || '#2d6a3e',
      colorLeafTip: p.vineLeafTipColor || '#66bb6a',
      colorFlower: p.vineFlowerColor || '#c084fc',
      colorAccent: p.vineFlowerCenterColor || '#fde047',
      wetnessGloss: 0.28,
      representationStyle: 'botanical_leaves',
      canopyOpacity: 1.0,
    };
    const vineMats = buildBotanicalMaterials(vineParams, q, windUniform, maxAnisotropy);

    if (mergedVineStems) {
      const vineStemMesh = new THREE.Mesh(mergedVineStems, vineMats.barkMaterial);
      vineStemMesh.name = 'Vine_Stems';
      vineStemMesh.castShadow = q.shaderQuality !== 'unlit';
      vineStemMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(vineStemMesh);
      trunkTris += Math.round(mergedVineStems.attributes.position.count / 3);
      totalVerts += mergedVineStems.attributes.position.count;
      drawCalls++;
    } else {
      vineMats.barkMaterial.dispose();
    }

    if (mergedVineLeaves) {
      const vineLeafMesh = new THREE.Mesh(mergedVineLeaves, vineMats.foliageMaterial);
      vineLeafMesh.name = 'Vine_Leaves';
      vineLeafMesh.castShadow = q.shaderQuality !== 'unlit';
      vineLeafMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(vineLeafMesh);
      foliageTris += Math.round(mergedVineLeaves.attributes.position.count / 3);
      totalVerts += mergedVineLeaves.attributes.position.count;
      drawCalls++;
    }

    if (mergedVineFlowers) {
      const vineFlowerMesh = new THREE.Mesh(mergedVineFlowers, vineMats.foliageMaterial);
      vineFlowerMesh.name = 'Vine_Flowers';
      vineFlowerMesh.castShadow = q.shaderQuality !== 'unlit';
      vineFlowerMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(vineFlowerMesh);
      foliageTris += Math.round(mergedVineFlowers.attributes.position.count / 3);
      totalVerts += mergedVineFlowers.attributes.position.count;
      drawCalls++;
    }

    if (!mergedVineLeaves && !mergedVineFlowers) {
      vineMats.foliageMaterial.dispose();
    }
  }

  // 4B. Climbing Ivy 3D (mesh-crawling procedural ivy with independent shader & ornaments)
  if (p.ivyConfig?.enabled) {
    const ivyCfg = { ...DEFAULT_IVY_CONFIG, ...p.ivyConfig };
    const { stemGeo, foliageGeo, ornamentGeo } = generateMeshCrawlingIvy(
      prunedTrunkGeos,
      prunedFoliageGeos,
      p,
      rand,
      q.polygonLod
    );
    const ivyParams: TreeParams = {
      ...p,
      barkType: ivyCfg.barkType,
      tonalMode: ivyCfg.tonalMode,
      colorTrunk: ivyCfg.colorStem,
      colorLeafMain: ivyCfg.colorLeafBase,
      colorLeafTip: ivyCfg.colorLeafTip,
      colorFlower: ivyCfg.colorOrnament,
      colorAccent: ivyCfg.colorOrnament,
      emissiveIntensity: ivyCfg.glowIntensity,
      wetnessGloss: ivyCfg.glossiness,
      iridescenceAmount: ivyCfg.iridescence,
      representationStyle: 'botanical_leaves',
      canopyOpacity: 1.0,
    };
    const ivyMats = buildBotanicalMaterials(ivyParams, q, windUniform, maxAnisotropy);

    if (stemGeo) {
      const ivyStemMesh = new THREE.Mesh(stemGeo, ivyMats.barkMaterial);
      ivyStemMesh.name = 'Ivy_Generator_Stems';
      ivyStemMesh.castShadow = q.shaderQuality !== 'unlit';
      ivyStemMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(ivyStemMesh);
      trunkTris += Math.round(stemGeo.attributes.position.count / 3);
      totalVerts += stemGeo.attributes.position.count;
      drawCalls++;
    } else {
      ivyMats.barkMaterial.dispose();
    }

    if (foliageGeo) {
      const ivyLeafMesh = new THREE.Mesh(foliageGeo, ivyMats.foliageMaterial);
      ivyLeafMesh.name = 'Ivy_Generator_Foliage';
      ivyLeafMesh.castShadow = q.shaderQuality !== 'unlit';
      ivyLeafMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(ivyLeafMesh);
      foliageTris += Math.round(foliageGeo.attributes.position.count / 3);
      totalVerts += foliageGeo.attributes.position.count;
      drawCalls++;
    }

    if (ornamentGeo) {
      const ivyOrnMesh = new THREE.Mesh(ornamentGeo, ivyMats.foliageMaterial);
      ivyOrnMesh.name = 'Ivy_Generator_Ornaments';
      ivyOrnMesh.castShadow = q.shaderQuality !== 'unlit';
      ivyOrnMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(ivyOrnMesh);
      foliageTris += Math.round(ornamentGeo.attributes.position.count / 3);
      totalVerts += ornamentGeo.attributes.position.count;
      drawCalls++;
    }

    if (!foliageGeo && !ornamentGeo) {
      ivyMats.foliageMaterial.dispose();
    }
  }

  const bbox = new THREE.Box3().setFromObject(group);
  const rawH = bbox.isEmpty() ? p.height : Math.round((bbox.max.y - Math.min(0, bbox.min.y)) * 10) / 10;
  const rawD = bbox.isEmpty() ? p.height * 0.7 : Math.round(Math.max(bbox.max.x - bbox.min.x, bbox.max.z - bbox.min.z) * 10) / 10;
  const treeHeightM = Number.isFinite(rawH) && rawH > 0 ? rawH : p.height;
  const crownDiameterM = Number.isFinite(rawD) && rawD > 0 ? rawD : p.height * 0.7;

  const generationTimeMs = Math.round((performance.now() - t0) * 10) / 10;

  group.userData.proceduralBranchNodes = proceduralBranchNodes;

  return {
    group,
    stats: {
      triangles: trunkTris + foliageTris,
      vertices: totalVerts,
      trunkTriangles: trunkTris,
      foliageTriangles: foliageTris,
      crownDiameterM,
      treeHeightM,
      drawCalls,
      generationTimeMs,
    },
  };
}
