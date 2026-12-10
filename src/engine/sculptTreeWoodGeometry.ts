import * as THREE from 'three';
import {
  BarkType,
  CurveControlPoint,
  CustomSculptTreeConfig,
  LocalDetailZone,
  PolygonLOD,
  SculptBaseContourProfile,
  SculptLimbArchetype,
  SculptLimbKind,
  SculptLimbNode,
  SculptRootStyle,
  SurfaceSculptStamp,
  TreeParams,
  VeteranTrunkConfig,
} from '../types/botany';
import { ensureStandardAttributes, colorizeGeometryGradient } from './foliageGenerator';
import { isBarkWithIntrinsicColor } from './proceduralTextures';
import {
  buildCapDome,
  buildConiferNeedleTuft,
  mergeSimpleParts,
} from './sculptTreePrimitives';
import { samplePolarContour } from './sculptTreePresets';
import { evaluateParametricCurve } from '../utils/speedTreeCurves';

export interface ResolvedSculptLimb {
  id: string;
  kind: SculptLimbKind;
  level: number;
  parentId: string | null;
  points: THREE.Vector3[];
  curve: THREE.CatmullRomCurve3;
  radiusStart: number;
  radiusEnd: number;
}

export interface WoodKnotSpec {
  t: number;          // 0..1 position along tube
  angleRad: number;   // 0..2PI radial angle
  radius: number;     // 0.2..2.0 knot scale
  depth: number;      // 0..1 hollow depth / scar
  type?: 'callus_scar' | 'branch_stub' | 'hollow_cavity';
  stubLength?: number;
}

export interface ChildBranchSocket {
  t: number;
  dir: THREE.Vector3;
  radius: number;
}

export interface ParentWeldUvFrame {
  center: THREE.Vector3;
  axis: THREE.Vector3;
  normal: THREE.Vector3;
  binormal: THREE.Vector3;
  vAtTip: number;
  perimeterScale: number;
  tileSize: number;
  uStart: number;
  ellipseScaleX: number;
  ellipseScaleZ: number;
}

export interface ParentWeldInfo {
  center: THREE.Vector3;
  axis: THREE.Vector3;
  radius: number;
  ellipseScaleX?: number;
  ellipseScaleZ?: number;
  uvFrame?: ParentWeldUvFrame;
}

export interface RealisticWoodLimbOptions {
  rStart: number;
  rEnd: number;
  tubularSegs: number;
  radialSegs: number;
  roughnessAmt: number;
  colBaseHex: string;
  colSecondaryHex: string;
  isTrunk: boolean;
  hasParentCollar: boolean;
  maxParentRadius?: number;
  /** Radius of parent branch/trunk at insertion point for angled collar fitting */
  parentRadius?: number;
  /** Insertion angle between parent axis and daughter branch (radians) */
  branchAngleRad?: number;
  /** True for apical/codominant continuations at a trunk tip so radius matches 1.00x parent with zero horizontal step */
  isLeaderContinuation?: boolean;
  /** True for any child branch emerging from the tip fork of a parent limb */
  isTipFork?: boolean;
  /** True for a non-leader primary pillar emerging from a Tule trunk tip. */
  isTulePerimeterFork?: boolean;
  /** The parent continues directly into a leader branch at its tip. */
  hasLeaderContinuationAtTip?: boolean;
  /** Match the child root ring to the parent tip ring exactly. */
  matchParentRing?: boolean;
  parentWeld?: ParentWeldInfo;
  hasChildrenAtTip?: boolean;
  /** Skip apical dome taper/cap when a snapped/cut wood cap is attached separately */
  hasCleanCutTip?: boolean;
  /** Emit per-vertex `aWeldInv` attribute (1 at weld ring -> 0 at t=0.28) so GPU bark displacement fades out at joints */
  emitWeldMask?: boolean;
  isRoot?: boolean;
  rand: () => number;
  knots?: WoodKnotSpec[];
  childSockets?: ChildBranchSocket[];
  uvVOffset?: number;
  uvUOffset?: number;
  barkType?: BarkType;
  patternScale?: number;
  trunkLateralWidth?: number;
  limbArchetype?: SculptLimbArchetype;
  veteranTrunk?: VeteranTrunkConfig;
  /** Optional explicit radius samples along t=0..1 (overrides rStart->rEnd taper, used for ringed palm stipes) */
  customRadii?: number[];
  radiusProfileCurve?: CurveControlPoint[];
  /** Extra basal trunk widening (0.0 .. 2.2 -> up to +220% wider lower trunk base) */
  basalFlareBoost?: number;
  /** SpeedTree Curvature-Adaptive Ring Optimization (0 = uniform, 1 = aggressive removal on straight sections) */
  curvatureOptimization?: number;
  /** Non-destructive SpeedTree v9 parametric surface sculpting stamps */
  surfaceSculptStamps?: SurfaceSculptStamp[];
  /** Local painted detail-vertex zones (Paint Feature Vertices) */
  detailZones?: LocalDetailZone[];
  /** Protect sculpted detail zones even at Low/Medium LOD */
  preserveSculptInLod?: boolean;
  /** Synchronized SpeedTree basal root buttress specs aligned 1:1 with welded roots */
  rootButtressSpecs?: RootButtressSpec[];
  /** Elevación / erosión radicular (0 = ras de suelo; 1 = cono basal invertido hueco en sombra) */
  rootElevation?: number;
  /** Custom user-drawn basal cross-section silhouette contour */
  baseContour?: SculptBaseContourProfile;
}

export interface RootButtressSpec {
  angleRad: number;
  strength: number;
  startHeight: number;
  reachRadius: number;
  spreadAngle: number;
}

/**
 * 1. Calculates synchronized basal buttress angles, heights & reach so the trunk mesh
 * and its welded roots share the exact same fluted crests.
 */
export function createSynchronizedRootSpecs(
  rootCount: number,
  baseRadius: number,
  rootSpread: number,
  rand: () => number
): RootButtressSpec[] {
  const specs: RootButtressSpec[] = [];
  const count = Math.max(1, Math.min(16, Math.round(rootCount)));
  const baseSpin = rand() * Math.PI * 2;
  const isTiered = count > 7;

  for (let i = 0; i < count; i++) {
    // Cuando hay más de 7 raíces, alternamos dos pisos (tiered roots):
    // - Impares: contrafuertes maestros (nacen más altos y gruesos)
    // - Pares: raíces secundarias de valle (nacen más bajas y ~35% más finas)
    // Reducimos el jitter angular para que se entrelacen en los valles sin apelotonarse.
    const isUpperMaster = !isTiered || i % 2 === 1;
    const angleJitter = isTiered ? 0.24 : 0.52;
    const angleRad = baseSpin + (i / count) * Math.PI * 2 + (rand() - 0.5) * angleJitter;

    const startHeight = isTiered
      ? isUpperMaster
        ? baseRadius * (0.46 + rand() * 0.34)
        : baseRadius * (0.14 + rand() * 0.20)
      : baseRadius * (0.28 + rand() * 0.42);

    const tierReachMult = isTiered ? (isUpperMaster ? 1.08 : 0.86) : 1.0;
    const reachRadius = Math.max(
      0.48,
      baseRadius * (1.20 + rootSpread * 1.15) * (0.85 + rand() * 0.30) * tierReachMult
    );

    const strength = isTiered
      ? isUpperMaster
        ? 1.00 + rand() * 0.35
        : (0.62 + rand() * 0.22)
      : 0.85 + rand() * 0.50;

    specs.push({
      angleRad,
      strength,
      startHeight,
      reachRadius,
      spreadAngle: (rand() - 0.5) * 0.50,
    });
  }
  return specs;
}

/**
 * 2. Radial modifier applied inside the trunk vertex loop (t < 0.26):
 * Creates narrow, crisp buttress ribs aligned 1:1 with each root angle while pinching
 * the valleys BETWEEN roots inward (-0.28) so open green grass pockets remain clearly visible
 * between every pair of roots (no wide pancake/tent skirt!).
 */
export function evaluateTrunkButtressDeformation(
  t: number,
  worldAngleRad: number,
  baseRadius: number,
  specs: RootButtressSpec[]
): number {
  const isColossal = baseRadius > 0.85;
  const maxT = isColossal ? 0.90 : 0.62;
  if (t >= maxT || specs.length === 0) return 0;

  const u = 1.0 - THREE.MathUtils.clamp(t / maxT, 0, 1);
  // Smooth overall valley fade to 0.0 (never cuts off in a hard horizontal ring!)
  const valleyFalloff = isColossal ? Math.pow(u, 1.8) : Math.pow(u, 2.4);

  const spacingRad = (Math.PI * 2) / Math.max(4, specs.length);
  const baseLobeWidth = Math.min(isColossal ? 0.28 : 0.28, spacingRad * 0.30);
  // Narrow each buttress ridge smoothly as it rises (inverted-V taper into trunk)
  const lobeWidth = baseLobeWidth * (1.0 - THREE.MathUtils.clamp(t, 0, 1) * 0.42);

  let maxLobe = 0;
  let maxLobeWeight = 0;
  for (const s of specs) {
    // Each individual buttress fades out at its own staggered height (between 0.36 and 0.88)
    const specMaxT = isColossal
      ? THREE.MathUtils.clamp(
          0.56 + 0.22 * Math.sin(s.angleRad * 3.0 + 1.2) + 0.12 * Math.cos(s.angleRad * 5.0 - 0.8),
          0.36,
          0.88
        )
      : maxT * THREE.MathUtils.clamp(0.75 + 0.25 * Math.sin(s.angleRad * 3.0), 0.55, 1.0);
    if (t >= specMaxT) continue;
    const specFade = 1.0 - THREE.MathUtils.smoothstep(t, 0.10, specMaxT);
    const dTheta = Math.atan2(
      Math.sin(worldAngleRad - s.angleRad),
      Math.cos(worldAngleRad - s.angleRad)
    );
    const rawLobe =
      Math.exp(-(dTheta * dTheta) / (2 * lobeWidth * lobeWidth)) *
      Math.min(1.35, s.strength);
    const fadedLobe = rawLobe * specFade;
    if (fadedLobe > maxLobe) {
      maxLobe = fadedLobe;
      maxLobeWeight = rawLobe;
    }
  }

  // Outward-dominant crests with soft valleys that fade smoothly to 0 along the trunk
  const crestDisp = maxLobe * (isColossal ? 0.42 : 0.85);
  const valleyDisp = (1.0 - Math.min(1.0, maxLobeWeight)) * (isColossal ? 0.20 : 0.42) * valleyFalloff;
  return baseRadius * (crestDisp - valleyDisp);
}

export interface RootRockObstacle {
  x: number;
  z: number;
  radius: number;
  topY: number;
}

export interface WeldedRootTubeStyle {
  colBaseHex: string;
  colSecondaryHex: string;
  roughnessAmt: number;
  barkType?: BarkType;
  rootElevation?: number;
  rockObstacles?: RootRockObstacle[];
  dioramaRadius?: number;
}

/**
 * Perfil radial de una raíz leñosa estilo SpeedTree ("contrafuerte + látigo"):
 * cuello muscular junto al tronco + afinamiento cóncavo rápido hacia puntas finas.
 */
function buildRootRadiusProfile(rStart: number, rEnd: number, count: number): number[] {
  const radii: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 1 : i / (count - 1);
    const flare = Math.exp(-t * 4.2) * 0.32;
    const whipTaper = 1.0 - Math.pow(1.0 - t, 1.85);
    const baseR = THREE.MathUtils.lerp(rStart, rEnd, whipTaper);
    radii.push(Math.max(0.002, baseR * (1.0 + flare)));
  }
  return radii;
}

function sampleRootRadiusProfile(radii: number[], t: number): number {
  if (radii.length === 0) return 0;
  const idxF = THREE.MathUtils.clamp(t, 0, 1) * (radii.length - 1);
  const i0 = Math.floor(idxF);
  const i1 = Math.min(radii.length - 1, i0 + 1);
  return THREE.MathUtils.lerp(radii[i0], radii[i1], idxF - i0);
}

/**
 * 3. Builds primary welded roots + underground secondary bifurcations emerging cleanly
 * from each individual buttress rib, leaving open ground valleys between roots.
 */
export function buildWeldedRootExtensions(
  baseOrigin: THREE.Vector3,
  baseRadius: number,
  specs: RootButtressSpec[],
  buildTubeFn: (pts: THREE.Vector3[], opts: RealisticWoodLimbOptions) => THREE.BufferGeometry,
  rand: () => number,
  thicknessMult = 1.0,
  agingLevel = 0,
  tubularSegs = 14,
  radialSegs = 8,
  tubeStyle: WeldedRootTubeStyle = {
    colBaseHex: '#4f3524',
    colSecondaryHex: '#75573e',
    roughnessAmt: 0.85,
    barkType: 'fissured',
  }
): THREE.BufferGeometry[] {
  const rootGeos: THREE.BufferGeometry[] = [];
  const effThick = THREE.MathUtils.clamp(thicknessMult, 0.3, 2.5);
  const {
    colBaseHex,
    colSecondaryHex,
    roughnessAmt,
    barkType,
    rockObstacles = [],
    dioramaRadius = 6.5,
  } = tubeStyle;
  const rootElev = THREE.MathUtils.clamp(tubeStyle.rootElevation ?? 0.35, 0, 1);
  const isColossal = baseRadius > 0.85;
  const isTuleWall = baseRadius > 1.45;
  const maxRootLevel = isTuleWall ? (tubularSegs >= 14 ? 2 : 1) : isColossal ? 1 : tubularSegs >= 14 ? 2 : 1;
  const safeGroundRadius = Math.max(2.2, dioramaRadius * 0.86);
  const sectorHalfWidth = ((Math.PI * 2) / Math.max(4, specs.length)) * 0.38;

  /**
   * Generador recursivo de raíces estilo SpeedTree (Niveles 0 -> 1 -> 2):
   * - Gnarl angular orgánico en 3D (torsión y cambios de dirección naturales por segmento)
   * - Geotropismo descendente progresivo (las raíces caen en 3D hacia el suelo en lugar de correr planas)
   * - Bifurcaciones secundarias y raicillas terminales finas
   */
  const growRecursiveRoot = (
    originPt: THREE.Vector3,
    initDir: THREE.Vector3,
    rStart: number,
    totalLen: number,
    level: number,
    parentAxis: THREE.Vector3,
    parentWeldRadius: number
  ) => {
    const steps = level === 0 ? 14 : level === 1 ? 10 : 8;
    const stepLen = totalLen / steps;
    const pts: THREE.Vector3[] = [originPt.clone()];
    const curPos = originPt.clone();
    const curDir = initDir.clone().normalize();

    // Fuerza de gnarl orgánico estilo SpeedTree (mayor en niveles finos y árboles más viejos)
    const gnarlStrength = (level === 0 ? 0.42 : level === 1 ? 0.56 : 0.68) * (1.0 + agingLevel * 0.45);
    let wanderSign = rand() > 0.5 ? 1 : -1;

    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const horiz = new THREE.Vector3(curDir.x, 0, curDir.z);
      if (horiz.lengthSq() < 1e-5) horiz.set(1, 0, 0);
      horiz.normalize();
      const perp = new THREE.Vector3(-horiz.z, 0, horiz.x);

      // En los 2 primeros pasos de una raíz primaria (mientras emerge del contrafuerte del tronco),
      // mantener la dirección EXACTA s.angleRad (yawJitter = 0) para que la raíz salga
      // 100% alineada y centrada sobre la cresta del contrafuerte. El zigzag/gnarl empieza fuera (k >= 3).
      if (level > 0 || k >= 3) {
        if (rand() < 0.48) wanderSign = -wanderSign;
        const gnarlRamp = level === 0 ? THREE.MathUtils.smoothstep(k, 2, 5) : 1.0;
        // En especies colosales (Árbol del Tule, Secuoya), los contrafuertes bajan a plomo en vertical
        // sin trenzarse en diagonal (yawJitter * 0.15) y solo se abren en garra en el último 20%.
        const colossalYawDamp = isColossal && level === 0 ? (t > 0.80 ? 0.45 : 0.15) : 1.0;
        const yawJitter =
          (wanderSign * (0.35 + rand() * 0.65) + (rand() - 0.5) * 0.40) *
          gnarlStrength *
          gnarlRamp *
          colossalYawDamp;
        curDir.addScaledVector(perp, yawJitter);
      }

      // 1. Carril angular en raíces primarias: evita que invadan el sector de su vecina y choquen
      if (level === 0) {
        const curAngle = Math.atan2(curPos.z - baseOrigin.z, curPos.x - baseOrigin.x);
        const rootBaseAngle = Math.atan2(initDir.z, initDir.x);
        const angleDiff = Math.atan2(
          Math.sin(curAngle - rootBaseAngle),
          Math.cos(curAngle - rootBaseAngle)
        );
        if (Math.abs(angleDiff) > sectorHalfWidth) {
          curDir.x = THREE.MathUtils.lerp(curDir.x, Math.cos(rootBaseAngle), 0.45);
          curDir.z = THREE.MathUtils.lerp(curDir.z, Math.sin(rootBaseAngle), 0.45);
        }
      }

      // Arco aéreo con "rodillas" 3D modulado por rootElevation (0 = pegado al suelo; 1 = arcos altos tipo SpeedTree)
      const archAmp = THREE.MathUtils.lerp(0.035, 0.15, rootElev) * (level === 0 ? 1.0 : 0.45);
      const archWave = Math.sin(t * Math.PI * (1.3 + rand() * 0.5)) * archAmp;
      const gravityDrop = Math.pow(t, 1.75) * (originPt.y + 0.36);
      let targetY = originPt.y + archWave - gravityDrop + (rand() - 0.5) * 0.035;

      // Colisión e interacción orgánica con rocas del diorama:
      // - Si la raíz roza el borde de una roca, se desvía suavemente hacia afuera (repulsión lateral).
      // - Si cruza sobre el lomo de la roca, se eleva para "abrazar" la piedra y caer por el otro lado.
      if (rockObstacles.length > 0) {
        const nextEstX = curPos.x + curDir.x * stepLen;
        const nextEstZ = curPos.z + curDir.z * stepLen;
        for (let rIdx = 0; rIdx < rockObstacles.length; rIdx++) {
          const rock = rockObstacles[rIdx];
          const dx = nextEstX - rock.x;
          const dz = nextEstZ - rock.z;
          const distXZ = Math.hypot(dx, dz);
          const influenceR = rock.radius * 1.28;
          if (distXZ < influenceR && distXZ > 1e-4) {
            const proximity = 1.0 - distXZ / influenceR;
            if (distXZ < rock.radius * 0.82) {
              // Abrazar por encima de la roca
              const domeProfile = Math.cos((distXZ / Math.max(0.05, rock.radius * 0.85)) * Math.PI * 0.5);
              const hugY = rock.topY * Math.max(0.35, domeProfile) + Math.max(0.03, rStart * (1 - t * 0.55));
              targetY = Math.max(targetY, hugY);
            } else {
              // Desvío / repulsión lateral suave para rodear el borde de la piedra sin atravesarla
              const repulseStrength = proximity * 0.85;
              curDir.x += (dx / distXZ) * repulseStrength;
              curDir.z += (dz / distXZ) * repulseStrength;
              targetY = Math.max(targetY, rock.topY * 0.32 * proximity);
            }
          }
        }
      }

      curDir.normalize();
      const stepHoriz = new THREE.Vector3(curDir.x, 0, curDir.z);
      if (stepHoriz.lengthSq() < 1e-5) stepHoriz.copy(horiz);
      stepHoriz.normalize();
      curPos.addScaledVector(stepHoriz, stepLen * (0.88 + rand() * 0.28));
      curPos.y = THREE.MathUtils.lerp(curPos.y, targetY, 0.78);

      // 2. Confinamiento al diorama: clavar la punta bajo el césped antes de asomar fuera de la isla
      // sin bajar nunca por debajo del fondo de la peana (-0.14m).
      const radialDist = Math.hypot(curPos.x - baseOrigin.x, curPos.z - baseOrigin.z);
      if (radialDist > safeGroundRadius * 0.82) {
        const edgeT = THREE.MathUtils.clamp(
          (radialDist - safeGroundRadius * 0.82) / Math.max(0.1, safeGroundRadius * 0.18),
          0,
          1
        );
        curPos.y = Math.min(curPos.y, THREE.MathUtils.lerp(curPos.y, -0.14, edgeT));
        if (radialDist > safeGroundRadius) {
          const clampScale = safeGroundRadius / radialDist;
          curPos.x = baseOrigin.x + (curPos.x - baseOrigin.x) * clampScale;
          curPos.z = baseOrigin.z + (curPos.z - baseOrigin.z) * clampScale;
        }
      }
      curPos.y = Math.max(curPos.y, baseOrigin.y - 0.14);

      pts.push(curPos.clone());
    }

    const rEnd = Math.max(0.0025, rStart * (level === 0 ? 0.06 : level === 1 ? 0.05 : 0.04));
    const rootRadii = buildRootRadiusProfile(rStart, rEnd, Math.max(6, steps + 2));
    const segsTubular =
      level === 0
        ? Math.max(14, Math.min(22, Math.round(tubularSegs * 0.95)))
        : level === 1
        ? Math.max(9, Math.min(14, Math.round(tubularSegs * 0.62)))
        : 6;
    const segsRadial =
      level === 0
        ? Math.max(9, Math.min(12, radialSegs))
        : level === 1
        ? Math.max(7, Math.min(9, radialSegs - 2))
        : 5;

    const rootGeo = buildTubeFn(pts, {
      rStart,
      rEnd,
      customRadii: rootRadii,
      tubularSegs: segsTubular,
      radialSegs: segsRadial,
      roughnessAmt: roughnessAmt * (level === 0 ? 1.15 : 1.05),
      colBaseHex,
      colSecondaryHex,
      isTrunk: false,
      isRoot: true,
      rootElevation: rootElev,
      hasParentCollar: false,
      parentRadius: parentWeldRadius,
      maxParentRadius: parentWeldRadius * 0.96,
      rand,
      barkType,
    });

    applySpeedTreeWeldNormalBlend(
      rootGeo,
      originPt,
      parentWeldRadius * (level === 0 ? 1.50 : 1.40),
      parentAxis
    );
    rootGeos.push(rootGeo);

    // Recursión hacia niveles hijos (Nivel 0 -> 1 -> 2)
    if (level < maxRootLevel && rStart > 0.012 && totalLen > 0.22) {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      const childCount =
        level === 0
          ? 2 + (rand() < 0.65 ? 1 : 0) // 2 a 3 secundarias por cada raíz primaria
          : 1 + (rand() < 0.55 ? 1 : 0); // 1 a 2 raicillas terminales por cada secundaria

      let sideSign = rand() > 0.5 ? 1 : -1;
      for (let cIdx = 0; cIdx < childCount; cIdx++) {
        const forkT =
          level === 0
            ? THREE.MathUtils.clamp(0.24 + (cIdx / Math.max(1, childCount)) * 0.44 + (rand() - 0.5) * 0.08, 0.22, 0.72)
            : THREE.MathUtils.clamp(0.32 + (cIdx / Math.max(1, childCount)) * 0.42 + (rand() - 0.5) * 0.08, 0.28, 0.76);

        const forkPt = curve.getPointAt(forkT);
        const forkTan = curve.getTangentAt(forkT).normalize();
        const forkR = sampleRootRadiusProfile(rootRadii, forkT);
        if (forkR < 0.008) continue;

        const horizTan = new THREE.Vector3(forkTan.x, 0, forkTan.z);
        if (horizTan.lengthSq() < 1e-5) horizTan.set(1, 0, 0);
        horizTan.normalize();
        const sideVec = new THREE.Vector3(-horizTan.z, 0, horizTan.x).multiplyScalar(sideSign);
        sideSign = -sideSign;

        // Dirección divergente tipo horquilla de rama invertida (28°–52° lateral + caída hacia abajo)
        const diverge = 0.48 + rand() * 0.42;
        const childDir = forkTan
          .clone()
          .multiplyScalar(0.85)
          .addScaledVector(sideVec, diverge);
        childDir.y = Math.min(-0.22, forkTan.y - (0.14 + rand() * 0.22));
        childDir.normalize();

        const childR = Math.max(0.005, forkR * (0.45 + rand() * 0.15));
        const childLen =
          totalLen *
          (isColossal && !isTuleWall
            ? 0.34 + rand() * 0.12
            : isTuleWall
            ? 0.44 + rand() * 0.16
            : 0.62 + rand() * 0.25);

        growRecursiveRoot(
          forkPt,
          childDir,
          childR,
          childLen,
          level + 1,
          forkTan,
          forkR
        );
      }
    }
  };

  for (let sIdx = 0; sIdx < specs.length; sIdx++) {
    const s = specs[sIdx];
    const dirX = Math.cos(s.angleRad);
    const dirZ = Math.sin(s.angleRad);
    // Opción B (rootElev=0): attachY bajo pegado al suelo; Opción A (rootElev=1): arcos altos.
    // Escalonar alturas en 2 pisos cuando hay >= 8 raíces para evitar un "pulpo" plano.
    const tierBoost = specs.length >= 8 ? (sIdx % 2 === 0 ? 1.25 : 0.72) : 1.0;
    const attachMult = THREE.MathUtils.lerp(0.04, isColossal ? 0.48 : 0.85, rootElev);
    const heightMult = THREE.MathUtils.lerp(0.04, 0.65, rootElev);
    const tuleAttachBase = baseRadius * THREE.MathUtils.lerp(0.04, 0.58, rootElev);
    const attachY = isTuleWall
      ? Math.max(0.06, Math.min(baseRadius * 0.82, (tuleAttachBase + s.startHeight * heightMult) * tierBoost))
      : Math.max(0.06, (baseRadius * attachMult + s.startHeight * heightMult) * tierBoost);
    const buttressAtBase = evaluateTrunkButtressDeformation(0.02, s.angleRad, baseRadius, specs);
    const emergeR = baseRadius * 0.90 + buttressAtBase * 0.90;

    // Always embed root P0 firmly inside the solid trunk core (0.38 * baseRadius)
    // so no root start-cap ever pokes out into mid-air as a triangular fin.
    const coreEmbed = isColossal ? baseRadius * 0.38 : baseRadius * 0.22;
    const originPt = new THREE.Vector3(
      baseOrigin.x + dirX * coreEmbed,
      baseOrigin.y + attachY,
      baseOrigin.z + dirZ * coreEmbed
    );
    const initDir = isTuleWall
      ? new THREE.Vector3(dirX * 1.32, -0.30, dirZ * 0.78).normalize()
      : new THREE.Vector3(dirX, -0.25, dirZ).normalize();

    // 1. Grosor acotado: en árboles pequeños crece normal, en gigantes se contiene para no parecer tentáculos
    const maxAllowedRootR = Math.min(baseRadius * 0.34, 0.32); // Nunca más de 32 cm de radio aunque el tronco mida 2 m
    const rawRootR = emergeR * 0.36 * Math.min(1.15, s.strength) * effThick;
    const rOuter = isTuleWall
      ? Math.max(
          0.08,
          Math.min(
            baseRadius * 0.44 * Math.max(1.0, effThick * 0.85),
            baseRadius * 0.25 * Math.min(1.22, s.strength) * effThick
          )
        )
      : Math.max(0.035, Math.min(maxAllowedRootR, rawRootR));

    // 2. Alcance acotado: evita que en especies con rootLength alto salgan de la isla o se vean gigantes
    const maxRootSpan = Math.min(dioramaRadius * 0.72, baseRadius * 2.4 + 1.8);
    const originRadialDist = Math.hypot(originPt.x - baseOrigin.x, originPt.z - baseOrigin.z);
    const maxSafeTuleLen = Math.max(1.6, safeGroundRadius * 0.92 - originRadialDist);
    const ellipExitPad = baseRadius * (0.42 + 0.58 * Math.abs(dirX));
    const rawLen = isTuleWall
      ? ellipExitPad + s.reachRadius * 0.62
      : isColossal
      ? baseRadius * 0.88 + s.reachRadius * 0.32
      : Math.max(baseRadius * 1.6, emergeR + s.reachRadius * 1.45);
    const primaryLen = isTuleWall
      ? Math.min(maxSafeTuleLen, rawLen)
      : Math.min(
          maxRootSpan,
          Math.min(rawLen, Math.max(1.2, safeGroundRadius - baseRadius * 0.45))
        );

    growRecursiveRoot(
      originPt,
      initDir,
      rOuter,
      primaryLen,
      0,
      new THREE.Vector3(0, 1, 0),
      emergeR
    );
  }

  return rootGeos;
}

/**
 * SpeedTree-style Curvature-Adaptive Longitudinal Ring Sampling:
 * Concentrates rings around bends/curves and removes redundant intermediate rings on
 * straight stretches — reducing branch polygon count by 40-55% while preserving exact silhouette.
 */
export function computeAdaptiveCurveSamples(
  curve: THREE.CatmullRomCurve3,
  maxSegs: number,
  optimization: number,
  preserveCollarZone: boolean,
  preserveTValues: number[] = []
): number[] {
  const segs = Math.max(3, Math.round(maxSegs));
  const opt = THREE.MathUtils.clamp(optimization, 0, 1);

  if (opt <= 0.01 || segs <= 4) {
    const uniform: number[] = [];
    for (let i = 0; i <= segs; i++) uniform.push(i / segs);
    return uniform;
  }

  const samples: number[] = [0];
  let lastKeptT = 0;
  let prevTan = curve.getTangentAt(0).normalize();
  let accumAngle = 0;

  // Higher optimization raises the turning-angle threshold and allows longer straight spans
  const angleThresh = opt * 0.22;
  // Limitar maxStraightSpan para que los anillos superiores no se estiren en tiras gigantes
  const maxStraightSpan = THREE.MathUtils.lerp(1 / segs, 0.12, opt);
  // En la base/collar no meter un anillo en cada paso microscópico, espaciarlos progresivamente
  const collarMinSpan = THREE.MathUtils.lerp(1 / segs, 0.042, opt);

  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const curTan = curve.getTangentAt(t).normalize();
    const dot = THREE.MathUtils.clamp(prevTan.dot(curTan), -1, 1);
    accumAngle += Math.acos(dot);
    prevTan = curTan;

    const inCollar = preserveCollarZone && t <= 0.26 && (t - lastKeptT >= collarMinSpan);
    const nearTip = i >= segs - 2;
    let nearFeature = false;
    for (let f = 0; f < preserveTValues.length; f++) {
      if (Math.abs(t - preserveTValues[f]) < 0.08) {
        nearFeature = true;
        break;
      }
    }

    if (
      inCollar ||
      nearTip ||
      nearFeature ||
      accumAngle >= angleThresh ||
      t - lastKeptT >= maxStraightSpan
    ) {
      samples.push(t);
      lastKeptT = t;
      accumAngle = 0;
    }
  }

  samples.push(1.0);
  return samples;
}

/**
 * SpeedTree-style Normal Blending for branch-to-parent junctions:
 * Smoothly blends branch vertex normals near the fork toward the parent cylinder's
 * outward radial normal so PBR lighting and World-Space Triplanar bark projections
 * flow continuously across the junction without a visible seam or dark crease.
 */
export function applySpeedTreeWeldNormalBlend(
  branchGeo: THREE.BufferGeometry,
  parentCenterAtOrigin: THREE.Vector3,
  blendLengthWorld: number,
  parentAxis?: THREE.Vector3,
  ellipseScaleX = 1.0,
  ellipseScaleZ = 1.0,
  parentFrame?: Pick<ParentWeldUvFrame, 'normal' | 'binormal'>
): void {
  const pos = branchGeo.attributes.position;
  const norm = branchGeo.attributes.normal;
  if (!pos || !norm || blendLengthWorld <= 1e-4) return;

  const axis =
    parentAxis && parentAxis.lengthSq() > 1e-6
      ? parentAxis.clone().normalize()
      : null;

  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const parentSurfaceNormal = new THREE.Vector3();
  const reference = axis && Math.abs(axis.dot(new THREE.Vector3(0, 0, 1))) > 0.9
    ? new THREE.Vector3(1, 0, 0)
    : new THREE.Vector3(0, 0, 1);
  const frameNormal = parentFrame?.normal.clone() ??
    (axis ? new THREE.Vector3().crossVectors(axis, reference).normalize() : null);
  const frameBinormal = parentFrame?.binormal.clone() ??
    (axis && frameNormal ? new THREE.Vector3().crossVectors(axis, frameNormal).normalize() : null);
  const invScaleX2 = 1 / Math.pow(Math.max(0.01, Math.abs(ellipseScaleX)), 2);
  const invScaleZ2 = 1 / Math.pow(Math.max(0.01, Math.abs(ellipseScaleZ)), 2);

  for (let i = 0; i < pos.count; i++) {
    vPos.fromBufferAttribute(pos, i);
    const dist = vPos.distanceTo(parentCenterAtOrigin);

    if (dist < blendLengthWorld) {
      const t = THREE.MathUtils.clamp(dist / blendLengthWorld, 0, 1);
      const inv = 1.0 - t;
      const blendWeight = inv * inv * (3.0 - 2.0 * inv);

      rel.subVectors(vPos, parentCenterAtOrigin);
      if (axis) {
        const axialProj = rel.dot(axis);
        radial.copy(rel).addScaledVector(axis, -axialProj);
        if (frameNormal && frameBinormal) {
          const localX = radial.dot(frameNormal);
          const localZ = radial.dot(frameBinormal);
          parentSurfaceNormal
            .copy(frameNormal)
            .multiplyScalar(localX * invScaleX2)
            .addScaledVector(frameBinormal, localZ * invScaleZ2);
        } else {
          parentSurfaceNormal.copy(radial);
        }
      } else {
        parentSurfaceNormal.copy(rel);
        parentSurfaceNormal.y *= 0.25;
      }

      if (parentSurfaceNormal.lengthSq() < 1e-8) continue;
      parentSurfaceNormal.normalize();

      vNorm.fromBufferAttribute(norm, i);
      vNorm.lerp(parentSurfaceNormal, blendWeight).normalize();
      norm.setXYZ(i, vNorm.x, vNorm.y, vNorm.z);
    }
  }
  norm.needsUpdate = true;
}

/**
 * Calcula una curva de rama con salida perpendicular desde el interior del tronco
 * (Socket Snapping) para evitar cortes, huecos o bordes pegados en la horquilla.
 */
export function buildSmoothBranchSocketPoints(
  parentCurve: THREE.CatmullRomCurve3,
  parentT: number,
  parentRadiusAtT: number,
  rawBranchPoints: THREE.Vector3[]
): THREE.Vector3[] {
  if (rawBranchPoints.length < 2) return rawBranchPoints;

  const clampedT = THREE.MathUtils.clamp(parentT, 0.02, 0.98);
  const coreOrigin = parentCurve.getPointAt(clampedT);
  const firstExterior = rawBranchPoints[1].clone();

  // Dirección de salida desde el eje central del tronco hacia el exterior
  const exitDir = new THREE.Vector3().subVectors(firstExterior, coreOrigin);
  if (exitDir.lengthSq() < 1e-6) exitDir.set(1, 0.2, 0);
  exitDir.normalize();

  // Punto intermedio justo en la piel de la corteza del tronco (garantiza salida limpia sin huecos)
  const barkExitPoint = coreOrigin.clone().addScaledVector(exitDir, parentRadiusAtT * 0.92);

  // Evitar duplicar puntos si rawBranchPoints[1] ya está demasiado cerca de barkExitPoint
  const rest =
    firstExterior.distanceTo(barkExitPoint) < parentRadiusAtT * 0.25 && rawBranchPoints.length > 2
      ? rawBranchPoints.slice(2)
      : rawBranchPoints.slice(1);

  return [coreOrigin, barkExitPoint, ...rest];
}

/**
 * Calcula el radio y el estiramiento elíptico en la axila (collar de rama)
 * según el ángulo de unión con el tronco padre para lograr horquillas orgánicas sin cortes.
 */
export function computeAngledBranchCollarScale(
  t: number,                // 0.0 en el eje del padre -> 1.0 en la punta de la rama
  theta: number,            // Ángulo alrededor de la sección de la rama [0..2π]
  baseRadius: number,       // Radio normal de la rama tras el collar
  parentRadius: number,     // Radio del tronco/rama padre en el punto de unión
  branchAngleRad: number,   // Ángulo entre el eje del padre y la rama hija (en radianes)
  span = 0.36
): { radialMult: number; axialEllipseBoost: number } {
  const collarSpan = span;
  if (t >= collarSpan || parentRadius <= 0) {
    return { radialMult: 1.0, axialEllipseBoost: 0.0 };
  }

  // Curva cóncava suave (1 en t=0 -> 0 en t=0.28 con derivada suave)
  const u = 1.0 - t / collarSpan;
  const flareCurve = Math.pow(u, 2.4);

  // Cuanto más cerrado es el ángulo (ej. 30° vs 80°), más se alarga la membrana en la axila
  const sinA = Math.max(0.45, Math.sin(Math.abs(branchAngleRad)));
  const angleFactor = THREE.MathUtils.clamp(1.0 / sinA, 1.0, 2.05);

  // 1. Ensanchamiento radial general del collar (topado al 90% del padre para no sobresalir por los lados)
  const desiredBaseMult = 1.0 + 0.28 * flareCurve * (0.75 + 0.25 * angleFactor);
  const maxAllowedMult = Math.max(1.0, (parentRadius * 0.90) / Math.max(1e-4, baseRadius));
  const radialMult = Math.min(desiredBaseMult, maxAllowedMult);

  // 2. Estiramiento elíptico en el plano de la horquilla (theta = 0 y PI son arriba/abajo de la axila)
  // cos(theta)^2 es máximo en la parte superior/inferior de la unión y 0 en los costados
  const crotchAlign = Math.cos(theta) * Math.cos(theta);
  const axialEllipseBoost = flareCurve * (angleFactor - 0.85) * 0.28 * crotchAlign;

  return { radialMult, axialEllipseBoost };
}

/**
 * Builds realistic botanical tree wood tubes with:
 * 1. Gradual elliptical collars and axillary webs where child limbs emerge.
 * 2. Local Parent Bulge around child sockets so parent wood visibly embraces emerging branches.
 * 3. Basal root flare & buttresses on trunk bases (+45%).
 * 4. Natural longitudinal bark fissures, direct-sculpted knots, and smooth apical dome closing.
 */
export function buildRealisticWoodLimbTube(
  points: THREE.Vector3[],
  opts: RealisticWoodLimbOptions
): THREE.BufferGeometry {
  const cleanPts: THREE.Vector3[] = [points[0].clone()];
  for (let i = 1; i < points.length; i++) {
    if (points[i].distanceToSquared(cleanPts[cleanPts.length - 1]) > 1e-5) {
      cleanPts.push(points[i].clone());
    }
  }
  if (cleanPts.length < 2) {
    cleanPts.push(points[0].clone().add(new THREE.Vector3(0, 0.08, 0)));
  }

  const isApexFork = Boolean(opts.isLeaderContinuation || opts.isTipFork);
  const parentCapFactor = opts.isLeaderContinuation ? 1.0 : opts.isTipFork ? 0.98 : 0.92;
  const effRStart =
    opts.hasParentCollar && opts.maxParentRadius
      ? Math.min(opts.rStart, opts.maxParentRadius * parentCapFactor)
      : opts.rStart;
  const effREnd =
    opts.isTrunk && opts.hasLeaderContinuationAtTip
      ? opts.rEnd
      : Math.min(effRStart * 1.25, opts.rEnd);
  const profileEndRadius =
    opts.radiusProfileCurve && opts.radiusProfileCurve.length >= 2
      ? effRStart *
        THREE.MathUtils.clamp(evaluateParametricCurve(opts.radiusProfileCurve, 1.0), 0.04, 1.5)
      : effREnd;
  const profileEndScale =
    profileEndRadius > 1e-4 ? effREnd / profileEndRadius : 1.0;

  const curve = new THREE.CatmullRomCurve3(cleanPts, false, 'centripetal', 0.5);
  const limbLength = Math.max(0.25, curve.getLength());
  const avgLimbR = Math.max(0.03, (effRStart + effREnd) * 0.5);
  const isColossalTube = effRStart > 0.75;
  // True physical metric tile size in meters (consistent across bonsai, normal trees, and colossal trunks)
  const uvMetricTileSize = 0.48 * (opts.patternScale ?? 1.0);
  // UV Tiling adaptativo por perímetro en enteros exactos (acotado en gigantes para evitar micro-escamas repetidas)
  const uvRepeatX = isColossalTube
    ? Math.max(2, Math.min(4, Math.round(effRStart / 0.55)))
    : Math.max(1, Math.min(6, Math.round((2 * Math.PI * avgLimbR) / uvMetricTileSize)));
  const uvRepeatY = isColossalTube
    ? Math.max(0.6, limbLength / Math.max(1.6, effRStart * 1.25))
    : Math.max(0.2, limbLength / uvMetricTileSize);
  const uvUStart = opts.uvUOffset ?? 0;
  const uvVStart = opts.uvVOffset ?? 0;
  const hasKnots = Boolean(opts.knots && opts.knots.length > 0);
  const hasSockets = Boolean(opts.childSockets && opts.childSockets.length > 0);
  const hasDetailZones = Boolean(opts.detailZones && opts.detailZones.length > 0);
  const hasSculptStamps = Boolean(opts.surfaceSculptStamps && opts.surfaceSculptStamps.length > 0);
  const hasBaseContour = Boolean(
    opts.isTrunk && opts.baseContour?.radialProfile && opts.baseContour.radialProfile.length >= 16
  );
  const protectSculpt = opts.preserveSculptInLod ?? true;
  // Boost tubular & radial subdivision whenever wood knots, child branch sockets, painted detail zones, or base silhouette contours are present
  const baseTSegs = Math.max(
    hasBaseContour ? 24 : hasKnots ? (opts.isTrunk ? 48 : 28) : hasSockets ? (opts.isTrunk ? 32 : 20) : 6,
    opts.tubularSegs
  );
  const preserveFeatureTs: number[] = [];
  if (opts.knots) {
    for (const k of opts.knots) preserveFeatureTs.push(k.t);
  }
  if (opts.childSockets) {
    for (const cs of opts.childSockets) preserveFeatureTs.push(cs.t);
  }
  const baseSamples = computeAdaptiveCurveSamples(
    curve,
    baseTSegs,
    opts.curvatureOptimization ?? 0,
    opts.hasParentCollar || opts.isTrunk,
    preserveFeatureTs
  );

  // SpeedTree v9 Paint Feature Vertices: insert dense local rings ONLY inside painted detail zones
  // (and optionally around sculpted stamps when preserveSculptInLod is enabled) without bloating the rest of the tree!
  const localExtraTs: number[] = [];
  if (hasDetailZones && opts.detailZones) {
    for (const dz of opts.detailZones) {
      const spanT = Math.min(0.22, (dz.radiusM * 1.15) / limbLength);
      const subRings = dz.level >= 2 ? 12 : 8;
      for (let k = 0; k <= subRings; k++) {
        const st = THREE.MathUtils.clamp(dz.t - spanT + (k / subRings) * (spanT * 2), 0.005, 0.995);
        localExtraTs.push(st);
      }
    }
  }
  if (hasSculptStamps && opts.surfaceSculptStamps) {
    const subRings = protectSculpt ? 6 : 3;
    const seenRingBuckets = new Set<number>();
    for (const stmp of opts.surfaceSculptStamps) {
      const spanT = Math.min(0.18, (stmp.radiusM * 1.1) / limbLength);
      for (let k = 0; k <= subRings; k++) {
        const st = THREE.MathUtils.clamp(stmp.t - spanT + (k / subRings) * (spanT * 2), 0.005, 0.995);
        const bucket = Math.round(st * 160);
        if (!seenRingBuckets.has(bucket)) {
          seenRingBuckets.add(bucket);
          localExtraTs.push(st);
        }
      }
    }
  }

  if (isColossalTube && opts.isTrunk) {
    // Balanced vertical subdivision (24 rings) so polygon budget goes into smooth organic branches
    const colossalRings = 24;
    for (let k = 1; k < colossalRings; k++) {
      localExtraTs.push(k / colossalRings);
    }
  }

  if (opts.hasParentCollar && !opts.isTrunk && !opts.isRoot && !opts.isLeaderContinuation) {
    // Guarantee 3 collar rings right at the branch junction so Branch Collar & Branch Bark Ridge
    // are physically sculpted even on branches with few longitudinal segments!
    localExtraTs.push(0.06, 0.12, 0.20);
  }

  const tSamples = (() => {
    if (localExtraTs.length === 0) return baseSamples;
    const merged = [...baseSamples, ...localExtraTs].sort((a, b) => a - b);
    const deduped: number[] = [merged[0]];
    for (let i = 1; i < merged.length; i++) {
      if (merged[i] - deduped[deduped.length - 1] > 0.004) {
        deduped.push(merged[i]);
      }
    }
    if (deduped[deduped.length - 1] < 0.999) deduped.push(1.0);
    return deduped;
  })();

  const tSegs = tSamples.length - 1;
  const minRadial = opts.isTrunk ? 8 : opts.hasParentCollar ? 6 : 5;
  const detailRadialFloor = hasDetailZones
    ? opts.isTrunk
      ? 32
      : 20
    : hasSculptStamps && protectSculpt
    ? opts.isTrunk
      ? 24
      : 16
    : minRadial;
  const rSegs =
    opts.matchParentRing && opts.parentWeld?.uvFrame
      ? Math.max(5, opts.radialSegs)
      : Math.max(
          hasBaseContour
            ? 72
            : isColossalTube && opts.isTrunk
            ? 24
            : opts.isRoot
            ? 14
            : hasKnots
            ? opts.isTrunk
              ? 24
              : 14
            : hasSockets
            ? opts.isTrunk
              ? 18
              : 12
            : minRadial,
          detailRadialFloor,
          opts.radialSegs
        );
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const weldInv: number[] = [];
  const parentBarkUvs: number[] = [];
  const parentUvValid: number[] = [];
  const weldUvBlend: number[] = [];
  const emitWeldMask = Boolean(opts.emitWeldMask);
  const isWeldedLimb = Boolean(opts.parentWeld || opts.isRoot);
  const indices: number[] = [];

  const cBase = new THREE.Color(opts.colBaseHex);
  const cSec = new THREE.Color(opts.colSecondaryHex);
  const cKnotHeart = new THREE.Color('#382a1e');
  const tmpCol = new THREE.Color();

  const baseFloorY = curve.getPointAt(0).y;
  let prevTangent = opts.isTrunk
    ? new THREE.Vector3(0, 1, 0)
    : curve.getTangentAt(0).normalize();
  const parentFrameNormal =
    opts.isLeaderContinuation && opts.parentWeld?.uvFrame?.normal
      ? opts.parentWeld.uvFrame.normal.clone().addScaledVector(
          prevTangent,
          -opts.parentWeld.uvFrame.normal.dot(prevTangent)
        )
      : null;
  let normal = parentFrameNormal ?? new THREE.Vector3(0, 0, 1);
  if (!parentFrameNormal || normal.lengthSq() < 1e-6) {
    normal.set(0, 0, 1);
    if (Math.abs(prevTangent.dot(normal)) > 0.9) normal.set(1, 0, 0);
    normal.crossVectors(prevTangent, normal).normalize();
  } else {
    normal.normalize();
  }

  const phaseOffset = opts.rand() * Math.PI * 2;
  const ridgeFreq = opts.isTrunk ? (opts.rStart >= 0.55 ? 12 : 8) : 6;

  // Precompute SpeedTree Skin Welding reference frame (parent axis & branch exit direction)
  const parentWeld = opts.parentWeld;
  const weldAxis =
    parentWeld && parentWeld.axis.lengthSq() > 1e-6
      ? parentWeld.axis.clone().normalize()
      : null;
  const isAlignedLeaderContinuation = Boolean(
    opts.isLeaderContinuation &&
      weldAxis &&
      curve.getTangentAt(0).normalize().dot(weldAxis) > 0.92
  );
  const weldFrameReference =
    weldAxis && Math.abs(weldAxis.dot(new THREE.Vector3(0, 0, 1))) > 0.9
      ? new THREE.Vector3(1, 0, 0)
      : new THREE.Vector3(0, 0, 1);
  const weldFrameNormal = parentWeld?.uvFrame?.normal ??
    (weldAxis ? new THREE.Vector3().crossVectors(weldAxis, weldFrameReference).normalize() : null);
  const weldFrameBinormal = parentWeld?.uvFrame?.binormal ??
    (weldAxis && weldFrameNormal
      ? new THREE.Vector3().crossVectors(weldAxis, weldFrameNormal).normalize()
      : null);
  const weldExitDir = parentWeld
    ? curve
        .getPointAt(Math.min(0.25, 1 / Math.max(1, tSegs)))
        .clone()
        .sub(parentWeld.center)
    : null;
  if (weldExitDir && weldAxis) {
    weldExitDir.addScaledVector(weldAxis, -weldExitDir.dot(weldAxis));
    if (weldExitDir.lengthSq() > 1e-6) {
      weldExitDir.normalize();
    } else {
      weldExitDir.set(0, 0, 0);
    }
  }
  const tmpWeldRel = new THREE.Vector3();
  const tmpWeldRad = new THREE.Vector3();
  const tmpScaledRadial = new THREE.Vector3();
  const maxMetricWeldT = Math.min(0.20, (effRStart * 1.15) / Math.max(0.25, limbLength));
  let uvFrameAtTip: ParentWeldUvFrame | undefined;
  const pushParentBarkUv = (
    x: number,
    y: number,
    z: number,
    fallbackU: number,
    fallbackV: number,
    t: number
  ) => {
    const frame = parentWeld?.uvFrame;
    const blend = parentWeld
      ? 1 - THREE.MathUtils.smoothstep(t, 0, maxMetricWeldT)
      : 0;
    if (!frame || blend <= 0.001) {
      parentBarkUvs.push(fallbackU, fallbackV);
      parentUvValid.push(0);
      weldUvBlend.push(blend);
      return;
    }

    const dx = x - frame.center.x;
    const dy = y - frame.center.y;
    const dz = z - frame.center.z;
    const axial = dx * frame.axis.x + dy * frame.axis.y + dz * frame.axis.z;
    const radialX = dx - frame.axis.x * axial;
    const radialY = dy - frame.axis.y * axial;
    const radialZ = dz - frame.axis.z * axial;
    const localX = radialX * frame.normal.x + radialY * frame.normal.y + radialZ * frame.normal.z;
    const localZ = radialX * frame.binormal.x + radialY * frame.binormal.y + radialZ * frame.binormal.z;
    const scaleX = Math.max(0.01, Math.abs(frame.ellipseScaleX));
    const scaleZ = Math.max(0.01, Math.abs(frame.ellipseScaleZ));
    let theta = Math.atan2(localZ / scaleZ, localX / scaleX);
    if (theta < 0) theta += Math.PI * 2;
    parentBarkUvs.push(
      frame.uStart + (theta / (Math.PI * 2)) * frame.perimeterScale,
      frame.vAtTip + axial / Math.max(0.15, frame.tileSize)
    );
    parentUvValid.push(1);
    weldUvBlend.push(blend);
  };
  let accArcLen = 0;
  const prevRingPt = curve.getPointAt(tSamples[0]).clone();

  for (let i = 0; i <= tSegs; i++) {
    const t = tSamples[i];
    const pt = curve.getPointAt(t);
    if (i > 0) accArcLen += pt.distanceTo(prevRingPt);
    prevRingPt.copy(pt);
    const vArcCoord = uvVStart + accArcLen / Math.max(0.15, uvMetricTileSize);
    const rawTan = curve.getTangentAt(t).normalize();
    // Anchor trunk base cross-section parallel to the horizontal ground surface at t=0,
    // smoothly rotating into the trunk lean over t = 0..0.38 so wide/contoured bases never float.
    const tan = opts.isTrunk
      ? new THREE.Vector3(0, 1, 0)
          .lerp(rawTan, THREE.MathUtils.smoothstep(t, 0.0, 0.38))
          .normalize()
      : rawTan;
    const rotAxis = new THREE.Vector3().crossVectors(prevTangent, tan);
    if (rotAxis.lengthSq() > 1e-8) {
      rotAxis.normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(prevTangent.dot(tan), -1, 1));
      normal.applyAxisAngle(rotAxis, angle).normalize();
    }
    const binormal = new THREE.Vector3().crossVectors(tan, normal).normalize();
    prevTangent = tan;

    // Welded leader and Tule perimeter forks keep their base radius until the parent overlap ends.
    const weldedForkTaperT =
      opts.isLeaderContinuation &&
      !isAlignedLeaderContinuation &&
      opts.hasParentCollar &&
      parentWeld
        ? THREE.MathUtils.smoothstep(t, maxMetricWeldT, 1.0)
        : Math.pow(t, 0.68);
    // Custom radii / profile curves override the default taper.
    let baseR =
      opts.customRadii && opts.customRadii.length >= 2
        ? (() => {
            const idxF = THREE.MathUtils.clamp(t, 0, 1) * (opts.customRadii!.length - 1);
            const i0 = Math.floor(idxF);
            const i1 = Math.min(opts.customRadii!.length - 1, i0 + 1);
            return Math.max(0.004, THREE.MathUtils.lerp(opts.customRadii![i0], opts.customRadii![i1], idxF - i0));
          })()
        : opts.radiusProfileCurve && opts.radiusProfileCurve.length >= 2
        ? Math.max(
            0.004,
            effRStart *
              THREE.MathUtils.clamp(evaluateParametricCurve(opts.radiusProfileCurve, t), 0.04, 1.5) *
              THREE.MathUtils.lerp(1.0, profileEndScale, THREE.MathUtils.smoothstep(t, 0.72, 1.0))
          )
        : THREE.MathUtils.lerp(effRStart, effREnd, weldedForkTaperT);

    // User-controlled monumental basal trunk widening (works seamlessly with both Profile Curves and synchronized roots)
    if (opts.isTrunk && (opts.basalFlareBoost ?? 0) > 0.005 && t < 0.36) {
      const bf = Math.pow(1 - t / 0.36, 2.2);
      baseR *= 1.0 + bf * (opts.basalFlareBoost ?? 0);
    }
    const hasSyncRootButtresses = Boolean(opts.isTrunk && opts.rootButtressSpecs && opts.rootButtressSpecs.length > 0);
    const trunkRootElev = THREE.MathUtils.clamp(opts.rootElevation ?? 0.35, 0, 1);
    let underArchCavityFactor = 0;
    if (hasSyncRootButtresses && trunkRootElev > 0.02 && t < 0.14) {
      // Opción A (SpeedTree / Erosión): contrae el cilindro central bajo el cuello de raíces
      // formando un cono invertido oculto entre los arcos (elimina el efecto "pata de elefante")
      const underArchU = 1.0 - t / 0.14;
      underArchCavityFactor = Math.pow(underArchU, 1.4) * trunkRootElev;
      baseR *= THREE.MathUtils.lerp(1.0, 0.12, underArchCavityFactor);
    }
    let verticalStretch = 1.0;
    let rootHorizSquash = 1.0;
    if (opts.isRoot && t < 0.35) {
      // Compresión elíptica (Squash) estilo SpeedTree: crestas verticales musculosas en el arranque
      const rk = 1.0 - t / 0.35;
      const smoothRk = rk * rk * (3 - 2 * rk);
      verticalStretch = 1.0 + smoothRk * 0.28;
      rootHorizSquash = 1.0 - smoothRk * 0.22;
    } else if (opts.isRoot && t < 0.52) {
      const rk = 1.0 - (t - 0.35) / 0.17;
      const smoothRk = rk * rk * (3 - 2 * rk);
      verticalStretch = 1.0 + smoothRk * 0.08;
    } else if (
      opts.isTrunk &&
      !hasSyncRootButtresses &&
      t < 0.22 &&
      !(opts.radiusProfileCurve && opts.radiusProfileCurve.length >= 2)
    ) {
      const flareT = 1 - t / 0.22;
      baseR *= 1 + flareT * flareT * 0.45;
    } else if (opts.hasParentCollar && t < 0.32) {
      if (i === 0 && !parentWeld) {
        // Fallback tuck when parentWeld info is absent
        baseR *= isApexFork ? 0.92 : 0.82;
      }
    }

    // Terminal apex smoothing:
    // Limbs with child branches at the tip tuck smoothly into the fork crotch so no horizontal stump lip protrudes
    // Only true terminal limbs that end in empty air taper down to an apical dome
    if (!opts.isRoot && !opts.hasCleanCutTip) {
      if (opts.hasChildrenAtTip) {
        if (!opts.hasLeaderContinuationAtTip) {
          if (i === tSegs) {
            baseR *= 0.92;
          } else if (i === tSegs - 1) {
            baseR *= 0.95;
          } else if (tSegs >= 16 && i === tSegs - 2) {
            baseR *= 0.97;
          }
        }
      } else {
        // True terminal branch: apical dome smoothing without sharp needle horn
        if (i === tSegs) {
          baseR *= 0.42;
        } else if (i === tSegs - 1) {
          baseR *= 0.76;
        } else if (i === tSegs - 2) {
          baseR *= 0.92;
        }
      }
    }

    const isPalmArch = opts.limbArchetype === 'palm';
    const isBambooArch = opts.limbArchetype === 'bamboo';
    const isCactusArch = opts.limbArchetype === 'cactus';
    const isTuleArch = opts.limbArchetype === 'tule_fluted';
    const megaTrunkFluteMult = opts.isTrunk && (isTuleArch || opts.rStart >= 0.55) ? 1.6 : 1.0;
    const archRoughAtten = isPalmArch ? 0.25 : isBambooArch ? 0.10 : 1.0;
    const barkDepth =
      opts.roughnessAmt *
      archRoughAtten *
      (opts.isTrunk ? 0.14 * megaTrunkFluteMult : opts.isRoot ? 0.18 : 0.06) *
      (1 - t * (opts.isTrunk && (isTuleArch || opts.rStart >= 0.55) ? 0.42 : 0.65));

    // Structural palm leaf-scar rings & bamboo jointed internode rings
    let archetypeRingScale = 1.0;
    if (opts.isTrunk && isPalmArch) {
      const ringCount = 26;
      const ringPhase = (t * ringCount) % 1;
      // Stepped petiole leaf-scar lip
      archetypeRingScale = 1.0 + (ringPhase < 0.22 ? 0.085 * Math.sin((ringPhase / 0.22) * Math.PI) : -0.025 * ringPhase);
    } else if (opts.isTrunk && isBambooArch) {
      const segsBamboo = 8;
      const nodePhase = (t * segsBamboo) % 1;
      const nearNode = Math.min(nodePhase, 1 - nodePhase);
      archetypeRingScale = nearNode < 0.09 ? 1.0 + (1 - nearNode / 0.09) * 0.16 : 0.96 + Math.sin(nodePhase * Math.PI) * 0.03;
    }

    for (let j = 0; j <= rSegs; j++) {
      const u = j / rSegs;
      const theta = j === rSegs ? 0 : u * Math.PI * 2;

      const cactusFlute = isCactusArch && opts.isTrunk ? Math.pow(Math.abs(Math.cos(theta * 5)), 0.75) * 0.24 - 0.10 : 0;

      // Broad, majestic rounded trunk lobes with staggered per-angle fade-out height (0.35..0.90)
      // and progressive inverted-V crest narrowing (exponent 1.5 + t * 2.5) so ribs melt organically into the trunk.
      const lobeFreq = 5;
      const thetaWarped = theta + phaseOffset + Math.sin(t * 2.0 + phaseOffset) * 0.16;
      const individualHeight = THREE.MathUtils.clamp(
        0.55 + 0.25 * Math.sin(theta * 3.0 + 1.2 + phaseOffset) + 0.15 * Math.cos(theta * 5.0 - 0.8),
        0.35,
        0.90
      );
      const verticalFade = 1.0 - THREE.MathUtils.smoothstep(t, 0.12, individualHeight);
      const smoothLobe = Math.pow(0.5 + 0.5 * Math.cos(thetaWarped * lobeFreq), 1.5 + t * 2.5);
      const asymLobe = (0.5 + 0.5 * Math.sin(thetaWarped * 2.0 + phaseOffset * 1.7)) * 0.20 * verticalFade;
      // Thick master branches (baseR > 0.25m) retain 45-58% longitudinal bark channels/swells,
      // fading smoothly to smooth young bark only as limbs get thin!
      const thickBranchBark = THREE.MathUtils.clamp((baseR - 0.10) / 0.35, 0.14, 0.58);
      const heightMod = opts.isTrunk ? verticalFade : thickBranchBark * (1.0 - t * 0.45);
      const longitudinalNoise = smoothLobe * 0.72 * heightMod + asymLobe;

      // Veteran age & botanical structures influence on bark (disabled on roots so roots stay smoothly elliptical/cylindrical)
      const vtFissureMult = opts.isRoot ? 0.0 : 1.0 + (opts.veteranTrunk?.fissureDepth ?? 0) * (opts.isTrunk ? 1.25 : 0.45);
      const effectiveLongitudinalNoise = opts.isRoot
        ? 0
        : longitudinalNoise * vtFissureMult + cactusFlute / Math.max(0.05, barkDepth);

      const vtAge = opts.veteranTrunk?.treeAge ?? 0.5;
      const buttressExtent = 0.25 + vtAge * 0.15;
      const hasSyncButtresses = Boolean(opts.isTrunk && opts.rootButtressSpecs && opts.rootButtressSpecs.length > 0);
      const rootButtress =
        opts.isTrunk && !hasSyncButtresses && t < buttressExtent
          ? Math.max(0, Math.cos(theta * 5 + phaseOffset)) * (1 - t / buttressExtent) * (0.32 + vtAge * 0.28)
          : 0;

      // Wood Knots / Burls deformation & anatomical callus/heartwood carving variables
      let knotDisp = 0;
      let knotHeartMask = 0;
      let knotRimMask = 0;
      let knotIsCrater = false;
      let knotRingWave = 0;
      let knotDarken = 0;
      let knotLipOut = 0;

      // Ancient hollow trunk cavity carving
      let hollowTrunkIndent = 0;
      if (opts.isTrunk && (opts.veteranTrunk?.hollowTrunkCavity ?? 0) > 0.15) {
        const hCav = opts.veteranTrunk!.hollowTrunkCavity!;
        if (t > 0.14 && t < 0.62) {
          const tHollowDist = Math.abs(t - 0.36) / 0.24;
          if (tHollowDist < 1.0) {
            let dAng = Math.abs(theta - 0.25);
            while (dAng > Math.PI) dAng = Math.abs(dAng - Math.PI * 2);
            if (dAng < 0.88) {
              const cavityFactor = (1 - tHollowDist) * (1 - dAng / 0.88) * hCav;
              hollowTrunkIndent = cavityFactor * 0.58 * baseR;
              knotDarken = Math.max(knotDarken, cavityFactor * 0.98);
              knotHeartMask = Math.max(knotHeartMask, cavityFactor * 0.98);
              knotIsCrater = true;
            }
          }
        }
      }

      if (opts.knots && opts.knots.length > 0) {
        for (const knot of opts.knots) {
          let dTheta = Math.abs(theta - knot.angleRad);
          while (dTheta > Math.PI) dTheta = Math.abs(dTheta - Math.PI * 2);

          // True isotropic physical arc-length distance on the cylinder surface (1.75:1 vertical oval scar)
          const arcY = (t - knot.t) * limbLength;
          const arcX = dTheta * Math.max(0.04, baseR);
          const physDist = Math.hypot(arcX, arcY / 1.75);
          const knotScale = Math.max(0.35, knot.radius);
          const knotPhysR = Math.max(0.07, knotScale * baseR * (opts.isTrunk ? 0.68 : 0.58));

          if (physDist < knotPhysR * 2.3) {
            const uKnot = physDist / knotPhysR; // 0 = center, 1 = callus lip, 2.3 = smooth blend to trunk
            const kType =
              knot.type ||
              (knot.depth > 0.65
                ? 'hollow_cavity'
                : knot.stubLength && knot.stubLength > 0.12
                ? 'branch_stub'
                : 'callus_scar');

            // 1. Subtle supportive trunk swell/pocket underneath the high-res conformal knot mesh
            // (The high-res 28x14 conformal knot patch provides crisp organic relief & anatomical colors,
            //  while trunk vertices gently indent under hollow_cavity so the trunk wall never blocks the pit.)
            let rimProfile = 0;
            let centerProfile = 0;
            if (kType === 'hollow_cavity') {
              if (uKnot < 0.90) {
                const cosBell = Math.cos((uKnot / 0.90) * Math.PI * 0.5);
                centerProfile = -0.78 * Math.min(1.4, knotScale) * Math.max(0.5, knot.depth) * cosBell;
              }
            } else if (kType === 'branch_stub') {
              rimProfile = Math.exp(-Math.pow((uKnot - 1.0) / 0.45, 2)) * 0.28 * Math.min(1.4, knotScale);
              if (uKnot < 0.85) {
                centerProfile = 0.18 * Math.min(1.4, knotScale) * Math.cos((uKnot / 0.85) * Math.PI * 0.5);
              }
            } else {
              // Callus scar: gentle smooth trunk swell behind the high-res conformal callus patch
              if (uKnot < 1.35) {
                rimProfile = Math.exp(-Math.pow((uKnot - 0.85) / 0.55, 2)) * 0.16 * Math.min(1.4, knotScale);
              }
            }

            const disp = (rimProfile + centerProfile) * baseR * 0.65;
            knotDisp += disp;
            if (rimProfile > 0.05) {
              knotLipOut = Math.max(knotLipOut, rimProfile * baseR * 0.65);
              knotRimMask = Math.max(knotRimMask, Math.min(1, rimProfile * 1.4));
            }

            // Darken trunk pocket directly behind hollow_cavity so no bright trunk pixels bleed through
            if (uKnot < 0.85 && kType === 'hollow_cavity') {
              const heartFactor = Math.pow(1 - uKnot / 0.85, 0.75);
              knotHeartMask = Math.max(knotHeartMask, heartFactor);
              knotDarken = Math.max(knotDarken, heartFactor);
              knotIsCrater = true;
            }
          }
        }
      }

      const radialDir = normal
        .clone()
        .multiplyScalar(Math.cos(theta))
        .addScaledVector(binormal, Math.sin(theta));

      // Synchronized SpeedTree fluted buttress crests aligned 1:1 with welded root world angles
      const syncButtressDisp =
        hasSyncButtresses && opts.rootButtressSpecs
          ? evaluateTrunkButtressDeformation(
              t,
              Math.atan2(radialDir.z, radialDir.x),
              baseR,
              opts.rootButtressSpecs
            )
          : 0;

      // Local Parent Bulge around child branch sockets (wood visibly pushes out to embrace daughter branches)
      let parentBulge = 0;
      let socketCrotchAO = 0;
      if (opts.childSockets && opts.childSockets.length > 0) {
        for (const sock of opts.childSockets) {
          const dtM = Math.abs(t - sock.t) * limbLength;
          const sockRange = Math.max(0.08, sock.radius * 2.8);
          if (dtM < sockRange) {
            const align = radialDir.dot(sock.dir);
            if (align > 0.12) {
              const tWeight = 1.0 - dtM / sockRange;
              const smoothT = tWeight * tWeight * (3 - 2 * tWeight);
              const angWeight = Math.pow((align - 0.12) / 0.88, 1.35);
              parentBulge = Math.max(parentBulge, smoothT * angWeight * sock.radius * 0.2);
              // Subtle bark-ridge AO right above the emerging daughter branch
              if (t > sock.t && dtM < sock.radius * 1.15) {
                socketCrotchAO = Math.max(socketCrotchAO, smoothT * angWeight * 0.06);
              }
            }
          }
        }
      }

      // Non-destructive SpeedTree v9 Freehand Surface Sculpting (Add / Subtract / Smooth / Set)
      let surfaceSculptDisp = 0;
      let sculptSmoothAtten = 1.0;
      if (opts.surfaceSculptStamps && opts.surfaceSculptStamps.length > 0) {
        const refSculptR = THREE.MathUtils.clamp(baseR, 0.06, 0.65);
        for (const stamp of opts.surfaceSculptStamps) {
          const brushR = Math.max(0.04, stamp.radiusM);
          const arcY = (t - stamp.t) * limbLength;
          if (Math.abs(arcY) >= brushR) continue;
          let dTheta = Math.abs(theta - stamp.angleRad);
          while (dTheta > Math.PI) dTheta = Math.abs(dTheta - Math.PI * 2);
          const arcX = dTheta * Math.max(0.035, baseR);
          const physDist = Math.hypot(arcX, arcY);
          if (physDist < brushR) {
            const u = physDist / brushR;
            const inner = THREE.MathUtils.clamp(stamp.falloff, 0.1, 0.92);
            let w = 1.0;
            if (u <= inner) {
              const ui = u / inner;
              w = 1.0 - 0.12 * ui * ui;
            } else {
              const uo = THREE.MathUtils.clamp((u - inner) / Math.max(0.05, 1.0 - inner), 0, 1);
              const inv = 1.0 - uo;
              w = inv * inv * (3 - 2 * inv) * 0.88;
            }
            const str = THREE.MathUtils.clamp(stamp.strength, 0.05, 1.0);
            if (stamp.mode === 'add') {
              surfaceSculptDisp += w * str * refSculptR * 0.52;
            } else if (stamp.mode === 'subtract') {
              surfaceSculptDisp -= w * str * refSculptR * 0.48;
            } else if (stamp.mode === 'set') {
              const targetH = str * refSculptR * 0.55;
              surfaceSculptDisp = THREE.MathUtils.lerp(surfaceSculptDisp, targetH, w);
            } else if (stamp.mode === 'smooth') {
              surfaceSculptDisp *= 1.0 - w * str * 0.68;
              sculptSmoothAtten *= 1.0 - w * str * 0.55;
            }
          }
        }
      }

      // Roots: smooth rounded muscular cords (no sharp flat plank edges)
      const rootGroove = opts.isRoot ? Math.sin(theta * 4 + phaseOffset) : 0;
      const rootFluting = opts.isRoot
        ? rootGroove * 0.025 * (1 - t * 0.4) +
          Math.sin(theta * 3 - phaseOffset * 0.7) * 0.014
        : 0;

      // Custom drawn basal cross-section silhouette extrusion (e.g. Tule/Ceiba multi-lobed outline)
      let contourMult = 1.0;
      let contourValleyAO = 0.0;
      if (hasBaseContour && opts.baseContour) {
        const rawSample = samplePolarContour(opts.baseContour.radialProfile, theta);
        const relScale = THREE.MathUtils.clamp(opts.baseContour.reliefScale ?? 1.0, 0.25, 2.0);
        const blendH = THREE.MathUtils.clamp(opts.baseContour.blendHeightFrac ?? 0.80, 0.22, 1.0);
        const hFrac = blendH >= 0.96 ? t * 0.25 : Math.min(1.0, t / blendH);
        const smoothVert = 1.0 - hFrac * hFrac * (3.0 - 2.0 * hFrac) * (blendH >= 0.96 ? 0.35 : 0.85);
        contourMult = Math.max(0.20, 1.0 + (rawSample - 1.0) * relScale * smoothVert);
        if (rawSample < 0.92) {
          contourValleyAO = THREE.MathUtils.clamp((0.92 - rawSample) * 1.45 * smoothVert, 0, 0.42);
        }
      }

      // Organic branch ovality (taller than wide under gravity) + 3D radial wobble (faded to 0 at t < 0.12 junction)
      const branchWobbleFade = !opts.isTrunk && !opts.isRoot ? THREE.MathUtils.smoothstep(t, 0.08, 0.22) : 0;
      const branchOvalMod =
        !opts.isTrunk && !opts.isRoot
          ? 1.0 + (Math.sin(theta * 2.0 - Math.PI * 0.5) * 0.10) * branchWobbleFade
          : 1.0;
      const branchRadialWobble =
        branchWobbleFade > 0.001
          ? 1.0 +
            0.12 *
              branchWobbleFade *
              Math.sin(pt.x * 1.35 + pt.z * 1.15 + theta * 2.0 + phaseOffset) *
              Math.cos(pt.y * 1.25 - theta * 3.0)
          : 1.0;
      // Clamp negative valley displacement to at most 25% of local radius so creases never self-intersect or invert normals
      const safeRadialBarkMod = Math.max(
        0.75,
        1 + effectiveLongitudinalNoise * barkDepth * sculptSmoothAtten + rootButtress + rootFluting
      );
      let r = Math.max(
        0.003,
        baseR *
          archetypeRingScale *
          contourMult *
          branchOvalMod *
          branchRadialWobble *
          safeRadialBarkMod +
          syncButtressDisp +
          knotDisp +
          surfaceSculptDisp +
          parentBulge -
          hollowTrunkIndent
      );
      // Raíces: apenas más anchas que altas; la base debe leerse como una rama
      // redonda que recién se aplasta al llegar al suelo.
      if (opts.isRoot) r *= 1.05;

      let axilLiftX = 0;
      let axilLiftY = 0;
      let axilLiftZ = 0;

      if (opts.hasParentCollar) {
        if (opts.isLeaderContinuation) {
          // Non-aligned leaders retain the parent-radius weld while their root is embedded.
          if (!isAlignedLeaderContinuation && opts.maxParentRadius && t < maxMetricWeldT) {
            const blend = THREE.MathUtils.smoothstep(t, 0.0, maxMetricWeldT);
            r = THREE.MathUtils.lerp(opts.maxParentRadius, r, blend);
          }
        } else if (!opts.isTulePerimeterFork) {
          // Rama lateral o bifurcación abierta: ensanchamiento basal orgánico + membrana cóncava superior
          const pRad = opts.parentRadius ?? opts.parentWeld?.radius ?? opts.maxParentRadius ?? (baseR * 1.5);
          const bAngle = opts.branchAngleRad ?? 0.85;
          const branchCollarSpan = opts.isTipFork ? maxMetricWeldT : 0.36;
          const collar = computeAngledBranchCollarScale(t, theta, baseR, pRad, bAngle, branchCollarSpan);

          // Dirección axial del tronco padre (por defecto +Y)
          const pAxis =
            opts.parentWeld?.axis && opts.parentWeld.axis.lengthSq() > 1e-4
              ? opts.parentWeld.axis
              : new THREE.Vector3(0, 1, 0);

          // Cuánto mira este vértice hacia la axila superior (1.0 arriba, 0.0 lados, -1.0 abajo)
          const axilDot = radialDir.dot(pAxis);
          const webSpan = opts.isTipFork ? maxMetricWeldT : 0.38;
          const uCollar = t < webSpan ? Math.pow(1.0 - t / webSpan, 2.2) : 0.0;

          // 1. Base más ancha en toda la unión + membrana cóncava suave en la axila superior
          const upperWebBoost = Math.max(0, axilDot) * uCollar * 0.2;
          const lowerShoulderBoost = Math.max(0, -axilDot) * uCollar * 0.1;
          r *= collar.radialMult + collar.axialEllipseBoost + upperWebBoost + lowerShoulderBoost;

          // 2. Deslizar suavemente la membrana superior hacia arriba por el tronco padre sin aleta brusca
          if (!opts.isRoot && uCollar > 0 && axilDot > 0) {
            const webClimb = Math.pow(axilDot, 1.8) * uCollar * Math.min(pRad * 0.15, baseR * 0.25);
            axilLiftX = pAxis.x * webClimb;
            axilLiftY = pAxis.y * webClimb;
            axilLiftZ = pAxis.z * webClimb;
          }

          // 3. Topar solo el ancho lateral (|axilDot| cercano a 0) para que no sobresalga por los costados del tronco
          if (opts.maxParentRadius && t < webSpan) {
            const lateralFactor = 1.0 - Math.abs(axilDot); // 1 en costados, 0 arriba/abajo
            const lateralCap = THREE.MathUtils.lerp(0.94, 1.0, t / webSpan);
            const verticalCap = THREE.MathUtils.lerp(1.1, 1.02, t / webSpan);
            const effCap = THREE.MathUtils.lerp(verticalCap, lateralCap, lateralFactor);
            r = Math.min(r, opts.maxParentRadius * effCap);
          }
        }
      }

      if (opts.matchParentRing && isAlignedLeaderContinuation && parentWeld && i === 0) {
        r = parentWeld.radius;
      } else if (opts.isTrunk && opts.hasLeaderContinuationAtTip && i === tSegs) {
        r = baseR;
      }

      // En troncos murales tipo Árbol del Tule (tule_fluted / radio > 1.45m): sección elíptica
      // ancha de izquierda a derecha (X = 1.62×) y contenida en profundidad (Z = 0.74×)
      // para formar la muralla monumental de pilares verticales fundidos.
      const isTuleWallTube = opts.isTrunk && (isTuleArch || effRStart > 1.45);
      const colEllipX = isTuleWallTube ? 1.62 : 1.0;
      const colEllipZ = isTuleWallTube ? 0.74 : 1.0;

      // Universal botanical Branch Collar (underside shoulder swell) & Branch Bark Ridge (upper crotch lip)
      // Scaled proportionally to branch thickness: subtle on thin twigs, clearly sculpted on medium/thick boughs.
      if (opts.hasParentCollar && !opts.isTrunk && !opts.isRoot && !opts.isLeaderContinuation && t >= 0.04 && t < 0.34) {
        const collarScale = THREE.MathUtils.clamp((effRStart - 0.01) / 0.12, 0.18, 1.0);
        const collarBell = Math.sin(((t - 0.04) / 0.30) * Math.PI);
        const undersideMask = Math.max(0.25, -radialDir.y * 0.85 + 0.40);
        const branchCollarSwell = 1.0 + collarBell * 0.36 * collarScale * undersideMask;
        const upperAxilMask = Math.max(0, radialDir.y - 0.15) / 0.85;
        const ridgeLip = t < 0.20 ? Math.sin(((t - 0.04) / 0.16) * Math.PI) * 0.24 * collarScale * upperAxilMask : 0;
        r *= branchCollarSwell + ridgeLip;
      }

      // Apply elliptical vertical stretch + horizontal root squash + axil web climb
      // Fade elliptical lateral width smoothly back to 1.0 in top 35% of trunk so the top ring is circular
      // and matches the leader branch 1:1 with zero flat elliptical shelf!
      const rawLatW = opts.isTrunk ? THREE.MathUtils.clamp(opts.trunkLateralWidth ?? 1.0, 0.5, 2.5) : 1.0;
      const latW = opts.isTrunk ? THREE.MathUtils.lerp(rawLatW, 1.0, THREE.MathUtils.smoothstep(t, 0.65, 1.0)) : 1.0;
      const effColEllipX = colEllipX * latW;
      const leaderTerminalBlend =
        opts.isTrunk && opts.hasLeaderContinuationAtTip
          ? THREE.MathUtils.smoothstep(t, 0.82, 1.0)
          : 0.0;
      const ringEllipX = THREE.MathUtils.lerp(effColEllipX, 1.0, leaderTerminalBlend);
      const ringEllipZ = THREE.MathUtils.lerp(colEllipZ, 1.0, leaderTerminalBlend);
      const parentEllipBlend =
        opts.isLeaderContinuation &&
        opts.hasParentCollar &&
        parentWeld &&
        parentWeld.axis.dot(tan) > 0.92 &&
        t < 0.25
          ? 1.0 - THREE.MathUtils.smoothstep(t, 0.0, 0.25)
          : 0.0;
      const inheritEllipX = THREE.MathUtils.lerp(
        1.0,
        parentWeld?.ellipseScaleX ?? 1.0,
        parentEllipBlend
      );
      const inheritEllipZ = THREE.MathUtils.lerp(
        1.0,
        parentWeld?.ellipseScaleZ ?? 1.0,
        parentEllipBlend
      );
      const positionRadial = opts.isTrunk
        ? tmpScaledRadial
            .copy(normal)
            .multiplyScalar(radialDir.dot(normal) * ringEllipX)
            .addScaledVector(binormal, radialDir.dot(binormal) * ringEllipZ)
        : parentEllipBlend > 0
        ? tmpScaledRadial
            .copy(normal)
            .multiplyScalar(radialDir.dot(normal) * inheritEllipX)
            .addScaledVector(binormal, radialDir.dot(binormal) * inheritEllipZ)
        : radialDir;
      let vx = pt.x + positionRadial.x * r * rootHorizSquash + axilLiftX;
      let vy: number;
      if (opts.isRoot && t > 0.35) {
        // A partir de la rodilla el vientre se aplasta suavemente contra el suelo y el lomo asoma.
        const flattenBlend = THREE.MathUtils.smoothstep(t, 0.35, 0.65);
        const lowerSquash = THREE.MathUtils.lerp(1.0, 0.55, flattenBlend);
        const upperCrest = THREE.MathUtils.lerp(1.0, 1.06, flattenBlend);
        const yScale = (radialDir.y < 0 ? lowerSquash : upperCrest) * 0.94;
        vy = pt.y + radialDir.y * r * verticalStretch * yScale + axilLiftY;
      } else {
        vy = pt.y + positionRadial.y * r * verticalStretch + axilLiftY;
      }
      let vz = pt.z + positionRadial.z * r * rootHorizSquash + axilLiftZ;
      if (opts.isTrunk && baseFloorY <= 0.2) {
        if (underArchCavityFactor > 0.15) {
          // Con erosión radicular activa: elevar ligeramente el cono invertido oculto para no cortar el suelo
          const liftY = THREE.MathUtils.lerp(-0.12, 0.06, underArchCavityFactor);
          vy = Math.max(baseFloorY + liftY, vy);
        } else if (i === 0) {
          // Modo bosque (rootElevation = 0): hundir el anillo basal bajo el suelo (-0.14m)
          vy = Math.min(vy, baseFloorY - 0.14);
        } else if (i === 1) {
          vy = Math.min(vy, baseFloorY - 0.04);
        }
      }
      // Techo inferior de seguridad: ningún vértice de tronco o raíz puede atravesar el fondo de la isla de terreno
      if (opts.isRoot || (opts.isTrunk && baseFloorY <= 0.25)) {
        const minSafeY = opts.isRoot ? -0.16 : baseFloorY - 0.16;
        vy = Math.max(vy, minSafeY);
      }

      const weldWindow = maxMetricWeldT;
      if (parentWeld && weldAxis && t < weldWindow && !isAlignedLeaderContinuation) {
        const tNormW = t / weldWindow;
        const invW = 1 - tNormW;
        const weldWeight = invW * invW * (3 - 2 * invW);
        tmpWeldRel.set(
          vx - parentWeld.center.x,
          vy - parentWeld.center.y,
          vz - parentWeld.center.z
        );
        const axialProj = tmpWeldRel.dot(weldAxis);
        tmpWeldRad.copy(tmpWeldRel).addScaledVector(weldAxis, -axialProj);
        const radDist = tmpWeldRad.length();
        if (radDist > 1e-5) {
          const localX = weldFrameNormal ? tmpWeldRad.dot(weldFrameNormal) : tmpWeldRad.x;
          const localZ = weldFrameBinormal ? tmpWeldRad.dot(weldFrameBinormal) : tmpWeldRad.z;
          const scaleX = Math.max(0.01, Math.abs(parentWeld.ellipseScaleX ?? 1.0));
          const scaleZ = Math.max(0.01, Math.abs(parentWeld.ellipseScaleZ ?? 1.0));
          const radialAngle = Math.atan2(localZ, localX);
          const ellipseRadius = parentWeld.radius / Math.hypot(
            Math.cos(radialAngle) / scaleX,
            Math.sin(radialAngle) / scaleZ
          );
          const targetSkinR =
            ellipseRadius *
            (opts.isLeaderContinuation ? 1.0 : opts.isTipFork ? 0.98 : opts.isRoot ? 1.02 : 0.96);
          const exitDot =
            weldExitDir && weldExitDir.lengthSq() > 0.5
              ? (tmpWeldRad.dot(weldExitDir) / radDist)
              : 1.0;
          let weldedDist = radDist;
          if (isApexFork) {
            const skinLimit = targetSkinR *
              (opts.isLeaderContinuation ? 1.0 : THREE.MathUtils.lerp(1.08, 0.995, weldWeight));
            weldedDist = Math.min(radDist, skinLimit);
          } else {
            if (exitDot < 0.05) {
              // Back side of branch collar: tuck firmly inside parent trunk so it NEVER pokes out the opposite side
              weldedDist = Math.min(radDist, targetSkinR * 0.62);
            } else if (tNormW < 0.35) {
              const skinLimit = targetSkinR * THREE.MathUtils.lerp(
                0.995,
                0.96,
                THREE.MathUtils.smoothstep(tNormW, 0.0, 0.35)
              );
              weldedDist = Math.min(radDist, skinLimit);
            } else if (radDist > targetSkinR) {
              // Flush SpeedTree collar projection onto parent trunk skin
              weldedDist = THREE.MathUtils.lerp(radDist, targetSkinR, weldWeight * 0.94);
            } else {
              const flareBias = Math.min(1, (exitDot - 0.05) / 0.95);
              weldedDist = THREE.MathUtils.lerp(radDist, targetSkinR, weldWeight * flareBias * 0.82);
            }
          }
          // Subtle organic axial skirt spread only on the exiting side
          const skirtAxialSpread = !isApexFork && exitDot > 0.05 ? axialProj * (1.0 + weldWeight * 0.14) : axialProj;
          const scaleFactor = weldedDist / radDist;
          vx = parentWeld.center.x + weldAxis.x * skirtAxialSpread + tmpWeldRad.x * scaleFactor;
          vy = parentWeld.center.y + weldAxis.y * skirtAxialSpread + tmpWeldRad.y * scaleFactor;
          vz = parentWeld.center.z + weldAxis.z * skirtAxialSpread + tmpWeldRad.z * scaleFactor;
        }
      }

      if (opts.isRoot || (opts.isTrunk && baseFloorY <= 0.25)) {
        vy = Math.max(vy, -0.16);
      }
      positions.push(vx, vy, vz);
      if (emitWeldMask) {
        const wk = THREE.MathUtils.clamp(t / 0.28, 0, 1);
        weldInv.push(isWeldedLimb && !isApexFork ? 1 - wk * wk * (3 - 2 * wk) : 0);
      }
      // Metric UV perimeter follows the same local ellipse as the generated ring.
      const ellipseA = baseR * ringEllipX;
      const ellipseB = baseR * ringEllipZ;
      const ellipsePerim =
        ringEllipX === 1.0 && ringEllipZ === 1.0
          ? 2 * Math.PI * baseR
          : Math.PI * (3 * (ellipseA + ellipseB) - Math.sqrt((3 * ellipseA + ellipseB) * (ellipseA + 3 * ellipseB)));
      const uPerimScale = Math.max(0.35, ellipsePerim / Math.max(0.15, uvMetricTileSize));
      const ringU = uvUStart + u * uPerimScale;
      uvs.push(ringU, vArcCoord);
      pushParentBarkUv(vx, vy, vz, ringU, vArcCoord, t);
      if (i === tSegs && j === 0) {
        uvFrameAtTip = {
          center: pt.clone(),
          axis: tan.clone(),
          normal: normal.clone(),
          binormal: binormal.clone(),
          vAtTip: vArcCoord,
          perimeterScale: uPerimScale,
          tileSize: uvMetricTileSize,
          uStart: uvUStart,
          ellipseScaleX: ringEllipX,
          ellipseScaleZ: ringEllipZ,
        };
      }

      const hasIntrinsic = isBarkWithIntrinsicColor(opts.barkType);
      if (hasIntrinsic) {
        // Uniform neutral vertexColors matching parent trunk without abrupt seam jumps
        let ao = THREE.MathUtils.clamp(0.96 + longitudinalNoise * 0.025, 0.93, 1.0);
        if (pt.y < 0.25 && (opts.isTrunk || opts.isRoot)) {
          const clampedY = Math.max(0, pt.y);
          ao *= THREE.MathUtils.clamp(0.90 + clampedY * 0.40, 0.90, 1.0);
        } else if (opts.hasParentCollar && t < 0.25 && !isApexFork) {
          const collarK = (1 - t / 0.25) * Math.min(1, t / 0.05);
          const upperFoldBias = Math.max(0, radialDir.y);
          ao *= 1.0 - collarK * upperFoldBias * 0.06;
        }
        if (socketCrotchAO > 0.01) {
          ao *= 1.0 - Math.min(0.04, socketCrotchAO);
        }
        if (contourValleyAO > 0.01) {
          ao *= 1.0 - contourValleyAO * 0.72;
        }
        tmpCol.setRGB(ao, ao, ao);

        if (opts.isRoot) {
          // 1. Transición orgánica de corteza del tronco (t < 0.20) a madera radicular pardo-terrosa (#4a3b2c)
          //    más pronunciada cuanto mayor sea Elevación / Erosión Radicular (especialmente realista en abedul blanco).
          const rootElevHere = THREE.MathUtils.clamp(opts.rootElevation ?? 0.35, 0, 1);
          const rootBarkBlend = THREE.MathUtils.smoothstep(t, 0.20, 0.72) * (0.42 + rootElevHere * 0.46);
          const earthyRootCol = new THREE.Color('#4a3b2c');
          tmpCol.lerp(earthyRootCol, rootBarkBlend);

          // 2. Oclusión ambiental (AO) real en la cara inferior de los arcos de raíz
          const undersideAO = radialDir.y < 0 ? 1.0 + radialDir.y * 0.38 : 1.0;
          tmpCol.multiplyScalar(undersideAO);
        }

        // Nudo limpio: mezcla suave directa de corteza a madera oscura, sin anillo claro "ojo".
        // El callus ya no se pinta con #d4aa78 ni con highlight anular; solo un oscurecimiento progresivo.
        if (knotHeartMask > 0.02) {
          const blendAmt = knotHeartMask * (knotIsCrater ? 0.90 : 0.62);
          tmpCol.lerp(cKnotHeart, Math.min(0.92, blendAmt));
        }
      } else {
        // Deep crevices are darker and weathered, ridges are highlighted
        const creviceShade = THREE.MathUtils.clamp(0.54 + longitudinalNoise * 0.34, 0, 1);
        tmpCol.copy(cBase).lerp(cSec, creviceShade);

        // Natural weathered dry wood scar color + callus ring browning (warm brown, never crushed pure black)
        if (knotDarken > 0.02) {
          const cCharcoal = new THREE.Color('#4a3525');
          const ringTone = THREE.MathUtils.clamp(knotDarken + knotRingWave, 0, 1);
          tmpCol.lerp(cCharcoal, ringTone * 0.72);
        } else if (knotLipOut > 0.001) {
          const cBurl = new THREE.Color(opts.colSecondaryHex).multiplyScalar(0.75);
          tmpCol.lerp(cBurl, Math.min(0.5, knotLipOut / (0.35 * Math.max(0.01, baseR))));
        }

        if (underArchCavityFactor > 0.01) {
          // Sombra profunda de cavidad bajo el cuello de raíces (hasta 0.18×, casi negro)
          tmpCol.multiplyScalar(THREE.MathUtils.lerp(1.0, 0.18, underArchCavityFactor));
        }
        // Integración terrosa / suciedad basal suave donde el tronco y las raíces tocan el suelo
        if (vy < 0.18 && (opts.isTrunk || opts.isRoot)) {
          const soilProx = 1.0 - THREE.MathUtils.clamp((vy + 0.04) / 0.22, 0, 1);
          const soilTint = new THREE.Color('#3b3024');
          tmpCol.lerp(soilTint, soilProx * 0.45);
        }
        if (contourValleyAO > 0.01) {
          tmpCol.multiplyScalar(1.0 - contourValleyAO * 0.65);
        }
        // Sombreado cóncavo natural en los huecos/valles entre contrafuertes de raíces
        if (syncButtressDisp < -0.005 && baseR > 0.01) {
          const valleyDepth = THREE.MathUtils.clamp(-syncButtressDisp / (baseR * 0.45), 0, 1);
          tmpCol.multiplyScalar(1.0 - valleyDepth * 0.28);
        }

        // Basal velvet moss on shaded side and lower trunk
        if (opts.veteranTrunk?.mossCoverage && opts.isTrunk && t < 0.35) {
          const mossAmt = opts.veteranTrunk.mossCoverage;
          const northFacing = Math.max(0, -Math.cos(theta));
          const mossFactor = (1 - t / 0.35) * northFacing * mossAmt;
          if (mossFactor > 0.05) {
            const cMoss = new THREE.Color('#3f6212');
            tmpCol.lerp(cMoss, mossFactor * 0.75);
          }
        }

        // Lichen crusts on bark
        if (opts.veteranTrunk?.lichenCoverage && !opts.isRoot) {
          const lichenAmt = opts.veteranTrunk.lichenCoverage;
          const lichenNoise = Math.sin(theta * 7 + t * 14) * Math.cos(theta * 3 - t * 8);
          if (lichenNoise > 0.35) {
            const cLichen = new THREE.Color('#eab308');
            tmpCol.lerp(cLichen, (lichenNoise - 0.35) * 1.5 * lichenAmt * 0.7);
          }
        }
      }

      // Darken the root grain valleys so the longitudinal cords read clearly even under flat light.
      if (opts.isRoot) {
        tmpCol.multiplyScalar(0.86 + rootGroove * 0.14);
      }

      // Corteza de brote joven: ramillas finas (< 2.2 cm de radio) pierden la corteza blanca/madura
      // y viran hacia marrón cálido oscuro (#4a3226) para separar visualmente el esqueleto de las ramillas.
      if (!opts.isTrunk && !opts.isRoot && baseR < 0.022) {
        const twigFactor = 1.0 - THREE.MathUtils.smoothstep(baseR, 0.005, 0.022);
        const cTwigBark = new THREE.Color('#4a3226');
        tmpCol.lerp(cTwigBark, twigFactor * 0.82);
      }

      colors.push(
        THREE.MathUtils.clamp(tmpCol.r, 0, 1),
        THREE.MathUtils.clamp(tmpCol.g, 0, 1),
        THREE.MathUtils.clamp(tmpCol.b, 0, 1)
      );
    }
  }

  // Quads connecting adjacent rings
  for (let i = 0; i < tSegs; i++) {
    for (let j = 0; j < rSegs; j++) {
      const a = i * (rSegs + 1) + j;
      const b = (i + 1) * (rSegs + 1) + j;
      const c = (i + 1) * (rSegs + 1) + (j + 1);
      const d = i * (rSegs + 1) + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  // Compute body-quad vertex normals FIRST so buried endcaps never bend boundary ring normals into +/-Y creases
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (emitWeldMask) geo.setAttribute('aWeldInv', new THREE.Float32BufferAttribute(weldInv, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld normals across the u=0 / u=1 UV seam on body rings
  const bodyNormAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const ringStride = rSegs + 1;
  const lastRingStart = tSegs * ringStride;
  if (bodyNormAttr) {
    for (let i = 0; i <= tSegs; i++) {
      const idx0 = i * ringStride;
      const idx1 = idx0 + rSegs;
      const nx = bodyNormAttr.getX(idx0) + bodyNormAttr.getX(idx1);
      const ny = bodyNormAttr.getY(idx0) + bodyNormAttr.getY(idx1);
      const nz = bodyNormAttr.getZ(idx0) + bodyNormAttr.getZ(idx1);
      const len = Math.hypot(nx, ny, nz) || 1;
      bodyNormAttr.setXYZ(idx0, nx / len, ny / len, nz / len);
      bodyNormAttr.setXYZ(idx1, nx / len, ny / len, nz / len);
    }
  }
  const savedRing0 = bodyNormAttr
    ? Array.from({ length: ringStride }, (_, j) => [
        bodyNormAttr.getX(j),
        bodyNormAttr.getY(j),
        bodyNormAttr.getZ(j),
      ])
    : null;
  const savedLastRing = bodyNormAttr
    ? Array.from({ length: ringStride }, (_, j) => [
        bodyNormAttr.getX(lastRingStart + j),
        bodyNormAttr.getY(lastRingStart + j),
        bodyNormAttr.getZ(lastRingStart + j),
      ])
    : null;

  // Bifurcations close into a shallow saddle unless a centered leader continues through the tip.
  const tipTan = curve.getTangentAt(1.0).normalize();
  const tipIsBuried = curve.getPointAt(1.0).y < -0.02;
  let tipApexIdx = -1;
  if (!opts.hasLeaderContinuationAtTip) {
    const domeDist = opts.hasChildrenAtTip
      ? -Math.max(0.008, opts.rEnd * 0.22)
      : Math.max(0.006, opts.rEnd * 0.25);
    const tipApex = curve.getPointAt(1.0).clone().addScaledVector(tipTan, domeDist);
    tipApexIdx = positions.length / 3;
    positions.push(tipApex.x, tipApex.y, tipApex.z);
    if (emitWeldMask) weldInv.push(0);
    uvs.push(uvUStart + 0.5 * uvRepeatX, uvVStart + uvRepeatY);
    pushParentBarkUv(tipApex.x, tipApex.y, tipApex.z, uvs[uvs.length - 2], uvs[uvs.length - 1], 1);
    const apexCol = (isBarkWithIntrinsicColor(opts.barkType) ? new THREE.Color(0.95, 0.95, 0.95) : cBase).clone();
    if (!opts.isTrunk && !opts.isRoot && opts.rEnd < 0.022) {
      const apexTwigFactor = 1.0 - THREE.MathUtils.smoothstep(opts.rEnd, 0.005, 0.022);
      apexCol.lerp(new THREE.Color('#4a3226'), apexTwigFactor * 0.82);
    }
    colors.push(
      THREE.MathUtils.clamp(apexCol.r, 0, 1),
      THREE.MathUtils.clamp(apexCol.g, 0, 1),
      THREE.MathUtils.clamp(apexCol.b, 0, 1)
    );
    // Buried tips or clean-cut broken limbs skip the apical dome.
    if (!tipIsBuried && !opts.hasCleanCutTip) {
      for (let j = 0; j < rSegs; j++) {
        indices.push(lastRingStart + j, lastRingStart + j + 1, tipApexIdx);
      }
    }
  }

  // Parent-welded branch openings sit inside the parent mesh; only standalone collars need a sealing cap.
  let baseApexIdx = -1;
  const baseTan = curve.getTangentAt(0).normalize();
  if (opts.hasParentCollar && !opts.isRoot && !opts.parentWeld) {
    const baseApex = curve.getPointAt(0).clone().addScaledVector(baseTan, -Math.max(0.005, opts.rStart * 0.2));
    baseApexIdx = positions.length / 3;
    positions.push(baseApex.x, baseApex.y, baseApex.z);
    if (emitWeldMask) weldInv.push(0);
    uvs.push(uvUStart + 0.5 * uvRepeatX, uvVStart);
    pushParentBarkUv(baseApex.x, baseApex.y, baseApex.z, uvs[uvs.length - 2], uvs[uvs.length - 1], 0);
    const baseColVal = isBarkWithIntrinsicColor(opts.barkType)
      ? new THREE.Color(0.95, 0.95, 0.95)
      : cBase;
    colors.push(
      THREE.MathUtils.clamp(baseColVal.r, 0, 1),
      THREE.MathUtils.clamp(baseColVal.g, 0, 1),
      THREE.MathUtils.clamp(baseColVal.b, 0, 1)
    );
    for (let j = 0; j < rSegs; j++) {
      indices.push(j, baseApexIdx, j + 1);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (emitWeldMask) geo.setAttribute('aWeldInv', new THREE.Float32BufferAttribute(weldInv, 1));
  geo.setAttribute('aParentBarkUv', new THREE.Float32BufferAttribute(parentBarkUvs, 2));
  geo.setAttribute('aParentBarkUvValid', new THREE.Float32BufferAttribute(parentUvValid, 1));
  geo.setAttribute('aWeldUvBlend', new THREE.Float32BufferAttribute(weldUvBlend, 1));
  geo.setIndex(indices);

  const finalNormals = new Float32Array(positions.length);
  if (bodyNormAttr) {
    finalNormals.set(bodyNormAttr.array as Float32Array);
  }
  if (tipApexIdx >= 0) {
    finalNormals[tipApexIdx * 3] = tipTan.x;
    finalNormals[tipApexIdx * 3 + 1] = tipTan.y;
    finalNormals[tipApexIdx * 3 + 2] = tipTan.z;
  }
  if (baseApexIdx >= 0) {
    finalNormals[baseApexIdx * 3] = -baseTan.x;
    finalNormals[baseApexIdx * 3 + 1] = -baseTan.y;
    finalNormals[baseApexIdx * 3 + 2] = -baseTan.z;
  }
  if (savedRing0 && (opts.hasParentCollar || opts.isTrunk)) {
    for (let j = 0; j < ringStride; j++) {
      finalNormals[j * 3] = savedRing0[j][0];
      finalNormals[j * 3 + 1] = savedRing0[j][1];
      finalNormals[j * 3 + 2] = savedRing0[j][2];
    }
  }
  if (savedLastRing && opts.hasChildrenAtTip) {
    for (let j = 0; j < ringStride; j++) {
      const idx = (lastRingStart + j) * 3;
      finalNormals[idx] = savedLastRing[j][0];
      finalNormals[idx + 1] = savedLastRing[j][1];
      finalNormals[idx + 2] = savedLastRing[j][2];
    }
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(finalNormals, 3));
  if (opts.parentWeld && !isAlignedLeaderContinuation) {
    const weldFactor = opts.isTrunk ? 1.8 : 1.25;
    const blendLen = Math.max(
      opts.parentWeld.radius * 2.0,
      opts.parentWeld.radius + effRStart * weldFactor,
      effRStart * 2.0
    );
    applySpeedTreeWeldNormalBlend(
      geo,
      opts.parentWeld.center,
      blendLen,
      opts.parentWeld.axis,
      opts.parentWeld.ellipseScaleX ?? 1.0,
      opts.parentWeld.ellipseScaleZ ?? 1.0,
      opts.parentWeld.uvFrame
    );
  }
  if (uvFrameAtTip) geo.userData.parentWeldUvFrame = uvFrameAtTip;
  geo.userData.radialSegments = rSegs;
  return geo;
}

/**
 * Builds a clean, beveled exposed-wood cut cap for snapped/broken branches:
 * - Never protrudes outside the bark (max radius 0.97 * tipRadius).
 * - Separate vertices for crisp hard-crease normals and sapwood -> heartwood gradient.
 */
export function buildCleanCutWoodCap(
  tipCenter: THREE.Vector3,
  branchTangent: THREE.Vector3,
  tipRadius: number,
  radialSegs: number,
  rand: () => number
): THREE.BufferGeometry {
  const segs = Math.max(8, radialSegs);
  // Align cut plane flush with the branch's exact end ring (no tilted gap or overhanging white collar)
  const cutNormal = branchTangent.clone().normalize();

  const ref = Math.abs(cutNormal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const uAxis = new THREE.Vector3().crossVectors(cutNormal, ref).normalize();
  const vAxis = new THREE.Vector3().crossVectors(cutNormal, uAxis).normalize();

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cSapwood = new THREE.Color('#b89162');
  const cHeartwood = new THREE.Color('#6b4c32');
  const rBase = Math.max(0.006, tipRadius);

  const centerOffset = (rand() - 0.5) * rBase * 0.12;
  positions.push(
    tipCenter.x + cutNormal.x * centerOffset,
    tipCenter.y + cutNormal.y * centerOffset,
    tipCenter.z + cutNormal.z * centerOffset
  );
  uvs.push(0.5, 0.5);
  colors.push(cHeartwood.r, cHeartwood.g, cHeartwood.b);

  const rings = [
    { rMult: 0.58, col: cHeartwood.clone().lerp(cSapwood, 0.45), zLift: centerOffset * 0.5, wobbleAmp: 0.04 },
    { rMult: 0.99, col: cSapwood, zLift: 0, wobbleAmp: 0.0 },
  ];

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 3 + tipCenter.x * 9) * ring.wobbleAmp;
      const r = rBase * ring.rMult * wobble;
      const zShift = ring.zLift + (rIdx === 0 ? Math.sin(a * 2) * rBase * 0.03 : 0);

      const px = tipCenter.x + (uAxis.x * Math.cos(a) + vAxis.x * Math.sin(a)) * r + cutNormal.x * zShift;
      const py = tipCenter.y + (uAxis.y * Math.cos(a) + vAxis.y * Math.sin(a)) * r + cutNormal.y * zShift;
      const pz = tipCenter.z + (uAxis.z * Math.cos(a) + vAxis.z * Math.sin(a)) * r + cutNormal.z * zShift;

      positions.push(px, py, pz);
      uvs.push(0.5 + Math.cos(a) * 0.5 * ring.rMult, 0.5 + Math.sin(a) * 0.5 * ring.rMult);
      colors.push(ring.col.r, ring.col.g, ring.col.b);
    }
  }

  const stride = segs + 1;
  for (let j = 0; j < segs; j++) {
    indices.push(0, 1 + j, 1 + j + 1);
  }
  for (let j = 0; j < segs; j++) {
    const a = 1 + j;
    const b = 1 + stride + j;
    const c = 1 + stride + j + 1;
    const d = 1 + j + 1;
    indices.push(a, b, c, a, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function setGeometryColor(geo: THREE.BufferGeometry, color: THREE.Color | string): void {
  const c = typeof color === 'string' ? new THREE.Color(color) : color;
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Generates true 3D high-relief botanical meshes for:
 * 1. Healed callus scar rings (Rodetes cicatriciales con madera concéntrica).
 * 2. Protruding broken/pruned branch stubs (Tocones o muñones de poda con fractura astillada).
 * 3. Ancient deep hollow rot cavities (Cráteres huecos / ojos de madera añeja de vejez).
 * 4. Shelf bracket fungi (Setas de madera / yesqueros tipo Fomes fomentarius / Ganoderma).
 * 5. Amber viscous resin tears (Gotas y exudaciones de savia ámbar).
 * 6. Defensive sharp bark thorns (Espinas cónicas protectoras).
 * 7. Peeling bark flakes (Placas de corteza desprendidas exfoliantes).
 */
export function buildSculptedWoodKnotAndVeterancyMeshes(
  res: ResolvedSculptLimb,
  raw: SculptLimbNode,
  knots: WoodKnotSpec[],
  config: CustomSculptTreeConfig,
  lod: PolygonLOD,
  rand: () => number,
  profileOpts?: {
    /** Optional explicit radius samples along t=0..1 (overrides rStart->rEnd taper, used for ringed palm stipes) */
  customRadii?: number[];
  radiusProfileCurve?: CurveControlPoint[];
    basalFlareBoost?: number;
    hasSyncButtresses?: boolean;
  }
): THREE.BufferGeometry[] {
  const outGeos: THREE.BufferGeometry[] = [];
  const isTrunk = res.kind === 'trunk';
  const cTrunkBase = new THREE.Color(config.trunkColor || '#5c4033');
  const cTrunkSec = new THREE.Color(config.trunkSecondaryColor || '#75573e');

  const evalLimbRadiusAt = (sampleT: number): number => {
    let r =
      isTrunk && profileOpts?.radiusProfileCurve && profileOpts.radiusProfileCurve.length >= 2
        ? Math.max(
            0.004,
            res.radiusStart *
              THREE.MathUtils.clamp(evaluateParametricCurve(profileOpts.radiusProfileCurve, sampleT), 0.04, 1.5)
          )
        : THREE.MathUtils.lerp(res.radiusStart, res.radiusEnd, Math.pow(sampleT, 0.85));
    if (isTrunk && (profileOpts?.basalFlareBoost ?? 0) > 0.005 && sampleT < 0.36) {
      const bf = Math.pow(1 - sampleT / 0.36, 2.2);
      r *= 1.0 + bf * (profileOpts?.basalFlareBoost ?? 0);
    }
    if (
      isTrunk &&
      !profileOpts?.hasSyncButtresses &&
      sampleT < 0.22 &&
      !(profileOpts?.radiusProfileCurve && profileOpts.radiusProfileCurve.length >= 2)
    ) {
      const flareT = 1 - sampleT / 0.22;
      r *= 1 + flareT * flareT * 0.45;
    }
    return Math.max(0.015, r);
  };

  // 1. SCULPT 3D WOOD KNOTS (Anatomical knots on limb surface)
  if (knots && knots.length > 0) {
    // Helper: Parallel-Transport frame identical to buildRealisticWoodLimbTube & TreeViewport click raycaster
    const sampleParallelFrameAt = (targetT: number) => {
      const steps = 32;
      let prevTan = res.curve.getTangentAt(0).normalize();
      let fNorm = new THREE.Vector3(0, 0, 1);
      if (Math.abs(prevTan.dot(fNorm)) > 0.9) fNorm.set(1, 0, 0);
      fNorm.crossVectors(prevTan, fNorm).normalize();
      for (let s = 1; s <= steps; s++) {
        const curT = (s / steps) * targetT;
        const curTan = res.curve.getTangentAt(curT).normalize();
        const axis = new THREE.Vector3().crossVectors(prevTan, curTan);
        if (axis.lengthSq() > 1e-8) {
          axis.normalize();
          const ang = Math.acos(THREE.MathUtils.clamp(prevTan.dot(curTan), -1, 1));
          fNorm.applyAxisAngle(axis, ang).normalize();
        }
        prevTan = curTan;
      }
      const fBinorm = new THREE.Vector3().crossVectors(prevTan, fNorm).normalize();
      return { norm: fNorm, binorm: fBinorm };
    };

    const limbLen = Math.max(0.25, res.curve.getLength());

    for (let kIdx = 0; kIdx < knots.length; kIdx++) {
      const knot = knots[kIdx];
      const t = THREE.MathUtils.clamp(knot.t, 0.06, 0.94);
      const curvePt = res.curve.getPointAt(t);
      const curveTan = res.curve.getTangentAt(t).normalize();
      const { norm, binorm } = sampleParallelFrameAt(t);

      const radialDir = norm
        .clone()
        .multiplyScalar(Math.cos(knot.angleRad))
        .addScaledVector(binorm, Math.sin(knot.angleRad))
        .normalize();

      const limbR = evalLimbRadiusAt(t);
      const surfacePt = curvePt.clone().addScaledVector(radialDir, limbR * 0.98);
      const knotScale = Math.max(0.35, knot.radius);
      const kRad = Math.max(0.055, knotScale * limbR * (isTrunk ? 0.54 : 0.44));
      const kType =
        knot.type ||
        (knot.depth > 0.65
          ? 'hollow_cavity'
          : knot.stubLength && knot.stubLength > 0.12
          ? 'branch_stub'
          : 'callus_scar');

      if (kType === 'branch_stub') {
        // 🪵 TOCÓN O MUÑÓN DE PODA: Embedded 65% deep into the trunk + flared +45% basal bark collar + splintered dark tip
        const protrudeLen = Math.max(0.09, (knot.stubLength ?? 0.45) * knotScale * limbR * 1.25);
        const embedDepth = limbR * 0.65;
        const totalStubLen = protrudeLen + embedDepth;
        const nSegs = lod === 'low' ? 12 : 18;
        const hSegs = 8;

        const stubGeo = new THREE.CylinderGeometry(kRad * 0.68, kRad * 0.94, totalStubLen, nSegs, hSegs, false);
        const posAttr = stubGeo.attributes.position;
        const colArr = new Float32Array(posAttr.count * 3);
        const cPith = new THREE.Color('#4a3525');
        const cSapwood = new THREE.Color('#d49a5a');

        for (let i = 0; i < posAttr.count; i++) {
          let lx = posAttr.getX(i);
          let ly = posAttr.getY(i);
          let lz = posAttr.getZ(i);
          const normH = THREE.MathUtils.clamp((ly + totalStubLen * 0.5) / totalStubLen, 0, 1);
          const surfaceNorm = embedDepth / totalStubLen;
          const relFromSurface = (normH - surfaceNorm) / Math.max(0.05, 1 - surfaceNorm);

          // +45% smoothstep flared bark collar around the base where the stub exits the trunk
          if (relFromSurface > -0.15 && relFromSurface < 0.34) {
            const collarPhase = 1.0 - Math.abs((relFromSurface - 0.05) / 0.29);
            const s = THREE.MathUtils.clamp(collarPhase, 0, 1);
            const smoothCollar = s * s * (3 - 2 * s);
            const flareMult = 1.0 + smoothCollar * 0.45;
            lx *= flareMult;
            lz *= flareMult;
          }

          const isTipCutFace = normH > 0.92;
          if (isTipCutFace) {
            const ang = Math.atan2(lz, lx);
            const rFrac = Math.min(1, Math.hypot(lx, lz) / Math.max(0.005, kRad * 0.68));
            const splinter = (Math.sin(ang * 5.0) * 0.5 + (rand() - 0.5)) * protrudeLen * 0.16;
            ly += splinter;
            // Concentric growth rings: dark heartwood pith in center -> warm amber sapwood on outer cut rim
            const ringWave = 0.5 + 0.5 * Math.sin(rFrac * 18.0);
            const tipCol = cPith.clone().lerp(cSapwood, Math.pow(rFrac, 0.85) * 0.78 + ringWave * 0.16);
            colArr[i * 3] = tipCol.r;
            colArr[i * 3 + 1] = tipCol.g;
            colArr[i * 3 + 2] = tipCol.b;
          } else {
            const sideAO = 0.92 + normH * 0.08;
            colArr[i * 3] = sideAO;
            colArr[i * 3 + 1] = sideAO;
            colArr[i * 3 + 2] = sideAO;
          }
          posAttr.setXYZ(i, lx, ly, lz);
        }
        stubGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
        stubGeo.computeVertexNormals();

        const qY = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), radialDir);
        stubGeo.applyQuaternion(qY);
        const centerOffset = (protrudeLen - embedDepth) * 0.5;
        stubGeo.translate(
          surfacePt.x + radialDir.x * centerOffset,
          surfacePt.y + radialDir.y * centerOffset,
          surfacePt.z + radialDir.z * centerOffset
        );
        // SpeedTree normal blending at the stub base collar so it fuses seamlessly with the trunk
        applySpeedTreeWeldNormalBlend(stubGeo, curvePt, limbR + kRad * 1.4, curveTan);
        outGeos.push(ensureStandardAttributes(stubGeo));
      } else {
        // 🪵 HIGH-RESOLUTION CONFORMAL SCULPTED KNOT PATCH (Callo / Cráter):
        // 28×14 dense polar grid wrapped directly onto the trunk cylinder surface with buried outer skirt,
        // SpeedTree normal blending along the border (zero floating gap), bold 3D organic relief,
        // and high-contrast anatomical colors (bark swell -> warm amber callus -> dark ringed heartwood / pitch crater).
        const isCrater = kType === 'hollow_cavity';
        const angSegs = lod === 'low' ? 18 : 28;
        const radRings = lod === 'low' ? 9 : 14;
        const patchR = Math.max(0.085, knotScale * limbR * (isTrunk ? 0.72 : 0.60));
        const ovalY = 1.75; // Anatomical 1.75:1 vertical oval wood scar proportion
        const maxDeltaTheta = Math.min(Math.PI * 0.44, patchR / Math.max(0.045, limbR));
        const depthFactor = THREE.MathUtils.clamp(knot.depth ?? 0.65, 0.3, 1.3);
        const seed = kIdx * 2.17 + knot.t * 17.3 + knot.angleRad * 3.1;

        const positions: number[] = [];
        const uvs: number[] = [];
        const colors: number[] = [];
        const indices: number[] = [];
        const vertRhos: number[] = [];
        const vertTrunkDirs: THREE.Vector3[] = [];

        const evalKnotVertex = (rho: number, phi: number) => {
          const wobble =
            1.0 +
            0.10 * Math.sin(phi * 3.0 + seed) +
            0.06 * Math.cos(phi * 5.0 - seed * 1.3) +
            0.035 * Math.sin(phi * 7.0 + seed * 0.7);
          const dTheta = Math.cos(phi) * rho * maxDeltaTheta * wobble;
          const dY = Math.sin(phi) * rho * patchR * ovalY * wobble;

          const sT = THREE.MathUtils.clamp(t + dY / limbLen, 0.01, 0.99);
          const sAng = knot.angleRad + dTheta;
          const sPt = res.curve.getPointAt(sT);
          const sR = evalLimbRadiusAt(sT);
          const sDir = norm
            .clone()
            .multiplyScalar(Math.cos(sAng))
            .addScaledVector(binorm, Math.sin(sAng))
            .normalize();

          // 3D Anatomical relief relative to trunk cylinder surface (sR)
          let relief = 0;
          if (isCrater) {
            // Low-profile weathered outer bark rim peaking at rho ≈ 0.66
            const rimBell = Math.exp(-Math.pow((rho - 0.66) / 0.18, 2));
            const rimCracks =
              (Math.sin(phi * 9.0 + seed) * 0.5 + Math.cos(phi * 13.0 - seed) * 0.5) * 0.03 * patchR;
            relief += rimBell * (0.19 * patchR) + rimBell * rimCracks;

            // Deep hollow cavity plunging steeply inward for rho < 0.55
            if (rho < 0.55) {
              const uC = rho / 0.55;
              const bowlDepth = Math.min(patchR * 0.62, sR * 0.58) * depthFactor;
              relief -= Math.pow(Math.cos(uC * Math.PI * 0.5), 0.72) * bowlDepth;
            }
          } else {
            // Callo de cicatrización: subtle low-relief healing callus lip peaking at rho ≈ 0.58
            const lipBell = Math.exp(-Math.pow((rho - 0.58) / 0.22, 2));
            const lipFolds = (0.5 + 0.5 * Math.sin(phi * 11.0 + seed)) * 0.03 * patchR;
            relief += lipBell * (0.21 * patchR) + lipBell * lipFolds;

            // Central dark wooden scar eye with subtle concentric growth-ring ripples
            if (rho < 0.46) {
              const uE = rho / 0.46;
              const eyeDip = Math.cos(uE * Math.PI * 0.5) * 0.20 * patchR * depthFactor;
              const ringRipples = Math.sin(rho * 30.0) * 0.016 * patchR * (1 - uE);
              relief += 0.06 * patchR * (1 - uE) - eyeDip + ringRipples;
            }
          }

          // Bury outer skirt (rho > 0.80) cleanly inside the trunk surface so ZERO floating gap ever appears
          if (rho > 0.80) {
            const skirtT = (rho - 0.80) / 0.20;
            const smoothSkirt = skirtT * skirtT * (3 - 2 * skirtT);
            relief = THREE.MathUtils.lerp(relief, -sR * 0.10, smoothSkirt);
          }

          const finalR = Math.max(0.008, sR + relief);
          const pos = sPt.clone().addScaledVector(sDir, finalR);

          // Harmonized bark-matching vertex color: outer lip keeps natural bark (10% warmer/darker),
          // reserving dark inner wood (#4a3728 -> #2b1e16) smoothly for the sunken center (rho < 0.55)
          let cr = 0.96;
          let cg = 0.96;
          let cb = 0.96;

          const uFade = THREE.MathUtils.clamp(rho / 0.55, 0, 1);
          const smoothCenter = 1.0 - uFade * uFade * (3 - 2 * uFade);
          if (isCrater) {
            if (rho < 0.55) {
              cr = THREE.MathUtils.lerp(0.88, 0.12, smoothCenter);
              cg = THREE.MathUtils.lerp(0.86, 0.08, smoothCenter);
              cb = THREE.MathUtils.lerp(0.84, 0.05, smoothCenter);
            } else if (rho < 0.78) {
              const uRim = (rho - 0.55) / 0.23;
              cr = THREE.MathUtils.lerp(0.88, 0.96, uRim);
              cg = THREE.MathUtils.lerp(0.86, 0.96, uRim);
              cb = THREE.MathUtils.lerp(0.84, 0.96, uRim);
            }
          } else {
            if (rho < 0.55) {
              const rings = 0.5 + 0.5 * Math.sin(uFade * 16.0);
              const centerR = THREE.MathUtils.lerp(0.19, 0.34, rings * 0.4 + uFade * 0.4);
              const centerG = THREE.MathUtils.lerp(0.13, 0.24, rings * 0.4 + uFade * 0.4);
              const centerB = THREE.MathUtils.lerp(0.09, 0.17, rings * 0.4 + uFade * 0.4);
              cr = THREE.MathUtils.lerp(0.88, centerR, smoothCenter);
              cg = THREE.MathUtils.lerp(0.86, centerG, smoothCenter);
              cb = THREE.MathUtils.lerp(0.84, centerB, smoothCenter);
            } else if (rho < 0.78) {
              const uRim = (rho - 0.55) / 0.23;
              cr = THREE.MathUtils.lerp(0.88, 0.96, uRim);
              cg = THREE.MathUtils.lerp(0.86, 0.96, uRim);
              cb = THREE.MathUtils.lerp(0.84, 0.96, uRim);
            }
          }

          positions.push(pos.x, pos.y, pos.z);
          uvs.push(0.5 + Math.cos(phi) * rho * 0.5, 0.5 + Math.sin(phi) * rho * 0.5);
          colors.push(cr, cg, cb);
          vertRhos.push(rho);
          vertTrunkDirs.push(sDir);
        };

        // Vertex 0: center of knot eye/cavity
        evalKnotVertex(0, 0);

        // Concentric rings 1..radRings
        for (let rIdx = 1; rIdx <= radRings; rIdx++) {
          const rho = rIdx / radRings;
          for (let aIdx = 0; aIdx < angSegs; aIdx++) {
            const phi = (aIdx / angSegs) * Math.PI * 2;
            evalKnotVertex(rho, phi);
          }
        }

        // Center triangle fan (counter-clockwise outward-facing)
        for (let aIdx = 0; aIdx < angSegs; aIdx++) {
          const nextA = (aIdx + 1) % angSegs;
          indices.push(0, 1 + aIdx, 1 + nextA);
        }

        // Concentric ring quads (counter-clockwise outward-facing)
        for (let rIdx = 1; rIdx < radRings; rIdx++) {
          const currStart = 1 + (rIdx - 1) * angSegs;
          const nextStart = 1 + rIdx * angSegs;
          for (let aIdx = 0; aIdx < angSegs; aIdx++) {
            const nextA = (aIdx + 1) % angSegs;
            const a = currStart + aIdx;
            const b = nextStart + aIdx;
            const c = nextStart + nextA;
            const d = currStart + nextA;
            indices.push(a, b, c, a, c, d);
          }
        }

        const knotGeo = new THREE.BufferGeometry();
        knotGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        knotGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        knotGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        knotGeo.setIndex(indices);
        knotGeo.computeVertexNormals();

        // SpeedTree Normal Blending along the outer bark skirt (rho > 0.72) so lighting melts invisibly into trunk
        const kNormAttr = knotGeo.attributes.normal;
        const tmpN = new THREE.Vector3();
        for (let vi = 0; vi < vertRhos.length; vi++) {
          const rho = vertRhos[vi];
          if (rho > 0.72) {
            const bw = THREE.MathUtils.clamp((rho - 0.72) / 0.24, 0, 1);
            const smoothBW = bw * bw * (3 - 2 * bw);
            tmpN.fromBufferAttribute(kNormAttr, vi);
            tmpN.lerp(vertTrunkDirs[vi], smoothBW).normalize();
            kNormAttr.setXYZ(vi, tmpN.x, tmpN.y, tmpN.z);
          }
        }
        kNormAttr.needsUpdate = true;
        outGeos.push(ensureStandardAttributes(knotGeo));
      }
    }
  }

  // 2. BOTANICAL VETERAN TRUNK STRUCTURES (Age, Senescence & Natural Wood Defects)
  if (isTrunk && config.veteranTrunk) {
    const vt = config.veteranTrunk;
    const age = vt.treeAge ?? 0.5;

    // 🍄 HONGOS YESQUEROS / SETAS DE MADERA EN FORMA DE REPISA (Fomes fomentarius / Ganoderma)
    const fungiIntensity = vt.bracketFungi ?? (age > 0.6 ? (age - 0.6) * 1.8 : 0);
    if (fungiIntensity > 0.05) {
      const count = Math.max(3, Math.round(fungiIntensity * 9.5));
      for (let f = 0; f < count; f++) {
        const ft = THREE.MathUtils.clamp(0.28 + (f / (count + 0.5)) * 0.48 + (rand() - 0.5) * 0.05, 0.26, 0.80);
        const fPt = res.curve.getPointAt(ft);
        const fTan = res.curve.getTangentAt(ft).normalize();
        const fAngle = (f * 2.4 + rand() * 0.5) % (Math.PI * 2);

        let fNorm = new THREE.Vector3(0, 0, 1);
        if (Math.abs(fTan.dot(fNorm)) > 0.9) fNorm.set(1, 0, 0);
        fNorm.crossVectors(fTan, fNorm).normalize();
        const fBinorm = new THREE.Vector3().crossVectors(fTan, fNorm).normalize();
        const fRadDir = fNorm.clone().multiplyScalar(Math.cos(fAngle)).addScaledVector(fBinorm, Math.sin(fAngle)).normalize();

        const horizDir = new THREE.Vector3(fRadDir.x, 0, fRadDir.z);
        if (horizDir.lengthSq() < 0.05) continue;
        horizDir.normalize();

        const limbR = evalLimbRadiusAt(ft);
        const shelfW = Math.max(0.11, limbR * 0.52 * (0.8 + rand() * 0.5));
        const shelfH = shelfW * 0.35;

        const shelf = new THREE.CylinderGeometry(
          shelfW,
          shelfW * 0.76,
          shelfH,
          12,
          1,
          false,
          -Math.PI * 0.5,
          Math.PI
        );
        const qHoriz = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), horizDir);
        shelf.applyQuaternion(qHoriz);
        const shelfPos = fPt.clone().addScaledVector(horizDir, limbR * 0.82);
        shelf.translate(shelfPos.x, shelfPos.y, shelfPos.z);

        const shelfPosAttr = shelf.attributes.position;
        const shelfCols = new Float32Array(shelfPosAttr.count * 3);
        const cFungiInner = new THREE.Color('#4a3728');
        const cFungiOchre = new THREE.Color('#a87538');
        const cFungiMargin = new THREE.Color('#ece1cb');
        for (let i = 0; i < shelfPosAttr.count; i++) {
          const py = shelfPosAttr.getY(i);
          const isTop = py >= shelfPos.y + shelfH * 0.15;
          const tone = isTop
            ? (i % 3 === 0 ? cFungiMargin : (i % 2 === 0 ? cFungiOchre : cFungiInner))
            : new THREE.Color('#cbba9e');
          shelfCols[i * 3] = tone.r;
          shelfCols[i * 3 + 1] = tone.g;
          shelfCols[i * 3 + 2] = tone.b;
        }
        shelf.setAttribute('color', new THREE.BufferAttribute(shelfCols, 3));
        shelf.computeVertexNormals();
        outGeos.push(ensureStandardAttributes(shelf));
      }
    }

    // 💧 EXUDACIONES DE RESINA / SAVIA ÁMBAR (Viscous amber resin drops)
    const resinIntensity = vt.resinExudation ?? (age > 0.35 ? (age - 0.35) * 0.7 : 0);
    if (resinIntensity > 0.05) {
      const dropCount = Math.max(2, Math.round(resinIntensity * 8));
      for (let d = 0; d < dropCount; d++) {
        const dt = THREE.MathUtils.clamp(0.25 + (d / (dropCount + 0.5)) * 0.55 + (rand() - 0.5) * 0.06, 0.18, 0.85);
        const dPt = res.curve.getPointAt(dt);
        const dTan = res.curve.getTangentAt(dt).normalize();
        const dAngle = (d * 1.9 + rand() * 0.7) % (Math.PI * 2);

        let dNorm = new THREE.Vector3(0, 0, 1);
        if (Math.abs(dTan.dot(dNorm)) > 0.9) dNorm.set(1, 0, 0);
        dNorm.crossVectors(dTan, dNorm).normalize();
        const dBinorm = new THREE.Vector3().crossVectors(dTan, dNorm).normalize();
        const dRadDir = dNorm.clone().multiplyScalar(Math.cos(dAngle)).addScaledVector(dBinorm, Math.sin(dAngle)).normalize();

        const limbR = evalLimbRadiusAt(dt);
        const dropR = Math.max(0.016, limbR * 0.075 * (0.8 + rand() * 0.5));
        const drop = new THREE.SphereGeometry(dropR, 8, 6);
        drop.scale(0.65, 1.85, 0.65);
        const dropPos = dPt.clone().addScaledVector(dRadDir, limbR * 0.95);
        dropPos.y -= dropR * 0.8;
        drop.translate(dropPos.x, dropPos.y, dropPos.z);
        setGeometryColor(drop, new THREE.Color('#d97706'));
        outGeos.push(ensureStandardAttributes(drop));
      }
    }

    // 🌵 ESPINAS O AGUIJONES DEFENSIVOS (Defensive conical bark thorns)
    const spineIntensity = vt.defensiveSpines ?? 0;
    if (spineIntensity > 0.05) {
      const spineCount = Math.max(6, Math.round(spineIntensity * 22));
      for (let s = 0; s < spineCount; s++) {
        const st = THREE.MathUtils.clamp(0.18 + (s / (spineCount + 0.5)) * 0.65 + (rand() - 0.5) * 0.05, 0.12, 0.88);
        const sPt = res.curve.getPointAt(st);
        const sTan = res.curve.getTangentAt(st).normalize();
        const sAngle = (s * 2.15 + rand() * 0.4) % (Math.PI * 2);

        let sNorm = new THREE.Vector3(0, 0, 1);
        if (Math.abs(sTan.dot(sNorm)) > 0.9) sNorm.set(1, 0, 0);
        sNorm.crossVectors(sTan, sNorm).normalize();
        const sBinorm = new THREE.Vector3().crossVectors(sTan, sNorm).normalize();
        const sRadDir = sNorm.clone().multiplyScalar(Math.cos(sAngle)).addScaledVector(sBinorm, Math.sin(sAngle)).normalize();

        const limbR = evalLimbRadiusAt(st);
        const spineR = Math.max(0.014, limbR * 0.055);
        const spineH = spineR * 2.8;

        const spine = new THREE.ConeGeometry(spineR, spineH, 6);
        const qSpine = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), sRadDir);
        spine.applyQuaternion(qSpine);
        const spinePos = sPt.clone().addScaledVector(sRadDir, limbR * 0.90 + spineH * 0.42);
        spine.translate(spinePos.x, spinePos.y, spinePos.z);

        const spinePosAttr = spine.attributes.position;
        const spineCols = new Float32Array(spinePosAttr.count * 3);
        const cSpineBase = new THREE.Color('#382214');
        const cSpineTip = new THREE.Color('#b45309');
        for (let i = 0; i < spinePosAttr.count; i++) {
          const pt = new THREE.Vector3(spinePosAttr.getX(i), spinePosAttr.getY(i), spinePosAttr.getZ(i));
          const f = THREE.MathUtils.clamp(pt.clone().sub(sPt).dot(sRadDir) / (limbR + spineH), 0, 1);
          const c = cSpineBase.clone().lerp(cSpineTip, f);
          spineCols[i * 3] = c.r;
          spineCols[i * 3 + 1] = c.g;
          spineCols[i * 3 + 2] = c.b;
        }
        spine.setAttribute('color', new THREE.BufferAttribute(spineCols, 3));
        spine.computeVertexNormals();
        outGeos.push(ensureStandardAttributes(spine));
      }
    }

    // 🍂 PLACAS O ESCAMAS DESPRENDIDAS (Peeling bark plates)
    const peelIntensity = vt.barkPeeling ?? (age > 0.55 ? (age - 0.55) * 1.2 : 0);
    if (peelIntensity > 0.05) {
      const peelCount = Math.max(3, Math.round(peelIntensity * 9));
      for (let p = 0; p < peelCount; p++) {
        const ptT = THREE.MathUtils.clamp(0.2 + (p / (peelCount + 0.5)) * 0.6 + (rand() - 0.5) * 0.06, 0.15, 0.85);
        const pPt = res.curve.getPointAt(ptT);
        const pTan = res.curve.getTangentAt(ptT).normalize();
        const pAngle = (p * 2.6 + rand() * 0.5) % (Math.PI * 2);

        let pNorm = new THREE.Vector3(0, 0, 1);
        if (Math.abs(pTan.dot(pNorm)) > 0.9) pNorm.set(1, 0, 0);
        pNorm.crossVectors(pTan, pNorm).normalize();
        const pBinorm = new THREE.Vector3().crossVectors(pTan, pNorm).normalize();
        const pRadDir = pNorm.clone().multiplyScalar(Math.cos(pAngle)).addScaledVector(pBinorm, Math.sin(pAngle)).normalize();

        const limbR = evalLimbRadiusAt(ptT);
        const plateW = Math.max(0.06, limbR * 0.32);
        const plateH = plateW * 1.6;

        const plate = new THREE.PlaneGeometry(plateW, plateH, 2, 2);
        const qPlate = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), pRadDir);
        plate.applyQuaternion(qPlate);
        const platePos = plate.attributes.position;
        for (let i = 0; i < platePos.count; i++) {
          const vx = platePos.getX(i);
          const vy = platePos.getY(i);
          const vz = platePos.getZ(i);
          const curl = (Math.abs(vx) + Math.abs(vy)) * 0.12;
          platePos.setXYZ(i, vx + pRadDir.x * curl, vy + pRadDir.y * curl, vz + pRadDir.z * curl);
        }
        const centerPos = pPt.clone().addScaledVector(pRadDir, limbR * 0.94);
        plate.translate(centerPos.x, centerPos.y, centerPos.z);
        setGeometryColor(plate, cTrunkSec.clone().multiplyScalar(0.92));
        plate.computeVertexNormals();
        outGeos.push(ensureStandardAttributes(plate));
      }
    }
  }

  return outGeos;
}

