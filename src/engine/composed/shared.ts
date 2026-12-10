import * as THREE from 'three';

import {
  TreeParams,
  PolygonLOD,
  CustomBotanicalElement,
} from '../../types/botany';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

import {
  computeTwistFreeFrames,
} from '../alienFloraGenerator';

import {
  recomputeWeldedSmoothNormals,
} from '../meshSmoother';

export const LOD_MULT: Record<PolygonLOD, number> = {
  low: 0.55,
  medium: 0.85,
  high: 1.0,
  ultra: 1.35,
};

export const DEFAULT_CUSTOM_ELEMENT: CustomBotanicalElement = {
  id: 'spiral_volute_liana',
  name: 'Liana en Espiral & Volutas Foliares',
  scientificName: 'Spiraea voluta botanica',
  description:
    'Tronco leñoso trenzado que se divide en brazos enrollados en espiral con hojas brotando a lo largo del tallo y zarcillos rizados.',
  createdAt: 1731700000000,
  stemStructure: 'spiral_volute_vine',
  canopyElement: 'stem_hugging_leaves',
  surfaceElement: 'braided_vines',
  hangingElement: 'curling_tendrils',
  spiralTurns: 1.45,
  spiralArms: 2,
  thornDensity: 0.0,
  thornLength: 0.8,
  filamentCount: 10,
  filamentLength: 1.0,
  padLayers: 5,
  lobeCount: 3,
  cupDepth: 0.35,
  radialSides: 8,
  crossSectionProfile: 'straight',
  fluteCount: 6,
  radialDepth: 0.2,
  verticalCurvePoints: [
    { x: 0, y: 0 },
    { x: 0.5, y: 0.5 },
    { x: 1, y: 1 },
  ],
  crossSectionPoints: [
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: -1, y: 0 },
  ],
  segmentOffsets: [
    { x: 0, z: 0, scale: 1 },
    { x: 0, z: 0, scale: 0.8 },
    { x: 0, z: 0, scale: 0.6 },
  ],
};

export function resolveStemColor(hex: string, isHerbaceous: boolean, isMossyWoodTrunk = false): string {
  const c = new THREE.Color(hex || (isHerbaceous ? '#2f6e24' : '#583e2a'));
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (isHerbaceous && !isMossyWoodTrunk) {
    // If the stem is herbaceous (e.g. flower stalk, allium, dandelion, bell stem) and color is washed-out beige/grey,
    // restore a rich botanical chlorophyll green unless the user explicitly picked a vivid purple/crimson stalk
    if (hsl.s < 0.22 || (hsl.h > 0.06 && hsl.h < 0.19 && hsl.l > 0.55)) {
      c.setHSL(0.29, 0.54, 0.30);
    } else if (hsl.h >= 0.19 && hsl.h <= 0.44) {
      c.setHSL(hsl.h, Math.max(0.45, hsl.s), THREE.MathUtils.clamp(hsl.l, 0.22, 0.42));
    }
    return '#' + c.getHexString();
  }
  // If this is a woody/mossy trunk, ensure the trunk wood itself is rich weathered brown bark (never green or washed-out white)
  if (isMossyWoodTrunk) {
    if (hsl.h >= 0.16 && hsl.h <= 0.46) {
      c.setHSL(0.075, 0.38, 0.25); // Rich weathered deadwood brown
    } else if (hsl.s < 0.18 || hsl.l > 0.46 || hsl.l < 0.12) {
      c.setHSL(0.075, 0.36, THREE.MathUtils.clamp(hsl.l, 0.20, 0.30));
    }
    return '#' + c.getHexString();
  }
  // Preserve true dark ebony/charcoal bark (l < 0.24) and pale birch bark (l > 0.72)!
  // Only warm up mid-tone washed-out greys (0.24 <= l <= 0.65) into natural wood brown.
  if (hsl.s < 0.12 && hsl.l >= 0.24 && hsl.l <= 0.65) {
    c.setHSL(0.07, 0.32, THREE.MathUtils.clamp(hsl.l * 0.65, 0.16, 0.32));
  }
  return '#' + c.getHexString();
}

export function resolveMossPalette(
  colMainHex: string,
  colTipHex: string
): { deepMoss: string; midMoss: string; tipMoss: string } {
  const cMain = new THREE.Color(colMainHex || '#4a7c1d');
  const cTip = new THREE.Color(colTipHex || '#7cb524');
  const hslMain = { h: 0, s: 0, l: 0 };
  const hslTip = { h: 0, s: 0, l: 0 };
  cMain.getHSL(hslMain);
  cTip.getHSL(hslTip);

  // Prevent white background halo or beige wood pixels from turning moss into pale whitish-mint!
  const mainHue =
    hslMain.h >= 0.17 && hslMain.h <= 0.42 ? hslMain.h : 0.26;
  const mainSat = THREE.MathUtils.clamp(Math.max(0.54, hslMain.s), 0.54, 0.78);
  const mainLum = THREE.MathUtils.clamp(
    hslMain.l > 0.48 ? 0.30 : hslMain.l < 0.16 ? 0.26 : hslMain.l,
    0.22,
    0.34
  );

  const tipHue =
    hslTip.h >= 0.16 && hslTip.h <= 0.40 ? hslTip.h : 0.23;
  const tipSat = THREE.MathUtils.clamp(Math.max(0.62, hslTip.s), 0.62, 0.85);
  const tipLum = THREE.MathUtils.clamp(
    hslTip.l > 0.58 ? 0.44 : hslTip.l < 0.28 ? 0.40 : hslTip.l,
    0.36,
    0.48
  );

  const cDeep = new THREE.Color().setHSL(mainHue + 0.02, mainSat * 0.92, mainLum * 0.58);
  const cMid = new THREE.Color().setHSL(mainHue, mainSat, mainLum);
  const cBright = new THREE.Color().setHSL(tipHue, tipSat, tipLum);

  return {
    deepMoss: '#' + cDeep.getHexString(),
    midMoss: '#' + cMid.getHexString(),
    tipMoss: '#' + cBright.getHexString(),
  };
}

export function colorizeGeometryByHeight(
  geo: THREE.BufferGeometry,
  colorBottomHex: string | THREE.Color,
  colorTopHex: string | THREE.Color,
  minY?: number,
  maxY?: number
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  if (!pos) return;
  let y0 = minY;
  let y1 = maxY;
  if (y0 === undefined || y1 === undefined) {
    geo.computeBoundingBox();
    y0 = geo.boundingBox ? geo.boundingBox.min.y : 0;
    y1 = geo.boundingBox ? geo.boundingBox.max.y : 1;
  }
  const rangeY = Math.max(0.0001, y1 - y0);
  const cBot = new THREE.Color(colorBottomHex);
  const cTop = new THREE.Color(colorTopHex);
  const tmp = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - y0) / rangeY, 0, 1);
    tmp.copy(cBot).lerp(cTop, t);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function sampleCustomCrossSectionRadius(
  points: Array<{ x: number; y: number } | [number, number]>,
  theta: number
): number {
  if (!Array.isArray(points) || points.length < 4) return 1.0;

  const twoPi = Math.PI * 2;
  const sorted = points
    .map((pt) => {
      const px = Array.isArray(pt) ? Number(pt[0]) : Number((pt as any).x);
      const py = Array.isArray(pt) ? Number(pt[1]) : Number((pt as any).y);
      if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
      let a = Math.atan2(py, px);
      if (a < 0) a += twoPi;
      const r = THREE.MathUtils.clamp(Math.hypot(px, py), 0.22, 1.48);
      return { a, r };
    })
    .filter((p): p is { a: number; r: number } => !!p)
    .sort((p1, p2) => p1.a - p2.a);

  let normTheta = theta % twoPi;
  if (normTheta < 0) normTheta += twoPi;

  const n = sorted.length;
  let idx0 = n - 1;
  for (let i = 0; i < n; i++) {
    if (sorted[i].a <= normTheta) {
      idx0 = i;
    } else {
      break;
    }
  }
  const idx1 = (idx0 + 1) % n;
  const idxPrev = (idx0 - 1 + n) % n;
  const idxNext = (idx1 + 1) % n;

  const a0 = sorted[idx0].a;
  const a1 = idx1 === 0 ? sorted[0].a + twoPi : sorted[idx1].a;
  const tQuery = normTheta < a0 ? normTheta + twoPi : normTheta;
  const span = Math.max(1e-4, a1 - a0);
  const u = THREE.MathUtils.clamp((tQuery - a0) / span, 0, 1);

  const rPrev = sorted[idxPrev].r;
  const r0 = sorted[idx0].r;
  const r1 = sorted[idx1].r;
  const rNext = sorted[idxNext].r;

  // Catmull-Rom spline interpolation over polar radii for C1-smooth periodic section
  const u2 = u * u;
  const u3 = u2 * u;
  const interp =
    0.5 *
    (2 * r0 +
      (-rPrev + r1) * u +
      (2 * rPrev - 5 * r0 + 4 * r1 - rNext) * u2 +
      (-rPrev + 3 * r0 - 3 * r1 + rNext) * u3);

  return THREE.MathUtils.clamp(interp, 0.22, 1.5);
}

export interface ActiveStemTubeOverrides {
  radialSides?: number;
  profile?: 'straight' | 'fluted' | 'concave' | 'convex' | 'custom_polygon';
  fluteCount?: number;
  radialDepth?: number;
  twistTurns?: number;
  taperRatio?: number;
  capTop?: boolean;
  capBottom?: boolean;
  crossSectionPoints?: Array<{ x: number; y: number } | [number, number]>;
  /** Perfil de radio relativo (base->ápice), 8–12 valores, para siluetas libres de tronco. */
  trunkRadiusProfile?: number[];
  buttressHeight?: number;
  buttressCount?: number;
  buttressProjection?: number;
  internodeRingCount?: number;
  internodeRingRelief?: number;
  internodeZigzag?: number;
  basalLean?: number;
  organicAxisNoise?: number;
  maxTubularSegs?: number;
  totalHeight?: number;
  baseRadius?: number;
}

let activeStemTubeOverrides: ActiveStemTubeOverrides | null = null;

export function setActiveStemTubeOverrides(opts: ActiveStemTubeOverrides | null): void {
  activeStemTubeOverrides = opts;
}

function hasSpineDeform(opts?: ActiveStemTubeOverrides | null): boolean {
  if (!opts) return false;
  return (
    Math.abs(opts.basalLean ?? 0) > 0.005 ||
    (Math.round(opts.internodeRingCount ?? 0) >= 2 && (opts.internodeZigzag ?? 0) > 0.005) ||
    (opts.organicAxisNoise ?? 0) > 0.005
  );
}

/**
 * Continuous (C1) world-space spine offset shared by every tube, lathe, curve and canopy node,
 * so trunks, forks and attached parts always stay welded together.
 */
export function evalWorldSpineOffset(
  x0: number,
  y: number,
  z0: number,
  opts?: ActiveStemTubeOverrides | null
): { dx: number; dz: number } {
  if (!opts || y <= 0) return { dx: 0, dz: 0 };
  const worldH = Math.max(0.6, opts.totalHeight ?? 5.0);
  const yNorm = THREE.MathUtils.clamp(y / worldH, 0, 1);
  let dx = 0;
  let dz = 0;

  const lean = opts.basalLean ?? 0;
  if (Math.abs(lean) > 0.005) {
    dx += worldH * lean * (0.85 * yNorm - 0.2 * yNorm * yNorm);
  }

  const ringCnt = Math.round(opts.internodeRingCount ?? 0);
  const zigzag = opts.internodeZigzag ?? 0;
  if (ringCnt >= 2 && zigzag > 0.005) {
    const segLen = worldH / Math.max(2, ringCnt);
    const baseR = Math.max(0.06, opts.baseRadius ?? 0.32);
    const amp = Math.min(zigzag * baseR * 0.38, segLen * 0.2 * zigzag);
    const nodeOff = (k: number): [number, number] =>
      k <= 0 ? [0, 0] : [(k % 2 === 1 ? 1 : -1) * amp, Math.sin(k * 1.85 + 0.6) * amp * 0.62];
    const uNode = yNorm * ringCnt;
    const k0 = Math.floor(uNode);
    const f = uNode - k0;
    const u = f - (Math.sin(f * Math.PI * 2) / (Math.PI * 2)) * 0.22;
    const n0 = nodeOff(k0);
    const n1 = nodeOff(k0 + 1);
    dx += THREE.MathUtils.lerp(n0[0], n1[0], u);
    dz += THREE.MathUtils.lerp(n0[1], n1[1], u);
  }

  const axisNoise = opts.organicAxisNoise ?? 0;
  if (axisNoise > 0.005) {
    const env = Math.sin(Math.min(1, yNorm * 2.2) * Math.PI * 0.5);
    const phase = x0 * 1.15 + z0 * 0.95;
    dx +=
      (Math.sin(yNorm * 5.1 + phase) * 0.62 + Math.cos(yNorm * 10.7 - phase * 0.7) * 0.38) *
      axisNoise * worldH * 0.065 * env;
    dz +=
      (Math.cos(yNorm * 4.7 - phase * 0.9) * 0.62 + Math.sin(yNorm * 10.1 + phase * 0.6) * 0.38) *
      axisNoise * worldH * 0.065 * env;
  }
  return { dx, dz };
}

export function buildDeformedStemCurve(
  points: THREE.Vector3[],
  opts?: ActiveStemTubeOverrides | null
): THREE.CatmullRomCurve3 {
  const rawCurve = new THREE.CatmullRomCurve3(points);
  if (!hasSpineDeform(opts)) return rawCurve;
  const sampleSteps = Math.max(
    18,
    Math.min(64, Math.round(opts!.internodeRingCount ?? 0) * 4 + 14)
  );
  const sculptedPts: THREE.Vector3[] = [];
  for (let s = 0; s <= sampleSteps; s++) {
    const pt = rawCurve.getPointAt(s / sampleSteps);
    const off = evalWorldSpineOffset(pt.x, pt.y, pt.z, opts);
    pt.x += off.dx;
    pt.z += off.dz;
    sculptedPts.push(pt);
  }
  return new THREE.CatmullRomCurve3(sculptedPts);
}

/**
 * Builds a smooth, closed 3D tube along a CatmullRomCurve3 with longitudinal ribs/fluting,
 * twist-free parallel transport frames, and outward-facing normals.
 */
export function buildSmoothCurveTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs: number,
  radialSegs: number,
  colBot: string,
  colTop: string,
  rand: () => number,
  fluteCount = 6,
  fluteDepth = 0.08,
  pinchTip = false,
  tubeOpts?: ActiveStemTubeOverrides
): THREE.BufferGeometry {
  const effOpts = tubeOpts || (rStart >= 0.035 ? activeStemTubeOverrides : null) || undefined;
  const effProfile = effOpts?.profile;
  const effFlutes =
    effOpts?.fluteCount !== undefined
      ? Math.max(3, Math.round(effOpts.fluteCount))
      : fluteCount;
  const effDepth =
    effOpts?.radialDepth !== undefined
      ? THREE.MathUtils.clamp(effOpts.radialDepth, -1, 1) * 0.24
      : fluteDepth;
  const baseRadial =
    effOpts?.radialSides !== undefined
      ? Math.max(3, Math.min(64, Math.round(effOpts.radialSides)))
      : radialSegs;

  const lastPt = points[points.length - 1];
  const isGroundAnchored = points[0].y <= 0.18 && lastPt.y > points[0].y + 0.15;
  const isElevatedBranch = points[0].y > 0.15;
  const worldH = Math.max(0.6, effOpts?.totalHeight ?? Math.max(0.6, lastPt.y));

  const hasButtresses =
    isGroundAnchored &&
    (effOpts?.buttressCount ?? 0) >= 3 &&
    (effOpts?.buttressProjection ?? 0) > 0.01;
  const hasInternodeRings =
    (effOpts?.internodeRingCount ?? 0) >= 2 &&
    Math.abs(effOpts?.internodeRingRelief ?? 0) > 0.005;

  // Prevent Nyquist aliasing spikes across fluted profiles, custom 2D polygons, and buttresses
  let effRadialSegs = Math.max(3, baseRadial);
  if (effProfile === 'custom_polygon') {
    effRadialSegs = Math.max(effRadialSegs, 36);
  } else if (effProfile && effProfile !== 'straight') {
    effRadialSegs = Math.max(effRadialSegs, effFlutes * 4, 28);
  }
  if (hasButtresses) {
    effRadialSegs = Math.min(
      88,
      Math.max(effRadialSegs, Math.round(effOpts!.buttressCount!) * 6, 36)
    );
  }

  let effTubularSegs = tubularSegs;
  if (Math.abs(effOpts?.twistTurns ?? 0) > 0.01) {
    effTubularSegs = Math.max(effTubularSegs, Math.round(24 + Math.abs(effOpts!.twistTurns!) * 24));
  }
  if (hasButtresses) {
    effTubularSegs = Math.max(effTubularSegs, 28);
  }
  if (hasInternodeRings) {
    const tubeSpanFrac = THREE.MathUtils.clamp(
      Math.abs(lastPt.y - points[0].y) / worldH,
      0.18,
      1.0
    );
    effTubularSegs = Math.max(
      effTubularSegs,
      Math.min(160, Math.max(12, Math.round(effOpts!.internodeRingCount! * tubeSpanFrac * 6)))
    );
  }
  if (isGroundAnchored && Boolean(effOpts)) {
    effTubularSegs = Math.max(effTubularSegs, 72);
  }
  if (effOpts?.maxTubularSegs) {
    effTubularSegs = Math.min(effTubularSegs, effOpts.maxTubularSegs);
  }

  const axisNoise = effOpts?.organicAxisNoise ?? 0;
  const curve = buildDeformedStemCurve(points, effOpts);

  const frames = computeTwistFreeFrames(curve, effTubularSegs);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const taperMult =
    effOpts?.taperRatio !== undefined
      ? THREE.MathUtils.clamp(1.0 - (effOpts.taperRatio - 0.75) * 0.9, 0.16, 1.45)
      : 1.0;
  const effectiveREnd = Math.max(0.002, Math.min(rStart * 1.15, rEnd * taperMult));
  const taperPow =
    effOpts?.taperRatio !== undefined
      ? THREE.MathUtils.clamp(effOpts.taperRatio, 0.2, 1.5)
      : 0.78;
  const radiusProfile = Array.isArray(effOpts?.trunkRadiusProfile)
    ? effOpts!.trunkRadiusProfile.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : null;
  const sampleRadiusProfile = (t: number): number => {
    if (!radiusProfile || radiusProfile.length < 2) return 1.0;
    const tt = THREE.MathUtils.clamp(t, 0, 1);
    const pos = tt * (radiusProfile.length - 1);
    const i0 = Math.floor(pos);
    const i1 = Math.min(radiusProfile.length - 1, i0 + 1);
    const f = pos - i0;
    const a = radiusProfile[i0] ?? 1;
    const b = radiusProfile[i1] ?? a;
    return THREE.MathUtils.lerp(a, b, f);
  };

  const evalFlute = (theta: number, t: number, worldY: number): number => {
    let flute = 1.0;
    if (effProfile === 'custom_polygon' && effOpts?.crossSectionPoints && effOpts.crossSectionPoints.length >= 4) {
      flute = sampleCustomCrossSectionRadius(effOpts.crossSectionPoints, theta);
    } else if (effProfile) {
      if (effProfile === 'straight') {
        flute = 1.0;
      } else if (effProfile === 'fluted' && effFlutes > 0) {
        const wave = Math.pow(0.5 + 0.5 * Math.cos(theta * effFlutes), 1.55);
        flute = 1.0 + effDepth * (wave * 1.35 - 0.55) * (1 - t * 0.35);
      } else if (effProfile === 'concave' && effFlutes > 0) {
        const groove = Math.pow(0.5 - 0.5 * Math.cos(theta * effFlutes), 1.35);
        flute = 1.0 - Math.abs(effDepth) * groove * 0.95 * (1 - t * 0.35);
      } else if (effProfile === 'convex' && effFlutes > 0) {
        const lobe = Math.sqrt(0.04 + 0.96 * Math.abs(Math.cos(theta * effFlutes * 0.5)));
        flute = 1.0 + Math.abs(effDepth) * (lobe - 0.65) * 1.2 * (1 - t * 0.35);
      }
    } else if (effFlutes > 0) {
      flute = 1.0 + Math.cos(theta * effFlutes) * effDepth * (1 - t * 0.5);
    }

    if (hasButtresses) {
      const bH = THREE.MathUtils.clamp(effOpts!.buttressHeight ?? 0.22, 0.06, 0.65);
      const yFrac = THREE.MathUtils.clamp(Math.max(0, worldY) / worldH, 0, 1);
      if (yFrac < bH) {
        const bEnv = Math.pow(1 - yFrac / bH, 1.85);
        const fin = Math.pow(
          0.5 + 0.5 * Math.cos(theta * Math.round(effOpts!.buttressCount!)),
          2.6
        );
        flute += bEnv * effOpts!.buttressProjection! * (0.22 + 1.18 * fin);
      }
    }

    if (hasInternodeRings) {
      const rCnt = Math.round(effOpts!.internodeRingCount!);
      const rRel = THREE.MathUtils.clamp(effOpts!.internodeRingRelief ?? 0.14, -0.4, 0.4);
      const yForRing = effOpts?.totalHeight
        ? THREE.MathUtils.clamp(Math.max(0, worldY) / worldH, 0, 1)
        : t;
      const rPhase = (yForRing * rCnt) % 1;
      const dNode = Math.min(rPhase, 1 - rPhase);
      const pulse = Math.exp(-Math.pow(dNode / 0.11, 2));
      flute *= 1.0 + rRel * pulse;
    }

    if (axisNoise > 0.01) {
      const swell =
        (Math.sin(t * 9.5 + theta * 2.0) * 0.55 +
          Math.cos(t * 16.3 - theta * 3.0 + 1.1) * 0.45) *
        axisNoise *
        0.16 *
        (1 - t * 0.25);
      flute *= 1.0 + swell;
    }

    return THREE.MathUtils.clamp(flute, 0.22, 2.35);
  };

  for (let i = 0; i <= effTubularSegs; i++) {
    const t = i / effTubularSegs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    let tipPinch = 1.0;
    if (pinchTip) {
      if (i === effTubularSegs) {
        tipPinch = 0.45;
      } else if (i === effTubularSegs - 1) {
        tipPinch = 0.82;
      }
    }
    let rootTuck = 1.0;
    if (isElevatedBranch && t < 0.14) {
      const uTuck = THREE.MathUtils.clamp(t / 0.14, 0, 1);
      rootTuck = 0.52 + 0.48 * (uTuck * uTuck * (3 - 2 * uTuck));
    }
    const profileMult = sampleRadiusProfile(t);
    const baseR =
      THREE.MathUtils.lerp(rStart, effectiveREnd, Math.pow(t, taperPow)) * tipPinch * rootTuck * profileMult;
    const twistOffset =
      effOpts?.twistTurns !== undefined ? effOpts.twistTurns * Math.PI * 3.0 * t : t * 1.6;

    for (let j = 0; j <= effRadialSegs; j++) {
      const u = j / effRadialSegs;
      const theta = u * Math.PI * 2 + twistOffset;
      const flute = evalFlute(theta, t, pt.y);
      const r = Math.max(0.001, baseR * flute);

      positions.push(
        pt.x + r * (Math.cos(theta) * N.x + Math.sin(theta) * B.x),
        pt.y + r * (Math.cos(theta) * N.y + Math.sin(theta) * B.y),
        pt.z + r * (Math.cos(theta) * N.z + Math.sin(theta) * B.z)
      );
      uvs.push(u, t);
    }
  }

  const rowStride = effRadialSegs + 1;
  for (let i = 0; i < effTubularSegs; i++) {
    for (let j = 0; j < effRadialSegs; j++) {
      const a = i * rowStride + j;
      const b = (i + 1) * rowStride + j;
      const c = (i + 1) * rowStride + (j + 1);
      const d = i * rowStride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  // Close the top with a rounded dome cap so isolated trunks/stubs are never hollow pipes
  // Seal the bottom ring so sample/isolated trunks are never hollow from below
  if (isElevatedBranch || Boolean(effOpts?.capBottom)) {
    const p0 = curve.getPointAt(0);
    const bottomCenterIdx = positions.length / 3;
    positions.push(p0.x, p0.y, p0.z);
    uvs.push(0.5, 0.0);
    for (let j = 0; j < effRadialSegs; j++) {
      indices.push(j + 1, j, bottomCenterIdx);
    }
  }

  const shouldCapTop = pinchTip || Boolean(effOpts?.capTop) || Boolean(effOpts);
  if (shouldCapTop) {
    const ptEnd = curve.getPointAt(1);
    const TEnd = frames.tangents[effTubularSegs];
    const NEnd = frames.normals[effTubularSegs];
    const BEnd = frames.binormals[effTubularSegs];
    const endR = effectiveREnd * (pinchTip ? 0.45 : 1.0);
    const domeCenter = ptEnd.clone().addScaledVector(TEnd, endR * 0.18);
    const twistTop =
      effOpts?.twistTurns !== undefined ? effOpts.twistTurns * Math.PI * 3.0 : 1.6;

    const topRingStart = effTubularSegs * rowStride;
    const domeRingStart = positions.length / 3;
    for (let j = 0; j <= effRadialSegs; j++) {
      const u = j / effRadialSegs;
      const theta = u * Math.PI * 2 + twistTop;
      const rDome = Math.max(0.001, endR * evalFlute(theta, 1.0, ptEnd.y) * 0.52);
      positions.push(
        domeCenter.x + rDome * (Math.cos(theta) * NEnd.x + Math.sin(theta) * BEnd.x),
        domeCenter.y + rDome * (Math.cos(theta) * NEnd.y + Math.sin(theta) * BEnd.y),
        domeCenter.z + rDome * (Math.cos(theta) * NEnd.z + Math.sin(theta) * BEnd.z)
      );
      uvs.push(u, 1.0);
    }

    for (let j = 0; j < effRadialSegs; j++) {
      const a = topRingStart + j;
      const d = topRingStart + j + 1;
      const b = domeRingStart + j;
      const c = domeRingStart + j + 1;
      indices.push(a, d, b, b, d, c);
    }

    const apexIdx = positions.length / 3;
    const apexPt = ptEnd.clone().addScaledVector(TEnd, endR * 0.3);
    positions.push(apexPt.x, apexPt.y, apexPt.z);
    uvs.push(0.5, 1.0);
    for (let j = 0; j < effRadialSegs; j++) {
      indices.push(domeRingStart + j, domeRingStart + j + 1, apexIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const std = ensureStandardAttributes(geo);
  if (baseRadial <= 10 || effRadialSegs >= 8 || (effProfile && effProfile !== 'straight')) {
    const creaseAngle = baseRadial <= 10 ? 36 : effProfile && effProfile !== 'straight' ? 48 : 180;
    recomputeWeldedSmoothNormals(std, creaseAngle);
  }
  colorizeGeometryGradient(std, colBot, colTop, rand, 0.04);
  if (effOpts) {
    std.userData.__tubeParametricApplied = true;
  }
  return std;
}

/**
 * Computes an iridescent multi-hue color shift so each bubble/floret/tip in an umbel or crown
 * reflects a rich spectrum (coral-orange, magenta-pink, cyan-blue, gold, violet) instead of flat beige.
 */
export function computeIridescentSpectrumColor(
  baseColorHex: string,
  secondaryColorHex: string,
  accentColorHex: string,
  rayIndex: number,
  totalRays: number,
  iridescentShift: number,
  dir: THREE.Vector3
): { colCore: string; colOuter: string; colHighlight: string } {
  const shiftAmt = THREE.MathUtils.clamp(iridescentShift, 0, 1);
  const cBase = new THREE.Color(baseColorHex || '#f97316');
  const cSec = new THREE.Color(secondaryColorHex || '#ec4899');
  const cAcc = new THREE.Color(accentColorHex || '#38bdf8');

  const hslB = { h: 0, s: 0, l: 0 };
  cBase.getHSL(hslB);
  // If input color was accidentally washed out (low saturation), boost it into vibrant coral-amber
  if (hslB.s < 0.35) {
    cBase.setHSL(0.06, 0.86, 0.58);
  }

  const palette = [
    cBase,
    cSec,
    cAcc,
    new THREE.Color('#fb923c'), // Warm Coral Orange
    new THREE.Color('#f472b6'), // Iridescent Rose Pink
    new THREE.Color('#38bdf8'), // Prismatic Cyan Blue
    new THREE.Color('#c084fc'), // Violet Opal
    new THREE.Color('#facc15'), // Golden Amber
  ];

  const spatialPhase =
    (dir.x * 0.65 + dir.y * 0.55 - dir.z * 0.45 + 1.5) * 1.4 +
    (rayIndex / Math.max(1, totalRays)) * 2.5;
  const idxA = Math.abs(Math.floor(spatialPhase * 2.3)) % palette.length;
  const idxB = (idxA + 2) % palette.length;
  const frac = (spatialPhase * 2.3) - Math.floor(spatialPhase * 2.3);

  const specA = cBase.clone().lerp(palette[idxA], shiftAmt * 0.85);
  const specB = cSec.clone().lerp(palette[idxB], shiftAmt * 0.9);
  const colCore = '#' + specA.clone().lerp(specB, frac * 0.5).getHexString();
  const colOuter = '#' + specB.clone().lerp(new THREE.Color('#e0f2fe'), 0.28 * shiftAmt).getHexString();
  const colHighlight =
    '#' +
    specA
      .clone()
      .lerp(new THREE.Color('#ffffff'), 0.52)
      .getHexString();

  return { colCore, colOuter, colHighlight };
}

export interface ResolvedInstanceColors {
  main: string;
  tip: string;
  flower: string;
  accent: string;
  stalkTip: string;
}

/**
 * Computes per-instance polychrome hues & multi-tone internal gradients for mushrooms,
 * flowers, umbels, or canopy nodes when `multiColorEnabled` or tonal variation is active.
 */
export function resolveInstanceColors(
  p: TreeParams,
  idx: number,
  total: number,
  colTrunk: string,
  baseMain: string,
  baseTip: string,
  baseFlower: string,
  baseAccent: string,
  rand: () => number
): ResolvedInstanceColors {
  const variation = THREE.MathUtils.clamp(p.multiColorVariation ?? 0.35, 0, 1);

  if (p.multiColorEnabled) {
    const rawPalette =
      Array.isArray(p.multiColorPalette) && p.multiColorPalette.length >= 2
        ? p.multiColorPalette.filter((h) => /^#[0-9a-f]{6}$/i.test(h))
        : [];
    const autoBase = [baseMain, baseTip, baseFlower, baseAccent].filter((h) =>
      /^#[0-9a-f]{6}$/i.test(h)
    );
    const palette = rawPalette.length >= 2 ? [...rawPalette] : autoBase.length >= 2 ? [...autoBase] : ['#22d3ee', '#f59e0b', '#ec4899', '#a855f7'];
    if (palette.length < 3) {
      const alt = new THREE.Color(palette[0]).offsetHSL(0.32, 0.1, 0.08);
      palette.push('#' + alt.getHexString());
    }

    const baseCol = new THREE.Color(palette[idx % palette.length]);
    const nextCol = new THREE.Color(palette[(idx + 1) % palette.length]);
    const accentPeer = new THREE.Color(palette[(idx + 2) % palette.length]);

    const jHue = (rand() - 0.5) * 0.14 * variation;
    const jLit = (rand() - 0.5) * 0.12 * variation;
    baseCol.offsetHSL(jHue, 0.04 * (rand() - 0.5), jLit);

    const mainCol = baseCol.clone().multiplyScalar(0.92);
    const tipCol = baseCol
      .clone()
      .offsetHSL(0.06, 0.04, 0.15)
      .lerp(nextCol, 0.35);
    const flowerCol = tipCol
      .clone()
      .lerp(accentPeer, 0.28)
      .lerp(new THREE.Color('#ffffff'), 0.16);
    const accentCol = tipCol
      .clone()
      .offsetHSL(0.08, 0.08, 0.12)
      .lerp(accentPeer, 0.4);
    const stalkTipCol = new THREE.Color(colTrunk).lerp(mainCol, 0.45);

    return {
      main: '#' + mainCol.getHexString(),
      tip: '#' + tipCol.getHexString(),
      flower: '#' + flowerCol.getHexString(),
      accent: '#' + accentCol.getHexString(),
      stalkTip: '#' + stalkTipCol.getHexString(),
    };
  }

  if (variation > 0.05 && total > 1) {
    const hDelta = (rand() - 0.5) * 0.09 * variation;
    const lDelta = (rand() - 0.5) * 0.06 * variation;
    const shiftHex = (hex: string, hScale = 1.0) => {
      const c = new THREE.Color(hex);
      c.offsetHSL(hDelta * hScale, 0, lDelta);
      return '#' + c.getHexString();
    };
    const m = shiftHex(baseMain);
    return {
      main: m,
      tip: shiftHex(baseTip, 0.85),
      flower: shiftHex(baseFlower, 0.7),
      accent: shiftHex(baseAccent, 0.8),
      stalkTip: '#' + new THREE.Color(colTrunk).lerp(new THREE.Color(m), 0.16).getHexString(),
    };
  }

  return {
    main: baseMain,
    tip: baseTip,
    flower: baseFlower,
    accent: baseAccent,
    stalkTip: colTrunk,
  };
}

export function applyParametricTrunkDeform(
  geos: THREE.BufferGeometry[],
  el: CustomBotanicalElement,
  totalHeight: number
): void {
  const twistAngle = el.twistAngle ?? 0;
  const taperRatio = el.taperRatio ?? 0.75;
  const profile = el.crossSectionProfile;
  const hasTwist = Math.abs(twistAngle) > 0.005;
  const hasTaper = el.taperRatio !== undefined && Math.abs(taperRatio - 0.75) > 0.02;
  const hasProfile =
    Boolean(profile && profile !== 'straight') ||
    (el.radialDepth !== undefined && Math.abs(el.radialDepth - 0.2) > 0.02 && Boolean(profile));
  const hasButtresses =
    (el.buttressCount ?? 0) >= 3 && (el.buttressProjection ?? 0) > 0.01;
  const hasInternodeRings =
    (el.internodeRingCount ?? 0) >= 2 && Math.abs(el.internodeRingRelief ?? 0) > 0.005;
  const basalLean = el.basalLean ?? 0;
  const organicNoise = el.organicAxisNoise ?? 0;
  const hasLean = Math.abs(basalLean) > 0.005;
  const hasNoise = organicNoise > 0.005;
  const hasZigzag = (el.internodeRingCount ?? 0) >= 2 && (el.internodeZigzag ?? 0) > 0.005;
  const bentS = el.trunkBentS ?? 0;
  const hasBentS = bentS > 0.05;

  if (!hasTwist && !hasTaper && !hasProfile && !hasButtresses && !hasInternodeRings && !hasLean && !hasNoise && !hasZigzag && !hasBentS) {
    return;
  }

  const flutes = Math.max(3, Math.round(el.fluteCount ?? 6));
  const radialDepth = THREE.MathUtils.clamp(el.radialDepth ?? 0.2, -0.65, 0.65);
  const hDenom = Math.max(0.5, totalHeight);
  const taperTarget = THREE.MathUtils.clamp(1.0 - (taperRatio - 0.75) * 0.9, 0.25, 1.38);
  const slices = 24;
  const spineOpts: ActiveStemTubeOverrides = {
    totalHeight: hDenom,
    baseRadius: 0.35,
    basalLean: el.basalLean,
    internodeRingCount: el.internodeRingCount,
    internodeZigzag: el.internodeZigzag,
    organicAxisNoise: el.organicAxisNoise,
  };

  for (const geo of geos) {
    if (geo.userData?.__tubeParametricApplied) continue;
    const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || pos.count === 0) continue;

    geo.computeBoundingBox();
    const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
    const maxY = geo.boundingBox ? geo.boundingBox.max.y : hDenom;
    const spanY = Math.max(0.05, maxY - minY);
    const isAuxPiece = minY > 0.25 || spanY < hDenom * 0.18;

    const sumX = new Float64Array(slices + 1);
    const sumZ = new Float64Array(slices + 1);
    const cnt = new Int32Array(slices + 1);
    for (let i = 0; i < pos.count; i++) {
      const s = Math.min(slices, Math.max(0, Math.round(((pos.getY(i) - minY) / spanY) * slices)));
      sumX[s] += pos.getX(i);
      sumZ[s] += pos.getZ(i);
      cnt[s]++;
    }
    const cxArr = new Float64Array(slices + 1);
    const czArr = new Float64Array(slices + 1);
    for (let s = 0; s <= slices; s++) {
      if (cnt[s] > 0) {
        cxArr[s] = sumX[s] / cnt[s];
        czArr[s] = sumZ[s] / cnt[s];
      } else if (s > 0) {
        cxArr[s] = cxArr[s - 1];
        czArr[s] = czArr[s - 1];
      }
    }

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const sFloat = THREE.MathUtils.clamp(((y - minY) / spanY) * slices, 0, slices);
      const s0 = Math.floor(sFloat);
      const s1 = Math.min(slices, s0 + 1);
      const sf = sFloat - s0;
      const cx = THREE.MathUtils.lerp(cxArr[s0], cxArr[s1], sf);
      const cz = THREE.MathUtils.lerp(czArr[s0], czArr[s1], sf);

      const dx = x - cx;
      const dz = z - cz;
      const t = THREE.MathUtils.clamp(Math.max(0, y) / hDenom, 0, 1);
      const ang = Math.atan2(dz, dx);

      if (isAuxPiece) {
        const rotA = twistAngle * Math.PI * 2.5 * t;
        const cA = Math.cos(rotA);
        const sA = Math.sin(rotA);
        const offA = evalWorldSpineOffset(cx, y, cz, spineOpts);
        pos.setXYZ(i, cx + offA.dx + (dx * cA - dz * sA), y, cz + offA.dz + (dx * sA + dz * cA));
        continue;
      }

      let profMult = 1.0;
      if (profile === 'custom_polygon' && el.crossSectionPoints && el.crossSectionPoints.length >= 4) {
        profMult = sampleCustomCrossSectionRadius(el.crossSectionPoints, ang);
      } else if (profile && profile !== 'straight') {
        const depth = radialDepth * 0.24 * (1 - t * 0.35);
        if (profile === 'fluted') {
          const wave = Math.pow(0.5 + 0.5 * Math.cos(ang * flutes), 1.55);
          profMult = 1.0 + depth * (wave * 1.35 - 0.55);
        } else if (profile === 'concave') {
          const groove = Math.pow(0.5 - 0.5 * Math.cos(ang * flutes), 1.35);
          profMult = 1.0 - Math.abs(depth) * groove * 0.95;
        } else if (profile === 'convex') {
          const lobe = Math.sqrt(0.04 + 0.96 * Math.abs(Math.cos(ang * flutes * 0.5)));
          profMult = 1.0 + Math.abs(depth) * (lobe - 0.65) * 1.2;
        }
      }

      if (hasButtresses) {
        const bH = THREE.MathUtils.clamp(el.buttressHeight ?? 0.22, 0.06, 0.65);
        if (t < bH) {
          const bEnv = Math.pow(1 - t / bH, 1.85);
          const fin = Math.pow(0.5 + 0.5 * Math.cos(ang * Math.round(el.buttressCount!)), 2.6);
          profMult += bEnv * el.buttressProjection! * (0.22 + 1.18 * fin);
        }
      }

      if (hasInternodeRings) {
        const rCnt = Math.round(el.internodeRingCount!);
        const rRel = THREE.MathUtils.clamp(el.internodeRingRelief ?? 0.14, -0.4, 0.4);
        const rPhase = (t * rCnt) % 1;
        const dNode = Math.min(rPhase, 1 - rPhase);
        profMult *= 1.0 + rRel * Math.exp(-Math.pow(dNode / 0.11, 2));
      }

      if (hasNoise) {
        const swell =
          (Math.sin(t * 9.5 + ang * 2.0) * 0.55 + Math.cos(t * 16.3 - ang * 3.0) * 0.45) *
          organicNoise *
          0.14;
        profMult *= 1.0 + swell;
      }

      const taperMult = hasTaper
        ? THREE.MathUtils.lerp(1.0, taperTarget, Math.pow(t, 0.85))
        : 1.0;

      const scaleXZ = THREE.MathUtils.clamp(profMult * taperMult, 0.28, 2.25);
      const sx = dx * scaleXZ;
      const sz = dz * scaleXZ;

      const rot = twistAngle * Math.PI * 2.5 * t;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const spineOff = evalWorldSpineOffset(cx, y, cz, spineOpts);
      const sEnv = Math.sin(Math.min(1, t * 2.5) * Math.PI * 0.5);
      const bentOffX = hasBentS ? Math.sin(t * Math.PI * 1.45) * hDenom * bentS * 0.14 * sEnv : 0;
      const bentOffZ = hasBentS ? Math.cos(t * Math.PI * 1.2) * hDenom * bentS * 0.05 * sEnv * t : 0;

      const nx = cx + spineOff.dx + bentOffX + (sx * cosR - sz * sinR);
      const nz = cz + spineOff.dz + bentOffZ + (sx * sinR + sz * cosR);

      pos.setXYZ(i, nx, y, nz);
    }

    pos.needsUpdate = true;
    const crease = (el.radialSides ?? 12) <= 10 ? 36 : profile && profile !== 'straight' ? 48 : 180;
    recomputeWeldedSmoothNormals(geo, crease);
  }
}
