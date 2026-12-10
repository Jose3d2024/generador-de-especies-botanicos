export type ProceduralNoiseType = 'fbm' | 'turbulence' | 'ridged' | 'cellular' | 'marble';
export type ProceduralBlendMode = 'mix' | 'add' | 'multiply';

export interface ProceduralNoiseSettings {
  type: ProceduralNoiseType;
  scale: number;
  octaves: number;
  persistence: number;
  lacunarity: number;
  seed: number;
}

const smooth = (value: number): number => value * value * (3 - 2 * value);
const wrap = (value: number, period: number): number => ((value % period) + period) % period;

function hash2d(x: number, y: number, seed: number, periodX: number, periodY: number): number {
  let hash = Math.imul(wrap(x, periodX) ^ seed, 0x45d9f3b);
  hash = Math.imul(hash ^ wrap(y, periodY), 0x45d9f3b);
  hash ^= hash >>> 16;
  return ((hash >>> 0) / 0xffffffff) * 2 - 1;
}

function valueNoise(
  x: number,
  y: number,
  seed: number,
  periodX: number,
  periodY: number
): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smooth(x - x0);
  const ty = smooth(y - y0);
  const top = hash2d(x0, y0, seed, periodX, periodY) * (1 - tx)
    + hash2d(x0 + 1, y0, seed, periodX, periodY) * tx;
  const bottom = hash2d(x0, y0 + 1, seed, periodX, periodY) * (1 - tx)
    + hash2d(x0 + 1, y0 + 1, seed, periodX, periodY) * tx;
  return top * (1 - ty) + bottom * ty;
}

function cellularNoise(
  x: number,
  y: number,
  seed: number,
  periodX: number,
  periodY: number
): number {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  let nearest = Number.POSITIVE_INFINITY;

  for (let offsetY = -1; offsetY <= 1; offsetY++) {
    for (let offsetX = -1; offsetX <= 1; offsetX++) {
      const neighborX = cellX + offsetX;
      const neighborY = cellY + offsetY;
      const wrappedX = wrap(neighborX, periodX);
      const wrappedY = wrap(neighborY, periodY);
      const pointX = neighborX + (hash2d(wrappedX, wrappedY, seed, periodX, periodY) + 1) * 0.5;
      const pointY = neighborY + (hash2d(wrappedX, wrappedY, seed + 17, periodX, periodY) + 1) * 0.5;
      const dx = x - pointX;
      const dy = y - pointY;
      nearest = Math.min(nearest, Math.sqrt(dx * dx + dy * dy));
    }
  }

  return Math.max(0, 1 - nearest / Math.SQRT2) * 2 - 1;
}

export function generateProceduralMapNoise(
  width: number,
  height: number,
  settings: ProceduralNoiseSettings
): Float32Array {
  const result = new Float32Array(width * height);
  const octaves = Math.max(1, Math.min(8, Math.round(settings.octaves)));
  const scale = Math.max(1, settings.scale);
  const persistence = Math.max(0.05, Math.min(0.95, settings.persistence));
  const lacunarity = Math.max(1.1, Math.min(4, settings.lacunarity));
  const seed = Math.trunc(settings.seed);
  const baseCellsX = Math.max(1, Math.round(scale));
  const baseCellsY = Math.max(1, Math.round(scale * 0.73));

  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      let total = 0;
      let weightTotal = 0;
      let weight = 1;

      for (let octave = 0; octave < octaves; octave++) {
        const frequency = Math.pow(lacunarity, octave);
        const periodX = Math.max(1, Math.round(baseCellsX * frequency));
        const periodY = Math.max(1, Math.round(baseCellsY * frequency));
        const sampleX = u * periodX;
        const sampleY = v * periodY;
        const value = settings.type === 'cellular'
          ? cellularNoise(sampleX, sampleY, seed + octave * 1013, periodX, periodY)
          : valueNoise(sampleX, sampleY, seed + octave * 1013, periodX, periodY);

        const fractalValue = settings.type === 'turbulence'
          ? Math.abs(value) * 2 - 1
          : settings.type === 'ridged'
          ? (1 - Math.abs(value)) * 2 - 1
          : value;
        total += fractalValue * weight;
        weightTotal += weight;
        weight *= persistence;
      }

      let normalized = Math.max(0, Math.min(1, (total / weightTotal + 1) * 0.5));
      if (settings.type === 'marble') {
        const warp = (normalized - 0.5) * 2.5;
        normalized = 0.5 + 0.5 * Math.sin((u * baseCellsX + warp) * Math.PI * 2);
      }
      result[y * width + x] = normalized;
    }
  }

  return result;
}
