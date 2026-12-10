import * as THREE from 'three';

import {
  SurfaceElementType,
} from '../../types/botany';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

import {
  computeTwistFreeFrames,
} from '../alienFloraGenerator';

import {
  buildSculptedBarkMossMantle,
} from './fungiMoss';

import {
  buildCustomContouredLeaf,
} from './leafBlades';

import {
  buildSmoothCurveTube,
  colorizeGeometryByHeight,
} from './shared';

export function applySurfaceElementGeometries(
  surfaceType: SurfaceElementType,
  mainStemCurves: { curve: THREE.CatmullRomCurve3; rStart: number; rEnd: number }[],
  bodyGeometries: THREE.BufferGeometry[],
  detailGeometries: THREE.BufferGeometry[],
  colTrunk: string,
  colTrunkDark: string,
  colLeafMain: string,
  colLeafTip: string,
  colFlower: string,
  colAccent: string,
  leafScale: number,
  densityMult: number,
  thornDensity: number,
  thornLength: number,
  rand: () => number,
  thornCurvature = 0.3
): void {
  if (surfaceType === 'braided_vines') {
    mainStemCurves.slice(0, 4).forEach(({ curve, rStart, rEnd }, idx) => {
      const strands = idx === 0 ? 5 : 3;
      const steps = 34;
      const frames = computeTwistFreeFrames(curve, steps);

      for (let st = 0; st < strands; st++) {
        const vPts: THREE.Vector3[] = [];
        const phase = (st / strands) * Math.PI * 2;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const pt = curve.getPointAt(t);
          const N = frames.normals[i];
          const B = frames.binormals[i];
          const rStem = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));
          const ang = phase + t * Math.PI * 5.5;
          const endTaper = Math.sin(t * Math.PI);
          const offsetR = rStem * 0.55 * endTaper;

          vPts.push(
            new THREE.Vector3(
              pt.x + offsetR * (Math.cos(ang) * N.x + Math.sin(ang) * B.x),
              Math.max(-0.03, pt.y + offsetR * (Math.cos(ang) * N.y + Math.sin(ang) * B.y)),
              pt.z + offsetR * (Math.cos(ang) * N.z + Math.sin(ang) * B.z)
            )
          );
        }
        bodyGeometries.push(
          buildSmoothCurveTube(
            vPts,
            rStart * 0.28,
            rEnd * 0.26,
            Math.max(16, Math.round(24 * densityMult)),
            5,
            colTrunkDark,
            colLeafMain,
            rand,
            0,
            0,
            true
          )
        );
      }
    });
  } else if (surfaceType === 'curved_thorns_spines') {
    const thornMult = Math.max(0.4, thornDensity || 1.0);
    const thornScale = Math.max(0.4, thornLength || 1.0);

    mainStemCurves.forEach(({ curve, rStart, rEnd }) => {
      const thornCount = Math.max(
        6,
        Math.round(14 * thornMult * Math.min(1.3, densityMult))
      );
      const frames = computeTwistFreeFrames(curve, thornCount);

      for (let i = 1; i < thornCount; i++) {
        const t = i / thornCount;
        const pt = curve.getPointAt(t);
        const T = frames.tangents[i];
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));

        for (let k = 0; k < 2; k++) {
          const theta = i * 2.39996 + k * Math.PI;
          const outDir = new THREE.Vector3(
            Math.cos(theta) * N.x + Math.sin(theta) * B.x,
            Math.cos(theta) * N.y + Math.sin(theta) * B.y,
            Math.cos(theta) * N.z + Math.sin(theta) * B.z
          ).normalize();

          const tLen = Math.max(0.06, rHere * 2.2 * thornScale * (1.1 - t * 0.35));
          const tBaseR = Math.max(0.014, rHere * 0.38);
          const hook = THREE.MathUtils.clamp(thornCurvature, 0, 1);
          const upBias1 = THREE.MathUtils.lerp(0.28, -0.10, hook);
          const upBias2 = THREE.MathUtils.lerp(0.35, -0.68, hook);

          const p0 = pt.clone();
          const p1 = pt
            .clone()
            .addScaledVector(outDir, rHere + tLen * 0.55)
            .addScaledVector(T, tLen * upBias1);
          const p2 = p1
            .clone()
            .addScaledVector(outDir, tLen * (0.48 - hook * 0.14))
            .addScaledVector(T, tLen * upBias2);

          detailGeometries.push(
            buildSmoothCurveTube(
              [p0, p1, p2],
              tBaseR,
              0.002,
              7,
              4,
              colLeafMain,
              colLeafTip,
              rand,
              0,
              0,
              true
            )
          );
        }
      }
    });
  } else if (surfaceType === 'moss_lichen_bark') {
    const barkMossParts = buildSculptedBarkMossMantle(
      mainStemCurves.slice(0, 4),
      colLeafMain,
      colLeafTip,
      leafScale * 0.78,
      densityMult,
      0.55,
      rand
    );
    for (const mp of barkMossParts) {
      detailGeometries.push(mp);
    }
  } else if (surfaceType === 'strangler_root_web') {
    mainStemCurves.slice(0, 6).forEach(({ curve, rStart, rEnd }, idx) => {
      const pairs = idx === 0 ? 3 : 2;
      const steps = 28;
      const frames = computeTwistFreeFrames(curve, steps);

      for (let pIdx = 0; pIdx < pairs; pIdx++) {
        for (const dirSign of [-1, 1]) {
          const rPts: THREE.Vector3[] = [];
          const phase = (pIdx / pairs) * Math.PI * 2 + (dirSign < 0 ? 0.5 : 0);
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const pt = curve.getPointAt(t);
            const N = frames.normals[i];
            const B = frames.binormals[i];
            const rStem = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));
            const ang = phase + dirSign * t * Math.PI * 3.8;
            const flare = t < 0.22 && idx === 0 ? (1 - t / 0.22) * rStart * 0.75 : 0;
            const offsetR = rStem * 0.82 + flare;
            rPts.push(
              new THREE.Vector3(
                pt.x + offsetR * (Math.cos(ang) * N.x + Math.sin(ang) * B.x),
                Math.max(-0.04, pt.y + offsetR * (Math.cos(ang) * N.y + Math.sin(ang) * B.y)),
                pt.z + offsetR * (Math.cos(ang) * N.z + Math.sin(ang) * B.z)
              )
            );
          }
          bodyGeometries.push(
            buildSmoothCurveTube(
              rPts,
              rStart * 0.22,
              rEnd * 0.18,
              Math.max(14, Math.round(20 * densityMult)),
              5,
              colTrunkDark,
              colAccent,
              rand,
              3,
              0.12,
              true
            )
          );
        }
      }
    });
  } else if (surfaceType === 'rose_hooked_prickles') {
    const thornMult = Math.max(0.5, thornDensity || 1.1);
    const thornScale = Math.max(0.5, thornLength || 1.0);
    mainStemCurves.forEach(({ curve, rStart, rEnd }) => {
      const prickleCount = Math.max(8, Math.round(16 * thornMult * Math.min(1.3, densityMult)));
      const frames = computeTwistFreeFrames(curve, prickleCount);
      for (let i = 1; i < prickleCount; i++) {
        const t = i / prickleCount;
        const pt = curve.getPointAt(t);
        const T = frames.tangents[i];
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));
        const theta = i * 2.39996;
        const outDir = new THREE.Vector3(
          Math.cos(theta) * N.x + Math.sin(theta) * B.x,
          Math.cos(theta) * N.y + Math.sin(theta) * B.y,
          Math.cos(theta) * N.z + Math.sin(theta) * B.z
        ).normalize();
        const pLen = Math.max(0.07, rHere * 2.4 * thornScale);
        const p0 = pt.clone().addScaledVector(outDir, rHere * 0.45);
        const p1 = pt
          .clone()
          .addScaledVector(outDir, rHere + pLen * 0.62)
          .addScaledVector(T, pLen * 0.08);
        const p2 = p1
          .clone()
          .addScaledVector(outDir, pLen * 0.35)
          .addScaledVector(T, -pLen * 0.42);
        const prickle = buildSmoothCurveTube(
          [p0, p1, p2],
          Math.max(0.02, rHere * 0.48),
          0.002,
          6,
          4,
          colTrunkDark,
          colFlower,
          rand,
          0,
          0,
          true
        );
        detailGeometries.push(prickle);
      }
    });
  } else if (surfaceType === 'cactus_areole_spine_bursts') {
    const thornMult = Math.max(0.5, thornDensity || 1.1);
    const thornScale = Math.max(0.5, thornLength || 1.15);
    mainStemCurves.slice(0, 6).forEach(({ curve, rStart, rEnd }) => {
      const areoleSteps = Math.max(6, Math.round(11 * thornMult * Math.min(1.25, densityMult)));
      const frames = computeTwistFreeFrames(curve, areoleSteps);
      for (let i = 1; i < areoleSteps; i++) {
        const t = i / areoleSteps;
        const pt = curve.getPointAt(t);
        const T = frames.tangents[i];
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));
        for (let row = 0; row < 3; row++) {
          const theta = i * 1.15 + (row / 3) * Math.PI * 2;
          const outDir = new THREE.Vector3(
            Math.cos(theta) * N.x + Math.sin(theta) * B.x,
            Math.cos(theta) * N.y + Math.sin(theta) * B.y,
            Math.cos(theta) * N.z + Math.sin(theta) * B.z
          ).normalize();
          const sideDir = new THREE.Vector3().crossVectors(outDir, T).normalize();
          const areolePos = pt.clone().addScaledVector(outDir, rHere * 0.88);
          const spineVectors = [
            outDir.clone(),
            outDir.clone().addScaledVector(T, 0.45).normalize(),
            outDir.clone().addScaledVector(T, -0.45).normalize(),
            outDir.clone().addScaledVector(sideDir, 0.45).normalize(),
            outDir.clone().addScaledVector(sideDir, -0.45).normalize(),
          ];
          spineVectors.forEach((sVec, sIdx) => {
            const sLen =
              Math.max(0.08, rHere * (sIdx === 0 ? 2.8 : 1.85) * thornScale) *
              (1.05 - t * 0.25);
            const tipPos = areolePos.clone().addScaledVector(sVec, sLen);
            const midPos = areolePos.clone().lerp(tipPos, 0.5);
            detailGeometries.push(
              buildSmoothCurveTube(
                [areolePos.clone().addScaledVector(outDir, -rHere * 0.2), midPos, tipPos],
                Math.max(0.008, rHere * (sIdx === 0 ? 0.18 : 0.12)),
                0.0015,
                3,
                4,
                colAccent,
                colLeafTip,
                rand,
                0,
                0,
                true
              )
            );
          });
        }
      }
    });
  } else if (surfaceType === 'armored_dragon_scales') {
    mainStemCurves.slice(0, 5).forEach(({ curve, rStart, rEnd }) => {
      const rings = Math.max(8, Math.round(14 * Math.min(1.3, densityMult)));
      const frames = computeTwistFreeFrames(curve, rings);
      for (let i = 1; i < rings; i++) {
        const t = i / rings;
        const pt = curve.getPointAt(t);
        const T = frames.tangents[i];
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));
        const scalesInRing = 5;
        for (let s = 0; s < scalesInRing; s++) {
          const theta = (s / scalesInRing) * Math.PI * 2 + (i % 2) * (Math.PI / scalesInRing);
          const outDir = new THREE.Vector3(
            Math.cos(theta) * N.x + Math.sin(theta) * B.x,
            Math.cos(theta) * N.y + Math.sin(theta) * B.y,
            Math.cos(theta) * N.z + Math.sin(theta) * B.z
          ).normalize();
          const scaleDir = outDir.clone().multiplyScalar(0.58).addScaledVector(T, 0.65).normalize();
          const scLen = Math.max(0.08, rHere * 1.45);
          const scGeo = buildCustomContouredLeaf(
            scLen,
            0.78,
            1,
            0.22,
            colTrunkDark,
            colAccent,
            rand
          );
          const qRot = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            scaleDir
          );
          const m = new THREE.Matrix4().makeRotationFromQuaternion(qRot);
          m.setPosition(
            pt.x + outDir.x * rHere * 0.72,
            pt.y + outDir.y * rHere * 0.72,
            pt.z + outDir.z * rHere * 0.72
          );
          scGeo.applyMatrix4(m);
          detailGeometries.push(scGeo);
        }
      }
    });
  } else if (surfaceType === 'shelf_fungi_conks') {
    mainStemCurves.slice(0, 4).forEach(({ curve, rStart, rEnd }, cIdx) => {
      const conkCount = cIdx === 0 ? 9 : 4;
      const frames = computeTwistFreeFrames(curve, conkCount + 2);
      for (let i = 1; i <= conkCount; i++) {
        const t = 0.14 + (i / (conkCount + 1)) * 0.72;
        const pt = curve.getPointAt(t);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));
        const theta = i * 2.39996 + cIdx * 1.1;
        const outDir = new THREE.Vector3(
          Math.cos(theta) * N.x + Math.sin(theta) * B.x,
          0,
          Math.cos(theta) * N.z + Math.sin(theta) * B.z
        ).normalize();
        const conkR = Math.max(0.09, rHere * (1.25 + (i % 3) * 0.35) * leafScale);
        const conkGeo = new THREE.CylinderGeometry(
          conkR,
          conkR * 0.65,
          conkR * 0.28,
          14,
          2,
          false,
          -Math.PI * 0.62,
          Math.PI * 1.24
        );
        const cPos = conkGeo.attributes.position as THREE.BufferAttribute;
        for (let v = 0; v < cPos.count; v++) {
          const vx = cPos.getX(v);
          const vy = cPos.getY(v);
          const vz = cPos.getZ(v);
          const rDist = Math.sqrt(vx * vx + vz * vz) / Math.max(0.001, conkR);
          const ringWave = Math.sin(rDist * Math.PI * 4) * conkR * 0.04;
          cPos.setY(v, vy + ringWave);
        }
        conkGeo.computeVertexNormals();
        colorizeGeometryByHeight(conkGeo, colLeafMain, colLeafTip, -conkR * 0.15, conkR * 0.2);
        const yaw = Math.atan2(outDir.x, outDir.z);
        conkGeo.rotateY(yaw);
        conkGeo.translate(
          pt.x + outDir.x * rHere * 0.65,
          pt.y,
          pt.z + outDir.z * rHere * 0.65
        );
        detailGeometries.push(conkGeo);
      }
    });
  } else if (surfaceType === 'biolum_nodule_pustules') {
    mainStemCurves.slice(0, 6).forEach(({ curve, rStart, rEnd }) => {
      const noduleSteps = Math.max(7, Math.round(12 * Math.min(1.3, densityMult)));
      const frames = computeTwistFreeFrames(curve, noduleSteps);
      for (let i = 1; i < noduleSteps; i++) {
        const t = i / noduleSteps;
        const pt = curve.getPointAt(t);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));
        for (let k = 0; k < 2; k++) {
          const theta = i * 2.39996 + k * Math.PI * 0.95;
          const outDir = new THREE.Vector3(
            Math.cos(theta) * N.x + Math.sin(theta) * B.x,
            Math.cos(theta) * N.y + Math.sin(theta) * B.y,
            Math.cos(theta) * N.z + Math.sin(theta) * B.z
          ).normalize();
          const nodR = Math.max(0.045, rHere * (0.48 + (i % 3) * 0.14));
          const nodGeo = new THREE.IcosahedronGeometry(nodR, 1);
          colorizeGeometryByHeight(nodGeo, colFlower, colAccent, -nodR, nodR);
          nodGeo.translate(
            pt.x + outDir.x * (rHere * 0.78),
            pt.y + outDir.y * (rHere * 0.78),
            pt.z + outDir.z * (rHere * 0.78)
          );
          detailGeometries.push(nodGeo);
        }
      }
    });
  } else if (surfaceType === 'rhomboid_pinecone_scales') {
    mainStemCurves.slice(0, 4).forEach(({ curve, rStart, rEnd }) => {
      const rings = Math.max(9, Math.round(15 * Math.min(1.25, densityMult)));
      const frames = computeTwistFreeFrames(curve, rings);
      for (let i = 1; i < rings; i++) {
        const t = i / rings;
        const pt = curve.getPointAt(t);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.75));
        for (let s = 0; s < 6; s++) {
          const theta = (s / 6) * Math.PI * 2 + (i % 2) * (Math.PI / 6);
          const outDir = new THREE.Vector3(
            Math.cos(theta) * N.x + Math.sin(theta) * B.x,
            Math.cos(theta) * N.y + Math.sin(theta) * B.y,
            Math.cos(theta) * N.z + Math.sin(theta) * B.z
          ).normalize();
          const scGeo = new THREE.IcosahedronGeometry(Math.max(0.05, rHere * 0.56), 0);
          scGeo.scale(1.15, 0.85, 0.52);
          scGeo.applyMatrix4(
            new THREE.Matrix4().makeRotationFromQuaternion(
              new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), outDir)
            )
          );
          scGeo.translate(
            pt.x + outDir.x * rHere * 0.84,
            pt.y + outDir.y * rHere * 0.84,
            pt.z + outDir.z * rHere * 0.84
          );
          const sStd = ensureStandardAttributes(scGeo);
          colorizeGeometryGradient(sStd, colTrunkDark, colLeafMain, rand, 0.04);
          detailGeometries.push(sStd);
        }
      }
    });
  } else if (surfaceType === 'fleshy_tubercles_warts') {
    mainStemCurves.slice(0, 10).forEach(({ curve, rStart, rEnd }, curveIdx) => {
      const pMid = curve.getPointAt(0.5);
      const isStraightLatheAxis =
        curveIdx === 0 &&
        mainStemCurves.length > 1 &&
        rStart > rEnd * 1.65 &&
        Math.hypot(pMid.x, pMid.z) < 0.04;
      if (isStraightLatheAxis) return;
      const steps = Math.max(12, Math.round(18 * Math.min(1.25, densityMult)));
      const frames = computeTwistFreeFrames(curve, steps);
      const wartsPerRing = 5;
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 0.5);
        const pt = curve.getPointAt(t);
        const T = frames.tangents[Math.min(i, frames.tangents.length - 1)];
        const N = frames.normals[Math.min(i, frames.normals.length - 1)];
        const B = frames.binormals[Math.min(i, frames.binormals.length - 1)];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));
        for (let k = 0; k < wartsPerRing; k++) {
          const theta = i * 0.65 + (k / wartsPerRing) * Math.PI * 2 + rand() * 0.25;
          const outDir = new THREE.Vector3(
            Math.cos(theta) * N.x + Math.sin(theta) * B.x,
            Math.cos(theta) * N.y + Math.sin(theta) * B.y,
            Math.cos(theta) * N.z + Math.sin(theta) * B.z
          ).normalize();
          const isPolypCrater = k === 0 && i % 3 === 1 && colFlower.toLowerCase() !== colTrunk.toLowerCase();
          const wartR = Math.min(0.11, Math.max(0.028, rHere * (0.30 + rand() * 0.14)));
          if (isPolypCrater) {
            // Sculpted radial polyp crater disc protruding cleanly from the column surface
            const rimR = wartR * 1.15;
            const cup = new THREE.TorusGeometry(rimR * 0.65, rimR * 0.34, 6, 12);
            const qOrient = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), outDir);
            cup.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(qOrient));
            cup.translate(
              pt.x + outDir.x * rHere * 0.96,
              pt.y + outDir.y * rHere * 0.96,
              pt.z + outDir.z * rHere * 0.96
            );
            const cStd = ensureStandardAttributes(cup);
            colorizeGeometryGradient(cStd, colLeafMain, colFlower, rand, 0.04);
            detailGeometries.push(cStd);
          } else {
            const wartGeo = new THREE.IcosahedronGeometry(wartR, 1);
            wartGeo.scale(1.0, 0.78, 1.0);
            const wobbleDir = outDir.clone().addScaledVector(T, (rand() - 0.5) * 0.15).normalize();
            wartGeo.translate(
              pt.x + wobbleDir.x * rHere * 0.94,
              pt.y + wobbleDir.y * rHere * 0.94,
              pt.z + wobbleDir.z * rHere * 0.94
            );
            const wStd = ensureStandardAttributes(wartGeo);
            colorizeGeometryGradient(wStd, colLeafMain, colLeafTip, rand, 0.05);
            detailGeometries.push(wStd);
          }
        }
      }
    });
  }
}

export function buildIsolatedSurfacePreviewGroup(
  surfaceType: SurfaceElementType,
  colors: {
    trunk?: string;
    main?: string;
    tip?: string;
    flower?: string;
    accent?: string;
  } = {}
): THREE.Group {
  let s = 7171;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const palettes: Record<
    SurfaceElementType,
    { trunk: string; dark: string; main: string; tip: string; flower: string; accent: string }
  > = {
    braided_vines: { trunk: '#5c4028', dark: '#362212', main: '#65a30d', tip: '#bef264', flower: '#4ade80', accent: '#84cc16' },
    curved_thorns_spines: { trunk: '#4a3525', dark: '#2b1d12', main: '#84cc16', tip: '#fef08a', flower: '#65a30d', accent: '#fde047' },
    moss_lichen_bark: { trunk: '#422f20', dark: '#24170e', main: '#4d7c0f', tip: '#bef264', flower: '#65a30d', accent: '#a3e635' },
    smooth_striated: { trunk: '#4d8b31', dark: '#1e4612', main: '#84cc16', tip: '#bef264', flower: '#4ade80', accent: '#86efac' },
    strangler_root_web: { trunk: '#3b2416', dark: '#24150c', main: '#d97706', tip: '#fbbf24', flower: '#f59e0b', accent: '#fbbf24' },
    rose_hooked_prickles: { trunk: '#15803d', dark: '#14532d', main: '#dc2626', tip: '#fda4af', flower: '#ef4444', accent: '#f43f5e' },
    cactus_areole_spine_bursts: { trunk: '#15803d', dark: '#052e16', main: '#eab308', tip: '#fef9c3', flower: '#facc15', accent: '#fde047' },
    armored_dragon_scales: { trunk: '#27272a', dark: '#18181b', main: '#0284c7', tip: '#7dd3fc', flower: '#0ea5e9', accent: '#38bdf8' },
    shelf_fungi_conks: { trunk: '#3b2618', dark: '#1f1209', main: '#d97706', tip: '#fef3c7', flower: '#f59e0b', accent: '#fde68a' },
    biolum_nodule_pustules: { trunk: '#1e1b4b', dark: '#0f172a', main: '#06b6d4', tip: '#c084fc', flower: '#22d3ee', accent: '#f472b6' },
    rhomboid_pinecone_scales: { trunk: '#451a03', dark: '#270e02', main: '#d97706', tip: '#fbbf24', flower: '#f59e0b', accent: '#fcd34d' },
    fleshy_tubercles_warts: { trunk: '#c49a76', dark: '#3e2716', main: '#c49a76', tip: '#e6ccb2', flower: '#ddb892', accent: '#ede0d4' },
  };
  const pal = palettes[surfaceType] || {
    trunk: colors.trunk || '#6b4c35',
    dark: '#3b2818',
    main: colors.main || '#22c55e',
    tip: colors.tip || '#86efac',
    flower: colors.flower || '#f472b6',
    accent: colors.accent || '#38bdf8',
  };

  const stemPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.72, 0.04),
    new THREE.Vector3(-0.04, 1.44, -0.03),
    new THREE.Vector3(0.02, 2.15, 0.02),
  ];
  const stemCurve = new THREE.CatmullRomCurve3(stemPts);
  const rStart = 0.36;
  const rEnd = 0.28;
  const isFluted = surfaceType === 'smooth_striated' || surfaceType === 'cactus_areole_spine_bursts';
  const baseBodyCol = surfaceType === 'fleshy_tubercles_warts' ? '#4a3222' : pal.trunk;
  const stemTube = buildSmoothCurveTube(
    stemPts,
    rStart,
    rEnd,
    18,
    12,
    pal.dark,
    baseBodyCol,
    rand,
    isFluted ? 10 : 5,
    isFluted ? 0.24 : 0.08,
    true,
    { capTop: true, capBottom: true }
  );

  const bodyGeometries: THREE.BufferGeometry[] = [stemTube];
  const detailGeometries: THREE.BufferGeometry[] = [];

  applySurfaceElementGeometries(
    surfaceType,
    [{ curve: stemCurve, rStart, rEnd }],
    bodyGeometries,
    detailGeometries,
    pal.trunk,
    pal.dark,
    pal.main,
    pal.tip,
    pal.flower,
    pal.accent,
    1.15,
    1.15,
    0.95,
    1.25,
    rand
  );

  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: surfaceType === 'smooth_striated' ? 0.42 : 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  bodyGeometries.forEach((g) => group.add(new THREE.Mesh(g, bodyMat)));

  if (detailGeometries.length > 0) {
    const detMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    detailGeometries.forEach((g) => group.add(new THREE.Mesh(g, detMat)));
  }

  return group;
}
