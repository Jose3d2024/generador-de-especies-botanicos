import * as THREE from 'three';

import {
  CustomBotanicalElement,
} from '../../types/botany';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

import {
  buildSculptedCuppedPetal,
} from './flowers';

import {
  buildSculptedCloudCushionCore,
} from './fungiMoss';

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
 * Builds a complete, 100% welded 3D Spherical Bubble / Dandelion / Allium Umbel Head
 * ("spherical_bubble_umbel" / "Flor de Burbujas Iridiscentes")
 * Directly matching `image_290829a3.png`:
 *  1. Welded green/organic receptacle collar & pointed green involucre bracts at (0,0,0)
 *  2. Central glowing core receptacle sphere
 *  3. Dozens of 3D Fibonacci-distributed radiating filaments/pedicels (outer + inner layers)
 *  4. Translucent multi-hue iridescent bubbles & micro-droplets welded at every filament tip and along the rays
 */
export function buildSculptedSphericalBubbleUmbel(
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
  const umbelR = Math.max(0.45, scale * 1.18);
  const sphereRatio = THREE.MathUtils.clamp(el.umbelSphereRatio ?? 0.88, 0.35, 1.0);
  const rayCount = Math.max(
    24,
    Math.min(
      110,
      Math.round((el.umbelRayCount || 68) * Math.min(1.3, Math.max(0.65, densityMult)))
    )
  );
  const tipScaleMult = THREE.MathUtils.clamp(el.tipBubbleScale ?? 1.05, 0.35, 2.2);
  const iridShift = THREE.MathUtils.clamp(el.iridescentShift ?? 0.85, 0.0, 1.0);
  const tipPrimitive = el.synthesizedTipPrimitive || 'iridescent_bubble';
  const golden = 2.39996323;

  // 1. Welded Green Receptacle Collar at (0,0,0) so the curved stalk fuses seamlessly into the umbel core
  const coreR = umbelR * 0.19;
  const collar = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -coreR * 1.15),
      new THREE.Vector2(coreR * 0.55, -coreR * 0.55),
      new THREE.Vector2(coreR * 0.95, 0.0),
      new THREE.Vector2(coreR * 1.05, coreR * 0.55),
      new THREE.Vector2(0.001, coreR * 0.95),
    ],
    Math.max(8, Math.round(12 * densityMult))
  );
  const collarStd = ensureStandardAttributes(collar);
  colorizeGeometryGradient(collarStd, colStem, colMain, rand, 0.04);
  parts.push(collarStd);

  // 2. Pointed Involucre Calyx Bracts underneath the umbel collar (just like Allium / Dandelion sepals!)
  const bractCount = 7;
  for (let b = 0; b < bractCount; b++) {
    const bAng = (b / bractCount) * Math.PI * 2 + 0.15;
    const bract = buildCustomContouredLeaf(
      umbelR * 0.36,
      0.38,
      1,
      0.42,
      colStem,
      colMain,
      rand
    );
    const mBract = new THREE.Matrix4()
      .makeTranslation(Math.cos(bAng) * coreR * 0.45, -coreR * 0.25, Math.sin(bAng) * coreR * 0.45)
      .multiply(new THREE.Matrix4().makeRotationY(bAng))
      .multiply(new THREE.Matrix4().makeRotationX(1.22));
    bract.applyMatrix4(mBract);
    parts.push(bract);
  }

  // 3. Outer & Inner 3D Fibonacci Radiating Pedicel Rays + Tip Bubbles
  for (let i = 0; i < rayCount; i++) {
    // Fibonacci distribution spanning from top pole (y = +1) down to lower hemisphere based on sphereRatio
    const v = (i + 0.5) / rayCount;
    const minCosPhi = 1.0 - sphereRatio * 1.78; // at sphereRatio=0.88 -> minCosPhi = -0.56 (full 3D globe!)
    const cosPhi = 1.0 - v * (1.0 - minCosPhi);
    const sinPhi = Math.sqrt(Math.max(0.001, 1.0 - cosPhi * cosPhi));
    const theta = i * golden + (rand() - 0.5) * 0.08;

    const dir = new THREE.Vector3(
      Math.cos(theta) * sinPhi,
      cosPhi,
      Math.sin(theta) * sinPhi
    ).normalize();

    // Alternate slightly between outer full-length rays and inner 76%-length rays for lush 3D volume
    const isInnerLayer = i % 3 === 2;
    const rayLen =
      umbelR *
      (isInnerLayer ? 0.72 + rand() * 0.12 : 0.92 + rand() * 0.14);

    // Slight graceful gravity arch on lateral rays
    const midDir = dir
      .clone()
      .add(new THREE.Vector3(0, 0.12 * (1.0 - Math.abs(cosPhi)), 0))
      .normalize();

    const p0 = dir.clone().multiplyScalar(coreR * 0.45);
    const p1 = midDir.clone().multiplyScalar(rayLen * 0.54);
    const p2 = dir.clone().multiplyScalar(rayLen);

    const { colCore, colOuter, colHighlight } = computeIridescentSpectrumColor(
      colMain,
      colFlower,
      colAccent,
      i,
      rayCount,
      iridShift,
      dir
    );

    // Delicate glowing filament/pedicel connecting core to bubble tip
    const rayTube = buildSmoothCurveTube(
      [p0, p1, p2],
      umbelR * 0.016,
      umbelR * 0.007,
      5,
      4,
      colStem,
      colCore,
      rand,
      0,
      0,
      false
    );
    parts.push(rayTube);

    // Tip bubble / micro-part welded at p2
    const bubbleR =
      umbelR *
      (isInnerLayer ? 0.072 : 0.095) *
      tipScaleMult *
      (0.86 + rand() * 0.28);

    const tipParts = buildSynthesizedTipPrimitive(
      tipPrimitive,
      bubbleR,
      p2,
      dir,
      colCore,
      colOuter,
      colHighlight,
      densityMult,
      rand,
      el.petalOpenness ?? 0.72
    );
    for (const tp of tipParts) {
      parts.push(tp);
    }

    // Add tiny dewy micro-droplets midway along 40% of the outer rays (just like image_290829a3.png!)
    if (!isInnerLayer && i % 2 === 0) {
      const dewR = bubbleR * 0.34;
      const dewGeo = new THREE.IcosahedronGeometry(dewR, 0);
      dewGeo.translate(p1.x, p1.y, p1.z);
      const dewStd = ensureStandardAttributes(dewGeo);
      colorizeGeometryGradient(dewStd, colOuter, colHighlight, rand, 0.03);
      parts.push(dewStd);
    }
  }

  return parts;
}

/**
 * Builds a 3D Faceted Crystal Prism / Mineral-Botanical Crown ("crystal_prism_crown")
 */
export function buildSculptedCrystalPrismCrown(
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
  const crownR = Math.max(0.4, scale * 0.95);
  const spireCount = Math.max(9, Math.min(32, Math.round((el.umbelRayCount || 18) * 0.45)));
  const golden = 2.39996323;
  const iridShift = THREE.MathUtils.clamp(el.iridescentShift ?? 0.75, 0, 1);

  const baseMatrix = new THREE.IcosahedronGeometry(crownR * 0.24, 1);
  const baseStd = ensureStandardAttributes(baseMatrix);
  colorizeGeometryGradient(baseStd, colStem, colMain, rand, 0.04);
  parts.push(baseStd);

  for (let s = 0; s < spireCount; s++) {
    const u = s / spireCount;
    const theta = s * golden;
    const phi = Math.sqrt(u) * Math.PI * 0.48;
    const dir = new THREE.Vector3(
      Math.cos(theta) * Math.sin(phi),
      Math.cos(phi),
      Math.sin(theta) * Math.sin(phi)
    ).normalize();

    const spireLen = crownR * (1.05 - u * 0.45) * (0.85 + rand() * 0.25);
    const spireR = spireLen * (0.16 + (1 - u) * 0.06);

    const { colCore, colOuter, colHighlight } = computeIridescentSpectrumColor(
      colMain,
      colFlower,
      colAccent || colTip,
      s,
      spireCount,
      iridShift,
      dir
    );

    const cyl = new THREE.CylinderGeometry(spireR * 0.85, spireR * 0.45, spireLen * 0.72, 6, 1);
    cyl.translate(0, spireLen * 0.36, 0);
    const tip = new THREE.ConeGeometry(spireR * 0.85, spireLen * 0.34, 6, 1);
    tip.translate(0, spireLen * 0.89, 0);

    const upVec = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q);

    cyl.applyMatrix4(m);
    tip.applyMatrix4(m);

    const cylStd = ensureStandardAttributes(cyl);
    colorizeGeometryGradient(cylStd, colCore, colOuter, rand, 0.03);
    const tipStd = ensureStandardAttributes(tip);
    colorizeGeometryGradient(tipStd, colOuter, colHighlight, rand, 0.03);

    parts.push(cylStd, tipStd);
  }

  return parts;
}

/**
 * 13. SCI-FI BIOLUMINESCENT PLASMA GLOBES WITH ORBITAL RINGS ("scifi_biolum_plasma_globes")
 */
export function buildSciFiPlasmaGlobeCluster(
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
  const globeR = Math.max(0.32, scale * 0.72);
  const detail = densityMult >= 0.95 ? 2 : 1;

  // 1. Welded Biomechanical / Botanical Calyx Socket at (0,0,0)
  const calyx = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -globeR * 0.25),
      new THREE.Vector2(globeR * 0.32, -globeR * 0.08),
      new THREE.Vector2(globeR * 0.56, globeR * 0.16),
      new THREE.Vector2(globeR * 0.42, globeR * 0.28),
      new THREE.Vector2(0.001, globeR * 0.32),
    ],
    10
  );
  const calStd = ensureStandardAttributes(calyx);
  colorizeGeometryGradient(calStd, colStem, colMain, rand, 0.04);
  parts.push(calStd);

  // 2. Main Translucent Plasma Globe Sphere
  const centerY = globeR * 0.88;
  const outerGlobe = new THREE.IcosahedronGeometry(globeR, detail + 1);
  outerGlobe.translate(0, centerY, 0);
  const outerStd = ensureStandardAttributes(outerGlobe);
  colorizeGeometryGradient(outerStd, colMain, colTip, rand, 0.05);
  parts.push(outerStd);

  // 3. Inner Glowing Energy Core
  const innerCore = new THREE.IcosahedronGeometry(globeR * 0.52, detail);
  innerCore.translate(0, centerY, 0);
  const coreStd = ensureStandardAttributes(innerCore);
  colorizeGeometryGradient(coreStd, colFlower, colAccent, rand, 0.03);
  parts.push(coreStd);

  // 4. Three Intersecting Orbital Energy Rings + Meridian Ribs cradling the globe
  const ringCount = Math.max(2, Math.min(4, Math.round((el.lobeCount || 3) * 0.6)));
  for (let r = 0; r < ringCount; r++) {
    const ring = new THREE.TorusGeometry(
      globeR * (1.14 + r * 0.08),
      globeR * 0.048,
      6,
      Math.max(16, Math.round(24 * densityMult))
    );
    ring.rotateX(0.55 + r * 0.78);
    ring.rotateY((r / ringCount) * Math.PI);
    ring.translate(0, centerY, 0);
    const rStd = ensureStandardAttributes(ring);
    colorizeGeometryGradient(rStd, colTip, colAccent, rand, 0.03);
    parts.push(rStd);
  }

  // 5. Satellite Tethered Plasma Micro-Orbs
  const satCount = Math.max(3, Math.min(7, el.spiralArms ? el.spiralArms + 2 : 5));
  for (let s = 0; s < satCount; s++) {
    const sAng = (s / satCount) * Math.PI * 2 + 0.3;
    const sDist = globeR * (1.35 + (s % 2) * 0.25);
    const sY = centerY + (s % 2 === 0 ? 1 : -1) * globeR * 0.35;
    const p0 = new THREE.Vector3(Math.cos(sAng) * globeR * 0.4, globeR * 0.22, Math.sin(sAng) * globeR * 0.4);
    const p1 = new THREE.Vector3(Math.cos(sAng) * sDist * 0.75, (globeR * 0.22 + sY) * 0.5, Math.sin(sAng) * sDist * 0.75);
    const p2 = new THREE.Vector3(Math.cos(sAng) * sDist, sY, Math.sin(sAng) * sDist);

    parts.push(
      buildSmoothCurveTube([p0, p1, p2], globeR * 0.045, globeR * 0.02, 6, 4, colStem, colTip, rand, 0, 0, false)
    );
    const satOrb = new THREE.IcosahedronGeometry(globeR * 0.28, detail);
    satOrb.translate(p2.x, p2.y, p2.z);
    const satStd = ensureStandardAttributes(satOrb);
    colorizeGeometryGradient(satStd, colTip, colAccent, rand, 0.04);
    parts.push(satStd);
  }

  return parts;
}

/**
 * 14. SCI-FI VORONOI OVA BALLOONS / FLOATING GAS BLADDERS ("scifi_voronoi_ova_balloons")
 */
export function buildSciFiVoronoiOvaBalloons(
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
  const balloonCount = Math.max(3, Math.min(7, Math.round((el.padLayers || 5) * 0.85)));
  const golden = 2.39996323;

  // Basal vascular hub welded at (0,0,0)
  const hub = buildSculptedCloudCushionCore(
    scale * 0.28,
    scale * 0.18,
    scale * 0.28,
    colStem,
    colMain,
    colTip,
    densityMult,
    rand
  );
  parts.push(hub);

  for (let b = 0; b < balloonCount; b++) {
    const isCenter = b === 0;
    const yaw = b * golden;
    const spread = isCenter ? 0 : scale * (0.45 + (b / balloonCount) * 0.38);
    const liftY = scale * (isCenter ? 0.95 : 0.65 + (1 - b / balloonCount) * 0.35);
    const bRadius = scale * (isCenter ? 0.48 : 0.34 + (1 - b / balloonCount) * 0.1);

    const p0 = new THREE.Vector3(0, 0, 0);
    const p1 = new THREE.Vector3(Math.cos(yaw) * spread * 0.6, liftY * 0.45, Math.sin(yaw) * spread * 0.6);
    const p2 = new THREE.Vector3(Math.cos(yaw) * spread, liftY, Math.sin(yaw) * spread);

    // Tether cord
    parts.push(
      buildSmoothCurveTube([p0, p1, p2], bRadius * 0.16, bRadius * 0.09, 8, 5, colStem, colMain, rand, 4, 0.1, false)
    );

    // Egg/balloon bladder
    const bladder = new THREE.IcosahedronGeometry(bRadius, densityMult >= 0.9 ? 3 : 2);
    const posAttr = bladder.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      let z = posAttr.getZ(i);
      const ang = Math.atan2(z, x);
      // 8 raised meridian vascular ribs along the balloon
      const rib = 1.0 + 0.06 * Math.pow(Math.abs(Math.cos(ang * 4)), 1.5);
      // Teardrop / balloon elongation
      const yScale = y > 0 ? 1.28 : 1.05;
      posAttr.setXYZ(i, x * rib, y * yScale + bRadius * 0.85, z * rib);
    }
    bladder.computeVertexNormals();
    bladder.translate(p2.x, p2.y, p2.z);
    const bStd = ensureStandardAttributes(bladder);
    colorizeGeometryGradient(bStd, colMain, b % 2 === 0 ? colTip : colFlower, rand, 0.05);
    parts.push(bStd);

    // Apical gas-vent sphincter ring at top of each balloon
    const vent = new THREE.TorusGeometry(bRadius * 0.24, bRadius * 0.06, 6, 12);
    vent.rotateX(Math.PI * 0.5);
    vent.translate(p2.x, p2.y + bRadius * 2.1, p2.z);
    const vStd = ensureStandardAttributes(vent);
    colorizeGeometryGradient(vStd, colFlower, colAccent, rand, 0.03);
    parts.push(vStd);
  }

  return parts;
}

/**
 * 23. DEHISCENT SEED PODS, CONES & GLOWING SEEDS ("dehiscent_seed_pods_coronas")
 */
export function buildDehiscentSeedPodsAndCoronas(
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
  const podCount = Math.max(3, Math.min(6, Math.round((el.padLayers || 4) * 0.9)));
  const golden = 2.39996323;

  const hub = buildSculptedCloudCushionCore(
    scale * 0.22,
    scale * 0.15,
    scale * 0.22,
    colStem,
    colMain,
    colTip,
    densityMult,
    rand
  );
  parts.push(hub);

  for (let p = 0; p < podCount; p++) {
    const pYaw = p * golden;
    const pTilt = 0.25 + (p / podCount) * 0.55;
    const podScale = scale * (0.52 + (1 - p / podCount) * 0.18);

    const mPod = new THREE.Matrix4()
      .makeRotationY(pYaw)
      .multiply(new THREE.Matrix4().makeRotationX(pTilt))
      .multiply(new THREE.Matrix4().makeTranslation(0, scale * 0.12, 0));

    // 4 Split Dehiscent Woody Husk Valves curling open with petalOpenness
    const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.65, 0, 1);
    const valves = 4;
    for (let v = 0; v < valves; v++) {
      const vAng = (v / valves) * Math.PI * 2;
      const husk = buildSculptedCuppedPetal(
        podScale,
        podScale * 0.48,
        podScale * 0.28,
        THREE.MathUtils.lerp(-podScale * 0.14, podScale * 0.24, openness),
        colStem,
        colMain,
        colTip,
        rand
      );
      husk.rotateX(THREE.MathUtils.lerp(0.06, 0.92, openness));
      husk.rotateY(vAng);
      husk.applyMatrix4(mPod);
      parts.push(husk);
    }

    // Cluster of 6 Glossy Seeds exposed inside the split capsule
    for (let s = 0; s < 6; s++) {
      const sAng = s * golden;
      const sR = podScale * (s === 0 ? 0 : 0.18);
      const sY = podScale * (0.35 + (s % 3) * 0.16);
      const seed = new THREE.IcosahedronGeometry(podScale * 0.15, 1);
      seed.scale(0.88, 1.25, 0.88);
      seed.translate(Math.cos(sAng) * sR, sY, Math.sin(sAng) * sR);
      seed.applyMatrix4(mPod);
      const sStd = ensureStandardAttributes(seed);
      colorizeGeometryGradient(sStd, colFlower, colAccent, rand, 0.03);
      parts.push(sStd);
    }
  }

  return parts;
}

/**
 * 24. CARNIVOROUS NEPENTHES PITCHER TRAPS WITH PERISTOME & OPERCULUM ("carnivorous_nepenthes_pitchers")
 */
export function buildCarnivorousNepenthesPitchers(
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
  const pitcherCount = Math.max(2, Math.min(5, Math.round((el.spiralArms || 3))));
  const golden = 2.39996323;

  const baseCushion = buildSculptedCloudCushionCore(
    scale * 0.22,
    scale * 0.14,
    scale * 0.22,
    colStem,
    colMain,
    colTip,
    densityMult,
    rand
  );
  parts.push(baseCushion);

  for (let p = 0; p < pitcherCount; p++) {
    const yaw = p * golden;
    const pH = scale * (0.78 + (p === 0 ? 0.18 : 0));
    const pR = pH * 0.34;
    const offsetX = p === 0 ? 0 : Math.cos(yaw) * scale * 0.42;
    const offsetZ = p === 0 ? 0 : Math.sin(yaw) * scale * 0.42;
    const offsetY = p === 0 ? 0 : -scale * 0.12;

    // Curved tendril connecting base to bottom of pitcher
    if (p > 0) {
      parts.push(
        buildSmoothCurveTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(offsetX * 0.6, offsetY - pH * 0.18, offsetZ * 0.6),
            new THREE.Vector3(offsetX, offsetY, offsetZ),
          ],
          pR * 0.14,
          pR * 0.12,
          8,
          5,
          colStem,
          colMain,
          rand,
          0,
          0,
          false
        )
      );
    }

    // Sculpted Pitcher Body (swollen digestive belly -> narrow waist -> flared mouth)
    const bodyLathe = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(pR * 0.65, pH * 0.12),
        new THREE.Vector2(pR * 1.05, pH * 0.36),
        new THREE.Vector2(pR * 0.76, pH * 0.68),
        new THREE.Vector2(pR * 0.92, pH * 0.94),
        new THREE.Vector2(pR * 0.78, pH * 0.96),
        new THREE.Vector2(pR * 0.55, pH * 0.25),
        new THREE.Vector2(0.001, pH * 0.22),
      ],
      Math.max(10, Math.round(14 * densityMult))
    );
    bodyLathe.translate(offsetX, offsetY, offsetZ);
    const bStd = ensureStandardAttributes(bodyLathe);
    colorizeGeometryGradient(bStd, colMain, colTip, rand, 0.05);
    parts.push(bStd);

    // Ribbed Peristome Collar Torus around the pitcher mouth
    const peristome = new THREE.TorusGeometry(pR * 0.88, pR * 0.15, 8, 18);
    peristome.rotateX(Math.PI * 0.5 - 0.18);
    peristome.translate(offsetX, offsetY + pH * 0.95, offsetZ);
    const perStd = ensureStandardAttributes(peristome);
    colorizeGeometryGradient(perStd, colFlower, colAccent, rand, 0.04);
    parts.push(perStd);

    // Overhanging Operculum Lid above the mouth
    const lid = buildSculptedCuppedPetal(
      pR * 1.45,
      pR * 1.25,
      pR * 0.35,
      -pR * 0.45,
      colFlower,
      colTip,
      colAccent,
      rand
    );
    const mLid = new THREE.Matrix4()
      .makeTranslation(offsetX, offsetY + pH * 0.96, offsetZ - pR * 0.78)
      .multiply(new THREE.Matrix4().makeRotationX(0.95));
    lid.applyMatrix4(mLid);
    parts.push(lid);
  }

  return parts;
}

/**
 * 30. TOOTHED CARNIVOROUS JAW TRAP WITH MARGINAL CILIA ("toothed_venus_jaw_trap")
 */
export function buildToothedVenusJawTrap(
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
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.65, 0, 1);
  const trapR = scale * 0.72;
  const jawAngle = THREE.MathUtils.lerp(0.14, 1.05, openness);

  // Basal swollen pitcher/petiole pad at (0,0,0)
  const baseCup = new THREE.IcosahedronGeometry(trapR * 0.36, 1);
  baseCup.scale(1.1, 0.8, 0.85);
  const bcStd = ensureStandardAttributes(baseCup);
  colorizeGeometryGradient(bcStd, colStem, colMain, rand, 0.04);
  parts.push(bcStd);

  // Two hinged concave trap lobes with marginal interlocking teeth welded 100% into the exact petal rim!
  const lobeH = trapR * 1.35;
  const lobeMaxW = trapR * 1.05;
  const lobeBelly = trapR * 0.34;
  const lobeTipCup = -trapR * 0.25;

  for (const side of [-1, 1]) {
    const lobe = buildSculptedCuppedPetal(
      lobeH,
      lobeMaxW,
      lobeBelly,
      lobeTipCup,
      colMain,
      colFlower,
      colTip,
      rand
    );
    const lobeParts: THREE.BufferGeometry[] = [lobe];
    const teethPerMargin = Math.max(5, Math.round(6 * Math.min(1.2, densityMult)));

    // Place marginal cilia teeth along both left (s = -0.92) and right (s = +0.92) curved rims of the lobe
    for (const marginSign of [-0.92, 0.92]) {
      for (let t = 0; t < teethPerMargin; t++) {
        const v = 0.24 + ((t + 0.5) / teethPerMargin) * 0.68;
        // Exact same parametric rim formula as buildSculptedCuppedPetal so teeth are 100% fused to the blade!
        const wEnv = Math.max(
          0.18,
          Math.sin(Math.pow(v, 0.65) * Math.PI) * (1.0 - Math.pow(v, 3.0) * 0.25)
        );
        const halfW = lobeMaxW * 0.5 * wEnv;
        const centerZ = Math.sin(v * Math.PI) * lobeBelly + Math.pow(v, 1.35) * lobeTipCup;
        const centerY = v * lobeH * (1.0 - Math.max(0, -lobeTipCup / lobeH) * 0.15);
        const xEdge = marginSign * halfW;
        const zEdge = centerZ - Math.pow(marginSign, 2) * halfW * 0.45;

        const toothLen = trapR * (0.22 + Math.sin(v * Math.PI) * 0.14);
        const tooth = new THREE.ConeGeometry(toothLen * 0.13, toothLen, 5, 1);
        // Sink base slightly (-toothLen * 0.12) inside the blade margin so there is zero gap
        tooth.translate(0, toothLen * 0.38, 0);
        tooth.rotateX(-0.78);
        tooth.rotateZ(-marginSign * 0.48);
        tooth.translate(xEdge, centerY, zEdge);
        const tStd = ensureStandardAttributes(tooth);
        colorizeGeometryGradient(tStd, colTip, colAccent, rand, 0.02);
        lobeParts.push(tStd);
      }
    }
    const hingeMat = new THREE.Matrix4()
      .makeRotationY(side === 1 ? 0 : Math.PI)
      .multiply(new THREE.Matrix4().makeRotationX(jawAngle));
    lobeParts.forEach((g) => {
      g.applyMatrix4(hingeMat);
      parts.push(g);
    });
  }
  return parts;
}

/**
 * 31. CRATER TENTACLE ANEMONE CROWN ("crater_tentacle_anemone")
 */
export function buildCraterTentacleAnemone(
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
  const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.78, 0, 1);
  const crownR = scale * 0.95;

  // Concave crater oral disc
  const disc = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -crownR * 0.18),
      new THREE.Vector2(crownR * 0.45, 0),
      new THREE.Vector2(crownR * 0.54, crownR * 0.24),
      new THREE.Vector2(crownR * 0.36, crownR * 0.26),
      new THREE.Vector2(crownR * 0.14, crownR * 0.08),
      new THREE.Vector2(0.001, crownR * 0.04),
    ],
    14
  );
  const discStd = ensureStandardAttributes(disc);
  colorizeGeometryGradient(discStd, colStem, colFlower, rand, 0.04);
  parts.push(discStd);

  const tentCount = Math.max(20, Math.min(44, Math.round(30 * densityMult)));
  const golden = 2.39996323;
  for (let i = 0; i < tentCount; i++) {
    const isInner = i % 3 === 0;
    const isMid = i % 3 === 1;
    const ringTotal = tentCount;
    const yaw = (i / ringTotal) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const tLen = crownR * (isInner ? 0.78 : isMid ? 1.02 : 1.24);
    const spread = THREE.MathUtils.lerp(0.32, 1.18, openness);
    const baseR = crownR * (isInner ? 0.24 : isMid ? 0.36 : 0.48);
    const curl = Math.sin(i * golden) * 0.28;
    const midLift = isInner ? 0.56 : 0.44 - openness * 0.10;
    const tipLift = isInner
      ? THREE.MathUtils.lerp(0.98, 0.52, openness)
      : THREE.MathUtils.lerp(0.88, 0.28, openness);
    const pts = [
      new THREE.Vector3(Math.cos(yaw) * baseR, crownR * 0.18, Math.sin(yaw) * baseR),
      new THREE.Vector3(
        Math.cos(yaw + curl) * (baseR + tLen * 0.46 * spread),
        crownR * midLift,
        Math.sin(yaw + curl) * (baseR + tLen * 0.46 * spread)
      ),
      new THREE.Vector3(
        Math.cos(yaw - curl * 0.85) * (baseR + tLen * 0.96 * spread),
        crownR * tipLift,
        Math.sin(yaw - curl * 0.85) * (baseR + tLen * 0.96 * spread)
      ),
    ];
    parts.push(
      buildSmoothCurveTube(
        pts,
        crownR * (isInner ? 0.056 : 0.072),
        crownR * 0.015,
        12,
        7,
        isInner ? colFlower : colMain,
        isInner ? colAccent : colTip,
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
 * 32. BRANCHING CORAL CLAVARIA FINGERS ("coral_clavaria_fingers")
 */
export function buildCoralClavariaFingers(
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
  const isColumnColonyTip =
    el.stemStructure === 'multi_stalk_umbel_colony' &&
    el.surfaceElement === 'fleshy_tubercles_warts';
  const golden = 2.39996323;

  if (isColumnColonyTip) {
    // Tapered tuberculate dome & apical knobby polyps capping each coral spire smoothly
    const crownCap = new THREE.SphereGeometry(scale * 0.24, 10, 8);
    crownCap.scale(0.85, 1.35, 0.85);
    crownCap.translate(0, scale * 0.14, 0);
    const capStd = ensureStandardAttributes(crownCap);
    colorizeGeometryGradient(capStd, colMain, colTip, rand, 0.04);
    parts.push(capStd);

    const knobCount = 12;
    for (let k = 0; k < knobCount; k++) {
      const t = k / Math.max(1, knobCount - 1);
      const ang = k * golden;
      const rRing = scale * (0.20 * (1.0 - t * 0.65));
      const yKnob = scale * (0.04 + t * 0.34);
      const knobR = scale * (0.085 - t * 0.025);
      const knob = new THREE.IcosahedronGeometry(knobR, 1);
      knob.translate(Math.cos(ang) * rRing, yKnob, Math.sin(ang) * rRing);
      const kStd = ensureStandardAttributes(knob);
      colorizeGeometryGradient(kStd, colMain, k % 3 === 0 ? colFlower : colTip, rand, 0.04);
      parts.push(kStd);
    }
    return parts;
  }

  const fingers = Math.max(8, Math.min(20, Math.round(13 * densityMult)));
  const h = scale * 1.35;

  const basePad = new THREE.IcosahedronGeometry(scale * 0.28, 1);
  basePad.scale(1.25, 0.55, 1.25);
  const bpStd = ensureStandardAttributes(basePad);
  colorizeGeometryGradient(bpStd, colStem, colMain, rand, 0.03);
  parts.push(bpStd);

  for (let f = 0; f < fingers; f++) {
    const u = (f + 0.5) / fingers;
    const yaw = f * golden;
    const spread = scale * (0.12 + Math.sqrt(u) * 0.42);
    const fH = h * (0.62 + (1 - u) * 0.42 + rand() * 0.18);
    const pMid = new THREE.Vector3(Math.cos(yaw) * spread * 0.55, fH * 0.5, Math.sin(yaw) * spread * 0.55);
    const pTop = new THREE.Vector3(Math.cos(yaw) * spread, fH, Math.sin(yaw) * spread);
    parts.push(
      buildSmoothCurveTube(
        [new THREE.Vector3(0, 0, 0), pMid, pTop],
        scale * 0.085,
        scale * 0.042,
        10,
        6,
        colMain,
        f % 2 === 0 ? colTip : colFlower,
        rand,
        0,
        0,
        true
      )
    );
    // Forked twin sub-finger tip
    if (f % 2 === 0) {
      const subDir = yaw + (rand() - 0.5) * 0.6;
      const pSub = new THREE.Vector3(
        pMid.x + Math.cos(subDir) * scale * 0.22,
        fH * 0.88,
        pMid.z + Math.sin(subDir) * scale * 0.22
      );
      parts.push(
        buildSmoothCurveTube(
          [pMid, pSub],
          scale * 0.06,
          scale * 0.032,
          7,
          5,
          colFlower,
          colAccent,
          rand,
          0,
          0,
          true
        )
      );
    }
  }
  return parts;
}

/**
 * 33. SPINY FENESTRATED PODS WITH OCULAR PORES ("spiny_fenestrated_pods")
 */
export function buildSpinyFenestratedPods(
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
  const podCount = Math.max(2, Math.min(5, Math.round((el.padLayers || 3) * 0.65)));
  const golden = 2.39996323;

  for (let p = 0; p < podCount; p++) {
    const yaw = p * golden;
    const isMain = p === 0;
    const podH = scale * (isMain ? 1.15 : 0.78);
    const podR = podH * 0.44;
    const offX = isMain ? 0 : Math.cos(yaw) * scale * 0.36;
    const offZ = isMain ? 0 : Math.sin(yaw) * scale * 0.36;
    const offY = isMain ? scale * 0.12 : scale * (0.08 + p * 0.08);

    const pod = new THREE.IcosahedronGeometry(podR, 2);
    pod.scale(0.85, 1.38, 0.85);
    pod.translate(offX, offY + podH * 0.48, offZ);
    const pStd = ensureStandardAttributes(pod);
    colorizeGeometryGradient(pStd, colStem, colMain, rand, 0.06);
    parts.push(pStd);

    // Glowing fenestrated ocular rim on outer side
    const eye = new THREE.TorusGeometry(podR * 0.32, podR * 0.08, 6, 12);
    eye.rotateY(yaw);
    eye.translate(
      offX + Math.cos(yaw) * podR * 0.74,
      offY + podH * 0.56,
      offZ + Math.sin(yaw) * podR * 0.74
    );
    const eStd = ensureStandardAttributes(eye);
    colorizeGeometryGradient(eStd, colFlower, colAccent, rand, 0.03);
    parts.push(eStd);

    // Fine radiating defensive needles protruding from pod upper half
    const spineCount = Math.max(8, Math.round(14 * (0.5 + (el.thornDensity ?? 0.6)) * Math.min(1.2, densityMult)));
    for (let s = 0; s < spineCount; s++) {
      const sYaw = s * golden + p;
      const elev = 0.25 + (s / spineCount) * 1.05;
      const dir = new THREE.Vector3(
        Math.cos(sYaw) * Math.cos(elev),
        Math.sin(elev),
        Math.sin(sYaw) * Math.cos(elev)
      ).normalize();
      const sLen = podR * (0.65 + (el.thornLength || 0.9) * 0.55);
      const sp = new THREE.ConeGeometry(podR * 0.045, sLen, 4, 1);
      sp.translate(0, sLen * 0.5, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
      m.setPosition(
        offX + dir.x * podR * 0.68,
        offY + podH * 0.48 + dir.y * podR * 0.92,
        offZ + dir.z * podR * 0.68
      );
      sp.applyMatrix4(m);
      const spStd = ensureStandardAttributes(sp);
      colorizeGeometryGradient(spStd, colTip, colAccent, rand, 0.03);
      parts.push(spStd);
    }
  }
  return parts;
}
