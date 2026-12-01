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
  buildSculptedFleshyClawBlade,
} from './leafBlades';

import {
  buildSmoothCurveTube,
  resolveStemColor,
} from './shared';

/**
 * Builds a single AI-Synthesized Micro-Part at the tip of a ray, pedicel, or branchlet:
 * - 'iridescent_bubble': Translucent glassy bubble sphere + inner nucleus + 2-3 satellite micro-bubbles
 * - 'dewy_droplet': Elongated tear/nectar drop with bright specular crown
 * - 'micro_floret_star': 5-6 pointed star floret with central stamen dot
 * - 'cupped_bell_calyx': Hanging miniature bell/cup flower with protruding clapper
 * - 'faceted_crystal_gem': Double-terminated hexagonal crystal prism
 * - 'spotted_spore_dome': Miniature umbrella dome cap
 * - 'lanceolate_blade': Pointed bract/leaf tip
 */
export function buildSynthesizedTipPrimitive(
  primitiveType: string,
  tipRadius: number,
  pos: THREE.Vector3,
  dir: THREE.Vector3,
  colCore: string,
  colOuter: string,
  colHighlight: string,
  densityMult: number,
  rand: () => number,
  openness = 0.72
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const qAlign = new THREE.Quaternion().setFromUnitVectors(upVec, dir.clone().normalize());
  const matAlign = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
  matAlign.setPosition(pos.x, pos.y, pos.z);

  if (primitiveType === 'iridescent_bubble' || primitiveType === 'dewy_droplet') {
    const isDroplet = primitiveType === 'dewy_droplet';
    const detail = densityMult >= 0.95 ? 2 : 1;
    // 1. Main Glassy Bubble / Dewy Sphere welded onto the ray tip
    const mainSphere = new THREE.IcosahedronGeometry(tipRadius, detail);
    if (isDroplet) {
      mainSphere.scale(0.84, 1.32, 0.84);
      mainSphere.translate(0, tipRadius * 0.35, 0);
    } else {
      mainSphere.translate(0, tipRadius * 0.55, 0);
    }
    mainSphere.applyMatrix4(matAlign);
    const mainStd = ensureStandardAttributes(mainSphere);
    colorizeGeometryGradient(mainStd, colCore, colOuter, rand, 0.05);
    parts.push(mainStd);

    // 2. Inner Luminous Nucleus / Refracting Core inside the bubble
    const innerCore = new THREE.IcosahedronGeometry(tipRadius * 0.48, 0);
    innerCore.translate(0, tipRadius * (isDroplet ? 0.25 : 0.45), 0);
    innerCore.applyMatrix4(matAlign);
    const coreStd = ensureStandardAttributes(innerCore);
    colorizeGeometryGradient(coreStd, colHighlight, colCore, rand, 0.02);
    parts.push(coreStd);

    // 3. Satellite Micro-Bubbles / Dew Pearls clustered directly on the main bubble surface (welded!)
    const satCount = isDroplet ? 1 : 2 + (rand() > 0.45 ? 1 : 0);
    for (let s = 0; s < satCount; s++) {
      const satAng = s * 2.39996 + rand() * 0.8;
      const satElev = 0.25 + rand() * 0.95;
      const satR = tipRadius * (0.28 + rand() * 0.22);
      const dist = tipRadius * 0.86; // Welded into the outer shell of the main bubble
      const localOffset = new THREE.Vector3(
        Math.cos(satAng) * Math.sin(satElev) * dist,
        tipRadius * 0.55 + Math.cos(satElev) * dist,
        Math.sin(satAng) * Math.sin(satElev) * dist
      );
      const satGeo = new THREE.IcosahedronGeometry(satR, detail > 1 ? 1 : 0);
      satGeo.translate(localOffset.x, localOffset.y, localOffset.z);
      satGeo.applyMatrix4(matAlign);
      const satStd = ensureStandardAttributes(satGeo);
      colorizeGeometryGradient(satStd, colOuter, colHighlight, rand, 0.04);
      parts.push(satStd);
    }
    return parts;
  }

  if (primitiveType === 'micro_floret_star') {
    const petalCount = 5;
    const op = THREE.MathUtils.clamp(openness, 0, 1);
    const centerDisk = new THREE.IcosahedronGeometry(tipRadius * 0.42, 1);
    centerDisk.scale(1.0, 0.55, 1.0);
    centerDisk.applyMatrix4(matAlign);
    const diskStd = ensureStandardAttributes(centerDisk);
    colorizeGeometryGradient(diskStd, colCore, colHighlight, rand, 0.03);
    parts.push(diskStd);

    for (let p = 0; p < petalCount; p++) {
      const pAng = (p / petalCount) * Math.PI * 2;
      const petal = buildCustomContouredLeaf(
        tipRadius * 1.45,
        0.52,
        1,
        THREE.MathUtils.lerp(-0.18, 0.42, op),
        colCore,
        colOuter,
        rand
      );
      const mLocal = new THREE.Matrix4()
        .makeRotationY(pAng)
        .multiply(new THREE.Matrix4().makeRotationX(THREE.MathUtils.lerp(0.18, 1.28, op)));
      petal.applyMatrix4(mLocal);
      petal.applyMatrix4(matAlign);
      parts.push(petal);
    }
    return parts;
  }

  if (primitiveType === 'cupped_bell_calyx') {
    const op = THREE.MathUtils.clamp(openness, 0, 1);
    const bellH = tipRadius * 2.1;
    const bellR = tipRadius * 1.15;
    const mouthFlare = THREE.MathUtils.lerp(0.45, 1.32, op);
    const waistFlare = THREE.MathUtils.lerp(0.55, 0.95, op);
    const bellLathe = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(bellR * 0.35, bellH * 0.18),
        new THREE.Vector2(bellR * 0.72 * waistFlare, bellH * 0.55),
        new THREE.Vector2(bellR * 0.68 * waistFlare, bellH * 0.82),
        new THREE.Vector2(bellR * mouthFlare, bellH * 1.0),
      ],
      8
    );
    bellLathe.applyMatrix4(matAlign);
    const bellStd = ensureStandardAttributes(bellLathe);
    colorizeGeometryGradient(bellStd, colCore, colOuter, rand, 0.04);
    parts.push(bellStd);

    // Glowing clapper stamen inside the bell
    const clapper = new THREE.IcosahedronGeometry(tipRadius * 0.36, 0);
    clapper.scale(0.8, 1.6, 0.8);
    clapper.translate(0, bellH * 0.95, 0);
    clapper.applyMatrix4(matAlign);
    const clapStd = ensureStandardAttributes(clapper);
    colorizeGeometryGradient(clapStd, colHighlight, colOuter, rand, 0.03);
    parts.push(clapStd);
    return parts;
  }

  if (primitiveType === 'faceted_crystal_gem') {
    const gemH = tipRadius * 2.4;
    const gemR = tipRadius * 0.75;
    const gem = new THREE.ConeGeometry(gemR, gemH, 6, 1);
    gem.translate(0, gemH * 0.42, 0);
    gem.applyMatrix4(matAlign);
    const gemStd = ensureStandardAttributes(gem);
    colorizeGeometryGradient(gemStd, colCore, colHighlight, rand, 0.03);
    parts.push(gemStd);
    return parts;
  }

  if (primitiveType === 'scifi_plasma_orb') {
    const detail = densityMult >= 0.9 ? 2 : 1;
    const orb = new THREE.IcosahedronGeometry(tipRadius * 1.05, detail);
    orb.translate(0, tipRadius * 0.65, 0);
    orb.applyMatrix4(matAlign);
    const orbStd = ensureStandardAttributes(orb);
    colorizeGeometryGradient(orbStd, colCore, colHighlight, rand, 0.04);
    parts.push(orbStd);

    // Two intersecting orbital energy rings around the plasma orb
    for (let r = 0; r < 2; r++) {
      const ring = new THREE.TorusGeometry(tipRadius * 1.38, tipRadius * 0.09, 6, 16);
      ring.rotateX(r === 0 ? 0.65 : -0.65);
      ring.rotateZ(r === 0 ? 0.4 : -0.4);
      ring.translate(0, tipRadius * 0.65, 0);
      ring.applyMatrix4(matAlign);
      const ringStd = ensureStandardAttributes(ring);
      colorizeGeometryGradient(ringStd, colOuter, colHighlight, rand, 0.02);
      parts.push(ringStd);
    }
    return parts;
  }

  if (primitiveType === 'spiked_seed_burr') {
    const burrCore = new THREE.IcosahedronGeometry(tipRadius * 0.85, 1);
    burrCore.translate(0, tipRadius * 0.6, 0);
    burrCore.applyMatrix4(matAlign);
    const burrStd = ensureStandardAttributes(burrCore);
    colorizeGeometryGradient(burrStd, colCore, colOuter, rand, 0.04);
    parts.push(burrStd);

    const spikeCount = 12;
    const golden = 2.39996323;
    for (let s = 0; s < spikeCount; s++) {
      const v = (s + 0.5) / spikeCount;
      const phi = Math.acos(1 - 2 * v);
      const theta = s * golden;
      const sx = Math.sin(phi) * Math.cos(theta);
      const sy = Math.cos(phi);
      const sz = Math.sin(phi) * Math.sin(theta);
      const spCone = new THREE.ConeGeometry(tipRadius * 0.16, tipRadius * 0.95, 4, 1);
      spCone.translate(0, tipRadius * 0.45, 0);
      const qSp = new THREE.Quaternion().setFromUnitVectors(
        upVec,
        new THREE.Vector3(sx, sy, sz).normalize()
      );
      const mSp = new THREE.Matrix4().makeRotationFromQuaternion(qSp);
      mSp.setPosition(sx * tipRadius * 0.65, tipRadius * 0.6 + sy * tipRadius * 0.65, sz * tipRadius * 0.65);
      spCone.applyMatrix4(mSp);
      spCone.applyMatrix4(matAlign);
      const spStd = ensureStandardAttributes(spCone);
      colorizeGeometryGradient(spStd, colOuter, colHighlight, rand, 0.03);
      parts.push(spStd);
    }
    return parts;
  }

  if (primitiveType === 'winged_helicoid_seed') {
    const nut = new THREE.IcosahedronGeometry(tipRadius * 0.58, 1);
    nut.scale(0.85, 1.25, 0.7);
    nut.translate(0, tipRadius * 0.35, 0);
    nut.applyMatrix4(matAlign);
    const nutStd = ensureStandardAttributes(nut);
    colorizeGeometryGradient(nutStd, colCore, colOuter, rand, 0.04);
    parts.push(nutStd);

    for (const side of [-1, 1]) {
      const wing = buildCustomContouredLeaf(
        tipRadius * 2.3,
        0.48,
        1,
        0.22,
        colOuter,
        colHighlight,
        rand
      );
      const mW = new THREE.Matrix4()
        .makeTranslation(0, tipRadius * 0.35, 0)
        .multiply(new THREE.Matrix4().makeRotationZ(side * 0.68))
        .multiply(new THREE.Matrix4().makeRotationY(side * 0.25));
      wing.applyMatrix4(mW);
      wing.applyMatrix4(matAlign);
      parts.push(wing);
    }
    return parts;
  }

  if (primitiveType === 'crowned_pomegranate_pod') {
    const pod = new THREE.IcosahedronGeometry(tipRadius * 0.95, 2);
    pod.scale(1.0, 1.12, 1.0);
    pod.translate(0, tipRadius * 0.75, 0);
    pod.applyMatrix4(matAlign);
    const podStd = ensureStandardAttributes(pod);
    colorizeGeometryGradient(podStd, colCore, colOuter, rand, 0.04);
    parts.push(podStd);

    const teeth = 6;
    for (let t = 0; t < teeth; t++) {
      const tAng = (t / teeth) * Math.PI * 2;
      const tooth = new THREE.ConeGeometry(tipRadius * 0.2, tipRadius * 0.65, 4, 1);
      const mT = new THREE.Matrix4()
        .makeTranslation(
          Math.cos(tAng) * tipRadius * 0.38,
          tipRadius * 1.75,
          Math.sin(tAng) * tipRadius * 0.38
        )
        .multiply(new THREE.Matrix4().makeRotationY(-tAng))
        .multiply(new THREE.Matrix4().makeRotationZ(-0.32));
      tooth.applyMatrix4(mT);
      tooth.applyMatrix4(matAlign);
      const tStd = ensureStandardAttributes(tooth);
      colorizeGeometryGradient(tStd, colOuter, colHighlight, rand, 0.03);
      parts.push(tStd);
    }
    return parts;
  }

  if (primitiveType === 'recurved_thorn_claw') {
    const clawPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, tipRadius * 1.1, tipRadius * 0.25),
      new THREE.Vector3(0, tipRadius * 1.85, tipRadius * 0.95),
      new THREE.Vector3(0, tipRadius * 1.55, tipRadius * 1.45),
    ];
    const claw = buildSmoothCurveTube(
      clawPts,
      tipRadius * 0.42,
      0.003,
      6,
      5,
      colCore,
      colHighlight,
      rand,
      4,
      0.1,
      true
    );
    claw.applyMatrix4(matAlign);
    parts.push(claw);
    return parts;
  }

  if (primitiveType === 'feathery_pappus_plume') {
    const achene = new THREE.ConeGeometry(tipRadius * 0.24, tipRadius * 0.7, 5, 1);
    achene.translate(0, tipRadius * 0.25, 0);
    achene.applyMatrix4(matAlign);
    const acStd = ensureStandardAttributes(achene);
    colorizeGeometryGradient(acStd, colCore, colOuter, rand, 0.03);
    parts.push(acStd);

    const plumes = 9;
    for (let p = 0; p < plumes; p++) {
      const pAng = (p / plumes) * Math.PI * 2;
      const pEnd = new THREE.Vector3(
        Math.cos(pAng) * tipRadius * 1.25,
        tipRadius * 1.85,
        Math.sin(pAng) * tipRadius * 1.25
      );
      const plumeTube = buildSmoothCurveTube(
        [
          new THREE.Vector3(0, tipRadius * 0.45, 0),
          pEnd.clone().multiplyScalar(0.55),
          pEnd,
        ],
        tipRadius * 0.06,
        0.002,
        4,
        4,
        colOuter,
        colHighlight,
        rand,
        0,
        0,
        true
      );
      plumeTube.applyMatrix4(matAlign);
      parts.push(plumeTube);
    }
    return parts;
  }

  if (primitiveType === 'sucker_tentacle_cup') {
    const cup = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(tipRadius * 0.55, tipRadius * 0.25),
        new THREE.Vector2(tipRadius * 0.95, tipRadius * 0.65),
        new THREE.Vector2(tipRadius * 0.72, tipRadius * 0.85),
        new THREE.Vector2(tipRadius * 0.25, tipRadius * 0.35),
        new THREE.Vector2(0.001, tipRadius * 0.32),
      ],
      10
    );
    cup.applyMatrix4(matAlign);
    const cupStd = ensureStandardAttributes(cup);
    colorizeGeometryGradient(cupStd, colCore, colHighlight, rand, 0.04);
    parts.push(cupStd);
    return parts;
  }

  if (primitiveType === 'granulated_berry_cluster') {
    const core = new THREE.IcosahedronGeometry(tipRadius * 0.62, 1);
    core.translate(0, tipRadius * 0.65, 0);
    core.applyMatrix4(matAlign);
    const coreStd = ensureStandardAttributes(core);
    colorizeGeometryGradient(coreStd, colCore, colOuter, rand, 0.04);
    parts.push(coreStd);

    const drupeCount = Math.max(7, Math.round(10 * Math.min(1.2, densityMult)));
    const drupeDetail = densityMult >= 1.15 ? 1 : 0;
    const golden = 2.39996323;
    for (let d = 0; d < drupeCount; d++) {
      const u = (d + 0.5) / drupeCount;
      const phi = Math.acos(1 - 1.65 * u);
      const theta = d * golden;
      const dist = tipRadius * 0.68;
      const drupeR = tipRadius * (0.28 + (1 - u * 0.35) * 0.08);
      const drupe = new THREE.IcosahedronGeometry(drupeR, drupeDetail);
      drupe.translate(
        Math.cos(theta) * Math.sin(phi) * dist,
        tipRadius * 0.65 + Math.cos(phi) * dist,
        Math.sin(theta) * Math.sin(phi) * dist
      );
      drupe.applyMatrix4(matAlign);
      const dStd = ensureStandardAttributes(drupe);
      colorizeGeometryGradient(dStd, colOuter, colHighlight, rand, 0.05);
      parts.push(dStd);
    }
    return parts;
  }

  if (primitiveType === 'fuzzy_pom_floret_tuft') {
    const core = new THREE.IcosahedronGeometry(tipRadius * 0.52, 1);
    core.translate(0, tipRadius * 0.55, 0);
    core.applyMatrix4(matAlign);
    const coreStd = ensureStandardAttributes(core);
    colorizeGeometryGradient(coreStd, colCore, colOuter, rand, 0.03);
    parts.push(coreStd);

    const bristleCount = Math.max(14, Math.round(22 * Math.min(1.25, densityMult)));
    const golden = 2.39996323;
    for (let b = 0; b < bristleCount; b++) {
      const u = (b + 0.5) / bristleCount;
      const phi = Math.acos(1 - 1.55 * u);
      const theta = b * golden;
      const dirB = new THREE.Vector3(
        Math.cos(theta) * Math.sin(phi),
        Math.cos(phi),
        Math.sin(theta) * Math.sin(phi)
      ).normalize();
      const bLen = tipRadius * (0.85 + rand() * 0.45);
      const cone = new THREE.ConeGeometry(tipRadius * 0.075, bLen, 4, 1);
      cone.translate(0, bLen * 0.5, 0);
      const qB = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirB);
      const mB = new THREE.Matrix4().makeRotationFromQuaternion(qB);
      mB.setPosition(0, tipRadius * 0.55, 0);
      cone.applyMatrix4(mB);
      cone.applyMatrix4(matAlign);
      const bStd = ensureStandardAttributes(cone);
      colorizeGeometryGradient(bStd, colOuter, colHighlight, rand, 0.04);
      parts.push(bStd);
    }
    return parts;
  }

  if (primitiveType === 'none') {
    return parts;
  }

  if (primitiveType === 'spotted_spore_dome') {
    const capR = tipRadius * 1.15;
    const capH = tipRadius * 0.85;
    const domeProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.001, -capH * 0.08),
      new THREE.Vector2(capR * 0.52, -capH * 0.05),
      new THREE.Vector2(capR * 0.98, 0),
      new THREE.Vector2(capR * 1.0, capH * 0.25),
      new THREE.Vector2(capR * 0.72, capH * 0.72),
      new THREE.Vector2(capR * 0.34, capH * 0.94),
      new THREE.Vector2(0.001, capH),
    ];
    const capLathe = new THREE.LatheGeometry(domeProfile, 14);
    capLathe.applyMatrix4(matAlign);
    const capStd = ensureStandardAttributes(capLathe);
    colorizeGeometryGradient(capStd, colCore, colOuter, rand, 0.04);
    parts.push(capStd);

    const goldenSpot = 2.39996323;
    for (let sp = 0; sp < 7; sp++) {
      const spFrac = 0.22 + (sp / 7) * 0.65;
      const spAng = sp * goldenSpot;
      const spR = capR * Math.cos(spFrac * Math.PI * 0.46) * 0.88;
      const spY = capH * (0.14 + Math.sin(spFrac * Math.PI * 0.46) * 0.82);
      const wart = new THREE.IcosahedronGeometry(capR * 0.13, 1);
      wart.scale(1.15, 0.55, 1.15);
      wart.translate(Math.cos(spAng) * spR, spY, Math.sin(spAng) * spR);
      wart.applyMatrix4(matAlign);
      const wStd = ensureStandardAttributes(wart);
      colorizeGeometryGradient(wStd, '#f8fafc', colHighlight, rand, 0.02);
      parts.push(wStd);
    }
    return parts;
  }

  if (primitiveType === 'bryophyte_moss_pad') {
    const padR = tipRadius * 1.18;
    const pad = new THREE.IcosahedronGeometry(padR, 2);
    pad.scale(1.12, 0.58, 1.12);
    pad.translate(0, padR * 0.25, 0);
    pad.applyMatrix4(matAlign);
    const padStd = ensureStandardAttributes(pad);
    colorizeGeometryGradient(padStd, '#14532d', '#84cc16', rand, 0.06);
    parts.push(padStd);

    for (let f = 0; f < 6; f++) {
      const fAng = (f / 6) * Math.PI * 2 + 0.3;
      const fDist = padR * (0.25 + (f % 2) * 0.32);
      const fH = padR * (0.65 + (f % 3) * 0.22);
      const stalk = buildSmoothCurveTube(
        [
          new THREE.Vector3(Math.cos(fAng) * fDist, padR * 0.22, Math.sin(fAng) * fDist),
          new THREE.Vector3(Math.cos(fAng) * (fDist + padR * 0.14), fH * 0.72, Math.sin(fAng) * (fDist + padR * 0.14)),
          new THREE.Vector3(Math.cos(fAng) * (fDist + padR * 0.24), fH, Math.sin(fAng) * (fDist + padR * 0.24)),
        ],
        padR * 0.045,
        padR * 0.015,
        5,
        4,
        '#4d7c0f',
        '#bef264',
        rand,
        0,
        0,
        true
      );
      stalk.applyMatrix4(matAlign);
      parts.push(stalk);
    }
    return parts;
  }

  // Fallback: lanceolate blade or miniature dome
  const blade = buildCustomContouredLeaf(
    tipRadius * 1.8,
    0.48,
    1,
    0.25,
    colCore,
    colOuter,
    rand
  );
  blade.applyMatrix4(matAlign);
  parts.push(blade);
  return parts;
}

/**
 * Builds AI-Synthesized Basal Foliage welded around the stem base at y = 0:
 * - 'long_grass_blades': Long arching V-channeled green grass/allium blades + stem-clasping leaves (matches image_290829a3.png!)
 * - 'broad_rosette_leaves': Broad contoured rosette leaves around the base
 * - 'spiny_succulent_claws': Thick succulent basal claws
 * - 'fern_fiddleheads': Coiled basal fern fronds
 * - 'baby_umbel_sprouts': Miniature secondary stalks with baby bubble/dome buds at the base
 */
export function buildSynthesizedBasalFoliage(
  el: CustomBotanicalElement,
  H: number,
  R: number,
  mainStemCurve: THREE.CatmullRomCurve3 | null,
  colStem: string,
  colStemDark: string,
  colMain: string,
  colTip: string,
  colFlower: string,
  colAccent: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const isMarineCanopy =
    el.canopyElement === 'coral_clavaria_fingers' ||
    el.canopyElement === 'crater_tentacle_anemone' ||
    el.canopyElement === 'perforated_blossom_urn';
  const basalType =
    el.synthesizedBasalFoliage ||
    (!isMarineCanopy &&
    (el.stemStructure === 'herbaceous_curved_stalk' || el.canopyElement === 'spherical_bubble_umbel')
      ? 'long_grass_blades'
      : 'none');

  if (basalType === 'none') return parts;

  // Resolve a rich chlorophyll green (or succulent glaucous hue for Agave/Aloe) for basal foliage blades
  const useMainSucculentHue =
    basalType === 'spiny_succulent_claws' && Boolean(colMain && colMain !== '#000000');
  const colBladeBase = useMainSucculentHue
    ? '#' + new THREE.Color(colMain).multiplyScalar(0.72).getHexString()
    : resolveStemColor(colStemDark, true);
  const colBladeMid = useMainSucculentHue ? colMain : resolveStemColor(colStem, true);
  const colBladeTip = useMainSucculentHue
    ? colTip || '#' + new THREE.Color(colMain).lerp(new THREE.Color('#a3b899'), 0.35).getHexString()
    : '#' + new THREE.Color(colBladeMid).lerp(new THREE.Color('#84cc16'), 0.42).getHexString();

  const bladeCount = Math.max(
    8,
    Math.min(
      30,
      Math.round((el.basalLeafCount || 16) * Math.min(1.3, Math.max(0.7, densityMult)))
    )
  );
  const lenMult = THREE.MathUtils.clamp(el.basalLeafLength ?? 1.0, 0.35, 2.0);
  const golden = 2.39996323;

  if (basalType === 'long_grass_blades' || basalType === 'spiny_succulent_claws') {
    const isSpiny = basalType === 'spiny_succulent_claws';
    for (let b = 0; b < bladeCount; b++) {
      const u = b / Math.max(1, bladeCount - 1);
      const yaw = b * golden + (rand() - 0.5) * 0.18;
      const radDir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));

      const bladeH = isSpiny
        ? H * (0.14 + (1.0 - u * 0.55) * 0.16) * lenMult * (0.9 + rand() * 0.2)
        : H * (0.22 + (1.0 - u * 0.55) * 0.26) * lenMult * (0.88 + rand() * 0.22);
      const spread = isSpiny
        ? H * (0.16 + u * 0.22) * lenMult * (0.9 + rand() * 0.2)
        : H * (0.11 + u * 0.24) * lenMult * (0.88 + rand() * 0.22);
      const baseDist = R * (0.18 + u * 0.55);

      const bPts = [
        new THREE.Vector3(radDir.x * baseDist, -0.03, radDir.z * baseDist),
        new THREE.Vector3(radDir.x * (baseDist + spread * 0.35), bladeH * 0.42, radDir.z * (baseDist + spread * 0.35)),
        new THREE.Vector3(radDir.x * (baseDist + spread * 0.76), bladeH * 0.82, radDir.z * (baseDist + spread * 0.76)),
        new THREE.Vector3(radDir.x * (baseDist + spread * 1.08), bladeH * (0.94 - u * 0.14), radDir.z * (baseDist + spread * 1.08)),
      ];

      const halfW = isSpiny
        ? Math.max(R * 0.68, H * 0.042) * (1.0 - u * 0.28)
        : R * 0.21 * (1.0 - u * 0.25);
      const thick = halfW * (isSpiny ? 0.38 : 0.28);

      const bladeGeos = buildSculptedFleshyClawBlade(
        bPts,
        radDir,
        halfW,
        thick,
        8,
        colBladeBase,
        colBladeMid,
        colBladeTip,
        colBladeTip,
        isSpiny ? 0.65 : 0.0,
        0.8,
        rand
      );
      parts.push(...bladeGeos);
    }

    // Also add 3 stem-clasping cauline leaves rising directly off the lower 30% of the curved stalk (just like image_290829a3.png!)
    if (mainStemCurve && !isSpiny) {
      for (let c = 0; c < 3; c++) {
        const tStem = 0.12 + c * 0.09;
        const pt = mainStemCurve.getPointAt(tStem);
        const yaw = c * 2.15 + 0.4;
        const radDir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
        const cLen = H * (0.24 - c * 0.04) * lenMult;
        const cSpread = cLen * 0.62;
        const cPts = [
          pt.clone(),
          new THREE.Vector3(pt.x + radDir.x * cSpread * 0.38, pt.y + cLen * 0.45, pt.z + radDir.z * cSpread * 0.38),
          new THREE.Vector3(pt.x + radDir.x * cSpread * 0.82, pt.y + cLen * 0.85, pt.z + radDir.z * cSpread * 0.82),
          new THREE.Vector3(pt.x + radDir.x * cSpread * 1.05, pt.y + cLen * 0.92, pt.z + radDir.z * cSpread * 1.05),
        ];
        const cGeos = buildSculptedFleshyClawBlade(
          cPts,
          radDir,
          R * 0.19,
          R * 0.05,
          7,
          colBladeBase,
          colBladeMid,
          colBladeTip,
          colBladeTip,
          0,
          0.5,
          rand
        );
        parts.push(...cGeos);
      }
    }
    return parts;
  }

  if (basalType === 'broad_rosette_leaves' || basalType === 'fern_fiddleheads') {
    for (let b = 0; b < bladeCount; b++) {
      const yaw = b * golden;
      const u = b / bladeCount;
      const lLen = H * (0.24 + (1 - u) * 0.16) * lenMult;
      const leaf = buildCustomContouredLeaf(
        lLen,
        basalType === 'fern_fiddleheads' ? 0.38 : 0.68,
        basalType === 'fern_fiddleheads' ? 5 : 3,
        0.42,
        colBladeBase,
        colBladeTip,
        rand
      );
      const m = new THREE.Matrix4()
        .makeTranslation(Math.cos(yaw) * R * 0.25, R * 0.15, Math.sin(yaw) * R * 0.25)
        .multiply(new THREE.Matrix4().makeRotationY(yaw))
        .multiply(new THREE.Matrix4().makeRotationX(0.65 + u * 0.45));
      leaf.applyMatrix4(m);
      parts.push(leaf);
    }
    return parts;
  }

  if (basalType === 'baby_umbel_sprouts') {
    const sproutCount = Math.max(3, Math.min(8, Math.round(bladeCount * 0.35)));
    for (let s = 0; s < sproutCount; s++) {
      const yaw = s * golden + 0.3;
      const sH = H * (0.18 + (s % 3) * 0.07) * lenMult;
      const dist = R * (0.65 + s * 0.22);
      const p0 = new THREE.Vector3(Math.cos(yaw) * dist * 0.5, -0.03, Math.sin(yaw) * dist * 0.5);
      const p1 = new THREE.Vector3(Math.cos(yaw) * dist * 0.85, sH * 0.55, Math.sin(yaw) * dist * 0.85);
      const p2 = new THREE.Vector3(Math.cos(yaw) * dist, sH, Math.sin(yaw) * dist);
      parts.push(
        buildSmoothCurveTube([p0, p1, p2], R * 0.14, R * 0.07, 6, 5, colBladeBase, colBladeMid, rand, 4, 0.08, false)
      );
      const tipParts = buildSynthesizedTipPrimitive(
        el.synthesizedTipPrimitive || 'iridescent_bubble',
        R * 0.26,
        p2,
        new THREE.Vector3(0, 1, 0),
        colMain,
        colFlower,
        colAccent,
        densityMult,
        rand,
        el.petalOpenness ?? 0.72
      );
      parts.push(...tipParts);
    }
  }

  return parts;
}

/**
 * Distinctive signature color palettes and scales for each tip primitive,
 * ensuring Part Picker miniatures render isolated, high-contrast, macro 3D views.
 */
export const TIP_SIGNATURE_PALETTES: Record<
  string,
  {
    stem: string;
    core: string;
    outer: string;
    highlight: string;
    radius: number;
    openness?: number;
  }
> = {
  iridescent_bubble: {
    stem: '#0f766e',
    core: '#38bdf8',
    outer: '#c084fc',
    highlight: '#ffffff',
    radius: 0.95,
  },
  dewy_droplet: {
    stem: '#15803d',
    core: '#fbbf24',
    outer: '#f59e0b',
    highlight: '#ffffff',
    radius: 0.95,
  },
  micro_floret_star: {
    stem: '#166534',
    core: '#facc15',
    outer: '#f43f5e',
    highlight: '#ffe4e6',
    radius: 0.9,
    openness: 0.95,
  },
  cupped_bell_calyx: {
    stem: '#1e3a5f',
    core: '#06b6d4',
    outer: '#38bdf8',
    highlight: '#f43f5e',
    radius: 0.85,
    openness: 0.85,
  },
  faceted_crystal_gem: {
    stem: '#312e81',
    core: '#a855f7',
    outer: '#06b6d4',
    highlight: '#ffffff',
    radius: 0.85,
  },
  spotted_spore_dome: {
    stem: '#e2e8f0',
    core: '#dc2626',
    outer: '#ef4444',
    highlight: '#fef9c3',
    radius: 0.9,
  },
  lanceolate_blade: {
    stem: '#14532d',
    core: '#059669',
    outer: '#84cc16',
    highlight: '#6ee7b7',
    radius: 0.95,
  },
  bryophyte_moss_pad: {
    stem: '#78350f',
    core: '#4d7c0f',
    outer: '#84cc16',
    highlight: '#bef264',
    radius: 0.95,
  },
  scifi_plasma_orb: {
    stem: '#0f172a',
    core: '#00f0ff',
    outer: '#8b5cf6',
    highlight: '#ffffff',
    radius: 0.9,
  },
  spiked_seed_burr: {
    stem: '#78350f',
    core: '#92400e',
    outer: '#d97706',
    highlight: '#fde047',
    radius: 0.85,
  },
  winged_helicoid_seed: {
    stem: '#713f12',
    core: '#92400e',
    outer: '#10b981',
    highlight: '#a3e635',
    radius: 0.9,
  },
  crowned_pomegranate_pod: {
    stem: '#78350f',
    core: '#991b1b',
    outer: '#e11d48',
    highlight: '#f59e0b',
    radius: 0.9,
  },
  recurved_thorn_claw: {
    stem: '#334155',
    core: '#1e293b',
    outer: '#b91c1c',
    highlight: '#fca5a5',
    radius: 0.9,
  },
  feathery_pappus_plume: {
    stem: '#475569',
    core: '#334155',
    outer: '#f8fafc',
    highlight: '#ffffff',
    radius: 0.9,
  },
  sucker_tentacle_cup: {
    stem: '#881337',
    core: '#f472b6',
    outer: '#fb7185',
    highlight: '#fda4af',
    radius: 0.88,
  },
  granulated_berry_cluster: {
    stem: '#14532d',
    core: '#581c87',
    outer: '#c026d3',
    highlight: '#f472b6',
    radius: 0.88,
  },
  fuzzy_pom_floret_tuft: {
    stem: '#15803d',
    core: '#d97706',
    outer: '#facc15',
    highlight: '#fef08a',
    radius: 0.88,
  },
};

/**
 * Builds an isolated macro 3D Group for a single SynthesizedTipPrimitive atop a short pedicel,
 * so Part Picker thumbnails clearly depict the exact 3D shape of each tip primitive.
 */
export function buildIsolatedTipPreviewGroup(
  primitiveType: string,
  colors: {
    trunk?: string;
    main?: string;
    tip?: string;
    flower?: string;
    accent?: string;
  } = {}
): THREE.Group {
  let s = 4242;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const sig = TIP_SIGNATURE_PALETTES[primitiveType] || {
    stem: colors.trunk || '#3f6212',
    core: colors.tip || '#86efac',
    outer: colors.flower || '#f472b6',
    highlight: colors.accent || '#38bdf8',
    radius: 0.88,
    openness: 0.85,
  };

  const group = new THREE.Group();
  // Small, subtle pedicel base receptacle at the bottom
  const pedicelPts = [
    new THREE.Vector3(0, -0.28, 0),
    new THREE.Vector3(0.012, -0.14, 0.008),
    new THREE.Vector3(0, 0, 0),
  ];
  const stemGeo = buildSmoothCurveTube(
    pedicelPts,
    0.055,
    0.035,
    8,
    6,
    sig.stem,
    sig.core,
    rand,
    3,
    0.04,
    false
  );
  const stemMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.45,
    metalness: 0.05,
  });
  group.add(new THREE.Mesh(stemGeo, stemMat));

  // The tip primitive sits squarely at (0, 0, 0) pointing UP (0, 1, 0)
  const tipParts = buildSynthesizedTipPrimitive(
    primitiveType,
    sig.radius,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
    sig.core,
    sig.outer,
    sig.highlight,
    1.15,
    rand,
    sig.openness ?? 0.85
  );

  if (tipParts.length > 0) {
    const tipMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    tipParts.forEach((geo) => {
      group.add(new THREE.Mesh(geo, tipMat));
    });
  }

  return group;
}
