import * as THREE from 'three';
import {
  MeshStats,
  ProceduralBranchNodeInfo,
  QualitySettings,
  TonalShaderMode,
  TreeParams,
} from '../../types/botany';
import { ensureStandardAttributes } from '../foliageGenerator';
import { mergeSafe } from '../cactusGenerator';
import { applyPruningAndShadeCulling, generatePhysicsVines } from '../sculptingVineTools';
import { DEFAULT_IVY_CONFIG, generateMeshCrawlingIvy } from '../climbingIvyEngine';
import { createBlankSculptConfig, GeneratedSculptTreeGeometries } from '../sculptTreeBuilder';
import { buildBotanicalMaterials, ensureBotanicalAoUv2 } from './botanicalMaterials';

export interface GeneratedTreeResult {
  group: THREE.Group;
  stats: MeshStats;
}

export interface TreeAssemblyInput {
  p: TreeParams;
  q: QualitySettings;
  windUniform: { value: number };
  maxAnisotropy: number;
  t0: number;
  rand: () => number;
  proceduralBranchNodes: ProceduralBranchNodeInfo[];
  useCustomSculptMultiLayer: boolean;
  customSculptRes: GeneratedSculptTreeGeometries | null;
  prunedTrunkGeos: THREE.BufferGeometry[];
  prunedFoliageGeos: THREE.BufferGeometry[];
}

export function assembleGeneratedTree(input: TreeAssemblyInput): GeneratedTreeResult {
  const {
    p,
    q,
    windUniform,
    maxAnisotropy,
    t0,
    rand,
    proceduralBranchNodes,
    useCustomSculptMultiLayer,
    customSculptRes,
    prunedTrunkGeos,
    prunedFoliageGeos,
  } = input;
  // 4. ASSEMBLE COMPOSITE THREE.GROUP & COMPUTE METRICS + DIMENSIONS
  // ═══════════════════════════════════════════════════════════════════════════
  const group = new THREE.Group();
  group.name = `Arborea_${p.presetId}_${p.seed}`;

  let trunkTris = 0;
  let foliageTris = 0;
  let totalVerts = 0;
  let drawCalls = 0;

  if (useCustomSculptMultiLayer && customSculptRes) {
    const sculptCfg = p.sculptTree || createBlankSculptConfig();
    group.userData.resolvedSculptLimbs = customSculptRes.resolvedLimbs;

    if (customSculptRes.resolvedLimbs.length === 0) {
      const ringGeo = new THREE.RingGeometry(0.42, 0.56, 36);
      ringGeo.rotateX(-Math.PI / 2);
      ringGeo.translate(0, 0.025, 0);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#34d399',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const guideRing = new THREE.Mesh(ringGeo, ringMat);
      guideRing.name = 'Sculpt_Origin_Guide';
      group.add(guideRing);

      const innerDot = new THREE.CircleGeometry(0.14, 20);
      innerDot.rotateX(-Math.PI / 2);
      innerDot.translate(0, 0.026, 0);
      const dotMesh = new THREE.Mesh(
        innerDot,
        new THREE.MeshBasicMaterial({
          color: '#a7f3d0',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        })
      );
      dotMesh.name = 'Sculpt_Origin_Guide_Dot';
      group.add(dotMesh);

      // Pre-warm bark & foliage textures and GPU shader programs so the first drawn stroke has 0ms compile latency
      const warmMats = buildBotanicalMaterials(
        {
          ...p,
          barkType: sculptCfg.trunkBarkType,
          barkRoughness: sculptCfg.trunkRoughness,
          colorTrunk: sculptCfg.trunkColor,
          tonalMode: sculptCfg.leaves.tonalMode || 'natural_botanical',
          colorLeafMain: sculptCfg.leaves.colorMain,
          colorLeafTip: sculptCfg.leaves.colorTip,
          translucency: sculptCfg.leaves.translucency,
          wetnessGloss: sculptCfg.leaves.glossiness,
          representationStyle: 'botanical_leaves',
        },
        q,
        windUniform,
        maxAnisotropy
      );
      const warmGeo = ensureStandardAttributes(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -5, 0),
        new THREE.Vector3(0.001, -5, 0),
        new THREE.Vector3(0, -5, 0.001),
      ]));
      ensureBotanicalAoUv2(warmGeo);
      const warmBark = new THREE.Mesh(warmGeo, warmMats.barkMaterial);
      warmBark.frustumCulled = false;
      warmBark.raycast = () => {};
      const warmFol = new THREE.Mesh(warmGeo.clone(), warmMats.foliageMaterial);
      warmFol.frustumCulled = false;
      warmFol.raycast = () => {};
      group.add(warmBark, warmFol);

      return {
        group,
        stats: {
          triangles: 0,
          vertices: 0,
          trunkTriangles: 0,
          foliageTriangles: 0,
          crownDiameterM: 3.5,
          treeHeightM: 4.5,
          drawCalls: 2,
          generationTimeMs: Math.round((performance.now() - t0) * 10) / 10,
        },
      };
    }

    // Apply interactive Trim Brush / Shade Pruning independently per layer
    const trunkTrimRes = applyPruningAndShadeCulling(customSculptRes.trunkGeos, [], p, rand);
    const rootTrimRes = applyPruningAndShadeCulling(customSculptRes.rootGeos, [], p, rand);
    const leafTrimRes = applyPruningAndShadeCulling([], customSculptRes.leafGeos, p, rand);
    const flowerTrimRes = applyPruningAndShadeCulling([], customSculptRes.flowerGeos, p, rand);
    const seedTrimRes = applyPruningAndShadeCulling([], customSculptRes.seedGeos, p, rand);
    const fruitTrimRes = applyPruningAndShadeCulling([], customSculptRes.fruitGeos, p, rand);

    prunedTrunkGeos.push(...trunkTrimRes.prunedTrunkGeos, ...rootTrimRes.prunedTrunkGeos);
    prunedFoliageGeos.push(...leafTrimRes.prunedFoliageGeos, ...flowerTrimRes.prunedFoliageGeos);

    const addWoodLayer = (
      geos: THREE.BufferGeometry[],
      meshName: string,
      barkType: TreeParams['barkType'],
      colorHex: string,
      roughness: number
    ) => {
      const merged = mergeSafe(geos);
      if (!merged) return;
      ensureBotanicalAoUv2(merged);
      const layerMats = buildBotanicalMaterials(
        {
          ...p,
          barkType,
          barkRoughness: roughness,
          colorTrunk: colorHex,
          colorAccent: sculptCfg.trunkSecondaryColor,
          tonalMode: 'natural_botanical',
        },
        q,
        windUniform,
        maxAnisotropy
      );
      layerMats.foliageMaterial.dispose();
      const mesh = new THREE.Mesh(merged, layerMats.barkMaterial);
      mesh.name = meshName;
      mesh.castShadow = q.shaderQuality !== 'unlit';
      mesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(mesh);
      trunkTris += merged.index
        ? Math.round(merged.index.count / 3)
        : Math.round(merged.attributes.position.count / 3);
      totalVerts += merged.attributes.position.count;
      drawCalls++;
    };

    const addFoliageLayer = (
      geos: THREE.BufferGeometry[],
      meshName: string,
      layerTonal: TonalShaderMode,
      colMain: string,
      colTip: string,
      translucency: number,
      glossiness: number
    ) => {
      const merged = mergeSafe(geos);
      if (!merged) return;
      const layerMats = buildBotanicalMaterials(
        {
          ...p,
          customLeaf: meshName === 'Sculpt_Leaves' ? p.customLeaf : null,
          tonalMode: layerTonal,
          colorLeafMain: colMain,
          colorLeafTip: colTip,
          colorFlower: colTip,
          colorAccent: colTip,
          translucency,
          wetnessGloss: glossiness,
          representationStyle: 'botanical_leaves',
        },
        q,
        windUniform,
        maxAnisotropy
      );
      layerMats.barkMaterial.dispose();
      const mesh = new THREE.Mesh(merged, layerMats.foliageMaterial);
      mesh.name = meshName;
      mesh.castShadow = q.shaderQuality !== 'unlit';
      mesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(mesh);
      foliageTris += Math.round(merged.attributes.position.count / 3);
      totalVerts += merged.attributes.position.count;
      drawCalls++;
    };

    const effTrunkBark = p.barkType || sculptCfg.trunkBarkType || 'fissured';
    const effRootBark = p.barkType || sculptCfg.rootBarkType || 'fissured';

    addWoodLayer(
      trunkTrimRes.prunedTrunkGeos,
      'Trunk_And_Branches',
      effTrunkBark,
      sculptCfg.trunkColor,
      sculptCfg.trunkRoughness
    );
    addWoodLayer(
      rootTrimRes.prunedTrunkGeos,
      'Sculpt_Roots',
      effRootBark,
      sculptCfg.rootColor,
      sculptCfg.trunkRoughness
    );
    addFoliageLayer(
      leafTrimRes.prunedFoliageGeos,
      'Sculpt_Leaves',
      sculptCfg.leaves.tonalMode,
      sculptCfg.leaves.colorMain,
      sculptCfg.leaves.colorTip,
      sculptCfg.leaves.translucency,
      sculptCfg.leaves.glossiness
    );
    addFoliageLayer(
      flowerTrimRes.prunedFoliageGeos,
      'Sculpt_Flowers',
      sculptCfg.flowers.tonalMode,
      sculptCfg.flowers.colorPetal,
      sculptCfg.flowers.colorCenter,
      sculptCfg.flowers.translucency,
      sculptCfg.flowers.glossiness
    );
    addFoliageLayer(
      seedTrimRes.prunedFoliageGeos,
      'Sculpt_Seeds',
      sculptCfg.seeds.tonalMode,
      sculptCfg.seeds.colorMain,
      sculptCfg.seeds.colorAccent,
      0.04,
      sculptCfg.seeds.glossiness
    );
    addFoliageLayer(
      fruitTrimRes.prunedFoliageGeos,
      'Sculpt_Fruits',
      sculptCfg.fruits.tonalMode,
      sculptCfg.fruits.colorMain,
      sculptCfg.fruits.colorHighlight,
      sculptCfg.fruits.translucency,
      sculptCfg.fruits.glossiness
    );
  } else {
    const { barkMaterial, foliageMaterial } = buildBotanicalMaterials(p, q, windUniform, maxAnisotropy);

    const mergedTrunk = mergeSafe(prunedTrunkGeos);
    const mergedFoliage = mergeSafe(prunedFoliageGeos);

    if (mergedFoliage && mergedFoliage.attributes.position && p.height >= 2.5) {
      const fPosLift = mergedFoliage.attributes.position as THREE.BufferAttribute;
      let lifted = false;
      for (let vi = 0; vi < fPosLift.count; vi++) {
        const py = fPosLift.getY(vi);
        if (py < 0.06) {
          fPosLift.setY(vi, 0.06 + (0.06 - py) * 0.12);
          lifted = true;
        }
      }
      if (lifted) {
        fPosLift.needsUpdate = true;
        mergedFoliage.computeBoundingBox();
      }
    }

    // Oclusión volumétrica esférica de copa (0.45 sombreado interior -> 1.05 puntas exteriores al sol)
    // para que las nubes foliares ganen profundidad y volumen 3D inmediato en lugar de verde plano.
    if (mergedFoliage && mergedFoliage.attributes.position && mergedFoliage.attributes.color) {
      mergedFoliage.computeBoundingBox();
      const fbb = mergedFoliage.boundingBox;
      if (fbb && !fbb.isEmpty()) {
        const fCenter = fbb.getCenter(new THREE.Vector3());
        const fSize = fbb.getSize(new THREE.Vector3());
        const fRadius = Math.max(0.5, Math.hypot(fSize.x, fSize.y, fSize.z) * 0.5);
        const fMinY = fbb.min.y;
        const fSpanY = Math.max(0.2, fSize.y);
        const fPos = mergedFoliage.attributes.position as THREE.BufferAttribute;
        const fCol = mergedFoliage.attributes.color as THREE.BufferAttribute;
        for (let vi = 0; vi < fPos.count; vi++) {
          const dx = fPos.getX(vi) - fCenter.x;
          const dy = fPos.getY(vi) - fCenter.y;
          const dz = fPos.getZ(vi) - fCenter.z;
          const radialNorm = THREE.MathUtils.clamp(Math.hypot(dx, dy * 0.85, dz) / fRadius, 0, 1);
          const yNorm = THREE.MathUtils.clamp((fPos.getY(vi) - fMinY) / fSpanY, 0, 1);
          const sphereAO = THREE.MathUtils.lerp(0.45, 1.04, Math.pow(radialNorm, 0.85)) * (0.86 + 0.18 * yNorm);
          fCol.setXYZ(
            vi,
            THREE.MathUtils.clamp(fCol.getX(vi) * sphereAO, 0, 1),
            THREE.MathUtils.clamp(fCol.getY(vi) * sphereAO, 0, 1),
            THREE.MathUtils.clamp(fCol.getZ(vi) * sphereAO, 0, 1)
          );
        }
        fCol.needsUpdate = true;
      }
    }

    if (mergedTrunk) {
      ensureBotanicalAoUv2(mergedTrunk);
      const trunkMesh = new THREE.Mesh(mergedTrunk, barkMaterial);
      trunkMesh.name = 'Trunk_And_Branches';
      trunkMesh.castShadow = q.shaderQuality !== 'unlit';
      trunkMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(trunkMesh);
      trunkTris = mergedTrunk.index
        ? Math.round(mergedTrunk.index.count / 3)
        : Math.round(mergedTrunk.attributes.position.count / 3);
      totalVerts += mergedTrunk.attributes.position.count;
      drawCalls++;
    } else {
      barkMaterial.dispose();
    }

    if (mergedFoliage) {
      const foliageMesh = new THREE.Mesh(mergedFoliage, foliageMaterial);
      foliageMesh.name = 'Foliage_And_Canopy';
      foliageMesh.castShadow = q.shaderQuality !== 'unlit';
      foliageMesh.receiveShadow = q.shaderQuality !== 'unlit';
      foliageMesh.renderOrder = p.canopyOpacity < 0.98 ? 2 : 0;
      group.add(foliageMesh);
      foliageTris = Math.round(mergedFoliage.attributes.position.count / 3);
      totalVerts += mergedFoliage.attributes.position.count;
      drawCalls++;
    } else {
      foliageMaterial.dispose();
    }
  }

  // 4A. Physics-Based Vine & Aerial Root Generator (independent bark/wood & leaf/flower materials)
  if (p.vineEnabled) {
    const { vineStemGeos, vineLeafGeos, vineFlowerGeos } = generatePhysicsVines(
      prunedTrunkGeos,
      prunedFoliageGeos,
      p,
      rand,
      q.polygonLod
    );
    const mergedVineStems = mergeSafe(vineStemGeos);
    const mergedVineLeaves = mergeSafe(vineLeafGeos);
    const mergedVineFlowers = mergeSafe(vineFlowerGeos);

    const vineParams: TreeParams = {
      ...p,
      barkType:
        p.vineBarkType ||
        (p.vineStyle === 'strangler_banyan_web'
          ? 'strangler_vine_lattice'
          : 'mossy_deadwood'),
      tonalMode: 'natural_botanical',
      colorTrunk: p.vineStemColor || '#5a3d28',
      colorLeafMain: p.vineColor || '#2d6a3e',
      colorLeafTip: p.vineLeafTipColor || '#66bb6a',
      colorFlower: p.vineFlowerColor || '#c084fc',
      colorAccent: p.vineFlowerCenterColor || '#fde047',
      wetnessGloss: 0.28,
      representationStyle: 'botanical_leaves',
      canopyOpacity: 1.0,
    };
    const vineMats = buildBotanicalMaterials(vineParams, q, windUniform, maxAnisotropy);

    if (mergedVineStems) {
      ensureBotanicalAoUv2(mergedVineStems);
      const vineStemMesh = new THREE.Mesh(mergedVineStems, vineMats.barkMaterial);
      vineStemMesh.name = 'Vine_Stems';
      vineStemMesh.castShadow = q.shaderQuality !== 'unlit';
      vineStemMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(vineStemMesh);
      trunkTris += Math.round(mergedVineStems.attributes.position.count / 3);
      totalVerts += mergedVineStems.attributes.position.count;
      drawCalls++;
    } else {
      vineMats.barkMaterial.dispose();
    }

    if (mergedVineLeaves) {
      const vineLeafMesh = new THREE.Mesh(mergedVineLeaves, vineMats.foliageMaterial);
      vineLeafMesh.name = 'Vine_Leaves';
      vineLeafMesh.castShadow = q.shaderQuality !== 'unlit';
      vineLeafMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(vineLeafMesh);
      foliageTris += Math.round(mergedVineLeaves.attributes.position.count / 3);
      totalVerts += mergedVineLeaves.attributes.position.count;
      drawCalls++;
    }

    if (mergedVineFlowers) {
      const vineFlowerMesh = new THREE.Mesh(mergedVineFlowers, vineMats.foliageMaterial);
      vineFlowerMesh.name = 'Vine_Flowers';
      vineFlowerMesh.castShadow = q.shaderQuality !== 'unlit';
      vineFlowerMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(vineFlowerMesh);
      foliageTris += Math.round(mergedVineFlowers.attributes.position.count / 3);
      totalVerts += mergedVineFlowers.attributes.position.count;
      drawCalls++;
    }

    if (!mergedVineLeaves && !mergedVineFlowers) {
      vineMats.foliageMaterial.dispose();
    }
  }

  // 4B. Climbing Ivy 3D (mesh-crawling procedural ivy with independent shader & ornaments)
  if (p.ivyConfig?.enabled) {
    const ivyCfg = { ...DEFAULT_IVY_CONFIG, ...p.ivyConfig };
    const { stemGeo, foliageGeo, ornamentGeo } = generateMeshCrawlingIvy(
      prunedTrunkGeos,
      prunedFoliageGeos,
      p,
      rand,
      q.polygonLod
    );
    const ivyParams: TreeParams = {
      ...p,
      barkType: ivyCfg.barkType,
      tonalMode: ivyCfg.tonalMode,
      colorTrunk: ivyCfg.colorStem,
      colorLeafMain: ivyCfg.colorLeafBase,
      colorLeafTip: ivyCfg.colorLeafTip,
      colorFlower: ivyCfg.colorOrnament,
      colorAccent: ivyCfg.colorOrnament,
      emissiveIntensity: ivyCfg.glowIntensity,
      wetnessGloss: ivyCfg.glossiness,
      iridescenceAmount: ivyCfg.iridescence,
      representationStyle: 'botanical_leaves',
      canopyOpacity: 1.0,
    };
    const ivyMats = buildBotanicalMaterials(ivyParams, q, windUniform, maxAnisotropy);

    if (stemGeo) {
      ensureBotanicalAoUv2(stemGeo);
      const ivyStemMesh = new THREE.Mesh(stemGeo, ivyMats.barkMaterial);
      ivyStemMesh.name = 'Ivy_Generator_Stems';
      ivyStemMesh.castShadow = q.shaderQuality !== 'unlit';
      ivyStemMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(ivyStemMesh);
      trunkTris += Math.round(stemGeo.attributes.position.count / 3);
      totalVerts += stemGeo.attributes.position.count;
      drawCalls++;
    } else {
      ivyMats.barkMaterial.dispose();
    }

    if (foliageGeo) {
      const ivyLeafMesh = new THREE.Mesh(foliageGeo, ivyMats.foliageMaterial);
      ivyLeafMesh.name = 'Ivy_Generator_Foliage';
      ivyLeafMesh.castShadow = q.shaderQuality !== 'unlit';
      ivyLeafMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(ivyLeafMesh);
      foliageTris += Math.round(foliageGeo.attributes.position.count / 3);
      totalVerts += foliageGeo.attributes.position.count;
      drawCalls++;
    }

    if (ornamentGeo) {
      const ivyOrnMesh = new THREE.Mesh(ornamentGeo, ivyMats.foliageMaterial);
      ivyOrnMesh.name = 'Ivy_Generator_Ornaments';
      ivyOrnMesh.castShadow = q.shaderQuality !== 'unlit';
      ivyOrnMesh.receiveShadow = q.shaderQuality !== 'unlit';
      group.add(ivyOrnMesh);
      foliageTris += Math.round(ornamentGeo.attributes.position.count / 3);
      totalVerts += ornamentGeo.attributes.position.count;
      drawCalls++;
    }

    if (!foliageGeo && !ornamentGeo) {
      ivyMats.foliageMaterial.dispose();
    }
  }

  const bbox = new THREE.Box3().setFromObject(group);
  const rawH = bbox.isEmpty() ? p.height : Math.round((bbox.max.y - Math.min(0, bbox.min.y)) * 10) / 10;
  const rawD = bbox.isEmpty() ? p.height * 0.7 : Math.round(Math.max(bbox.max.x - bbox.min.x, bbox.max.z - bbox.min.z) * 10) / 10;
  const treeHeightM = Number.isFinite(rawH) && rawH > 0 ? rawH : p.height;
  const crownDiameterM = Number.isFinite(rawD) && rawD > 0 ? rawD : p.height * 0.7;

  const generationTimeMs = Math.round((performance.now() - t0) * 10) / 10;

  group.userData.proceduralBranchNodes = proceduralBranchNodes;

  return {
    group,
    stats: {
      triangles: trunkTris + foliageTris,
      vertices: totalVerts,
      trunkTriangles: trunkTris,
      foliageTriangles: foliageTris,
      crownDiameterM,
      treeHeightM,
      drawCalls,
      generationTimeMs,
    },
  };
}
