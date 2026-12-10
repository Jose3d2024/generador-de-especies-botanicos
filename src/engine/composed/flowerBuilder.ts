import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CustomFlowerDesign, FlowerContourPoint } from '../../types/botany';
import { ensureStandardAttributes, colorizeGeometryGradient } from '../foliageGenerator';
import { buildSmoothCurveTube } from './shared';
import { clampFlowerDesign, DEFAULT_CUSTOM_FLOWER_DESIGN } from '../../data/flowerLibrary';

function clamp01(v: number) { return Math.max(0, Math.min(1, v)); }

function sampleContourWidth(contour: FlowerContourPoint[], t: number): number {
  if (!contour || contour.length < 2) return Math.sin(Math.PI * clamp01(t)) * 0.4;
  // contour points are [x=halfWidth, y=along length] in 0..1, sorted loosely by y
  const pts = [...contour].sort((a, b) => a.y - b.y);
  const y = clamp01(t);
  if (y <= pts[0].y) return Math.max(0.02, pts[0].x);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (y >= a.y && y <= b.y) {
      const f = (y - a.y) / Math.max(1e-5, b.y - a.y);
      return Math.max(0.01, a.x + (b.x - a.x) * f);
    }
  }
  return Math.max(0.02, pts[pts.length - 1].x);
}

function petalColor(design: CustomFlowerDesign, t: number, side: number, rng: () => number): THREE.Color {
  const base = new THREE.Color(design.colorPetalBase);
  const tip = new THREE.Color(design.colorPetalTip);
  const throat = new THREE.Color(design.colorThroat || design.colorPetalBase);
  const out = new THREE.Color();
  const tt = clamp01(t);
  switch (design.pattern) {
    case 'solid':
      out.copy(base);
      break;
    case 'base_tip_gradient':
      out.copy(base).lerp(tip, Math.pow(tt, 0.85));
      break;
    case 'contrasting_veins': {
      out.copy(base).lerp(tip, tt * 0.7);
      const vein = Math.abs(Math.sin(side * Math.PI * 4 + tt * 10));
      if (vein > 0.88) out.lerp(new THREE.Color(design.colorThroat), 0.45);
      break;
    }
    case 'mottled_orchid': {
      out.copy(base).lerp(tip, tt * 0.45);
      const speck = Math.sin(tt * 37 + side * 53) * 0.5 + 0.5;
      if (speck > 0.72) out.lerp(new THREE.Color(design.colorThroat), 0.35 * (speck - 0.72) / 0.28);
      break;
    }
    case 'central_eye_throat':
      if (tt < 0.35) out.copy(throat).lerp(base, tt / 0.35);
      else out.copy(base).lerp(tip, (tt - 0.35) / 0.65);
      break;
    case 'bioluminescent': {
      out.copy(base).lerp(tip, tt);
      const glow = Math.pow(1 - Math.abs(tt - 0.35), 3) * 0.35;
      out.lerp(new THREE.Color(design.colorThroat), glow);
      out.multiplyScalar(1.0 + design.translucency * 0.15);
      break;
    }
    default:
      out.copy(base).lerp(tip, tt);
  }
  // subtle velvet/noise variation
  const n = (rng() - 0.5) * 0.04 * (1 - design.velvetRoughness * 0.5);
  out.r = clamp01(out.r + n);
  out.g = clamp01(out.g + n);
  out.b = clamp01(out.b + n);
  return out;
}

export function buildCustomPetalGeometry(design: CustomFlowerDesign, scale = 1, rng: () => number = Math.random): THREE.BufferGeometry {
  const d = clampFlowerDesign(design);
  const length = d.petalLength * scale;
  const width = d.petalWidth * scale;
  const rows = 10;
  const cols = 8;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const halfW = Math.max(0.005 * scale, sampleContourWidth(d.petalContourPoints, t) * width);
    const arch = d.petalArch * length * Math.sin(Math.PI * t); // + outward
    // cupping: edges lift relative to center
    const cupBase = d.petalCupping * width;
    const twist = (d.petalTwist * Math.PI / 180) * t;
    const ruffle = d.marginRuffle * width * 0.18 * Math.sin(t * Math.PI * 6);

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = (u - 0.5) * 2; // -1..1
      const absS = Math.abs(s);
      let x = s * halfW;
      let y = t * length;
      // cup: quadratic across width
      let z = arch + cupBase * absS * absS + ruffle * absS;
      // thickness puff (visual via slight normal variation / double-surface feel approximated by center offset)
      const midrib = (1 - absS) * d.petalThickness * scale * 0.3;
      z += midrib;
      // twist around Y axis
      const cosT = Math.cos(twist);
      const sinT = Math.sin(twist);
      const rx = x * cosT - z * sinT;
      const rz = x * sinT + z * cosT;

      positions.push(rx, y, rz);
      uvs.push(u, t);
      const col = petalColor(d, t, s, rng);
      // inner side slightly brighter for translucency hint
      const translucencyLift = d.translucency * (1 - absS) * 0.06;
      colors.push(clamp01(col.r + translucencyLift), clamp01(col.g + translucencyLift), clamp01(col.b + translucencyLift));
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const dIdx = (r + 1) * (cols + 1) + c;
      const e = dIdx + 1;
      // front
      indices.push(a, dIdx, b, b, dIdx, e);
      // back (double sided petal)
      indices.push(a, b, dIdx, b, e, dIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return ensureStandardAttributes(geo);
}

export interface FlowerBuildOptions {
  densityMult?: number;
  rand?: () => number;
}

export function buildCustomFlowerGeometry(input: Partial<CustomFlowerDesign> | undefined, opts: FlowerBuildOptions = {}): THREE.BufferGeometry[] {
  const d = clampFlowerDesign({ ...DEFAULT_CUSTOM_FLOWER_DESIGN, ...(input || {}) });
  const rand = opts.rand || Math.random;
  const density = Math.max(0.4, Math.min(2, opts.densityMult ?? 1));
  const geos: THREE.BufferGeometry[] = [];

  // Pedicel
  const pedicelLen = Math.max(0.08, d.pedicelLength);
  const pedicelTop = new THREE.Vector3(0, pedicelLen, 0);
  const pedicelGeo = buildSmoothCurveTube(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, pedicelLen * 0.5, 0), pedicelTop],
    Math.max(0.01, d.pistilThickness * 0.9),
    Math.max(0.008, d.pistilThickness * 0.7),
    Math.max(4, Math.round(6 * density)),
    8,
    d.sepalColor,
    d.sepalColor,
    rand,
    0,
    0,
    true
  );
  geos.push(pedicelGeo);

  // Receptacle
  const recR = Math.max(0.02, d.receptacleRadius);
  const recH = Math.max(0.01, d.receptacleHeight);
  const receptacle = new THREE.SphereGeometry(recR, Math.max(8, Math.round(10 * density)), Math.max(6, Math.round(8 * density)));
  receptacle.scale(1, Math.max(0.35, recH / recR), 1);
  receptacle.translate(0, pedicelLen + recH * 0.35, 0);
  const recColor = new THREE.Color(d.sepalColor).lerp(new THREE.Color(d.colorThroat || '#84a35a'), 0.35);
  colorizeGeometryGradient(receptacle, '#' + recColor.clone().multiplyScalar(0.7).getHexString(), '#' + recColor.getHexString(), rand, 0.04 + d.receptacleTexture * 0.08);
  receptacle.computeVertexNormals();
  geos.push(ensureStandardAttributes(receptacle));

  const receptacleY = pedicelLen + recH * 0.35;
  const center = new THREE.Vector3(0, receptacleY, 0);

  // Inflorescence layout
  const florets: { pos: THREE.Vector3; scale: number; tilt: number; yaw: number }[] = [];
  const count = Math.max(1, d.inflorescence === 'solitary' ? 1 : d.floretCount);
  for (let i = 0; i < count; i++) {
    if (d.inflorescence === 'solitary' || count === 1) {
      florets.push({ pos: center.clone(), scale: 1, tilt: 0, yaw: 0 });
      continue;
    }
    const t = count === 1 ? 0 : i / (count - 1);
    const ang = (i / count) * Math.PI * 2;
    if (d.inflorescence === 'raceme_spike') {
      const y = receptacleY + t * Math.max(0.2, d.pedicelLength * 0.9);
      const r = Math.max(0.02, recR * 0.4);
      florets.push({ pos: new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r), scale: 0.55, tilt: 0.35, yaw: ang });
    } else if (d.inflorescence === 'umbel') {
      const r = d.pedicelLength * 0.45;
      const y = receptacleY + d.pedicelLength * 0.35;
      florets.push({ pos: new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r), scale: 0.6, tilt: 0.45, yaw: ang });
    } else if (d.inflorescence === 'corymb') {
      const r = (0.2 + t * 0.8) * d.pedicelLength * 0.45;
      const y = receptacleY + (0.2 + (1 - t) * 0.8) * d.pedicelLength * 0.35;
      florets.push({ pos: new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r), scale: 0.55, tilt: 0.3, yaw: ang });
    } else { // dense_capitulum
      const golden = 2.39996323;
      const rr = Math.sqrt((i + 0.5) / count) * recR * 1.6;
      const aa = i * golden;
      florets.push({ pos: new THREE.Vector3(center.x + Math.cos(aa) * rr, center.y + recH * 0.3, center.z + Math.sin(aa) * rr), scale: 0.28, tilt: 0.1, yaw: aa });
    }
  }

  for (let fi = 0; fi < florets.length; fi++) {
    const f = florets[fi];
    buildSingleFloret(d, f.pos, f.scale, f.tilt, f.yaw, fi, geos, rand, density);
  }

  return geos.filter(Boolean);
}

function buildSingleFloret(d: CustomFlowerDesign, origin: THREE.Vector3, floretScale: number, tilt: number, yaw: number, index: number, out: THREE.BufferGeometry[], rand: () => number, density: number) {
  const baseScale = floretScale;
  // small pedicel for non-solitary
  if (d.inflorescence !== 'solitary' && d.floretCount > 1) {
    const stemStart = new THREE.Vector3(0, Math.max(0.02, d.receptacleHeight) + d.pedicelLength * 0.1, 0);
    const ped = buildSmoothCurveTube([stemStart, origin.clone().lerp(stemStart, 0.5), origin], 0.01 * baseScale, 0.008 * baseScale, 4, 6, d.sepalColor, d.sepalColor, rand, 0, 0, true);
    out.push(ped);
  }

  // Receptacle for capitulum disk florets (small)
  if (d.inflorescence === 'dense_capitulum' && d.floretCount > 1) {
    // tiny disk floret marker
  }

  // Sepals / calyx
  const sepalCount = Math.max(0, d.sepalCount);
  for (let i = 0; i < sepalCount; i++) {
    const ang = yaw + (i / sepalCount) * Math.PI * 2;
    const sepLen = d.sepalLength * baseScale;
    const sepWid = Math.max(0.04, d.sepalLength * 0.32) * baseScale;
    const geo = buildSimpleBlade(sepLen, sepWid, d.sepalColor, d.sepalColor, 0.15, 0.05);
    // orient: lay back
    const reflex = d.sepalReflex;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.55 + reflex * 0.8, ang, 0, 'YXZ'));
    m.compose(origin, q, new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(m);
    out.push(geo);
  }

  // Petal whorls
  const layers = Math.max(1, d.whorlLayers);
  const petalsPerWhorl = Math.max(3, d.petalCount);
  const openness = d.petalOpenness;
  for (let layer = 0; layer < layers; layer++) {
    const layerT = layers === 1 ? 0 : layer / (layers - 1);
    const layerScale = Math.pow(d.layerScaleDecay, layer) * baseScale;
    const layerOffsetAng = (d.layerAngleOffset * Math.PI / 180) * layer;
    const layerLift = layer * d.petalThickness * 0.5 * baseScale;

    for (let i = 0; i < petalsPerWhorl; i++) {
      const ang = yaw + layerOffsetAng + (i / petalsPerWhorl) * Math.PI * 2;
      // bilateral/lip handling
      let thisScale = layerScale;
      let extraDroop = 0;
      const isLip = (d.symmetry === 'zygomorphic' || d.symmetry === 'papilionaceous') && layer === 0 && i === 0;
      if (isLip) {
        thisScale *= d.lipPetalScale;
        extraDroop = d.lipPetalDroop;
      }

      const petalGeo = buildCustomPetalGeometry({ ...d, petalLength: d.petalLength * thisScale, petalWidth: d.petalWidth * thisScale }, 1, rand);

      // fusion: pull petal base inward/down to suggest tube
      const fusion = d.fusionRatio;
      const baseY = origin.y + layerLift;
      const baseR = d.receptacleRadius * baseScale * (0.45 + (1 - fusion) * 0.55);

      // openness angle: -0.3 closed (upward) to 1.4 reflexed outward/down
      const openAngle = (0.25 + (1 - openness) * 0.95 + extraDroop * 0.4);
      // for trumpet/campanulate, openness affects flare differently
      let tiltX = openAngle;
      if (d.symmetry === 'tubular_trumpet' || d.symmetry === 'campanulate') {
        tiltX = 0.35 + (1 - openness) * 0.35 - fusion * 0.15 + extraDroop * 0.25;
      } else if (d.symmetry === 'alien_jar') {
        tiltX = 0.55 + (1 - openness) * 0.4;
      }

      // capitulum ray petals should spread flat
      if (d.symmetry === 'capitulum_composite' && d.inflorescence !== 'dense_capitulum') {
        tiltX = Math.PI / 2 - openness * 0.5;
      }

      const m = new THREE.Matrix4();
      const pos = new THREE.Vector3(origin.x + Math.cos(ang) * baseR, baseY, origin.z + Math.sin(ang) * baseR);
      // rotate so petal faces outward from center
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-tiltX, ang + Math.PI / 2, 0, 'YXZ'));
      m.compose(pos, q, new THREE.Vector3(1, 1, 1));
      petalGeo.applyMatrix4(m);
      out.push(petalGeo);
    }
  }

  // Stamens
  const stamenCount = Math.max(0, d.stamenCount);
  for (let i = 0; i < stamenCount; i++) {
    const ang = yaw + (i / Math.max(1, stamenCount)) * Math.PI * 2 + i * 0.13;
    const spread = (i / Math.max(1, stamenCount) - 0.5) * d.stamenSpread;
    const len = d.stamenLength * baseScale * (0.85 + rand() * 0.3);
    const baseR = d.receptacleRadius * baseScale * 0.25;
    const tipX = origin.x + Math.cos(ang) * (baseR + spread * len * 0.4);
    const tipZ = origin.z + Math.sin(ang) * (baseR + spread * len * 0.4);
    const tipY = origin.y + Math.cos(spread) * len;
    const filament = buildSmoothCurveTube(
      [new THREE.Vector3(origin.x + Math.cos(ang) * baseR, origin.y + d.receptacleHeight * 0.4 * baseScale, origin.z + Math.sin(ang) * baseR),
       new THREE.Vector3((origin.x + tipX) / 2 + Math.cos(ang) * spread * 0.05, origin.y + len * 0.55, (origin.z + tipZ) / 2 + Math.sin(ang) * spread * 0.05),
       new THREE.Vector3(tipX, tipY, tipZ)],
      Math.max(0.002, d.pistilThickness * 0.28 * baseScale),
      Math.max(0.0015, d.pistilThickness * 0.2 * baseScale),
      4, 5, d.colorStamen, d.colorStamen, rand, 0, 0, true
    );
    out.push(filament);

    const anther = new THREE.SphereGeometry(Math.max(0.004, d.antherSize * baseScale), 6, 5);
    anther.scale(0.7, 1.4, 0.7);
    anther.translate(tipX, tipY, tipZ);
    colorizeGeometryGradient(anther, d.antherColor, d.antherColor, rand, 0.08);
    anther.computeVertexNormals();
    out.push(ensureStandardAttributes(anther));
  }

  // Pistil + stigma
  const pistilLen = d.pistilLength * baseScale;
  if (pistilLen > 0.02) {
    const topY = origin.y + pistilLen;
    const pistil = buildSmoothCurveTube(
      [new THREE.Vector3(origin.x, origin.y + d.receptacleHeight * 0.2 * baseScale, origin.z),
       new THREE.Vector3(origin.x, origin.y + pistilLen * 0.6, origin.z),
       new THREE.Vector3(origin.x, topY, origin.z)],
      Math.max(0.003, d.pistilThickness * baseScale),
      Math.max(0.002, d.pistilThickness * 0.75 * baseScale),
      5, 7, d.colorPistil || d.sepalColor, d.colorPistil || d.sepalColor, rand, 0, 0, true
    );
    out.push(pistil);

    const lobes = Math.max(1, d.stigmaLobes);
    for (let l = 0; l < lobes; l++) {
      const ang = (l / lobes) * Math.PI * 2;
      const lLen = Math.max(0.015, d.pistilThickness * baseScale * 2.2);
      const tip = new THREE.Vector3(origin.x + Math.cos(ang) * lLen, topY + lLen * 0.4, origin.z + Math.sin(ang) * lLen);
      const lGeo = buildSmoothCurveTube(
        [new THREE.Vector3(origin.x, topY, origin.z), tip],
        Math.max(0.002, d.pistilThickness * 0.45 * baseScale),
        0.0015 * baseScale,
        3, 5, d.colorPistil || d.sepalColor, d.colorStamen, rand, 0, 0, true
      );
      out.push(lGeo);
    }
  }
}

function buildSimpleBlade(length: number, width: number, colBase: string, colTip: string, arch: number, cup: number): THREE.BufferGeometry {
  const rows = 5;
  const cols = 4;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const c1 = new THREE.Color(colBase);
  const c2 = new THREE.Color(colTip);
  const tmp = new THREE.Color();
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const hw = Math.max(0.003, Math.sin(Math.PI * Math.pow(t, 0.7)) * width * (1 - t * 0.15));
    for (let c = 0; c <= cols; c++) {
      const s = ((c / cols) - 0.5) * 2;
      const x = s * hw;
      const y = t * length;
      const z = Math.sin(Math.PI * t) * arch * length + s * s * cup * width;
      positions.push(x, y, z);
      uvs.push((s + 1) / 2, t);
      tmp.copy(c1).lerp(c2, t);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d1 = (r + 1) * (cols + 1) + c;
      const e = d1 + 1;
      indices.push(a, d1, b, b, d1, e);
      indices.push(a, b, d1, b, e, d1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return ensureStandardAttributes(geo);
}
