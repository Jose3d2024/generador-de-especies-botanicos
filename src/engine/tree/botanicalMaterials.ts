import * as THREE from 'three';

import {
  TreeParams,
  QualitySettings,
} from '../../types/botany';

import {
  applyCustomLeafMaterialProps,
  getCustomLeafTextures,
} from '../customLeafBuilder';

import {
  getBarkTextures,
  getFoliageTextures,
} from '../proceduralTextures';

import {
  getOrBakeLeafCardAtlas,
} from '../leafCardBaker';

import {
  attachBotanicalShader,
} from './botanicalShader';

import {
  resolveEffectiveTranslucency,
} from './treeHelpers';

export function buildBotanicalMaterials(
  p: TreeParams,
  q: QualitySettings,
  windUniform: { value: number },
  maxAnisotropy = 4
): { barkMaterial: THREE.Material; foliageMaterial: THREE.Material } {
  const wireframe = q.viewportMode === 'wireframe';
  const isXray = q.viewportMode === 'xray_canopy';
  const effectiveOpacity = isXray ? Math.min(0.42, p.canopyOpacity) : p.canopyOpacity;
  const isTranslucentCanopy = effectiveOpacity < 0.98;

  if (q.viewportMode === 'normals') {
    const normMat = new THREE.MeshNormalMaterial({
      wireframe: false,
      flatShading: !p.smoothShading,
      side: THREE.DoubleSide,
    });
    return { barkMaterial: normMat, foliageMaterial: normMat.clone() };
  }

  if (q.viewportMode === 'clay') {
    const clayBark = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.78,
      metalness: 0.05,
      flatShading: !p.smoothShading,
    });
    const clayFoliage = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.48,
      metalness: 0.05,
      flatShading: !p.smoothShading,
      transparent: isTranslucentCanopy,
      opacity: effectiveOpacity,
      depthWrite: !isTranslucentCanopy,
      side: THREE.DoubleSide,
    });
    clayBark.shadowSide = THREE.DoubleSide;
    clayFoliage.shadowSide = THREE.DoubleSide;
    return { barkMaterial: clayBark, foliageMaterial: clayFoliage };
  }

  const effectiveBarkType = p.barkType || 'fissured';
  const barkTex = getBarkTextures(
    effectiveBarkType,
    q.textureQuality,
    maxAnisotropy,
    p.colorTrunk,
    p.colorAccent || p.colorFlower
  );
  const customLeafTex =
    p.customLeaf && p.representationStyle === 'botanical_leaves'
      ? getCustomLeafTextures(p.customLeaf, maxAnisotropy)
      : null;
  const foliageTex = customLeafTex
    ? customLeafTex
    : p.representationStyle === 'botanical_leaves'
    ? getFoliageTextures(q.textureQuality, maxAnisotropy)
    : { map: null, normalMap: null, roughnessMap: null };

  if (q.shaderQuality === 'unlit') {
    const barkMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      map: barkTex.map,
      wireframe,
    });
    const folMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      map: foliageTex.map,
      transparent: isTranslucentCanopy,
      opacity: effectiveOpacity,
      depthWrite: !isTranslucentCanopy,
      side: THREE.DoubleSide,
      wireframe,
    });
    return { barkMaterial: barkMat, foliageMaterial: folMat };
  }

  const tonalMode = p.tonalMode || 'natural_botanical';
  const customLeafTrans =
    p.customLeaf && p.representationStyle === 'botanical_leaves'
      ? p.customLeaf.shaderStyle === 'backlit_translucent'
        ? Math.max(0.55, p.customLeaf.translucency ?? 0.55)
        : p.customLeaf.translucency ?? 0
      : 0;
  const effectiveTranslucency = Math.max(resolveEffectiveTranslucency(p), customLeafTrans);
  const refractionIOR = THREE.MathUtils.clamp(
    p.refractionIOR ?? (tonalMode === 'translucent_crystal_glass' ? 1.52 : 1.36),
    1.05,
    2.2
  );
  const subThickness = THREE.MathUtils.clamp(p.subsurfaceThickness ?? 0.95, 0.1, 3.0);
  const wetness = p.wetnessGloss ?? (
    tonalMode === 'translucent_jelly' || tonalMode === 'biolum_translucent_fungi'
      ? 0.82
      : tonalMode === 'translucent_crystal_glass'
      ? 0.92
      : p.customLeaf?.glossiness ?? 0.15
  );
  const iridescence = p.iridescenceAmount ?? (tonalMode === 'iridescent_chitin' ? 0.85 : 0.0);

  if (
    q.shaderQuality === 'lambert' &&
    tonalMode === 'natural_botanical' &&
    effectiveTranslucency <= 0.03 &&
    (!p.customLeaf || p.customLeaf.shaderStyle === 'natural_matte')
  ) {
    const barkMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: barkTex.map,
      normalMap: barkTex.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: barkTex.roughnessMap,
      roughness: p.barkRoughness || 0.84,
      metalness: 0.02,
      wireframe,
    });
    const folMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: foliageTex.map,
      transparent: isTranslucentCanopy,
      opacity: effectiveOpacity,
      depthWrite: !isTranslucentCanopy,
      side: THREE.DoubleSide,
      wireframe,
    });
    attachBotanicalShader(barkMat, { ...p, tonalMode: 'natural_botanical' }, windUniform, false);
    if (p.windEnabled) {
      attachBotanicalShader(folMat, p, windUniform, true);
    }
    return { barkMaterial: barkMat, foliageMaterial: folMat };
  }

  const isPhysical =
    q.shaderQuality === 'pbr_subsurface' ||
    tonalMode !== 'natural_botanical' ||
    wetness > 0.25 ||
    iridescence > 0.15 ||
    effectiveTranslucency > 0.03 ||
    Boolean(
      p.customLeaf &&
        p.representationStyle === 'botanical_leaves' &&
        ((p.customLeaf.glossiness ?? 0) > 0.35 ||
          (p.customLeaf.translucency ?? 0) > 0.08 ||
          p.customLeaf.shaderStyle !== 'natural_matte')
    );
  const flatShade = !p.smoothShading || (q.meshDensity !== undefined && q.meshDensity < 0.32);

  const isFungiOrTransmissiveStalk =
    p.engine === 'moss_fungi_rock' ||
    p.customElement?.canopyElement === 'custom_fungi_cap' ||
    p.customElement?.stemStructure === 'multi_stalk_umbel_colony' ||
    tonalMode === 'translucent_crystal_glass' ||
    tonalMode === 'biolum_translucent_fungi';
  const useBarkTransmission =
    effectiveTranslucency > 0.12 && isFungiOrTransmissiveStalk && !isTranslucentCanopy;

  const explicitBarkWetness =
    p.wetnessGloss !== undefined && p.wetnessGloss > 0.25 ? p.wetnessGloss : 0.0;
  const isPorousDryWood = !useBarkTransmission && explicitBarkWetness <= 0.01;
  const isUltraDetail = (q.meshDensity ?? 1.0) >= 1.55;
  const isHighDetail = q.polygonLod === 'high' || (q.meshDensity ?? 1.0) >= 1.2;
  const barkNormalStrength = useBarkTransmission
    ? 0.55
    : isUltraDetail
    ? 1.95
    : isHighDetail
    ? 1.55
    : 1.25;
  const barkGpuDispScale = useBarkTransmission
    ? 0.0
    : isUltraDetail
    ? Math.min(0.032, Math.max(0.016, (p.radius || 0.25) * 0.08))
    : isHighDetail
    ? Math.min(0.020, Math.max(0.010, (p.radius || 0.25) * 0.05))
    : 0.0;

  const barkMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: isPorousDryWood
      ? Math.max(0.90, p.barkRoughness || 0.94)
      : Math.max(
          useBarkTransmission ? 0.12 : 0.28,
          (p.barkRoughness || 0.90) *
            (1.0 - explicitBarkWetness * 0.55) *
            (1.0 - (useBarkTransmission ? effectiveTranslucency * 0.45 : 0))
        ),
    metalness: tonalMode === 'iridescent_chitin' ? 0.32 : 0.0,
    clearcoat: isPorousDryWood
      ? 0.0
      : Math.max(explicitBarkWetness * 0.75, useBarkTransmission ? effectiveTranslucency * 0.72 : 0),
    clearcoatRoughness: Math.max(0.12, 0.45 - Math.max(explicitBarkWetness, effectiveTranslucency) * 0.25),
    specularIntensity: isPorousDryWood ? 0.16 : 0.65,
    envMapIntensity: isPorousDryWood ? 0.28 : 0.85,
    iridescence: isPorousDryWood ? 0.0 : iridescence * 0.7,
    transmission: useBarkTransmission ? THREE.MathUtils.clamp(effectiveTranslucency * 0.58, 0, 0.72) : 0,
    thickness: useBarkTransmission ? THREE.MathUtils.clamp(subThickness * 0.65, 0.1, 2.5) : 0,
    ior: refractionIOR,
    attenuationColor: new THREE.Color(p.colorTrunk || '#cbd5e1'),
    attenuationDistance: useBarkTransmission ? THREE.MathUtils.lerp(2.4, 0.65, effectiveTranslucency) : Infinity,
    flatShading: flatShade,
    map: barkTex.map,
    normalMap: barkTex.normalMap,
    normalScale: new THREE.Vector2(barkNormalStrength, barkNormalStrength),
    roughnessMap: barkTex.roughnessMap,
    wireframe,
  });

  const isVelvet = tonalMode === 'velvet_spore_dust';
  const usePhysicalTransmission = effectiveTranslucency > 0.03 && !isTranslucentCanopy;
  const folBaseRoughness = isVelvet ? 0.84 : Math.max(0.12, 0.44 * (1.0 - wetness * 0.68));
  const bakedLeafAtlas =
    p.leafCardBake?.enabled && p.representationStyle === 'botanical_leaves'
      ? getOrBakeLeafCardAtlas(p)
      : null;
  const folMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial = bakedLeafAtlas
    ? new THREE.MeshStandardMaterial({
        map: bakedLeafAtlas.albedoTex,
        normalMap: bakedLeafAtlas.normalTex,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: bakedLeafAtlas.roughnessTex,
        roughness: 0.62,
        metalness: 0.02,
        alphaTest: THREE.MathUtils.clamp(p.leafCardBake?.alphaTest ?? 0.35, 0.1, 0.85),
        transparent: false,
        side: THREE.DoubleSide,
        vertexColors: false,
        wireframe,
      })
    : isPhysical
    ? new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: Math.max(0.06, folBaseRoughness * (1.0 - effectiveTranslucency * 0.72)),
        metalness: tonalMode === 'iridescent_chitin' ? 0.38 : 0.04,
        clearcoat: isVelvet && effectiveTranslucency < 0.2 ? 0.02 : Math.max(0.16, wetness, effectiveTranslucency * 0.9),
        clearcoatRoughness: Math.max(0.04, 0.28 - Math.max(wetness, effectiveTranslucency) * 0.22),
        iridescence: iridescence,
        iridescenceIOR: 1.45,
        sheen: isVelvet ? 0.92 : tonalMode === 'spotted_orchid_mottled' ? 0.65 : 0.38,
        sheenColor: new THREE.Color(p.colorLeafTip),
        transmission: usePhysicalTransmission ? THREE.MathUtils.clamp(effectiveTranslucency * 0.90, 0, 0.92) : 0,
        thickness: usePhysicalTransmission ? THREE.MathUtils.clamp(subThickness * (0.45 + effectiveTranslucency), 0.15, 3.5) : 0,
        ior: refractionIOR,
        attenuationColor: new THREE.Color(p.colorLeafTip || p.colorLeafMain),
        attenuationDistance: usePhysicalTransmission ? THREE.MathUtils.lerp(2.6, 0.48, effectiveTranslucency) : Infinity,
        flatShading: flatShade,
        map: foliageTex.map,
        normalMap: foliageTex.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: customLeafTex ? customLeafTex.roughnessMap : null,
        transparent: isTranslucentCanopy,
        opacity: effectiveOpacity,
        depthWrite: !isTranslucentCanopy,
        side: THREE.DoubleSide,
        wireframe,
      })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.48,
        metalness: 0.02,
        flatShading: flatShade,
        map: foliageTex.map,
        normalMap: foliageTex.normalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughnessMap: customLeafTex ? customLeafTex.roughnessMap : null,
        transparent: isTranslucentCanopy,
        opacity: effectiveOpacity,
        depthWrite: !isTranslucentCanopy,
        side: THREE.DoubleSide,
        wireframe,
      });

  if (p.customLeaf && p.representationStyle === 'botanical_leaves' && !bakedLeafAtlas) {
    applyCustomLeafMaterialProps(folMat, p.customLeaf);
  }

  barkMat.shadowSide = THREE.DoubleSide;
  folMat.shadowSide = THREE.DoubleSide;

  // Bark materials strictly use natural_botanical tonal mode so foliage fantasy shaders
  // (marbled swirl, picotee rim, dalmatian spots) never overwrite the PBR bark canvas texture.
  const barkParams: TreeParams = {
    ...p,
    tonalMode: 'natural_botanical',
    barkType: p.barkType || 'fissured',
  };
  attachBotanicalShader(barkMat, barkParams, windUniform, false, barkGpuDispScale);
  attachBotanicalShader(folMat, p, windUniform, true);

  return { barkMaterial: barkMat, foliageMaterial: folMat };
}
