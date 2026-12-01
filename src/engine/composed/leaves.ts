import * as THREE from 'three';

import {
  CustomBotanicalElement,
} from '../../types/botany';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

import {
  buildSculptedCloudCushionCore,
} from './fungiMoss';

import {
  buildCustomContouredLeaf,
  buildSculptedFleshyClawBlade,
} from './leafBlades';

import {
  buildSmoothCurveTube,
  colorizeGeometryByHeight,
} from './shared';

import {
  buildSynthesizedTipPrimitive,
} from './tipPrimitives';

/**
 * Builds a single 3D Double-Surfaced Spline-Contoured Leaf / Petal / Bract blade
 * directly from the AI's `petalContourProfile` width control array plus 3D cupping,
 * helical twist, marginal waves, and midrib keel thickness.
 */
function buildCustomSplineContourBlade(
  contourRadii: number[],
  bladeLen: number,
  maxHalfWidth: number,
  cupping: number,
  twistRad: number,
  marginWave: number,
  longArch: number,
  colBase: string,
  colTip: string,
  colAccent: string,
  segsU: number,
  segsV: number
): THREE.BufferGeometry {
  const safePts =
    Array.isArray(contourRadii) && contourRadii.length >= 4
      ? contourRadii
      : [0.12, 0.58, 0.96, 0.78, 0.92, 0.44, 0.08];

  const spline2D = new THREE.SplineCurve(
    safePts.map((w, idx) => {
      const t = idx / (safePts.length - 1);
      const clampedW = THREE.MathUtils.clamp(Number(w) || 0.4, 0.02, 1.45);
      return new THREE.Vector2(t, clampedW);
    })
  );

  const cols = segsV + 1;
  const rows = segsU + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(colBase);
  const cTip = new THREE.Color(colTip);
  const cAcc = new THREE.Color(colAccent);
  const tmpCol = new THREE.Color();

  // Upper surface (layer 0) & Lower cambered surface (layer 1) so the blade has physical 3D thickness
  for (let side = 0; side < 2; side++) {
    const signSide = side === 0 ? 1 : -1;
    for (let r = 0; r < rows; r++) {
      const u = r / segsU;
      const profileW = THREE.MathUtils.clamp(spline2D.getPointAt(u).y, 0.015, 1.45);
      const yBase = u * bladeLen;
      const zArch = Math.sin(u * Math.PI * 0.85) * longArch * bladeLen * 0.28 - u * u * longArch * bladeLen * 0.16;
      const halfW = maxHalfWidth * profileW;
      const twistHere = u * twistRad;
      const cosT = Math.cos(twistHere);
      const sinT = Math.sin(twistHere);

      for (let c = 0; c < cols; c++) {
        const vNorm = (c / segsV) * 2 - 1; // -1 to +1
        const absV = Math.abs(vNorm);
        const edgeFade = Math.max(0, 1 - absV * absV);

        const xLocal = vNorm * halfW;
        // Transverse cupping + marginal wave
        const cupZ = cupping * (absV * absV) * maxHalfWidth * 0.55 * Math.sin(u * Math.PI * 0.92 + 0.15);
        const waveZ =
          marginWave *
          Math.sin(u * Math.PI * 5.0 + vNorm * 2.2) *
          Math.pow(absV, 1.35) *
          maxHalfWidth *
          0.45;
        // Midrib keel ridge + thickness taper to sharp edge
        const keelHalfThick =
          maxHalfWidth * (0.045 * (1 - u * 0.6) * edgeFade + 0.018 * (1 - absV));
        const zLocal = zArch + cupZ + waveZ + signSide * keelHalfThick;

        // Apply axial helical twist around Y
        const rx = xLocal * cosT - zLocal * sinT;
        const rz = xLocal * sinT + zLocal * cosT;

        positions.push(rx, yBase, rz);
        uvs.push(c / segsV, u);

        // Rich gradient: base -> main/tip -> accented margins & apex
        tmpCol.copy(cBase).lerp(cTip, Math.pow(u, 0.85));
        if (absV > 0.55 || u > 0.78) {
          tmpCol.lerp(cAcc, Math.min(0.65, (absV - 0.55) * 0.9 + Math.max(0, u - 0.78) * 1.4));
        }
        if (side === 1) {
          tmpCol.multiplyScalar(0.84);
        }
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }
  }

  const sideVertCount = rows * cols;
  for (let r = 0; r < segsU; r++) {
    for (let c = 0; c < segsV; c++) {
      const a0 = r * cols + c;
      const b0 = a0 + 1;
      const d0 = (r + 1) * cols + c;
      const c0 = d0 + 1;
      indices.push(a0, d0, b0, b0, d0, c0);

      const a1 = sideVertCount + a0;
      const b1 = sideVertCount + b0;
      const d1 = sideVertCount + d0;
      const c1 = sideVertCount + c0;
      indices.push(a1, b1, d1, b1, c1, d1);
    }
  }

  // Stitch left & right perimeter seams
  for (let r = 0; r < segsU; r++) {
    const uL0 = r * cols;
    const uL1 = (r + 1) * cols;
    const lL0 = sideVertCount + uL0;
    const lL1 = sideVertCount + uL1;
    indices.push(uL0, lL0, uL1, lL0, lL1, uL1);

    const uR0 = r * cols + segsV;
    const uR1 = (r + 1) * cols + segsV;
    const lR0 = sideVertCount + uR0;
    const lR1 = sideVertCount + uR1;
    indices.push(uR0, uR1, lR0, lR0, uR1, lR1);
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
 * Builds a complete Multi-Whorl Corona / Rosette of 3D Spline-Contoured Blades or Petals
 * ("custom_spline_leaf_crown" / "spline_petal_corona").
 */
export function buildSculptedSplineLeafCrown(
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
  const contour =
    Array.isArray(el.petalContourProfile) && el.petalContourProfile.length >= 4
      ? el.petalContourProfile
      : [0.14, 0.62, 0.98, 0.72, 0.94, 0.42, 0.08];
  const cupping = THREE.MathUtils.clamp(el.petalCupping ?? 0.38, -0.65, 0.95);
  const twistRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(el.petalTwistDeg ?? 14, 0, 95));
  const marginWave = THREE.MathUtils.clamp(el.petalMarginWave ?? 0.16, 0, 0.5);
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.52, 0, 1.0);
  const whorls = Math.max(1, Math.min(4, Math.round(el.padLayers ? el.padLayers * 0.45 : 2)));
  const petalsPerWhorl = Math.max(4, Math.min(12, el.lobeCount || 6));

  // Welded central receptacle / calyx base
  const recepR = Math.max(0.06, scale * 0.16);
  const recep = new THREE.SphereGeometry(recepR, 10, 8);
  recep.scale(1.0, 0.68, 1.0);
  colorizeGeometryByHeight(recep, colStem, colMain, -recepR, recepR);
  parts.push(ensureStandardAttributes(recep));

  const segsU = Math.max(7, Math.round(11 * Math.min(1.3, densityMult)));
  const segsV = Math.max(5, Math.round(7 * Math.min(1.3, densityMult)));

  for (let w = 0; w < whorls; w++) {
    const wFrac = whorls === 1 ? 0.5 : w / (whorls - 1);
    const countHere = Math.max(4, petalsPerWhorl - w);
    const bladeLen = scale * (0.95 - wFrac * 0.25);
    const maxHalfW = bladeLen * (0.28 + (1 - wFrac) * 0.08);
    const tiltAngle = THREE.MathUtils.lerp(
      0.08 + openness * 1.16,
      0.02 + openness * 0.62,
      wFrac
    );

    for (let i = 0; i < countHere; i++) {
      const yaw = (i / countHere) * Math.PI * 2 + w * 0.52 + (rand() - 0.5) * 0.12;
      const blade = buildCustomSplineContourBlade(
        contour,
        bladeLen * (0.92 + rand() * 0.16),
        maxHalfW,
        cupping * (1 - openness * 0.45),
        twistRad * (i % 2 === 0 ? 1 : -1),
        marginWave,
        THREE.MathUtils.lerp(-0.18, 0.68, openness),
        w === 0 ? colMain : colFlower,
        colTip,
        colAccent,
        segsU,
        segsV
      );
      const m = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeRotationX(tiltAngle))
        .multiply(new THREE.Matrix4().makeTranslation(0, recepR * 0.25, recepR * 0.45));
      blade.applyMatrix4(m);
      parts.push(blade);
    }
  }

  // Optional central synthesized tip primitive / anther spire
  if (el.synthesizedTipPrimitive && el.synthesizedTipPrimitive !== 'none') {
    const tipParts = buildSynthesizedTipPrimitive(
      el.synthesizedTipPrimitive,
      recepR * 0.65 * (el.tipBubbleScale ?? 1.0),
      new THREE.Vector3(0, recepR * 1.15, 0),
      new THREE.Vector3(0, 1, 0),
      colFlower,
      colTip,
      colAccent,
      densityMult,
      rand,
      openness
    );
    parts.push(...tipParts);
  }

  return parts;
}

/**
 * 15. FENESTRATED TROPICAL MONSTERA LEAVES ("fenestrated_monstera_leaves")
 */
export function buildFenestratedMonsteraCluster(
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
  const leafCount = Math.max(5, Math.min(10, Math.round(7 * Math.min(1.3, densityMult))));
  const golden = 2.39996323;

  const core = buildSculptedCloudCushionCore(
    scale * 0.24,
    scale * 0.16,
    scale * 0.24,
    colStem,
    colMain,
    colTip,
    densityMult,
    rand
  );
  parts.push(core);

  for (let l = 0; l < leafCount; l++) {
    const yaw = l * golden + (rand() - 0.5) * 0.18;
    const tilt = 0.42 + (l / leafCount) * 0.65;
    const leafLen = scale * (0.85 + (1 - l / leafCount) * 0.35);
    const petioleLen = leafLen * 0.35;

    // Sturdy petiole + central midrib rachis
    const rachisPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, petioleLen, -petioleLen * 0.15),
      new THREE.Vector3(0, petioleLen + leafLen * 0.85, -leafLen * 0.38),
    ];
    const rachis = buildSmoothCurveTube(
      rachisPts,
      leafLen * 0.042,
      leafLen * 0.012,
      7,
      5,
      colStem,
      colTip,
      rand,
      0,
      0,
      true
    );

    // 5 paired lateral fenestrated ribbon-lobes per Monstera leaf (creating authentic 3D slits between lobes!)
    const lobePairs = 5;
    const leafSubGeos: THREE.BufferGeometry[] = [rachis];
    for (let p = 0; p < lobePairs; p++) {
      const v = (p + 0.5) / lobePairs;
      const yPos = petioleLen + v * leafLen * 0.82;
      const zPos = -petioleLen * 0.15 - Math.pow(v, 1.4) * leafLen * 0.24;
      const env = Math.sin(Math.pow(v, 0.7) * Math.PI);
      const lobeLen = leafLen * 0.46 * env;

      for (const side of [-1, 1]) {
        const lobe = buildCustomContouredLeaf(
          lobeLen,
          0.36,
          1,
          0.18,
          colMain,
          p % 2 === 0 ? colTip : colFlower,
          rand
        );
        const mLobe = new THREE.Matrix4()
          .makeTranslation(0, yPos, zPos)
          .multiply(new THREE.Matrix4().makeRotationZ(side * (1.12 - v * 0.32)))
          .multiply(new THREE.Matrix4().makeRotationX(-0.12));
        lobe.applyMatrix4(mLobe);
        leafSubGeos.push(lobe);
      }
    }

    const mOrient = new THREE.Matrix4()
      .makeRotationY(yaw)
      .multiply(new THREE.Matrix4().makeRotationX(tilt));
    for (const sg of leafSubGeos) {
      sg.applyMatrix4(mOrient);
      parts.push(sg);
    }
  }

  return parts;
}

/**
 * 16. PALMATE 5-7 POINTED STAR LEAVES ("palmate_maple_star_leaves")
 */
export function buildPalmateMapleStarCluster(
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
  const fingerCount = Math.max(5, Math.min(7, (el.lobeCount || 5) | 1));
  const golden = 2.39996323;

  // True Japanese Maple (Acer palmatum) layered horizontal spray:
  // Zero solid blob core! Builds 6 spreading fine woody twigs carrying ~24 horizontal palmate star leaves.
  const twigCount = 6;
  const leavesPerTwig = Math.max(3, Math.round(4 * Math.min(1.25, densityMult)));
  const sprayR = scale * 1.18;

  for (let tw = 0; tw < twigCount; tw++) {
    const twAng = (tw / twigCount) * Math.PI * 2 + (rand() - 0.5) * 0.32;
    const twLen = sprayR * (0.58 + (tw % 2) * 0.34);
    const twRise = scale * (0.08 + (tw % 3) * 0.14);
    const tMid = new THREE.Vector3(
      Math.cos(twAng) * twLen * 0.52,
      twRise * 0.65,
      Math.sin(twAng) * twLen * 0.52
    );
    const tEnd = new THREE.Vector3(
      Math.cos(twAng) * twLen,
      twRise,
      Math.sin(twAng) * twLen
    );
    const twigCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), tMid, tEnd]);

    parts.push(
      buildSmoothCurveTube(
        [new THREE.Vector3(0, -scale * 0.04, 0), tMid, tEnd],
        scale * 0.032,
        scale * 0.011,
        5,
        4,
        colStem,
        colStem,
        rand,
        0,
        0,
        true
      )
    );

    for (let l = 0; l < leavesPerTwig; l++) {
      const kt = 0.32 + (l / Math.max(1, leavesPerTwig - 1)) * 0.68;
      const anchor = twigCurve.getPointAt(kt);
      const yaw = twAng + (l % 2 === 0 ? -0.68 : 0.68) + (rand() - 0.5) * 0.35 + l * 0.25;
      // Horizontal / slightly cascading maple leaf posture (NOT pointing straight up like flames!)
      const tilt = 1.15 + (rand() - 0.5) * 0.32 + kt * 0.24;
      const palmLeafLen = scale * (0.32 + (1 - kt * 0.3) * 0.16);
      const leafTipCol = (tw + l) % 3 === 0 ? colFlower : (tw + l) % 3 === 1 ? colTip : colMain;

      const mOrient = new THREE.Matrix4()
        .makeTranslation(anchor.x, anchor.y, anchor.z)
        .multiply(new THREE.Matrix4().makeRotationY(yaw))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));

      // Radiating palmate maple star fingers
      for (let f = 0; f < fingerCount; f++) {
        const fNorm = (f / (fingerCount - 1)) * 2 - 1;
        const spreadAng = fNorm * 1.22;
        const fingerScale = 1.0 - Math.abs(fNorm) * 0.42;
        const finger = buildCustomContouredLeaf(
          palmLeafLen * fingerScale,
          0.34,
          3,
          0.18,
          colMain,
          leafTipCol,
          rand
        );
        const mF = new THREE.Matrix4()
          .makeRotationZ(spreadAng)
          .multiply(new THREE.Matrix4().makeTranslation(0, palmLeafLen * 0.06, 0));
        finger.applyMatrix4(mF);
        finger.applyMatrix4(mOrient);
        parts.push(finger);
      }
    }
  }

  // Crown apex rosette of 3 horizontal palmate leaves
  for (let a = 0; a < 3; a++) {
    const yaw = a * golden;
    const mOrient = new THREE.Matrix4()
      .makeTranslation(0, scale * 0.22, 0)
      .multiply(new THREE.Matrix4().makeRotationY(yaw))
      .multiply(new THREE.Matrix4().makeRotationX(1.18));
    const palmLeafLen = scale * 0.34;
    for (let f = 0; f < fingerCount; f++) {
      const fNorm = (f / (fingerCount - 1)) * 2 - 1;
      const finger = buildCustomContouredLeaf(
        palmLeafLen * (1.0 - Math.abs(fNorm) * 0.42),
        0.34,
        3,
        0.18,
        colMain,
        a % 2 === 0 ? colTip : colFlower,
        rand
      );
      finger.applyMatrix4(new THREE.Matrix4().makeRotationZ(fNorm * 1.22));
      finger.applyMatrix4(mOrient);
      parts.push(finger);
    }
  }

  return parts;
}

/**
 * 17. ARCHED PINNATE FERN & PALM FRONDS ("pinnate_fern_palm_fronds")
 */
export function buildPinnateFernPalmFronds(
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
  const frondCount = Math.max(5, Math.min(10, Math.round(7 * Math.min(1.3, densityMult))));
  const golden = 2.39996323;

  const crownBase = buildSculptedCloudCushionCore(
    scale * 0.24,
    scale * 0.18,
    scale * 0.24,
    colStem,
    colMain,
    colTip,
    densityMult,
    rand
  );
  parts.push(crownBase);

  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const frondLen = scale * (1.05 + (f % 2) * 0.22);
    const rPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.cos(yaw) * frondLen * 0.38, frondLen * 0.42, Math.sin(yaw) * frondLen * 0.38),
      new THREE.Vector3(Math.cos(yaw) * frondLen * 0.78, frondLen * 0.34, Math.sin(yaw) * frondLen * 0.78),
      new THREE.Vector3(Math.cos(yaw) * frondLen * 1.05, frondLen * 0.05, Math.sin(yaw) * frondLen * 1.05),
    ];
    parts.push(
      buildSmoothCurveTube(rPts, frondLen * 0.032, frondLen * 0.006, 10, 5, colStem, colMain, rand, 0, 0, true)
    );

    const rCurve = new THREE.CatmullRomCurve3(rPts);
    const pinnaePairs = Math.max(7, Math.round(11 * Math.min(1.25, densityMult)));
    const sideVec = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw));

    for (let p = 1; p <= pinnaePairs; p++) {
      const t = p / (pinnaePairs + 1);
      const pt = rCurve.getPointAt(t);
      const tang = rCurve.getTangentAt(t).normalize();
      const env = Math.sin(Math.pow(t, 0.65) * Math.PI);
      const pinnaLen = frondLen * 0.28 * env;

      for (const side of [-1, 1]) {
        const pinnaDir = sideVec
          .clone()
          .multiplyScalar(side * 0.85)
          .addScaledVector(tang, 0.42)
          .add(new THREE.Vector3(0, 0.18, 0))
          .normalize();
        const pinna = buildCustomContouredLeaf(
          pinnaLen,
          0.32,
          1,
          0.25,
          colMain,
          t > 0.6 ? colTip : colFlower,
          rand
        );
        const qP = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), pinnaDir);
        const mP = new THREE.Matrix4().makeRotationFromQuaternion(qP);
        mP.setPosition(pt.x, pt.y, pt.z);
        pinna.applyMatrix4(mP);
        parts.push(pinna);
      }
    }
  }

  return parts;
}

/**
 * 18. SUCCULENT FLESHY ROSETTES WITH SPINES ("succulent_fleshy_rosettes")
 */
export function buildSucculentFleshyRosetteCluster(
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
  const bladeCount = Math.max(15, Math.min(26, Math.round(20 * Math.min(1.25, densityMult))));
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.72, 0, 1);
  const golden = 2.39996323;
  const colBase = '#' + new THREE.Color(colMain).multiplyScalar(0.55).getHexString();

  for (let b = 0; b < bladeCount; b++) {
    const u = b / Math.max(1, bladeCount - 1);
    const yaw = b * golden;
    const radDir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    // Compact, plump Fibonacci Echeveria/Graptopetalum rosette profile (wider & lower, not tall spiky artichoke!)
    const topY = scale * (0.64 - openness * 0.18 - u * 0.38);
    const spread = scale * (0.14 + Math.sqrt(u) * (0.42 + openness * 0.36));

    const bPts = [
      new THREE.Vector3(radDir.x * scale * 0.05, 0, radDir.z * scale * 0.05),
      new THREE.Vector3(radDir.x * spread * 0.58, topY * 0.48, radDir.z * spread * 0.58),
      new THREE.Vector3(radDir.x * spread * 0.96, topY * 0.88, radDir.z * spread * 0.96),
      new THREE.Vector3(radDir.x * spread, topY, radDir.z * spread),
    ];
    const bladeGeos = buildSculptedFleshyClawBlade(
      bPts,
      radDir,
      scale * (0.24 + (1 - u * 0.25) * 0.10),
      scale * 0.12,
      8,
      colBase,
      colMain,
      colTip,
      colFlower,
      THREE.MathUtils.clamp(el.thornDensity ?? 0.0, 0, 1),
      el.thornLength || 0.7,
      rand
    );
    parts.push(...bladeGeos);
  }

  return parts;
}

/**
 * 19. CONIFER NEEDLE BRUSHES & PINE CONES ("conifer_needle_brushes")
 */
export function buildConiferNeedleBrushCluster(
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
  const golden = 2.39996323;

  // 5 spreading conifer/juniper bonsai shoots fanning horizontally & upward (not just 1 vertical stick!)
  const shootCount = 5;
  const needlesPerShoot = Math.max(18, Math.round(24 * Math.min(1.3, densityMult)));
  const shootLen = scale * 0.88;

  for (let sh = 0; sh < shootCount; sh++) {
    const shAng = sh === 0 ? 0 : ((sh - 1) / (shootCount - 1)) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const isCenter = sh === 0;
    const shSpread = isCenter ? 0.08 : 0.72 + (sh % 2) * 0.22;
    const shRise = isCenter ? 0.62 : 0.24 + (sh % 2) * 0.14;
    const sEnd = new THREE.Vector3(
      Math.cos(shAng) * shootLen * shSpread,
      shootLen * shRise,
      Math.sin(shAng) * shootLen * shSpread
    );
    const sMid = sEnd.clone().multiplyScalar(0.5);
    sMid.y += shootLen * 0.06;
    const sCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), sMid, sEnd]);

    parts.push(
      buildSmoothCurveTube(
        [new THREE.Vector3(0, -shootLen * 0.05, 0), sMid, sEnd],
        scale * 0.045,
        scale * 0.016,
        5,
        5,
        colStem,
        colStem,
        rand,
        3,
        0.08,
        true
      )
    );

    // Dense radial 3D conifer/juniper needle fascicles along each fanning shoot
    for (let n = 0; n < needlesPerShoot; n++) {
      const t = 0.18 + (n / needlesPerShoot) * 0.82;
      const pt = sCurve.getPointAt(t);
      const ang = n * golden + sh * 1.1;
      const nLen = scale * (0.28 + (1 - t * 0.3) * 0.24);
      const nDir = new THREE.Vector3(
        Math.cos(ang) * 0.82,
        0.52 + (1 - t) * 0.25,
        Math.sin(ang) * 0.82
      ).normalize();

      const needle = new THREE.ConeGeometry(scale * 0.028, nLen, 4, 1);
      needle.translate(0, nLen * 0.48, 0);
      const qN = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nDir);
      const mN = new THREE.Matrix4().makeRotationFromQuaternion(qN);
      mN.setPosition(pt.x, pt.y, pt.z);
      needle.applyMatrix4(mN);
      const nStd = ensureStandardAttributes(needle);
      colorizeGeometryGradient(nStd, colMain, n % 3 === 0 ? colTip : colMain, rand, 0.05);
      parts.push(nStd);
    }
  }

  // 2 Sculpted Woody Pine Cones hanging near the base of the brush
  for (let c = 0; c < 2; c++) {
    const cAng = c * Math.PI + 0.5;
    const coneH = scale * 0.34;
    const coneR = scale * 0.14;
    const pCone = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(coneR * 0.85, coneH * 0.25),
        new THREE.Vector2(coneR, coneH * 0.55),
        new THREE.Vector2(coneR * 0.65, coneH * 0.85),
        new THREE.Vector2(0.001, coneH),
      ],
      7
    );
    pCone.rotateX(2.4);
    pCone.rotateY(cAng);
    pCone.translate(Math.cos(cAng) * scale * 0.08, shootLen * 0.28, Math.sin(cAng) * scale * 0.08);
    const pcStd = ensureStandardAttributes(pCone);
    colorizeGeometryGradient(pcStd, colStem, colFlower, rand, 0.05);
    parts.push(pcStd);
  }

  return parts;
}

/**
 * 42. WHORLED CALAMITES & HORSETAIL PLUMES ("whorled_calamites_plumes")
 * Builds stacked verticillate needle rings along a tapering axis crowned by a fertile strobilus.
 */
export function buildWhorledCalamitesPlumes(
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
  const tiers = Math.max(3, Math.min(6, el.padLayers || 4));
  const axisH = scale * (0.95 + tiers * 0.14);

  // Slim segmented vertical shoot core
  const axisPts = [
    new THREE.Vector3(0, -scale * 0.06, 0),
    new THREE.Vector3(0, axisH * 0.5, 0),
    new THREE.Vector3(0, axisH, 0),
  ];
  parts.push(
    buildSmoothCurveTube(
      axisPts,
      scale * 0.055,
      scale * 0.022,
      8,
      5,
      colStem,
      colMain,
      rand,
      0,
      0,
      true
    )
  );

  // Stacked radial whorls narrowing toward the apex (Asterophyllites / Calamites silhouette)
  const leavesPerWhorl = Math.max(8, Math.round((10 + (el.lobeCount || 2) * 2) * Math.min(1.15, densityMult)));
  const bladeWidth = Math.max(0.11, Math.min(0.24, 0.12 + (el.cupDepth ?? 0.25) * 0.12));
  for (let tier = 0; tier < tiers; tier++) {
    const u = tiers === 1 ? 0.5 : tier / (tiers - 1);
    const ty = axisH * THREE.MathUtils.lerp(0.12, 0.88, u);
    const ringRadius = scale * THREE.MathUtils.lerp(1.05, 0.36, Math.pow(u, 0.85));
    const upTilt = THREE.MathUtils.lerp(1.18, 0.52, u);

    const colRingBase = tier === 0 ? colStem : colMain;
    const colRingTip = tier >= tiers - 2 ? colTip : colMain;

    for (let i = 0; i < leavesPerWhorl; i++) {
      const ang = (i / leavesPerWhorl) * Math.PI * 2 + tier * 0.48 + (rand() - 0.5) * 0.08;
      const bladeLen = ringRadius * (0.86 + rand() * 0.22);
      const needle = buildCustomContouredLeaf(bladeLen, bladeWidth, 1, 0.24, colRingBase, colRingTip, rand);
      const m = new THREE.Matrix4()
        .makeRotationY(ang)
        .multiply(new THREE.Matrix4().makeTranslation(0, ty, scale * 0.03))
        .multiply(new THREE.Matrix4().makeRotationX(upTilt));
      needle.applyMatrix4(m);
      parts.push(needle);
    }
  }

  // Apical oval-conical strobilus spore cone (Calamostachys)
  if ((el.cupDepth ?? 0.3) > 0.18) {
    const coneH = scale * 0.42;
    const coneR = scale * 0.11;
    const cone = new THREE.CylinderGeometry(coneR * 0.42, coneR, coneH, 8, 2);
    cone.translate(0, axisH + coneH * 0.42, 0);
    const cStd = ensureStandardAttributes(cone);
    colorizeGeometryGradient(cStd, colAccent, colFlower, rand, 0.04);
    parts.push(cStd);
  }

  return parts;
}

/**
 * 43. PREHISTORIC STRAP / CYCAD / SIGILLARIA / BENNETTITALES CROWN ("prehistoric_strap_cycad_crown")
 * Handles:
 *  - Mode A (leafSerration >= 0.72 & petalOpenness < 0.45): Stiff Sigillaria microphyll pom-pom tuft
 *  - Mode B (petalOpenness >= 0.55 & lobeCount >= 4): Williamsonia / Bennettitales flower-cone + frond collar
 *  - Mode C (default): Giant paddle/strap Cordaites & Bjuvia blades or Alethopteris / Dicroidium compound fronds
 */
export function buildPrehistoricStrapCycadCrown(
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
  const golden = 2.39996323;
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.55, 0, 1);
  const serration = THREE.MathUtils.clamp(el.leafSerration ?? 0.25, 0, 1);

  // Mode A: Dense stiff spherical/hemispherical quill pom-pom crown (Sigillaria / Pleuromeia)
  if (serration >= 0.72 && openness < 0.45) {
    const hub = new THREE.IcosahedronGeometry(scale * 0.26, 1);
    const hubStd = ensureStandardAttributes(hub);
    colorizeGeometryGradient(hubStd, colStem, colMain, rand, 0.04);
    parts.push(hubStd);

    const quillCount = Math.max(22, Math.round(34 * Math.min(1.2, densityMult)));
    for (let q = 0; q < quillCount; q++) {
      const frac = q / quillCount;
      const yaw = q * golden;
      const tilt = THREE.MathUtils.lerp(0.18, 1.52, frac);
      const qLen = scale * (0.76 + (1 - Math.abs(frac - 0.5)) * 0.34);
      const quill = buildCustomContouredLeaf(qLen, 0.16, 1, -0.14, colMain, colTip, rand);
      const m = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeTranslation(0, scale * 0.08, scale * 0.14))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      quill.applyMatrix4(m);
      parts.push(quill);
    }

    // Small basal golden sporangial cones tucked beneath the tuft
    for (let s = 0; s < 5; s++) {
      const sAng = (s / 5) * Math.PI * 2;
      const c = new THREE.ConeGeometry(scale * 0.08, scale * 0.26, 6, 1);
      c.translate(0, -scale * 0.08, 0);
      c.rotateZ(0.85);
      c.rotateY(sAng);
      const cStd = ensureStandardAttributes(c);
      colorizeGeometryGradient(cStd, colFlower, colAccent, rand, 0.04);
      parts.push(cStd);
    }
    return parts;
  }

  // Mode B: Williamsonia / Cycadeoidea Bennettitales reproductive cone-flower + cycad collar
  const isBennettitaleanCone = openness >= 0.55 && (el.lobeCount || 1) >= 4;
  if (isBennettitaleanCone) {
    const recep = new THREE.IcosahedronGeometry(scale * 0.28, 2);
    recep.scale(0.82, 1.38, 0.82);
    recep.translate(0, scale * 0.28, 0);
    const rStd = ensureStandardAttributes(recep);
    colorizeGeometryGradient(rStd, colFlower, colAccent, rand, 0.05);
    parts.push(rStd);

    const bractRings = [
      { n: 9, len: scale * 0.62, tilt: THREE.MathUtils.lerp(0.28, 0.62, openness), y: 0.14, c0: colAccent, c1: colFlower },
      { n: 12, len: scale * 0.78, tilt: THREE.MathUtils.lerp(0.45, 0.92, openness), y: 0.06, c0: colFlower, c1: colTip },
    ];
    bractRings.forEach((rg, rIdx) => {
      for (let b = 0; b < rg.n; b++) {
        const ang = (b / rg.n) * Math.PI * 2 + rIdx * 0.34;
        const bract = buildCustomContouredLeaf(rg.len, 0.34, 1, 0.45, rg.c0, rg.c1, rand);
        const bm = new THREE.Matrix4()
          .makeRotationY(ang)
          .multiply(new THREE.Matrix4().makeTranslation(0, rg.y * scale, scale * 0.16))
          .multiply(new THREE.Matrix4().makeRotationX(rg.tilt));
        bract.applyMatrix4(bm);
        parts.push(bract);
      }
    });
  } else {
    // Central woody leaf-base crown bud
    const bud = new THREE.IcosahedronGeometry(scale * 0.22, 1);
    bud.scale(1.0, 0.85, 1.0);
    bud.translate(0, scale * 0.08, 0);
    const budStd = ensureStandardAttributes(bud);
    colorizeGeometryGradient(budStd, colStem, colMain, rand, 0.05);
    parts.push(budStd);
  }

  // Broad Prehistoric Strap / Cycad / Seed-Fern Collar Fronds
  const tiers = Math.max(1, Math.min(3, el.padLayers || 2));
  const leavesTotal = Math.max(
    8,
    Math.round((8 + (el.lobeCount || 2) * 2.5) * Math.min(1.15, densityMult))
  );
  const isBroadPaddle = (el.cupDepth ?? 0.5) >= 0.62;
  const isCompoundSeedFern = !isBroadPaddle && (el.lobeCount || 1) >= 3 && !isBennettitaleanCone;

  for (let i = 0; i < leavesTotal; i++) {
    const tierFrac = (i % tiers) / Math.max(1, tiers - 1 || 1);
    const u = i / leavesTotal;
    const yaw = i * golden + (rand() - 0.5) * 0.16;
    const baseTilt = isBennettitaleanCone
      ? THREE.MathUtils.lerp(1.02, 1.48, u)
      : THREE.MathUtils.lerp(0.32, 1.32, tierFrac * 0.65 + u * 0.35);
    const frondLen = scale * (isBennettitaleanCone ? 1.15 : 1.35 + (1 - tierFrac) * 0.25);

    if (isCompoundSeedFern) {
      // Arched central rachis with paired opposite pinnules (Alethopteris / Dicroidium / Dicksonia)
      const rachisPts: THREE.Vector3[] = [];
      const rSegs = 6;
      for (let s = 0; s <= rSegs; s++) {
        const st = s / rSegs;
        const fwd = st * frondLen;
        const arcY = Math.sin(st * Math.PI * 0.72) * frondLen * 0.24 - st * st * frondLen * 0.14;
        rachisPts.push(new THREE.Vector3(0, arcY, fwd));
      }
      const rCurve = new THREE.CatmullRomCurve3(rachisPts);
      const rTube = buildSmoothCurveTube(
        rachisPts,
        scale * 0.042,
        scale * 0.012,
        7,
        4,
        colStem,
        colMain,
        rand,
        0,
        0,
        true
      );
      const pinPairs = 6;
      const frondParts: THREE.BufferGeometry[] = [rTube];
      for (let pp = 1; pp <= pinPairs; pp++) {
        const pt = pp / (pinPairs + 0.6);
        const anchor = rCurve.getPointAt(pt);
        const env = Math.sin(pt * Math.PI * 0.92);
        const pinLen = frondLen * (0.22 + env * 0.24);
        for (const side of [-1, 1]) {
          const pinna = buildCustomContouredLeaf(pinLen, 0.32, 1, 0.18, colMain, colTip, rand);
          pinna.rotateX(Math.PI * 0.52);
          pinna.rotateY(side * 1.15);
          pinna.translate(anchor.x, anchor.y, anchor.z);
          frondParts.push(pinna);
        }
      }
      const rm = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeTranslation(0, scale * 0.04, scale * 0.12))
        .multiply(new THREE.Matrix4().makeRotationX(-(Math.PI * 0.44 - baseTilt * 0.55)));
      frondParts.forEach((fp) => {
        fp.applyMatrix4(rm);
        parts.push(fp);
      });
    } else {
      const widthRatio = isBroadPaddle ? 0.38 + ((el.cupDepth ?? 0.65) - 0.5) * 0.22 : 0.26;
      const leafBend = isBroadPaddle ? 0.52 : 0.44;
      const leaf = buildCustomContouredLeaf(
        frondLen,
        widthRatio,
        1,
        leafBend,
        colMain,
        colTip,
        rand
      );
      const m = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeTranslation(0, scale * (0.04 + (1 - tierFrac) * 0.1), scale * 0.12))
        .multiply(new THREE.Matrix4().makeRotationX(baseTilt));
      leaf.applyMatrix4(m);
      parts.push(leaf);
    }
  }

  return parts;
}
