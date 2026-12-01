import * as THREE from 'three';

import {
  PhotoSculptBlueprint,
} from '../../types/botany';

/**
 * Hybrid Bounding Envelope & Color-Map Projector:
 * Gently molds generated botanical 3D geometries to match the uploaded photo's
 * 16-slice silhouette (including multi-interval branch columns) and blends the
 * photo's real 16×16 foreground pixel colors onto vertices while preserving 3D shading.
 */
export function applyPhotoEnvelopeToGeometries(
  bodyGeometries: THREE.BufferGeometry[],
  detailGeometries: THREE.BufferGeometry[],
  bp: PhotoSculptBlueprint,
  fallbackHex: string,
  preserveMultiColor = false,
  hasStylizedOrPatternShader = false
): void {
  const strength = THREE.MathUtils.clamp(bp.photoEnvelopeStrength ?? 0.72, 0.05, 1.0);
  const allGeos = [...bodyGeometries, ...detailGeometries];
  if (allGeos.length === 0) return;

  let minY = Infinity;
  let maxY = -Infinity;
  let maxAbsR = 0.25;

  for (const geo of allGeos) {
    const pos = geo.getAttribute('position');
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const r = Math.hypot(x, z);
      if (r > maxAbsR) maxAbsR = r;
    }
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY) || maxY - minY < 0.15) return;

  const spanY = maxY - minY;
  const targetW = spanY / Math.max(0.45, Math.min(2.4, bp.aspectRatio || 1.0));
  const gridW = Math.max(2, bp.colorGridW || 16);
  const gridH = Math.max(2, bp.colorGridH || 16);

  const c00 = new THREE.Color();
  const c10 = new THREE.Color();
  const c01 = new THREE.Color();
  const c11 = new THREE.Color();
  const cTop = new THREE.Color();
  const cBot = new THREE.Color();
  const cSample = new THREE.Color();
  const cVert = new THREE.Color();

  const sampleGridColor = (uNorm: number, vNorm: number): THREE.Color => {
    const u = THREE.MathUtils.clamp(uNorm, 0, 1) * (gridW - 1);
    const v = THREE.MathUtils.clamp(vNorm, 0, 1) * (gridH - 1);
    const x0 = Math.floor(u);
    const y0 = Math.floor(v);
    const x1 = Math.min(gridW - 1, x0 + 1);
    const y1 = Math.min(gridH - 1, y0 + 1);
    const fx = u - x0;
    const fy = v - y0;
    const hexAt = (gx: number, gy: number) => bp.colorGridHex[gy * gridW + gx] || fallbackHex;
    c00.set(hexAt(x0, y0));
    c10.set(hexAt(x1, y0));
    c01.set(hexAt(x0, y1));
    c11.set(hexAt(x1, y1));
    cBot.copy(c00).lerp(c10, fx);
    cTop.copy(c01).lerp(c11, fx);
    return cSample.copy(cBot).lerp(cTop, fy);
  };

  const slices = bp.slices;
  const sampleSliceAt = (yNorm: number) => {
    const fIdx = THREE.MathUtils.clamp(yNorm, 0, 1) * (slices.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(slices.length - 1, i0 + 1);
    const t = fIdx - i0;
    return {
      cx: THREE.MathUtils.lerp(slices[i0].cx, slices[i1].cx, t),
      hw: THREE.MathUtils.lerp(slices[i0].hw, slices[i1].hw, t),
      intervals: t < 0.5 ? slices[i0].intervals : slices[i1].intervals,
    };
  };

  const morphGeometries = (
    geos: THREE.BufferGeometry[],
    envelopeWeight: number,
    colorBlendWeight: number
  ) => {
    for (const geo of geos) {
      const pos = geo.getAttribute('position');
      if (!pos) continue;
      const col = geo.getAttribute('color');

      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        const y = pos.getY(i);
        let z = pos.getZ(i);
        const yNorm = THREE.MathUtils.clamp((y - minY) / spanY, 0, 1);
        const rootSafe = THREE.MathUtils.smoothstep(yNorm, 0.14, 0.34);
        const effEnv = envelopeWeight * rootSafe;
        const sl = sampleSliceAt(yNorm);

        // 1. Gently conform radial spread & horizontal centerline to the photo's silhouette
        const targetCx = sl.cx * targetW * 0.55;
        const targetMaxR = Math.max(0.12, sl.hw * targetW * 1.08);
        const rNow = Math.hypot(x, z);

        if (rNow > targetMaxR && effEnv > 0) {
          const clampedR = THREE.MathUtils.lerp(rNow, targetMaxR, effEnv * strength);
          const ratio = clampedR / Math.max(1e-4, rNow);
          x *= ratio;
          z *= ratio;
        }

        // Shift gently toward the photo's centerline lean (only above root collar)
        const leanFactor = Math.min(1, yNorm * 2.2) * effEnv * strength * 0.42;
        x += targetCx * leanFactor;

        // If the photo has separated multi-branch intervals at this height, subtly pull
        // foliage/branches toward their nearest detected column center
        if (
          bp.hasMultiBranchGaps &&
          sl.intervals &&
          sl.intervals.length >= 2 &&
          effEnv > 0.14
        ) {
          let nearestCx = sl.intervals[0].cx * targetW * 0.72;
          let bestDist = Math.abs(x - nearestCx);
          for (let k = 1; k < sl.intervals.length; k++) {
            const candCx = sl.intervals[k].cx * targetW * 0.72;
            const d = Math.abs(x - candCx);
            if (d < bestDist) {
              bestDist = d;
              nearestCx = candCx;
            }
          }
          x = THREE.MathUtils.lerp(x, nearestCx, 0.16 * effEnv * strength);
        }

        pos.setXYZ(i, x, y, z);

        // 2. Project exact 16×16 photo pixel color smoothly onto vertex colors (with gray-halo saturation guard)
        if (col && colorBlendWeight > 0) {
          const photoU = THREE.MathUtils.clamp(0.5 + (x / Math.max(0.35, maxAbsR * 1.15)) * 0.46, 0, 1);
          const pc = sampleGridColor(photoU, yNorm);
          const maxC = Math.max(pc.r, pc.g, pc.b);
          const minC = Math.min(pc.r, pc.g, pc.b);
          const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0;
          // Reduce weight if sampled photo pixel is desaturated/grayish due to background edge bleed
          const satGuard = sat < 0.14 ? 0.25 : 1.0;

          cVert.setRGB(col.getX(i), col.getY(i), col.getZ(i));
          cVert.lerp(pc, colorBlendWeight * strength * satGuard);
          col.setXYZ(i, cVert.r, cVert.g, cVert.b);
        }
      }

      pos.needsUpdate = true;
      if (col) col.needsUpdate = true;
      // Do NOT call geo.computeVertexNormals() here: geometries are non-indexed after ensureStandardAttributes(),
      // so recomputing normals would overwrite smooth normals with flat low-poly faceted triangles!
    }
  };

  // Both detail geometries AND body twigs/branches share the identical spatial warp (envelopeWeight = 0.24)
  // so small outer twigs stay perfectly attached inside their leaf clusters while roots remain undisturbed.
  // Lower photo tint weight when shader already drives patterns/translucency/multicolor so contrast stays crisp.
  const detailColorWeight =
    preserveMultiColor || hasStylizedOrPatternShader ? 0.12 : 0.38;

  morphGeometries(detailGeometries, 0.24, detailColorWeight);
  morphGeometries(bodyGeometries, 0.24, 0.0);
}
