export const METERS_PER_THREE_UNIT = 1;
export const CENTIMETERS_PER_METER = 100;
export const HUMAN_REFERENCE_HEIGHT_M = 1.8;

export const BOTANICAL_DIMENSIONS_M = {
  broadLeafLength: 0.17,
  coniferNeedleLength: 0.14,
  coniferShootLength: 0.56,
  palmFrondLength: 2.15,
  blossomPetalLength: 0.04,
  berryRadius: 0.009,
  minLeafLength: 0.02,
  maxLeafLength: 0.35,
  minLeafWidth: 0.005,
} as const;

export const BOTANICAL_HEIGHT_RANGES_M = {
  tree: { min: 8, max: 30 },
  shrub: { min: 1, max: 3 },
  herb: { min: 0.2, max: 1 },
  cactus: { min: 0.2, max: 15 },
} as const;

export function getMetricLeafLengthM(scale: number, heightM: number): number {
  const maxLengthM = Math.min(
    BOTANICAL_DIMENSIONS_M.maxLeafLength,
    Math.max(BOTANICAL_DIMENSIONS_M.minLeafLength, heightM * 0.12)
  );
  return Math.min(
    maxLengthM,
    Math.max(BOTANICAL_DIMENSIONS_M.minLeafLength, scale * BOTANICAL_DIMENSIONS_M.broadLeafLength)
  );
}

export function getMetricLeafScale(scale: number, heightM: number): number {
  return getMetricLeafLengthM(scale, heightM) / BOTANICAL_DIMENSIONS_M.broadLeafLength;
}
