import {
  ImageVisionFeatures,
} from './aiTypes';

import {
  DetectedBotanicalArchetype,
} from './kingdomCatalog';

export function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

export function extractVisionFeaturesFromCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): ImageVisionFeatures {
  const imgData = ctx.getImageData(0, 0, w, h).data;

  // 1. Sample border pixels (top, left, right margins) to detect background color & luminance
  const borderSamples: [number, number, number, number, number][] = []; // r, g, b, sat, lum
  const borderStep = Math.max(2, Math.floor(Math.min(w, h) / 40));
  for (let x = 0; x < w; x += borderStep) {
    for (const y of [2, Math.min(h - 1, Math.floor(h * 0.04))]) {
      const idx = (y * w + x) * 4;
      if (imgData[idx + 3] > 40) {
        const [, sat, lum] = rgbToHsl(imgData[idx], imgData[idx + 1], imgData[idx + 2]);
        borderSamples.push([imgData[idx], imgData[idx + 1], imgData[idx + 2], sat, lum]);
      }
    }
  }
  for (let y = 0; y < Math.floor(h * 0.7); y += borderStep) {
    for (const x of [2, Math.max(0, w - 3)]) {
      const idx = (y * w + x) * 4;
      if (imgData[idx + 3] > 40) {
        const [, sat, lum] = rgbToHsl(imgData[idx], imgData[idx + 1], imgData[idx + 2]);
        borderSamples.push([imgData[idx], imgData[idx + 1], imgData[idx + 2], sat, lum]);
      }
    }
  }

  let avgBorderLum = 0.85;
  let avgBorderR = 240;
  let avgBorderG = 240;
  let avgBorderB = 240;
  if (borderSamples.length > 0) {
    let sumL = 0,
      sumR = 0,
      sumG = 0,
      sumB = 0;
    for (const [r, g, b, , l] of borderSamples) {
      sumR += r;
      sumG += g;
      sumB += b;
      sumL += l;
    }
    avgBorderR = sumR / borderSamples.length;
    avgBorderG = sumG / borderSamples.length;
    avgBorderB = sumB / borderSamples.length;
    avgBorderLum = sumL / borderSamples.length;
  }

  // Also sample 4 corners + lateral midpoints cleanly so dark forests aren't fooled by one bright sky ray
  const anchorPts: [number, number][] = [
    [2, 2],
    [Math.max(0, w - 3), 2],
    [2, Math.max(0, h - 3)],
    [Math.max(0, w - 3), Math.max(0, h - 3)],
    [2, Math.floor(h * 0.5)],
    [Math.max(0, w - 3), Math.floor(h * 0.5)],
  ];
  let anchorLumSum = 0;
  let anchorLumCnt = 0;
  for (const [ax, ay] of anchorPts) {
    const aIdx = (ay * w + ax) * 4;
    if (imgData[aIdx + 3] > 40) {
      const [, , lum] = rgbToHsl(imgData[aIdx], imgData[aIdx + 1], imgData[aIdx + 2]);
      anchorLumSum += lum;
      anchorLumCnt++;
    }
  }
  const anchorEdgeAvgLum = anchorLumCnt > 0 ? anchorLumSum / anchorLumCnt : avgBorderLum;
  const isDarkSceneBg = avgBorderLum < 0.32 || anchorEdgeAvgLum < 0.22;

  const isPixelForeground = (r: number, g: number, b: number, a: number): boolean => {
    if (a < 60) return false;
    const [, sat, lum] = rgbToHsl(r, g, b);
    if (!isDarkSceneBg) {
      const isCheckerboardGrey = sat < 0.08 && lum > 0.7;
      const isNearWhite = lum > 0.9 && sat < 0.2;
      const distToBorder = Math.hypot(r - avgBorderR, g - avgBorderG, b - avgBorderB);
      if (isCheckerboardGrey || isNearWhite || (distToBorder < 26 && sat < 0.15)) {
        return false;
      }
      return true;
    } else {
      const distToBorder = Math.hypot(r - avgBorderR, g - avgBorderG, b - avgBorderB);
      if (lum < 0.05) return false;
      if (distToBorder < 34 && sat < 0.35 && lum < avgBorderLum + 0.1) return false;
      if (sat < 0.22 && lum < avgBorderLum + 0.06) return false;
      return true;
    }
  };

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  const trunkSamples: [number, number, number][] = [];
  const woodBarkSamples: [number, number, number][] = [];
  const mossGreenSamples: [number, number, number][] = [];
  const lowerGreenSamples: [number, number, number][] = [];
  const leafMainSamples: [number, number, number][] = [];
  const leafTipSamples: [number, number, number][] = [];
  const accentSamples: [number, number, number][] = [];
  const darkSpotSamples: [number, number, number][] = [];

  // Hue-specific buckets in the upper crown so complementary iridescent colors never cancel out into beige!
  const upperWarmCoralSamples: [number, number, number][] = [];
  const upperPinkVioletSamples: [number, number, number][] = [];
  const upperCyanBlueSamples: [number, number, number][] = [];
  const upperZoneAllSamples: [number, number, number][] = [];
  const lowerZoneAllSamples: [number, number, number][] = [];

  let fgCount = 0;
  let centerMidCount = 0;
  let topHalfFg = 0;
  let botHalfFg = 0;
  let edgeTransitions = 0;

  let hueGreenVotes = 0;
  let hueCrimsonVotes = 0;
  let hueVioletVotes = 0;
  let hueGoldenVotes = 0;
  let hueCyanVotes = 0;
  let warmOrangePixels = 0;
  let luminousSatPixels = 0;
  const hueSectorSumR = new Array<number>(12).fill(0);
  const hueSectorSumG = new Array<number>(12).fill(0);
  const hueSectorSumB = new Array<number>(12).fill(0);
  const hueSectorCount = new Array<number>(12).fill(0);

  const step = Math.max(1, Math.floor(Math.min(w, h) / 96));

  const NUM_BANDS = 10;
  const bandFgRuns = new Array<number>(NUM_BANDS).fill(0);
  const bandVividRuns = new Array<number>(NUM_BANDS).fill(0);
  const bandMinX = new Array<number>(NUM_BANDS).fill(w);
  const bandMaxX = new Array<number>(NUM_BANDS).fill(0);
  const bandCentroidXSum = new Array<number>(NUM_BANDS).fill(0);
  const bandFgCount = new Array<number>(NUM_BANDS).fill(0);
  const bandSpotTransitions = new Array<number>(NUM_BANDS).fill(0);

  for (let y = 0; y < h; y += step) {
    let prevIsFg = false;
    let prevIsVivid = false;
    let currentFgRunLen = 0;
    let currentVividRunLen = 0;
    const bandIdx = Math.min(NUM_BANDS - 1, Math.floor((y / h) * NUM_BANDS));

    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const a = imgData[idx + 3];

      const [hue, sat, lum] = rgbToHsl(r, g, b);
      const isFg = isPixelForeground(r, g, b, a);
      const isVivid = isFg && sat > 0.35 && lum > 0.25 && lum < 0.88;

      if (isFg !== prevIsFg) {
        edgeTransitions++;
        if (!isFg && currentFgRunLen >= 2) {
          bandFgRuns[bandIdx]++;
        }
        currentFgRunLen = 0;
        prevIsFg = isFg;
      }
      if (isFg) currentFgRunLen++;

      if (isVivid !== prevIsVivid) {
        if (!isVivid && currentVividRunLen >= 2) {
          bandVividRuns[bandIdx]++;
        }
        if (isFg && bandIdx <= 6) {
          bandSpotTransitions[bandIdx]++;
        }
        currentVividRunLen = 0;
        prevIsVivid = isVivid;
      }
      if (isVivid) currentVividRunLen++;

      if (!isFg) continue;

      fgCount++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x < bandMinX[bandIdx]) bandMinX[bandIdx] = x;
      if (x > bandMaxX[bandIdx]) bandMaxX[bandIdx] = x;
      bandCentroidXSum[bandIdx] += x / w;
      bandFgCount[bandIdx]++;

      const normX = x / w;
      const normY = y / h;
      if (normY < 0.56) topHalfFg++;
      else botHalfFg++;

      if (normX > 0.36 && normX < 0.64 && normY > 0.25 && normY < 0.68) {
        centerMidCount++;
      }

      // Collect upper-crown hue buckets (y < 0.65, central 76% width so bokeh forest edges don't dominate)
      if (normY < 0.66 && normX > 0.12 && normX < 0.88 && sat > 0.26 && lum > 0.22 && lum < 0.88) {
        if ((hue >= 345 || hue <= 52) && sat > 0.32) {
          upperWarmCoralSamples.push([r, g, b]);
        } else if (hue >= 255 && hue < 345 && sat > 0.26) {
          upperPinkVioletSamples.push([r, g, b]);
        } else if (hue >= 170 && hue < 255 && sat > 0.25) {
          upperCyanBlueSamples.push([r, g, b]);
        }
      }

      // Collect lower-half chlorophyll green stem/basal leaf samples
      if (normY >= 0.52 && hue >= 65 && hue <= 165 && sat > 0.22 && lum > 0.12 && lum < 0.70) {
        lowerGreenSamples.push([r, g, b]);
      }
      if (normY < 0.44 && sat > 0.14 && lum > 0.12 && lum < 0.90) {
        upperZoneAllSamples.push([r, g, b]);
      } else if (normY > 0.58 && sat > 0.12 && lum > 0.10 && lum < 0.85) {
        lowerZoneAllSamples.push([r, g, b]);
      }

      // Collect pure brown wood bark samples vs chlorophyll moss green samples
      if (hue >= 14 && hue <= 48 && sat >= 0.16 && sat <= 0.65 && lum >= 0.10 && lum <= 0.52) {
        woodBarkSamples.push([r, g, b]);
      } else if (hue >= 58 && hue <= 158 && sat >= 0.26 && lum >= 0.14 && lum <= 0.62) {
        mossGreenSamples.push([r, g, b]);
      }

      if (sat > 0.18) {
        if (hue >= 10 && hue <= 46 && sat > 0.38 && lum > 0.25) {
          warmOrangePixels++;
        }
        if (sat > 0.24 && lum > 0.14 && lum < 0.90) {
          const sec = Math.min(11, Math.floor((((hue % 360) + 360) % 360) / 30));
          hueSectorSumR[sec] += r;
          hueSectorSumG[sec] += g;
          hueSectorSumB[sec] += b;
          hueSectorCount[sec]++;
          if (sat > 0.36 && lum > 0.38) {
            luminousSatPixels++;
          }
        }
        if ((hue >= 335 || hue <= 18) && sat > 0.25) hueCrimsonVotes += 2;
        else if (hue > 18 && hue < 68 && lum > 0.28) hueGoldenVotes += 2.1;
        else if (hue >= 68 && hue <= 165) hueGreenVotes += 2;
        else if (hue >= 245 && hue < 335) hueVioletVotes += 2;
        else if (hue > 165 && hue < 245) hueCyanVotes += 1.8;
      }

      const isWoodyOrStalk =
        (sat < 0.38 && lum > 0.05 && lum < 0.48) ||
        (hue >= 12 && hue <= 48 && sat < 0.62 && lum < 0.46);

      // Ignore white-background anti-aliased fringe pixels (lum > 0.72 with moderate saturation) for foliage colors
      const isWhiteHaloFringe = !isDarkSceneBg && lum > 0.70 && sat < 0.52;

      if (isWoodyOrStalk && normY > 0.32) {
        trunkSamples.push([r, g, b]);
      } else if (isWoodyOrStalk && normY <= 0.55) {
        darkSpotSamples.push([r, g, b]);
        trunkSamples.push([r, g, b]);
      } else if (!isWhiteHaloFringe && sat > 0.42 && lum > 0.36 && lum <= 0.70) {
        leafTipSamples.push([r, g, b]);
        if (sat > 0.58) accentSamples.push([r, g, b]);
      } else if (!isWhiteHaloFringe && sat > 0.22 && lum <= 0.66) {
        leafMainSamples.push([r, g, b]);
      } else if (lum < 0.55) {
        trunkSamples.push([r, g, b]);
      }
    }
    if (currentFgRunLen >= 2) bandFgRuns[bandIdx]++;
    if (currentVividRunLen >= 2) bandVividRuns[bandIdx]++;
  }

  const avgColor = (
    arr: [number, number, number][],
    fallback: string
  ): string => {
    if (arr.length === 0) return fallback;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (const [r, g, b] of arr) {
      sr += r;
      sg += g;
      sb += b;
    }
    return rgbToHex(sr / arr.length, sg / arr.length, sb / arr.length);
  };

  // Compute multi-hue iridescence score (high when warm coral/orange + cool cyan/blue or pink/violet coexist in upper head)
  const upperHueTotal = Math.max(
    1,
    upperWarmCoralSamples.length + upperPinkVioletSamples.length + upperCyanBlueSamples.length
  );
  const warmFrac = upperWarmCoralSamples.length / upperHueTotal;
  const pinkFrac = upperPinkVioletSamples.length / upperHueTotal;
  const cyanFrac = upperCyanBlueSamples.length / upperHueTotal;
  const activeHueBuckets =
    (upperWarmCoralSamples.length > 48 ? 1 : 0) +
    (upperPinkVioletSamples.length > 40 ? 1 : 0) +
    (upperCyanBlueSamples.length > 40 ? 1 : 0);

  const iridescentScore = Number(
    Math.min(
      1,
      activeHueBuckets >= 2
        ? 0.55 + Math.min(warmFrac, cyanFrac + pinkFrac) * 1.4
        : 0.08
    ).toFixed(2)
  );

  const hasGreenBasalStem = lowerGreenSamples.length > 24;

  let dominantHueCategory: ImageVisionFeatures['dominantHueCategory'] = 'green';
  const maxVotes = Math.max(
    hueGreenVotes,
    hueCrimsonVotes,
    hueVioletVotes,
    hueGoldenVotes,
    hueCyanVotes
  );
  if (maxVotes < 8) dominantHueCategory = 'earthy';
  else if (iridescentScore >= 0.55 && upperWarmCoralSamples.length > 20) dominantHueCategory = 'golden';
  else if (maxVotes === hueGoldenVotes) dominantHueCategory = 'golden';
  else if (maxVotes === hueCrimsonVotes) dominantHueCategory = 'crimson';
  else if (maxVotes === hueVioletVotes) dominantHueCategory = 'violet';
  else if (maxVotes === hueCyanVotes) dominantHueCategory = 'cyan';
  else dominantHueCategory = 'green';

  // If the image has an iridescent multi-hue head (like image_290829a3.png), pick each color from its pure hue bucket
  // instead of averaging orange + cyan into washed-out beige!
  const hasSignificantWoodAndMoss =
    woodBarkSamples.length > 25 && mossGreenSamples.length > 20 && iridescentScore < 0.45;

  let colorTrunk = hasSignificantWoodAndMoss
    ? avgColor(woodBarkSamples, '#583e2a')
    : hasGreenBasalStem && iridescentScore >= 0.48
    ? avgColor(lowerGreenSamples, '#2f6e24')
    : avgColor(woodBarkSamples.length > 15 ? woodBarkSamples : trunkSamples, '#4a3525');

  let colorLeafMain: string;
  let colorLeafTip: string;
  let colorFlower: string;
  let colorAccent: string;

  if (iridescentScore >= 0.52) {
    colorLeafMain = avgColor(upperWarmCoralSamples, '#f97316');
    colorFlower =
      upperPinkVioletSamples.length >= upperCyanBlueSamples.length
        ? avgColor(upperPinkVioletSamples, '#f472b6')
        : avgColor(upperWarmCoralSamples, '#fb7185');
    colorLeafTip = avgColor(upperPinkVioletSamples, '#f472b6');
    colorAccent = avgColor(upperCyanBlueSamples, '#38bdf8');
    if (hasGreenBasalStem) {
      colorTrunk = avgColor(lowerGreenSamples, '#2e6f21');
    }
  } else if (hasSignificantWoodAndMoss && dominantHueCategory === 'green') {
    colorTrunk = avgColor(woodBarkSamples, '#583e2a');
    colorLeafMain = avgColor(mossGreenSamples, '#4a7c1d');
    colorLeafTip = '#7cb524';
    colorFlower = '#5c8f22';
    colorAccent = '#8ec435';
  } else {
    colorLeafMain = avgColor(
      mossGreenSamples.length > leafMainSamples.length * 0.4 && dominantHueCategory === 'green'
        ? mossGreenSamples
        : leafMainSamples,
      dominantHueCategory === 'golden'
        ? '#d97706'
        : dominantHueCategory === 'crimson'
        ? '#881337'
        : dominantHueCategory === 'violet'
        ? '#6d28d9'
        : '#3f7a1d'
    );
    colorLeafTip = avgColor(
      leafTipSamples,
      dominantHueCategory === 'golden'
        ? '#f59e0b'
        : dominantHueCategory === 'crimson'
        ? '#dc2626'
        : dominantHueCategory === 'violet'
        ? '#c084fc'
        : '#7cb524'
    );
    colorFlower = avgColor(accentSamples, colorLeafTip);
    colorAccent =
      darkSpotSamples.length > 15
        ? avgColor(darkSpotSamples, '#291d18')
        : colorFlower;
  }

  const bboxW = Math.max(10, maxX - minX);
  const bboxH = Math.max(10, maxY - minY);
  const aspectRatio = Number((bboxH / bboxW).toFixed(2));
  const totalSampleCells = Math.max(1, (w / step) * (h / step));
  const centerOpenness = Number(
    Math.max(0, Math.min(1, 1 - centerMidCount / Math.max(1, fgCount * 0.22))).toFixed(2)
  );
  const topDensityRatio = Number(
    (topHalfFg / Math.max(1, topHalfFg + botHalfFg)).toFixed(2)
  );
  const edgeSpikiness = Number(
    Math.min(1, edgeTransitions / Math.max(1, totalSampleCells * 0.22)).toFixed(2)
  );

  const rowsPerBand = Math.max(1, Math.floor(h / step / NUM_BANDS));
  const avgRunsInBands = (startB: number, endB: number, arr: number[]) => {
    let sum = 0;
    let count = 0;
    for (let b = startB; b <= endB; b++) {
      sum += arr[b] / rowsPerBand;
      count++;
    }
    return count > 0 ? sum / count : 0;
  };

  const upperCapIslands = Number(
    Math.max(
      avgRunsInBands(1, 5, bandVividRuns),
      avgRunsInBands(1, 4, bandFgRuns) * 0.85
    ).toFixed(2)
  );
  const midStemIslands = Number(avgRunsInBands(4, 7, bandFgRuns).toFixed(2));
  const vividClusterCount = Math.round(
    Math.max(1, avgRunsInBands(1, 6, bandVividRuns) * 2.2)
  );

  const upperSpotScore =
    (bandSpotTransitions[1] +
      bandSpotTransitions[2] +
      bandSpotTransitions[3] +
      bandSpotTransitions[4] +
      bandSpotTransitions[5]) /
    Math.max(1, rowsPerBand * 5 * 4);
  const capSpotVariance = Number(Math.min(1, upperSpotScore).toFixed(2));

  let upperWidthSum = 0;
  let lowerWidthSum = 0;
  for (let b = 1; b <= 4; b++) {
    if (bandMaxX[b] > bandMinX[b]) upperWidthSum += (bandMaxX[b] - bandMinX[b]) / w;
  }
  for (let b = 6; b <= 8; b++) {
    if (bandMaxX[b] > bandMinX[b]) lowerWidthSum += (bandMaxX[b] - bandMinX[b]) / w;
  }
  const upperWidthRatio = Number((upperWidthSum / 4).toFixed(2));
  const lowerWidthRatio = Number((lowerWidthSum / 3).toFixed(2));

  const centroids: number[] = [];
  for (let b = 3; b <= 8; b++) {
    if (bandFgCount[b] > 4) {
      centroids.push(bandCentroidXSum[b] / bandFgCount[b]);
    }
  }
  let trunkSCurve = 0.15;
  if (centroids.length >= 3) {
    const minC = Math.min(...centroids);
    const maxC = Math.max(...centroids);
    trunkSCurve = Number(Math.min(1, (maxC - minC) * 2.4).toFixed(2));
  }

  const warmOrangeRatio = Number(
    (warmOrangePixels / Math.max(1, fgCount)).toFixed(2)
  );

  const hasEnclosedCenterHole =
    !isDarkSceneBg &&
    centerOpenness > 0.36 &&
    midStemIslands >= 1.6 &&
    midStemIslands <= 3.6 &&
    lowerWidthRatio < 0.48 &&
    warmOrangeRatio < 0.18 &&
    iridescentScore < 0.45;

  const totalHueSectorPixels = Math.max(
    1,
    hueSectorCount.reduce((acc, c) => acc + c, 0)
  );
  const rankedSectors = hueSectorCount
    .map((count, sec) => ({ sec, count }))
    .filter((item) => item.count >= Math.max(6, Math.round(totalHueSectorPixels * 0.03)))
    .sort((a, b) => b.count - a.count);

  const hexToHslNorm = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const [hDeg, s, l] = rgbToHsl(r, g, b);
    return [hDeg / 360, s, l];
  };

  const extractedMultiPalette: string[] = [];
  for (const item of rankedSectors) {
    if (extractedMultiPalette.length >= 6) break;
    const cHex = rgbToHex(
      hueSectorSumR[item.sec] / item.count,
      hueSectorSumG[item.sec] / item.count,
      hueSectorSumB[item.sec] / item.count
    );
    const [hA, , lA] = hexToHslNorm(cHex);
    const distinctFromExisting = extractedMultiPalette.every((prevHex) => {
      const [hB, , lB] = hexToHslNorm(prevHex);
      const dh = Math.min(Math.abs(hA - hB), 1 - Math.abs(hA - hB));
      return dh >= 0.075 || Math.abs(lA - lB) >= 0.22;
    });
    if (distinctFromExisting) {
      extractedMultiPalette.push(cHex);
    }
  }
  const isMultiColorSpecimen = extractedMultiPalette.length >= 3;
  const luminousRatio = luminousSatPixels / Math.max(1, fgCount);
  const translucencyScore = Number(
    Math.min(
      0.92,
      Math.max(
        0,
        (isDarkSceneBg ? 0.34 : 0.06) +
          luminousRatio * 0.55 +
          (iridescentScore >= 0.45 ? 0.22 : 0)
      )
    ).toFixed(2)
  );

  const isWoodyTrunkColor = (hex: string): boolean => {
    const clean = (hex || '#4b3b2c').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const isGreen = g > r + 14 && g > b + 10;
    return !isGreen && sat < 0.44 && lum < 0.56;
  };

  // Deterministic botanical archetype classification from 2D tomography
  let detectedArchetype: DetectedBotanicalArchetype = 'sympodial_broadleaf_tree';

  if (
    activeHueBuckets === 3 &&
    iridescentScore >= 0.65 &&
    hasGreenBasalStem &&
    topDensityRatio >= 0.58 &&
    upperWidthRatio >= 0.50
  ) {
    detectedArchetype = 'umbel_bubble_flower';
  } else if (
    hasSignificantWoodAndMoss &&
    (dominantHueCategory === 'green' || dominantHueCategory === 'earthy') &&
    mossGreenSamples.length > 40 &&
    trunkSCurve >= 0.22 &&
    upperWidthRatio < 0.58 &&
    !hasEnclosedCenterHole
  ) {
    detectedArchetype = 'mossy_deadwood_trunk';
  } else if (
    edgeSpikiness > 0.28 &&
    topDensityRatio < 0.68 &&
    midStemIslands >= 2.1 &&
    !isDarkSceneBg
  ) {
    detectedArchetype = 'spiny_claw_rosette';
  } else if (
    !hasGreenBasalStem &&
    edgeSpikiness < 0.35 &&
    ((isDarkSceneBg && upperCapIslands >= 1.8 && dominantHueCategory !== 'green') ||
      (isMultiColorSpecimen && upperCapIslands >= 1.6))
  ) {
    detectedArchetype = 'fungi_umbel_colony';
  } else if (
    dominantHueCategory === 'violet' ||
    ((dominantHueCategory === 'crimson' || dominantHueCategory === 'golden') &&
      (hasGreenBasalStem || !isWoodyTrunkColor(colorTrunk) || (midStemIslands < 2.2 && upperWidthRatio < 0.68)))
  ) {
    detectedArchetype = 'flower_bud_stalk';
  } else if (
    hasEnclosedCenterHole &&
    (dominantHueCategory === 'green' || dominantHueCategory === 'earthy')
  ) {
    detectedArchetype = 'spiral_volute_vine';
  } else if (
    isWoodyTrunkColor(colorTrunk) &&
    !hasGreenBasalStem &&
    trunkSCurve > 0.26 &&
    upperWidthRatio > 0.52 &&
    lowerWidthRatio < 0.28
  ) {
    detectedArchetype = 'gnarled_bonsai_cloud';
  } else if (edgeSpikiness > 0.28 && topDensityRatio > 0.56 && upperWidthRatio > 0.55) {
    detectedArchetype = 'weeping_tree';
  } else {
    detectedArchetype = 'sympodial_broadleaf_tree';
  }

  const rawBandWidths = [8, 7, 5, 4, 3, 1].map((bIdx) =>
    bandMaxX[bIdx] > bandMinX[bIdx] ? (bandMaxX[bIdx] - bandMinX[bIdx]) / w : 0.2
  );
  const maxBandW = Math.max(0.15, ...rawBandWidths);
  const silhouetteRadii = rawBandWidths.map((bw) =>
    Number(Math.max(0.14, Math.min(1.08, (bw / maxBandW) * 0.96)).toFixed(2))
  );
  const apexBandW =
    bandMaxX[0] > bandMinX[0]
      ? (bandMaxX[0] - bandMinX[0]) / w
      : bandMaxX[1] > bandMinX[1]
      ? (bandMaxX[1] - bandMinX[1]) / w
      : 0.2;
  const midBandW =
    ((bandMaxX[4] > bandMinX[4] ? (bandMaxX[4] - bandMinX[4]) / w : 0.2) +
      (bandMaxX[5] > bandMinX[5] ? (bandMaxX[5] - bandMinX[5]) / w : 0.2)) *
    0.5;
  const apexWidthRatio = Number(
    Math.min(1.5, apexBandW / Math.max(0.08, upperWidthRatio)).toFixed(2)
  );
  const midBulgeRatio = Number(
    Math.min(2.2, midBandW / Math.max(0.08, lowerWidthRatio)).toFixed(2)
  );
  const colorUpper = avgColor(upperZoneAllSamples, colorLeafTip);
  const colorLower = avgColor(lowerZoneAllSamples, colorTrunk);

  return {
    colorTrunk,
    colorLeafMain,
    colorLeafTip,
    colorFlower,
    colorAccent,
    aspectRatio,
    centerOpenness,
    topDensityRatio,
    edgeSpikiness,
    dominantHueCategory,
    isDarkSceneBg,
    upperCapIslands,
    midStemIslands,
    vividClusterCount,
    capSpotVariance,
    trunkSCurve,
    upperWidthRatio,
    lowerWidthRatio,
    apexWidthRatio,
    midBulgeRatio,
    warmOrangeRatio,
    hasEnclosedCenterHole,
    iridescentScore,
    hasGreenBasalStem,
    silhouetteRadii,
    colorUpper,
    colorLower,
    detectedArchetype,
    extractedMultiPalette,
    isMultiColorSpecimen,
    translucencyScore,
  };
}
