import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Layers, Palette, Sparkles, Sun, Eye, Maximize2, RotateCw,
  Sliders, Save, Download, Upload, Check, FolderOpen, ArrowLeft,
  SlidersHorizontal, RefreshCw, ZoomIn, ZoomOut, Image as ImageIcon,
  HelpCircle, Box, Flame, Droplets, Camera, Search, Globe, Trash2
} from 'lucide-react';
import { BarkType, CustomLeafDesign, LeafShaderStyle, TreeParams } from '../types/botany';
import { BARK_TYPE_META, CURATED_BARK_TYPES, SPECIES_CATALOG } from '../data/speciesCatalog';
import { LEAF_SHADER_META, LEAF_LIBRARY_PRESETS, DEFAULT_CUSTOM_LEAF_DESIGN } from '../data/leafLibrary';
import { buildCustomLeafGeometry, getCustomLeafTextures } from '../engine/customLeafBuilder';
import { loadSpeciesTextureManifest, getSpeciesPBRMaps } from '../engine/pbrTextureLoader';
import {
  getBarkTextures,
  getBarkCanvases,
  BarkPBRCanvases,
  ProceduralTextureSet,
  registerCustomBarkTextures
} from '../engine/proceduralTextures';
import { PBRMapEditorModal, PBRMapType } from './PBRMapEditorModal';
import { PhotoToPBRPackModal } from './PhotoToPBRPackModal';
import { CustomPBRMaterialPack } from '../engine/pbrTextureExtractor';
import {
  PRO_BARK_PRESETS,
  ProBarkPatternMode,
  ProBarkRecipe,
  generateRandomProBarkRecipe,
  loadProBarkRecipeFromRegistry,
  makeProBarkKey,
  saveProBarkRecipeToRegistry,
  synthesizeProBarkCanvases,
} from '../engine/proBarkSynthesizer';

interface Props {
  params: TreeParams;
  onUpdateParam: <K extends keyof TreeParams>(key: K, value: TreeParams[K]) => void;
  onCloseStudio: () => void;
  showTempNotice: (msg: string) => void;
}

export interface CustomSavedBarkShader {
  id: string;
  name: string;
  baseBarkType: BarkType;
  colorTrunk: string;
  colorSecondary: string;
  roughness: number;
  relief: number;
  patternScale: number;
  patternScaleX?: number;
  patternScaleY?: number;
  patternContrast: number;
  wetness: number;
  iridescence: number;
  emissive: number;
  hueShift: number;
  aoIntensity: number;
  maps?: {
    albedo: string;
    normal: string;
    roughness: string;
    displacement: string;
    ao: string;
  };
  timestamp: number;
}

type BarkShaderMeta = { id: string; name: string; kind: 'photo' | 'custom'; baseBarkType: BarkType };

function makeCanvasTexture(canvas: HTMLCanvasElement, isColor = false): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  if (isColor) texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function buildTextureSet(canvases: BarkPBRCanvases, repeat: number): ProceduralTextureSet {
  const textures: ProceduralTextureSet = {
    map: makeCanvasTexture(canvases.albedoCanvas, true),
    normalMap: makeCanvasTexture(canvases.normalCanvas),
    roughnessMap: makeCanvasTexture(canvases.roughnessCanvas),
    displacementMap: makeCanvasTexture(canvases.displacementCanvas),
    aoMap: makeCanvasTexture(canvases.aoCanvas),
  };
  Object.values(textures).forEach((texture) => {
    if (texture) texture.repeat.set(repeat, repeat);
  });
  return textures;
}

function createNeutralHeightCanvas(size = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo crear el mapa de altura neutro.');
  context.fillStyle = '#808080';
  context.fillRect(0, 0, size, size);
  return canvas;
}

function ensurePreviewUv2(geometry: THREE.BufferGeometry): void {
  if (geometry.attributes.uv2) return;
  const uv = geometry.attributes.uv;
  if (uv) {
    geometry.setAttribute('uv2', uv.clone());
    return;
  }
  const count = geometry.attributes.position?.count ?? 0;
  geometry.setAttribute('uv2', new THREE.Float32BufferAttribute(count * 2, 2));
}

function canvasFromDataUrl(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('No se pudo restaurar un mapa PBR guardado.'));
        return;
      }
      context.drawImage(image, 0, 0);
      resolve(canvas);
    };
    image.onerror = () => reject(new Error('No se pudo leer un mapa PBR guardado.'));
    image.src = dataUrl;
  });
}

const LOCAL_STORAGE_KEY = 'arborea_custom_bark_shaders_v1';

const CURATED_BARK_PRESET_DEFAULTS: Partial<
  Record<
    BarkType,
    {
      colorTrunk: string;
      colorSecondary: string;
      roughness: number;
      relief: number;
      patternScale: number;
    }
  >
> = {
  birch_lenticels: { colorTrunk: '#f1f5f9', colorSecondary: '#1e293b', roughness: 0.65, relief: 0.85, patternScale: 1.2 },
  amber_peeling_bark: { colorTrunk: '#9a3412', colorSecondary: '#ea580c', roughness: 0.38, relief: 0.90, patternScale: 1.3 },
  paperbark_melaleuca: { colorTrunk: '#e2e8f0', colorSecondary: '#38bdf8', roughness: 0.58, relief: 1.05, patternScale: 1.25 },
  exfoliating_plates: { colorTrunk: '#78716c', colorSecondary: '#ca8a04', roughness: 0.68, relief: 1.15, patternScale: 1.35 },
  bungeana_white_camouflage: { colorTrunk: '#d6d3d1', colorSecondary: '#65a30d', roughness: 0.62, relief: 1.00, patternScale: 1.4 },
  plated_conifer: { colorTrunk: '#573318', colorSecondary: '#291709', roughness: 0.88, relief: 1.35, patternScale: 1.5 },
  orange_fissure_pine: { colorTrunk: '#422006', colorSecondary: '#f97316', roughness: 0.82, relief: 1.45, patternScale: 1.4 },
  pinus_rugged_scales: { colorTrunk: '#51483c', colorSecondary: '#292521', roughness: 0.90, relief: 1.65, patternScale: 1.35 },
  deep_fissured: { colorTrunk: '#3b2518', colorSecondary: '#1c100a', roughness: 0.92, relief: 1.55, patternScale: 1.6 },
  ancient_crag_oak: { colorTrunk: '#44372c', colorSecondary: '#1e293b', roughness: 0.90, relief: 1.60, patternScale: 1.5 },
  stringybark_cedar: { colorTrunk: '#6e472e', colorSecondary: '#3d2414', roughness: 0.78, relief: 1.25, patternScale: 1.4 },
  twisted_juniper_fibers: { colorTrunk: '#5a3d28', colorSecondary: '#2d1c10', roughness: 0.80, relief: 1.30, patternScale: 1.5 },
  smooth_beech_lichen: { colorTrunk: '#8c8075', colorSecondary: '#eab308', roughness: 0.42, relief: 0.95, patternScale: 1.35 },
  lichen_crust_stone: { colorTrunk: '#52525b', colorSecondary: '#84cc16', roughness: 0.72, relief: 1.20, patternScale: 1.4 },
  eucalyptus_rainbow: { colorTrunk: '#22c55e', colorSecondary: '#f97316', roughness: 0.45, relief: 0.80, patternScale: 1.3 },
  mossy_deadwood: { colorTrunk: '#332920', colorSecondary: '#65a30d', roughness: 0.88, relief: 1.35, patternScale: 1.45 },
  ceiba_spiny_bark: { colorTrunk: '#4d7c0f', colorSecondary: '#3f6212', roughness: 0.65, relief: 1.40, patternScale: 1.2 },
  ficus_elephant_bark: { colorTrunk: '#69503c', colorSecondary: '#3d2c20', roughness: 0.72, relief: 1.2, patternScale: 1.1 },
  smooth_ash: { colorTrunk: '#a1a1aa', colorSecondary: '#71717a', roughness: 0.48, relief: 0.75, patternScale: 1.1 },
  palm_ringed_bark: { colorTrunk: '#785d47', colorSecondary: '#4a3525', roughness: 0.85, relief: 1.25, patternScale: 1.3 },
  bamboo_culm: { colorTrunk: '#84cc16', colorSecondary: '#65a30d', roughness: 0.32, relief: 0.65, patternScale: 1.0 },
  gnarled_olive_burl: { colorTrunk: '#51402f', colorSecondary: '#2f2418', roughness: 0.86, relief: 1.55, patternScale: 1.25 },
  cork_oak_quercus: { colorTrunk: '#755235', colorSecondary: '#4d311e', roughness: 0.94, relief: 1.8, patternScale: 1.3 },
  dragon_scales_cycad: { colorTrunk: '#4f4b37', colorSecondary: '#322d22', roughness: 0.82, relief: 1.45, patternScale: 1.3 },
  strangler_vine_lattice: { colorTrunk: '#4f3927', colorSecondary: '#2a1c12', roughness: 0.83, relief: 1.35, patternScale: 1.25 },
  armored_scale_bark: { colorTrunk: '#574636', colorSecondary: '#372a1e', roughness: 0.9, relief: 1.65, patternScale: 1.35 },
  braided_fibrous_bark: { colorTrunk: '#6f4a31', colorSecondary: '#402818', roughness: 0.8, relief: 1.4, patternScale: 1.3 },
  cactus_ribs: { colorTrunk: '#166534', colorSecondary: '#15803d', roughness: 0.52, relief: 1.50, patternScale: 1.2 },
  scifi_biolum_veins: { colorTrunk: '#0f172a', colorSecondary: '#38bdf8', roughness: 0.55, relief: 1.20, patternScale: 1.3 },
  volcanic_magma_crust: { colorTrunk: '#18181b', colorSecondary: '#ef4444', roughness: 0.92, relief: 1.65, patternScale: 1.5 },
};

function buildOrganicTrunkGeometry(): THREE.BufferGeometry {
  const geom = new THREE.CylinderGeometry(0.55, 0.72, 2.8, 128, 96, false);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const radius = Math.hypot(x, z);

    // Costillas longitudinales botÃ¡nicas suaves (fluting natural de corteza)
    const ribs =
      Math.sin(angle * 5.0 + y * 0.8) * 0.035 +
      Math.sin(angle * 9.0 - y * 1.5) * 0.018 +
      Math.cos(angle * 14.0 + y * 2.2) * 0.008;

    // Ensanchamiento basal suave tipo contrafuerte
    const flare = y < -0.8 ? Math.pow((-y - 0.8) / 0.6, 2.0) * 0.08 : 0;

    const newR = radius + ribs + flare;
    pos.setX(i, Math.cos(angle) * newR);
    pos.setZ(i, Math.sin(angle) * newR);
  }
  ensurePreviewUv2(geom);
  geom.computeVertexNormals();
  return geom;
}

function buildLeafCardPreviewGeometry(): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(2.2, 2.8, 64, 64);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const normY = (y + 1.4) / 2.8;
    const widthFactor = Math.sin(normY * Math.PI);
    const curvatureZ = -Math.pow(x / 1.1, 2.0) * 0.15 * widthFactor - (1.0 - normY) * 0.05;
    pos.setZ(i, z + curvatureZ);
  }
  ensurePreviewUv2(geom);
  geom.computeVertexNormals();
  return geom;
}

export const CustomBarkShaderStudio: React.FC<Props> = ({
  params,
  onUpdateParam,
  onCloseStudio,
  showTempNotice,
}) => {
  // Studio Target Mode: Bark/Trunk vs Leaf/Foliage Shader
  const [studioTarget, setStudioTarget] = useState<'BARK' | 'LEAF'>('BARK');
  const [selectedLeafShader, setSelectedLeafShader] = useState<LeafShaderStyle>(params.customLeaf?.shaderStyle || 'natural_matte');
  const [translucency, setTranslucency] = useState<number>(0.25);
  const [leafDesign, setLeafDesign] = useState<CustomLeafDesign>(() => {
    const match = LEAF_LIBRARY_PRESETS.find((p) => p.shaderStyle === selectedLeafShader) || LEAF_LIBRARY_PRESETS[0];
    return { ...match, shaderStyle: selectedLeafShader };
  });

  const updateLeafDesignParam = <K extends keyof CustomLeafDesign>(key: K, value: CustomLeafDesign[K]) => {
    setLeafDesign((prev) => ({ ...prev, [key]: value }));
  };

  // Active bark type
  const [selectedBark, setSelectedBark] = useState<BarkType>(params.barkType || 'birch_lenticels');
  
  // Material parameter sliders
  const [colorTrunk, setColorTrunk] = useState<string>(params.colorTrunk || '#5c3a21');
  const [colorSecondary, setColorSecondary] = useState<string>(params.colorAccent || '#38bdf8');
  const [roughness, setRoughness] = useState<number>(params.barkRoughness ?? 0.85);
  const [relief, setRelief] = useState<number>(params.barkNormalRelief ?? 1.0);
  const [patternScale, setPatternScale] = useState<number>(params.patternScale ?? 1.0);
  const [patternScaleX, setPatternScaleX] = useState<number>(params.patternScaleX ?? 1.0);
  const [patternScaleY, setPatternScaleY] = useState<number>(params.patternScaleY ?? 1.0);
  const [patternContrast, setPatternContrast] = useState<number>(params.patternContrast ?? 0.55);
  const [aoIntensity, setAoIntensity] = useState<number>(params.barkAOIntensity ?? 0.85);
  const [wetness, setWetness] = useState<number>(params.wetnessGloss ?? 0.15);
  const [iridescence, setIridescence] = useState<number>(params.iridescenceAmount ?? 0.0);
  const isInitialEmissiveBark = params.barkType === 'scifi_biolum_veins' || params.barkType === 'volcanic_magma_crust';
  const [emissive, setEmissive] = useState<number>(isInitialEmissiveBark ? (params.emissiveIntensity ?? 0.35) : 0.0);
  const [hueShift, setHueShift] = useState<number>(params.hueShift ?? 0);

  // Mesh view mode: Cylinder trunk piece vs Shader Sphere
  const [previewMeshType, setPreviewMeshType] = useState<'TRUNK' | 'SPHERE' | 'FLAT'>('TRUNK');

  // Right-panel tab: Standard PBR controls vs Pro Substance/Blender Procedural Node Generator
  const [rightInspectorTab, setRightInspectorTab] = useState<'PBR' | 'PRO_NODES'>(() =>
    String(params.barkType || '').startsWith('custom_pro_bark_') ? 'PRO_NODES' : 'PBR'
  );
  const [proRecipe, setProRecipe] = useState<ProBarkRecipe>(() => {
    const saved = loadProBarkRecipeFromRegistry(String(params.barkType || ''));
    return saved ? { ...saved.recipe } : { ...PRO_BARK_PRESETS[0].recipe };
  });
  const [isSynthesizingPro, setIsSynthesizingPro] = useState(false);
  const [proPreviewRes, setProPreviewRes] = useState<128 | 512>(512);
  const proLiveMountRef = useRef(false);

  const updateProRecipe = <K extends keyof ProBarkRecipe>(key: K, value: ProBarkRecipe[K]) => {
    setProRecipe((prev) => ({ ...prev, [key]: value }));
  };

  const handleSynthesizeProBark = (
    recipeOverride?: ProBarkRecipe,
    presetLabel?: string,
    resolution: 128 | 512 = 512,
    silent = false
  ) => {
    const activeRecipe = recipeOverride ?? proRecipe;
    if (!silent) setIsSynthesizingPro(true);
    try {
      const newCanvases = synthesizeProBarkCanvases(activeRecipe, resolution);
      const customKey = makeProBarkKey(activeRecipe);
      const resolvedLabel =
        presetLabel ||
        loadProBarkRecipeFromRegistry(customKey)?.label ||
        `Pro Bark (${activeRecipe.patternMode} #${Math.round(activeRecipe.seed)})`;
      const pbrTexSet = buildTextureSet(newCanvases, Math.max(0.5, patternScale));
      registerCustomBarkTextures(customKey, pbrTexSet, newCanvases);
      saveProBarkRecipeToRegistry(customKey, activeRecipe, resolvedLabel);
      setCanvases(newCanvases);
      setMapThumbnails({
        albedo: newCanvases.albedoCanvas.toDataURL(),
        normal: newCanvases.normalCanvas.toDataURL(),
        roughness: newCanvases.roughnessCanvas.toDataURL(),
        displacement: newCanvases.displacementCanvas.toDataURL(),
        ao: newCanvases.aoCanvas.toDataURL(),
      });
      setCustomPbrSet(pbrTexSet);
      setCustomPackMeta({
        id: customKey,
        name: resolvedLabel,
        kind: 'custom',
        baseBarkType: 'tule_ancient_cypress',
      });
      setSelectedBark(customKey as BarkType);
      setColorTrunk('#ffffff');
      setEmissive(0);
      setRoughness(0.88);
      setRelief(1.15);
      setProPreviewRes(resolution);
      if (!silent) {
        showTempNotice(`âœ¨ Shader Pro sintetizado en Alta Res (${resolution}px, 5 mapas PBR)`);
      }
    } finally {
      if (!silent) setIsSynthesizingPro(false);
    }
  };

  const handleGenerateRandomProBark = () => {
    const { recipe: rndRecipe, label: rndLabel } = generateRandomProBarkRecipe();
    proLiveMountRef.current = false;
    setRightInspectorTab('PRO_NODES');
    setProRecipe(rndRecipe);
    handleSynthesizeProBark(rndRecipe, rndLabel, 512, false);
  };

  // Load initial Pro Bark recipe in 512px when Studio opens with an active custom_pro_bark_* shader
  useEffect(() => {
    const activeKey = String(params.barkType || '');
    if (!activeKey.startsWith('custom_pro_bark_')) return;
    const saved = loadProBarkRecipeFromRegistry(activeKey);
    if (!saved) return;
    handleSynthesizeProBark(saved.recipe, saved.label, 512, true);
    if (params.barkRoughness !== undefined) setRoughness(params.barkRoughness);
    if (params.barkNormalRelief !== undefined) setRelief(params.barkNormalRelief);
    if (params.patternScale !== undefined) setPatternScale(params.patternScale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live low-res (128px) preview in real time while adjusting any Pro Node slider/color
  useEffect(() => {
    if (rightInspectorTab !== 'PRO_NODES') return;
    if (!proLiveMountRef.current) {
      proLiveMountRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      handleSynthesizeProBark(proRecipe, undefined, 128, true);
    }, 90);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proRecipe, rightInspectorTab]);

  // Canvases of current PBR maps for inspection & editing
  const [canvases, setCanvases] = useState<BarkPBRCanvases | null>(null);
  const [mapThumbnails, setMapThumbnails] = useState<{
    albedo: string;
    normal: string;
    roughness: string;
    displacement: string;
    ao: string;
  }>({ albedo: '', normal: '', roughness: '', displacement: '', ao: '' });
  const [activeEditingMap, setActiveEditingMap] = useState<PBRMapType | null>(null);
  const [showPhotoPBRModal, setShowPhotoPBRModal] = useState(false);
  const [customPbrSet, setCustomPbrSet] = useState<ProceduralTextureSet | null>(null);
  const [customPackMeta, setCustomPackMeta] = useState<BarkShaderMeta | null>(null);

  // Real downloaded species textures browser
  const [libraryTab, setLibraryTab] = useState<'presets' | 'real_species'>('real_species');
  const [realSpeciesSearch, setRealSpeciesSearch] = useState('');
  const [realSpeciesList, setRealSpeciesList] = useState<Array<{ id: string; name: string; scientificName: string; barkUrl: string }>>([]);
  const [loadingRealSpeciesId, setLoadingRealSpeciesId] = useState<string | null>(null);
  const [hiddenRealTextureIds, setHiddenRealTextureIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('arborea_hidden_real_bark_textures_v1');
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });

  const handleHideRealTexture = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHiddenRealTextureIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem('arborea_hidden_real_bark_textures_v1', JSON.stringify(next));
      } catch (_) {}
      return next;
    });
    if (customPackMeta?.id === `species_${id}`) {
      showTempNotice('Textura oculta de la biblioteca. Puedes restaurarla desde el contador de ocultas.');
    }
  };

  const handleRestoreHiddenRealTextures = () => {
    setHiddenRealTextureIds([]);
    try {
      localStorage.removeItem('arborea_hidden_real_bark_textures_v1');
    } catch (_) {}
    showTempNotice('Texturas reales ocultas restauradas en la biblioteca.');
  };

  useEffect(() => {
    let alive = true;
    loadSpeciesTextureManifest().then((manifest) => {
      if (!alive || !manifest) return;
      const catalogMap = new Map(SPECIES_CATALOG.map((s) => [s.id, s]));
      const list: Array<{ id: string; name: string; scientificName: string; barkUrl: string }> = [];
      for (const [id, entry] of Object.entries(manifest)) {
        if (!entry?.bark) continue;
        const sp = catalogMap.get(id);
        list.push({
          id,
          name: sp?.name || entry.name || id.replace(/_/g, ' '),
          scientificName: entry.scientificName || sp?.scientificName || '',
          barkUrl: entry.bark,
        });
      }
      list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      setRealSpeciesList(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const filteredRealSpecies = useMemo(() => {
    const q = realSpeciesSearch.trim().toLowerCase();
    const hidden = new Set(hiddenRealTextureIds);
    return realSpeciesList.filter((item) => {
      if (hidden.has(item.id)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.scientificName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [realSpeciesList, realSpeciesSearch, hiddenRealTextureIds]);

  // Saved custom shaders list
  const [savedShaders, setSavedShaders] = useState<CustomSavedBarkShader[]>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [newShaderName, setNewShaderName] = useState('');

  // 3D Viewport container
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const trunkMeshRef = useRef<THREE.Mesh | null>(null);
  const currentMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);

  // Refresh PBR canvases when procedural bark type or colors change
  useEffect(() => {
    if (customPbrSet) return;
    if (studioTarget === 'LEAF') {
      const leafTex = getCustomLeafTextures(leafDesign, 4);
      const neutralHeight = createNeutralHeightCanvas(256);
      const neutralAo = (() => {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        if (ctx) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 256, 256); }
        return c;
      })();
      const leafCanvases: BarkPBRCanvases = {
        albedoCanvas: leafTex.map.image as HTMLCanvasElement,
        normalCanvas: leafTex.normalMap.image as HTMLCanvasElement,
        roughnessCanvas: leafTex.roughnessMap.image as HTMLCanvasElement,
        displacementCanvas: neutralHeight,
        aoCanvas: neutralAo,
      };
      setCanvases({ ...leafCanvases });
      try {
        setMapThumbnails({
          albedo: leafCanvases.albedoCanvas.toDataURL(),
          normal: leafCanvases.normalCanvas.toDataURL(),
          roughness: leafCanvases.roughnessCanvas.toDataURL(),
          displacement: leafCanvases.displacementCanvas.toDataURL(),
          ao: leafCanvases.aoCanvas.toDataURL(),
        });
      } catch (e) {
        console.warn('Could not generate leaf canvas dataURLs:', e);
      }
      return;
    }
    const pbrCanvases = getBarkCanvases(selectedBark, 'med_512', colorTrunk, colorSecondary);
    setCanvases({ ...pbrCanvases });

    try {
      setMapThumbnails({
        albedo: pbrCanvases.albedoCanvas.toDataURL(),
        normal: pbrCanvases.normalCanvas.toDataURL(),
        roughness: pbrCanvases.roughnessCanvas.toDataURL(),
        displacement: pbrCanvases.displacementCanvas.toDataURL(),
        ao: pbrCanvases.aoCanvas.toDataURL(),
      });
    } catch (e) {
      console.warn('Could not generate canvas dataURLs:', e);
    }
  }, [selectedBark, colorTrunk, colorSecondary, customPbrSet, studioTarget, leafDesign]);

  // Setup Three.js scene for the 3D Trunk Chunk
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a1017');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 1.2, 4.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    // Studio Lighting
    const hemiLight = new THREE.HemisphereLight('#f8fafc', '#1e293b', 0.85);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#ffffff', 2.2);
    dirLight.position.set(3, 5, 4);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight('#f8fafc', 0.85);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    // Initial Mesh: Trunk Cylinder with organic taper & radial segments
    const geom = buildOrganicTrunkGeometry();
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.85,
      metalness: 0.02,
    });
    currentMaterialRef.current = mat;

    const mesh = new THREE.Mesh(geom, mat);
    scene.add(mesh);
    trunkMeshRef.current = mesh;

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animId);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update geometry when preview mesh type changes
  useEffect(() => {
    if (!trunkMeshRef.current) return;
    const mesh = trunkMeshRef.current;
    mesh.geometry.dispose();

    if (studioTarget === 'LEAF' && previewMeshType === 'TRUNK') {
      // Hoja 3D real con nervadura y UV mapeados
      mesh.geometry = buildCustomLeafGeometry(leafDesign, 2.2, 'high', undefined, 1.0, leafDesign.archBend);
      mesh.rotation.set(0, 0, 0);
    } else if (studioTarget === 'LEAF' && previewMeshType === 'FLAT') {
      mesh.geometry = buildLeafCardPreviewGeometry();
      mesh.rotation.set(0, 0, 0);
    } else if (previewMeshType === 'TRUNK') {
      mesh.geometry = buildOrganicTrunkGeometry();
      mesh.rotation.set(0, 0, 0);
    } else if (previewMeshType === 'SPHERE') {
      mesh.geometry = new THREE.SphereGeometry(1.25, 96, 64);
      mesh.rotation.set(0, 0, 0);
    } else {
      mesh.geometry = new THREE.PlaneGeometry(2.4, 2.4, 96, 96);
      mesh.rotation.set(0, 0, 0);
    }
    ensurePreviewUv2(mesh.geometry);
    mesh.geometry.computeVertexNormals();
  }, [previewMeshType, studioTarget, leafDesign]);

  // Update Live 3D Material whenever any PBR shader parameter changes
  useEffect(() => {
    if (!currentMaterialRef.current) return;
    const mat = currentMaterialRef.current;

    // Modo hoja: usa texturas PBR foliares reales (albedo/nervadura + normal + roughness)
    if (studioTarget === 'LEAF') {
      const leafTex = getCustomLeafTextures(leafDesign, 4);
      mat.color.set('#ffffff');
      mat.map = leafTex.map;
      mat.normalMap = leafTex.normalMap;
      mat.roughnessMap = leafTex.roughnessMap;
      mat.aoMap = null;
      mat.aoMapIntensity = 0;
      mat.displacementMap = null;
      mat.displacementScale = 0;
      mat.displacementBias = 0;
      const gloss = leafDesign.glossiness ?? 0.25;
      mat.roughness = THREE.MathUtils.clamp(1 - gloss, 0.06, 0.95);
      mat.metalness = 0.02;
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
      mat.normalScale.set(1.1 * Math.max(0.2, relief), 1.1 * Math.max(0.2, relief));
      mat.side = THREE.DoubleSide;
      mat.needsUpdate = true;
      return;
    }

    let activeTex = customPbrSet;
    if (!activeTex) {
      activeTex = getBarkTextures(selectedBark, 'high_1024', 4, colorTrunk, colorSecondary);
    }

    // Aplicar tinte bot?nico de corteza seleccionado
    mat.color.set(colorTrunk);
    mat.map = activeTex.map;
    mat.normalMap = activeTex.normalMap;
    mat.roughnessMap = activeTex.roughnessMap;
    mat.aoMap = activeTex.aoMap || null;
    mat.aoMapIntensity = aoIntensity;
    mat.side = THREE.DoubleSide;

    const repeatX = patternScale * patternScaleX;
    const repeatY = patternScale * patternScaleY * (previewMeshType === 'TRUNK' ? 1.5 : 1);
    if (activeTex.map) {
      activeTex.map.repeat.set(repeatX, repeatY);
      activeTex.map.needsUpdate = true;
    }
    if (activeTex.normalMap) {
      activeTex.normalMap.repeat.set(repeatX, repeatY);
      activeTex.normalMap.needsUpdate = true;
      mat.normalScale.set(2.2 * relief, 2.2 * relief);
    }
    if (activeTex.roughnessMap) {
      activeTex.roughnessMap.repeat.set(repeatX, repeatY);
      activeTex.roughnessMap.needsUpdate = true;
    }
    if (activeTex.aoMap) {
      activeTex.aoMap.repeat.set(repeatX, repeatY);
      activeTex.aoMap.needsUpdate = true;
    }
    // Desplazamiento 3D real de vÃ©rtices para corteza fÃ­sica tÃ¡ctil
    if (activeTex.displacementMap) {
      activeTex.displacementMap.repeat.set(repeatX, repeatY);
      activeTex.displacementMap.needsUpdate = true;
      mat.displacementMap = activeTex.displacementMap;
      mat.displacementScale = 0.045 * relief;
      mat.displacementBias = -0.022 * relief;
    } else {
      mat.displacementMap = null;
    }

    mat.roughness = roughness;
    mat.metalness = iridescence > 0 ? iridescence * 0.4 : 0.02;

    if (emissive > 0) {
      mat.emissive = new THREE.Color(colorSecondary);
      mat.emissiveIntensity = emissive;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }

    mat.needsUpdate = true;
  }, [customPbrSet, selectedBark, colorTrunk, colorSecondary, roughness, relief, patternScale, patternScaleX, patternScaleY, patternContrast, wetness, iridescence, emissive, hueShift, aoIntensity, previewMeshType, studioTarget, leafDesign]);

  // Apply shader directly to the botanical model
  const handleApplyToWholeTree = () => {
    if (studioTarget === 'LEAF') {
      const nextLeaf: CustomLeafDesign = {
        ...leafDesign,
        shaderStyle: selectedLeafShader,
        colorBase: leafDesign.colorBase || colorTrunk,
        colorTip: leafDesign.colorTip || colorSecondary,
        colorVein: leafDesign.colorVein || leafDesign.colorTip || colorSecondary,
        glossiness: leafDesign.glossiness ?? (1 - roughness),
        translucency: leafDesign.translucency ?? translucency,
      };
      onUpdateParam('colorLeafMain', nextLeaf.colorBase);
      onUpdateParam('colorLeafTip', nextLeaf.colorTip);
      onUpdateParam('customLeaf', nextLeaf);
      onUpdateParam('barkNormalRelief', relief);
      showTempNotice(`Shader de Hoja "${LEAF_SHADER_META[selectedLeafShader]?.label || selectedLeafShader}" aplicado a todo el esp?cimen`);
      return;
    }
    const effectiveBark = customPackMeta
      ? ((customPackMeta.id.startsWith('custom_')
          ? customPackMeta.id
          : `custom_photo_${customPackMeta.id}`) as BarkType)
      : selectedBark;
    onUpdateParam('barkType', effectiveBark);
    onUpdateParam('colorTrunk', colorTrunk);
    onUpdateParam('colorAccent', colorSecondary);
    onUpdateParam('barkRoughness', roughness);
    onUpdateParam('barkNormalRelief', relief);
    onUpdateParam('barkAOIntensity', aoIntensity);
    onUpdateParam('patternScale', patternScale);
    onUpdateParam('patternContrast', patternContrast);
    onUpdateParam('wetnessGloss', wetness);
    onUpdateParam('iridescenceAmount', iridescence);
    onUpdateParam('emissiveIntensity', emissive);
    onUpdateParam('hueShift', hueShift);
    onUpdateParam('patternScaleX', patternScaleX);
    onUpdateParam('patternScaleY', patternScaleY);

    showTempNotice(`Shader "${customPackMeta?.name || BARK_TYPE_META[selectedBark]?.label || selectedBark}" aplicado a todo el espÃ©cimen`);
  };

  // Save customized shader to local library
  
  const handleSelectCuratedBark = (bKey: BarkType) => {
    setCustomPbrSet(null);
    setCustomPackMeta(null);
    setSelectedBark(bKey);
    setAoIntensity(0.85);
    setEmissive(bKey === 'scifi_biolum_veins' || bKey === 'volcanic_magma_crust' ? 0.65 : 0);
    setPatternScaleX(1);
    setPatternScaleY(1);

    const d = CURATED_BARK_PRESET_DEFAULTS[bKey];
    if (d) {
      setColorTrunk(d.colorTrunk);
      setColorSecondary(d.colorSecondary);
      setRoughness(d.roughness);
      setRelief(d.relief);
      setPatternScale(d.patternScale);
    }
  };

  const handleSelectRealSpeciesBark = async (item: { id: string; name: string; scientificName: string; barkUrl: string }) => {
    setLoadingRealSpeciesId(item.id);
    try {
      const maps = await getSpeciesPBRMaps(item.id, 'bark', {
        normalStrength: 2.6,
        makeSeamless: true,
      });
      if (!maps) {
        showTempNotice(`No se pudo cargar la textura real de "${item.name}"`);
        return;
      }
      const albC = maps.map.image as HTMLCanvasElement;
      const normC = maps.normalMap.image as HTMLCanvasElement;
      const roughC = maps.roughnessMap.image as HTMLCanvasElement;
      const aoC = maps.aoMap.image as HTMLCanvasElement;
      const heightC = createNeutralHeightCanvas(albC.width);

      const newCanvases: BarkPBRCanvases = {
        albedoCanvas: albC,
        normalCanvas: normC,
        roughnessCanvas: roughC,
        displacementCanvas: heightC,
        aoCanvas: aoC,
      };

      const customKey = `custom_photo_species_${item.id}`;
      const pbrTexSet: ProceduralTextureSet = {
        map: maps.map as THREE.CanvasTexture,
        normalMap: maps.normalMap,
        roughnessMap: maps.roughnessMap,
        displacementMap: null,
        aoMap: maps.aoMap,
      };

      registerCustomBarkTextures(customKey, pbrTexSet, newCanvases);
      setCanvases(newCanvases);
      setMapThumbnails({
        albedo: albC.toDataURL(),
        normal: normC.toDataURL(),
        roughness: roughC.toDataURL(),
        displacement: heightC.toDataURL(),
        ao: aoC.toDataURL(),
      });
      setCustomPbrSet(pbrTexSet);
      setCustomPackMeta({
        id: `species_${item.id}`,
        name: item.name,
        kind: 'photo',
        baseBarkType: params.barkType,
      });
      setSelectedBark(customKey as BarkType);
      setColorTrunk('#ffffff');
      setEmissive(0);
      setRoughness(0.86);
      setRelief(1.15);
      showTempNotice(`Textura real de "${item.name}" cargada (4 mapas PBR; altura neutra)`);
    } finally {
      setLoadingRealSpeciesId(null);
    }
  };

  const handleSaveToLibrary = () => {
    const name = newShaderName.trim() || `Shader ${BARK_TYPE_META[selectedBark]?.label.split('.')[1]?.trim() || 'Corteza'}`;
    const newEntry: CustomSavedBarkShader = {
      id: 'shader_' + Date.now().toString(36),
      name,
      colorTrunk,
      colorSecondary,
      roughness,
      relief,
      patternScale,
      patternScaleX,
      patternScaleY,
      patternContrast,
      wetness,
      iridescence,
      emissive,
      hueShift,
      aoIntensity,
      baseBarkType: customPackMeta?.baseBarkType || selectedBark,
      maps: canvases
        ? {
            albedo: canvases.albedoCanvas.toDataURL(),
            normal: canvases.normalCanvas.toDataURL(),
            roughness: canvases.roughnessCanvas.toDataURL(),
            displacement: canvases.displacementCanvas.toDataURL(),
            ao: canvases.aoCanvas.toDataURL(),
          }
        : undefined,
      timestamp: Date.now(),
    };

    const updated = [newEntry, ...savedShaders];
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      showTempNotice('No se pudo guardar el shader; el almacenamiento local estÃ¡ lleno o no disponible.');
      return;
    }
    setSavedShaders(updated);
    setNewShaderName('');
    showTempNotice(`Shader "${name}" guardado en tu biblioteca local`);
  };

  const handleLoadSavedShader = async (entry: CustomSavedBarkShader) => {
    setColorTrunk(entry.colorTrunk);
    setColorSecondary(entry.colorSecondary);
    setRoughness(entry.roughness);
    setRelief(entry.relief);
    setPatternScale(entry.patternScale);
    setPatternScaleX(entry.patternScaleX ?? 1);
    setPatternScaleY(entry.patternScaleY ?? 1);
    setPatternContrast(entry.patternContrast);
    setWetness(entry.wetness);
    setIridescence(entry.iridescence);
    setEmissive(entry.emissive);
    setHueShift(entry.hueShift);
    setAoIntensity(entry.aoIntensity ?? 0.85);
    setCustomPackMeta(null);
    setCustomPbrSet(null);
    setSelectedBark(entry.baseBarkType);

    if (entry.maps) {
      try {
        const [albedoCanvas, normalCanvas, roughnessCanvas, displacementCanvas, aoCanvas] =
          await Promise.all([
            canvasFromDataUrl(entry.maps.albedo),
            canvasFromDataUrl(entry.maps.normal),
            canvasFromDataUrl(entry.maps.roughness),
            canvasFromDataUrl(entry.maps.displacement),
            canvasFromDataUrl(entry.maps.ao),
          ]);
        const restoredCanvases: BarkPBRCanvases = {
          albedoCanvas,
          normalCanvas,
          roughnessCanvas,
          displacementCanvas,
          aoCanvas,
        };
        const restoredMeta: BarkShaderMeta = {
          id: `saved_${entry.id}`,
          name: entry.name,
          kind: 'custom',
          baseBarkType: entry.baseBarkType,
        };
        const customKey = `custom_photo_${restoredMeta.id}`;
        const restoredSet = buildTextureSet(restoredCanvases, entry.patternScale);
        registerCustomBarkTextures(customKey, restoredSet, restoredCanvases);
        setCanvases(restoredCanvases);
        setMapThumbnails({
          albedo: albedoCanvas.toDataURL(),
          normal: normalCanvas.toDataURL(),
          roughness: roughnessCanvas.toDataURL(),
          displacement: displacementCanvas.toDataURL(),
          ao: aoCanvas.toDataURL(),
        });
        setCustomPackMeta(restoredMeta);
        setCustomPbrSet(restoredSet);
        setSelectedBark(customKey as BarkType);
      } catch {
        showTempNotice(`No se pudieron restaurar los mapas PBR de "${entry.name}"`);
        return;
      }
    }
    showTempNotice(`Shader "${entry.name}" cargado en el estudio`);
  };

  const handleSelectLeafShader = (lKey: LeafShaderStyle) => {
    setSelectedLeafShader(lKey);
    const meta = LEAF_SHADER_META[lKey];
    const presetMatch = LEAF_LIBRARY_PRESETS.find((p) => p.shaderStyle === lKey) || LEAF_LIBRARY_PRESETS[0];
    if (presetMatch) {
      setLeafDesign({ ...presetMatch, shaderStyle: lKey });
      setColorTrunk(presetMatch.colorBase || '#22c55e');
      setColorSecondary(presetMatch.colorTip || '#86efac');
      setRoughness(presetMatch.glossiness ?? meta?.defaultGloss ?? 0.35);
      setTranslucency(presetMatch.translucency ?? meta?.defaultTranslucency ?? 0.2);
    }
  };

  const handleDeleteSavedShader = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedShaders.filter((s) => s.id !== id);
    setSavedShaders(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    } catch (_) {}
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#070c14] text-slate-100 overflow-hidden relative animate-fadeIn">
      {/* Top Header Bar */}
      <header className="h-12 border-b border-slate-800 bg-[#0c1420] px-4 flex items-center justify-between gap-3 z-10 shrink-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onCloseStudio}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
            <span>Volver al ?rbol</span>
          </button>
          <div className="h-4 w-px bg-slate-700 shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base shrink-0">??</span>
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-slate-100 flex items-center gap-2 min-w-0">
                <span className="truncate">Estudio Avanzado de Shaders & Texturas PBR</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40 shrink-0 whitespace-nowrap">
                  PBR Material Lab
                </span>
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                Inspecciona y edita cada mapa (Albedo, Normal, Roughness, Displacement) sobre un trozo de tronco en 3D
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleApplyToWholeTree}
            className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20 transition-all whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Aplicar a Todo el Esp?cimen</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Studio Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Column: Shader Library & Presets */}
        <div className="w-80 border-r border-slate-800/90 bg-[#0a111a] flex flex-col shrink-0 overflow-hidden">
          {/* Target Mode Toggle */}
          <div className="p-2 border-b border-slate-800 bg-[#0b131d] flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setStudioTarget('BARK');
                setPreviewMeshType('TRUNK');
              }}
              className={`flex-1 py-1 px-2 rounded text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                studioTarget === 'BARK'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-slate-800/70 text-slate-400 hover:text-white'
              }`}
            >
              <span>?? Corteza</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioTarget('LEAF');
                setPreviewMeshType('TRUNK');
                setCustomPbrSet(null);
                const defKey: LeafShaderStyle = (selectedLeafShader || 'natural_matte') as LeafShaderStyle;
                handleSelectLeafShader(defKey);
              }}
              className={`flex-1 py-1 px-2 rounded text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                studioTarget === 'LEAF'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-slate-800/70 text-slate-400 hover:text-white'
              }`}
            >
              <span>?? Hojas</span>
            </button>
          </div>

          {studioTarget === 'LEAF' ? (
            <>
              <div className="p-2.5 border-b border-slate-800 bg-[#0e1622] flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
                  Biblioteca de Hojas y Shaders
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {Object.keys(LEAF_SHADER_META).length} estilos
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                {(Object.keys(LEAF_SHADER_META) as LeafShaderStyle[]).map((lKey) => {
                  const meta = LEAF_SHADER_META[lKey];
                  const isSelected = selectedLeafShader === lKey;
                  return (
                    <button
                      key={lKey}
                      type="button"
                      onClick={() => handleSelectLeafShader(lKey)}
                      className={`w-full text-left p-2 rounded-xl border text-xs transition-all cursor-pointer flex items-center gap-2.5 ${
                        isSelected
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100 shadow-sm'
                          : 'bg-[#101926] border-slate-800/80 text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      <span className="text-2xl w-9 h-9 rounded-lg bg-slate-900 flex items-center justify-center border border-slate-700 shrink-0">
                        {meta.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[11.5px] leading-tight truncate">
                          {meta.label}
                        </div>
                        <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                          {meta.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
          <div className="p-2.5 border-b border-slate-800 bg-[#0e1622] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
                Biblioteca de Cortezas
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {libraryTab === 'real_species' ? `${filteredRealSpecies.length} reales` : `${CURATED_BARK_TYPES.length} presets`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 bg-[#080d14] p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setLibraryTab('real_species')}
                className={`py-1 px-2 rounded-md text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  libraryTab === 'real_species'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Globe className="w-3 h-3" />
                <span>Reales ({realSpeciesList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setLibraryTab('presets')}
                className={`py-1 px-2 rounded-md text-[10.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  libraryTab === 'presets'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Presets ({CURATED_BARK_TYPES.length})</span>
              </button>
            </div>
            {libraryTab === 'real_species' && (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={realSpeciesSearch}
                    onChange={(e) => setRealSpeciesSearch(e.target.value)}
                  placeholder="Buscar especie real o nombre cientÃ­fico..."
                  className="w-full bg-[#090f17] border border-slate-700 rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-500 outline-none focus:border-emerald-400"
                />
                </div>
                {hiddenRealTextureIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreHiddenRealTextures}
                    className="w-full px-2 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-[10px] text-amber-200 cursor-pointer transition-colors"
                  >
                    Restaurar ocultas ({hiddenRealTextureIds.length})
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
            {libraryTab === 'real_species' ? (
              filteredRealSpecies.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  {realSpeciesList.length === 0
                    ? 'Cargando catÃ¡logo de cortezas reales (/textures/manifest.json)...'
                    : 'No hay especies que coincidan con la bÃºsqueda.'}
                </div>
              ) : (
                filteredRealSpecies.map((item) => {
                  const isSelected = customPackMeta?.id === `species_${item.id}`;
                  const isLoading = loadingRealSpeciesId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`group w-full rounded-xl border text-xs transition-all flex items-center gap-2.5 ${
                        isSelected
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100 shadow-sm'
                          : 'bg-[#101926] border-slate-800/80 text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectRealSpeciesBark(item)}
                        className="flex-1 min-w-0 text-left p-1.5 flex items-center gap-2.5 cursor-pointer"
                        title={`Usar textura real de ${item.name}`}
                      >
                        <img
                          src={item.barkUrl}
                          alt={item.name}
                          loading="lazy"
                          className="w-11 h-11 rounded-lg object-cover border border-slate-700/80 shrink-0 bg-slate-900"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[11.5px] leading-tight line-clamp-1">
                            {item.name}
                          </div>
                          <div className="text-[10px] italic text-slate-400 line-clamp-1">
                            {item.scientificName}
                          </div>
                          <div className="text-[9px] font-mono text-emerald-400/90 mt-0.5">
                            {isLoading ? 'Generando 4 mapas PBR...' : 'Foto Real .WebP â†’ PBR'}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleHideRealTexture(item.id, e)}
                        className="mr-1.5 p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 opacity-70 group-hover:opacity-100 transition-all cursor-pointer shrink-0"
                        title="Ocultar esta textura de la biblioteca"
                        aria-label={`Ocultar textura ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )
            ) : (
              <>
            {CURATED_BARK_TYPES.map((bKey) => {
              const meta = BARK_TYPE_META[bKey];
              const isSelected = selectedBark === bKey;
              return (
                <button
                  key={bKey}
                  type="button"
                  onClick={() => handleSelectCuratedBark(bKey)}
                  className={`w-full text-left p-2 rounded-xl border text-xs transition-all cursor-pointer flex flex-col gap-0.5 ${
                    isSelected
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-sm'
                      : 'bg-[#101926] border-slate-800/80 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <span className="font-semibold line-clamp-1">{meta?.label || bKey}</span>
                  <span className="text-[10px] text-slate-400">{meta?.group || 'Corteza PBR'}</span>
                </button>
              );
            })}

              </>
            )}

            {/* Custom Saved Shaders Section */}
            {savedShaders.length > 0 && (
              <div className="pt-3 border-t border-slate-800/80 mt-2">
                <span className="text-[11px] font-bold text-fuchsia-300 px-1 mb-1 block uppercase tracking-wider">
                  Mis Shaders Creados ({savedShaders.length})
                </span>
                <div className="space-y-1">
                  {savedShaders.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleLoadSavedShader(item)}
                      className="group p-2 rounded-xl bg-[#131722] border border-fuchsia-500/30 hover:border-fuchsia-400 flex items-center justify-between text-xs cursor-pointer"
                    >
                      <div>
                        <div className="font-semibold text-fuchsia-200">{item.name}</div>
                        <div className="text-[10px] text-slate-400">{item.baseBarkType}</div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSavedShader(item.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 rounded cursor-pointer transition-opacity"
                      >
                        âœ•
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          </>
          )}

          {/* Save New Shader Bar */}
          <div className="p-2.5 border-t border-slate-800 bg-[#0e1622] space-y-1.5">
            <span className="text-[10px] text-slate-400 block">Guardar Shader Personalizado</span>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Nombre del shader..."
                value={newShaderName}
                onChange={(e) => setNewShaderName(e.target.value)}
                className="flex-1 bg-[#090f17] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={handleSaveToLibrary}
                className="px-2.5 py-1 rounded bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3 h-3" />
                <span>Guardar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Center Column: Interactive 3D Trunk Chunk Viewport */}
        <div className="flex-1 flex flex-col relative overflow-hidden bg-[#0a1017]">
          {/* Top Controls Overlay on 3D Viewport */}
          <div className="absolute top-3 left-3 z-10 flex items-center gap-2 bg-[#090f17]/85 backdrop-blur-md border border-slate-800 rounded-xl p-1 shadow-xl">
            <button
              type="button"
              onClick={() => setPreviewMeshType('TRUNK')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                previewMeshType === 'TRUNK'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {studioTarget === 'LEAF' ? 'ðŸƒ Hoja Realista' : 'ðŸªµ Tronco Cilindro'}
            </button>
            <button
              type="button"
              onClick={() => setPreviewMeshType('SPHERE')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                previewMeshType === 'SPHERE'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ðŸ”® Esfera Shader Ball
            </button>
            <button
              type="button"
              onClick={() => setPreviewMeshType('FLAT')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                previewMeshType === 'FLAT'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ðŸ“ Plano 2D
            </button>
          </div>

          

          {/* 3D Canvas Mount */}
          <div ref={mountRef} className="flex-1 w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Bottom Bar inside 3D Viewport: Inspection of PBR Texture Maps */}
          <div className="border-t border-slate-800 bg-[#0c141f]/95 backdrop-blur-md px-3 py-2 flex flex-col gap-2 shrink-0 z-10 min-h-[176px] max-h-[42%] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5 min-w-0">
                <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">Mapas PBR que forman este Shader (haz clic para retocar o reemplazar)</span>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowPhotoPBRModal(true)}
                  className="px-2.5 py-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-slate-950 font-bold text-[11px] rounded-lg flex items-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer transition-all whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5 text-slate-950" />
                  <span>?? Crear PBR desde Foto</span>
                </button>
                <span className="text-[10px] text-slate-400 hidden xl:inline whitespace-nowrap">512 ? 512 Tileable</span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 min-h-0">
              {/* Albedo Map */}
              <div
                onClick={() => setActiveEditingMap('albedo')}
                className="group relative bg-[#09111c] border border-emerald-500/30 hover:border-emerald-400 rounded-xl p-1.5 flex flex-col cursor-pointer transition-all shadow-lg hover:shadow-emerald-500/20 min-w-0"
              >
                <div className="w-full flex items-center justify-between mb-1 px-0.5 gap-1 min-w-0">
                  <span className="text-[9px] font-bold text-emerald-400 uppercase font-mono truncate">1. Albedo</span>
                  <span className="text-[8px] text-emerald-300/80 bg-emerald-500/20 px-1 rounded shrink-0">RGB</span>
                </div>
                <div className="w-full aspect-square max-h-20 rounded-md border border-slate-700/80 overflow-hidden bg-slate-950 flex items-center justify-center relative shadow-inner">
                  {mapThumbnails.albedo ? (
                    <img src={mapThumbnails.albedo} alt="Albedo" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-500">
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[9px]">Cargando...</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-emerald-500/0 group-hover:bg-emerald-500/10 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 bg-slate-900/90 border border-emerald-400/80 text-emerald-200 text-[9px] font-bold px-1.5 py-0.5 rounded shadow transition-opacity flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-emerald-400" /> Editar
                    </span>
                  </div>
                </div>
              </div>

              {/* Normal Map */}
              <div
                onClick={() => setActiveEditingMap('normal')}
                className="group relative bg-[#09111c] border border-sky-500/30 hover:border-sky-400 rounded-xl p-1.5 flex flex-col cursor-pointer transition-all shadow-lg hover:shadow-sky-500/20 min-w-0"
              >
                <div className="w-full flex items-center justify-between mb-1 px-0.5 gap-1 min-w-0">
                  <span className="text-[9px] font-bold text-sky-400 uppercase font-mono truncate">2. Normal</span>
                  <span className="text-[8px] text-sky-300/80 bg-sky-500/20 px-1 rounded shrink-0">Tangent</span>
                </div>
                <div className="w-full aspect-square max-h-20 rounded-md border border-slate-700/80 overflow-hidden bg-slate-950 flex items-center justify-center relative shadow-inner">
                  {mapThumbnails.normal ? (
                    <img src={mapThumbnails.normal} alt="Normal" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-500">
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[9px]">Cargando...</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-sky-500/0 group-hover:bg-sky-500/10 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 bg-slate-900/90 border border-sky-400/80 text-sky-200 text-[9px] font-bold px-1.5 py-0.5 rounded shadow transition-opacity flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-sky-400" /> Editar
                    </span>
                  </div>
                </div>
              </div>

              {/* Roughness Map */}
              <div
                onClick={() => setActiveEditingMap('roughness')}
                className="group relative bg-[#09111c] border border-amber-500/30 hover:border-amber-400 rounded-xl p-1.5 flex flex-col cursor-pointer transition-all shadow-lg hover:shadow-amber-500/20 min-w-0"
              >
                <div className="w-full flex items-center justify-between mb-1 px-0.5 gap-1 min-w-0">
                  <span className="text-[9px] font-bold text-amber-400 uppercase font-mono truncate">3. Roughness</span>
                  <span className="text-[8px] text-amber-300/80 bg-amber-500/20 px-1 rounded shrink-0">Gloss</span>
                </div>
                <div className="w-full aspect-square max-h-20 rounded-md border border-slate-700/80 overflow-hidden bg-slate-950 flex items-center justify-center relative shadow-inner">
                  {mapThumbnails.roughness ? (
                    <img src={mapThumbnails.roughness} alt="Roughness" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-500">
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[9px]">Cargando...</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-amber-500/0 group-hover:bg-amber-500/10 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 bg-slate-900/90 border border-amber-400/80 text-amber-200 text-[9px] font-bold px-1.5 py-0.5 rounded shadow transition-opacity flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-amber-400" /> Editar
                    </span>
                  </div>
                </div>
              </div>

              {/* Displacement / Height Map */}
              <div
                onClick={() => setActiveEditingMap('displacement')}
                className="group relative bg-[#09111c] border border-purple-500/30 hover:border-purple-400 rounded-xl p-1.5 flex flex-col cursor-pointer transition-all shadow-lg hover:shadow-purple-500/20 min-w-0"
              >
                <div className="w-full flex items-center justify-between mb-1 px-0.5 gap-1 min-w-0">
                  <span className="text-[9px] font-bold text-purple-400 uppercase font-mono truncate">4. Height/Disp</span>
                  <span className="text-[8px] text-purple-300/80 bg-purple-500/20 px-1 rounded shrink-0">Height</span>
                </div>
                <div className="w-full aspect-square max-h-20 rounded-md border border-slate-700/80 overflow-hidden bg-slate-950 flex items-center justify-center relative shadow-inner">
                  {mapThumbnails.displacement ? (
                    <img src={mapThumbnails.displacement} alt="Height" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-500">
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[9px]">Cargando...</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-purple-500/0 group-hover:bg-purple-500/10 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 bg-slate-900/90 border border-purple-400/80 text-purple-200 text-[9px] font-bold px-1.5 py-0.5 rounded shadow transition-opacity flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-purple-400" /> Editar
                    </span>
                  </div>
                </div>
              </div>

              {/* AO Map */}
              <div
                onClick={() => setActiveEditingMap('ao')}
                className="group relative bg-[#09111c] border border-violet-500/30 hover:border-violet-400 rounded-xl p-1.5 flex flex-col cursor-pointer transition-all shadow-lg hover:shadow-violet-500/20 min-w-0"
              >
                <div className="w-full flex items-center justify-between mb-1 px-0.5 gap-1 min-w-0">
                  <span className="text-[9px] font-bold text-violet-400 uppercase font-mono truncate">5. AO</span>
                  <span className="text-[8px] text-violet-300/80 bg-violet-500/20 px-1 rounded shrink-0">AO</span>
                </div>
                <div className="w-full aspect-square max-h-20 rounded-md border border-slate-700/80 overflow-hidden bg-slate-950 flex items-center justify-center relative shadow-inner">
                  {mapThumbnails.ao ? (
                    <img src={mapThumbnails.ao} alt="Ambient occlusion" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-500">
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[9px]">Cargando...</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-violet-500/0 group-hover:bg-violet-500/10 transition-colors flex items-center justify-center">
                    <span className="opacity-0 group-hover:opacity-100 bg-slate-900/90 border border-violet-400/80 text-violet-200 text-[9px] font-bold px-1.5 py-0.5 rounded shadow transition-opacity flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-violet-400" /> Editar
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: PBR Parameter Controls & Pro Procedural Node Studio */}
        <div className="w-80 border-l border-slate-800/90 bg-[#0a111a] p-4 flex flex-col gap-3 shrink-0 overflow-y-auto custom-scrollbar">
          {/* Inspector Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#101926] border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setRightInspectorTab('PBR')}
              className={`px-2 py-1.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                rightInspectorTab === 'PBR'
                  ? 'bg-emerald-600/90 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              ParÃ¡metros PBR
            </button>
            <button
              type="button"
              onClick={() => setRightInspectorTab('PRO_NODES')}
              className={`px-2 py-1.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                rightInspectorTab === 'PRO_NODES'
                  ? 'bg-amber-600/90 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Nodos Pro
            </button>
          </div>

          {studioTarget === 'LEAF' && rightInspectorTab === 'PBR' ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#101926] border border-emerald-500/30 space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                  Parametros PBR de Hoja
                </span>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Intensidad de Nervadura / Normal</span>
                    <span className="font-mono text-emerald-400">{relief.toFixed(2)}x</span>
                  </div>
                  <input type="range" min={0} max={2.5} step={0.05} value={relief}
                    onChange={(e) => setRelief(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Brillo de Cuticula / Roughness</span>
                    <span className="font-mono text-emerald-400">{(leafDesign.glossiness ?? 0.25).toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.02} value={leafDesign.glossiness ?? 0.25}
                    onChange={(e) => { const v = Number(e.target.value); updateLeafDesignParam('glossiness', v); setRoughness(Number((1 - v).toFixed(2))); }}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Translucidez SSS</span>
                    <span className="font-mono text-emerald-400">{(leafDesign.translucency ?? 0.2).toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.02} value={leafDesign.translucency ?? 0.2}
                    onChange={(e) => { const v = Number(e.target.value); updateLeafDesignParam('translucency', v); setTranslucency(v); }}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Micro-relieve celular / variacion</span>
                    <span className="font-mono text-emerald-400">{(leafDesign.colorVariation ?? 0.1).toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.02} value={leafDesign.colorVariation ?? 0.1}
                    onChange={(e) => updateLeafDesignParam('colorVariation', Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Grosor / gotas de rocio (efecto)</span>
                    <span className="font-mono text-emerald-400">{(leafDesign.thickness ?? 0).toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={leafDesign.thickness ?? 0}
                    onChange={(e) => updateLeafDesignParam('thickness', Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                  <p className="text-[10px] text-slate-500">Para gotas visibles usa el preset "Rocio / Gotas" en Nodos Pro.</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">Pigmentacion de Hoja</span>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 text-[10px] text-slate-300">
                    <input type="color" value={leafDesign.colorBase || '#22c55e'}
                      onChange={(e) => { updateLeafDesignParam('colorBase', e.target.value); setColorTrunk(e.target.value); }}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                    Base
                  </label>
                  <label className="flex items-center gap-2 text-[10px] text-slate-300">
                    <input type="color" value={leafDesign.colorTip || '#86efac'}
                      onChange={(e) => { updateLeafDesignParam('colorTip', e.target.value); setColorSecondary(e.target.value); }}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                    Punta
                  </label>
                  <label className="flex items-center gap-2 text-[10px] text-slate-300">
                    <input type="color" value={leafDesign.colorVein || '#65a30d'}
                      onChange={(e) => updateLeafDesignParam('colorVein', e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                    Nervio
                  </label>
                  <label className="flex items-center gap-2 text-[10px] text-slate-300">
                    <input type="color" value={leafDesign.colorEdge || '#166534'}
                      onChange={(e) => updateLeafDesignParam('colorEdge', e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                    Borde
                  </label>
                </div>
              </div>
            </div>
          ) : studioTarget === 'LEAF' && rightInspectorTab === 'PRO_NODES' ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#101926] border border-fuchsia-500/35 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                  Presets procedurales de superficie foliar
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {([
                    { id: 'reticulada', label: 'Nervadura Reticulada', shader: 'natural_matte' as LeafShaderStyle, venation: 'pinnate' as const, gloss: 0.22, trans: 0.18, edge: 'serrated' as const },
                    { id: 'cerosa', label: 'Cuticula Cerosa', shader: 'glossy_waxy' as LeafShaderStyle, venation: 'palmate' as const, gloss: 0.78, trans: 0.12, edge: 'entire' as const },
                    { id: 'bio', label: 'Venacion Bioluminiscente', shader: 'neon_veins' as LeafShaderStyle, venation: 'pinnate' as const, gloss: 0.35, trans: 0.42, edge: 'entire' as const },
                    { id: 'suculenta', label: 'Tejido Suculento', shader: 'backlit_translucent' as LeafShaderStyle, venation: 'parallel' as const, gloss: 0.45, trans: 0.72, edge: 'entire' as const },
                    { id: 'escama', label: 'Escama Metalica', shader: 'metallic_chitin' as LeafShaderStyle, venation: 'rugose_net' as const, gloss: 0.62, trans: 0.08, edge: 'spiny' as const },
                    { id: 'rocio', label: 'Rocio / Gotas', shader: 'dewy_droplets' as LeafShaderStyle, venation: 'pinnate' as const, gloss: 0.85, trans: 0.2, edge: 'serrated' as const },
                  ]).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedLeafShader(p.shader);
                        setLeafDesign((prev) => ({
                          ...prev,
                          shaderStyle: p.shader,
                          venation: p.venation,
                          glossiness: p.gloss,
                          translucency: p.trans,
                          edgeStyle: p.edge,
                        }));
                        setTranslucency(p.trans);
                        setRoughness(Number((1 - p.gloss).toFixed(2)));
                      }}
                      className="text-left px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-[11px] text-slate-200 transition-colors cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">Nodos procedurales (generacion en vivo)</span>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 block">Venacion / patron</span>
                  <select value={leafDesign.venation || 'pinnate'} onChange={(e) => updateLeafDesignParam('venation', e.target.value as any)}
                    className="w-full bg-[#091018] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200">
                    <option value="pinnate">Pinnada (reticulada)</option>
                    <option value="palmate">Palmada</option>
                    <option value="parallel">Paralela / suculenta</option>
                    <option value="radial">Radial</option>
                    <option value="dichotomous">Dicotomica</option>
                    <option value="rugose_net">Red rugosa</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 block">Shader / material base</span>
                  <select value={selectedLeafShader} onChange={(e) => handleSelectLeafShader(e.target.value as LeafShaderStyle)}
                    className="w-full bg-[#091018] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200">
                    {(Object.keys(LEAF_SHADER_META) as LeafShaderStyle[]).map((k) => (
                      <option key={k} value={k}>{LEAF_SHADER_META[k].label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 block">Borde</span>
                  <select value={leafDesign.edgeStyle || 'entire'} onChange={(e) => updateLeafDesignParam('edgeStyle', e.target.value as any)}
                    className="w-full bg-[#091018] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200">
                    <option value="entire">Entero</option>
                    <option value="serrated">Serrado</option>
                    <option value="spiny">Espinoso</option>
                    <option value="lobed">Lobulado</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Dano / variegacion superficial</span>
                    <span className="font-mono text-amber-400">{(leafDesign.damage ?? 0).toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.02} value={leafDesign.damage ?? 0}
                    onChange={(e) => updateLeafDesignParam('damage', Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer" />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block">Morfologia exotica (geometria real)</span>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Spiral Curl / Baculo</span>
                    <span className="font-mono text-fuchsia-400">{(leafDesign.spiralCurl ?? 0).toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={leafDesign.spiralCurl ?? 0}
                    onChange={(e) => updateLeafDesignParam('spiralCurl', Number(e.target.value))}
                    className="w-full accent-fuchsia-500 cursor-pointer" />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Curvatura (Arch Bend)</span>
                    <span className="font-mono text-fuchsia-400">{(leafDesign.archBend ?? 0.28).toFixed(2)}</span>
                  </div>
                  <input type="range" min={-0.5} max={1.5} step={0.05} value={leafDesign.archBend ?? 0.28}
                    onChange={(e) => updateLeafDesignParam('archBend', Number(e.target.value))}
                    className="w-full accent-fuchsia-500 cursor-pointer" />
                </div>
              </div>
            </div>
          ) : rightInspectorTab === 'PRO_NODES' ? (
            <div className="space-y-3">
              {/* Presets Pro */}
              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                  Presets Substance / Blender
                </span>
                <button
                  type="button"
                  onClick={handleGenerateRandomProBark}
                  className="w-full px-2.5 py-2 rounded-lg bg-gradient-to-r from-amber-600/80 to-emerald-600/80 hover:from-amber-500 hover:to-emerald-500 border border-amber-400/40 text-[11px] font-bold text-white flex items-center justify-center gap-1.5 shadow transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  ðŸŽ² Corteza Aleatoria BotÃ¡nica (8 Familias)
                </button>
                <div className="grid grid-cols-1 gap-1.5">
                  {PRO_BARK_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        const next = { ...preset.recipe };
                        proLiveMountRef.current = false;
                        setProRecipe(next);
                        handleSynthesizeProBark(next, preset.label);
                      }}
                      className="text-left px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-[11px] text-slate-200 transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 1. Base Pattern & Distortion */}
              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                  1. Estructura Base &amp; DistorsiÃ³n
                </span>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 block">PatrÃ³n Base (Nodo)</span>
                  <select
                    value={proRecipe.patternMode}
                    onChange={(e) => updateProRecipe('patternMode', e.target.value as ProBarkPatternMode)}
                    className="w-full bg-[#091018] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
                  >
                    <option value="strips_cypress">Tile Generator â€” Tiras Verticales (CiprÃ©s / Tule)</option>
                    <option value="voronoi_chebychev">Voronoi Chebychev â€” Placas (Pino / ConÃ­fera)</option>
                    <option value="wave_fissures">Wave Texture â€” Surcos Acanalados (Roble)</option>
                    <option value="birch_lenticels">Abedul Blanco â€” Lenticelas Horizontales</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Columnas / Escala X</span>
                    <span className="font-mono text-emerald-400">{proRecipe.stripColumns}</span>
                  </div>
                  <input type="range" min={4} max={40} step={1} value={proRecipe.stripColumns}
                    onChange={(e) => updateProRecipe('stripColumns', Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Estiramiento Vertical (Z)</span>
                    <span className="font-mono text-emerald-400">{proRecipe.verticalStretch.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0.15} max={1.0} step={0.05} value={proRecipe.verticalStretch}
                    onChange={(e) => updateProRecipe('verticalStretch', Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Directional Warp (Linear Light)</span>
                    <span className="font-mono text-emerald-400">{proRecipe.directionalWarp.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={proRecipe.directionalWarp}
                    onChange={(e) => updateProRecipe('directionalWarp', Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Slope Blur (Astillado / Bordes)</span>
                    <span className="font-mono text-emerald-400">{proRecipe.slopeBlurBreakup.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={proRecipe.slopeBlurBreakup}
                    onChange={(e) => updateProRecipe('slopeBlurBreakup', Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Flood Fill (InclinaciÃ³n / Altura)</span>
                    <span className="font-mono text-emerald-400">{proRecipe.plateTiltVariation.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={proRecipe.plateTiltVariation}
                    onChange={(e) => updateProRecipe('plateTiltVariation', Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer" />
                </div>
              </div>

              {/* 2. Wood Knots + Vector Warp */}
              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                  2. Nudos de Madera (Vector Warp)
                </span>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Cantidad de Nudos</span>
                    <span className="font-mono text-amber-400">{proRecipe.knotCount}</span>
                  </div>
                  <input type="range" min={0} max={6} step={1} value={proRecipe.knotCount}
                    onChange={(e) => updateProRecipe('knotCount', Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer" />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>TamaÃ±o del Nudo</span>
                    <span className="font-mono text-amber-400">{proRecipe.knotSize.toFixed(3)}</span>
                  </div>
                  <input type="range" min={0.04} max={0.18} step={0.005} value={proRecipe.knotSize}
                    onChange={(e) => updateProRecipe('knotSize', Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer" />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>DesvÃ­o de Fibras (Vector Warp)</span>
                    <span className="font-mono text-amber-400">{proRecipe.knotVectorWarp.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={proRecipe.knotVectorWarp}
                    onChange={(e) => updateProRecipe('knotVectorWarp', Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer" />
                </div>
              </div>

              {/* 3. Surface Vegetation: Moss & Lichen */}
              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-lime-400 block">
                  3. Musgo en Grietas &amp; LÃ­quenes
                </span>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Musgo (Height Blend / AO)</span>
                    <span className="font-mono text-lime-400">{proRecipe.mossAmount.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={proRecipe.mossAmount}
                    onChange={(e) => updateProRecipe('mossAmount', Number(e.target.value))}
                    className="w-full accent-lime-500 cursor-pointer" />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>LÃ­quenes en Crestas Expuestas</span>
                    <span className="font-mono text-lime-400">{proRecipe.lichenAmount.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={proRecipe.lichenAmount}
                    onChange={(e) => updateProRecipe('lichenAmount', Number(e.target.value))}
                    className="w-full accent-lime-500 cursor-pointer" />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="flex items-center gap-1.5 text-[10px] text-slate-300">
                    <input type="color" value={proRecipe.mossColor}
                      onChange={(e) => updateProRecipe('mossColor', e.target.value)}
                      className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer" />
                    Musgo
                  </label>
                  <label className="flex items-center gap-1.5 text-[10px] text-slate-300">
                    <input type="color" value={proRecipe.lichenColor}
                      onChange={(e) => updateProRecipe('lichenColor', e.target.value)}
                      className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer" />
                    Liquen
                  </label>
                </div>
              </div>

              {/* 4. Gradient Map (3-Stop Color Ramp) & Layered Bump */}
              <div className="p-3 rounded-xl bg-[#101926] border border-slate-800 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 block">
                  4. Gradient Map &amp; Relieve en Capas
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <label className="flex flex-col items-center gap-1 text-[10px] text-slate-300">
                    <input type="color" value={proRecipe.colorLight}
                      onChange={(e) => updateProRecipe('colorLight', e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                    Crestas
                  </label>
                  <label className="flex flex-col items-center gap-1 text-[10px] text-slate-300">
                    <input type="color" value={proRecipe.colorMid}
                      onChange={(e) => updateProRecipe('colorMid', e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                    Medio
                  </label>
                  <label className="flex flex-col items-center gap-1 text-[10px] text-slate-300">
                    <input type="color" value={proRecipe.colorDark}
                      onChange={(e) => updateProRecipe('colorDark', e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                    Grietas
                  </label>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Micro-Bump (Grano Fino)</span>
                    <span className="font-mono text-sky-400">{proRecipe.microBumpStrength.toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={proRecipe.microBumpStrength}
                    onChange={(e) => updateProRecipe('microBumpStrength', Number(e.target.value))}
                    className="w-full accent-sky-500 cursor-pointer" />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Fuerza Normal / AnisotropÃ­a Y</span>
                    <span className="font-mono text-sky-400">{proRecipe.normalStrength.toFixed(1)} / {proRecipe.anisoY.toFixed(2)}</span>
                  </div>
                  <input type="range" min={1} max={7} step={0.2} value={proRecipe.normalStrength}
                    onChange={(e) => updateProRecipe('normalStrength', Number(e.target.value))}
                    className="w-full accent-sky-500 cursor-pointer" />
                  <input type="range" min={0.2} max={1.0} step={0.05} value={proRecipe.anisoY}
                    onChange={(e) => updateProRecipe('anisoY', Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer" />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] px-1">
                  <span className="text-slate-400">Vista previa en vivo al mover sliders</span>
                  <span className={`font-mono font-semibold ${proPreviewRes === 128 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {proPreviewRes === 128 ? 'âš¡ Live 128px' : 'âœ¨ Alta 512px'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...proRecipe, seed: Math.floor(Math.random() * 9999) + 1 };
                      setProRecipe(next);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                    title="Nueva semilla aleatoria"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Seed
                  </button>
                  <button
                    type="button"
                    disabled={isSynthesizingPro}
                    onClick={() => handleSynthesizeProBark(proRecipe, undefined, 512, false)}
                    className="flex-1 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {isSynthesizingPro ? 'Sintetizando...' : 'Sintetizar Alta Res (512px)'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
          {/* Color Pickers */}
          <div className="space-y-2 p-3 rounded-xl bg-[#101926] border border-slate-800">
            <span className="text-[11px] font-semibold text-slate-300 block">PigmentaciÃ³n BotÃ¡nica</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Color Base / Tronco</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={colorTrunk}
                    onChange={(e) => setColorTrunk(e.target.value)}
                    className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-300">{colorTrunk}</span>
                </div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-1">Color Vetas / Magma / Liquen</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={colorSecondary}
                    onChange={(e) => setColorSecondary(e.target.value)}
                    className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-300">{colorSecondary}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-3 p-3 rounded-xl bg-[#101926] border border-slate-800">
            {/* Roughness */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Rugosidad PBR</span>
                <span className="font-mono text-emerald-400">{roughness.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1.0}
                step={0.02}
                value={roughness}
                onChange={(e) => setRoughness(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Normal Relief */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Relieve Normal / Profundidad</span>
                <span className="font-mono text-emerald-400">{relief.toFixed(2)}Ã—</span>
              </div>
              <input
                type="range"
                min={0}
                max={3.5}
                step={0.05}
                value={relief}
                onChange={(e) => setRelief(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>RepeticiÃ³n horizontal (circunferencia)</span>
                <span className="font-mono text-emerald-400">{patternScaleX.toFixed(2)}Ã—</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={3}
                step={0.05}
                value={patternScaleX}
                onChange={(e) => setPatternScaleX(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>RepeticiÃ³n vertical (altura)</span>
                <span className="font-mono text-emerald-400">{patternScaleY.toFixed(2)}Ã—</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={3}
                step={0.05}
                value={patternScaleY}
                onChange={(e) => setPatternScaleY(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Intensidad de oclusiÃ³n ambiental</span>
                <span className="font-mono text-emerald-400">{aoIntensity.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={aoIntensity}
                onChange={(e) => setAoIntensity(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Pattern Scale */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Escala general del patrÃ³n</span>
                <span className="font-mono text-emerald-400">{patternScale.toFixed(2)}Ã—</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={3.0}
                step={0.05}
                value={patternScale}
                onChange={(e) => setPatternScale(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Contraste del patrÃ³n</span>
                <span className="font-mono text-emerald-400">{patternContrast.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={patternContrast}
                onChange={(e) => setPatternContrast(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>VariaciÃ³n de tono</span>
                <span className="font-mono text-emerald-400">{Math.round(hueShift)}Â°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={hueShift}
                onChange={(e) => setHueShift(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Wetness / Gloss */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Humedad / Brillo Satinado</span>
                <span className="font-mono text-emerald-400">{wetness.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.0}
                step={0.05}
                value={wetness}
                onChange={(e) => setWetness(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Iridescence */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Iridiscencia / Reflejo ArcoÃ­ris</span>
                <span className="font-mono text-emerald-400">{iridescence.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.0}
                step={0.05}
                value={iridescence}
                onChange={(e) => setIridescence(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Emissivity */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Emisividad (Bioluminiscencia / Magma)</span>
                <span className="font-mono text-emerald-400">{emissive.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={3.0}
                step={0.1}
                value={emissive}
                onChange={(e) => setEmissive(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>
            </>
          )}
        </div>
      </div>

      {/* Modal for retweaking individual PBR maps */}
      {activeEditingMap && (
        <PBRMapEditorModal
          mapType={activeEditingMap}
          title={
            activeEditingMap === 'albedo'
              ? 'Albedo / Color Base'
              : activeEditingMap === 'normal'
              ? 'Normal Map / Relieve'
              : activeEditingMap === 'roughness'
              ? 'Mapa de Rugosidad (Roughness)'
              : activeEditingMap === 'displacement'
              ? 'Mapa de Altura / Desplazamiento'
              : 'OclusiÃ³n Ambiental (AO)'
          }
          sourceCanvas={
            activeEditingMap === 'albedo'
              ? canvases?.albedoCanvas || null
              : activeEditingMap === 'normal'
              ? canvases?.normalCanvas || null
              : activeEditingMap === 'roughness'
              ? canvases?.roughnessCanvas || null
              : activeEditingMap === 'displacement'
              ? canvases?.displacementCanvas || null
              : canvases?.aoCanvas || null
          }
          onClose={() => setActiveEditingMap(null)}
          onApply={(updatedCanvas, dataUrl) => {
            if (!canvases) return;
            const updated = { ...canvases };
            if (activeEditingMap === 'albedo') updated.albedoCanvas = updatedCanvas;
            if (activeEditingMap === 'normal') updated.normalCanvas = updatedCanvas;
            if (activeEditingMap === 'roughness') updated.roughnessCanvas = updatedCanvas;
            if (activeEditingMap === 'displacement') updated.displacementCanvas = updatedCanvas;
            if (activeEditingMap === 'ao') updated.aoCanvas = updatedCanvas;
            setCanvases(updated);
            setMapThumbnails((prev) => ({ ...prev, [activeEditingMap]: dataUrl }));

            const updatedSet = buildTextureSet(updated, patternScale);
            const meta =
              customPackMeta ||
              ({
                id: `edited_${Date.now().toString(36)}`,
                name: `Personalizado Â· ${BARK_TYPE_META[selectedBark]?.label || selectedBark}`,
                kind: 'custom',
                baseBarkType: selectedBark,
              } satisfies BarkShaderMeta);
            const customKey = `custom_photo_${meta.id}`;
            setCustomPbrSet(updatedSet);
            setCustomPackMeta(meta);
            setSelectedBark(customKey as BarkType);
            registerCustomBarkTextures(customKey, updatedSet, updated);

            const repeatX = patternScale * patternScaleX;
            const repeatY = patternScale * patternScaleY * (previewMeshType === 'TRUNK' ? 1.5 : 1);
            if (currentMaterialRef.current) {
              Object.values(updatedSet).forEach((texture) => {
                if (texture) texture.repeat.set(repeatX, repeatY);
              });
              currentMaterialRef.current.map = updatedSet.map;
              currentMaterialRef.current.normalMap = updatedSet.normalMap;
              currentMaterialRef.current.roughnessMap = updatedSet.roughnessMap;
              currentMaterialRef.current.displacementMap = updatedSet.displacementMap || null;
              currentMaterialRef.current.displacementScale = 0.045 * relief;
              currentMaterialRef.current.aoMap = updatedSet.aoMap || null;
              currentMaterialRef.current.aoMapIntensity = aoIntensity;
              currentMaterialRef.current.needsUpdate = true;
            }
            showTempNotice(`Mapa "${activeEditingMap}" actualizado; pulsa "Aplicar a Todo" para usarlo en el Ã¡rbol.`);
          }}
        />
      )}

      {/* Modal de GeneraciÃ³n PBR desde 1 FotografÃ­a */}
      {showPhotoPBRModal && (
        <PhotoToPBRPackModal
          target="bark"
          onClose={() => setShowPhotoPBRModal(false)}
          showTempNotice={showTempNotice}
          onMaterialCreated={async (pack) => {
            // Convertir blobs a canvases para previsualizaciÃ³n inmediata
            const blobToCanvas = (blob: Blob): Promise<HTMLCanvasElement> => {
              return new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                  const c = document.createElement('canvas');
                  c.width = img.width;
                  c.height = img.height;
                  const ctx = c.getContext('2d')!;
                  ctx.drawImage(img, 0, 0);
                  resolve(c);
                };
                img.src = URL.createObjectURL(blob);
              });
            };

            const [albC, normC, roughC, aoC] = await Promise.all([
              blobToCanvas(pack.albedoBlob),
              blobToCanvas(pack.normalBlob),
              blobToCanvas(pack.roughnessBlob),
              blobToCanvas(pack.aoBlob),
            ]);

            const newCanvases: BarkPBRCanvases = {
              albedoCanvas: albC,
              normalCanvas: normC,
              roughnessCanvas: roughC,
              displacementCanvas: createNeutralHeightCanvas(albC.width),
              aoCanvas: aoC,
            };

            setCanvases(newCanvases);
            setMapThumbnails({
              albedo: albC.toDataURL(),
              normal: normC.toDataURL(),
              roughness: roughC.toDataURL(),
              displacement: newCanvases.displacementCanvas.toDataURL(),
              ao: aoC.toDataURL(),
            });

            // Registrar texturas en el registro global para que el Ã¡rbol las use
            const customKey = `custom_photo_${pack.id}`;
            const makeTex = (c: HTMLCanvasElement, srgb = false) => {
              const t = new THREE.CanvasTexture(c);
              if (srgb) t.colorSpace = THREE.SRGBColorSpace;
              t.wrapS = THREE.RepeatWrapping;
              t.wrapT = THREE.RepeatWrapping;
              t.repeat.set(patternScale * patternScaleX, patternScale * patternScaleY);
              t.needsUpdate = true;
              return t;
            };

            const pbrTexSet: ProceduralTextureSet = {
              map: makeTex(albC, true),
              normalMap: makeTex(normC),
              roughnessMap: makeTex(roughC),
              displacementMap: null,
              aoMap: makeTex(aoC),
            };

            registerCustomBarkTextures(customKey, pbrTexSet, newCanvases);
            setCustomPbrSet(pbrTexSet);
            setCustomPackMeta({
              id: pack.id,
              name: pack.name,
              kind: 'photo',
              baseBarkType: params.barkType,
            });
            setSelectedBark(customKey as BarkType);
            setEmissive(0);

            // Actualizar material 3D en vivo en el visor de estudio
            if (currentMaterialRef.current) {
              currentMaterialRef.current.color.setHex(0xffffff);
              currentMaterialRef.current.emissive.setHex(0x000000);
              currentMaterialRef.current.emissiveIntensity = 0; // Neutralizar color base para ver la foto real pura
              currentMaterialRef.current.map = pbrTexSet.map;
              currentMaterialRef.current.normalMap = pbrTexSet.normalMap;
              currentMaterialRef.current.normalScale.set(1.4 * relief, 1.4 * relief);
              currentMaterialRef.current.roughnessMap = pbrTexSet.roughnessMap;
              currentMaterialRef.current.roughness = 0.9;
              currentMaterialRef.current.displacementMap = null;
              currentMaterialRef.current.aoMap = pbrTexSet.aoMap || null;
              currentMaterialRef.current.aoMapIntensity = aoIntensity;
              currentMaterialRef.current.needsUpdate = true;
            }

            showTempNotice(`Â¡Textura PBR "${pack.name}" aplicada en tiempo real!`);
          }}
        />
      )}
    </div>
  );
};
