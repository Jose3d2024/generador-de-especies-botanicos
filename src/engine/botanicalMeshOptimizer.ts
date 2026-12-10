import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';

export interface OptimizeBotanicalOptions {
  /** Target triangle ratio between 0.02 (98% reduction) and 0.95 (5% reduction). Default: 0.5 */
  ratio?: number;
  /** Maximum relative geometric deviation error (0.01 to 0.15). Default: 0.02 */
  maxError?: number;
  /**
   * If true, locks border edges. Crucial for leaf cards, single-sided petal meshes,
   * fronds, and foliage clusters to prevent silhouette erosion. Default: true
   */
  preserveBorders?: boolean;
  /**
   * If true, prioritizes preserving UV seam continuity and coordinates. Default: true
   */
  preserveUVs?: boolean;
  /**
   * Recalculate smooth normals after decimation. Default: true
   */
  smoothNormals?: boolean;
  /**
   * Also optimize the ecosystem ground base if present in the group. Default: false
   */
  optimizeBase?: boolean;
  /**
   * Hint indicating this geometry is foliage (leaf cards / clusters / flowers).
   * Enables SpeedTree-style uniform leaf-island thinning + volume compensation.
   */
  isFoliage?: boolean;
}

export interface OptimizationStats {
  originalTris: number;
  originalVerts: number;
  optimizedTris: number;
  optimizedVerts: number;
  reductionPercentage: number;
  meshesProcessed: number;
  durationMs: number;
}

interface WeldedMeshData {
  positions: Float32Array;
  indices: Uint32Array;
  uvs: Float32Array | null;
  colors: Float32Array | null;
  weldInv: Float32Array | null;
  normals: Float32Array | null;
  vertexCount: number;
}

/**
 * Welds duplicate vertices in a BufferGeometry (essential for non-indexed geometries
 * where every triangle otherwise forms an isolated 1-triangle island that Meshopt cannot decimate).
 */
function weldGeometryData(geometry: THREE.BufferGeometry, preserveUVSeams: boolean): WeldedMeshData | null {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!posAttr || posAttr.count < 3) return null;

  const uvAttr = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const colorAttr = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
  const aWeldInvAttr = geometry.getAttribute('aWeldInv') as THREE.BufferAttribute | undefined;
  const normalAttr = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const srcIndex = geometry.getIndex();

  const srcIdxCount = srcIndex ? srcIndex.count : posAttr.count;
  if (srcIdxCount < 3) return null;

  const hasUV = !!(uvAttr && uvAttr.count >= posAttr.count);
  const hasColor = !!(colorAttr && colorAttr.count >= posAttr.count);
  const hasWeldInv = !!(aWeldInvAttr && aWeldInvAttr.count >= posAttr.count);
  const hasNormal = !!(normalAttr && normalAttr.count >= posAttr.count);

  const vertMap = new Map<string, number>();
  const oldToNew = new Int32Array(posAttr.count).fill(-1);

  const outPos: number[] = [];
  const outUV: number[] = [];
  const outColor: number[] = [];
  const outWeldInv: number[] = [];
  const outNormal: number[] = [];

  const posArr = posAttr.array;
  const uvArr = hasUV ? uvAttr!.array : null;
  const colArr = hasColor ? colorAttr!.array : null;
  const weldArr = hasWeldInv ? aWeldInvAttr!.array : null;
  const normArr = hasNormal ? normalAttr!.array : null;

  let nextVert = 0;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posArr[i * 3];
    const y = posArr[i * 3 + 1];
    const z = posArr[i * 3 + 2];

    const qx = Math.round(x * 2e3);
    const qy = Math.round(y * 2e3);
    const qz = Math.round(z * 2e3);

    let key: string;
    if (preserveUVSeams && uvArr) {
      const qu = Math.round(uvArr[i * 2] * 1e3);
      const qv = Math.round(uvArr[i * 2 + 1] * 1e3);
      key = `${qx},${qy},${qz}|${qu},${qv}`;
    } else {
      key = `${qx},${qy},${qz}`;
    }

    let mapped = vertMap.get(key);
    if (mapped === undefined) {
      mapped = nextVert++;
      vertMap.set(key, mapped);
      outPos.push(x, y, z);
      if (uvArr) outUV.push(uvArr[i * 2], uvArr[i * 2 + 1]);
      if (colArr) outColor.push(colArr[i * 3], colArr[i * 3 + 1], colArr[i * 3 + 2]);
      if (weldArr) outWeldInv.push(weldArr[i]);
      if (normArr) outNormal.push(normArr[i * 3], normArr[i * 3 + 1], normArr[i * 3 + 2]);
    }
    oldToNew[i] = mapped;
  }

  const outIdx: number[] = [];
  const srcIdxArr = srcIndex ? srcIndex.array : null;
  for (let t = 0; t + 2 < srcIdxCount; t += 3) {
    const a = oldToNew[srcIdxArr ? srcIdxArr[t] : t];
    const b = oldToNew[srcIdxArr ? srcIdxArr[t + 1] : t + 1];
    const c = oldToNew[srcIdxArr ? srcIdxArr[t + 2] : t + 2];
    if (a !== b && b !== c && a !== c && a >= 0 && b >= 0 && c >= 0) {
      outIdx.push(a, b, c);
    }
  }

  if (outIdx.length < 3) return null;

  return {
    positions: new Float32Array(outPos),
    indices: new Uint32Array(outIdx),
    uvs: uvArr ? new Float32Array(outUV) : null,
    colors: colArr ? new Float32Array(outColor) : null,
    weldInv: weldArr ? new Float32Array(outWeldInv) : null,
    normals: normArr ? new Float32Array(outNormal) : null,
    vertexCount: nextVert,
  };
}

/**
 * Builds a compacted THREE.BufferGeometry from welded mesh data and a subset of triangle indices.
 * Optionally applies per-island centroid scaling for foliage volume compensation.
 */
function buildCompactedGeometry(
  data: WeldedMeshData,
  finalIndices: Uint32Array,
  smoothNormals: boolean,
  positionOverride?: Float32Array
): THREE.BufferGeometry {
  const posSource = positionOverride ?? data.positions;
  const usedVerts = new Uint8Array(data.vertexCount);
  let usedCount = 0;
  for (let i = 0; i < finalIndices.length; i++) {
    const v = finalIndices[i];
    if (!usedVerts[v]) {
      usedVerts[v] = 1;
      usedCount++;
    }
  }

  const oldToNew = new Int32Array(data.vertexCount).fill(-1);
  const compactedPositions = new Float32Array(usedCount * 3);
  const compactedUVs = data.uvs ? new Float32Array(usedCount * 2) : null;
  const compactedColors = new Float32Array(usedCount * 3);
  const compactedWeldInv = new Float32Array(usedCount);
  const compactedNormals = data.normals && !smoothNormals ? new Float32Array(usedCount * 3) : null;

  let cursor = 0;
  for (let oldIdx = 0; oldIdx < data.vertexCount; oldIdx++) {
    if (!usedVerts[oldIdx]) continue;
    oldToNew[oldIdx] = cursor;

    compactedPositions[cursor * 3] = posSource[oldIdx * 3];
    compactedPositions[cursor * 3 + 1] = posSource[oldIdx * 3 + 1];
    compactedPositions[cursor * 3 + 2] = posSource[oldIdx * 3 + 2];

    if (compactedUVs && data.uvs) {
      compactedUVs[cursor * 2] = data.uvs[oldIdx * 2];
      compactedUVs[cursor * 2 + 1] = data.uvs[oldIdx * 2 + 1];
    }

    if (data.colors) {
      compactedColors[cursor * 3] = data.colors[oldIdx * 3];
      compactedColors[cursor * 3 + 1] = data.colors[oldIdx * 3 + 1];
      compactedColors[cursor * 3 + 2] = data.colors[oldIdx * 3 + 2];
    } else {
      compactedColors[cursor * 3] = 1.0;
      compactedColors[cursor * 3 + 1] = 1.0;
      compactedColors[cursor * 3 + 2] = 1.0;
    }

    if (data.weldInv) {
      compactedWeldInv[cursor] = data.weldInv[oldIdx];
    }

    if (compactedNormals && data.normals) {
      compactedNormals[cursor * 3] = data.normals[oldIdx * 3];
      compactedNormals[cursor * 3 + 1] = data.normals[oldIdx * 3 + 1];
      compactedNormals[cursor * 3 + 2] = data.normals[oldIdx * 3 + 2];
    }

    cursor++;
  }

  const remappedIndices = new Uint32Array(finalIndices.length);
  for (let i = 0; i < finalIndices.length; i++) {
    remappedIndices[i] = oldToNew[finalIndices[i]];
  }

  const resultGeo = new THREE.BufferGeometry();
  resultGeo.setAttribute('position', new THREE.BufferAttribute(compactedPositions, 3));
  if (compactedUVs) {
    resultGeo.setAttribute('uv', new THREE.BufferAttribute(compactedUVs, 2));
  }
  resultGeo.setAttribute('color', new THREE.BufferAttribute(compactedColors, 3));
  resultGeo.setAttribute('aWeldInv', new THREE.BufferAttribute(compactedWeldInv, 1));
  if (compactedNormals) {
    resultGeo.setAttribute('normal', new THREE.BufferAttribute(compactedNormals, 3));
  }

  resultGeo.setIndex(new THREE.BufferAttribute(remappedIndices, 1));

  if (smoothNormals || !compactedNormals) {
    resultGeo.computeVertexNormals();
  }

  return resultGeo;
}

/**
 * SpeedTree-style foliage LOD optimization:
 * Detects disconnected leaf/petal islands via Union-Find, uniformly thins a fraction of islands
 * across the entire canopy (golden-ratio stride so thinning is spatially even), and slightly
 * scales remaining leaves around their local centroids to preserve visual canopy volume.
 * Returns null if the mesh is not composed of many small leaf islands (falls back to Meshopt).
 */
function optimizeFoliageIslands(
  data: WeldedMeshData,
  ratio: number,
  smoothNormals: boolean
): THREE.BufferGeometry | null {
  const numVerts = data.vertexCount;
  const indices = data.indices;
  const numTris = Math.floor(indices.length / 3);
  if (numTris < 24 || ratio >= 0.98) return null;

  // Union-Find over welded vertices
  const parent = new Int32Array(numVerts);
  for (let i = 0; i < numVerts; i++) parent[i] = i;

  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    let curr = x;
    while (parent[curr] !== root) {
      const next = parent[curr];
      parent[curr] = root;
      curr = next;
    }
    return root;
  };

  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  for (let t = 0; t < numTris; t++) {
    const a = indices[t * 3];
    const b = indices[t * 3 + 1];
    const c = indices[t * 3 + 2];
    union(a, b);
    union(b, c);
  }

  // Group triangle indices by connected component (island)
  const islandMap = new Map<number, number[]>();
  for (let t = 0; t < numTris; t++) {
    const root = find(indices[t * 3]);
    let list = islandMap.get(root);
    if (!list) {
      list = [];
      islandMap.set(root, list);
    }
    list.push(t);
  }

  const islandCount = islandMap.size;
  const avgTrisPerIsland = numTris / Math.max(1, islandCount);

  // Only treat as discrete foliage cards/blades if there are many small islands
  if (islandCount < 16 || avgTrisPerIsland > 48) {
    return null;
  }

  const islands = Array.from(islandMap.values());
  const clampedRatio = THREE.MathUtils.clamp(ratio, 0.04, 0.98);
  const keepCount = Math.max(1, Math.round(islands.length * clampedRatio));

  // Deterministic uniform selection using golden-ratio fractional hashing (uniform across all branches)
  const keptIndices: number[] = [];
  const scaledPositions = new Float32Array(data.positions);
  // Gently inflate surviving leaves to compensate for thinned volume (SpeedTree LOD standard)
  const leafScale = THREE.MathUtils.clamp(1.0 / Math.pow(clampedRatio, 0.24), 1.0, 1.48);

  // Assign each island a quasi-random score in [0, 1) via golden ratio conjugate
  const PHI_CONJ = 0.6180339887498949;
  const scored = islands.map((tris, idx) => ({
    tris,
    score: (idx * PHI_CONJ) % 1,
  }));
  scored.sort((a, b) => a.score - b.score);

  const islandVerts = new Set<number>();
  for (let i = 0; i < keepCount; i++) {
    const tris = scored[i].tris;
    islandVerts.clear();

    for (let k = 0; k < tris.length; k++) {
      const t = tris[k];
      const a = indices[t * 3];
      const b = indices[t * 3 + 1];
      const c = indices[t * 3 + 2];
      keptIndices.push(a, b, c);
      islandVerts.add(a);
      islandVerts.add(b);
      islandVerts.add(c);
    }

    if (leafScale > 1.01 && islandVerts.size > 0) {
      let cx = 0, cy = 0, cz = 0;
      for (const v of islandVerts) {
        cx += data.positions[v * 3];
        cy += data.positions[v * 3 + 1];
        cz += data.positions[v * 3 + 2];
      }
      const inv = 1.0 / islandVerts.size;
      cx *= inv;
      cy *= inv;
      cz *= inv;

      for (const v of islandVerts) {
        scaledPositions[v * 3] = cx + (data.positions[v * 3] - cx) * leafScale;
        scaledPositions[v * 3 + 1] = cy + (data.positions[v * 3 + 1] - cy) * leafScale;
        scaledPositions[v * 3 + 2] = cz + (data.positions[v * 3 + 2] - cz) * leafScale;
      }
    }
  }

  if (keptIndices.length < 3 || keptIndices.length >= indices.length) {
    return null;
  }

  return buildCompactedGeometry(data, new Uint32Array(keptIndices), smoothNormals, scaledPositions);
}

/**
 * Runs MeshoptSimplifier on welded mesh data with progressive error escalation so the
 * requested target triangle ratio is genuinely reached while keeping the cleanest pass.
 */
function runMeshoptPass(
  data: WeldedMeshData,
  targetIndexCount: number,
  maxError: number,
  preserveBorders: boolean,
  preserveUVs: boolean
): Uint32Array | null {
  const indexArray = data.indices;
  const posArray = data.positions;
  const lockedFlags: string[] = preserveBorders ? ['LockBorder'] : [];

  let bestIndices: Uint32Array | null = null;
  const acceptIfBetter = (resIdx: Uint32Array | null | undefined) => {
    if (!resIdx || resIdx.length < 12 || resIdx.length >= indexArray.length) return false;
    if (!bestIndices || resIdx.length < bestIndices.length) {
      bestIndices = resIdx;
    }
    return resIdx.length <= targetIndexCount * 1.15;
  };

  // Pass 1: Attribute-aware simplification (preserves bark/leaf UV continuity)
  if (preserveUVs && data.uvs && typeof (MeshoptSimplifier as any).simplifyWithAttributes === 'function') {
    const weights = [0.45, 0.45];
    const attempts = [
      { err: maxError, flags: lockedFlags },
      { err: Math.max(0.08, maxError * 3), flags: lockedFlags },
      { err: Math.max(0.22, maxError * 8), flags: lockedFlags },
      { err: Math.max(0.35, maxError * 12), flags: [] as string[] },
      { err: 0.75, flags: [] as string[] },
    ];

    for (const att of attempts) {
      try {
        const [resIdx] = (MeshoptSimplifier as any).simplifyWithAttributes(
          indexArray,
          posArray,
          3,
          data.uvs,
          2,
          weights,
          null,
          targetIndexCount,
          att.err,
          att.flags
        );
        if (acceptIfBetter(resIdx)) {
          return bestIndices;
        }
      } catch (_) {}
    }
  }

  // Pass 2: Standard positional simplification with progressive error tolerance
  const posAttempts = [
    { err: maxError, flags: lockedFlags },
    { err: Math.max(0.08, maxError * 3), flags: lockedFlags },
    { err: Math.max(0.25, maxError * 8), flags: [] as string[] },
    { err: 0.65, flags: [] as string[] },
    { err: 1.5, flags: [] as string[] },
  ];

  for (const att of posAttempts) {
    try {
      const [resIdx] = (MeshoptSimplifier as any).simplify(
        indexArray,
        posArray,
        3,
        targetIndexCount,
        att.err,
        att.flags
      );
      if (acceptIfBetter(resIdx)) {
        return bestIndices;
      }
    } catch (_) {}
  }

  return bestIndices;
}

/**
 * Optimizes a single THREE.BufferGeometry using Meshoptimizer WASM + Vertex Welding
 * (and SpeedTree-style uniform leaf-island thinning for foliage meshes).
 * Accurately respects UV coordinates, vertex colors, aWeldInv masks and botanical silhouettes.
 */
export async function optimizeBufferGeometry(
  geometry: THREE.BufferGeometry,
  options: OptimizeBotanicalOptions = {}
): Promise<THREE.BufferGeometry> {
  const {
    ratio = 0.5,
    maxError = 0.02,
    preserveBorders = true,
    preserveUVs = true,
    smoothNormals = true,
    isFoliage = false,
  } = options;

  // Initialize Meshopt WASM if needed
  try {
    if ((MeshoptSimplifier as any).ready) {
      await (MeshoptSimplifier as any).ready;
    }
  } catch (err) {
    console.warn('[BotanicalMeshOptimizer] MeshoptSimplifier.ready warning:', err);
  }

  // Step 1: For foliage meshes composed of discrete leaf cards / blades, weld preserving UV seams
  // and run SpeedTree-style uniform island thinning (leaves stay 100% intact, zero cracks or UV tears).
  const clampedRatio = THREE.MathUtils.clamp(ratio, 0.02, 0.98);
  if (isFoliage) {
    const uvWelded = weldGeometryData(geometry, true);
    if (uvWelded && uvWelded.indices.length >= 12) {
      const foliageResult = optimizeFoliageIslands(uvWelded, clampedRatio, smoothNormals);
      if (foliageResult) {
        return foliageResult;
      }
    }
  }

  // Step 2: For wood/bark/terrain tubes entering MeshoptSimplifier, ALWAYS weld by 3D position only.
  // Keeping cylindrical UV wrap seams (u=0 vs u=1) split creates an open longitudinal border down every
  // branch that tears into visible vertical cracks/slits during edge collapse. Position-only welding
  // makes every trunk, branch, and root a 100% watertight manifold (and our triplanar bark shader is seamless).
  const welded = weldGeometryData(geometry, false);
  if (!welded || welded.indices.length < 12) {
    return geometry;
  }

  const targetIndexCount = Math.max(12, Math.floor((welded.indices.length * clampedRatio) / 3) * 3);

  if (welded.indices.length <= targetIndexCount) {
    return geometry;
  }

  // Step 3: Run MeshoptSimplifier on the watertight position-welded mesh
  const bestIndices = runMeshoptPass(welded, targetIndexCount, maxError, preserveBorders, preserveUVs);

  if (!bestIndices || bestIndices.length < 12 || bestIndices.length >= welded.indices.length) {
    return geometry;
  }

  return buildCompactedGeometry(welded, bestIndices, smoothNormals);
}

/**
 * Optimizes an entire botanical Three.js hierarchy (Object3D or Group).
 * Recursively decimates all meshes while preserving botanical materials,
 * transforms, and hierarchy.
 */
export async function optimizeBotanicalTree(
  root: THREE.Object3D,
  options: OptimizeBotanicalOptions = {}
): Promise<{ root: THREE.Object3D; stats: OptimizationStats }> {
  const startTime = performance.now();

  let originalTris = 0;
  let originalVerts = 0;
  let optimizedTris = 0;
  let optimizedVerts = 0;
  let meshesProcessed = 0;

  const targetMeshes: THREE.Mesh[] = [];

  root.traverse((child) => {
    if (child instanceof THREE.Mesh && child.geometry) {
      if (!options.optimizeBase && (child.name.includes('EcosystemBase') || child.name.includes('GroundDisk'))) {
        return;
      }
      targetMeshes.push(child);
      const pos = child.geometry.getAttribute('position');
      const idx = child.geometry.getIndex();
      if (pos) {
        originalVerts += pos.count;
        originalTris += idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
      }
    }
  });

  for (const mesh of targetMeshes) {
    // Foliage cards/blades are discrete open-border islands; trunk and limbs are welded tubes
    const meshLower = mesh.name.toLowerCase();
    const isFoliage = meshLower.includes('foliage') ||
                      meshLower.includes('leaf') ||
                      meshLower.includes('leaves') ||
                      meshLower.includes('canopy') ||
                      meshLower.includes('flower') ||
                      meshLower.includes('petal') ||
                      meshLower.includes('frond') ||
                      meshLower.includes('needle') ||
                      meshLower.includes('blossom') ||
                      meshLower.includes('grass') ||
                      meshLower.includes('moss');

    const meshOptions: OptimizeBotanicalOptions = {
      ...options,
      isFoliage,
      preserveBorders: isFoliage ? true : (options.preserveBorders ?? true),
    };

    const newGeo = await optimizeBufferGeometry(mesh.geometry, meshOptions);
    if (newGeo !== mesh.geometry) {
      mesh.geometry.dispose();
      mesh.geometry = newGeo;

      // Ensure material knows the geometry updated attributes and triggers shader re-evaluation if needed
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => {
            m.needsUpdate = true;
          });
        } else {
          mesh.material.needsUpdate = true;
        }
      }

      meshesProcessed++;
    }

    const pos = mesh.geometry.getAttribute('position');
    const idx = mesh.geometry.getIndex();
    if (pos) {
      optimizedVerts += pos.count;
      optimizedTris += idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    }
  }

  const durationMs = Math.round(performance.now() - startTime);
  const reductionPercentage = originalTris > 0
    ? Math.round(((originalTris - optimizedTris) / originalTris) * 100)
    : 0;

  return {
    root,
    stats: {
      originalTris,
      originalVerts,
      optimizedTris,
      optimizedVerts,
      reductionPercentage,
      meshesProcessed,
      durationMs,
    },
  };
}
