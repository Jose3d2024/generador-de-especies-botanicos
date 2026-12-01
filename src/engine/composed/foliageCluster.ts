import * as THREE from 'three';

import {
  CustomBotanicalElement,
} from '../../types/botany';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

import {
  buildCarnivorousNepenthesPitchers,
  buildCoralClavariaFingers,
  buildCraterTentacleAnemone,
  buildDehiscentSeedPodsAndCoronas,
  buildSciFiPlasmaGlobeCluster,
  buildSciFiVoronoiOvaBalloons,
  buildSculptedCrystalPrismCrown,
  buildSculptedSphericalBubbleUmbel,
  buildSpinyFenestratedPods,
  buildToothedVenusJawTrap,
} from './exotic';

import {
  buildConicalFloralSpike,
  buildGiantArumSpatheSpadix,
  buildHeliconiaBractCandelabra,
  buildLotusMagnoliaCorollaCrown,
  buildPassionflowerFilamentCorona,
  buildPerforatedBlossomUrn,
  buildSculptedFlowerCorollaOrBud,
  buildSculptedHangingBellCluster,
  buildSculptedProceduralLatheHead,
  buildSculptedRadiatingFloretHead,
  buildSpottedOrchidLabellumCorolla,
} from './flowers';

import {
  buildCurledWitchhatMushroomCap,
  buildSculptedBarkMossMantle,
  buildSculptedCloudCushionCore,
  buildSculptedUmbrellaFungiCap,
  buildTerracedPagodaCaps,
} from './fungiMoss';

import {
  buildCustomContouredLeaf,
} from './leafBlades';

import {
  buildConiferNeedleBrushCluster,
  buildFenestratedMonsteraCluster,
  buildPalmateMapleStarCluster,
  buildPinnateFernPalmFronds,
  buildPrehistoricStrapCycadCrown,
  buildSculptedSplineLeafCrown,
  buildSucculentFleshyRosetteCluster,
  buildWhorledCalamitesPlumes,
} from './leaves';

import {
  buildSmoothCurveTube,
  resolveMossPalette,
} from './shared';

/**
 * Generates a single standalone cluster of a CustomBotanicalElement so it can ALSO be used
 * as a FoliageType ('ai_custom_element') on any standard tree in the studio
 */
export function buildCustomElementFoliageCluster(
  el: CustomBotanicalElement,
  scale: number,
  colorMain: string,
  colorTip: string,
  colorFlower: string,
  densityMult: number,
  rand: () => number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const leafCount = Math.max(8, Math.round(12 * densityMult));
  const golden = 2.39996323;

  if (el.canopyElement === 'conical_floral_spike') {
    return buildConicalFloralSpike(el, scale, '#3f6212', colorMain, colorTip, colorFlower, '#facc15', densityMult, rand);
  }
  if (el.canopyElement === 'terraced_pagoda_caps') {
    return buildTerracedPagodaCaps(el, scale, '#312e81', colorMain, colorTip, colorFlower, '#fbbf24', densityMult, rand);
  }
  if (el.canopyElement === 'curled_witchhat_mushroom_cap') {
    return buildCurledWitchhatMushroomCap(el, scale, '#3b2618', colorMain, colorTip, colorFlower, '#f8fafc', densityMult, rand);
  }
  if (el.canopyElement === 'spotted_orchid_labellum_corolla') {
    return buildSpottedOrchidLabellumCorolla(el, scale, '#2f6e24', colorMain, colorTip, colorFlower, '#f59e0b', densityMult, rand);
  }
  if (el.canopyElement === 'giant_arum_spathe_spadix') {
    return buildGiantArumSpatheSpadix(el, scale, '#3f6212', colorMain, colorTip, colorFlower, '#fde68a', densityMult, rand);
  }
  if (el.canopyElement === 'toothed_venus_jaw_trap') {
    return buildToothedVenusJawTrap(el, scale, '#3f6212', colorMain, colorTip, colorFlower, '#ef4444', densityMult, rand);
  }
  if (el.canopyElement === 'crater_tentacle_anemone') {
    return buildCraterTentacleAnemone(el, scale, '#3f2e1e', colorMain, colorTip, colorFlower, '#fb923c', densityMult, rand);
  }
  if (el.canopyElement === 'coral_clavaria_fingers') {
    return buildCoralClavariaFingers(el, scale, colorMain, colorMain, colorTip, colorFlower, colorTip, densityMult, rand);
  }
  if (el.canopyElement === 'spiny_fenestrated_pods') {
    return buildSpinyFenestratedPods(el, scale, '#1e3a8a', colorMain, colorTip, colorFlower, '#f87171', densityMult, rand);
  }
  if (el.canopyElement === 'perforated_blossom_urn') {
    return buildPerforatedBlossomUrn(el, scale, '#3f6212', colorMain, colorTip, colorFlower, '#38bdf8', densityMult, rand);
  }
  if (el.canopyElement === 'caladium_heart_leaf_cluster') {
    const parts: THREE.BufferGeometry[] = [];
    const count = Math.max(7, Math.min(16, Math.round((el.lobeCount || 11) * densityMult)));
    const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.72, 0, 1);
    for (let i = 0; i < count; i++) {
      const tier = i < Math.ceil(count * 0.45) ? 0 : 1;
      const ang = (i / count) * Math.PI * 2 + tier * 0.45 + (rand() - 0.5) * 0.16;
      const leafLen = scale * (tier === 0 ? 1.42 : 1.08) * (0.9 + rand() * 0.2);
      const leafW = leafLen * 0.78;
      // Sculpted cordate heart leaf blade with sinus lobes at base and pointed apex
      const segU = 6;
      const segV = 8;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let v = 0; v <= segV; v++) {
        const vt = v / segV;
        // Heart width profile: notched at base, wide heart lobes around vt=0.28, sharp tip at vt=1
        const lobeProfile =
          vt < 0.25
            ? Math.sin((vt / 0.25) * Math.PI * 0.5) * 0.92
            : Math.pow(1 - (vt - 0.25) / 0.75, 0.72) * (0.95 + 0.12 * Math.sin(vt * Math.PI));
        const halfW = leafW * 0.5 * lobeProfile;
        const archY = Math.sin(vt * Math.PI) * leafLen * 0.18 - Math.pow(vt, 2.2) * leafLen * 0.22;
        for (let u = 0; u <= segU; u++) {
          const ut = u / segU;
          const sx = (ut - 0.5) * 2; // -1..1
          const x = sx * halfW;
          // Sinus dip at base center + subtle radiating corrugation
          const baseSinus = vt < 0.18 ? (1 - Math.abs(sx)) * leafLen * 0.14 * (1 - vt / 0.18) : 0;
          const z = vt * leafLen - baseSinus;
          const cupY = archY + Math.abs(sx) * leafW * 0.08 + Math.sin(Math.abs(sx) * Math.PI * 3.0) * 0.014 * leafLen;
          positions.push(x, cupY, z);
          uvs.push(ut, vt);
        }
      }
      for (let v = 0; v < segV; v++) {
        for (let u = 0; u < segU; u++) {
          const a = v * (segU + 1) + u;
          const b = a + 1;
          const c = (v + 1) * (segU + 1) + u;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      const blade = new THREE.BufferGeometry();
      blade.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      blade.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      blade.setIndex(indices);
      blade.computeVertexNormals();
      const tilt = THREE.MathUtils.lerp(0.28, 0.92, openness) + (tier === 0 ? 0.18 : -0.14);
      const m = new THREE.Matrix4()
        .makeRotationY(ang)
        .multiply(new THREE.Matrix4().makeTranslation(0, tier * scale * 0.18, scale * 0.1))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      blade.applyMatrix4(m);
      const bStd = ensureStandardAttributes(blade);
      colorizeGeometryGradient(bStd, colorMain, colorTip, rand, 0.05);
      parts.push(bStd);

      // Petiole connecting leaf back to crown center
      const petPts = [
        new THREE.Vector3(0, -scale * 0.18, 0),
        new THREE.Vector3(Math.sin(ang) * scale * 0.2, tier * scale * 0.05, Math.cos(ang) * scale * 0.2),
        new THREE.Vector3(Math.sin(ang) * scale * 0.22, tier * scale * 0.18, Math.cos(ang) * scale * 0.22),
      ];
      parts.push(buildSmoothCurveTube(petPts, scale * 0.045, scale * 0.025, 5, 5, '#1f2937', colorMain, rand, 0, 0, false));
    }
    // 3 Scarlet Calla Spathes rising at the center
    for (let s = 0; s < 3; s++) {
      const sAng = (s / 3) * Math.PI * 2 + 0.4;
      const spathe = buildCustomContouredLeaf(scale * 0.72, 0.48, 1, 0.65, colorFlower, colorTip, rand);
      const sm = new THREE.Matrix4()
        .makeRotationY(sAng)
        .multiply(new THREE.Matrix4().makeTranslation(0, scale * 0.32, scale * 0.12))
        .multiply(new THREE.Matrix4().makeRotationX(0.32));
      spathe.applyMatrix4(sm);
      parts.push(spathe);
    }
    return parts;
  }
  if (el.canopyElement === 'king_protea_crown') {
    const parts: THREE.BufferGeometry[] = [];
    const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.65, 0, 1);
    // Fuzzy domed lavender/ivory stamen pincushion core
    const domeR = scale * 0.62;
    const coreDome = new THREE.IcosahedronGeometry(domeR, densityMult >= 0.85 ? 2 : 1);
    coreDome.scale(1.0, 0.82, 1.0);
    coreDome.translate(0, domeR * 0.55, 0);
    const domeStd = ensureStandardAttributes(coreDome);
    colorizeGeometryGradient(domeStd, colorTip, colorFlower, rand, 0.05);
    parts.push(domeStd);

    // 4 concentric overlapping rings of pointed Protea bracts (opening smoothly with petalOpenness!)
    const rings = [
      { n: 10, len: scale * 1.05, tiltBase: 0.22, yOff: 0.12, c0: colorFlower, c1: colorTip },
      { n: 14, len: scale * 1.25, tiltBase: 0.45, yOff: 0.06, c0: colorMain, c1: colorFlower },
      { n: 16, len: scale * 1.18, tiltBase: 0.72, yOff: 0.0, c0: colorMain, c1: colorFlower },
      { n: 12, len: scale * 0.85, tiltBase: 1.02, yOff: -0.08, c0: colorMain, c1: colorTip },
    ];
    rings.forEach((rg, rIdx) => {
      const cnt = Math.max(6, Math.round(rg.n * Math.min(1.15, densityMult + 0.15)));
      for (let i = 0; i < cnt; i++) {
        const ang = (i / cnt) * Math.PI * 2 + rIdx * 0.28;
        const bract = buildCustomContouredLeaf(rg.len, 0.34, 1, 0.35, rg.c0, rg.c1, rand);
        const tilt = THREE.MathUtils.lerp(0.14 + rIdx * 0.1, rg.tiltBase + 0.32, openness);
        const m = new THREE.Matrix4()
          .makeRotationY(ang)
          .multiply(new THREE.Matrix4().makeTranslation(0, rg.yOff * scale, domeR * (0.45 + rIdx * 0.12)))
          .multiply(new THREE.Matrix4().makeRotationX(tilt));
        bract.applyMatrix4(m);
        parts.push(bract);
      }
    });
    return parts;
  }
  if (el.canopyElement === 'curled_horn_rosette') {
    const parts: THREE.BufferGeometry[] = [];
    const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.68, 0, 1);
    const leafLayers = [
      { count: 6, rOff: 0.12, len: scale * 0.72, tilt: THREE.MathUtils.lerp(0.18, 0.48, openness), y: 0.18 },
      { count: 9, rOff: 0.24, len: scale * 1.02, tilt: THREE.MathUtils.lerp(0.42, 0.88, openness), y: 0.08 },
      { count: 12, rOff: 0.34, len: scale * 1.24, tilt: THREE.MathUtils.lerp(0.68, 1.22, openness), y: -0.02 },
    ];
    leafLayers.forEach((layer, lIdx) => {
      for (let i = 0; i < layer.count; i++) {
        const ang = (i / layer.count) * Math.PI * 2 + lIdx * 0.42;
        // Thick fleshy succulent blade
        const blade = buildCustomContouredLeaf(layer.len, 0.46, 1, 0.42, colorMain, colorTip, rand);
        const bm = new THREE.Matrix4()
          .makeRotationY(ang)
          .multiply(new THREE.Matrix4().makeTranslation(0, layer.y * scale, layer.rOff * scale))
          .multiply(new THREE.Matrix4().makeRotationX(layer.tilt));
        blade.applyMatrix4(bm);
        parts.push(blade);

        // Signature spiraling curled obsidian/crimson whip-horn at the tip of every petal!
        const tipDist = layer.rOff * scale + Math.sin(layer.tilt) * layer.len * 0.92;
        const tipY = layer.y * scale + Math.cos(layer.tilt) * layer.len * 0.92;
        const curlPts: THREE.Vector3[] = [];
        const dirX = Math.sin(ang);
        const dirZ = Math.cos(ang);
        for (let k = 0; k <= 7; k++) {
          const kt = k / 7;
          const spiralAng = kt * Math.PI * 1.85;
          const curlR = scale * 0.18 * (1 - kt * 0.55);
          const fwd = Math.sin(spiralAng) * curlR + kt * scale * 0.14;
          const up = Math.cos(spiralAng) * curlR - curlR + kt * scale * 0.26;
          curlPts.push(new THREE.Vector3(dirX * (tipDist + fwd), tipY + up, dirZ * (tipDist + fwd)));
        }
        parts.push(
          buildSmoothCurveTube(curlPts, scale * 0.055, scale * 0.008, 7, 5, colorFlower, '#18181b', rand, 0, 0, true)
        );
      }
    });
    return parts;
  }
  if (el.canopyElement === 'spiny_crater_dragon_orb') {
    const parts: THREE.BufferGeometry[] = [];
    const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.7, 0, 1);
    const orbR = scale * 0.92;
    const mouthR = orbR * THREE.MathUtils.lerp(0.35, 0.72, openness);
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(orbR * 0.65, orbR * 0.15),
      new THREE.Vector2(orbR * 1.0, orbR * 0.58),
      new THREE.Vector2(orbR * 0.94, orbR * 1.08),
      new THREE.Vector2(mouthR, orbR * 1.38),
      new THREE.Vector2(mouthR * 0.68, orbR * 0.95),
      new THREE.Vector2(0.001, orbR * 0.78),
    ];
    const orbLathe = new THREE.LatheGeometry(profile, densityMult >= 0.85 ? 20 : 14);
    const orbStd = ensureStandardAttributes(orbLathe);
    colorizeGeometryGradient(orbStd, colorMain, colorFlower, rand, 0.05);
    parts.push(orbStd);

    // Protruding red-tipped conical spines around the rim and body
    const spineCount = Math.max(12, Math.round(18 * densityMult));
    for (let i = 0; i < spineCount; i++) {
      const ang = (i / spineCount) * Math.PI * 2;
      const isRim = i % 2 === 0;
      const sy = isRim ? orbR * 1.34 : orbR * (0.45 + (i % 3) * 0.24);
      const sr = isRim ? mouthR * 0.96 : orbR * 0.96;
      const coneH = scale * (isRim ? 0.44 : 0.26);
      const cone = new THREE.ConeGeometry(scale * 0.085, coneH, 6, 1);
      cone.translate(0, coneH * 0.45, 0);
      const tilt = isRim ? 0.52 : 1.18;
      const cm = new THREE.Matrix4()
        .makeRotationY(ang)
        .multiply(new THREE.Matrix4().makeTranslation(0, sy, sr))
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      cone.applyMatrix4(cm);
      const cStd = ensureStandardAttributes(cone);
      colorizeGeometryGradient(cStd, colorMain, colorFlower, rand, 0.04);
      parts.push(cStd);
    }
    // Luminous stamen brush emerging inside the crimson cavity
    for (let f = 0; f < 14; f++) {
      const fang = (f / 14) * Math.PI * 2 + rand() * 0.2;
      const fr = mouthR * (0.15 + rand() * 0.35);
      const fPts = [
        new THREE.Vector3(Math.cos(fang) * fr * 0.5, orbR * 0.82, Math.sin(fang) * fr * 0.5),
        new THREE.Vector3(Math.cos(fang) * fr, orbR * 1.32, Math.sin(fang) * fr),
      ];
      parts.push(buildSmoothCurveTube(fPts, scale * 0.025, scale * 0.012, 4, 4, colorFlower, colorTip, rand, 0, 0, true));
    }
    return parts;
  }
  if (el.canopyElement === 'lacy_veil_spiked_mushroom') {
    const parts: THREE.BufferGeometry[] = [];
    const capR = scale * 1.28;
    const capH = scale * 0.82;
    const segR = densityMult >= 0.85 ? 24 : 16;
    // Undulating wave-rimmed mushroom cap
    const capProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.001, capH),
      new THREE.Vector2(capR * 0.36, capH * 0.92),
      new THREE.Vector2(capR * 0.72, capH * 0.52),
      new THREE.Vector2(capR * 1.0, capH * 0.14),
      new THREE.Vector2(capR * 0.86, 0.0),
      new THREE.Vector2(capR * 0.22, capH * 0.18),
    ];
    const capGeo = new THREE.LatheGeometry(capProfile, segR);
    // Add undulating scalloped ruffles along the cap rim
    const posAttr = capGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const rad = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      if (rad > capR * 0.45) {
        const wave = Math.sin(ang * 7.0) * capH * 0.16 * ((rad - capR * 0.45) / (capR * 0.55));
        posAttr.setY(i, y + wave);
      }
    }
    capGeo.computeVertexNormals();
    const capStd = ensureStandardAttributes(capGeo);
    colorizeGeometryGradient(capStd, colorMain, colorTip, rand, 0.05);
    parts.push(capStd);

    // Protruding conical spikes/warts studded across the upper dome
    const wartCount = Math.max(18, Math.round(28 * densityMult));
    for (let w = 0; w < wartCount; w++) {
      const ang = w * 2.39996;
      const frac = 0.22 + (w / wartCount) * 0.74;
      const wr = capR * frac;
      const wy = capH * (1 - Math.pow(frac, 1.35)) * 0.88 + 0.08 * capH;
      const spike = new THREE.ConeGeometry(scale * 0.065, scale * 0.22, 5, 1);
      spike.translate(0, scale * 0.08, 0);
      const sm = new THREE.Matrix4()
        .makeRotationY(ang)
        .multiply(new THREE.Matrix4().makeTranslation(0, wy, wr))
        .multiply(new THREE.Matrix4().makeRotationX(frac * 0.95));
      spike.applyMatrix4(sm);
      const sStd = ensureStandardAttributes(spike);
      colorizeGeometryGradient(sStd, colorTip, colorFlower, rand, 0.04);
      parts.push(sStd);
    }

    // Perforated lacy veil tassels draping gracefully from the scalloped rim
    const veilCount = Math.max(10, Math.round(14 * densityMult));
    for (let v = 0; v < veilCount; v++) {
      const ang = (v / veilCount) * Math.PI * 2;
      const vx = Math.cos(ang) * capR * 0.9;
      const vz = Math.sin(ang) * capR * 0.9;
      const drop = scale * (0.48 + (v % 2) * 0.28);
      const lace = buildCustomContouredLeaf(drop, 0.28, 1, 0.2, colorTip, colorFlower, rand);
      const lm = new THREE.Matrix4()
        .makeTranslation(vx, capH * 0.08, vz)
        .multiply(new THREE.Matrix4().makeRotationY(-ang))
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.94));
      lace.applyMatrix4(lm);
      parts.push(lace);
    }
    return parts;
  }

  // Only intercept for moss_velvet_mantle (NEVER hijack explicit canopies like conifer_needle_brushes because of a tip primitive!)
  if (el.canopyElement === 'moss_velvet_mantle') {
    const { deepMoss, midMoss, tipMoss } = resolveMossPalette(colorMain, colorTip);
    const dummyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -scale * 0.25, 0),
      new THREE.Vector3(scale * 0.08, 0, 0),
      new THREE.Vector3(-scale * 0.06, scale * 0.25, 0),
    ]);
    const core = buildSculptedCloudCushionCore(
      scale * 0.36,
      scale * 0.22,
      scale * 0.36,
      deepMoss,
      midMoss,
      tipMoss,
      densityMult,
      rand
    );
    return [
      core,
      ...buildSculptedBarkMossMantle(
        [{ curve: dummyCurve, rStart: scale * 0.28, rEnd: scale * 0.2 }],
        colorMain,
        colorTip,
        1.0,
        densityMult,
        0.75,
        rand
      ),
    ];
  }

  if (el.canopyElement === 'scifi_biolum_plasma_globes') {
    return buildSciFiPlasmaGlobeCluster(
      el,
      scale,
      '#1e1b4b',
      colorMain,
      colorTip,
      colorFlower,
      '#00f5d4',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'scifi_voronoi_ova_balloons') {
    return buildSciFiVoronoiOvaBalloons(
      el,
      scale,
      '#1e1b4b',
      colorMain,
      colorTip,
      colorFlower,
      '#38bdf8',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'fenestrated_monstera_leaves') {
    return buildFenestratedMonsteraCluster(
      el,
      scale,
      '#2f5e24',
      colorMain,
      colorTip,
      colorFlower,
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'palmate_maple_star_leaves') {
    return buildPalmateMapleStarCluster(
      el,
      scale,
      '#4a3525',
      colorMain,
      colorTip,
      colorFlower,
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'pinnate_fern_palm_fronds') {
    return buildPinnateFernPalmFronds(
      el,
      scale,
      '#2f5e24',
      colorMain,
      colorTip,
      colorFlower,
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'whorled_calamites_plumes') {
    return buildWhorledCalamitesPlumes(
      el,
      scale,
      '#2f5e24',
      colorMain,
      colorTip,
      colorFlower,
      '#d97706',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'prehistoric_strap_cycad_crown') {
    return buildPrehistoricStrapCycadCrown(
      el,
      scale,
      '#4a3525',
      colorMain,
      colorTip,
      colorFlower,
      '#f59e0b',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'succulent_fleshy_rosettes') {
    return buildSucculentFleshyRosetteCluster(
      el,
      scale,
      '#3f6212',
      colorMain,
      colorTip,
      colorFlower,
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'conifer_needle_brushes') {
    return buildConiferNeedleBrushCluster(
      el,
      scale,
      '#583e2a',
      colorMain,
      colorTip,
      colorFlower,
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'lotus_magnolia_corolla_crown') {
    return buildLotusMagnoliaCorollaCrown(
      el,
      scale,
      '#3f6212',
      colorMain,
      colorTip,
      colorFlower,
      '#facc15',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'passionflower_filament_corona') {
    return buildPassionflowerFilamentCorona(
      el,
      scale,
      '#2f5e24',
      colorMain,
      colorTip,
      colorFlower,
      '#38bdf8',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'heliconia_bract_candelabra') {
    return buildHeliconiaBractCandelabra(
      el,
      scale,
      '#3f6212',
      colorMain,
      colorTip,
      colorFlower,
      '#facc15',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'dehiscent_seed_pods_coronas') {
    return buildDehiscentSeedPodsAndCoronas(
      el,
      scale,
      '#583e2a',
      colorMain,
      colorTip,
      colorFlower,
      '#facc15',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'carnivorous_nepenthes_pitchers') {
    return buildCarnivorousNepenthesPitchers(
      el,
      scale,
      '#3f6212',
      colorMain,
      colorTip,
      colorFlower,
      '#ef4444',
      densityMult,
      rand
    );
  }

  if (
    el.canopyElement === 'spherical_bubble_umbel' ||
    el.synthesizedHeadTopology === 'spherical_umbel_rays'
  ) {
    return buildSculptedSphericalBubbleUmbel(
      el,
      scale,
      '#2f6e24',
      colorMain,
      colorTip,
      colorFlower,
      '#38bdf8',
      densityMult,
      rand
    );
  }

  if (
    el.canopyElement === 'radiating_floret_head' ||
    el.synthesizedHeadTopology === 'layered_petal_starburst'
  ) {
    return buildSculptedRadiatingFloretHead(
      el,
      scale,
      '#2f6e24',
      colorMain,
      colorTip,
      colorFlower,
      '#facc15',
      densityMult,
      rand
    );
  }

  if (
    el.canopyElement === 'hanging_bell_cluster' ||
    el.synthesizedHeadTopology === 'hanging_bell_raceme'
  ) {
    return buildSculptedHangingBellCluster(
      el,
      scale,
      '#2f6e24',
      colorMain,
      colorTip,
      colorFlower,
      '#fef08a',
      densityMult,
      rand
    );
  }

  if (
    el.canopyElement === 'crystal_prism_crown' ||
    el.synthesizedHeadTopology === 'crystal_spire_cluster'
  ) {
    return buildSculptedCrystalPrismCrown(
      el,
      scale,
      '#2f6e24',
      colorMain,
      colorTip,
      colorFlower,
      '#38bdf8',
      densityMult,
      rand
    );
  }

  const isGenericCanopyForSynth =
    !el.canopyElement ||
    el.canopyElement === 'procedural_lathe_head' ||
    el.canopyElement === 'custom_spline_leaf_crown' ||
    el.canopyElement === 'custom_flower_corolla' ||
    el.canopyElement === 'custom_leaf_lamina';

  if (
    el.canopyElement === 'procedural_lathe_head' ||
    (isGenericCanopyForSynth && el.synthesizedHeadTopology === 'revolved_lathe_chalice')
  ) {
    return buildSculptedProceduralLatheHead(
      el,
      scale,
      '#2f6e24',
      colorMain,
      colorTip,
      colorFlower,
      '#fde68a',
      densityMult,
      rand
    );
  }

  if (
    el.canopyElement === 'custom_spline_leaf_crown' ||
    el.synthesizedHeadTopology === 'spline_petal_corona'
  ) {
    return buildSculptedSplineLeafCrown(
      el,
      scale,
      '#2f6e24',
      colorMain,
      colorTip,
      colorFlower,
      '#fde68a',
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'custom_flower_corolla') {
    return buildSculptedFlowerCorollaOrBud(
      el,
      scale,
      '#4a3525',
      colorMain,
      colorTip,
      colorFlower,
      densityMult,
      rand
    );
  }

  if (el.canopyElement === 'custom_fungi_cap') {
    return buildSculptedUmbrellaFungiCap(
      el,
      scale,
      '#3b2618',
      colorMain,
      colorTip,
      colorFlower,
      '#451a03',
      densityMult,
      true,
      rand
    );
  }

  // Central welded foliage/node core at (0,0,0) so every leaf/spur in the cluster is physically fused to the branch tip!
  const colDark = '#' + new THREE.Color(colorMain).multiplyScalar(0.48).getHexString();
  const coreCushion = buildSculptedCloudCushionCore(
    scale * 0.34,
    scale * 0.22,
    scale * 0.34,
    colDark,
    colorMain,
    colorTip,
    densityMult,
    rand
  );
  parts.push(coreCushion);

  if (el.canopyElement === 'thorn_spur_clusters') {
    const spurCount = Math.max(7, Math.round(10 * densityMult));
    for (let b = 0; b < spurCount; b++) {
      const yaw = b * golden;
      const tilt = 0.22 + (b / spurCount) * 0.85;
      const spurLen = scale * (0.48 + rand() * 0.24);
      const blade = buildCustomContouredLeaf(
        spurLen,
        0.34,
        1,
        -0.25,
        colorMain,
        colorTip,
        rand
      );
      const m = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      blade.applyMatrix4(m);
      parts.push(blade);
    }
  } else {
    for (let i = 0; i < leafCount; i++) {
      const yaw = i * golden + (rand() - 0.5) * 0.22;
      const tilt = 0.25 + (i / leafCount) * 0.92;
      const leaf = buildCustomContouredLeaf(
        scale * (0.46 + rand() * 0.22),
        0.65,
        el.lobeCount || 3,
        0.28,
        colorMain,
        colorTip,
        rand
      );
      const m = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeRotationX(tilt));
      leaf.applyMatrix4(m);
      parts.push(leaf);
    }
  }

  return parts;
}
