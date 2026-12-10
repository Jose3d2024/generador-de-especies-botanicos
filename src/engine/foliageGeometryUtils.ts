import * as THREE from 'three';

export function safeToNonIndexed(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.index) {
    geo.computeVertexNormals();
    const nonIdx = geo.toNonIndexed();
    geo.dispose();
    return nonIdx;
  }
  return geo;
}

export function ensureStandardAttributes(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIdx = safeToNonIndexed(geo);
  const count = nonIdx.attributes.position.count;

  if (!nonIdx.attributes.normal) {
    nonIdx.computeVertexNormals();
  }
  if (!nonIdx.attributes.uv) {
    const uvs = new Float32Array(count * 2);
    const pos = nonIdx.attributes.position;
    for (let i = 0; i < count; i++) {
      uvs[i * 2] = pos.getX(i) + 0.5;
      uvs[i * 2 + 1] = Math.max(0, Math.min(1, pos.getY(i)));
    }
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  if (!nonIdx.attributes.color) {
    const cols = new Float32Array(count * 3).fill(1);
    nonIdx.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  // Remove any extraneous attributes so mergeGeometries never fails
  Object.keys(nonIdx.attributes).forEach((attr) => {
    if (!['position', 'normal', 'uv', 'color'].includes(attr)) {
      nonIdx.deleteAttribute(attr);
    }
  });
  return nonIdx;
}

export function colorizeGeometryGradient(
  geo: THREE.BufferGeometry,
  colorBottomHex: string | THREE.Color,
  colorTopHex: string | THREE.Color,
  rand: () => number,
  jitter = 0.06
): void {
  const pos = geo.attributes.position;
  geo.computeBoundingBox();
  const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
  const maxY = geo.boundingBox ? geo.boundingBox.max.y : 1;
  const rangeY = Math.max(0.001, maxY - minY);

  const cBot = new THREE.Color(colorBottomHex);
  const cTop = new THREE.Color(colorTopHex);
  const tmp = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  const patchShift = (rand() - 0.5) * jitter;

  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - minY) / rangeY, 0, 1);
    tmp.copy(cBot).lerp(cTop, t);
    tmp.offsetHSL(patchShift * 0.3, 0, patchShift + (rand() - 0.5) * jitter * 0.5);
    colors[i * 3] = THREE.MathUtils.clamp(tmp.r, 0, 1);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(tmp.g, 0, 1);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(tmp.b, 0, 1);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

let cachedProceduralLeafMaps: { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } | null = null;

/**
 * Genera una textura procedural de hoja (nervio central, venas pinnadas y micro-poros)
 * mapeada de borde a borde [0..1] para aplicar sobre el material foliar sin costuras ni repeticiones.
 * El UV de las hojas usa u=0.5 en el nervio central y v=0 en la base -> v=1 en el ápice.
 */
export function getProceduralLeafVenationMaps(): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  if (cachedProceduralLeafMaps) return cachedProceduralLeafMaps;

  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;

  const imgCol = ctx.createImageData(size, size);
  const imgNorm = nCtx.createImageData(size, size);
  const hMap = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = 1.0 - y / (size - 1); // 0 en pecíolo (abajo) -> 1 en ápice (arriba)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1); // 0 borde izq -> 0.5 nervio central -> 1 borde der
      const distCenter = Math.abs(u - 0.5) * 2.0; // 0 en el centro -> 1 en el borde

      // 1. Nervio central (se afina hacia la punta)
      const midribWidth = 0.055 * (1.0 - v * 0.78);
      const midrib = Math.exp(-Math.pow(distCenter / Math.max(0.008, midribWidth), 2.0));

      // 2. Venas laterales arqueadas saliendo en ángulo de ~42° desde el nervio central
      const veinCoord = (v - distCenter * 0.42) * 14.0;
      const veinWave = Math.abs(Math.sin(veinCoord * Math.PI));
      const lateralVein = Math.pow(1.0 - veinWave, 6.0) * (1.0 - distCenter * 0.65) * (1.0 - v * 0.35);

      // 3. Micro-relieve celular suave
      const micro = Math.sin(u * 90.0) * Math.cos(v * 90.0) * 0.04;

      const height = Math.min(1.0, 0.48 + midrib * 0.42 + lateralVein * 0.28 + micro);
      const idx = y * size + x;
      hMap[idx] = height;

      // Color neutro luminoso (se multiplica por vertexColors verdes/otoñales de cada especie)
      // Nervios ligeramente más claros y cálidos
      const veinTint = Math.min(1.0, midrib * 0.65 + lateralVein * 0.45);
      const r = Math.round(228 + veinTint * 24);
      const g = Math.round(234 + veinTint * 20);
      const b = Math.round(212 + veinTint * 12);

      const p = idx * 4;
      imgCol.data[p] = r;
      imgCol.data[p + 1] = g;
      imgCol.data[p + 2] = b;
      imgCol.data[p + 3] = 255;
    }
  }

  // Calcular Normal Map desde hMap
  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = hMap[y * size + Math.max(0, x - 1)];
      const r = hMap[y * size + Math.min(size - 1, x + 1)];
      const t = hMap[Math.max(0, y - 1) * size + x];
      const b = hMap[Math.min(size - 1, y + 1) * size + x];
      const dx = (r - l) * strength;
      const dy = (b - t) * strength;
      const inv = 1.0 / Math.hypot(dx, dy, 1.0);
      const p = (y * size + x) * 4;
      imgNorm.data[p] = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
      imgNorm.data[p + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
      imgNorm.data[p + 2] = Math.round(((1.0 * inv) * 0.5 + 0.5) * 255);
      imgNorm.data[p + 3] = 255;
    }
  }

  ctx.putImageData(imgCol, 0, 0);
  nCtx.putImageData(imgNorm, 0, 0);

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.needsUpdate = true;

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.needsUpdate = true;

  cachedProceduralLeafMaps = { map, normalMap };
  return cachedProceduralLeafMaps;
}
