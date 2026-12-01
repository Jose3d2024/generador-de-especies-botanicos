import * as THREE from 'three';

import {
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
  buildSmoothCurveTube,
  resolveMossPalette,
} from './shared';

/**
 * Builds a complete, watertight 3D Sculpted Umbrella / Mushroom / Bioluminescent Spore Dome Cap
 * ("custom_fungi_cap") with:
 *  - A welded sub-cap collar/annulus ring at (0,0,0) that seats directly onto the stalk tip
 *  - A 3D sculpted hemispherical / bell / umbrella dome with ribbed margin
 *  - Radial 3D gill lamellae underneath the dome
 *  - 3D raised contrasting spots/warts across the upper dome surface (like spotted orange/red caps)
 *  - Delicate hanging glowing spore filaments emerging from inside the underside of the cap
 */
export function buildSculptedUmbrellaFungiCap(
  el: CustomBotanicalElement,
  scale: number,
  colStalk: string,
  colCapMain: string,
  colCapTip: string,
  colGillOrFilament: string,
  colAccentSpot: string,
  densityMult: number,
  includeHangingFilaments: boolean,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const capR = Math.max(0.18, scale * 0.78);
  const domeRatio = THREE.MathUtils.clamp(el.capDomeHeight ?? 0.58, 0.25, 1.05);
  const capH = capR * domeRatio;
  const radSegs = Math.max(14, Math.round(24 * Math.min(1.4, densityMult)));
  const ringSegs = Math.max(8, Math.round(12 * Math.min(1.3, densityMult)));

  // 1. Welded Sub-Cap Collar / Annulus Ring at (0,0,0) so the stalk tip is 100% fused into the cap
  const collar = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -capH * 0.22),
      new THREE.Vector2(capR * 0.18, -capH * 0.14),
      new THREE.Vector2(capR * 0.28, -capH * 0.05),
      new THREE.Vector2(capR * 0.16, capH * 0.04),
      new THREE.Vector2(capR * 0.32, capH * 0.12),
      new THREE.Vector2(0.001, capH * 0.16),
    ],
    Math.max(8, Math.round(12 * densityMult))
  );
  const collarStd = ensureStandardAttributes(collar);
  colorizeGeometryGradient(collarStd, colStalk, colCapMain, rand, 0.04);
  parts.push(collarStd);

  // 2. Sculpted 3D Umbrella / Hemispherical Dome Cap
  const vCount = (ringSegs + 1) * (radSegs + 1);
  const positions = new Float32Array(vCount * 3);
  const colors = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices: number[] = [];

  const cApex = new THREE.Color(colCapMain);
  const cMid = new THREE.Color(colCapTip);
  const cRim = new THREE.Color(colGillOrFilament).lerp(cMid, 0.58);
  const tmpCol = new THREE.Color();
  const ribCount = Math.max(10, Math.round((el.lobeCount || 12) * 1.5));

  for (let r = 0; r <= ringSegs; r++) {
    const v = r / ringSegs; // 0 = top apex, 1 = outer rim
    const phi = v * Math.PI * 0.54;
    const baseR = Math.sin(phi) * capR;
    // Slight bell/umbrella inflection near the rim
    const baseY = Math.cos(phi) * capH;

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const theta = u * Math.PI * 2;
      const ribWave = 1.0 + Math.cos(theta * ribCount) * 0.035 * Math.pow(v, 1.4);
      const scallopY = Math.sin(theta * ribCount) * capH * 0.025 * Math.pow(v, 2.0);

      const vx = Math.cos(theta) * baseR * ribWave;
      const vz = Math.sin(theta) * baseR * ribWave;
      const vy = baseY + scallopY;

      const idx = r * (radSegs + 1) + j;
      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - v;

      if (v < 0.55) {
        tmpCol.copy(cApex).lerp(cMid, v / 0.55);
      } else {
        tmpCol.copy(cMid).lerp(cRim, (v - 0.55) / 0.45);
      }
      // Subtle translucent radial gill striation glow toward outer cap margin
      const striationMix = (0.5 + 0.5 * Math.cos(theta * ribCount)) * Math.pow(v, 1.5) * 0.22;
      tmpCol.lerp(cRim, striationMix);
      const jit = (rand() - 0.5) * 0.04;
      colors[idx * 3] = THREE.MathUtils.clamp(tmpCol.r + jit, 0, 1);
      colors[idx * 3 + 1] = THREE.MathUtils.clamp(tmpCol.g + jit, 0, 1);
      colors[idx * 3 + 2] = THREE.MathUtils.clamp(tmpCol.b + jit, 0, 1);
    }
  }

  for (let r = 0; r < ringSegs; r++) {
    for (let j = 0; j < radSegs; j++) {
      const a = r * (radSegs + 1) + j;
      const b = (r + 1) * (radSegs + 1) + j;
      const c = (r + 1) * (radSegs + 1) + (j + 1);
      const d = r * (radSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const domeGeo = new THREE.BufferGeometry();
  domeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  domeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  domeGeo.setIndex(indices);
  domeGeo.computeVertexNormals();
  parts.push(ensureStandardAttributes(domeGeo));

  // 3. Radial 3D Underside Gill Lamellae (welded from central collar out to the cap rim)
  const gillCount = Math.max(14, Math.min(32, Math.round((el.gillCount || 22) * Math.min(1.2, densityMult))));
  const cGillInner = new THREE.Color(colStalk).lerp(new THREE.Color(colGillOrFilament), 0.55);
  const cGillOuter = new THREE.Color(colCapTip);

  for (let g = 0; g < gillCount; g++) {
    const gAng = (g / gillCount) * Math.PI * 2;
    const cosA = Math.cos(gAng);
    const sinA = Math.sin(gAng);
    const rIn = capR * 0.14;
    const rOut = capR * 0.94;
    const rMid = (rIn + rOut) * 0.5;

    const yTopIn = capH * 0.18;
    const yTopMid = capH * 0.52;
    const yTopOut = -capH * 0.04;
    const yBotIn = -capH * 0.04;
    const yBotMid = capH * 0.06;

    const gVerts = new Float32Array([
      cosA * rIn, yBotIn, sinA * rIn,
      cosA * rIn, yTopIn, sinA * rIn,
      cosA * rMid, yTopMid, sinA * rMid,
      cosA * rMid, yBotMid, sinA * rMid,
      cosA * rOut, yTopOut, sinA * rOut,
    ]);
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gVerts, 3));
    gGeo.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 0, 2, 1, 0, 3, 2, 3, 4, 2]);
    gGeo.computeVertexNormals();
    const gStd = ensureStandardAttributes(gGeo);
    colorizeGeometryGradient(gStd, cGillInner, cGillOuter, rand, 0.03);
    parts.push(gStd);
  }

  // 4. 3D Raised Contrasting Spots / Warts on the Dome Top (like the dark spots on glowing orange domes!)
  const spotDensity = el.capSpotDensity ?? 0.65;
  if (spotDensity > 0.08) {
    const spotCount = Math.max(8, Math.min(26, Math.round(18 * spotDensity * Math.min(1.3, densityMult))));
    const golden = 2.39996323;
    for (let s = 0; s < spotCount; s++) {
      const u = (s + 0.4) / spotCount;
      const phi = Math.sqrt(u) * Math.PI * 0.46;
      const theta = s * golden + (rand() - 0.5) * 0.2;
      const sr = Math.sin(phi) * capR * 0.99;
      const sy = Math.cos(phi) * capH * 0.99;
      const sx = Math.cos(theta) * sr;
      const sz = Math.sin(theta) * sr;

      const wartSize = capR * (0.065 + (1 - u * 0.4) * 0.055) * (0.8 + rand() * 0.4);
      const wart = new THREE.IcosahedronGeometry(wartSize, 1);
      wart.scale(1.15, 0.42, 1.15);

      const surfNormal = new THREE.Vector3(
        Math.cos(theta) * Math.sin(phi),
        Math.cos(phi),
        Math.sin(theta) * Math.sin(phi)
      ).normalize();
      const qWart = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), surfNormal);
      const mWart = new THREE.Matrix4().makeRotationFromQuaternion(qWart);
      mWart.setPosition(sx, sy, sz);
      wart.applyMatrix4(mWart);

      const wartStd = ensureStandardAttributes(wart);
      colorizeGeometryGradient(wartStd, colStalk, colAccentSpot, rand, 0.04);
      parts.push(wartStd);
    }
  }

  // 5. Delicate Glowing Spore Filaments / Tentacles hanging directly from inside the underside of the cap!
  if (includeHangingFilaments && el.hangingElement !== 'none') {
    const strandCount = Math.max(5, Math.min(14, Math.round((el.filamentCount || 10) * 0.55)));
    const filLenMult = THREE.MathUtils.clamp(el.filamentLength ?? 1.0, 0.4, 2.2);
    for (let f = 0; f < strandCount; f++) {
      const fAng = (f / strandCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const fRad = capR * (0.32 + (f % 3) * 0.18);
      // Start INSIDE the underside of the dome so it is 100% physically fused to the cap!
      const startY = Math.cos((fRad / capR) * Math.PI * 0.5) * capH * 0.55;
      const sx = Math.cos(fAng) * fRad;
      const sz = Math.sin(fAng) * fRad;
      const dropH = capR * (0.85 + rand() * 0.95) * filLenMult;
      const sway = (rand() - 0.5) * capR * 0.16;

      const fPts = [
        new THREE.Vector3(sx, startY, sz),
        new THREE.Vector3(sx + sway * 0.5, startY - dropH * 0.48, sz - sway * 0.4),
        new THREE.Vector3(sx + sway, startY - dropH, sz + sway * 0.5),
      ];
      parts.push(
        buildSmoothCurveTube(
          fPts,
          capR * 0.024,
          capR * 0.006,
          6,
          4,
          colGillOrFilament,
          colCapTip,
          rand,
          0,
          0,
          true
        )
      );

      // Luminous spore droplet at the tip of the hanging filament
      const drop = new THREE.IcosahedronGeometry(capR * 0.032, 0);
      drop.scale(0.85, 1.45, 0.85);
      drop.translate(sx + sway, startY - dropH, sz + sway * 0.5);
      const dropStd = ensureStandardAttributes(drop);
      colorizeGeometryGradient(dropStd, colGillOrFilament, colCapTip, rand, 0.03);
      parts.push(dropStd);
    }
  }

  return parts;
}

/**
 * Builds a solid, organically sculpted multi-lobed 3D foliage pillow/cushion
 * that welds onto a bonsai branch tip and holds the outer leaves so there are ZERO floating triangles.
 */
export function buildSculptedCloudCushionCore(
  radiusX: number,
  heightY: number,
  radiusZ: number,
  colBottom: string,
  colMid: string,
  colTop: string,
  detailLevel: number,
  rand: () => number
): THREE.BufferGeometry {
  // Use indexed SphereGeometry (NOT non-indexed IcosahedronGeometry) so computeVertexNormals() produces smooth organic shading!
  const wSegs = detailLevel >= 1.1 ? 26 : 18;
  const hSegs = detailLevel >= 1.1 ? 18 : 12;
  const geo = new THREE.SphereGeometry(1.0, wSegs, hSegs);
  const pos = geo.attributes.position;
  const seedPhase = rand() * Math.PI * 2;

  // Guarantee fluffy proportional height so bonsai cloud cushions never flatten into thin pancakes
  const effHeightY = Math.max(Math.max(radiusX, radiusZ) * 0.44, heightY);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const theta = Math.atan2(z, x);
    // Multi-lobed cloud silhouette
    const lobeMod =
      1.0 +
      0.16 * Math.sin(theta * 5 + seedPhase) +
      0.1 * Math.cos(theta * 3 - seedPhase * 0.7) +
      0.08 * Math.sin(y * 4.5 + theta * 2);

    // Gently sculpted bonsai cushion underside + full lush domed crown top
    const verticalScale = y < 0 ? effHeightY * 0.62 : effHeightY * 1.05;
    x *= radiusX * lobeMod;
    z *= radiusZ * lobeMod;
    y = y * verticalScale + effHeightY * 0.16;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  const std = ensureStandardAttributes(geo);

  // Rich 3-stop vertical gradient (dark crimson underside -> mid -> bright scarlet top)
  const pAttr = std.attributes.position;
  std.computeBoundingBox();
  const minY = std.boundingBox ? std.boundingBox.min.y : -heightY;
  const maxY = std.boundingBox ? std.boundingBox.max.y : heightY;
  const spanY = Math.max(0.01, maxY - minY);

  const cBot = new THREE.Color(colBottom);
  const cMid = new THREE.Color(colMid);
  const cTop = new THREE.Color(colTop);
  const tmp = new THREE.Color();
  const colors = new Float32Array(pAttr.count * 3);

  for (let i = 0; i < pAttr.count; i++) {
    const t = THREE.MathUtils.clamp((pAttr.getY(i) - minY) / spanY, 0, 1);
    if (t < 0.45) {
      tmp.copy(cBot).lerp(cMid, t / 0.45);
    } else {
      tmp.copy(cMid).lerp(cTop, (t - 0.45) / 0.55);
    }
    const jit = (rand() - 0.5) * 0.04;
    colors[i * 3] = THREE.MathUtils.clamp(tmp.r + jit, 0, 1);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(tmp.g + jit, 0, 1);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(tmp.b + jit, 0, 1);
  }
  std.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return std;
}

/**
 * Builds a lush, organic 3D Bryophyte Moss Mantle ("Manto de Musgo Briófito y Pelusa")
 * clinging directly to the dorsal ridges, bends, and helical bark crevices of a twisted woody trunk
 * and its weathered branch stubs (matches `download_85c90a64.png` — zero giant flat leaves!).
 */
export function buildSculptedBarkMossMantle(
  stemCurves: { curve: THREE.CatmullRomCurve3; rStart: number; rEnd: number }[],
  colMainHex: string,
  colTipHex: string,
  leafScale: number,
  densityMult: number,
  coverageMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const { deepMoss, midMoss, tipMoss } = resolveMossPalette(colMainHex, colTipHex);
  const golden = 2.39996323;
  const scaleFactor = THREE.MathUtils.clamp(leafScale * 0.85, 0.55, 1.55);

  stemCurves.forEach(({ curve, rStart, rEnd }, curveIdx) => {
    const isPrimaryTrunk = curveIdx === 0;
    const bandCount = isPrimaryTrunk
      ? Math.max(18, Math.round(28 * Math.min(1.4, densityMult) * coverageMult))
      : Math.max(5, Math.round(8 * Math.min(1.3, densityMult) * coverageMult));
    const frames = computeTwistFreeFrames(curve, bandCount);

    for (let i = 1; i < bandCount; i++) {
      const t = i / bandCount;
      // Leave the very tip of broken deadwood stubs bare weathered wood, just like download_85c90a64.png!
      if (!isPrimaryTrunk && t > 0.72) continue;
      if (isPrimaryTrunk && t > 0.94) continue;

      const pt = curve.getPointAt(t);
      const T = frames.tangents[i];
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));

      // Helical-dorsal strip angle so moss hugs the upper ridges and winds along the S-curve bark furrows
      // while leaving 50-60% of the furrowed brown wood exposed on the sides/underside!
      const helicalCenterAng =
        Math.sin(t * Math.PI * 2.6 + curveIdx * 1.1) * 1.1 + 0.35;
      const cushionsHere = isPrimaryTrunk ? 3 : 2;

      for (let c = 0; c < cushionsHere; c++) {
        const angOffset =
          ((c - (cushionsHere - 1) * 0.5) / Math.max(1, cushionsHere)) * 1.45 +
          (rand() - 0.5) * 0.25;
        const theta = helicalCenterAng + angOffset;

        const radDir = new THREE.Vector3(
          Math.cos(theta) * N.x + Math.sin(theta) * B.x,
          Math.cos(theta) * N.y + Math.sin(theta) * B.y,
          Math.cos(theta) * N.z + Math.sin(theta) * B.z
        ).normalize();

        // Bias slightly toward the upper (+Y) dorsal ridge of the bend
        const mossNormal = radDir
          .clone()
          .add(new THREE.Vector3(0, 0.28, 0))
          .normalize();

        // Embed cushion base at rHere * 0.84 so it is 100% fused into the bark ridges
        const cushionPos = pt.clone().addScaledVector(radDir, rHere * 0.84);
        const cRx = Math.max(0.025, rHere * (0.34 + rand() * 0.16) * scaleFactor);
        const cRy = Math.max(0.018, rHere * (0.18 + rand() * 0.09) * scaleFactor);
        const cRz = Math.max(0.028, rHere * (0.42 + rand() * 0.18) * scaleFactor);

        const pillow = buildSculptedCloudCushionCore(
          cRx,
          cRy,
          cRz,
          deepMoss,
          midMoss,
          tipMoss,
          Math.min(1.1, densityMult),
          rand
        );

        const qAlign = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          mossNormal
        );
        const mPillow = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
        mPillow.setPosition(cushionPos.x, cushionPos.y, cushionPos.z);
        pillow.applyMatrix4(mPillow);
        parts.push(pillow);

        // Sprout dense 3D bryophyte gametophyte micro-tufts / fuzzy moss filaments across each cushion
        const tuftCount = Math.max(
          4,
          Math.round((isPrimaryTrunk ? 7 : 4) * Math.min(1.3, densityMult))
        );
        for (let f = 0; f < tuftCount; f++) {
          const fAng = (f + i * 3) * golden + (rand() - 0.5) * 0.35;
          const jitterAlong = (rand() - 0.5) * cRz * 1.15;
          const jitterSide = (rand() - 0.5) * cRx * 1.15;

          const tangentOrtho = new THREE.Vector3()
            .crossVectors(mossNormal, T)
            .normalize();

          const basePt = cushionPos
            .clone()
            .addScaledVector(T, jitterAlong)
            .addScaledVector(tangentOrtho, jitterSide)
            .addScaledVector(mossNormal, cRy * 0.35);

          const isFringeBeard = f === 0 && rand() > 0.35;
          const shootLen = Math.max(
            0.03,
            rHere * (isFringeBeard ? 0.42 + rand() * 0.25 : 0.22 + rand() * 0.22) * scaleFactor
          );

          const shootDir = isFringeBeard
            ? radDir
                .clone()
                .multiplyScalar(0.55)
                .add(new THREE.Vector3(0, -0.75, 0))
                .normalize()
            : mossNormal
                .clone()
                .addScaledVector(T, Math.cos(fAng) * 0.38)
                .addScaledVector(tangentOrtho, Math.sin(fAng) * 0.38)
                .normalize();

          const curlDir = shootDir
            .clone()
            .add(
              new THREE.Vector3(
                (rand() - 0.5) * 0.45,
                isFringeBeard ? -0.35 : 0.28,
                (rand() - 0.5) * 0.45
              )
            )
            .normalize();

          const p0 = basePt.clone().addScaledVector(mossNormal, -cRy * 0.25);
          const p1 = basePt.clone().addScaledVector(shootDir, shootLen * 0.55);
          const p2 = p1.clone().addScaledVector(curlDir, shootLen * 0.52);

          parts.push(
            buildSmoothCurveTube(
              [p0, p1, p2],
              Math.max(0.007, rHere * 0.068),
              Math.max(0.0018, rHere * 0.012),
              4,
              4,
              f % 3 === 0 ? deepMoss : midMoss,
              tipMoss,
              rand,
              0,
              0,
              true
            )
          );
        }
      }
    }
  });

  return parts;
}

/**
 * 26. TERRACED PAGODA STACKED FUNGI / BRACT CAPS ("terraced_pagoda_caps")
 */
export function buildTerracedPagodaCaps(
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
  const tiers = Math.max(4, Math.min(9, Math.round(el.padLayers || 6)));
  const totalH = scale * 1.45;
  const baseR = scale * 0.78;

  parts.push(
    buildSmoothCurveTube(
      [new THREE.Vector3(0, -totalH * 0.08, 0), new THREE.Vector3(0, totalH * 0.96, 0)],
      baseR * 0.24,
      baseR * 0.1,
      10,
      7,
      colStem,
      colMain,
      rand,
      5,
      0.1,
      false
    )
  );

  for (let i = 0; i < tiers; i++) {
    const t = i / Math.max(1, tiers - 1);
    const tierR = baseR * (1.0 - t * 0.62) * (0.92 + rand() * 0.14);
    const tierY = t * totalH * 0.88 + scale * 0.14;
    const domeH = tierR * (0.34 + (el.capDomeHeight ?? 0.45) * 0.35);

    const disc = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -domeH * 0.2),
        new THREE.Vector2(tierR * 0.42, -domeH * 0.1),
        new THREE.Vector2(tierR * 0.96, 0),
        new THREE.Vector2(tierR, domeH * 0.22),
        new THREE.Vector2(tierR * 0.65, domeH * 0.72),
        new THREE.Vector2(0.001, domeH),
      ],
      Math.max(12, Math.round(18 * densityMult))
    );
    const pos = disc.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vz = pos.getZ(v);
      const rNorm = Math.hypot(vx, vz) / Math.max(0.001, tierR);
      if (rNorm > 0.5) {
        const ang = Math.atan2(vz, vx);
        pos.setY(v, pos.getY(v) + Math.sin(ang * 7 + i) * domeH * 0.14 * rNorm);
      }
    }
    disc.computeVertexNormals();
    disc.translate((rand() - 0.5) * baseR * 0.08, tierY, (rand() - 0.5) * baseR * 0.08);
    const dStd = ensureStandardAttributes(disc);
    colorizeGeometryGradient(dStd, colMain, i === tiers - 1 ? colAccent : colTip, rand, 0.05);
    parts.push(dStd);

    // Glowing rim spores under each tier
    const rimRing = new THREE.TorusGeometry(tierR * 0.78, tierR * 0.04, 5, 16);
    rimRing.rotateX(Math.PI * 0.5);
    rimRing.translate(0, tierY - domeH * 0.04, 0);
    const rStd = ensureStandardAttributes(rimRing);
    colorizeGeometryGradient(rStd, colFlower, colAccent, rand, 0.03);
    parts.push(rStd);
  }
  return parts;
}

/**
 * 27. CURLED WITCH-HAT MUSHROOM CAP WITH 3D WARTS ("curled_witchhat_mushroom_cap")
 */
export function buildCurledWitchhatMushroomCap(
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
  const capR = scale * 0.72;
  const coneH = scale * (1.15 + (el.capDomeHeight ?? 0.65) * 0.55);

  // Bell base flared skirt + curled spiral horn tip
  const spinePts: THREE.Vector3[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const curl = Math.pow(Math.max(0, t - 0.42) / 0.58, 1.8) * Math.PI * 1.45;
    const x = Math.sin(curl) * capR * 0.48 * Math.pow(t, 1.5);
    const y = Math.pow(t, 0.78) * coneH - Math.max(0, Math.cos(curl) < 0 ? Math.abs(Math.cos(curl)) * capR * 0.22 : 0);
    const z = (1 - Math.cos(curl)) * capR * 0.24 * t;
    spinePts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(spinePts);
  const segs = Math.max(18, Math.round(24 * densityMult));
  const radSegs = Math.max(12, Math.round(16 * densityMult));
  const frames = computeTwistFreeFrames(curve, segs);

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const colLow = new THREE.Color(colMain);
  const colMid = new THREE.Color(colFlower);
  const colTop = new THREE.Color(colTip);
  const tempC = new THREE.Color();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Flared bell rim near t=0..0.18 tapering smoothly to curled whip apex
    const radius =
      t < 0.08
        ? capR * THREE.MathUtils.lerp(0.88, 1.0, t / 0.08)
        : capR * Math.pow(1 - (t - 0.08) / 0.92, 1.45);
    tempC.copy(t < 0.5 ? colLow : colMid).lerp(t < 0.5 ? colMid : colTop, (t % 0.5) * 2.0);
    for (let j = 0; j <= radSegs; j++) {
      const th = (j / radSegs) * Math.PI * 2;
      const flute = t < 0.35 ? 1 + Math.sin(th * 9) * 0.09 * (1 - t / 0.35) : 1;
      const rx = radius * flute;
      positions.push(
        pt.x + (Math.cos(th) * N.x + Math.sin(th) * B.x) * rx,
        pt.y + (Math.cos(th) * N.y + Math.sin(th) * B.y) * rx,
        pt.z + (Math.cos(th) * N.z + Math.sin(th) * B.z) * rx
      );
      colors.push(tempC.r, tempC.g, tempC.b);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  capGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  capGeo.setIndex(indices);
  capGeo.computeVertexNormals();
  parts.push(ensureStandardAttributes(capGeo));

  // Sub-cap stem collar at (0,0,0)
  const collar = new THREE.CylinderGeometry(capR * 0.24, capR * 0.16, capR * 0.24, 10);
  collar.translate(0, capR * 0.04, 0);
  const colStd = ensureStandardAttributes(collar);
  colorizeGeometryGradient(colStd, colStem, colMain, rand, 0.03);
  parts.push(colStd);

  // Raised 3D contrasting warts/spots across the bell & lower horn
  const spotCount = Math.max(8, Math.round(18 * (el.capSpotDensity ?? 0.72)));
  const golden = 2.39996323;
  for (let s = 0; s < spotCount; s++) {
    const t = 0.08 + (s / spotCount) * 0.56;
    const pt = curve.getPointAt(t);
    const frameIdx = Math.min(segs, Math.round(t * segs));
    const N = frames.normals[frameIdx];
    const B = frames.binormals[frameIdx];
    const rAtT = capR * Math.pow(1 - (t - 0.08) / 0.92, 1.45);
    const ang = s * golden;
    const out = new THREE.Vector3(
      Math.cos(ang) * N.x + Math.sin(ang) * B.x,
      Math.cos(ang) * N.y + Math.sin(ang) * B.y,
      Math.cos(ang) * N.z + Math.sin(ang) * B.z
    ).normalize();
    const wartR = capR * (0.065 + rand() * 0.055);
    const wart = new THREE.IcosahedronGeometry(wartR, 1);
    wart.scale(1.0, 0.65, 1.0);
    wart.translate(pt.x + out.x * rAtT * 0.92, pt.y + out.y * rAtT * 0.92, pt.z + out.z * rAtT * 0.92);
    const wStd = ensureStandardAttributes(wart);
    colorizeGeometryGradient(wStd, colAccent, colTip, rand, 0.03);
    parts.push(wStd);
  }
  return parts;
}
