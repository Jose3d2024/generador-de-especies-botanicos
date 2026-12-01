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
  pinchTip = false
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = computeTwistFreeFrames(curve, tubularSegs);
  const vCount = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    let tipPinch = 1.0;
    if (pinchTip) {
      if (i === tubularSegs) {
        tipPinch = 0.45;
      } else if (i === tubularSegs - 1) {
        tipPinch = 0.82;
      }
    }
    const baseR = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78)) * tipPinch;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2 + t * 1.6;
      const flute =
        fluteCount > 0 ? 1.0 + Math.cos(theta * fluteCount) * fluteDepth * (1 - t * 0.5) : 1.0;
      const r = Math.max(0.001, baseR * flute);

      const vx = pt.x + r * (Math.cos(theta) * N.x + Math.sin(theta) * B.x);
      const vy = pt.y + r * (Math.cos(theta) * N.y + Math.sin(theta) * B.y);
      const vz = pt.z + r * (Math.cos(theta) * N.z + Math.sin(theta) * B.z);

      const idx = i * (radialSegs + 1) + j;
      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = t;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const std = ensureStandardAttributes(geo);
  colorizeGeometryGradient(std, colBot, colTop, rand, 0.04);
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
