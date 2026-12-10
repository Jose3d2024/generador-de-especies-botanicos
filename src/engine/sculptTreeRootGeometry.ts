import * as THREE from 'three';
import { BarkType } from '../types/botany';
import { ensureStandardAttributes, colorizeGeometryGradient } from './foliageGeometryUtils';
import { buildRealisticWoodLimbTube } from './sculptTreeWoodGeometry';
import { mergeSimpleParts } from './sculptTreePrimitives';
export function buildSculptPalmFibrousRootBole(
  basePos: THREE.Vector3,
  baseRadius: number,
  rand: () => number,
  opts: {
    countMult?: number;
    lenMult?: number;
    thickMult?: number;
    baseHex?: string;
    tipHex?: string;
  } = {}
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const countMult = THREE.MathUtils.clamp(opts.countMult ?? 1.0, 0.25, 2.2);
  const lenMult = THREE.MathUtils.clamp(opts.lenMult ?? 1.0, 0.35, 2.6);
  const thickMult = THREE.MathUtils.clamp(opts.thickMult ?? 1.0, 0.35, 2.2);

  const cCollarDark = new THREE.Color(opts.baseHex || '#2a1f18').lerp(new THREE.Color('#18110c'), 0.55);
  const cMid = new THREE.Color(opts.baseHex || '#4a3829');
  const cTip = new THREE.Color(opts.tipHex || '#75614c');

  // Compact dark damp root-boss collar hugging the palm base
  const bossH = Math.max(0.12, Math.min(0.32, baseRadius * 0.95));
  const boss = new THREE.CylinderGeometry(baseRadius * 0.96, baseRadius * 1.18, bossH, 16, 2);
  boss.translate(basePos.x, basePos.y + bossH * 0.42, basePos.z);
  const bossStd = ensureStandardAttributes(boss);
  colorizeGeometryGradient(
    bossStd,
    '#' + cCollarDark.getHexString(),
    '#' + cMid.getHexString(),
    rand,
    0.05
  );
  parts.push(bossStd);

  // Sinuous interwoven fibrous adventitious rootlets
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const rootCount = Math.max(24, Math.round(135 * countMult));

  for (let i = 0; i < rootCount; i++) {
    const angle = (i / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.34;
    const hTier = rand();
    const startY = basePos.y + 0.03 + hTier * Math.max(0.14, baseRadius * 0.68);
    const startR = baseRadius * (0.86 + hTier * 0.16);

    const p0 = new THREE.Vector3(
      basePos.x + Math.cos(angle) * startR,
      startY,
      basePos.z + Math.sin(angle) * startR
    );
    const reach = baseRadius * (1.85 + (1 - hTier) * 1.15 + rand() * 0.55) * lenMult;
    const sway1 = (rand() - 0.5) * 0.36;
    const sway2 = (rand() - 0.5) * 0.45;

    const r1 = THREE.MathUtils.lerp(startR, reach, 0.35);
    const p1 = new THREE.Vector3(
      basePos.x + Math.cos(angle + sway1) * r1,
      basePos.y + (startY - basePos.y) * 0.58 + (rand() - 0.5) * 0.02,
      basePos.z + Math.sin(angle + sway1) * r1
    );
    const r2 = THREE.MathUtils.lerp(startR, reach, 0.70);
    const p2 = new THREE.Vector3(
      basePos.x + Math.cos(angle + sway2) * r2,
      basePos.y + 0.02 + (startY - basePos.y) * 0.18 + (rand() - 0.5) * 0.015,
      basePos.z + Math.sin(angle + sway2) * r2
    );
    const p3 = new THREE.Vector3(
      basePos.x + Math.cos(angle + sway2 * 1.15) * reach,
      basePos.y - 0.035,
      basePos.z + Math.sin(angle + sway2 * 1.15) * reach
    );

    const pts = [p0, p1, p2, p3];
    const radii = [
      Math.max(0.008, baseRadius * 0.048 * thickMult),
      Math.max(0.006, baseRadius * 0.034 * thickMult),
      Math.max(0.004, baseRadius * 0.020 * thickMult),
      0.002,
    ];
    const cols = [cCollarDark, cMid, cMid, cTip];
    const sideDir = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const upDir = new THREE.Vector3(0, 1, 0);
    const baseIdx = positions.length / 3;

    for (let ring = 0; ring < 4; ring++) {
      for (let s = 0; s < 3; s++) {
        const a = (s / 3) * Math.PI * 2 + ring * 0.45;
        const off = sideDir.clone().multiplyScalar(Math.cos(a)).addScaledVector(upDir, Math.sin(a));
        const v = pts[ring].clone().addScaledVector(off, radii[ring]);
        positions.push(v.x, v.y, v.z);
        uvs.push(s / 3, ring / 3);
        colors.push(cols[ring].r, cols[ring].g, cols[ring].b);
      }
    }
    for (let seg = 0; seg < 3; seg++) {
      for (let s = 0; s < 3; s++) {
        const next = (s + 1) % 3;
        const a = baseIdx + seg * 3 + s;
        const b = baseIdx + (seg + 1) * 3 + s;
        const c = baseIdx + (seg + 1) * 3 + next;
        const d = baseIdx + seg * 3 + next;
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const fibGeo = new THREE.BufferGeometry();
  fibGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  fibGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  fibGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  fibGeo.setIndex(indices);
  fibGeo.computeVertexNormals();
  parts.push(ensureStandardAttributes(fibGeo));

  return mergeSimpleParts(parts);
}

/**
 * Aerial prop/stilt roots ("raíces zanco") for Socratea palms, Pandanus, and Mangroves.
 */
export function buildSculptStiltArchRoots(
  trunkCurve: THREE.CatmullRomCurve3,
  baseRadius: number,
  rand: () => number,
  opts: {
    count: number;
    lenMult: number;
    thickMult: number;
    colBaseHex: string;
    colSecondaryHex: string;
    barkType: BarkType;
  }
): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const stiltCount = Math.max(4, Math.min(18, Math.round(opts.count * 2.2)));
  const lenMult = THREE.MathUtils.clamp(opts.lenMult, 0.4, 2.8);
  const thickMult = THREE.MathUtils.clamp(opts.thickMult, 0.4, 2.0);
  const basePt = trunkCurve.getPointAt(0);

  for (let i = 0; i < stiltCount; i++) {
    const tAttach = THREE.MathUtils.clamp(0.06 + (i % 3) * 0.055 + rand() * 0.04, 0.05, 0.28);
    const origin = trunkCurve.getPointAt(tAttach);
    const ang = (i / stiltCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const radialReach = baseRadius * (2.6 + rand() * 1.4) * lenMult;
    const outX = Math.cos(ang);
    const outZ = Math.sin(ang);

    const p0 = new THREE.Vector3(origin.x + outX * baseRadius * 0.45, origin.y, origin.z + outZ * baseRadius * 0.45);
    const p1 = new THREE.Vector3(
      origin.x + outX * radialReach * 0.52,
      Math.max(basePt.y + 0.16, origin.y * 0.72),
      origin.z + outZ * radialReach * 0.52
    );
    const p2 = new THREE.Vector3(
      basePt.x + outX * radialReach * 0.88,
      Math.max(basePt.y + 0.06, origin.y * 0.25),
      basePt.z + outZ * radialReach * 0.88
    );
    const p3 = new THREE.Vector3(
      basePt.x + outX * radialReach,
      basePt.y - 0.06,
      basePt.z + outZ * radialReach
    );

    out.push(
      buildRealisticWoodLimbTube([p0, p1, p2, p3], {
        rStart: Math.max(0.015, baseRadius * 0.22 * thickMult),
        rEnd: Math.max(0.008, baseRadius * 0.08 * thickMult),
        tubularSegs: 10,
        radialSegs: 6,
        roughnessAmt: 0.35,
        colBaseHex: opts.colBaseHex,
        colSecondaryHex: opts.colSecondaryHex,
        isTrunk: false,
        hasParentCollar: true,
        isRoot: true,
        rand,
        barkType: opts.barkType,
      })
    );
  }
  return out;
}

