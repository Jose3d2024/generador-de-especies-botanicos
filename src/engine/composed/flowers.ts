import * as THREE from 'three';

import {
  CustomBotanicalElement,
} from '../../types/botany';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

import {
  buildCustomContouredLeaf,
} from './leafBlades';

import {
  buildSmoothCurveTube,
  computeIridescentSpectrumColor,
} from './shared';

import {
  buildSynthesizedTipPrimitive,
} from './tipPrimitives';

/**
 * Builds a 3D double-curved cupped lotus/rose petal that swells outward at the belly
 * and cups inward toward the top (unlike flat triangles!), with optional dorsal bristles.
 */
export function buildSculptedCuppedPetal(
  height: number,
  maxWidth: number,
  bellySpread: number,
  tipInwardCup: number,
  colBase: string,
  colMid: string,
  colTip: string,
  rand: () => number
): THREE.BufferGeometry {
  const rows = 9;
  const cols = 4;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(colBase);
  const cMid = new THREE.Color(colMid);
  const cTip = new THREE.Color(colTip);
  const tmpCol = new THREE.Color();

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    // Spoon-shaped width envelope: wide in the middle-upper part, pointed tip at v=1
    const wEnv =
      v === 1.0
        ? 0.005
        : Math.max(0.18, Math.sin(Math.pow(v, 0.65) * Math.PI) * (1.0 - Math.pow(v, 3.0) * 0.25));
    const halfW = maxWidth * 0.5 * wEnv;

    // Radial profile z(v): swells outward to bellySpread at v=0.45, then curves inward by tipInwardCup at v=1.0
    const bellyCurve = Math.sin(v * Math.PI) * bellySpread;
    const tipCurve = Math.pow(v, 1.35) * tipInwardCup;
    const centerZ = bellyCurve + tipCurve;
    const centerY = v * height * (1.0 - Math.max(0, -tipInwardCup / height) * 0.15);

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const s = (u - 0.5) * 2; // -1 .. +1
      const x = s * halfW;
      // Transverse cupping so the petal wraps around the bud circumference
      const cupZ = -Math.pow(s, 2) * halfW * 0.45;
      const z = centerZ + cupZ;

      positions.push(x, centerY, z);
      uvs.push(u, v);

      if (v < 0.35) {
        tmpCol.copy(cBase).lerp(cMid, v / 0.35);
      } else {
        tmpCol.copy(cMid).lerp(cTip, (v - 0.35) / 0.65);
      }
      // Subtle vein highlight along midrib and rim
      if (Math.abs(s) > 0.75) tmpCol.lerp(cTip, 0.25);
      const jit = (rand() - 0.5) * 0.03;
      colors.push(
        THREE.MathUtils.clamp(tmpCol.r + jit, 0, 1),
        THREE.MathUtils.clamp(tmpCol.g + jit, 0, 1),
        THREE.MathUtils.clamp(tmpCol.b + jit, 0, 1)
      );
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = (r + 1) * (cols + 1) + c;
      const d = (r + 1) * (cols + 1) + (c + 1);
      const e = r * (cols + 1) + (c + 1);
      indices.push(a, e, b, b, e, d);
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

/**
 * Builds a complete, watertight 3D Lotus / Crimson Bud / Flower Corolla ("Capullo Carmesí Trenzado")
 * with:
 *  - A welded woody/fleshy receptacle cup at (0,0,0) that seats directly onto the stem tip (ZERO gap!)
 *  - Spiny outer calyx bracts/sepals hugging the base of the bud
 *  - 3 concentric whorls of 3D cupped petals that curve around an inner glowing core
 */
export function buildSculptedFlowerCorollaOrBud(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const cupDepth = THREE.MathUtils.clamp(el.cupDepth ?? 0.45, 0.05, 0.95);
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? (1.0 - cupDepth * 0.65), 0, 1);
  const budH = scale * 1.15;
  const budMaxR = scale * 0.62;

  // Choose vivid crimson/floral colors for the petals
  const cMainObj = new THREE.Color(colMain);
  const cFlowObj = new THREE.Color(colFlower);
  const hslM = { h: 0, s: 0, l: 0 };
  const hslF = { h: 0, s: 0, l: 0 };
  cMainObj.getHSL(hslM);
  cFlowObj.getHSL(hslF);
  const vividPetalMid = hslF.s >= hslM.s - 0.05 ? colFlower : colMain;
  const vividPetalTip = colTip;
  const darkPetalBase =
    '#' +
    new THREE.Color(vividPetalMid)
      .multiplyScalar(0.35)
      .lerp(new THREE.Color(colStem), 0.35)
      .getHexString();

  // 1. Welded Receptacle Base Cup (sits at y = -budH * 0.14 .. +budH * 0.22 so the stem tip penetrates deep inside it!)
  const recep = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -budH * 0.14),
      new THREE.Vector2(budMaxR * 0.28, -budH * 0.06),
      new THREE.Vector2(budMaxR * 0.5, budH * 0.08),
      new THREE.Vector2(budMaxR * 0.44, budH * 0.18),
      new THREE.Vector2(0.001, budH * 0.22),
    ],
    Math.max(8, Math.round(12 * densityMult))
  );
  const recepStd = ensureStandardAttributes(recep);
  colorizeGeometryGradient(recepStd, colStem, darkPetalBase, rand, 0.04);
  parts.push(recepStd);

  // 2. Inner Glowing Ovule / Core Bulb nestled inside the petals
  const coreBulb = new THREE.IcosahedronGeometry(budMaxR * 0.36, 2);
  coreBulb.scale(0.82 + openness * 0.25, 1.35 - openness * 0.55, 0.82 + openness * 0.25);
  coreBulb.translate(0, budH * (0.42 - openness * 0.16), 0);
  const coreStd = ensureStandardAttributes(coreBulb);
  colorizeGeometryGradient(coreStd, vividPetalMid, vividPetalTip, rand, 0.05);
  parts.push(coreStd);

  // 3. Three Concentric Whorls of 3D Cupped Petals (Inner, Middle, Outer) + Basal Sepals
  const baseCount = Math.max(6, Math.min(12, el.lobeCount || 8));
  const bellyScale = THREE.MathUtils.lerp(1.05, 0.52, openness);
  const whorls = [
    // Whorl 0: Innermost tightly-cupped petals enclosing the core (hinge open with openness)
    {
      count: baseCount,
      radiusOffset: budMaxR * THREE.MathUtils.lerp(0.13, 0.21, openness),
      yOffset: budH * THREE.MathUtils.lerp(0.08, 0.06, openness),
      pHeight: budH * 0.88,
      pWidth: budMaxR * 0.58,
      belly: budMaxR * 0.38 * bellyScale,
      tipCup: THREE.MathUtils.lerp(-budMaxR * (0.30 + cupDepth * 0.22), budMaxR * 0.16, openness),
      tiltRad: THREE.MathUtils.lerp(0.02, 0.62, openness),
      phase: 0,
      cBase: darkPetalBase,
      cMid: vividPetalMid,
      cTop: vividPetalTip,
    },
    // Whorl 1: Middle lush overlapping petals
    {
      count: baseCount + 2,
      radiusOffset: budMaxR * THREE.MathUtils.lerp(0.20, 0.30, openness),
      yOffset: budH * 0.04,
      pHeight: budH * 0.92,
      pWidth: budMaxR * 0.66,
      belly: budMaxR * 0.46 * bellyScale,
      tipCup: THREE.MathUtils.lerp(-budMaxR * (0.14 + cupDepth * 0.16), budMaxR * 0.26, openness),
      tiltRad: THREE.MathUtils.lerp(0.08, 1.02, openness),
      phase: Math.PI / baseCount,
      cBase: darkPetalBase,
      cMid: vividPetalMid,
      cTop: vividPetalTip,
    },
    // Whorl 2: Outer protective bracts/petals with darker base
    {
      count: baseCount + 2,
      radiusOffset: budMaxR * THREE.MathUtils.lerp(0.25, 0.34, openness),
      yOffset: 0.0,
      pHeight: budH * 0.78,
      pWidth: budMaxR * 0.54,
      belly: budMaxR * 0.48 * bellyScale,
      tipCup: THREE.MathUtils.lerp(-budMaxR * 0.04 * cupDepth, budMaxR * 0.32, openness),
      tiltRad: THREE.MathUtils.lerp(0.14, 1.32, openness),
      phase: 0.35,
      cBase: colStem,
      cMid: darkPetalBase,
      cTop: vividPetalMid,
    },
  ];

  for (const w of whorls) {
    for (let i = 0; i < w.count; i++) {
      const ang = (i / w.count) * Math.PI * 2 + w.phase + (rand() - 0.5) * 0.08;
      const petal = buildSculptedCuppedPetal(
        w.pHeight * (0.94 + rand() * 0.1),
        w.pWidth * (0.94 + rand() * 0.12),
        w.belly,
        w.tipCup,
        w.cBase,
        w.cMid,
        w.cTop,
        rand
      );
      petal.rotateX(w.tiltRad);
      petal.translate(0, w.yOffset, w.radiusOffset);
      petal.rotateY(ang);
      parts.push(petal);
    }
  }

  // 4. Outer Calyx Spines / Bristles embedded into the lower bud & receptacle
  const spineCount = Math.max(8, Math.round(14 * (0.5 + (el.thornDensity ?? 0.4))));
  for (let s = 0; s < spineCount; s++) {
    const ang = s * 2.39996323;
    const hFrac = (s / spineCount) * 0.5;
    // Start inside the bud surface so calyx spines never float!
    const rAtH = budMaxR * (0.24 + Math.sin(hFrac * Math.PI) * 0.32);
    const yAtH = budH * (0.04 + hFrac * THREE.MathUtils.lerp(0.58, 0.22, openness));
    const spLen = budMaxR * (0.28 + rand() * 0.22);

    const cone = new THREE.ConeGeometry(spLen * 0.16, spLen, 4, 1);
    cone.translate(0, spLen * 0.35, 0);
    const dir = new THREE.Vector3(
      Math.sin(ang) * THREE.MathUtils.lerp(0.75, 0.96, openness),
      THREE.MathUtils.lerp(0.65, 0.18, openness),
      Math.cos(ang) * THREE.MathUtils.lerp(0.75, 0.96, openness)
    ).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
    m.setPosition(Math.sin(ang) * rAtH, yAtH, Math.cos(ang) * rAtH);
    cone.applyMatrix4(m);
    const cStd = ensureStandardAttributes(cone);
    colorizeGeometryGradient(cStd, darkPetalBase, vividPetalTip, rand, 0.04);
    parts.push(cStd);
  }

  // 5. If petalOpenness > 0.20, add central 3D Stamen Filaments & Anthers!
  if (openness > 0.2) {
    const stamenCount = Math.max(6, Math.min(16, baseCount));
    for (let st = 0; st < stamenCount; st++) {
      const sAng = (st / stamenCount) * Math.PI * 2 + 0.2;
      const sSpread = budMaxR * (0.16 + openness * 0.34);
      const sH = budH * (0.48 + openness * 0.18 + (st % 2) * 0.12);
      const sPts = [
        new THREE.Vector3(0, budH * 0.12, 0),
        new THREE.Vector3(Math.cos(sAng) * sSpread * 0.6, budH * 0.42, Math.sin(sAng) * sSpread * 0.6),
        new THREE.Vector3(Math.cos(sAng) * sSpread, sH, Math.sin(sAng) * sSpread),
      ];
      parts.push(
        buildSmoothCurveTube(
          sPts,
          budMaxR * 0.032,
          budMaxR * 0.016,
          6,
          4,
          vividPetalMid,
          vividPetalTip,
          rand,
          0,
          0,
          false
        )
      );
      const tipPos = new THREE.Vector3(Math.cos(sAng) * sSpread, sH, Math.sin(sAng) * sSpread);
      const prevPos = new THREE.Vector3(Math.cos(sAng) * sSpread * 0.6, budH * 0.42, Math.sin(sAng) * sSpread * 0.6);
      const tipTan = tipPos.clone().sub(prevPos).normalize();
      const anther = new THREE.SphereGeometry(budMaxR * 0.046, 8, 8);
      anther.scale(0.8, 1.4, 0.8);
      const qA = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipTan);
      anther.applyQuaternion(qA);
      anther.translate(tipPos.x, tipPos.y, tipPos.z);
      const antherStd = ensureStandardAttributes(anther);
      colorizeGeometryGradient(antherStd, vividPetalTip, '#fef08a', rand, 0.03);
      parts.push(antherStd);
    }
  }

  return parts;
}

/**
 * Builds a 3D Radiating Composite / Starburst / Protea / Sunflower Head
 * ("radiating_floret_head" / "layered_petal_starburst")
 */
export function buildSculptedRadiatingFloretHead(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const headR = Math.max(0.42, scale * 1.08);
  const iridShift = THREE.MathUtils.clamp(el.iridescentShift ?? 0.45, 0, 1);
  const golden = 2.39996323;

  // 1. Welded Green Involucre Cup at (0,0,0)
  const recep = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -headR * 0.22),
      new THREE.Vector2(headR * 0.26, -headR * 0.08),
      new THREE.Vector2(headR * 0.56, headR * 0.06),
      new THREE.Vector2(headR * 0.48, headR * 0.16),
      new THREE.Vector2(0.001, headR * 0.18),
    ],
    12
  );
  const recepStd = ensureStandardAttributes(recep);
  colorizeGeometryGradient(recepStd, colStem, colMain, rand, 0.04);
  parts.push(recepStd);

  // 2. Central Domed Fibonacci Floret Disc
  const discCount = Math.max(18, Math.round(32 * Math.min(1.2, densityMult)));
  for (let d = 0; d < discCount; d++) {
    const u = (d + 0.5) / discCount;
    const r = Math.sqrt(u) * headR * 0.42;
    const ang = d * golden;
    const y = headR * 0.12 + Math.cos(u * Math.PI * 0.5) * headR * 0.18;
    const pos = new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
    const dir = new THREE.Vector3(Math.cos(ang) * 0.35, 1.0, Math.sin(ang) * 0.35).normalize();

    const { colCore, colOuter, colHighlight } = computeIridescentSpectrumColor(
      colFlower,
      colTip,
      colAccent,
      d,
      discCount,
      iridShift,
      dir
    );
    const tipParts = buildSynthesizedTipPrimitive(
      el.synthesizedTipPrimitive || 'iridescent_bubble',
      headR * 0.065 * (el.tipBubbleScale ?? 1.0),
      pos,
      dir,
      colCore,
      colOuter,
      colHighlight,
      densityMult,
      rand,
      el.petalOpenness ?? 0.72
    );
    parts.push(...tipParts);
  }

  // 3. Two Concentric Rings of Radiating Starburst Ray Petals
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.75, 0, 1);
  const rayPetals = Math.max(14, Math.min(36, Math.round((el.umbelRayCount || 24) * 0.5)));
  for (let ring = 0; ring < 2; ring++) {
    const count = rayPetals + ring * 4;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + ring * 0.14;
      const pLen = headR * (ring === 0 ? 0.82 : 0.98);
      const tilt =
        ring === 0
          ? THREE.MathUtils.lerp(0.12, 1.15, openness)
          : THREE.MathUtils.lerp(0.24, 1.40, openness);
      const ringRad = headR * (0.14 + openness * 0.18);
      const petal = buildCustomContouredLeaf(
        pLen,
        0.34,
        1,
        THREE.MathUtils.lerp(-0.18, 0.34, openness),
        ring === 0 ? colFlower : colMain,
        ring === 0 ? colAccent : colTip,
        rand
      );
      const m = new THREE.Matrix4()
        .makeTranslation(Math.cos(ang) * ringRad, headR * 0.08, Math.sin(ang) * ringRad)
        .multiply(new THREE.Matrix4().makeRotationY(ang))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      petal.applyMatrix4(m);
      parts.push(petal);
    }
  }

  return parts;
}

/**
 * Builds a 3D Hanging Bell / Lantern Raceme Cluster ("hanging_bell_cluster")
 */
export function buildSculptedHangingBellCluster(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const clusterR = Math.max(0.4, scale * 0.95);
  const bellCount = Math.max(5, Math.min(18, Math.round((el.umbelRayCount || 12) * 0.28)));
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.68, 0, 1);
  const golden = 2.39996323;

  // Welded node hub at (0,0,0)
  const hub = new THREE.IcosahedronGeometry(clusterR * 0.14, 1);
  const hubStd = ensureStandardAttributes(hub);
  colorizeGeometryGradient(hubStd, colStem, colMain, rand, 0.03);
  parts.push(hubStd);

  for (let b = 0; b < bellCount; b++) {
    const yaw = b * golden;
    const rank = b / bellCount;
    const reach = clusterR * (0.22 + openness * 0.22 + rank * (0.35 + openness * 0.35));
    const drop = clusterR * (0.28 + rank * 0.52);

    const p0 = new THREE.Vector3(0, 0, 0);
    const p1 = new THREE.Vector3(Math.cos(yaw) * reach * 0.65, clusterR * 0.18, Math.sin(yaw) * reach * 0.65);
    const p2 = new THREE.Vector3(Math.cos(yaw) * reach, -drop, Math.sin(yaw) * reach);

    parts.push(
      buildSmoothCurveTube([p0, p1, p2], clusterR * 0.025, clusterR * 0.012, 6, 4, colStem, colMain, rand, 0, 0, false)
    );

    const bellParts = buildSynthesizedTipPrimitive(
      'cupped_bell_calyx',
      clusterR * (0.18 - rank * 0.04) * (el.tipBubbleScale ?? 1.0),
      p2,
      new THREE.Vector3(Math.cos(yaw) * (0.08 + openness * 0.18), -1.0, Math.sin(yaw) * (0.08 + openness * 0.18)).normalize(),
      colMain,
      colFlower,
      colAccent || colTip,
      densityMult,
      rand,
      openness
    );
    parts.push(...bellParts);
  }

  return parts;
}

/**
 * Builds a Custom 3D Revolved Lathe Chalice / Pitcher / Pod ("procedural_lathe_head")
 * directly from the AI's 6-point `latheProfileRadii` array!
 */
export function buildSculptedProceduralLatheHead(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const cupH = Math.max(0.45, scale * 1.12);
  const cupMaxR = Math.max(0.32, scale * 0.78);
  const rawRadii =
    Array.isArray(el.latheProfileRadii) && el.latheProfileRadii.length >= 4
      ? el.latheProfileRadii
      : [0.22, 0.34, 0.52, 0.78, 1.0, 1.12];

  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.65, 0, 1);

  // Enforce a smooth concave flared chalice profile (prevent non-monotonic waist kinks from VLM bottle confusion)
  const monoControlPts: THREE.Vector2[] = [];
  let prevRNorm = 0.20;
  for (let i = 0; i < rawRadii.length; i++) {
    const t = i / (rawRadii.length - 1);
    const lipMult = Math.max(0.28, 1.0 + Math.pow(t, 1.25) * (openness - 0.65) * 0.75);
    const trumpetCurve = THREE.MathUtils.lerp(0.22, 1.08, Math.pow(t, 1.35));
    const aiVal = THREE.MathUtils.clamp(Number(rawRadii[i]) || trumpetCurve, 0.16, 1.32);
    const blended = THREE.MathUtils.lerp(trumpetCurve, aiVal, 0.28) * lipMult;
    const clampedR = Math.max(prevRNorm * (i === 0 ? 0.9 : 1.02), Math.min(1.36, blended));
    prevRNorm = clampedR;
    monoControlPts.push(new THREE.Vector2(cupMaxR * clampedR, t * cupH));
  }

  const chaliceSpline = new THREE.SplineCurve(monoControlPts);
  const smoothSteps = 14;
  const profilePts: THREE.Vector2[] = [new THREE.Vector2(0.001, -cupH * 0.14)];
  for (let s = 0; s <= smoothSteps; s++) {
    const pt = chaliceSpline.getPoint(s / smoothSteps);
    profilePts.push(new THREE.Vector2(Math.max(0.04, pt.x), pt.y));
  }
  // Inner lip return & deep concave bowl
  const topR = profilePts[profilePts.length - 1].x;
  profilePts.push(new THREE.Vector2(topR * 0.90, cupH * 0.94));
  profilePts.push(new THREE.Vector2(topR * 0.42, cupH * 0.54));
  profilePts.push(new THREE.Vector2(0.001, cupH * 0.42));

  const latheSegs = Math.max(36, Math.round(48 * Math.min(1.3, densityMult)));
  const lathe = new THREE.LatheGeometry(profilePts, latheSegs);
  const lPos = lathe.attributes.position as THREE.BufferAttribute;
  const lColors = new Float32Array(lPos.count * 3);
  const cNeckRidge = new THREE.Color(colStem).lerp(new THREE.Color('#ebe5d9'), 0.76);
  const cNeckGroove = new THREE.Color('#4a4039');
  const cMidCrimson = new THREE.Color(colMain);
  const cVividLip = new THREE.Color(colMain).lerp(new THREE.Color(colFlower), 0.45);
  const cGrooveRed = new THREE.Color(colFlower).multiplyScalar(0.55);
  const cTmp = new THREE.Color();
  const cDarkTmp = new THREE.Color();
  const fluteFreq = 28;

  for (let i = 0; i < lPos.count; i++) {
    const vx = lPos.getX(i);
    const vy = lPos.getY(i);
    const vz = lPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const u = THREE.MathUtils.clamp(vy / Math.max(0.05, cupH), 0, 1);
    const ribWave = Math.sin(ang * fluteFreq);
    const flute = 1 + ribWave * 0.082 * (0.28 + u * 0.72);
    lPos.setXYZ(i, vx * flute, vy, vz * flute);

    // Pale silver-ivory fluted base transitioning crisply into deep crimson trumpet lip
    if (u < 0.42) {
      cTmp.copy(cNeckRidge).lerp(cMidCrimson, Math.pow(u / 0.42, 1.35));
    } else {
      cTmp.copy(cMidCrimson).lerp(cVividLip, Math.pow((u - 0.42) / 0.58, 0.8));
    }
    const grooveMask = Math.max(0, -ribWave);
    cDarkTmp.copy(cNeckGroove).lerp(cGrooveRed, Math.min(1, u * 1.4));
    cTmp.lerp(cDarkTmp, grooveMask * (u < 0.55 ? 0.58 : 0.34));

    const radCur = Math.hypot(vx, vz);
    const isInnerFloor = u > 0.38 && u < 0.80 && radCur < topR * 0.66;
    if (isInnerFloor) {
      cTmp.lerp(cVividLip, 0.78);
    }
    lColors[i * 3] = cTmp.r;
    lColors[i * 3 + 1] = cTmp.g;
    lColors[i * 3 + 2] = cTmp.b;
  }
  lathe.setAttribute('color', new THREE.BufferAttribute(lColors, 3));
  lathe.computeVertexNormals();
  const latheStd = ensureStandardAttributes(lathe);
  parts.push(latheStd);

  // Outer sculpted cupped crimson petals around 360 deg of the flared chalice rim
  const rimPetalCount = Math.max(14, Math.min(20, Math.round(16 * Math.min(1.25, densityMult))));
  const rimGolden = 2.39996323;
  for (let p = 0; p < rimPetalCount; p++) {
    const yaw = (p / rimPetalCount) * Math.PI * 2 + (rand() - 0.5) * 0.03;
    const pLen = Math.max(cupH * 0.25, topR * (0.30 + openness * 0.12));
    const pWidth = pLen * 0.82;
    const petal = buildSculptedCuppedPetal(
      pLen,
      pWidth,
      pLen * 0.32,
      -pLen * 0.10,
      colFlower,
      colMain,
      colMain,
      rand
    );
    const lipRad = topR * 0.91;
    const tilt = THREE.MathUtils.lerp(0.55, 1.02, openness);
    const m = new THREE.Matrix4()
      .makeTranslation(Math.cos(yaw) * lipRad, cupH * 0.88, Math.sin(yaw) * lipRad)
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5 - yaw))
      .multiply(new THREE.Matrix4().makeRotationX(tilt));
    petal.applyMatrix4(m);
    parts.push(petal);
  }

  // Outer curved golden-yellow filament fountain rays flaring upward & gracefully outward
  const goldenCount = Math.max(36, Math.min(52, Math.round(44 * Math.min(1.2, densityMult))));
  const allowSmallTipDroplet =
    el.synthesizedTipPrimitive &&
    el.synthesizedTipPrimitive !== 'none' &&
    el.synthesizedTipPrimitive !== 'lanceolate_blade' &&
    el.synthesizedTipPrimitive !== 'micro_floret_star';
  for (let s = 0; s < goldenCount; s++) {
    const ang = (s / goldenCount) * Math.PI * 2 + (s % 2) * 0.065;
    const rayLen = Math.max(cupH * 0.34, topR * (0.40 + openness * 0.12)) * (0.86 + (s % 3) * 0.09);
    const rayWidth = rayLen * 0.115;
    const goldenBlade = buildSculptedCuppedPetal(
      rayLen,
      rayWidth,
      rayLen * 0.18,
      rayLen * 0.10,
      colMain,
      colTip,
      colTip,
      rand
    );
    const ringRad = topR * (s % 2 === 0 ? 0.78 : 0.70);
    const rayTilt = THREE.MathUtils.lerp(0.32, 0.56, openness) + (s % 2 === 0 ? 0.08 : -0.06);
    const mRay = new THREE.Matrix4()
      .makeTranslation(Math.cos(ang) * ringRad, cupH * 0.83, Math.sin(ang) * ringRad)
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5 - ang))
      .multiply(new THREE.Matrix4().makeRotationX(rayTilt));
    goldenBlade.applyMatrix4(mRay);
    parts.push(goldenBlade);

    if (allowSmallTipDroplet && s % 3 === 0) {
      const tipRadius = ringRad + Math.sin(rayTilt) * rayLen * 0.92;
      const tipY = cupH * 0.83 + Math.cos(rayTilt) * rayLen * 0.90;
      const tipParts = buildSynthesizedTipPrimitive(
        el.synthesizedTipPrimitive!,
        cupMaxR * 0.022 * (el.tipBubbleScale ?? 1.0),
        new THREE.Vector3(Math.cos(ang) * tipRadius, tipY, Math.sin(ang) * tipRadius),
        new THREE.Vector3(Math.cos(ang) * 0.35, 1.0, Math.sin(ang) * 0.35).normalize(),
        colTip,
        colAccent,
        colTip,
        densityMult,
        rand,
        openness
      );
      parts.push(...tipParts);
    }
  }

  // Dense inner crimson ring of pointed upright crown bracts + warm burgundy heart dome
  const innerCount = Math.max(20, Math.min(30, Math.round(24 * Math.min(1.2, densityMult))));
  for (let i = 0; i < innerCount; i++) {
    const ang = i * rimGolden;
    const ringFrac = 0.24 + (i / Math.max(1, innerCount - 1)) * 0.36;
    const innerR = topR * ringFrac;
    const bractLen = Math.max(cupH * 0.25, topR * 0.33) * (1.02 - ringFrac * 0.28);
    const bract = buildSculptedCuppedPetal(
      bractLen,
      bractLen * 0.22,
      bractLen * 0.12,
      -bractLen * 0.10,
      colFlower,
      colMain,
      colMain,
      rand
    );
    const mIn = new THREE.Matrix4()
      .makeTranslation(Math.cos(ang) * innerR, cupH * 0.66, Math.sin(ang) * innerR)
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.5 - ang))
      .multiply(new THREE.Matrix4().makeRotationX(0.08 + ringFrac * 0.26));
    bract.applyMatrix4(mIn);
    parts.push(bract);
  }

  const coreDome = new THREE.SphereGeometry(topR * 0.25, 14, 10);
  coreDome.scale(1.0, 0.48, 1.0);
  coreDome.translate(0, cupH * 0.64, 0);
  const coreStd = ensureStandardAttributes(coreDome);
  colorizeGeometryGradient(coreStd, colFlower, colTip, rand, 0.05);
  parts.push(coreStd);

  return parts;
}

/**
 * 20. IMPERIAL LOTUS / MAGNOLIA COROLLA CROWN WITH SEED TORUS ("lotus_magnolia_corolla_crown")
 */
export function buildLotusMagnoliaCorollaCrown(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  // Respect user's petalOpenness slider smoothly from 0 (closed lotus bud) to 1 (wide open bloom)
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.82, 0, 1);
  const openEl: CustomBotanicalElement = {
    ...el,
    cupDepth: el.cupDepth ?? 0.25,
    petalOpenness: openness,
    lobeCount: Math.max(6, el.lobeCount || 10),
  };
  const parts = buildSculptedFlowerCorollaOrBud(
    openEl,
    scale * 1.12,
    colStem,
    colMain,
    colTip,
    colFlower,
    densityMult,
    rand
  );

  // Add the iconic Sacred Lotus central flat-topped obconical seed-pod receptacle torus + embedded seeds
  const podScale = THREE.MathUtils.lerp(0.55, 1.0, openness);
  const podH = scale * 0.42 * podScale;
  const podTopR = scale * 0.28 * podScale;
  const seedTorus = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(podTopR * 0.45, podH * 0.35),
      new THREE.Vector2(podTopR * 0.92, podH * 0.88),
      new THREE.Vector2(podTopR, podH * 0.98),
      new THREE.Vector2(0.001, podH),
    ],
    12
  );
  const stStd = ensureStandardAttributes(seedTorus);
  colorizeGeometryGradient(stStd, colStem, colAccent || '#facc15', rand, 0.03);
  parts.push(stStd);

  // 9 Embedded Golden Lotus Seeds protruding from the flat top of the receptacle
  const golden = 2.39996323;
  for (let s = 0; s < 9; s++) {
    const r = s === 0 ? 0 : Math.sqrt(s / 9) * podTopR * 0.72;
    const ang = s * golden;
    const seed = new THREE.IcosahedronGeometry(podTopR * 0.16, 1);
    seed.scale(0.85, 1.35, 0.85);
    seed.translate(Math.cos(ang) * r, podH * 1.02, Math.sin(ang) * r);
    const sStd = ensureStandardAttributes(seed);
    colorizeGeometryGradient(sStd, colAccent || '#facc15', '#fef08a', rand, 0.02);
    parts.push(sStd);
  }

  return parts;
}

/**
 * 21. PASSIONFLOWER RADIAL FILAMENT CORONA ("passionflower_filament_corona")
 */
export function buildPassionflowerFilamentCorona(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const rad = Math.max(0.35, scale * 0.85);

  // 1. Welded Calyx Cup
  const calyx = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -rad * 0.18),
      new THREE.Vector2(rad * 0.25, 0),
      new THREE.Vector2(rad * 0.38, rad * 0.14),
      new THREE.Vector2(0.001, rad * 0.18),
    ],
    10
  );
  const calStd = ensureStandardAttributes(calyx);
  colorizeGeometryGradient(calStd, colStem, colMain, rand, 0.03);
  parts.push(calStd);

  // 2. Perianth Sepals & Petals (open from closed bud at 0 to reflexed starburst at 1)
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.78, 0, 1);
  const petalCount = Math.max(6, Math.min(14, el.lobeCount ? Math.round(el.lobeCount * 1.25) : 10));
  const petalTiltBase = THREE.MathUtils.lerp(0.12, 1.32, openness);
  const petalTipCup = THREE.MathUtils.lerp(-rad * 0.24, rad * 0.14, openness);
  for (let p = 0; p < petalCount; p++) {
    const pAng = (p / petalCount) * Math.PI * 2;
    const petal = buildSculptedCuppedPetal(
      rad * 0.95,
      rad * 0.36,
      rad * 0.18 * THREE.MathUtils.lerp(1.1, 0.65, openness),
      petalTipCup,
      colMain,
      p % 2 === 0 ? colTip : colFlower,
      colTip,
      rand
    );
    const mP = new THREE.Matrix4()
      .makeTranslation(0, rad * 0.1, 0)
      .multiply(new THREE.Matrix4().makeRotationY(pAng))
      .multiply(new THREE.Matrix4().makeRotationX(petalTiltBase + (p % 2) * 0.1 * openness));
    petal.applyMatrix4(mP);
    parts.push(petal);
  }

  // 3. Radial Halo Corona of Wavy Filaments
  const coronaRays = Math.max(20, Math.round(32 * Math.min(1.3, densityMult)));
  for (let c = 0; c < coronaRays; c++) {
    const cAng = (c / coronaRays) * Math.PI * 2;
    const rLen = rad * (0.68 + (c % 2) * 0.16);
    const horizSpread = THREE.MathUtils.lerp(0.24, 1.04, openness);
    const midY = rad * THREE.MathUtils.lerp(0.55, 0.25, openness);
    const tipY = rad * THREE.MathUtils.lerp(0.76, 0.16, openness);
    const pts = [
      new THREE.Vector3(Math.cos(cAng) * rad * 0.12, rad * 0.15, Math.sin(cAng) * rad * 0.12),
      new THREE.Vector3(Math.cos(cAng) * rLen * 0.55 * horizSpread, midY, Math.sin(cAng) * rLen * 0.55 * horizSpread),
      new THREE.Vector3(Math.cos(cAng) * rLen * horizSpread, tipY, Math.sin(cAng) * rLen * horizSpread),
    ];
    parts.push(
      buildSmoothCurveTube(pts, rad * 0.022, rad * 0.008, 6, 4, colFlower, colAccent, rand, 0, 0, true)
    );
  }

  // 4. Central Elevated Androgynophore Column + Ovary Globe + 3 Stigmas
  const colH = rad * 0.58;
  parts.push(
    buildSmoothCurveTube(
      [new THREE.Vector3(0, rad * 0.1, 0), new THREE.Vector3(0, colH, 0)],
      rad * 0.065,
      rad * 0.045,
      5,
      6,
      colStem,
      colAccent,
      rand,
      0,
      0,
      false
    )
  );
  const ovary = new THREE.IcosahedronGeometry(rad * 0.15, 1);
  ovary.scale(0.9, 1.25, 0.9);
  ovary.translate(0, colH, 0);
  const ovStd = ensureStandardAttributes(ovary);
  colorizeGeometryGradient(ovStd, colMain, colAccent, rand, 0.03);
  parts.push(ovStd);

  for (let s = 0; s < 3; s++) {
    const sAng = (s / 3) * Math.PI * 2;
    const stPts = [
      new THREE.Vector3(0, colH + rad * 0.1, 0),
      new THREE.Vector3(Math.cos(sAng) * rad * 0.28, colH + rad * 0.24, Math.sin(sAng) * rad * 0.28),
    ];
    parts.push(
      buildSmoothCurveTube(stPts, rad * 0.028, rad * 0.055, 5, 5, colFlower, colAccent, rand, 0, 0, false)
    );
  }

  return parts;
}

/**
 * 22. HELICONIA / BIRD OF PARADISE KEEL BRACT CANDELABRA ("heliconia_bract_candelabra")
 * True pendulous cascading Heliconia rostrata: arching top peduncle + descending distichous
 * zigzag rachis + 7-9 boat-shaped (cymbiform) scarlet keel bracts with golden-yellow tips & lip margins.
 */
export function buildHeliconiaBractCandelabra(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const bractCount = Math.max(6, Math.min(10, Math.round((el.padLayers || 7) * 1.15)));
  const totalDrop = scale * 1.38;
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.68, 0.15, 1);

  // 1. Arching Peduncle Hook at the top of the herbaceous stem + Pendulous Zigzag Rachis
  const rachisPts: THREE.Vector3[] = [
    new THREE.Vector3(0, -scale * 0.08, 0),
    new THREE.Vector3(scale * 0.06, scale * 0.18, 0),
    new THREE.Vector3(scale * 0.18, scale * 0.22, 0),
  ];
  const bractNodes: { pos: THREE.Vector3; side: number; u: number }[] = [];

  for (let b = 0; b < bractCount; b++) {
    const u = b / Math.max(1, bractCount - 1);
    const side = b % 2 === 0 ? 1 : -1;
    const zigAmp = scale * THREE.MathUtils.lerp(0.13, 0.06, u);
    const yPos = scale * 0.14 - u * totalDrop;
    const nodePos = new THREE.Vector3(scale * 0.18 + side * zigAmp, yPos, (b % 2 === 0 ? 1 : -1) * scale * 0.015);
    rachisPts.push(nodePos);
    bractNodes.push({ pos: nodePos, side, u });
  }

  parts.push(
    buildSmoothCurveTube(
      rachisPts,
      scale * 0.058,
      scale * 0.024,
      bractCount * 4,
      7,
      colMain,
      colTip,
      rand,
      2,
      0.04,
      true
    )
  );

  // Helper: Boat-shaped (cymbiform) folded keel bract with scarlet base/body and golden-yellow margin/beak
  const buildCymbiformBoatBract = (
    bractLen: number,
    keelDepth: number,
    wallWidth: number
  ): THREE.BufferGeometry => {
    const segL = 10;
    const profPts = 5; // 0: left lip, 1: left wall, 2: bottom keel ridge, 3: right wall, 4: right lip
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const cScarlet = new THREE.Color(colMain || '#dc2626');
    const cCrimsonBase = cScarlet.clone().multiplyScalar(0.75);
    const cGoldTip = new THREE.Color(colTip || '#facc15');
    const cLimeEdge = new THREE.Color(colAccent || '#84cc16');

    for (let i = 0; i <= segL; i++) {
      const t = i / segL; // 0 = rachis attachment, 1 = pointed beak tip
      // Boat envelope: swells at t=0.28, tapers to a sharp beak at t=1.0
      const env = Math.sin(Math.pow(t, 0.62) * Math.PI);
      const localX = t * bractLen;
      // Slight upward curve toward the beak tip
      const archY = Math.sin(t * Math.PI) * keelDepth * 0.25 + t * t * keelDepth * 0.35;
      const d = keelDepth * env;
      const w = wallWidth * env;

      const crossProfile: [number, number, number][] = [
        [localX, archY + d * 0.48, -w], // 0: left upper lip
        [localX, archY + d * 0.05, -w * 0.72], // 1: left flank
        [localX, archY - d * 0.58, 0], // 2: sharp lower V-keel
        [localX, archY + d * 0.05, w * 0.72], // 3: right flank
        [localX, archY + d * 0.48, w], // 4: right upper lip
      ];

      for (let p = 0; p < profPts; p++) {
        const [px, py, pz] = crossProfile[p];
        positions.push(px, py, pz);
        uvs.push(t, p / (profPts - 1));

        // Color distribution: deep scarlet at base/keel, golden-yellow along upper lips and distal beak (t > 0.72)
        const isLip = p === 0 || p === profPts - 1;
        let vCol = cCrimsonBase.clone().lerp(cScarlet, Math.min(1, t * 1.4));
        const goldMix = THREE.MathUtils.smoothstep(t, 0.64, 0.92);
        if (isLip) {
          vCol.lerp(cGoldTip, 0.75);
          if (t > 0.7) vCol.lerp(cLimeEdge, 0.35);
        } else if (goldMix > 0) {
          vCol.lerp(cGoldTip, goldMix * 0.92);
          if (t > 0.85) vCol.lerp(cLimeEdge, (t - 0.85) * 2.2);
        }
        colors.push(vCol.r, vCol.g, vCol.b);
      }
    }

    for (let i = 0; i < segL; i++) {
      for (let p = 0; p < profPts - 1; p++) {
        const a = i * profPts + p;
        const b = (i + 1) * profPts + p;
        const c = (i + 1) * profPts + (p + 1);
        const d = i * profPts + (p + 1);
        indices.push(a, b, d, b, c, d);
        // Backface so the inside of the boat trough is also solid
        indices.push(a, d, b, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const nonIdx = geo.toNonIndexed();
    geo.dispose();
    nonIdx.computeVertexNormals();
    return ensureStandardAttributes(nonIdx);
  };

  // 2. Place alternating left/right boat bracts & emerging tubular florets along the hanging rachis
  for (let b = 0; b < bractNodes.length; b++) {
    const { pos, side, u } = bractNodes[b];
    // Upper bracts are longer, lower terminal bracts taper down
    const bLen = scale * THREE.MathUtils.lerp(0.68, 0.34, u) * (0.85 + openness * 0.25);
    const keelD = bLen * 0.26;
    const wallW = bLen * 0.14;

    const bractGeo = buildCymbiformBoatBract(bLen, keelD, wallW);
    // Point outward to left (-X) or right (+X) and angle slightly downward like Lobster-Claw Heliconia
    const downTilt = THREE.MathUtils.lerp(-0.18, -0.46, openness) - u * 0.15;
    if (side < 0) {
      bractGeo.scale(-1, 1, 1);
      // Flip normals after negative X scale
      const posAttr = bractGeo.attributes.position;
      for (let i = 0; i < posAttr.count; i += 3) {
        const x1 = posAttr.getX(i + 1), y1 = posAttr.getY(i + 1), z1 = posAttr.getZ(i + 1);
        const x2 = posAttr.getX(i + 2), y2 = posAttr.getY(i + 2), z2 = posAttr.getZ(i + 2);
        posAttr.setXYZ(i + 1, x2, y2, z2);
        posAttr.setXYZ(i + 2, x1, y1, z1);
      }
      bractGeo.computeVertexNormals();
    }
    bractGeo.rotateZ(side * downTilt);
    bractGeo.rotateY(side * ((b % 3) - 1) * 0.08);
    bractGeo.translate(pos.x, pos.y, pos.z);
    parts.push(bractGeo);

    // 2 Tubular Yellow/Green Nectar Florets peeking out of the upper boat trough
    for (let f = 0; f < 2; f++) {
      const fDist = bLen * (0.32 + f * 0.22);
      const fH = bLen * (0.24 - f * 0.04);
      const fPts = [
        new THREE.Vector3(pos.x + side * fDist * 0.75, pos.y + fDist * Math.sin(downTilt) * 0.5, pos.z),
        new THREE.Vector3(
          pos.x + side * (fDist + fH * 0.45),
          pos.y + fDist * Math.sin(downTilt) * 0.5 + fH * 0.75,
          pos.z + (f === 0 ? 1 : -1) * wallW * 0.25
        ),
      ];
      parts.push(
        buildSmoothCurveTube(fPts, wallW * 0.24, wallW * 0.08, 5, 5, colTip, colAccent, rand, 0, 0, true)
      );
    }
  }

  return parts;
}

/**
 * 25. CONICAL FLORAL SPIKE / DENSE BRACT RACEME ("conical_floral_spike")
 */
export function buildConicalFloralSpike(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.58, 0, 1);
  const golden = 2.39996323;

  // Blooming Agave panicle umbel cluster (golden-yellow flat-domed blossom pom-poms at the end of candelabra arms)
  if (el.synthesizedBasalFoliage === 'spiny_succulent_claws') {
    const corymbR = scale * 0.92;
    const corymbH = scale * 0.58;
    const pedicelColor = colStem || '#4f6234';
    const floretCount = Math.max(24, Math.min(42, Math.round(30 * Math.min(1.2, densityMult))));
    parts.push(
      buildSmoothCurveTube(
        [new THREE.Vector3(0, -corymbH * 0.12, 0), new THREE.Vector3(0, corymbH * 0.55, 0)],
        corymbR * 0.14,
        corymbR * 0.08,
        6,
        6,
        pedicelColor,
        colFlower,
        rand,
        0,
        0,
        true
      )
    );
    for (let i = 0; i < floretCount; i++) {
      const u = i / Math.max(1, floretCount - 1);
      const rad = Math.sqrt(u) * corymbR * 0.86;
      const yaw = i * golden;
      const domeY = corymbH * (0.48 + (1 - u) * 0.42);
      const flLen = corymbR * (0.28 + (1 - u * 0.4) * 0.14);
      const floret = buildSculptedCuppedPetal(
        flLen,
        flLen * 0.64,
        flLen * 0.22,
        flLen * 0.12,
        colFlower,
        colAccent,
        i % 2 === 0 ? colAccent : colFlower,
        rand
      );
      const tilt = THREE.MathUtils.lerp(0.18, 0.72, u) + (openness - 0.5) * 0.2;
      const m = new THREE.Matrix4()
        .makeTranslation(Math.cos(yaw) * rad, domeY, Math.sin(yaw) * rad)
        .multiply(new THREE.Matrix4().makeRotationY(yaw))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      floret.applyMatrix4(m);
      parts.push(floret);
    }
    return parts;
  }

  const layers = Math.max(8, Math.min(16, Math.round((el.padLayers || 10) * 1.25)));
  const spikeH = scale * 1.65;
  const maxR = scale * 0.48;

  // Solid central floral rachis core so zero gaps show through between overlapping scales
  parts.push(
    buildSmoothCurveTube(
      [new THREE.Vector3(0, -spikeH * 0.08, 0), new THREE.Vector3(0, spikeH * 0.96, 0)],
      maxR * 0.34,
      maxR * 0.06,
      12,
      8,
      colStem,
      colFlower,
      rand,
      4,
      0.06,
      true
    )
  );

  // Dense two-zone Kniphofia / Torch-Lily architecture:
  // Lower 46%: tightly shingled cream/gold broader scales drooping slightly outward/downward like a pineapple bulb
  // Upper 54%: tightly packed fiery orange/crimson tubular florets pointing upward into a blazing conical spire!
  const totalFlorets = Math.max(52, Math.round(layers * 6.5 * Math.min(1.25, densityMult)));
  for (let i = 0; i < totalFlorets; i++) {
    const t = i / Math.max(1, totalFlorets - 1);
    const y = t * spikeH * 0.96;
    const yaw = i * golden;
    const isLowerScaleZone = t < 0.46;

    if (isLowerScaleZone) {
      // Broad overlapping cream/pale-gold imbricated scales forming a plump rounded lower bulb
      const zoneT = t / 0.46;
      const bulbEnv = Math.sin(zoneT * Math.PI * 0.85 + 0.25);
      const bLen = maxR * (0.42 + bulbEnv * 0.48);
      const bWidth = bLen * 0.78;
      // Slightly downward-outward shingled pitch
      const tilt = THREE.MathUtils.lerp(1.35, 1.85, 1 - zoneT) + (openness - 0.5) * 0.25;
      const bract = buildSculptedCuppedPetal(
        bLen,
        bWidth,
        bLen * 0.28,
        -bLen * 0.14,
        colTip,
        colMain,
        colTip,
        rand
      );
      const radOffset = maxR * (0.14 + bulbEnv * 0.16);
      const m = new THREE.Matrix4()
        .makeTranslation(Math.cos(yaw) * radOffset, y, Math.sin(yaw) * radOffset)
        .multiply(new THREE.Matrix4().makeRotationY(yaw))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      bract.applyMatrix4(m);
      parts.push(bract);
    } else {
      // Narrower fiery orange/scarlet tubular florets flaring outward-upward and tapering to a sharp flame tip
      const zoneT = (t - 0.46) / 0.54;
      const coneEnv = Math.pow(1 - zoneT, 0.72);
      const fLen = maxR * (0.28 + coneEnv * 0.78);
      const fWidth = fLen * 0.36;
      const tilt = THREE.MathUtils.lerp(0.95, 0.16, zoneT) + (openness - 0.5) * 0.18;
      const floret = buildSculptedCuppedPetal(
        fLen,
        fWidth,
        fLen * 0.22,
        fLen * 0.12,
        colFlower,
        colAccent,
        zoneT > 0.6 ? colAccent : colFlower,
        rand
      );
      const radOffset = maxR * (0.04 + coneEnv * 0.18);
      const m = new THREE.Matrix4()
        .makeTranslation(Math.cos(yaw) * radOffset, y, Math.sin(yaw) * radOffset)
        .multiply(new THREE.Matrix4().makeRotationY(yaw))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      floret.applyMatrix4(m);
      parts.push(floret);
    }
  }
  return parts;
}

/**
 * 28. SPOTTED ORCHID / LABELLUM COROLLA WITH CURLING TENDRILS ("spotted_orchid_labellum_corolla")
 * Fully cohesive anatomical Phalaenopsis / Cattleya orchid:
 *  - Calyx receptacle cup that wraps cleanly over the pedicel tip.
 *  - Dorsal sepal (top center) + 2 lower lateral sepals + 2 broad lateral wing petals (butterfly wings).
 *  - Cupped labellum pouch (lower lip) with lateral throat lobes flanking the central column.
 *  - Central gynostemium column arising directly from the receptacle base (0,0,0) with anther cap & callus crest.
 *  - Curling labellum tendrils (cirrhi) originating seamlessly from the apex of the lip midlobe (0 mid-air floating!).
 */
export function buildSpottedOrchidLabellumCorolla(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.88, 0.65, 1.0);
  // Real botanical orchid blooms are delicate (~18-35cm across), never 4.8-meter giant sheets!
  const rad = THREE.MathUtils.clamp(scale * 0.95, 0.14, 0.38);

  // 1. Welded Calyx Receptacle Cup & Hub at (0,0,0) wrapping the incoming pedicel tip
  const recep = new THREE.CylinderGeometry(rad * 0.12, rad * 0.06, rad * 0.18, 10, 1);
  recep.translate(0, -rad * 0.08, -rad * 0.04);
  const rStd = ensureStandardAttributes(recep);
  colorizeGeometryGradient(rStd, colStem, colMain, rand, 0.04);
  parts.push(rStd);

  const hub = new THREE.SphereGeometry(rad * 0.11, 10, 8);
  hub.scale(1.0, 0.75, 1.0);
  const hubStd = ensureStandardAttributes(hub);
  colorizeGeometryGradient(hubStd, colStem, colMain, rand, 0.03);
  parts.push(hubStd);

  // Helper: Generates an organic rounded orchid tepal (smooth obovate blade with soft rounded apex and gentle cupping)
  const buildOrchidTepal = (
    pLen: number,
    pWidth: number,
    isWing: boolean,
    c0: string,
    c1: string,
    c2: string
  ): THREE.BufferGeometry => {
    const rows = 12;
    const cols = 8;
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const colorBase = new THREE.Color(c0);
    const colorMid = new THREE.Color(c1);
    const colorTip = new THREE.Color(c2);
    const tmpC = new THREE.Color();

    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      // Orchid profile: narrow base at v=0, wide rounded belly, soft rounded apex converging cleanly to 0 (never a sharp needle/horn!)
      const wProfile =
        v === 0
          ? 0.12
          : isWing
          ? Math.sin(Math.pow(v, 0.52) * Math.PI) * (1.12 + 0.18 * Math.sin(v * Math.PI)) * (1.0 - Math.pow(v, 3.8))
          : Math.sin(Math.pow(v, 0.65) * Math.PI) * (1.0 - Math.pow(v, 3.2));
      const halfW = pWidth * 0.5 * Math.max(0.01, wProfile);
      const y = v * pLen;
      // Gentle 3D cupping forward into +Z
      const bellyZ = Math.sin(v * Math.PI) * (isWing ? pLen * 0.14 : pLen * 0.10);
      const tipZ = isWing ? -Math.pow(v, 2.0) * pLen * 0.04 : Math.pow(v, 1.6) * pLen * 0.05;
      const centerZ = bellyZ + tipZ;

      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const s = (u - 0.5) * 2; // -1 .. +1
        // Wavy delicate petal ruffle along lateral margins
        const ruffle = Math.abs(s) > 0.4 ? Math.sin(v * 10 + s * 3) * halfW * 0.06 : 0;
        const x = s * halfW + ruffle;
        const transverseCup = -Math.pow(s, 2) * halfW * (isWing ? 0.32 : 0.22);
        positions.push(x, y, centerZ + transverseCup);
        uvs.push(u, v);

        if (v < 0.38) {
          tmpC.copy(colorBase).lerp(colorMid, v / 0.38);
        } else {
          tmpC.copy(colorMid).lerp(colorTip, (v - 0.38) / 0.62);
        }
        if (Math.abs(s) > 0.65) tmpC.lerp(colorTip, 0.25);
        const jit = (rand() - 0.5) * 0.015;
        colors.push(
          THREE.MathUtils.clamp(tmpC.r + jit, 0, 1),
          THREE.MathUtils.clamp(tmpC.g + jit, 0, 1),
          THREE.MathUtils.clamp(tmpC.b + jit, 0, 1)
        );
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c;
        const b = a + 1;
        const d = (r + 1) * (cols + 1) + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return ensureStandardAttributes(geo);
  };

  // 2. Dorsal Sepal (top 12 o'clock)
  const dorsal = buildOrchidTepal(rad * 1.05, rad * 0.48, false, colMain, colTip, colTip);
  dorsal.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.14 * openness));
  parts.push(dorsal);

  // 3. Two Lower Lateral Sepals (at 4:30 and 7:30 o'clock)
  for (const side of [-1, 1]) {
    const latSep = buildOrchidTepal(rad * 0.98, rad * 0.44, false, colMain, colTip, colTip);
    const m = new THREE.Matrix4()
      .makeRotationZ(side * 2.24)
      .multiply(new THREE.Matrix4().makeRotationX(0.12 * openness));
    latSep.applyMatrix4(m);
    parts.push(latSep);
  }

  // 4. Two Lateral Wing Petals (prominent butterfly petals at 2 and 10 o'clock)
  for (const side of [-1, 1]) {
    const wing = buildOrchidTepal(rad * 1.12, rad * 0.72, true, colMain, colFlower, colTip);
    const m = new THREE.Matrix4()
      .makeRotationZ(side * 1.16)
      .multiply(new THREE.Matrix4().makeRotationX(0.14 * openness));
    wing.applyMatrix4(m);
    parts.push(wing);
  }

  // 5. Orchid Labellum (Lower Lip at 6 o'clock)
  const lipLen = rad * 0.82;
  const lipWidth = rad * 0.54;
  const lipMidlobe = buildOrchidTepal(lipLen, lipWidth, false, colFlower, colAccent, colTip);
  const lipRotX = 1.35 * openness;
  const mLab = new THREE.Matrix4()
    .makeRotationZ(Math.PI)
    .multiply(new THREE.Matrix4().makeRotationX(lipRotX));
  lipMidlobe.applyMatrix4(mLab);
  parts.push(lipMidlobe);

  // Two erect lateral throat lobes flanking the column
  for (const side of [-1, 1]) {
    const sideLobe = buildOrchidTepal(rad * 0.36, rad * 0.22, false, colAccent, colFlower, colTip);
    const mSide = new THREE.Matrix4()
      .makeTranslation(side * rad * 0.065, rad * 0.02, -rad * 0.05)
      .multiply(new THREE.Matrix4().makeRotationZ(side * 0.45))
      .multiply(new THREE.Matrix4().makeRotationX(-0.35));
    sideLobe.applyMatrix4(mSide);
    parts.push(sideLobe);
  }

  // 6. Central Gynostemium Column arising directly from (0,0,0) inside the receptacle
  const colP0 = new THREE.Vector3(0, 0, 0);
  const colP1 = new THREE.Vector3(0, rad * 0.12, -rad * 0.06);
  const colP2 = new THREE.Vector3(0, rad * 0.20, -rad * 0.14);
  const colP3 = new THREE.Vector3(0, rad * 0.24, -rad * 0.20);
  parts.push(
    buildSmoothCurveTube(
      [colP0, colP1, colP2, colP3],
      rad * 0.065,
      rad * 0.038,
      8,
      7,
      colStem,
      '#fef08a',
      rand,
      0,
      0,
      true
    )
  );

  // Golden Anther Cap attached directly onto column apex (colP3)
  const antherCap = new THREE.SphereGeometry(rad * 0.046, 10, 8);
  antherCap.scale(1.0, 0.72, 1.15);
  antherCap.translate(colP3.x, colP3.y + rad * 0.008, colP3.z - rad * 0.008);
  const acStd = ensureStandardAttributes(antherCap);
  colorizeGeometryGradient(acStd, colAccent || '#f59e0b', '#fde047', rand, 0.02);
  parts.push(acStd);

  // Golden Callus Crest nodules nestled firmly on the lip base flanking the column
  for (const side of [-1, 1]) {
    const nodule = new THREE.SphereGeometry(rad * 0.032, 8, 8);
    nodule.scale(1.1, 0.8, 1.0);
    nodule.translate(side * rad * 0.032, -rad * 0.04, -rad * 0.065);
    const nStd = ensureStandardAttributes(nodule);
    colorizeGeometryGradient(nStd, '#f59e0b', '#fde047', rand, 0.02);
    parts.push(nStd);
  }

  // 7. Delicate Curling Labellum Whiskers (Cirrhi) emerging seamlessly from the lip apex (0 mid-air floating!)
  const lipTip = new THREE.Vector3(0, -lipLen * Math.cos(lipRotX), -lipLen * Math.sin(lipRotX));
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [
      lipTip.clone(),
      lipTip.clone().add(new THREE.Vector3(side * rad * 0.08, -rad * 0.04, -rad * 0.06)),
      lipTip.clone().add(new THREE.Vector3(side * rad * 0.18, -rad * 0.02, -rad * 0.12)),
      lipTip.clone().add(new THREE.Vector3(side * rad * 0.24, rad * 0.04, -rad * 0.10)),
      lipTip.clone().add(new THREE.Vector3(side * rad * 0.18, rad * 0.08, -rad * 0.04)),
    ];
    parts.push(
      buildSmoothCurveTube(
        pts,
        rad * 0.016,
        rad * 0.004,
        8,
        Math.max(4, Math.round(5 * densityMult)),
        colAccent,
        colFlower,
        rand,
        0,
        0,
        true
      )
    );
  }

  return parts;
}

/**
 * 29. GIANT ARUM PLEATED SPATHE & SPADIX ("giant_arum_spathe_spadix")
 */
export function buildGiantArumSpatheSpadix(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.72, 0, 1);
  const spatheH = scale * 1.15;
  const spatheR = scale * THREE.MathUtils.lerp(0.32, 0.92, openness);

  // Fluted Bell Spathe Lathe with dramatic wavy rim folds
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -spatheH * 0.08),
    new THREE.Vector2(spatheR * 0.24, spatheH * 0.12),
    new THREE.Vector2(spatheR * 0.38, spatheH * 0.42),
    new THREE.Vector2(spatheR * 0.86, spatheH * 0.82),
    new THREE.Vector2(spatheR * 1.0, spatheH * 0.95),
    new THREE.Vector2(spatheR * 0.88, spatheH * 0.88),
    new THREE.Vector2(spatheR * 0.26, spatheH * 0.36),
    new THREE.Vector2(0.001, spatheH * 0.24),
  ];
  const radialSegs = Math.max(20, Math.round(32 * densityMult));
  const spathe = new THREE.LatheGeometry(profile, radialSegs);
  const pos = spathe.attributes.position as THREE.BufferAttribute;
  const waveCount = Math.max(8, Math.min(18, (el.lobeCount || 8) * 2));
  for (let v = 0; v < pos.count; v++) {
    const vx = pos.getX(v);
    const vy = pos.getY(v);
    const vz = pos.getZ(v);
    const hFrac = THREE.MathUtils.clamp(vy / spatheH, 0, 1);
    const ang = Math.atan2(vz, vx);
    const pleat = Math.sin(ang * waveCount) * hFrac * spatheR * 0.16;
    const r = Math.hypot(vx, vz);
    if (r > 0.005) {
      const scaleR = (r + pleat) / r;
      pos.setX(v, vx * scaleR);
      pos.setZ(v, vz * scaleR);
      pos.setY(v, vy + Math.cos(ang * waveCount) * hFrac * spatheH * 0.08);
    }
  }
  spathe.computeVertexNormals();
  const spStd = ensureStandardAttributes(spathe);
  colorizeGeometryGradient(spStd, colMain, colFlower, rand, 0.05);
  parts.push(spStd);

  // Towering Central Conical Spadix Spire rising through the spathe mouth
  const spadixH = spatheH * 1.45;
  const spadixR = scale * 0.16;
  const spadix = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, spatheH * 0.12),
      new THREE.Vector2(spadixR * 0.85, spatheH * 0.45),
      new THREE.Vector2(spadixR * 1.0, spatheH * 0.88),
      new THREE.Vector2(spadixR * 0.58, spadixH * 0.82),
      new THREE.Vector2(0.001, spadixH),
    ],
    14
  );
  const sxStd = ensureStandardAttributes(spadix);
  colorizeGeometryGradient(sxStd, colStem, colAccent, rand, 0.04);
  parts.push(sxStd);

  return parts;
}

/**
 * 34. PERFORATED RIBBED BLOSSOM URN / JELLY DOME ("perforated_blossom_urn")
 */
export function buildPerforatedBlossomUrn(
  el: CustomBotanicalElement,
  scale: number,
  colStem: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.48, 0, 1);
  const urnH = scale * 1.15;
  const urnR = scale * 0.58;
  const mouthR = urnR * THREE.MathUtils.lerp(0.28, 0.88, openness);

  const lathe = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -urnH * 0.08),
      new THREE.Vector2(urnR * 0.45, urnH * 0.06),
      new THREE.Vector2(urnR * 1.0, urnH * 0.36),
      new THREE.Vector2(urnR * 0.78, urnH * 0.76),
      new THREE.Vector2(mouthR, urnH * 0.98),
      new THREE.Vector2(mouthR * 0.76, urnH * 0.92),
      new THREE.Vector2(0.001, urnH * 0.35),
    ],
    Math.max(16, Math.round(24 * densityMult))
  );
  const lStd = ensureStandardAttributes(lathe);
  colorizeGeometryGradient(lStd, colStem, colMain, rand, 0.05);
  parts.push(lStd);

  // Exterior structural ribs + fenestration pore rings around belly
  const ribs = Math.max(5, Math.min(10, el.lobeCount || 6));
  for (let r = 0; r < ribs; r++) {
    const yaw = (r / ribs) * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(yaw) * urnR * 0.44, urnH * 0.05, Math.sin(yaw) * urnR * 0.44),
      new THREE.Vector3(Math.cos(yaw) * urnR * 1.02, urnH * 0.38, Math.sin(yaw) * urnR * 1.02),
      new THREE.Vector3(Math.cos(yaw) * mouthR * 1.02, urnH * 0.98, Math.sin(yaw) * mouthR * 1.02),
    ];
    parts.push(
      buildSmoothCurveTube(pts, urnR * 0.08, urnR * 0.04, 10, 5, colMain, colTip, rand, 0, 0, false)
    );

    const poreYaw = yaw + Math.PI / ribs;
    const pore = new THREE.TorusGeometry(urnR * 0.14, urnR * 0.045, 5, 10);
    pore.rotateY(poreYaw);
    pore.translate(Math.cos(poreYaw) * urnR * 0.9, urnH * 0.42, Math.sin(poreYaw) * urnR * 0.9);
    const poreStd = ensureStandardAttributes(pore);
    colorizeGeometryGradient(poreStd, colFlower, colAccent, rand, 0.04);
    parts.push(poreStd);
  }

  // Luminous slender stamen filaments rising out of the urn mouth
  const filCount = 5;
  for (let f = 0; f < filCount; f++) {
    const ang = (f / filCount) * Math.PI * 2;
    const sp = mouthR * 0.65;
    const pTop = new THREE.Vector3(Math.cos(ang) * sp, urnH * 1.48, Math.sin(ang) * sp);
    parts.push(
      buildSmoothCurveTube(
        [new THREE.Vector3(0, urnH * 0.65, 0), new THREE.Vector3(Math.cos(ang) * sp * 0.4, urnH * 1.12, Math.sin(ang) * sp * 0.4), pTop],
        urnR * 0.03,
        urnR * 0.015,
        8,
        4,
        colFlower,
        colAccent,
        rand,
        0,
        0,
        true
      )
    );
    const orb = new THREE.IcosahedronGeometry(urnR * 0.095, 1);
    orb.translate(pTop.x, pTop.y, pTop.z);
    const oStd = ensureStandardAttributes(orb);
    colorizeGeometryGradient(oStd, colTip, colAccent, rand, 0.03);
    parts.push(oStd);
  }
  return parts;
}
