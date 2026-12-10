import * as THREE from 'three';

import {
  HangingElementType,
} from '../../types/botany';

import {
  buildCustomContouredLeaf,
} from './leafBlades';

import {
  buildSmoothCurveTube,
  colorizeGeometryByHeight,
} from './shared';

export function applyHangingElementGeometries(
  hangingType: HangingElementType,
  filCount: number,
  filLenMult: number,
  branchSources: { curve: THREE.CatmullRomCurve3; rStart: number; rEnd: number }[],
  H: number,
  R: number,
  leafScale: number,
  colTrunk: string,
  colTrunkDark: string,
  colLeafMain: string,
  colLeafTip: string,
  colFlower: string,
  colAccent: string,
  bodyGeometries: THREE.BufferGeometry[],
  detailGeometries: THREE.BufferGeometry[],
  rand: () => number,
  obstacleStems: { curve: THREE.CatmullRomCurve3; rStart: number; rEnd: number }[] = []
): void {
  const golden = 2.39996323;
  const placedOrbs: { pos: THREE.Vector3; r: number }[] = [];

  const resolveHangingOrbPosition = (
    rawPos: THREE.Vector3,
    origin: THREE.Vector3,
    orbR: number
  ): THREE.Vector3 | null => {
    const pos = rawPos.clone();
    const horizOut = new THREE.Vector3(pos.x, 0, pos.z);
    if (horizOut.lengthSq() < 1e-4) {
      horizOut.set(1, 0, 0);
    } else {
      horizOut.normalize();
    }
    pos.addScaledVector(horizOut, orbR * 0.55);

    const activeStems = obstacleStems.length > 0 ? obstacleStems : branchSources;
    for (let iter = 0; iter < 4; iter++) {
      for (const st of activeStems) {
        for (const t of [0.0, 0.16, 0.33, 0.5, 0.66, 0.83, 1.0]) {
          const sp = st.curve.getPointAt(t);
          const sr = THREE.MathUtils.lerp(st.rStart, st.rEnd, t);
          const minDist = sr + orbR * 1.22;
          if (pos.distanceTo(sp) < minDist) {
            const outVec = new THREE.Vector3(pos.x - sp.x, 0, pos.z - sp.z);
            if (outVec.lengthSq() < 1e-5) {
              outVec.set(horizOut.x, 0, horizOut.z);
            }
            outVec.normalize();
            pos.x = sp.x + outVec.x * minDist;
            pos.z = sp.z + outVec.z * minDist;
          }
        }
      }
      for (const prev of placedOrbs) {
        const minSep = (orbR + prev.r) * 1.18;
        const diff = pos.clone().sub(prev.pos);
        const dist = diff.length();
        if (dist < minSep) {
          if (dist < 1e-4) {
            diff.set(horizOut.x, 0.15, horizOut.z).normalize();
          } else {
            diff.divideScalar(dist);
          }
          pos.copy(prev.pos).addScaledVector(diff, minSep);
        }
      }
      pos.y = THREE.MathUtils.clamp(pos.y, orbR * 1.35 + 0.08, Math.max(orbR * 1.35 + 0.08, origin.y - orbR * 0.6));
    }

    for (const prev of placedOrbs) {
      if (pos.distanceTo(prev.pos) < (orbR + prev.r) * 0.92) {
        return null;
      }
    }
    placedOrbs.push({ pos: pos.clone(), r: orbR });
    return pos;
  };
  if (hangingType === 'weeping_filaments' && filCount > 0 && branchSources.length > 0) {
    const totalStrands = Math.max(8, Math.min(28, filCount * 2));
    for (let f = 0; f < totalStrands; f++) {
      const src = branchSources[f % branchSources.length];
      const kt = 0.22 + ((f * 0.37) % 0.72);
      const origin = src.curve.getPointAt(kt);
      const dropLen = H * (0.18 + rand() * 0.22) * filLenMult;
      const swayAng = f * golden + rand() * 0.5;
      const swayR = dropLen * (0.08 + rand() * 0.08);

      const fPts = [
        origin.clone(),
        new THREE.Vector3(
          origin.x + Math.cos(swayAng) * swayR * 0.4,
          origin.y - dropLen * 0.33,
          origin.z + Math.sin(swayAng) * swayR * 0.4
        ),
        new THREE.Vector3(
          origin.x + Math.cos(swayAng + 0.8) * swayR,
          origin.y - dropLen * 0.68,
          origin.z + Math.sin(swayAng + 0.8) * swayR
        ),
        new THREE.Vector3(
          origin.x + Math.cos(swayAng + 1.4) * swayR * 0.7,
          origin.y - dropLen,
          origin.z + Math.sin(swayAng + 1.4) * swayR * 0.7
        ),
      ];
      detailGeometries.push(
        buildSmoothCurveTube(
          fPts,
          0.014 * leafScale,
          0.003 * leafScale,
          8,
          4,
          colTrunk,
          colFlower,
          rand,
          0,
          0,
          true
        )
      );
    }
  } else if (hangingType === 'curling_tendrils' && filCount > 0 && branchSources.length > 0) {
    const totalTendrils = Math.max(6, Math.min(20, Math.round(filCount * 1.2)));
    for (let tc = 0; tc < totalTendrils; tc++) {
      const src = branchSources[tc % branchSources.length];
      const kt = 0.24 + ((tc * 0.41) % 0.68);
      const origin = src.curve.getPointAt(kt);
      const side = tc % 2 === 0 ? 1 : -1;
      const yaw = tc * golden;
      const tLen = H * (0.14 + rand() * 0.14) * filLenMult;
      const tPts: THREE.Vector3[] = [];
      const steps = 16;

      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const coilAng = u * Math.PI * 3.6 * side;
        const coilR = tLen * 0.18 * u * (1 - u * 0.45);
        tPts.push(
          new THREE.Vector3(
            origin.x + Math.cos(yaw) * u * tLen * 0.38 + Math.cos(coilAng) * coilR,
            origin.y - u * tLen * 0.72 + Math.sin(coilAng) * coilR * 0.45,
            origin.z + Math.sin(yaw) * u * tLen * 0.38 + Math.sin(coilAng) * coilR * 0.45
          )
        );
      }
      detailGeometries.push(
        buildSmoothCurveTube(
          tPts,
          0.015 * leafScale,
          0.003 * leafScale,
          12,
          4,
          colTrunk,
          colLeafTip,
          rand,
          0,
          0,
          true
        )
      );
    }
  } else if (hangingType === 'mycelial_fuzz' && filCount > 0) {
    for (let f = 0; f < filCount * 2; f++) {
      const ang = (f / (filCount * 2)) * Math.PI * 2 + rand() * 0.3;
      const startDist = R * 0.2;
      const fLen = R * (1.1 + rand() * 1.1) * filLenMult;
      const p0 = new THREE.Vector3(Math.cos(ang) * startDist, R * 0.18, Math.sin(ang) * startDist);
      const p1 = new THREE.Vector3(
        Math.cos(ang) * (startDist + fLen * 0.5),
        R * 0.22 + fLen * 0.25,
        Math.sin(ang) * (startDist + fLen * 0.5)
      );
      const p2 = new THREE.Vector3(
        Math.cos(ang + 0.2) * (startDist + fLen),
        0.02,
        Math.sin(ang + 0.2) * (startDist + fLen)
      );
      detailGeometries.push(
        buildSmoothCurveTube(
          [p0, p1, p2],
          0.013 * leafScale,
          0.002,
          6,
          4,
          colTrunk,
          colAccent,
          rand,
          0,
          0,
          true
        )
      );
    }
  } else if (hangingType === 'hanging_pods_berries' && filCount > 0 && branchSources.length > 0) {
    const podCount = Math.max(6, Math.min(20, filCount));
    for (let pIdx = 0; pIdx < podCount; pIdx++) {
      const src = branchSources[pIdx % branchSources.length];
      const kt = 0.24 + ((pIdx * 0.37) % 0.68);
      const origin = src.curve.getPointAt(kt);
      const stalkLen = H * (0.09 + rand() * 0.08) * filLenMult;
      const podR = Math.max(0.055, H * 0.032 * leafScale);
      const rawPodCenter = new THREE.Vector3(origin.x, origin.y - stalkLen - podR * 1.4, origin.z);
      const resolvedCenter = resolveHangingOrbPosition(rawPodCenter, origin, podR * 1.35);
      if (!resolvedCenter) continue;
      const tipPos = new THREE.Vector3(resolvedCenter.x, resolvedCenter.y + podR * 1.4, resolvedCenter.z);
      const midArch = origin.clone().lerp(tipPos, 0.5);
      midArch.x += (tipPos.x - origin.x) * 0.25;
      midArch.z += (tipPos.z - origin.z) * 0.25;
      detailGeometries.push(
        buildSmoothCurveTube(
          [origin.clone(), midArch, tipPos.clone()],
          0.014 * leafScale,
          0.008 * leafScale,
          5,
          4,
          colTrunkDark,
          colTrunk,
          rand,
          0,
          0,
          true
        )
      );
      const podGeo = new THREE.SphereGeometry(podR, 8, 8);
      podGeo.scale(0.65, 1.85, 0.65);
      colorizeGeometryByHeight(podGeo, colLeafMain, colFlower, -podR * 1.8, podR * 1.8);
      podGeo.translate(resolvedCenter.x, resolvedCenter.y, resolvedCenter.z);
      detailGeometries.push(podGeo);
    }
  } else if (hangingType === 'aerial_root_curtains' && filCount > 0 && branchSources.length > 0) {
    const rootCount = Math.max(8, Math.min(24, Math.round(filCount * 1.5)));
    for (let rIdx = 0; rIdx < rootCount; rIdx++) {
      const src = branchSources[rIdx % branchSources.length];
      const kt = 0.2 + ((rIdx * 0.39) % 0.72);
      const origin = src.curve.getPointAt(kt);
      const reachGround = rIdx % 2 === 0;
      const targetY = reachGround ? -0.04 : Math.max(0.15, origin.y - H * 0.42 * filLenMult);
      const swayAng = rIdx * golden;
      const swayR = H * 0.04;
      const rPts = [
        origin.clone(),
        new THREE.Vector3(
          origin.x + Math.cos(swayAng) * swayR,
          origin.y - (origin.y - targetY) * 0.36,
          origin.z + Math.sin(swayAng) * swayR
        ),
        new THREE.Vector3(
          origin.x - Math.cos(swayAng) * swayR * 0.5,
          origin.y - (origin.y - targetY) * 0.72,
          origin.z - Math.sin(swayAng) * swayR * 0.5
        ),
        new THREE.Vector3(origin.x, targetY, origin.z),
      ];
      bodyGeometries.push(
        buildSmoothCurveTube(
          rPts,
          0.026 * leafScale,
          reachGround ? 0.032 * leafScale : 0.008 * leafScale,
          10,
          5,
          colTrunkDark,
          colTrunk,
          rand,
          3,
          0.1,
          !reachGround
        )
      );
    }
  } else if (hangingType === 'winged_samara_seeds' && filCount > 0 && branchSources.length > 0) {
    const clusterCount = Math.max(6, Math.min(18, filCount));
    for (let cIdx = 0; cIdx < clusterCount; cIdx++) {
      const src = branchSources[cIdx % branchSources.length];
      const kt = 0.24 + ((cIdx * 0.41) % 0.68);
      const origin = src.curve.getPointAt(kt);
      const dropLen = H * 0.08 * filLenMult;
      const wingLen = Math.max(0.11, H * 0.065 * leafScale);
      const rawTip = new THREE.Vector3(origin.x, origin.y - dropLen, origin.z);
      const tipPos = resolveHangingOrbPosition(rawTip, origin, wingLen * 0.72);
      if (!tipPos) continue;
      const midArch = origin.clone().lerp(tipPos, 0.5);
      midArch.x += (tipPos.x - origin.x) * 0.25;
      midArch.z += (tipPos.z - origin.z) * 0.25;
      detailGeometries.push(
        buildSmoothCurveTube(
          [origin.clone(), midArch, tipPos.clone()],
          0.012 * leafScale,
          0.006 * leafScale,
          4,
          4,
          colTrunkDark,
          colLeafMain,
          rand,
          0,
          0,
          true
        )
      );
      const yaw = cIdx * golden;
      for (const side of [-1, 1]) {
        const wingDir = new THREE.Vector3(
          Math.cos(yaw) * side * 0.72,
          -0.68,
          Math.sin(yaw) * side * 0.72
        ).normalize();
        const wingGeo = buildCustomContouredLeaf(
          wingLen,
          0.42,
          1,
          0.18,
          colLeafMain,
          colAccent,
          rand
        );
        const qRot = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          wingDir
        );
        const m = new THREE.Matrix4().makeRotationFromQuaternion(qRot);
        m.setPosition(tipPos.x, tipPos.y, tipPos.z);
        wingGeo.applyMatrix4(m);
        detailGeometries.push(wingGeo);
      }
    }
  } else if (
    hangingType === 'tethered_scifi_lantern_globes' &&
    filCount > 0 &&
    branchSources.length > 0
  ) {
    const lanternCount = Math.max(5, Math.min(16, filCount));
    for (let lIdx = 0; lIdx < lanternCount; lIdx++) {
      const src = branchSources[lIdx % branchSources.length];
      const kt = 0.24 + ((lIdx * 0.37) % 0.68);
      const origin = src.curve.getPointAt(kt);
      const cordLen = H * (0.14 + (lIdx % 3) * 0.05) * filLenMult;
      const orbR = Math.max(0.09, H * 0.048 * leafScale);
      const rawOrbCenter = new THREE.Vector3(origin.x, origin.y - cordLen - orbR * 0.85, origin.z);
      const resolvedOrb = resolveHangingOrbPosition(rawOrbCenter, origin, orbR);
      if (!resolvedOrb) continue;
      const orbPos = new THREE.Vector3(resolvedOrb.x, resolvedOrb.y + orbR * 0.85, resolvedOrb.z);
      const midArch = origin.clone().lerp(orbPos, 0.5);
      midArch.x += (orbPos.x - origin.x) * 0.28;
      midArch.z += (orbPos.z - origin.z) * 0.28;

      detailGeometries.push(
        buildSmoothCurveTube(
          [origin.clone(), midArch, orbPos.clone()],
          0.016 * leafScale,
          0.01 * leafScale,
          6,
          5,
          colTrunkDark,
          colAccent,
          rand,
          0,
          0,
          false
        )
      );

      const capGeo = new THREE.ConeGeometry(orbR * 0.85, orbR * 0.55, 8);
      colorizeGeometryByHeight(capGeo, colTrunkDark, colLeafMain, -orbR * 0.3, orbR * 0.3);
      capGeo.translate(orbPos.x, orbPos.y, orbPos.z);
      detailGeometries.push(capGeo);

      const orbGeo = new THREE.IcosahedronGeometry(orbR, 2);
      colorizeGeometryByHeight(orbGeo, colFlower, colAccent, -orbR, orbR);
      orbGeo.translate(resolvedOrb.x, resolvedOrb.y, resolvedOrb.z);
      detailGeometries.push(orbGeo);
    }
  } else if (
    hangingType === 'spanish_moss_epiphyte_drapes' &&
    filCount > 0 &&
    branchSources.length > 0
  ) {
    const drapeCount = Math.max(8, Math.min(24, Math.round(filCount * 1.4)));
    for (let dIdx = 0; dIdx < drapeCount; dIdx++) {
      const src = branchSources[dIdx % branchSources.length];
      const kt = 0.2 + ((dIdx * 0.33) % 0.72);
      const origin = src.curve.getPointAt(kt);
      const drapeLen = H * (0.18 + (dIdx % 3) * 0.07) * filLenMult;
      for (let sub = 0; sub < 3; sub++) {
        const subAng = dIdx * golden + sub * 2.1;
        const zigR = drapeLen * 0.09;
        const dPts: THREE.Vector3[] = [];
        const steps = 10;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const wave = Math.sin(u * Math.PI * 4 + sub) * zigR * u;
          dPts.push(
            new THREE.Vector3(
              origin.x + Math.cos(subAng) * wave,
              origin.y - u * drapeLen * (0.75 + sub * 0.12),
              origin.z + Math.sin(subAng) * wave
            )
          );
        }
        detailGeometries.push(
          buildSmoothCurveTube(
            dPts,
            0.022 * leafScale,
            0.005 * leafScale,
            10,
            4,
            colLeafMain,
            colLeafTip,
            rand,
            4,
            0.22,
            true
          )
        );
      }
    }
  } else if (
    hangingType === 'thorny_barbed_whips' &&
    filCount > 0 &&
    branchSources.length > 0
  ) {
    const whipCount = Math.max(6, Math.min(16, filCount));
    for (let wIdx = 0; wIdx < whipCount; wIdx++) {
      const src = branchSources[wIdx % branchSources.length];
      const kt = 0.22 + ((wIdx * 0.41) % 0.68);
      const origin = src.curve.getPointAt(kt);
      const whipLen = H * (0.22 + (wIdx % 2) * 0.08) * filLenMult;
      const yaw = wIdx * golden;
      const wPts = [
        origin.clone(),
        new THREE.Vector3(
          origin.x + Math.cos(yaw) * whipLen * 0.25,
          origin.y - whipLen * 0.45,
          origin.z + Math.sin(yaw) * whipLen * 0.25
        ),
        new THREE.Vector3(
          origin.x + Math.cos(yaw + 0.5) * whipLen * 0.42,
          origin.y - whipLen * 0.85,
          origin.z + Math.sin(yaw + 0.5) * whipLen * 0.42
        ),
        new THREE.Vector3(
          origin.x + Math.cos(yaw + 0.9) * whipLen * 0.35,
          origin.y - whipLen,
          origin.z + Math.sin(yaw + 0.9) * whipLen * 0.35
        ),
      ];
      const wCurve = new THREE.CatmullRomCurve3(wPts);
      detailGeometries.push(
        buildSmoothCurveTube(
          wPts,
          0.018 * leafScale,
          0.004 * leafScale,
          10,
          4,
          colTrunkDark,
          colLeafMain,
          rand,
          0,
          0,
          true
        )
      );
      for (let b = 1; b <= 5; b++) {
        const bt = b / 6;
        const bOrigin = wCurve.getPointAt(bt);
        const barbAng = yaw + b * 2.2;
        const barbLen = 0.065 * leafScale;
        const bTip = new THREE.Vector3(
          bOrigin.x + Math.cos(barbAng) * barbLen,
          bOrigin.y + barbLen * 0.55,
          bOrigin.z + Math.sin(barbAng) * barbLen
        );
        detailGeometries.push(
          buildSmoothCurveTube(
            [bOrigin.clone(), bOrigin.clone().lerp(bTip, 0.5), bTip],
            0.01 * leafScale,
            0.0015,
            3,
            3,
            colTrunkDark,
            colAccent,
            rand,
            0,
            0,
            true
          )
        );
      }
    }
  }
}

export function buildIsolatedHangingPreviewGroup(
  hangingType: HangingElementType,
  colors: {
    trunk?: string;
    main?: string;
    tip?: string;
    flower?: string;
    accent?: string;
  } = {}
): THREE.Group {
  let s = 8282;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const colT = colors.trunk || '#6b4c35';
  const colDark = '#382518';
  const colM = colors.main || '#22c55e';
  const colTip = colors.tip || '#86efac';
  const colF = colors.flower || '#f472b6';
  const colA = colors.accent || '#38bdf8';

  const bodyGeometries: THREE.BufferGeometry[] = [];
  const detailGeometries: THREE.BufferGeometry[] = [];

  const isBasalMycelium = hangingType === 'mycelial_fuzz';
  const branchPts = isBasalMycelium
    ? [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.45, 0), new THREE.Vector3(-0.02, 0.9, 0)]
    : [
        new THREE.Vector3(-1.05, 1.65, 0.04),
        new THREE.Vector3(-0.35, 1.85, -0.02),
        new THREE.Vector3(0.35, 1.88, 0.03),
        new THREE.Vector3(1.05, 1.68, -0.02),
      ];
  const branchCurve = new THREE.CatmullRomCurve3(branchPts);
  bodyGeometries.push(
    buildSmoothCurveTube(
      branchPts,
      isBasalMycelium ? 0.24 : 0.12,
      isBasalMycelium ? 0.16 : 0.06,
      14,
      8,
      colDark,
      colT,
      rand,
      4,
      0.08,
      true
    )
  );

  applyHangingElementGeometries(
    hangingType,
    10,
    1.25,
    [{ curve: branchCurve, rStart: 0.12, rEnd: 0.06 }],
    2.6,
    0.26,
    1.2,
    colT,
    colDark,
    colM,
    colTip,
    colF,
    colA,
    bodyGeometries,
    detailGeometries,
    rand
  );

  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.05,
  });
  bodyGeometries.forEach((g) => group.add(new THREE.Mesh(g, bodyMat)));

  if (detailGeometries.length > 0) {
    const detMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    detailGeometries.forEach((g) => group.add(new THREE.Mesh(g, detMat)));
  }

  return group;
}
