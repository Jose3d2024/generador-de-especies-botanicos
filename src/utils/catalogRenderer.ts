import * as THREE from 'three';
import {
  BarkType,
  CanopyElementType,
  HangingElementType,
  QualitySettings,
  StemStructureType,
  SurfaceElementType,
  SynthesizedBasalFoliageType,
  SynthesizedTipPrimitive,
  TonalShaderMode,
  TreeParams,
} from '../types/botany';
import { DEFAULT_TREE_PARAMS } from '../data/speciesCatalog';
import {
  DEFAULT_CUSTOM_ELEMENT,
  buildIsolatedTipPreviewGroup,
} from '../engine/composedElementGenerator';
import { buildIsolatedSurfacePreviewGroup } from '../engine/composed/surfaces';
import { buildIsolatedHangingPreviewGroup } from '../engine/composed/hanging';
import { buildSynthesizedBasalFoliage } from '../engine/composed/tipPrimitives';
import { buildSmoothCurveTube } from '../engine/composed/shared';
import {
  buildBotanicalMaterials,
  generateProceduralTree,
} from '../engine/treeGenerator';
import { ensureBotanicalAoUv2 } from '../engine/tree/botanicalMaterials';

export type CatalogRenderCategory =
  | 'stem'
  | 'canopy'
  | 'surface'
  | 'hanging'
  | 'tip'
  | 'basal'
  | 'bark'
  | 'tonal';

interface CatalogRig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: THREE.Group;
}

const TILE = 512;
const SHEET = 1024;
const BG = '#24303d';
const SUPPORT = '#8a8a8a';

const CATALOG_QUALITY: QualitySettings = {
  polygonLod: 'medium',
  meshDensity: 0.72,
  shaderQuality: 'pbr_standard',
  textureQuality: 'med_512',
  viewportMode: 'lit',
  backgroundColor: BG,
  groundColor: '#101824',
  showGroundDisk: false,
  ecosystemBase: 'clean_pedestal',
  ecosystemBaseScale: 1.0,
  includeBaseInExport: false,
  showGrid: false,
  showCompassSolar: false,
  showDimensions: false,
  showScaleRef: false,
  autoRotate: false,
};

const ANGLE_LABELS = ['FRONTAL', '3/4 SUPERIOR', 'CENITAL / LATERAL', 'DETALLE CERCANO'];

let rig: CatalogRig | null = null;

function getRig(): CatalogRig {
  if (rig) return rig;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(TILE, TILE, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.setClearColor(new THREE.Color(BG), 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);

  const ambient = new THREE.AmbientLight(0xffffff, 0.72);
  scene.add(ambient);
  scene.add(new THREE.HemisphereLight(0xf4f7fb, 0x5c6b7a, 1.35));

  const key = new THREE.DirectionalLight(0xfff6e8, 2.85);
  key.position.set(6, 9, 7);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xcfe2ff, 1.15);
  fill.position.set(-7, 4, 6);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0x9ec9ff, 1.35);
  rim.position.set(-5, 5, -8);
  scene.add(rim);

  const root = new THREE.Group();
  scene.add(root);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.03, 250);

  rig = { renderer, scene, camera, root };
  return rig;
}

function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry?.dispose();
    if (Array.isArray(child.material)) {
      child.material.forEach((mat) => mat.dispose());
    } else {
      child.material?.dispose();
    }
  });
}

function baseCustomElement(
  category: CatalogRenderCategory,
  id: string
): typeof DEFAULT_CUSTOM_ELEMENT {
  return {
    ...DEFAULT_CUSTOM_ELEMENT,
    id: `catalog_${category}_${id}`,
    name: id,
    scientificName: 'Catalogus partium',
    description: `Catálogo aislado de ${category}: ${id}`,
    createdAt: 0,
    stemStructure:
      category === 'stem'
        ? (id as StemStructureType)
        : category === 'hanging' || category === 'surface'
        ? 'sympodial_tree'
        : 'herbaceous_curved_stalk',
    canopyElement:
      category === 'canopy'
        ? (id as CanopyElementType)
        : category === 'hanging'
        ? 'custom_leaf_lamina'
        : 'custom_leaf_lamina',
    surfaceElement:
      category === 'surface' ? (id as SurfaceElementType) : 'smooth_striated',
    hangingElement:
      category === 'hanging' ? (id as HangingElementType) : 'none',
    synthesizedTipPrimitive:
      category === 'tip' ? (id as SynthesizedTipPrimitive) : 'none',
    synthesizedBasalFoliage:
      category === 'basal' ? (id as SynthesizedBasalFoliageType) : 'none',
    spiralTurns: 1.3,
    spiralArms: 3,
    thornDensity: 0,
    thornLength: 0.7,
    filamentCount: 10,
    filamentLength: 1.0,
    padLayers: 5,
    lobeCount: 6,
    cupDepth: 0.42,
    stemCount: category === 'stem' ? 5 : 1,
  };
}

function applyNeutralSupportMaterial(group: THREE.Group): void {
  const trunk = group.getObjectByName('Trunk_And_Branches') as THREE.Mesh | undefined;
  if (!trunk) return;
  const previous = trunk.material;
  if (Array.isArray(previous)) previous.forEach((mat) => mat.dispose());
  else previous?.dispose();
  trunk.material = new THREE.MeshStandardMaterial({
    color: SUPPORT,
    roughness: 0.82,
    metalness: 0.03,
  });
}

function buildProceduralGroup(
  category: CatalogRenderCategory,
  id: string
): THREE.Group {
  const element = baseCustomElement(category, id);

  const common: TreeParams = {
    ...DEFAULT_TREE_PARAMS,
    seed: 20261202,
    engine: 'composed_custom',
    foliageType: 'ai_custom_element',
    representationStyle: 'botanical_leaves',
    barkType: 'smooth_ash' as BarkType,
    colorTrunk: SUPPORT,
    colorLeafMain: '#79b86a',
    colorLeafTip: '#b6dd8b',
    colorFlower: '#d9a0bd',
    colorAccent: '#7cc4d6',
    tonalMode: 'natural_botanical' as TonalShaderMode,
    windEnabled: false,
    wetnessGloss: 0.16,
    iridescenceAmount: 0,
    canopyOpacity: 1,
    leafScale: 1.1,
    branchCount: 4,
    levels: 3,
    showRoots: false,
    customElement: element,
  };

  const params: TreeParams = { ...common };

  if (category === 'stem') {
    params.height = 4.6;
    params.radius = 0.34;
    params.showRoots = true;
    params.leafScale = 0.8;
    params.branchCount = 4;
  } else if (category === 'canopy') {
    params.height = 1.25;
    params.radius = 0.08;
    params.levels = 1;
    params.branchCount = 2;
    params.leafScale = 1.45;
  } else if (category === 'basal') {
    params.height = 1.2;
    params.radius = 0.16;
    params.leafScale = 1.0;
    params.showRoots = false;
  } else if (category === 'surface') {
    params.height = 3.4;
    params.radius = 0.38;
    params.showRoots = true;
    params.branchCount = 3;
    params.levels = 2;
  } else if (category === 'hanging') {
    params.height = 3.3;
    params.radius = 0.24;
    params.branchCount = 4;
    params.levels = 3;
    params.leafScale = 0.8;
    params.canopyOpacity = 0.42;
  }

  const result = generateProceduralTree(params, CATALOG_QUALITY, { value: 0 }, 4);
  const group = result.group;

  // Aísla la pieza: tallo/bark tests sin copa; superficies sin follaje.
  if (category === 'stem' || category === 'surface') {
    const foliage = group.getObjectByName('Foliage_And_Canopy');
    if (foliage) {
      group.remove(foliage);
      disposeObject(foliage);
    }
  }

  // El tallo de soporte es neutro (#888888) salvo cuando la propia pieza es
  // una superficie de corteza y necesita conservar sus colores.
  if (category !== 'surface') {
    applyNeutralSupportMaterial(group);
  }

  return group;
}

function buildBarkGroup(barkType: string): THREE.Group {
  const geometry = new THREE.CylinderGeometry(0.52, 0.64, 3.4, 64, 24, false);
  ensureBotanicalAoUv2(geometry);
  geometry.computeVertexNormals();
  // barkMaterial uses vertexColors: true and aWeldInv; supply neutral white colors & zero weld mask
  const vCount = geometry.attributes.position.count;
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vCount * 3).fill(1.0), 3));
  geometry.setAttribute('aWeldInv', new THREE.BufferAttribute(new Float32Array(vCount).fill(0.0), 1));

  const params: TreeParams = {
    ...DEFAULT_TREE_PARAMS,
    barkType: barkType as BarkType,
    colorTrunk: '#ffffff',
    colorAccent: '#ffffff',
    tonalMode: 'natural_botanical',
    wetnessGloss: 0.14,
    iridescenceAmount: 0,
    translucency: 0,
  };
  const { barkMaterial, foliageMaterial } = buildBotanicalMaterials(
    params,
    { ...CATALOG_QUALITY, textureQuality: 'high_1024' },
    { value: 0 },
    4
  );
  foliageMaterial.dispose();

  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, barkMaterial));
  return group;
}

function buildBasalGroup(basalType: string): THREE.Group {
  let s = 9191;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const el = {
    ...baseCustomElement('basal', basalType),
    synthesizedBasalFoliage: basalType as SynthesizedBasalFoliageType,
  };

  const H = 2.0;
  const R = 0.22;
  const stemPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.02, H * 0.45, 0.01),
    new THREE.Vector3(0, H * 0.9, 0),
  ];
  const stemCurve = new THREE.CatmullRomCurve3(stemPts);

  const basalParts = buildSynthesizedBasalFoliage(
    el,
    H,
    R,
    stemCurve,
    '#4d7c3f',
    '#2a4a22',
    '#52a846',
    '#b6dd8b',
    '#e88ab4',
    '#7cc4d6',
    1.25,
    rand
  );

  const group = new THREE.Group();

  // Subtle neutral stub in the center so the basal rosette/blades have clear grounding context
  const stubGeo = buildSmoothCurveTube(
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, H * 0.28, 0)],
    R * 0.45,
    R * 0.32,
    6,
    8,
    '#6e747c',
    '#8c929a',
    rand,
    0,
    0,
    true
  );
  const stubMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.03,
  });
  group.add(new THREE.Mesh(stubGeo, stubMat));

  const basalMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  for (const part of basalParts) {
    group.add(new THREE.Mesh(part, basalMat));
  }

  return group;
}

function buildTonalGroup(tonalMode: string): THREE.Group {
  const isTranslucentMode =
    tonalMode.includes('translucent') ||
    tonalMode.includes('crystal') ||
    tonalMode.includes('jelly') ||
    tonalMode.includes('glass');
  const isBiolumMode =
    tonalMode.includes('biolum') ||
    tonalMode.includes('nebula') ||
    tonalMode.includes('magma') ||
    tonalMode.includes('voronoi') ||
    tonalMode.includes('thermal');

  const params: TreeParams = {
    ...DEFAULT_TREE_PARAMS,
    seed: 20261202,
    engine: 'composed_custom',
    foliageType: 'ai_custom_element',
    representationStyle: 'botanical_leaves',
    barkType: 'smooth_ash' as BarkType,
    colorTrunk: '#475569',
    colorLeafMain: '#1f8a4c',
    colorLeafTip: '#e6f56c',
    colorFlower: '#ec4899',
    colorAccent: '#38bdf8',
    tonalMode: tonalMode as TonalShaderMode,
    windEnabled: false,
    wetnessGloss: tonalMode === 'velvet_spore_dust' ? 0.05 : 0.38,
    iridescenceAmount: tonalMode === 'iridescent_chitin' ? 1.0 : 0.45,
    emissiveIntensity: isBiolumMode ? 1.15 : 0.35,
    translucency: isTranslucentMode ? 0.68 : 0.15,
    patternScale: 1.35,
    patternContrast: 0.85,
    canopyOpacity: 1,
    showRoots: false,
  };

  const { barkMaterial, foliageMaterial } = buildBotanicalMaterials(
    params,
    { ...CATALOG_QUALITY, textureQuality: 'high_1024' },
    { value: 0 },
    4
  );
  barkMaterial.dispose();

  // Esculpe una Shader Ball botánica orgánica (esfera principal con pliegues suaves +
  // corona de 5 pétalos/láminas curvas) con gradiente de vertexColors para que cada
  // shader tonal GLSL muestre al 100% su relieve, patrón, Fresnel, translucidez o brillo.
  const cMain = new THREE.Color(params.colorLeafMain);
  const cTip = new THREE.Color(params.colorLeafTip);
  const cFlower = new THREE.Color(params.colorFlower);
  const tmpC = new THREE.Color();

  const applyOrganicVertexColors = (geo: THREE.BufferGeometry, accentWeight = 0.0) => {
    const pos = geo.attributes.position;
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const minY = bb.min.y;
    const spanY = Math.max(1e-4, bb.max.y - minY);
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const yNorm = THREE.MathUtils.clamp((pos.getY(i) - minY) / spanY, 0, 1);
      tmpC.copy(cMain).lerp(cTip, Math.pow(yNorm, 0.85));
      if (accentWeight > 0) {
        tmpC.lerp(cFlower, accentWeight * (0.35 + 0.65 * yNorm));
      }
      cols[i * 3] = tmpC.r;
      cols[i * 3 + 1] = tmpC.g;
      cols[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  };

  const group = new THREE.Group();

  // 1. Esfera botánica central ligeramente acanalada (como un fruto/cáliz escultórico)
  const coreGeo = new THREE.SphereGeometry(1.15, 72, 48);
  const posAttr = coreGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ang = Math.atan2(z, x);
    const rXZ = Math.hypot(x, z);
    const flute = 1.0 + 0.065 * Math.sin(ang * 6.0 + y * 1.1) * Math.min(1, rXZ);
    posAttr.setXYZ(i, x * flute, y * 1.04, z * flute);
  }
  coreGeo.computeVertexNormals();
  applyOrganicVertexColors(coreGeo, 0.15);
  const coreMesh = new THREE.Mesh(coreGeo, foliageMaterial);
  coreMesh.position.y = 1.35;
  group.add(coreMesh);

  // 2. Corona de 5 láminas/pétalos botánicos envolviendo la base para ver bordes, translucidez y silueta
  for (let p = 0; p < 5; p++) {
    const ang = (p / 5) * Math.PI * 2;
    const petalGeo = new THREE.SphereGeometry(0.68, 36, 24);
    petalGeo.scale(0.82, 1.35, 0.22);
    petalGeo.computeVertexNormals();
    applyOrganicVertexColors(petalGeo, 0.55);
    const petalMesh = new THREE.Mesh(petalGeo, foliageMaterial);
    petalMesh.position.set(Math.cos(ang) * 1.12, 0.92, Math.sin(ang) * 1.12);
    petalMesh.rotation.order = 'YXZ';
    petalMesh.rotation.y = -ang + Math.PI * 0.5;
    petalMesh.rotation.x = 0.42;
    group.add(petalMesh);
  }

  return group;
}

function buildCatalogGroup(
  category: CatalogRenderCategory,
  id: string
): THREE.Group {
  if (category === 'tip') {
    return buildIsolatedTipPreviewGroup(id, {
      trunk: SUPPORT,
      main: '#79b86a',
      tip: '#b6dd8b',
      flower: '#d9a0bd',
      accent: '#7cc4d6',
    });
  }
  if (category === 'surface') {
    return buildIsolatedSurfacePreviewGroup(id as SurfaceElementType);
  }
  if (category === 'hanging') {
    return buildIsolatedHangingPreviewGroup(id as HangingElementType, {
      trunk: '#6e5642',
      main: '#5cb85c',
      tip: '#bef264',
      flower: '#e879a8',
      accent: '#38bdf8',
    });
  }
  if (category === 'basal') return buildBasalGroup(id);
  if (category === 'bark') return buildBarkGroup(id);
  if (category === 'tonal') return buildTonalGroup(id);
  return buildProceduralGroup(category, id);
}

function frameBox(
  camera: THREE.PerspectiveCamera,
  box: THREE.Box3,
  azimuthDeg: number,
  elevationDeg: number,
  zoom: number
): void {
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const span = Math.max(size.y, size.x, size.z);
  const radius = Math.max(0.22, span * 0.5);

  const fov = THREE.MathUtils.degToRad(camera.fov);
  const dist = (radius / Math.sin(fov * 0.5)) * 1.25 / Math.max(0.2, zoom);
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const el = THREE.MathUtils.degToRad(elevationDeg);

  camera.position.set(
    center.x + dist * Math.cos(el) * Math.sin(az),
    center.y + dist * Math.sin(el),
    center.z + dist * Math.cos(el) * Math.cos(az)
  );
  camera.lookAt(center);
  camera.updateMatrixWorld();
}

function drawTileLabel(
  ctx: CanvasRenderingContext2D,
  index: number,
  x: number,
  y: number
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 15, 24, 0.72)';
  ctx.fillRect(x + 14, y + 14, 176, 30);
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.38)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 14.5, y + 14.5, 176, 30);
  ctx.fillStyle = '#bfe3ff';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${index + 1} · ${ANGLE_LABELS[index]}`, x + 26, y + 29);
  ctx.restore();
}

function composeSheet(
  tiles: HTMLCanvasElement[],
  category: CatalogRenderCategory,
  id: string,
  label: string
): string {
  const sheet = document.createElement('canvas');
  sheet.width = SHEET;
  sheet.height = SHEET;
  const ctx = sheet.getContext('2d');
  if (!ctx) throw new Error('No 2D context for catalog sheet');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SHEET, SHEET);

  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * TILE;
    const y = Math.floor(i / 2) * TILE;
    if (tiles[i]) ctx.drawImage(tiles[i], x, y, TILE, TILE);
    drawTileLabel(ctx, i, x, y);
  }

  ctx.strokeStyle = 'rgba(170, 206, 240, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(TILE, 0);
  ctx.lineTo(TILE, SHEET);
  ctx.moveTo(0, TILE);
  ctx.lineTo(SHEET, TILE);
  ctx.stroke();

  // Footer band with the canonical ID used by the manifest.
  const footerH = 54;
  ctx.fillStyle = 'rgba(7, 13, 21, 0.86)';
  ctx.fillRect(0, SHEET - footerH, SHEET, footerH);
  ctx.strokeStyle = 'rgba(110, 231, 183, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, SHEET - footerH);
  ctx.lineTo(SHEET, SHEET - footerH);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6ee7b7';
  ctx.font = '700 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(id, 24, SHEET - footerH / 2);

  ctx.fillStyle = '#9fb4c8';
  ctx.font = '500 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${category.toUpperCase()} · ${label || id} · Arborea Parts Library`,
    SHEET - 24,
    SHEET - footerH / 2
  );
  ctx.textAlign = 'left';

  return sheet.toDataURL('image/png');
}

export interface CatalogSheetResult {
  dataUrl: string;
  width: number;
  height: number;
  category: CatalogRenderCategory;
  id: string;
}

/**
 * Renders one part as a 1024x1024 contact sheet with four angles:
 * frontal, 3/4 superior, cenital/lateral and close detail.
 */
export function renderCatalogSheet(
  category: CatalogRenderCategory,
  id: string,
  label = ''
): CatalogSheetResult {
  const { renderer, scene, camera, root } = getRig();

  while (root.children.length > 0) {
    root.remove(root.children[0]);
  }

  let group: THREE.Group | null = null;
  try {
    group = buildCatalogGroup(category, id);
    root.add(group);

    // Para copas y follaje basal, encuadra el órgano y no todo el tallo de soporte.
    const frameObject =
      category === 'canopy' || category === 'basal'
        ? group.getObjectByName('Foliage_And_Canopy') || group
        : group;

    const box = new THREE.Box3().setFromObject(frameObject);
    if (box.isEmpty()) {
      box.set(
        new THREE.Vector3(-0.5, 0, -0.5),
        new THREE.Vector3(0.5, 1, 0.5)
      );
    }

    const size = box.getSize(new THREE.Vector3());
    const detailBox = new THREE.Box3(
      new THREE.Vector3(
        box.min.x + size.x * 0.18,
        box.min.y + size.y * 0.28,
        box.min.z + size.z * 0.18
      ),
      new THREE.Vector3(
        box.max.x - size.x * 0.18,
        box.max.y,
        box.max.z - size.z * 0.18
      )
    );
    const lateralCategory =
      category === 'stem' || category === 'surface' || category === 'hanging';
    const thirdElevation = lateralCategory ? 12 : 62;
    const thirdZoom = lateralCategory ? 1 : 0.86;

    const angles: Array<[number, number, number, THREE.Box3]> = [
      [0, 8, 1, box],
      [42, 28, 1, box],
      [95, thirdElevation, thirdZoom, box],
      [-25, 12, 1.05, detailBox],
    ];

    const tiles: HTMLCanvasElement[] = [];
    for (const [az, el, zoom, targetBox] of angles) {
      frameBox(camera, targetBox, az, el, zoom);
      renderer.render(scene, camera);
      const tile = document.createElement('canvas');
      tile.width = TILE;
      tile.height = TILE;
      const tileCtx = tile.getContext('2d');
      if (tileCtx) {
        tileCtx.drawImage(renderer.domElement, 0, 0, TILE, TILE);
      }
      tiles.push(tile);
    }

    return {
      dataUrl: composeSheet(tiles, category, id, label),
      width: SHEET,
      height: SHEET,
      category,
      id,
    };
  } finally {
    if (group) {
      root.remove(group);
      disposeObject(group);
    }
  }
}

export function catalogFilename(
  category: CatalogRenderCategory,
  id: string
): string {
  return `${category}_${id}.png`;
}
