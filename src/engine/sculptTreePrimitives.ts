import * as THREE from 'three';
import {
  IvyLeafShape,
  PolygonLOD,
  SculptFruitType,
  SculptLeafShape,
  SculptSeedType,
  VineFlowerType,
} from '../types/botany';
import { ensureStandardAttributes, colorizeGeometryGradient } from './foliageGenerator';
import {
  VINE_LEAF_SHAPE_META,
  buildOrganicDeformedVineTube,
  buildSculptedVineFlower,
  buildSculptedVineLeaf,
} from './vineBotanyPrimitives';
import { generateComposedBotanicalGeometry } from './composedElementGenerator';
import { buildCustomLeafGeometry } from './customLeafBuilder';

export function buildCapDome(
  center: THREE.Vector3,
  radius: number,
  colorHex: string,
  rand: () => number
): THREE.BufferGeometry {
  const cap = new THREE.IcosahedronGeometry(Math.max(0.006, radius * 0.94), 1);
  cap.scale(1, 0.45, 1);
  cap.translate(center.x, center.y, center.z);
  const std = ensureStandardAttributes(cap);
  const cDark = '#' + new THREE.Color(colorHex).multiplyScalar(0.78).getHexString();
  colorizeGeometryGradient(std, cDark, colorHex, rand, 0.04);
  return std;
}

export function buildConiferNeedleTuft(
  colMain: string,
  colTip: string,
  lod: PolygonLOD,
  rand: () => number
): THREE.BufferGeometry {
  const count = lod === 'low' ? 5 : 7;
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < count; k++) {
    const yaw = ((k / Math.max(1, count - 1)) - 0.5) * 1.25 + (rand() - 0.5) * 0.12;
    const pitch = -0.2 + (k % 2) * 0.18;
    const len = 0.68 + (k % 3) * 0.12;
    const needle = new THREE.CylinderGeometry(0.005, 0.016, len, 3, 1);
    needle.translate(0, len * 0.5, 0);
    needle.rotateX(Math.PI * 0.5 + pitch);
    needle.rotateY(yaw);
    const nStd = ensureStandardAttributes(needle);
    colorizeGeometryGradient(nStd, colMain, colTip, rand, 0.05);
    parts.push(nStd);
  }
  const merged = new THREE.BufferGeometry();
  const totalCount = parts.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const pos = new Float32Array(totalCount * 3);
  const nrm = new Float32Array(totalCount * 3);
  const uvs = new Float32Array(totalCount * 2);
  const col = new Float32Array(totalCount * 3);
  let vOff = 0;
  for (const part of parts) {
    const c = part.attributes.position.count;
    pos.set(part.attributes.position.array as Float32Array, vOff * 3);
    nrm.set(part.attributes.normal.array as Float32Array, vOff * 3);
    uvs.set(part.attributes.uv.array as Float32Array, vOff * 2);
    col.set(part.attributes.color.array as Float32Array, vOff * 3);
    vOff += c;
    part.dispose();
  }
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return merged;
}

export function mergeSimpleParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const stdParts = parts.map((g) => ensureStandardAttributes(g));
  const total = stdParts.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  let vOff = 0;
  for (const g of stdParts) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array as Float32Array, vOff * 3);
    nrm.set(g.attributes.normal.array as Float32Array, vOff * 3);
    uvs.set(g.attributes.uv.array as Float32Array, vOff * 2);
    col.set(g.attributes.color.array as Float32Array, vOff * 3);
    vOff += c;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/**
 * Dense fibrous palm adventitious root-bole ("cepejón de raicillas fibrosas") + dark root boss collar.
 */
export function buildSculptPalmCrownHeart(
  apexPos: THREE.Vector3,
  apexDir: THREE.Vector3,
  apexRadius: number,
  rand: () => number
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const r = Math.max(0.06, apexRadius);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, apexDir.clone().normalize());

  const heart = new THREE.CylinderGeometry(r * 0.72, r * 1.06, r * 1.9, 10, 2);
  heart.translate(0, r * 0.55, 0);
  const hStd = ensureStandardAttributes(heart);
  colorizeGeometryGradient(hStd, '#785a3a', '#4d6c29', rand, 0.06);
  parts.push(hStd);

  // Overlapping fibrous petiole sheath scales around the collar
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const scale = new THREE.ConeGeometry(r * 0.38, r * 1.25, 4);
    scale.scale(1.0, 1.0, 0.35);
    scale.translate(0, r * 0.65, r * 0.78);
    scale.rotateX(0.32);
    scale.rotateY(a);
    const sStd = ensureStandardAttributes(scale);
    colorizeGeometryGradient(sStd, '#5c3f26', '#9a734a', rand, 0.06);
    parts.push(sStd);
  }

  const merged = mergeSimpleParts(parts);
  merged.applyMatrix4(new THREE.Matrix4().compose(apexPos, quat, new THREE.Vector3(1, 1, 1)));
  return merged;
}

function addLeafQuad(
  positions: number[],
  uvs: number[],
  colors: number[],
  indices: number[],
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  c0: THREE.Color,
  c1: THREE.Color
): void {
  const baseIdx = positions.length / 3;
  positions.push(
    p0.x, p0.y, p0.z,
    p1.x, p1.y, p1.z,
    p2.x, p2.y, p2.z,
    p3.x, p3.y, p3.z
  );
  uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
  colors.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c1.r, c1.g, c1.b);
  indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
}

/**
 * Builds an individual 3D palm frond oriented from (0,0,0) -> +Z with natural arch and gravity droop.
 */
function buildSculptedPalmFrond(
  variant: 'coconut' | 'phoenix' | 'washingtonia' | 'queen' | 'ravenala' | 'cycad' | 'banana',
  colMain: string,
  colTip: string,
  lod: PolygonLOD,
  rand: () => number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cMain = new THREE.Color(colMain || '#2c641f');
  const cTip = new THREE.Color(colTip || '#84cc16');
  const cRachis = cMain.clone().lerp(new THREE.Color('#8c7026'), 0.48);

  if (variant === 'washingtonia') {
    const petLen = 0.62;
    const petSegs = 4;
    const petPts: THREE.Vector3[] = [];
    for (let s = 0; s <= petSegs; s++) {
      const u = s / petSegs;
      petPts.push(new THREE.Vector3(0, Math.sin(u * Math.PI * 0.7) * 0.08 - u * u * 0.06, u * petLen));
    }
    for (let s = 0; s < petSegs; s++) {
      const w0 = 0.022 * (1 - (s / petSegs) * 0.35);
      const w1 = 0.022 * (1 - ((s + 1) / petSegs) * 0.35);
      addLeafQuad(
        positions, uvs, colors, indices,
        new THREE.Vector3(-w0, petPts[s].y, petPts[s].z),
        new THREE.Vector3(w0, petPts[s].y, petPts[s].z),
        new THREE.Vector3(w1, petPts[s + 1].y, petPts[s + 1].z),
        new THREE.Vector3(-w1, petPts[s + 1].y, petPts[s + 1].z),
        cRachis,
        cMain
      );
    }

    const fanOrigin = petPts[petSegs];
    const rays = lod === 'low' ? 11 : 17;
    const rayLen = 0.76;
    for (let r = 0; r < rays; r++) {
      const rt = r / (rays - 1) - 0.5;
      const yaw = rt * 2.35;
      const accordionY = (r % 2 === 0 ? 1 : -1) * 0.045;
      const dir = new THREE.Vector3(
        Math.sin(yaw) * 0.92,
        accordionY + (0.08 - Math.abs(rt) * 0.24),
        Math.cos(yaw)
      ).normalize();
      const side = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      const rLen = rayLen * (1.0 - Math.abs(rt) * 0.35);
      const p0 = fanOrigin.clone();
      const pMid = fanOrigin.clone().addScaledVector(dir, rLen * 0.58);
      pMid.y += 0.03;
      const pTip = fanOrigin.clone().addScaledVector(dir, rLen);
      pTip.y -= 0.14 + Math.abs(rt) * 0.12;
      const w0 = 0.028;
      const wM = 0.048;
      const cRayTip = cMain.clone().lerp(cTip, 0.72 + Math.abs(rt) * 0.22);
      addLeafQuad(
        positions, uvs, colors, indices,
        p0.clone().addScaledVector(side, -w0),
        p0.clone().addScaledVector(side, w0),
        pMid.clone().addScaledVector(side, wM),
        pMid.clone().addScaledVector(side, -wM),
        cMain,
        cMain.clone().lerp(cRayTip, 0.45)
      );
      addLeafQuad(
        positions, uvs, colors, indices,
        pMid.clone().addScaledVector(side, -wM),
        pMid.clone().addScaledVector(side, wM),
        pTip.clone().addScaledVector(side, 0.005),
        pTip.clone().addScaledVector(side, -0.005),
        cMain.clone().lerp(cRayTip, 0.45),
        cRayTip
      );
    }
  } else if (variant === 'ravenala' || variant === 'banana') {
    const totalLen = variant === 'ravenala' ? 1.65 : 1.45;
    const startFrac = variant === 'ravenala' ? 0.34 : 0.16;
    const rows = 9;
    const maxHalfW = variant === 'ravenala' ? 0.28 : 0.32;
    const droop = variant === 'ravenala' ? 0.24 : 0.38;

    const rPts: THREE.Vector3[] = [];
    for (let s = 0; s <= rows; s++) {
      const f = s / rows;
      rPts.push(new THREE.Vector3(0, Math.sin(f * Math.PI * 0.75) * 0.14 - Math.pow(f, 1.8) * droop, f * totalLen));
    }
    for (let s = 0; s < rows; s++) {
      const f0 = s / rows;
      const f1 = (s + 1) / rows;
      const w0 = f0 < startFrac ? 0.018 : Math.max(0.014, maxHalfW * Math.sin(((f0 - startFrac) / (1 - startFrac)) * Math.PI));
      const w1 = f1 < startFrac ? 0.018 : Math.max(0.014, maxHalfW * Math.sin(((f1 - startFrac) / (1 - startFrac)) * Math.PI));
      // Add wind-torn splits between rows on outer lamina
      const splitGap = s % 2 === 1 && f0 > startFrac + 0.12 ? 0.84 : 1.0;
      const cA = cMain.clone().lerp(cTip, f0 * 0.65);
      const cB = cMain.clone().lerp(cTip, f1 * 0.75);
      const yLift0 = f0 < startFrac ? 0 : w0 * 0.28;
      const yLift1 = f1 < startFrac ? 0 : w1 * 0.28;
      for (const side of [-1, 1]) {
        const p0In = rPts[s];
        const p1In = rPts[s + 1];
        const p0Out = new THREE.Vector3(side * w0 * splitGap, rPts[s].y + yLift0, rPts[s].z);
        const p1Out = new THREE.Vector3(side * w1 * splitGap, rPts[s + 1].y + yLift1, rPts[s + 1].z);
        addLeafQuad(
          positions, uvs, colors, indices,
          side < 0 ? p0Out : p0In,
          side < 0 ? p0In : p0Out,
          side < 0 ? p1In : p1Out,
          side < 0 ? p1Out : p1In,
          cA,
          cB
        );
      }
    }
  } else {
    // Pinnate palms: Coconut, Phoenix Date, Syagrus Queen, Stiff Cycad
    const isPhoenix = variant === 'phoenix';
    const isQueen = variant === 'queen';
    const isCycad = variant === 'cycad';
    const frondLen = isCycad ? 1.05 : isPhoenix ? 1.38 : 1.48;
    const archRise = isCycad ? 0.10 : isPhoenix ? 0.22 : 0.16;
    const tipDrop = isCycad ? 0.12 : isQueen ? 0.56 : isPhoenix ? 0.26 : 0.42;
    const segs = lod === 'low' ? 7 : 10;

    const rachisPts: THREE.Vector3[] = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      rachisPts.push(
        new THREE.Vector3(
          0,
          Math.sin(u * Math.PI * 0.85) * archRise - Math.pow(u, 1.85) * tipDrop,
          u * frondLen
        )
      );
    }

    for (let s = 0; s < segs; s++) {
      const u = s / segs;
      const w0 = 0.022 * (1 - u * 0.82);
      const w1 = 0.022 * (1 - ((s + 1) / segs) * 0.82);
      addLeafQuad(
        positions, uvs, colors, indices,
        new THREE.Vector3(-w0, rachisPts[s].y, rachisPts[s].z),
        new THREE.Vector3(w0, rachisPts[s].y, rachisPts[s].z),
        new THREE.Vector3(w1, rachisPts[s + 1].y, rachisPts[s + 1].z),
        new THREE.Vector3(-w1, rachisPts[s + 1].y, rachisPts[s + 1].z),
        u < 0.25 ? cRachis : cMain,
        cMain
      );
    }

    const leafletPairs = lod === 'low' ? 12 : isPhoenix ? 22 : 18;
    for (let p = 0; p < leafletPairs; p++) {
      const u = 0.13 + (p / (leafletPairs - 1)) * 0.85;
      const fIdx = Math.min(segs - 1, Math.floor(u * segs));
      const lt = u * segs - fIdx;
      const rootPt = rachisPts[fIdx].clone().lerp(rachisPts[fIdx + 1], lt);
      const fwd = new THREE.Vector3().subVectors(rachisPts[fIdx + 1], rachisPts[fIdx]).normalize();
      const env = Math.sin(Math.pow((u - 0.08) / 0.92, 0.76) * Math.PI);
      const leafletLen = frondLen * (isCycad ? 0.18 : isQueen ? 0.30 : 0.26) * Math.max(0.20, env);
      const leafletW = isCycad ? 0.022 : isQueen ? 0.018 : 0.024;

      for (const side of [-1, 1]) {
        const yVec = isPhoenix
          ? (p % 2 === 0 ? 0.42 : 0.16) - u * 0.18
          : isCycad
          ? 0.24 - u * 0.08
          : -(0.28 + env * 0.25);
        const sideDir = new THREE.Vector3(
          side * (0.82 - u * 0.24),
          yVec,
          0.46 + u * 0.34
        ).normalize();
        const droopMid = isPhoenix || isCycad ? 0.02 : -leafletLen * 0.14;
        const droopTip = isPhoenix || isCycad ? -leafletLen * 0.08 : -leafletLen * (isQueen ? 0.56 : 0.44);
        const midPt = rootPt.clone().addScaledVector(sideDir, leafletLen * 0.52).add(new THREE.Vector3(0, droopMid, 0));
        const tipPt = rootPt.clone().addScaledVector(sideDir, leafletLen).add(new THREE.Vector3(0, droopTip, 0));
        const cPinnaTip = cMain.clone().lerp(cTip, 0.55 + (rand() - 0.5) * 0.15);

        addLeafQuad(
          positions, uvs, colors, indices,
          rootPt.clone().addScaledVector(fwd, -leafletW * 0.5),
          rootPt.clone().addScaledVector(fwd, leafletW * 0.5),
          midPt.clone().addScaledVector(fwd, leafletW * 0.35),
          midPt.clone().addScaledVector(fwd, -leafletW * 0.35),
          cMain,
          cMain.clone().lerp(cPinnaTip, 0.5)
        );
        addLeafQuad(
          positions, uvs, colors, indices,
          midPt.clone().addScaledVector(fwd, -leafletW * 0.35),
          midPt.clone().addScaledVector(fwd, leafletW * 0.35),
          tipPt.clone().addScaledVector(fwd, 0.004),
          tipPt.clone().addScaledVector(fwd, -0.004),
          cMain.clone().lerp(cPinnaTip, 0.5),
          cPinnaTip
        );
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return ensureStandardAttributes(geo);
}

/**
 * Unified builder for ALL 24 botanical foliage shapes available in Sculpt Mode (oriented along +Z).
 */
export function buildSculptLeafGeometryByShape(
  shape: SculptLeafShape,
  colMain: string,
  colTip: string,
  lod: PolygonLOD,
  rand: () => number
): THREE.BufferGeometry {
  switch (shape) {
    case 'palm_pinnate_coconut':
      return buildSculptedPalmFrond('coconut', colMain, colTip, lod, rand);
    case 'palm_date_phoenix':
      return buildSculptedPalmFrond('phoenix', colMain, colTip, lod, rand);
    case 'palm_fan_washingtonia':
      return buildSculptedPalmFrond('washingtonia', colMain, colTip, lod, rand);
    case 'palm_queen_syagrus':
      return buildSculptedPalmFrond('queen', colMain, colTip, lod, rand);
    case 'palm_travelers_ravenala':
      return buildSculptedPalmFrond('ravenala', colMain, colTip, lod, rand);
    case 'palm_cycad_stiff':
      return buildSculptedPalmFrond('cycad', colMain, colTip, lod, rand);
    case 'palm_banana_musa':
      return buildSculptedPalmFrond('banana', colMain, colTip, lod, rand);
    case 'conifer_needles':
      return buildConiferNeedleTuft(colMain, colTip, lod, rand);
    case 'conifer_scales': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 6; i++) {
        const yaw = ((i / 5) - 0.5) * 1.15;
        const sc = new THREE.ConeGeometry(0.11, 0.42, 4);
        sc.scale(1.25, 1.0, 0.25);
        sc.translate(0, 0.21, 0);
        sc.rotateX(Math.PI * 0.5 + (i % 2 === 0 ? -0.15 : 0.12));
        sc.rotateY(yaw);
        const sStd = ensureStandardAttributes(sc);
        colorizeGeometryGradient(sStd, colMain, colTip, rand, 0.05);
        parts.push(sStd);
      }
      return mergeSimpleParts(parts);
    }
    case 'bamboo_culm_spray': {
      const parts: THREE.BufferGeometry[] = [];
      const bladeCount = lod === 'low' ? 4 : 6;
      for (let i = 0; i < bladeCount; i++) {
        const b = buildSculptedVineLeaf('lanceolate_willow', colMain, colTip, lod, rand);
        const yaw = ((i / Math.max(1, bladeCount - 1)) - 0.5) * 1.35;
        b.scale(0.65, 0.65, 0.92);
        b.rotateX(-0.18 + (i % 2) * 0.25);
        b.rotateY(yaw);
        parts.push(b);
      }
      return mergeSimpleParts(parts);
    }
    case 'succulent_rosette_agave': {
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.ConeGeometry(0.14, 0.85, 4, 3);
        blade.scale(1.25, 1.0, 0.35);
        blade.translate(0, 0.42, 0);
        blade.rotateX(Math.PI * 0.5 + (i - 1) * 0.22);
        blade.rotateY((i - 1) * 0.36);
        const std = ensureStandardAttributes(blade);
        colorizeGeometryGradient(std, colMain, colTip, rand, 0.05);
        parts.push(std);
      }
      return mergeSimpleParts(parts);
    }
    case 'broadleaf_oak_lobed':
      return buildSculptedVineLeaf('english_ivy_5lobe', colMain, colTip, lod, rand);
    case 'broadleaf_ovate':
      return buildSculptedVineLeaf('heart_cordate', colMain, colTip, lod, rand);
    default:
      return buildSculptedVineLeaf(shape as Exclude<IvyLeafShape, 'none'>, colMain, colTip, lod, rand);
  }
}

export function buildSculptedSeedPrimitive(
  seedType: Exclude<SculptSeedType, 'none'>,
  colMain: string,
  colAccent: string,
  lod: PolygonLOD,
  rand: () => number
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const seg = lod === 'low' ? 6 : 8;

  if (seedType === 'winged_samaras') {
    for (const side of [-1, 1]) {
      const nut = new THREE.SphereGeometry(0.055, seg, 5);
      nut.scale(1.2, 0.85, 0.72);
      nut.translate(side * 0.04, -0.06, 0);
      const nStd = ensureStandardAttributes(nut);
      colorizeGeometryGradient(nStd, colAccent, colMain, rand, 0.05);
      parts.push(nStd);

      const wing = new THREE.BoxGeometry(0.28, 0.085, 0.014, 4, 1, 1);
      wing.translate(side * 0.17, -0.1, 0);
      wing.rotateZ(side * -0.46);
      const wStd = ensureStandardAttributes(wing);
      colorizeGeometryGradient(wStd, colMain, colAccent, rand, 0.06);
      parts.push(wStd);
    }
    const stem = new THREE.CylinderGeometry(0.01, 0.012, 0.09, 4, 1);
    stem.translate(0, -0.02, 0);
    const sStd = ensureStandardAttributes(stem);
    colorizeGeometryGradient(sStd, colAccent, colMain, rand, 0.03);
    parts.push(sStd);
  } else if (seedType === 'pine_cones') {
    const layers = lod === 'low' ? 4 : 5;
    const core = new THREE.CylinderGeometry(0.03, 0.075, 0.34, seg, 2);
    core.translate(0, -0.17, 0);
    const cStd = ensureStandardAttributes(core);
    colorizeGeometryGradient(cStd, colMain, colAccent, rand, 0.05);
    parts.push(cStd);
    for (let l = 0; l < layers; l++) {
      const t = l / Math.max(1, layers - 1);
      const ringR = THREE.MathUtils.lerp(0.05, 0.11, Math.sin(t * Math.PI * 0.85 + 0.25));
      const scalesInRing = 5;
      for (let k = 0; k < scalesInRing; k++) {
        const ang = (k / scalesInRing) * Math.PI * 2 + l * 0.62;
        const sc = new THREE.ConeGeometry(0.042, 0.09, 4, 1);
        sc.rotateX(Math.PI * 0.65);
        sc.translate(0, 0, ringR * 0.72);
        sc.rotateY(ang);
        sc.translate(0, -0.05 - t * 0.24, 0);
        const sStd = ensureStandardAttributes(sc);
        colorizeGeometryGradient(sStd, colMain, colAccent, rand, 0.05);
        parts.push(sStd);
      }
    }
  } else if (seedType === 'hanging_pods') {
    for (let b = 0; b < 2; b++) {
      const offX = (b - 0.5) * 0.09;
      const pod = new THREE.SphereGeometry(0.065, seg, 8);
      pod.scale(0.68, 2.5, 0.58);
      pod.rotateZ((b - 0.5) * 0.24);
      pod.translate(offX, -0.18 - b * 0.03, (b - 0.5) * 0.03);
      const pStd = ensureStandardAttributes(pod);
      colorizeGeometryGradient(pStd, colAccent, colMain, rand, 0.06);
      parts.push(pStd);
    }
  } else if (seedType === 'dandelion_pappus') {
    const rayCount = lod === 'low' ? 10 : 14;
    const hub = new THREE.IcosahedronGeometry(0.05, 1);
    hub.translate(0, -0.02, 0);
    const hStd = ensureStandardAttributes(hub);
    colorizeGeometryGradient(hStd, colAccent, colMain, rand, 0.04);
    parts.push(hStd);
    for (let i = 0; i < rayCount; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / rayCount);
      const theta = i * 2.39996;
      const dir = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta)
      ).normalize();
      const ray = new THREE.CylinderGeometry(0.004, 0.008, 0.22, 3, 1);
      ray.translate(0, 0.11, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      ray.applyQuaternion(q);
      ray.translate(0, -0.02, 0);
      const rStd = ensureStandardAttributes(ray);
      colorizeGeometryGradient(rStd, colAccent, colMain, rand, 0.03);
      parts.push(rStd);
    }
  } else {
    // acorns_nuts: cupped scaly capule + glossy ovoid nut
    for (let k = 0; k < 2; k++) {
      const dx = (k - 0.5) * 0.12;
      const cap = new THREE.SphereGeometry(0.088, seg, 5, 0, Math.PI * 2, 0, Math.PI * 0.52);
      cap.translate(dx, -0.08, 0);
      const cStd = ensureStandardAttributes(cap);
      colorizeGeometryGradient(cStd, colMain, colAccent, rand, 0.05);
      parts.push(cStd);

      const nut = new THREE.SphereGeometry(0.075, seg, 6);
      nut.scale(0.92, 1.35, 0.92);
      nut.translate(dx, -0.16, 0);
      const nStd = ensureStandardAttributes(nut);
      colorizeGeometryGradient(nStd, colAccent, colMain, rand, 0.04);
      parts.push(nStd);
    }
  }

  return mergeSimpleParts(parts);
}

export function buildSculptedFruitPrimitive(
  fruitType: Exclude<SculptFruitType, 'none'>,
  colMain: string,
  colHighlight: string,
  lod: PolygonLOD,
  rand: () => number
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const seg = lod === 'low' ? 8 : 12;

  const addPedicel = (x = 0, len = 0.1, z = 0) => {
    const stem = new THREE.CylinderGeometry(0.01, 0.015, len, 4, 1);
    stem.translate(x, -len * 0.5, z);
    const sStd = ensureStandardAttributes(stem);
    colorizeGeometryGradient(sStd, '#4a3525', '#654321', rand, 0.03);
    parts.push(sStd);
  };

  if (fruitType === 'berry_clusters') {
    addPedicel(0, 0.08, 0);
    const berryCount = lod === 'low' ? 6 : 9;
    for (let i = 0; i < berryCount; i++) {
      const f = i / Math.max(1, berryCount - 1);
      const ang = i * 2.39996;
      const radOut = 0.055 * (1 - f * 0.55);
      const b = new THREE.IcosahedronGeometry(0.056 * (1.05 - f * 0.3), 1);
      b.translate(Math.cos(ang) * radOut, -0.08 - f * 0.22, Math.sin(ang) * radOut);
      const bStd = ensureStandardAttributes(b);
      colorizeGeometryGradient(bStd, colMain, colHighlight, rand, 0.06);
      parts.push(bStd);
    }
  } else if (fruitType === 'hanging_drupes') {
    for (const side of [-1, 1]) {
      const ped = new THREE.CylinderGeometry(0.008, 0.01, 0.22, 4, 1);
      ped.translate(0, -0.11, 0);
      ped.rotateZ(side * 0.28);
      const pStd = ensureStandardAttributes(ped);
      colorizeGeometryGradient(pStd, '#3f6212', '#65a30d', rand, 0.04);
      parts.push(pStd);

      const drupe = new THREE.SphereGeometry(0.082, seg, 8);
      drupe.scale(1.0, 1.08, 0.96);
      drupe.translate(side * 0.065, -0.25, 0);
      const dStd = ensureStandardAttributes(drupe);
      colorizeGeometryGradient(dStd, colMain, colHighlight, rand, 0.05);
      parts.push(dStd);
    }
  } else if (fruitType === 'pomegranate_crowned') {
    addPedicel(0, 0.08, 0);
    const orb = new THREE.SphereGeometry(0.16, seg, 10);
    const pos = orb.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const rib = 1 + Math.cos(a * 6) * 0.07;
      pos.setX(i, x * rib);
      pos.setZ(i, z * rib);
    }
    orb.computeVertexNormals();
    orb.translate(0, -0.22, 0);
    const oStd = ensureStandardAttributes(orb);
    colorizeGeometryGradient(oStd, colMain, colHighlight, rand, 0.05);
    parts.push(oStd);

    const crown = new THREE.CylinderGeometry(0.048, 0.032, 0.055, 6, 1);
    crown.translate(0, -0.39, 0);
    const cStd = ensureStandardAttributes(crown);
    colorizeGeometryGradient(cStd, colMain, '#ca8a04', rand, 0.03);
    parts.push(cStd);
  } else if (fruitType === 'citrus_globes') {
    addPedicel(0, 0.08, 0);
    const citrus = new THREE.SphereGeometry(0.155, seg, 8);
    citrus.scale(1.02, 0.92, 1.02);
    citrus.translate(0, -0.2, 0);
    const cStd = ensureStandardAttributes(citrus);
    colorizeGeometryGradient(cStd, colMain, colHighlight, rand, 0.04);
    parts.push(cStd);

    const tinyLeaf = buildSculptedVineLeaf('lanceolate_willow', '#15803d', '#84cc16', 'low', rand);
    tinyLeaf.scale(0.18, 0.18, 0.18);
    tinyLeaf.rotateX(-0.35);
    tinyLeaf.translate(0, -0.06, 0.02);
    parts.push(tinyLeaf);
  } else if (fruitType === 'exotic_lantern_pods') {
    addPedicel(0, 0.1, 0);
    const ribs = 6;
    for (let r = 0; r < ribs; r++) {
      const ang = (r / ribs) * Math.PI * 2;
      const ribGeo = new THREE.SphereGeometry(0.13, seg, 7);
      ribGeo.scale(0.32, 1.45, 0.42);
      ribGeo.translate(Math.cos(ang) * 0.055, -0.24, Math.sin(ang) * 0.055);
      const rStd = ensureStandardAttributes(ribGeo);
      colorizeGeometryGradient(rStd, colMain, colHighlight, rand, 0.06);
      parts.push(rStd);
    }
  } else {
    // apple_pome
    addPedicel(0, 0.09, 0);
    const pome = new THREE.SphereGeometry(0.16, seg, 8);
    pome.scale(1.04, 0.96, 1.04);
    pome.translate(0, -0.21, 0);
    const pStd = ensureStandardAttributes(pome);
    colorizeGeometryGradient(pStd, colMain, colHighlight, rand, 0.06);
    parts.push(pStd);

    const calyx = new THREE.ConeGeometry(0.025, 0.035, 5, 1);
    calyx.rotateX(Math.PI);
    calyx.translate(0, -0.37, 0);
    const cStd = ensureStandardAttributes(calyx);
    colorizeGeometryGradient(cStd, '#4a3525', '#365314', rand, 0.03);
    parts.push(cStd);
  }

  return mergeSimpleParts(parts);
}

