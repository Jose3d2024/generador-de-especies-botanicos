import {
  PhotoSculptBlueprint,
  PhotoSculptInterval,
  PhotoSculptSlice,
} from '../../types/botany';

import {
  ImageVisionFeatures,
} from './aiTypes';

import {
  rgbToHex,
  rgbToHsl,
} from './visionFeatures';

/**
 * Direct Image-to-3D Reconstruction Extractor (v2 — Border Flood-Fill + Multi-Interval Raycasting):
 * 1) Runs a 4-connected adaptive Flood-Fill BFS from all 4 image edges to remove sky gradients,
 *    studio shadows, and backgrounds WITHOUT punching holes inside the plant subject.
 * 2) Scans 16 vertical slices to extract MULTIPLE separated horizontal matter intervals per height
 *    (detecting cactus arms, bifurcated trunks, open branches, and gaps!).
 * 3) Samples a tight 16x16 foreground pixel color map to wrap exact photo colors onto 3D geometry.
 */
export function extractPhotoSculptBlueprint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  vf: ImageVisionFeatures
): PhotoSculptBlueprint {
  const imgData = ctx.getImageData(0, 0, w, h).data;

  // 1. Full HD native resolution up to 1024x1024 (1:1 pixel accuracy) for Border Flood-Fill & fine-stem/spine detection
  const GW = Math.min(1024, Math.max(48, w));
  const GH = Math.min(1024, Math.max(48, h));
  const gridR = new Float32Array(GW * GH);
  const gridG = new Float32Array(GW * GH);
  const gridB = new Float32Array(GW * GH);
  const gridA = new Uint8Array(GW * GH);

  for (let gy = 0; gy < GH; gy++) {
    const sy = Math.min(h - 1, Math.floor((gy / GH) * h));
    for (let gx = 0; gx < GW; gx++) {
      const sx = Math.min(w - 1, Math.floor((gx / GW) * w));
      const pIdx = (sy * w + sx) * 4;
      const gIdx = gy * GW + gx;
      gridR[gIdx] = imgData[pIdx];
      gridG[gIdx] = imgData[pIdx + 1];
      gridB[gIdx] = imgData[pIdx + 2];
      gridA[gIdx] = imgData[pIdx + 3];
    }
  }

  // Sample the 4 corners first (cleanest background anchors; avoid top/bottom midpoints where tall plants touch the frame!)
  const cornerCoords: [number, number][] = [
    [1, 1],
    [GW - 2, 1],
    [1, GH - 2],
    [GW - 2, GH - 2],
    [1, Math.floor(GH * 0.5)],
    [GW - 2, Math.floor(GH * 0.5)],
  ];
  const borderSeedsR: number[] = [];
  const borderSeedsG: number[] = [];
  const borderSeedsB: number[] = [];
  let borderEdgeLumSum = 0;
  for (const [sx, sy] of cornerCoords) {
    const cx = Math.max(0, Math.min(GW - 1, sx));
    const cy = Math.max(0, Math.min(GH - 1, sy));
    const idx = cy * GW + cx;
    if (gridA[idx] > 160) {
      const r = gridR[idx];
      const g = gridG[idx];
      const b = gridB[idx];
      borderSeedsR.push(r);
      borderSeedsG.push(g);
      borderSeedsB.push(b);
      borderEdgeLumSum += (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    }
  }
  const borderEdgeAvgLum = borderSeedsR.length > 0 ? borderEdgeLumSum / borderSeedsR.length : 0.85;
  const isDarkEdgeBg = borderEdgeAvgLum < 0.22;
  const seedMaxRgb = isDarkEdgeBg ? 22 : 46;
  const bfsMaxRgb = isDarkEdgeBg ? 22 : 54;
  const bfsGradRgb = isDarkEdgeBg ? 28 : 92;
  const bfsNeighborLim = isDarkEdgeBg ? 10 : 13;
  const bfsNeighborJump = isDarkEdgeBg ? 14 : 20;

  // Returns both Euclidean RGB distance AND illumination-invariant chroma distance to the nearest border seed!
  // This lets smooth lighting gradients (bright->dark beige wall) pass while blocking hue shifts (green bokeh -> lavender petals)!
  const distToNearestBorderSeed = (r: number, g: number, b: number): { rgb: number; chroma: number } => {
    if (borderSeedsR.length === 0) return { rgb: 999, chroma: 999 };
    const lum = (r + g + b) / 3;
    const cr = r - lum;
    const cg = g - lum;
    const cb = b - lum;
    let bestRgb = 999;
    let bestChroma = 999;
    for (let k = 0; k < borderSeedsR.length; k++) {
      const sr = borderSeedsR[k];
      const sg = borderSeedsG[k];
      const sb = borderSeedsB[k];
      const dRgb = Math.hypot(r - sr, g - sg, b - sb);
      const sLum = (sr + sg + sb) / 3;
      const dChr = Math.hypot(cr - (sr - sLum), cg - (sg - sLum), cb - (sb - sLum));
      if (dRgb < bestRgb) {
        bestRgb = dRgb;
        bestChroma = dChr;
      }
    }
    return { rgb: bestRgb, chroma: bestChroma };
  };

  const pixelSat = (r: number, g: number, b: number): number => {
    const mx = Math.max(r, g, b);
    if (mx <= 1) return 0;
    const mn = Math.min(r, g, b);
    return (mx - mn) / mx;
  };

  const isBg = new Uint8Array(GW * GH);
  const queue = new Int32Array(GW * GH);
  let qHead = 0;
  let qTail = 0;

  // Seed perimeter pixels that belong to the background (skipping foreground petals/stems touching top/bottom frame)
  const seedBorderCell = (gx: number, gy: number) => {
    const idx = gy * GW + gx;
    if (isBg[idx]) return;
    if (gridA[idx] < 80) {
      isBg[idx] = 1;
      queue[qTail++] = idx;
      return;
    }
    const r = gridR[idx];
    const g = gridG[idx];
    const b = gridB[idx];
    const d = distToNearestBorderSeed(r, g, b);
    if (d.rgb <= seedMaxRgb && d.chroma <= 24) {
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  // Always seed the 4 corners first
  seedBorderCell(0, 0);
  seedBorderCell(GW - 1, 0);
  seedBorderCell(0, GH - 1);
  seedBorderCell(GW - 1, GH - 1);
  for (let x = 0; x < GW; x++) {
    seedBorderCell(x, 0);
    seedBorderCell(x, GH - 1);
  }
  for (let y = 1; y < GH - 1; y++) {
    seedBorderCell(0, y);
    seedBorderCell(GW - 1, y);
  }

  // Pass 1: Illumination-Gradient & Chroma-Locked BFS Flood-Fill
  // Absorbs smooth wall/sky brightness gradients (low chroma shift), stops cold on hue changes (e.g. lavender petals on green bokeh)!
  const dxArr = [-1, 1, 0, 0];
  const dyArr = [0, 0, -1, 1];

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % GW;
    const cy = (cur - cx) / GW;
    const cr = gridR[cur];
    const cg = gridG[cur];
    const cb = gridB[cur];

    for (let d = 0; d < 4; d++) {
      const nx = cx + dxArr[d];
      const ny = cy + dyArr[d];
      if (nx < 0 || nx >= GW || ny < 0 || ny >= GH) continue;
      const nIdx = ny * GW + nx;
      if (isBg[nIdx]) continue;

      if (gridA[nIdx] < 80) {
        isBg[nIdx] = 1;
        queue[qTail++] = nIdx;
        continue;
      }

      const nr = gridR[nIdx];
      const ng = gridG[nIdx];
      const nb = gridB[nIdx];
      const dNeighbor = Math.hypot(nr - cr, ng - cg, nb - cb);
      const dist = distToNearestBorderSeed(nr, ng, nb);
      const sat = pixelSat(nr, ng, nb);

      if (
        (dNeighbor <= bfsNeighborLim && sat < 0.44 && dist.rgb <= bfsGradRgb && dist.chroma <= 26) ||
        (dNeighbor <= bfsNeighborJump && dist.rgb <= bfsMaxRgb && dist.chroma <= 22) ||
        (dist.rgb <= Math.min(24, seedMaxRgb) && dist.chroma <= 16)
      ) {
        isBg[nIdx] = 1;
        queue[qTail++] = nIdx;
      }
    }
  }

  // Pass 2: Clean enclosed background pockets trapped inside bonsai loops & between branches (strict chroma lock!)
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const idx = y * GW + x;
      if (isBg[idx]) continue;
      const r = gridR[idx];
      const g = gridG[idx];
      const b = gridB[idx];
      const sat = pixelSat(r, g, b);
      if (sat >= 0.40) continue;
      const dist = distToNearestBorderSeed(r, g, b);
      if (dist.rgb > 36 || dist.chroma > 18) continue;
      // Check local smoothness (4-neighbor max delta): walls/sky are smooth, bark/leaves have texture
      const idxL = idx - 1;
      const idxR = idx + 1;
      const idxU = idx - GW;
      const idxD = idx + GW;
      const gMax = Math.max(
        Math.hypot(r - gridR[idxL], g - gridG[idxL], b - gridB[idxL]),
        Math.hypot(r - gridR[idxR], g - gridG[idxR], b - gridB[idxR]),
        Math.hypot(r - gridR[idxU], g - gridG[idxU], b - gridB[idxU]),
        Math.hypot(r - gridR[idxD], g - gridG[idxD], b - gridB[idxD])
      );
      if (gMax <= 12) {
        isBg[idx] = 1;
      }
    }
  }

  // Find tight bounding box of the foreground subject in grid coordinates
  let minGX = GW;
  let maxGX = 0;
  let minGY = GH;
  let maxGY = 0;
  let fgCount = 0;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      if (!isBg[y * GW + x]) {
        if (x < minGX) minGX = x;
        if (x > maxGX) maxGX = x;
        if (y < minGY) minGY = y;
        if (y > maxGY) maxGY = y;
        fgCount++;
      }
    }
  }

  // Fallback if flood-fill ate too much (e.g., very low-contrast monochrome photo)
  if (fgCount < GW * GH * 0.03 || maxGX - minGX < GW * 0.08 || maxGY - minGY < GH * 0.08) {
    minGX = Math.floor(GW * 0.1);
    maxGX = Math.floor(GW * 0.9);
    minGY = Math.floor(GH * 0.06);
    maxGY = Math.floor(GH * 0.94);
    for (let y = minGY; y <= maxGY; y++) {
      for (let x = minGX; x <= maxGX; x++) {
        isBg[y * GW + x] = 0;
      }
    }
  }

  const cropGW = Math.max(4, maxGX - minGX);
  const cropGH = Math.max(4, maxGY - minGY);
  const aspectRatio = Number(
    Math.max(0.45, Math.min(2.6, (cropGH / GH * h) / Math.max(1, (cropGW / GW) * w))).toFixed(2)
  );

  // 2. High-Resolution Multi-Interval Raycasting across 32 vertical slices (bottom y=0 .. top y=1)
  const SLICE_COUNT = 32;
  const slices: PhotoSculptSlice[] = [];
  let maxBranchColumns = 1;
  let multiIntervalSlices = 0;
  const bandHalfH = Math.max(1, Math.min(4, Math.round(cropGH / (SLICE_COUNT * 2.5))));

  for (let s = 0; s < SLICE_COUNT; s++) {
    const yNorm = s / (SLICE_COUNT - 1);
    const gyCenter = Math.max(0, Math.min(GH - 1, Math.round(maxGY - yNorm * cropGH)));
    const gyStart = Math.max(minGY, gyCenter - bandHalfH);
    const gyEnd = Math.min(maxGY, gyCenter + bandHalfH);

    // Build a 1D foreground occupancy array across cropGW for this slice band
    const occ = new Uint8Array(cropGW + 1);
    for (let xx = 0; xx <= cropGW; xx++) {
      const gx = minGX + xx;
      let hits = 0;
      for (let yy = gyStart; yy <= gyEnd; yy++) {
        if (!isBg[yy * GW + gx]) hits++;
      }
      if (hits > 0) occ[xx] = 1;
    }

    // Bridge tiny 1px noise gaps
    for (let xx = 1; xx < cropGW; xx++) {
      if (!occ[xx] && occ[xx - 1] && occ[xx + 1]) occ[xx] = 1;
    }

    // Extract distinct horizontal matter intervals [start..end]
    const minRunPx = Math.max(2, Math.round(cropGW * 0.035));
    const intervals: PhotoSculptInterval[] = [];
    let runStart = -1;
    const flushInterval = (rs: number, re: number) => {
      if (re - rs + 1 < minRunPx) return;
      let ir = 0;
      let ig = 0;
      let ib = 0;
      let icnt = 0;
      for (let xx = rs; xx <= re; xx++) {
        const gIdx = gyCenter * GW + (minGX + xx);
        if (!isBg[gIdx]) {
          ir += gridR[gIdx];
          ig += gridG[gIdx];
          ib += gridB[gIdx];
          icnt++;
        }
      }
      const startN = Number((rs / cropGW - 0.5).toFixed(3));
      const endN = Number((re / cropGW - 0.5).toFixed(3));
      const cxN = Number(((startN + endN) * 0.5).toFixed(3));
      const hwN = Number(Math.max(0.025, (endN - startN) * 0.5).toFixed(3));
      const col =
        icnt > 0 ? rgbToHex(ir / icnt, ig / icnt, ib / icnt) : vf.colorLeafMain;
      intervals.push({ start: startN, end: endN, cx: cxN, hw: hwN, color: col });
    };

    for (let xx = 0; xx <= cropGW; xx++) {
      if (occ[xx]) {
        if (runStart === -1) runStart = xx;
      } else if (runStart !== -1) {
        flushInterval(runStart, xx - 1);
        runStart = -1;
      }
    }
    if (runStart !== -1) flushInterval(runStart, cropGW);

    if (intervals.length >= 2) {
      multiIntervalSlices++;
      if (intervals.length > maxBranchColumns) maxBranchColumns = Math.min(5, intervals.length);
    }

    const fallbackCol = yNorm < 0.3 ? vf.colorTrunk : yNorm > 0.72 ? vf.colorLeafTip : vf.colorLeafMain;
    const outerStart = intervals.length > 0 ? intervals[0].start : -0.18;
    const outerEnd = intervals.length > 0 ? intervals[intervals.length - 1].end : 0.18;
    const cx = Number(((outerStart + outerEnd) * 0.5).toFixed(3));
    const hw = Number(Math.max(0.035, Math.min(0.52, (outerEnd - outerStart) * 0.5)).toFixed(3));
    const primaryInterval =
      intervals.length > 0
        ? intervals.reduce((best, cur) => (cur.hw > best.hw ? cur : best), intervals[0])
        : null;
    const color = primaryInterval ? primaryInterval.color : fallbackCol;
    const edgeColor = intervals.length > 0 ? intervals[intervals.length - 1].color : color;

    slices.push({
      y: Number(yNorm.toFixed(3)),
      cx,
      hw,
      color,
      edgeColor,
      intervals: intervals.length > 0 ? intervals : [{ start: cx - hw, end: cx + hw, cx, hw, color }],
    });
  }

  // Detect stem-to-crown transition (proportional to SLICE_COUNT)
  let stemTopFrac = 0.26;
  const baseW = (slices[0].hw + slices[1].hw + slices[2].hw) / 3;
  const upperStart = Math.floor(SLICE_COUNT * 0.3);
  const upperEnd = Math.floor(SLICE_COUNT * 0.88);
  const upperMaxW = Math.max(...slices.slice(upperStart, upperEnd).map((sl) => sl.hw));
  if (baseW > upperMaxW * 0.62) {
    stemTopFrac = 0.14;
  } else {
    let bestJump = 0;
    let bestY = 0.34;
    const searchStart = Math.max(2, Math.floor(SLICE_COUNT * 0.12));
    const searchEnd = Math.min(SLICE_COUNT - 3, Math.floor(SLICE_COUNT * 0.65));
    for (let i = searchStart; i <= searchEnd; i++) {
      const jump = slices[i + 2].hw - slices[i - 2].hw;
      if (jump > bestJump) {
        bestJump = jump;
        bestY = slices[i].y;
      }
    }
    stemTopFrac = Number(Math.max(0.18, Math.min(0.62, bestY)).toFixed(2));
  }

  // 3. Sample a clean HD 32x32 foreground color map (only reading non-background flood-fill pixels!)
  const colorGridW = 32;
  const colorGridH = 32;
  const sampleWin = Math.max(2, Math.min(6, Math.round(Math.min(cropGW, cropGH) / (colorGridW * 1.8))));
  const colorGridHex: string[] = [];
  for (let gy = 0; gy < colorGridH; gy++) {
    const yNorm = (gy + 0.5) / colorGridH;
    const targetGY = Math.max(minGY, Math.min(maxGY, Math.round(maxGY - yNorm * cropGH)));
    const sliceRef = slices[Math.min(SLICE_COUNT - 1, Math.floor(yNorm * SLICE_COUNT))];
    for (let gx = 0; gx < colorGridW; gx++) {
      const xNorm = (gx + 0.5) / colorGridW;
      const targetGX = Math.max(minGX, Math.min(maxGX, Math.round(minGX + xNorm * cropGW)));
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let cnt = 0;
      for (let dy = -sampleWin; dy <= sampleWin; dy++) {
        for (let dx = -sampleWin; dx <= sampleWin; dx++) {
          const sx = Math.max(minGX, Math.min(maxGX, targetGX + dx));
          const sy = Math.max(minGY, Math.min(maxGY, targetGY + dy));
          const idx = sy * GW + sx;
          if (!isBg[idx]) {
            sr += gridR[idx];
            sg += gridG[idx];
            sb += gridB[idx];
            cnt++;
          }
        }
      }
      colorGridHex.push(cnt > 0 ? rgbToHex(sr / cnt, sg / cnt, sb / cnt) : sliceRef.color);
    }
  }

  const isRadialLobes = vf.edgeSpikiness >= 0.24 || vf.upperCapIslands >= 1.55;
  const lobeCount = Math.max(
    5,
    Math.min(14, Math.round(6 + vf.edgeSpikiness * 12 + (vf.vividClusterCount >= 3 ? 2 : 0)))
  );

  // Extract trunk-specific S-curve points and base lean angle from the 2D scan
  const trunkSliceCount = Math.max(2, Math.floor(SLICE_COUNT * stemTopFrac));
  const trunkCurvePoints = slices.slice(0, trunkSliceCount).map(s => s.cx);
  const botCx = slices[0].cx;
  const topCx = slices[trunkSliceCount - 1].cx;
  const trunkLeanAngle = Math.atan2(topCx - botCx, stemTopFrac);

  const blueprint: PhotoSculptBlueprint = {
    aspectRatio,
    stemTopFrac,
    isRadialLobes,
    edgeSpikiness: vf.edgeSpikiness,
    lobeCount,
    maxBranchColumns,
    hasMultiBranchGaps: multiIntervalSlices >= Math.max(3, Math.round(SLICE_COUNT * 0.16)) && maxBranchColumns >= 2,
    photoEnvelopeStrength: 0.72,
    trunkCurvePoints,
    trunkLeanAngle,
    trunkSCurve: Math.abs(topCx - botCx) > 0.05 ? 0.45 : 0,
    slices,
    colorGridW,
    colorGridH,
    colorGridHex,
  };

  // Optional visual diagnostic previews (Flood-Fill mask + 32 multi-interval slices + 32x32 color map)
  let debugMaskDataUrl: string | undefined;
  let debugColorGridDataUrl: string | undefined;
  const foregroundCoveragePct = Math.round((fgCount / Math.max(1, GW * GH)) * 100);
  if (typeof document !== 'undefined') {
    try {
      const mCanvas = document.createElement('canvas');
      const mW = 192;
      const mH = Math.max(96, Math.min(240, Math.round((GH / Math.max(1, GW)) * mW)));
      mCanvas.width = mW;
      mCanvas.height = mH;
      const mCtx = mCanvas.getContext('2d');
      if (mCtx) {
        const imgOut = mCtx.createImageData(mW, mH);
        for (let py = 0; py < mH; py++) {
          const gy = Math.min(GH - 1, Math.floor((py / mH) * GH));
          for (let px = 0; px < mW; px++) {
            const gx = Math.min(GW - 1, Math.floor((px / mW) * GW));
            const gIdx = gy * GW + gx;
            const oIdx = (py * mW + px) * 4;
            if (isBg[gIdx]) {
              // Dark slate-blue checkerboard tint for removed background
              const chk = ((px >> 3) + (py >> 3)) % 2 === 0 ? 18 : 28;
              imgOut.data[oIdx] = chk;
              imgOut.data[oIdx + 1] = chk + 8;
              imgOut.data[oIdx + 2] = chk + 24;
              imgOut.data[oIdx + 3] = 255;
            } else {
              imgOut.data[oIdx] = Math.round(gridR[gIdx]);
              imgOut.data[oIdx + 1] = Math.round(gridG[gIdx]);
              imgOut.data[oIdx + 2] = Math.round(gridB[gIdx]);
              imgOut.data[oIdx + 3] = 255;
            }
          }
        }
        mCtx.putImageData(imgOut, 0, 0);

        // Draw crop bounding box
        const bx = (minGX / GW) * mW;
        const by = (minGY / GH) * mH;
        const bw = (cropGW / GW) * mW;
        const bh = (cropGH / GH) * mH;
        mCtx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
        mCtx.lineWidth = 1;
        mCtx.strokeRect(bx, by, bw, bh);

        // Draw 32 multi-interval raycast slices in bright emerald/cyan
        mCtx.lineWidth = 1.5;
        for (const sl of slices) {
          const sy = by + (1 - sl.y) * bh;
          const ivs = sl.intervals || [];
          mCtx.strokeStyle = ivs.length >= 2 ? '#22d3ee' : '#34d399';
          for (const iv of ivs) {
            const x1 = bx + (iv.start + 0.5) * bw;
            const x2 = bx + (iv.end + 0.5) * bw;
            mCtx.beginPath();
            mCtx.moveTo(x1, sy);
            mCtx.lineTo(x2, sy);
            mCtx.stroke();
          }
        }

        // Draw stemTopFrac transition line in amber
        const stemLineY = by + (1 - stemTopFrac) * bh;
        mCtx.strokeStyle = '#fbbf24';
        mCtx.lineWidth = 1.5;
        mCtx.beginPath();
        mCtx.moveTo(bx, stemLineY);
        mCtx.lineTo(bx + bw, stemLineY);
        mCtx.stroke();

        debugMaskDataUrl = mCanvas.toDataURL('image/png');
      }

      const cCanvas = document.createElement('canvas');
      cCanvas.width = colorGridW * 4;
      cCanvas.height = colorGridH * 4;
      const cCtx = cCanvas.getContext('2d');
      if (cCtx) {
        for (let gy = 0; gy < colorGridH; gy++) {
          for (let gx = 0; gx < colorGridW; gx++) {
            cCtx.fillStyle = colorGridHex[gy * colorGridW + gx] || '#22c55e';
            // Flip Y so top of plant is at top of preview
            cCtx.fillRect(gx * 4, (colorGridH - 1 - gy) * 4, 4, 4);
          }
        }
        debugColorGridDataUrl = cCanvas.toDataURL('image/png');
      }
    } catch {
      // ignore canvas debug preview errors
    }
  }

  // 4. Recalibrate true foreground-only 5-color palette, multi-color palette & archetype using the clean Flood-Fill mask!
  let trR = 0, trG = 0, trB = 0, trCnt = 0;
  let darkTrR = 0, darkTrG = 0, darkTrB = 0, darkTrCnt = 0;
  let lowGreenR = 0, lowGreenG = 0, lowGreenB = 0, lowGreenCnt = 0;
  const upperLavenderRose: { r: number; g: number; b: number; sat: number; lum: number }[] = [];
  const upperNonGreenFloral: { r: number; g: number; b: number; sat: number; lum: number }[] = [];
  const upperDarkVelvetPetal: { r: number; g: number; b: number; sat: number; lum: number }[] = [];
  const upperWarmSpotHighlight: { r: number; g: number; b: number; sat: number; lum: number }[] = [];
  const upperVivid: { r: number; g: number; b: number; sat: number; lum: number }[] = [];
  const upperAll: { r: number; g: number; b: number; sat: number; lum: number }[] = [];
  const fgHueSumR = new Array<number>(12).fill(0);
  const fgHueSumG = new Array<number>(12).fill(0);
  const fgHueSumB = new Array<number>(12).fill(0);
  const fgHueCnt = new Array<number>(12).fill(0);
  let fgLuminousVivid = 0;

  const palStep = Math.max(1, Math.floor(Math.min(cropGW, cropGH) / 96));
  for (let gy = minGY; gy <= maxGY; gy += palStep) {
    const yNorm = (maxGY - gy) / Math.max(1, cropGH);
    for (let gx = minGX; gx <= maxGX; gx += palStep) {
      const idx = gy * GW + gx;
      if (isBg[idx]) continue;
      const r = gridR[idx];
      const g = gridG[idx];
      const b = gridB[idx];
      const [hue, sat, lum] = rgbToHsl(r, g, b);
      const isChlorophyllGreen = hue >= 68 && hue <= 165 && g > r + 8 && g > b + 6;

      if (yNorm < 0.55 && isChlorophyllGreen && sat > 0.2 && lum > 0.12 && lum < 0.72) {
        lowGreenR += r;
        lowGreenG += g;
        lowGreenB += b;
        lowGreenCnt++;
      }

      if (yNorm >= 0.18 && sat > 0.24 && lum > 0.14 && lum < 0.94) {
        const sec = Math.min(11, Math.floor((((hue % 360) + 360) % 360) / 30));
        fgHueSumR[sec] += r;
        fgHueSumG[sec] += g;
        fgHueSumB[sec] += b;
        fgHueCnt[sec]++;
        if (sat > 0.36 && lum > 0.38) fgLuminousVivid++;
      }

      if (yNorm < 0.36) {
        trR += r; trG += g; trB += b; trCnt++;
        if (lum < 0.42 && sat < 0.52) {
          darkTrR += r; darkTrG += g; darkTrB += b; darkTrCnt++;
        }
      } else {
        upperAll.push({ r, g, b, sat, lum });
        // Distinguish lavender/lilac/rose petals (blue >= green - 3, red > green + 4) from brown bark (where green >> blue)!
        const isLavenderOrRose = b >= g - 3 && r >= g + 4 && lum > 0.26 && lum < 0.92;
        if (isLavenderOrRose) {
          upperLavenderRose.push({ r, g, b, sat: Math.max(sat, 0.52), lum });
        }
        // Detect dark velvet / gothic black-purple petals (like black Phalaenopsis orchids) in the upper half
        if (yNorm >= 0.45 && !isChlorophyllGreen && lum >= 0.04 && lum <= 0.26) {
          upperDarkVelvetPetal.push({ r, g, b, sat, lum });
        }
        // Detect warm golden/yellow/crimson/pink ocelli spots in the upper half
        if (
          yNorm >= 0.42 &&
          !isChlorophyllGreen &&
          sat >= 0.32 &&
          lum >= 0.34 &&
          (hue <= 64 || hue >= 270)
        ) {
          upperWarmSpotHighlight.push({ r, g, b, sat, lum });
        }
        if (yNorm >= 0.42 && !isChlorophyllGreen && (sat >= 0.26 || isLavenderOrRose || lum >= 0.78)) {
          upperNonGreenFloral.push({ r, g, b, sat: Math.max(sat, 0.4), lum });
        }
        if ((sat > 0.34 || isLavenderOrRose) && lum > 0.12 && lum < 0.92) {
          upperVivid.push({
            r,
            g,
            b,
            sat: isLavenderOrRose ? Math.max(sat, 0.52) : sat,
            lum,
          });
        }
      }
    }
  }

  const cleanPalette: Partial<ImageVisionFeatures> = {};
  if (darkTrCnt >= 8) {
    cleanPalette.colorTrunk = rgbToHex(darkTrR / darkTrCnt, darkTrG / darkTrCnt, darkTrB / darkTrCnt);
  } else if (trCnt >= 8) {
    cleanPalette.colorTrunk = rgbToHex(trR / trCnt, trG / trCnt, trB / trCnt);
  }

  const cleanTotalHuePx = Math.max(
    1,
    fgHueCnt.reduce((acc, c) => acc + c, 0)
  );
  const cleanRankedSectors = fgHueCnt
    .map((count, sec) => ({ sec, count }))
    .filter((item) => item.count >= Math.max(5, Math.round(cleanTotalHuePx * 0.025)))
    .sort((a, b) => b.count - a.count);

  const hexToHslNormClean = (hex: string): [number, number, number] => {
    const cl = hex.replace('#', '');
    const cr = parseInt(cl.slice(0, 2), 16) || 0;
    const cg = parseInt(cl.slice(2, 4), 16) || 0;
    const cb = parseInt(cl.slice(4, 6), 16) || 0;
    const [hDeg, s, l] = rgbToHsl(cr, cg, cb);
    return [hDeg / 360, s, l];
  };

  const cleanMultiPalette: string[] = [];
  for (const item of cleanRankedSectors) {
    if (cleanMultiPalette.length >= 6) break;
    const cHex = rgbToHex(
      fgHueSumR[item.sec] / item.count,
      fgHueSumG[item.sec] / item.count,
      fgHueSumB[item.sec] / item.count
    );
    const [hA, , lA] = hexToHslNormClean(cHex);
    const distinctFromExisting = cleanMultiPalette.every((prevHex) => {
      const [hB, , lB] = hexToHslNormClean(prevHex);
      const dh = Math.min(Math.abs(hA - hB), 1 - Math.abs(hA - hB));
      return dh >= 0.08 || Math.abs(lA - lB) >= 0.22;
    });
    if (distinctFromExisting) {
      cleanMultiPalette.push(cHex);
    }
  }

  let cleanIsMultiColor = cleanMultiPalette.length >= 3;
  if (!cleanIsMultiColor && cleanMultiPalette.length === 2 && cleanRankedSectors.length >= 2) {
    const [h0] = hexToHslNormClean(cleanMultiPalette[0]);
    const [h1] = hexToHslNormClean(cleanMultiPalette[1]);
    const sep = Math.min(Math.abs(h0 - h1), 1 - Math.abs(h0 - h1));
    if (sep >= 0.2 && cleanRankedSectors[1].count / cleanTotalHuePx >= 0.12) {
      cleanIsMultiColor = true;
    }
  }

  if (isDarkEdgeBg) {
    cleanPalette.isDarkSceneBg = true;
  }

  const isVioletOrPinkHex = (hex: string): boolean => {
    const cl = (hex || '').replace('#', '');
    if (cl.length < 6) return false;
    const r = parseInt(cl.slice(0, 2), 16) || 0;
    const g = parseInt(cl.slice(2, 4), 16) || 0;
    const b = parseInt(cl.slice(4, 6), 16) || 0;
    const [hDeg, sat] = rgbToHsl(r, g, b);
    return sat >= 0.14 && ((hDeg >= 245 && hDeg <= 355) || (r > g + 16 && b >= g - 6));
  };

  const lowerAvgHw =
    slices.slice(1, Math.max(4, Math.floor(SLICE_COUNT * 0.3))).reduce((s, sl) => s + sl.hw, 0) /
    Math.max(1, Math.floor(SLICE_COUNT * 0.3) - 1);
  const upperAvgHw =
    slices.slice(Math.floor(SLICE_COUNT * 0.55), SLICE_COUNT - 1).reduce((s, sl) => s + sl.hw, 0) /
    Math.max(1, SLICE_COUNT - 1 - Math.floor(SLICE_COUNT * 0.55));
  const lowerFullW = Math.min(1, lowerAvgHw * 2);
  const upperFullW = Math.min(1, upperAvgHw * 2);
  const isSingleCenteredStalk =
    maxBranchColumns <= 1 &&
    !blueprint.hasMultiBranchGaps &&
    stemTopFrac >= 0.24 &&
    lowerFullW < 0.42;
  const looksLikeTranslucentFungiColony =
    (vf.translucencyScore ?? 0) >= 0.48 &&
    vf.edgeSpikiness < 0.26 &&
    lowerFullW <= 0.38 &&
    vf.upperCapIslands >= 2.1;
  const isWoodyMultiBranchTree =
    !looksLikeTranslucentFungiColony &&
    ((maxBranchColumns >= 3 && blueprint.hasMultiBranchGaps) ||
      (lowerFullW >= 0.72 && upperFullW >= 0.75 && !isSingleCenteredStalk));

  // Detect dark velvet / black spotted flower (e.g. black Phalaenopsis orchid with golden spots and green basal leaves)
  const isDarkVelvetSpottedFlower =
    !isWoodyMultiBranchTree &&
    lowGreenCnt >= 12 &&
    upperDarkVelvetPetal.length >= 18 &&
    (upperWarmSpotHighlight.length >= 4 || upperNonGreenFloral.length >= 10);

  const hasDistinctUpperFlowerOverGreenBase =
    !isWoodyMultiBranchTree &&
    lowGreenCnt >= 14 &&
    upperNonGreenFloral.length >= 16 &&
    upperNonGreenFloral.length >= upperVivid.length * 0.25;

  const useLavenderOnlyPool =
    !cleanIsMultiColor &&
    upperLavenderRose.length >= 14 &&
    upperLavenderRose.length >= upperVivid.length * 0.42;

  const foliagePool = useLavenderOnlyPool
    ? upperLavenderRose
    : hasDistinctUpperFlowerOverGreenBase
    ? upperNonGreenFloral
    : upperVivid.length >= 16
    ? upperVivid
    : upperAll;
  if (useLavenderOnlyPool) {
    cleanPalette.dominantHueCategory = 'violet';
  }
  if (isDarkVelvetSpottedFlower) {
    cleanPalette.hasGreenBasalStem = true;
    cleanPalette.dominantHueCategory = 'violet';
    cleanPalette.capSpotVariance = Math.max(vf.capSpotVariance, 0.34);
    cleanPalette.colorTrunk = rgbToHex(
      lowGreenR / lowGreenCnt,
      lowGreenG / lowGreenCnt,
      lowGreenB / lowGreenCnt
    );
    const avgDark = (arr: typeof upperDarkVelvetPetal) => {
      const rr = arr.reduce((s, p) => s + p.r, 0) / arr.length;
      const gg = arr.reduce((s, p) => s + p.g, 0) / arr.length;
      const bb = arr.reduce((s, p) => s + p.b, 0) / arr.length;
      // Enrich dark velvet petal tone slightly toward deep royal purple-obsidian so 3D lighting & spots pop
      return rgbToHex(Math.max(28, rr * 1.15 + 12), Math.max(14, gg * 0.9), Math.max(42, bb * 1.25 + 18));
    };
    const spotPool =
      upperWarmSpotHighlight.length >= 4 ? upperWarmSpotHighlight : upperNonGreenFloral;
    const spotHex =
      spotPool.length > 0
        ? rgbToHex(
            spotPool.reduce((s, p) => s + p.r, 0) / spotPool.length,
            spotPool.reduce((s, p) => s + p.g, 0) / spotPool.length,
            spotPool.reduce((s, p) => s + p.b, 0) / spotPool.length
          )
        : '#eab308';
    cleanPalette.colorLeafMain = avgDark(upperDarkVelvetPetal);
    cleanPalette.colorLeafTip = '#581c87';
    cleanPalette.colorFlower = spotHex;
    cleanPalette.colorAccent = '#facc15';
    cleanPalette.isMultiColorSpecimen = false;
  } else if (hasDistinctUpperFlowerOverGreenBase) {
    cleanPalette.hasGreenBasalStem = true;
    cleanPalette.colorTrunk = rgbToHex(
      lowGreenR / lowGreenCnt,
      lowGreenG / lowGreenCnt,
      lowGreenB / lowGreenCnt
    );
    const byLum = [...upperNonGreenFloral].sort((a, b) => a.lum - b.lum);
    const bySat = [...upperNonGreenFloral].sort((a, b) => b.sat - a.sat);
    const avgSlice = (arr: typeof upperNonGreenFloral, a: number, b: number) => {
      const sub = arr.slice(a, Math.max(a + 1, b));
      const rr = sub.reduce((s, p) => s + p.r, 0) / sub.length;
      const gg = sub.reduce((s, p) => s + p.g, 0) / sub.length;
      const bb = sub.reduce((s, p) => s + p.b, 0) / sub.length;
      return rgbToHex(rr, gg, bb);
    };
    const n = byLum.length;
    cleanPalette.colorLeafMain = avgSlice(byLum, Math.floor(n * 0.12), Math.floor(n * 0.55));
    cleanPalette.colorLeafTip = avgSlice(byLum, Math.floor(n * 0.55), Math.floor(n * 0.92));
    cleanPalette.colorFlower = avgSlice(bySat, 0, Math.max(4, Math.floor(n * 0.28)));
    cleanPalette.colorAccent = avgSlice(byLum, Math.floor(n * 0.78), n);
    if (cleanPalette.dominantHueCategory === 'green') {
      cleanPalette.dominantHueCategory =
        upperWarmSpotHighlight.length >= upperLavenderRose.length ? 'crimson' : 'violet';
    }
  } else if (cleanIsMultiColor) {
    cleanPalette.extractedMultiPalette = cleanMultiPalette;
    cleanPalette.isMultiColorSpecimen = true;
    cleanPalette.colorLeafMain = cleanMultiPalette[0];
    cleanPalette.colorLeafTip = cleanMultiPalette[1];
    cleanPalette.colorFlower = cleanMultiPalette[2] || cleanMultiPalette[1];
    cleanPalette.colorAccent = cleanMultiPalette[3] || cleanMultiPalette[2] || cleanMultiPalette[1];
  } else if (foliagePool.length >= 10) {
    // Sort by luminance for deep main foliage vs bright tip/flower highlights
    const byLum = [...foliagePool].sort((a, b) => a.lum - b.lum);
    const bySat = [...foliagePool].sort((a, b) => b.sat - a.sat);
    const avgSlice = (arr: typeof foliagePool, a: number, b: number) => {
      const sub = arr.slice(a, Math.max(a + 1, b));
      const rr = sub.reduce((s, p) => s + p.r, 0) / sub.length;
      const gg = sub.reduce((s, p) => s + p.g, 0) / sub.length;
      const bb = sub.reduce((s, p) => s + p.b, 0) / sub.length;
      return rgbToHex(rr, gg, bb);
    };
    const n = byLum.length;
    cleanPalette.colorLeafMain = avgSlice(byLum, Math.floor(n * 0.15), Math.floor(n * 0.52));
    cleanPalette.colorLeafTip = avgSlice(byLum, Math.floor(n * 0.58), Math.floor(n * 0.88));
    cleanPalette.colorFlower = avgSlice(bySat, 0, Math.max(4, Math.floor(n * 0.22)));
    cleanPalette.colorAccent = avgSlice(byLum, Math.floor(n * 0.82), n);
  }

  if (isWoodyMultiBranchTree) {
    cleanPalette.hasGreenBasalStem = false;
    const effDomHue = cleanPalette.dominantHueCategory || vf.dominantHueCategory;
    const curTip = cleanPalette.colorLeafTip || vf.colorLeafTip;
    const curMain = cleanPalette.colorLeafMain || vf.colorLeafMain;
    const hasFloweringCanopy =
      effDomHue === 'violet' ||
      isVioletOrPinkHex(curTip) ||
      isVioletOrPinkHex(curMain) ||
      vf.vividClusterCount >= 3;

    if (hasFloweringCanopy) {
      if (isVioletOrPinkHex(curTip)) {
        cleanPalette.colorFlower = curTip;
        cleanPalette.colorLeafTip = '#65a30d';
      }
      if (isVioletOrPinkHex(curMain)) {
        if (!cleanPalette.colorFlower) cleanPalette.colorFlower = curMain;
        cleanPalette.colorLeafMain = '#2d5a27';
      }
    }

    // Ensure trunk keeps woody brown tone (e.g. colorLower) instead of green moss or floral hues
    if (vf.colorLower && !isVioletOrPinkHex(vf.colorLower)) {
      const lCl = vf.colorLower.replace('#', '');
      const lr = parseInt(lCl.slice(0, 2), 16) || 0;
      const lg = parseInt(lCl.slice(2, 4), 16) || 0;
      const lb = parseInt(lCl.slice(4, 6), 16) || 0;
      const lowerIsBrightGreen = lg > lr + 18 && lg > lb + 14;
      const curTr = (cleanPalette.colorTrunk || vf.colorTrunk || '').replace('#', '');
      const curTrG = parseInt(curTr.slice(2, 4), 16) || 0;
      const curTrR = parseInt(curTr.slice(0, 2), 16) || 0;
      const curTrB = parseInt(curTr.slice(4, 6), 16) || 0;
      const curTrIsGreen = curTrG > curTrR + 14 && curTrG > curTrB + 10;
      if (!lowerIsBrightGreen && (curTrIsGreen || isVioletOrPinkHex(cleanPalette.colorTrunk || '') || !cleanPalette.colorTrunk)) {
        cleanPalette.colorTrunk = vf.colorLower;
      } else if (curTrIsGreen && darkTrCnt === 0 && trCnt === 0) {
        cleanPalette.colorTrunk = '#71593e';
      }
    }
  }

  const cleanTranslucencyScore = Number(
    Math.min(
      0.92,
      Math.max(
        0,
        ((cleanPalette.isDarkSceneBg ?? vf.isDarkSceneBg) ? 0.36 : 0.06) +
          (fgLuminousVivid / Math.max(1, upperAll.length)) * 0.55 +
          (cleanIsMultiColor ? 0.14 : 0)
      )
    ).toFixed(2)
  );
  if (cleanTranslucencyScore >= 0.35) {
    cleanPalette.translucencyScore = Math.max(vf.translucencyScore ?? 0, cleanTranslucencyScore);
  }

  // Refine 2D archetype using the clean Flood-Fill lower vs upper silhouette & multi-branch topology!
  const cleanTrunkHex = (cleanPalette.colorTrunk || vf.colorTrunk || '#4b3b2c').replace('#', '');
  const ctR = parseInt(cleanTrunkHex.slice(0, 2), 16) || 0;
  const ctG = parseInt(cleanTrunkHex.slice(2, 4), 16) || 0;
  const ctB = parseInt(cleanTrunkHex.slice(4, 6), 16) || 0;
  const ctMax = Math.max(ctR, ctG, ctB);
  const ctMin = Math.min(ctR, ctG, ctB);
  const ctSat = ctMax > 0 ? (ctMax - ctMin) / ctMax : 0;
  const ctLum = (ctR * 0.299 + ctG * 0.587 + ctB * 0.114) / 255;
  const cleanTrunkWoody =
    !(ctG > ctR + 14 && ctG > ctB + 10) && ctSat < 0.44 && ctLum < 0.56;

  const hasBonsaiMultiBranchSilhouette =
    cleanTrunkWoody &&
    !(cleanPalette.hasGreenBasalStem ?? vf.hasGreenBasalStem) &&
    stemTopFrac >= 0.24 &&
    lowerAvgHw <= 0.21 &&
    upperAvgHw >= lowerAvgHw * 1.6 &&
    maxBranchColumns >= 2 &&
    multiIntervalSlices >= Math.max(4, Math.round(SLICE_COUNT * 0.16));
  const isSpikyAutumnBonsaiMisreadAsFungi =
    cleanTrunkWoody &&
    vf.detectedArchetype === 'fungi_umbel_colony' &&
    vf.edgeSpikiness >= 0.38 &&
    stemTopFrac >= 0.32 &&
    maxBranchColumns >= 3;
  const isMultiColorOrSmoothFungiColony =
    !isWoodyMultiBranchTree &&
    !(cleanPalette.hasGreenBasalStem ?? vf.hasGreenBasalStem) &&
    vf.edgeSpikiness < 0.35 &&
    vf.dominantHueCategory !== 'green' &&
    ((cleanIsMultiColor &&
      ((cleanPalette.isDarkSceneBg ?? vf.isDarkSceneBg) || vf.upperCapIslands >= 1.8 || maxBranchColumns >= 2)) ||
      ((cleanPalette.isDarkSceneBg ?? vf.isDarkSceneBg) &&
        (vf.upperCapIslands >= 2.1 ||
          (maxBranchColumns >= 3 && lowerAvgHw <= 0.36 && stemTopFrac >= 0.22))) ||
      ((cleanPalette.translucencyScore ?? vf.translucencyScore ?? 0) >= 0.4 &&
        (vf.upperCapIslands >= 1.7 || maxBranchColumns >= 2)));

  if (isMultiColorOrSmoothFungiColony) {
    cleanPalette.detectedArchetype = 'fungi_umbel_colony';
  } else if (isWoodyMultiBranchTree) {
    const floweringTree =
      (cleanPalette.dominantHueCategory || vf.dominantHueCategory) === 'violet' ||
      Boolean(cleanPalette.colorFlower && isVioletOrPinkHex(cleanPalette.colorFlower));
    cleanPalette.detectedArchetype = floweringTree ? 'weeping_tree' : 'sympodial_broadleaf_tree';
  } else if (
    isSpikyAutumnBonsaiMisreadAsFungi ||
    (hasBonsaiMultiBranchSilhouette &&
      (vf.detectedArchetype === 'sympodial_broadleaf_tree' ||
        vf.detectedArchetype === 'spiny_claw_rosette'))
  ) {
    cleanPalette.detectedArchetype = 'gnarled_bonsai_cloud';
  }

  return Object.assign(blueprint, {
    __debugMaskDataUrl: debugMaskDataUrl,
    __debugColorGridDataUrl: debugColorGridDataUrl,
    __foregroundCoveragePct: foregroundCoveragePct,
    __cleanPalette: cleanPalette,
  });
}
