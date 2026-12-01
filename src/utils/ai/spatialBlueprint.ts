import {
  CustomSculptTreeConfig,
  SculptControlPoint,
  SculptLimbNode,
  SpatialBranchCurve,
  SpatialFoliageNode,
  SpatialPlantBlueprint,
  TreeParams,
} from '../../types/botany';

import {
  createBlankSculptConfig,
} from '../../engine/sculptTreeBuilder';

import {
  PreparedPlantImage,
} from './aiTypes';

/**
 * Generates a full 3D SpatialPlantBlueprint (trunk, main branches, and foliage nodes)
 * directly from the 2D multi-interval flood-fill scan of the photo.
 */
export function extractSpatialBlueprintFromPhotoSculpt(
  prepared: PreparedPlantImage
): SpatialPlantBlueprint {
  const bp = prepared.photoSculptData;
  const vf = prepared.visionFeatures;
  const totalH = Math.max(2.8, Math.min(6.5, bp.aspectRatio * 3.8));
  const totalW = totalH / Math.max(0.48, Math.min(2.4, bp.aspectRatio));
  const stemTop = Math.max(0.18, Math.min(0.55, bp.stemTopFrac ?? 0.32));

  const branches: SpatialBranchCurve[] = [];
  const foliageNodes: SpatialFoliageNode[] = [];

  const sampleSlice = (yNorm: number) => {
    const sl = bp.slices;
    if (!sl || sl.length === 0) return { cx: 0, hw: 0.15, color: vf.colorTrunk };
    const fIdx = Math.max(0, Math.min(1, yNorm)) * (sl.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(sl.length - 1, i0 + 1);
    const t = fIdx - i0;
    return {
      cx: (sl[i0]?.cx ?? 0) * (1 - t) + (sl[i1]?.cx ?? 0) * t,
      hw: (sl[i0]?.hw ?? 0.15) * (1 - t) + (sl[i1]?.hw ?? 0.15) * t,
      color: t < 0.5 ? sl[i0]?.color || vf.colorTrunk : sl[i1]?.color || vf.colorTrunk,
    };
  };

  // 1. Primary Trunk curve (from ground to stemTop)
  const trunkPts: [number, number, number][] = [];
  const trunkSteps = 6;
  for (let k = 0; k <= trunkSteps; k++) {
    const yN = (k / trunkSteps) * (stemTop * 1.05);
    const sl = sampleSlice(yN);
    const zLean = Math.sin((k / trunkSteps) * Math.PI) * totalW * 0.05;
    trunkPts.push([
      Number((sl.cx * totalW * 0.85).toFixed(3)),
      Number((yN * totalH).toFixed(3)),
      Number(zLean.toFixed(3)),
    ]);
  }
  const baseSl = sampleSlice(0.04);
  const neckSl = sampleSlice(stemTop);
  const rBase = Math.max(0.12, Math.min(totalW * 0.28, baseSl.hw * totalW * 0.45));
  const rNeck = Math.max(0.06, Math.min(totalW * 0.18, neckSl.hw * totalW * 0.38));

  branches.push({
    id: 'trunk_0',
    kind: 'trunk',
    points: trunkPts,
    rStart: Number(rBase.toFixed(3)),
    rEnd: Number(rNeck.toFixed(3)),
    barkColor: baseSl.color || vf.colorTrunk,
    gnarl: 0.25,
  });

  const apexTrunk = trunkPts[trunkPts.length - 1];
  const midTrunk = trunkPts[Math.max(0, trunkPts.length - 2)];

  // 2. Crown Branches (Central Bough, Left Bough, Right Bough)
  const topSl = sampleSlice(0.72);
  const crownSpread = Math.max(0.65, topSl.hw * totalW * 1.6);
  const branchRStart = rNeck * 0.78;
  const branchREnd = Math.max(0.025, rNeck * 0.24);

  // Branch 1: Apical central bough continuing upward
  branches.push({
    id: 'branch_1',
    kind: 'branch',
    parentIndex: 0,
    points: [
      apexTrunk,
      [apexTrunk[0] + crownSpread * 0.08, totalH * 0.72, 0.06 * totalW],
      [apexTrunk[0] + crownSpread * 0.04, totalH * 0.95, 0.02 * totalW],
    ],
    rStart: Number(branchRStart.toFixed(3)),
    rEnd: Number(branchREnd.toFixed(3)),
    barkColor: neckSl.color || vf.colorTrunk,
    gnarl: 0.28,
  });

  // Branch 2: Left bough fanning outward into +Z
  branches.push({
    id: 'branch_2',
    kind: 'branch',
    parentIndex: 0,
    points: [
      midTrunk,
      [apexTrunk[0] - crownSpread * 0.45, totalH * 0.58, 0.18 * crownSpread],
      [apexTrunk[0] - crownSpread * 0.82, totalH * 0.76, 0.08 * crownSpread],
    ],
    rStart: Number((branchRStart * 0.88).toFixed(3)),
    rEnd: Number(branchREnd.toFixed(3)),
    barkColor: neckSl.color || vf.colorTrunk,
    gnarl: 0.32,
  });

  // Branch 3: Right bough fanning outward into -Z
  branches.push({
    id: 'branch_3',
    kind: 'branch',
    parentIndex: 0,
    points: [
      midTrunk,
      [apexTrunk[0] + crownSpread * 0.45, totalH * 0.58, -0.18 * crownSpread],
      [apexTrunk[0] + crownSpread * 0.82, totalH * 0.76, -0.08 * crownSpread],
    ],
    rStart: Number((branchRStart * 0.88).toFixed(3)),
    rEnd: Number(branchREnd.toFixed(3)),
    barkColor: neckSl.color || vf.colorTrunk,
    gnarl: 0.32,
  });

  // 3. Foliage Nodes at branch tips & upper crown centroids
  const isFloral =
    (vf.colorFlower && vf.colorFlower !== '#ffffff' && vf.colorFlower !== '#000000') ||
    Boolean(vf.isMultiColorSpecimen);

  foliageNodes.push(
    {
      pos: [apexTrunk[0] + crownSpread * 0.04, totalH * 0.95, 0.02 * totalW],
      scale: 1.1,
      colorMain: vf.colorLeafMain,
      colorTip: vf.colorLeafTip,
      clusterType: isFloral ? 'flower' : 'leaves',
    },
    {
      pos: [apexTrunk[0] - crownSpread * 0.82, totalH * 0.76, 0.08 * crownSpread],
      scale: 0.95,
      colorMain: vf.colorLeafMain,
      colorTip: vf.colorLeafTip,
      clusterType: 'leaves',
    },
    {
      pos: [apexTrunk[0] + crownSpread * 0.82, totalH * 0.76, -0.08 * crownSpread],
      scale: 0.95,
      colorMain: vf.colorLeafMain,
      colorTip: vf.colorLeafTip,
      clusterType: 'leaves',
    },
    {
      pos: [apexTrunk[0] - crownSpread * 0.35, totalH * 0.84, -0.12 * crownSpread],
      scale: 0.85,
      colorMain: vf.colorLeafMain,
      colorTip: vf.colorLeafTip,
      clusterType: isFloral ? 'flower' : 'leaves',
    },
    {
      pos: [apexTrunk[0] + crownSpread * 0.35, totalH * 0.84, 0.12 * crownSpread],
      scale: 0.85,
      colorMain: vf.colorLeafMain,
      colorTip: vf.colorLeafTip,
      clusterType: isFloral ? 'flower' : 'leaves',
    }
  );

  return {
    identifiedName: prepared.fileName || 'Espécimen Reconstruido 3D',
    scientificName: 'Planta spatialis sp.',
    reasoningSummary: 'Reconstrucción 3D por esqueleto de ramas y nodos foliares espaciales.',
    branches,
    foliageNodes,
    leafShape: (bp.lobeCount || 1) >= 4 ? 'maple_palmate' : 'jasmine_compound',
    flowerType: isFloral ? 'climbing_rose_rosette' : undefined,
    colorTrunk: baseSl.color || vf.colorTrunk,
    colorLeafMain: vf.colorLeafMain,
    colorLeafTip: vf.colorLeafTip,
    colorFlower: vf.colorFlower,
    colorAccent: vf.colorAccent,
    barkType: 'fissured',
    tonalMode: 'natural_botanical',
  };
}

/**
 * Converts a SpatialPlantBlueprint directly into a native CustomSculptTreeConfig
 * for direct parametric rendering & live node editing in SculptTreeBuilder.
 */
export function convertSpatialBlueprintToSculptConfig(
  blueprint: SpatialPlantBlueprint,
  p?: Partial<TreeParams>
): CustomSculptTreeConfig {
  const config = createBlankSculptConfig();

  config.trunkColor = blueprint.colorTrunk || p?.colorTrunk || '#5c4033';
  config.trunkBarkType = blueprint.barkType || p?.barkType || 'fissured';

  const limbs: SculptLimbNode[] = [];
  const branchList = Array.isArray(blueprint.branches) ? blueprint.branches : [];

  branchList.forEach((b, idx) => {
    const isTrunk = b.kind === 'trunk' || (idx === 0 && !b.kind);
    const limbId = b.id || (isTrunk ? `trunk_${idx}` : `branch_${idx}`);

    let parentId: string | null = null;
    if (b.parentIndex !== undefined && b.parentIndex >= 0 && b.parentIndex < idx) {
      parentId = branchList[b.parentIndex].id || (b.parentIndex === 0 ? 'trunk_0' : `branch_${b.parentIndex}`);
    } else if (!isTrunk && limbs.length > 0) {
      parentId = limbs[0].id;
    }

    const rawPoints = Array.isArray(b.points) ? b.points : [];
    const points: SculptControlPoint[] = rawPoints.map((pt) => {
      if (Array.isArray(pt)) {
        return { x: pt[0], y: pt[1], z: pt[2] ?? 0 };
      }
      return { x: pt.x ?? 0, y: pt.y ?? 0, z: pt.z ?? 0 };
    });

    if (points.length < 2) {
      if (isTrunk) {
        points.push(
          { x: 0, y: 0, z: 0 },
          { x: 0, y: (p?.height || 4.5) * 0.5, z: 0 },
          { x: 0, y: (p?.height || 4.5), z: 0 }
        );
      } else {
        const parentLimb = limbs.find((l) => l.id === parentId) || limbs[0];
        const pMid = parentLimb?.points[Math.floor(parentLimb.points.length * 0.6)] || { x: 0, y: 2, z: 0 };
        const side = idx % 2 === 0 ? 1 : -1;
        points.push(
          { ...pMid },
          { x: pMid.x + side * 0.8, y: pMid.y + 0.8, z: pMid.z + 0.2 },
          { x: pMid.x + side * 1.5, y: pMid.y + 1.4, z: pMid.z + 0.4 }
        );
      }
    }

    limbs.push({
      id: limbId,
      kind: isTrunk ? 'trunk' : (b.kind || 'branch'),
      parentId,
      parentT: isTrunk ? 0 : 0.65,
      level: isTrunk ? 0 : 1,
      points,
      radiusStart: Math.max(0.02, b.rStart || (isTrunk ? (p?.radius || 0.32) : 0.12)),
      radiusEnd: Math.max(0.01, b.rEnd || (isTrunk ? (p?.radius || 0.32) * 0.55 : 0.04)),
      gnarl: typeof b.gnarl === 'number' ? b.gnarl : (p?.gnarl ?? 0.3),
      gravityWeight: 0.15,
      colorOverride: b.barkColor || config.trunkColor,
      allowLeaves: true,
      allowFlowers: true,
      allowSeeds: true,
      allowFruits: true,
    });
  });

  if (limbs.length === 0) {
    const H = p?.height || 4.5;
    const R = p?.radius || 0.32;
    limbs.push({
      id: 'trunk_0',
      kind: 'trunk',
      parentId: null,
      parentT: 0,
      level: 0,
      points: [
        { x: 0, y: 0, z: 0 },
        { x: 0.08, y: H * 0.35, z: 0.04 },
        { x: -0.05, y: H * 0.72, z: -0.02 },
        { x: 0.02, y: H, z: 0.02 },
      ],
      radiusStart: R,
      radiusEnd: R * 0.45,
      gnarl: 0.25,
      gravityWeight: 0.1,
      colorOverride: config.trunkColor,
      allowLeaves: true,
      allowFlowers: true,
      allowSeeds: true,
      allowFruits: true,
    });
  }

  config.limbs = limbs;

  // Layer configs
  config.leaves.enabled = true;
  config.leaves.shape = (blueprint.leafShape as any) || 'jasmine_compound';
  config.leaves.colorMain = blueprint.colorLeafMain || p?.colorLeafMain || '#2e7d32';
  config.leaves.colorTip = blueprint.colorLeafTip || p?.colorLeafTip || '#84cc16';
  config.leaves.tonalMode = blueprint.tonalMode || p?.tonalMode || 'natural_botanical';
  config.leaves.density = 0.75;
  config.leaves.scale = p?.leafScale || 1.0;

  const hasFlowers =
    Boolean(blueprint.flowerType) ||
    (blueprint.foliageNodes && blueprint.foliageNodes.some((n) => n.clusterType === 'flower')) ||
    Boolean(p?.colorFlower && p.colorFlower !== '#ffffff' && p.colorFlower !== '#000000');

  if (hasFlowers) {
    config.flowers.enabled = true;
    config.flowers.type = (blueprint.flowerType as any) || 'climbing_rose_rosette';
    config.flowers.colorPetal = blueprint.colorFlower || p?.colorFlower || '#f472b6';
    config.flowers.colorCenter = blueprint.colorAccent || p?.colorAccent || '#fde047';
    config.flowers.density = 0.65;
    config.flowers.scale = 0.85;
  }

  if (blueprint.fruitType && blueprint.fruitType !== 'none') {
    config.fruits.enabled = true;
    config.fruits.type = blueprint.fruitType;
    config.fruits.colorMain = p?.colorFlower || '#dc2626';
  }

  return config;
}
