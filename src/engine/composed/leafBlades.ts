import * as THREE from 'three';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

/**
 * Builds a thick, 3D sculpted fleshy succulent / claw blade with a concave inner channel,
 * keeled dorsal back, sharp pointed apex, and marginal teeth/spines along both edges.
 */
export function buildSculptedFleshyClawBlade(
  curvePts: THREE.Vector3[],
  radialOutDir: THREE.Vector3,
  maxHalfWidth: number,
  maxThickness: number,
  tubularSegs: number,
  colBase: string,
  colMid: string,
  colTip: string,
  colSpine: string,
  thornDensity: number,
  thornLengthMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const outGeos: THREE.BufferGeometry[] = [];
  const curve = new THREE.CatmullRomCurve3(curvePts);

  const ringCols = 7;
  const vCount = (tubularSegs + 1) * (ringCols + 1);
  const positions = new Float32Array(vCount * 3);
  const colors = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices: number[] = [];

  const cBase = new THREE.Color(colBase);
  const cMid = new THREE.Color(colMid);
  const cTip = new THREE.Color(colTip);
  const tmpCol = new THREE.Color();

  const upVec = new THREE.Vector3(0, 1, 0);
  const sideVec = new THREE.Vector3().crossVectors(upVec, radialOutDir).normalize();
  if (sideVec.lengthSq() < 0.001) sideVec.set(1, 0, 0);

  const leftMarginPts: { pos: THREE.Vector3; dir: THREE.Vector3; scale: number }[] = [];
  const rightMarginPts: { pos: THREE.Vector3; dir: THREE.Vector3; scale: number }[] = [];
  const dorsalKeelPts: { pos: THREE.Vector3; dir: THREE.Vector3; scale: number }[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();

    const outwardNormal = new THREE.Vector3()
      .crossVectors(tangent, sideVec)
      .normalize();
    if (outwardNormal.dot(radialOutDir) < -0.2 && t < 0.5) {
      outwardNormal.negate();
    }

    const widthProfile =
      t === 1.0
        ? 0.002
        : Math.sin(Math.pow(1.0 - t, 0.68) * Math.PI * 0.82 + 0.18) *
          (1.0 - Math.pow(t, 2.2) * 0.35);
    const thickProfile =
      t === 1.0 ? 0.002 : Math.pow(1.0 - t, 0.75) * (0.85 + 0.25 * Math.sin(t * Math.PI));

    const hw = Math.max(0.002, maxHalfWidth * widthProfile);
    const th = Math.max(0.002, maxThickness * thickProfile);
    const cupChannel = hw * 0.22 * (1.0 - t * 0.5);

    const sectionOffsets: [number, number][] = [
      [-hw, -cupChannel * 0.6],
      [-hw * 0.42, -cupChannel * 0.1],
      [hw * 0.42, -cupChannel * 0.1],
      [hw, -cupChannel * 0.6],
      [hw * 0.55, th * 0.58],
      [0, th],
      [-hw * 0.55, th * 0.58],
      [-hw, -cupChannel * 0.6],
    ];

    if (i >= 2 && i < tubularSegs - 1 && thornDensity > 0.05) {
      const pLeft = pt
        .clone()
        .addScaledVector(sideVec, -hw)
        .addScaledVector(outwardNormal, -cupChannel * 0.5);
      const pRight = pt
        .clone()
        .addScaledVector(sideVec, hw)
        .addScaledVector(outwardNormal, -cupChannel * 0.5);
      const pKeel = pt.clone().addScaledVector(outwardNormal, th);

      const dirL = sideVec
        .clone()
        .multiplyScalar(-0.75)
        .addScaledVector(outwardNormal, 0.35)
        .addScaledVector(tangent, 0.45)
        .normalize();
      const dirR = sideVec
        .clone()
        .multiplyScalar(0.75)
        .addScaledVector(outwardNormal, 0.35)
        .addScaledVector(tangent, 0.45)
        .normalize();
      const dirK = outwardNormal
        .clone()
        .multiplyScalar(0.85)
        .addScaledVector(tangent, 0.4)
        .normalize();

      const spScale = (1.0 - t * 0.45) * maxHalfWidth * 0.48 * thornLengthMult;
      leftMarginPts.push({ pos: pLeft, dir: dirL, scale: spScale });
      rightMarginPts.push({ pos: pRight, dir: dirR, scale: spScale });
      if (i % 2 === 0) {
        dorsalKeelPts.push({ pos: pKeel, dir: dirK, scale: spScale * 0.9 });
      }
    }

    for (let j = 0; j <= ringCols; j++) {
      const [sx, sy] = sectionOffsets[j];
      const vx = pt.x + sideVec.x * sx + outwardNormal.x * sy;
      const vy = pt.y + sideVec.y * sx + outwardNormal.y * sy;
      const vz = pt.z + sideVec.z * sx + outwardNormal.z * sy;

      const idx = i * (ringCols + 1) + j;
      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = j / ringCols;
      uvs[idx * 2 + 1] = t;

      if (t < 0.28) {
        tmpCol.copy(cBase).lerp(cMid, t / 0.28);
      } else {
        tmpCol.copy(cMid).lerp(cTip, (t - 0.28) / 0.72);
      }
      if (j === 0 || j === 3 || j === 7) {
        tmpCol.lerp(cTip, 0.25);
      }
      const jitter = (rand() - 0.5) * 0.04;
      colors[idx * 3] = THREE.MathUtils.clamp(tmpCol.r + jitter, 0, 1);
      colors[idx * 3 + 1] = THREE.MathUtils.clamp(tmpCol.g + jitter, 0, 1);
      colors[idx * 3 + 2] = THREE.MathUtils.clamp(tmpCol.b + jitter, 0, 1);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < ringCols; j++) {
      const a = i * (ringCols + 1) + j;
      const b = (i + 1) * (ringCols + 1) + j;
      const c = (i + 1) * (ringCols + 1) + (j + 1);
      const d = i * (ringCols + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  bladeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  bladeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  bladeGeo.setIndex(indices);
  bladeGeo.computeVertexNormals();
  outGeos.push(ensureStandardAttributes(bladeGeo));

  if (thornDensity > 0.05) {
    const allSpineNodes = [...leftMarginPts, ...rightMarginPts, ...dorsalKeelPts];
    for (let s = 0; s < allSpineNodes.length; s++) {
      const node = allSpineNodes[s];
      const spLen = Math.max(0.035, node.scale * (0.85 + rand() * 0.35));
      const spR = Math.max(0.008, spLen * 0.22);

      const cone = new THREE.ConeGeometry(spR, spLen, 4, 1);
      cone.translate(0, spLen * 0.45, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(upVec, node.dir);
      const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
      m.setPosition(node.pos);
      cone.applyMatrix4(m);
      const cStd = ensureStandardAttributes(cone);
      colorizeGeometryGradient(cStd, colTip, colSpine, rand, 0.04);
      outGeos.push(cStd);
    }
  }

  return outGeos;
}

/**
 * Builds a single contoured 3D leaf blade with custom lobe modulation, midrib fold,
 * and an embedded basal petiole collar so it never floats or attaches by a zero-width vertex.
 */
export function buildCustomContouredLeaf(
  len: number,
  widthRatio: number,
  lobeCount: number,
  bend: number,
  colMain: string,
  colTip: string,
  rand: () => number
): THREE.BufferGeometry {
  const rows = 7;
  const maxW = len * THREE.MathUtils.clamp(widthRatio, 0.25, 1.1);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const env =
      r === 0
        ? 0.16
        : r === rows
        ? 0.01
        : Math.max(0.14, Math.sin(Math.pow(v, 0.68) * Math.PI));
    const lobeWave =
      lobeCount > 1 && r > 0 && r < rows
        ? 0.78 + 0.22 * Math.sin(v * Math.PI * lobeCount)
        : 1.0;
    const halfW = maxW * 0.5 * env * lobeWave;
    // Start slightly below 0 (-0.08 * len) so the petiole base embeds deeply into the branch/cushion
    const y = (v - 0.08) * len;
    const archZ = -Math.pow(v, 1.65) * len * bend * 0.45;
    const foldZ = halfW * 0.24;

    positions.push(
      -halfW, y, archZ + foldZ,
      0, y, archZ - halfW * 0.08,
      halfW, y, archZ + foldZ
    );
    uvs.push(0, v, 0.5, v, 1, v);

    if (r < rows) {
      const rs = r * 3;
      const nr = (r + 1) * 3;
      indices.push(rs, rs + 1, nr + 1, rs, nr + 1, nr);
      indices.push(rs + 1, rs + 2, nr + 2, rs + 1, nr + 2, nr + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const std = ensureStandardAttributes(geo);
  colorizeGeometryGradient(std, colMain, colTip, rand, 0.06);
  return std;
}
