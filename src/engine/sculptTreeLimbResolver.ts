import * as THREE from 'three';
import { CustomSculptTreeConfig } from '../types/botany';
import type { ResolvedSculptLimb } from './sculptTreeWoodGeometry';
export function resolveDeformedSculptLimbs(
  config: CustomSculptTreeConfig
): Map<string, ResolvedSculptLimb> {
  const resolved = new Map<string, ResolvedSculptLimb>();
  if (!config.limbs || config.limbs.length === 0) return resolved;

  // Sort parent-first: trunks (0) -> branches (1) -> twigs (2+) -> roots
  const ordered = [...config.limbs].sort((a, b) => {
    const aRoot = a.kind === 'root' ? 1 : 0;
    const bRoot = b.kind === 'root' ? 1 : 0;
    if (aRoot !== bRoot) return aRoot - bRoot;
    return (a.level ?? 0) - (b.level ?? 0);
  });

  const windRad = ((config.windDirectionDeg ?? 30) * Math.PI) / 180;
  const windDirX = Math.cos(windRad);
  const windDirZ = Math.sin(windRad);
  const windBend = THREE.MathUtils.clamp(config.windStaticBend ?? 0, -1.2, 1.8);
  const globalGrav = THREE.MathUtils.clamp(config.gravityStrength ?? 0.15, -1.2, 1.8);
  const taper = THREE.MathUtils.clamp(config.branchTaper ?? 0.65, 0.1, 1.0);

  for (const limb of ordered) {
    const rawPts = limb.points && limb.points.length >= 2
      ? limb.points.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z))
      : [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.0, 0)];

    // Maintain exact physical attachment to parent limb point with branch collar embed
    let r0 = Math.max(0.012, limb.radiusStart || 0.12);
    if (limb.parentId) {
      const parent = resolved.get(limb.parentId);
      if (parent) {
        const ptT = THREE.MathUtils.clamp(limb.parentT ?? 0.5, 0.0, 1.0);
        const anchorPos = parent.curve.getPointAt(ptT);
        const parentRad = THREE.MathUtils.lerp(parent.radiusStart, parent.radiusEnd, Math.pow(ptT, 0.85));

        // Leonardo da Vinci's Pipe Model: daughter limb diameter cannot exceed parent diameter at the joint
        const isTipFork = ptT >= 0.85;
        const maxAllowedR0 = isTipFork ? parentRad * 0.90 : parentRad * 0.72;
        if (r0 > maxAllowedR0) {
          const ratio = maxAllowedR0 / r0;
          r0 = maxAllowedR0;
          if (limb.radiusEnd) {
            limb.radiusEnd = Math.max(0.006, limb.radiusEnd * ratio);
          }
        }

        const outDir =
          rawPts.length >= 2
            ? rawPts[1].clone().sub(rawPts[0]).normalize()
            : new THREE.Vector3(0, 1, 0);

        const parentTan = parent.curve.getTangentAt(ptT).normalize();

        // Tip forks embed along parent tangent inside the crotch; lateral branches start at the parent centerline
        const sunkenBase = isTipFork
          ? anchorPos.clone().addScaledVector(parentTan, -parentRad * 0.28)
          : anchorPos.clone().addScaledVector(outDir, -parentRad * 0.12);

        const delta = sunkenBase.sub(rawPts[0]);
        for (const p of rawPts) {
          p.add(delta);
        }
      }
    }

    let approxLen = 0;
    for (let i = 1; i < rawPts.length; i++) {
      approxLen += rawPts[i].distanceTo(rawPts[i - 1]);
    }
    approxLen = Math.max(0.2, approxLen);

    const n = rawPts.length;
    const isRoot = limb.kind === 'root';
    const isTrunk = limb.kind === 'trunk';
    const limbGrav = globalGrav + (limb.gravityWeight ?? 0);

    const deformedPts = rawPts.map((pt, i) => {
      const u = n > 1 ? i / (n - 1) : 0;
      const out = pt.clone();
      if (!isRoot) {
        const gravScale = isTrunk ? 0.14 : 0.38;
        const windScale = isTrunk ? 0.24 : 0.48;
        const bendPow = u * u;
        out.y = Math.max(0.02 * (i === 0 ? 0 : 1), out.y - limbGrav * bendPow * approxLen * gravScale);
        if (Math.abs(windBend) > 0.002) {
          const heightWeight = THREE.MathUtils.clamp(out.y * 0.35 + u, 0.25, 1.4);
          out.x += windDirX * windBend * bendPow * approxLen * windScale * heightWeight * 0.72;
          out.z += windDirZ * windBend * bendPow * approxLen * windScale * heightWeight * 0.72;
        }
      } else {
        if (i === n - 1) {
          out.y = Math.min(-0.02, out.y);
        } else if (i > 0) {
          out.y = Math.max(-0.04, out.y);
        }
      }
      return out;
    });

    // Guard against degenerate zero-length duplicate points before CatmullRomCurve3
    const cleanCurvePts: THREE.Vector3[] = [deformedPts[0].clone()];
    for (let i = 1; i < deformedPts.length; i++) {
      if (deformedPts[i].distanceToSquared(cleanCurvePts[cleanCurvePts.length - 1]) > 1e-5) {
        cleanCurvePts.push(deformedPts[i].clone());
      }
    }
    if (cleanCurvePts.length < 2) {
      cleanCurvePts.push(deformedPts[0].clone().add(new THREE.Vector3(0, 0.08, 0)));
    }

    const rEndRaw = Math.max(0.008, limb.radiusEnd || r0 * (1 - taper * 0.58));
    // Maintain realistic botanical wood thickness (anti-horn protection: never collapse to zero)
    const r1 = THREE.MathUtils.clamp(Math.min(rEndRaw * (1.18 - taper * 0.35), r0 * 0.92), 0.008, r0 * 0.96);

    resolved.set(limb.id, {
      id: limb.id,
      kind: limb.kind,
      level: limb.level ?? 0,
      parentId: limb.parentId ?? null,
      points: deformedPts,
      curve: new THREE.CatmullRomCurve3(cleanCurvePts),
      radiusStart: r0,
      radiusEnd: r1,
    });
  }

  return resolved;
}

