import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
} from 'react';
import { RenderViewMode } from '../engine/canopyAOBaker';
import {
  TreeParams,
  QualitySettings,
  MeshStats,
  BarkType,
  TonalShaderMode,
  TonalPalettePreset,
  BackgroundPreset,
  SpeciesPreset,
  CustomBotanicalElement,
  StemStructureType,
  CanopyElementType,
  SurfaceElementType,
  HangingElementType,
  ClimbingIvyConfig,
  CustomSculptTreeConfig,
  SculptLimbNode,
  SculptControlPoint,
  ManualWoodKnot,
  CustomLeafDesign,
  HdriEnvironmentId,
  ProceduralBranchNodeInfo,
  SurfaceSculptMode,
} from '../types/botany';
import {
  SPECIES_CATALOG,
  DEFAULT_TREE_PARAMS,
  BARK_TYPE_META,
  STEM_STRUCTURE_META,
  CANOPY_ELEMENT_META,
  SURFACE_ELEMENT_META,
  HANGING_ELEMENT_META,
  TONAL_SHADER_META,
  TONAL_PALETTE_PRESETS,
  BACKGROUND_PRESETS,
} from '../data/speciesCatalog';
import {
  TreeViewportHandle,
  ViewportHitPart,
  FreehandToolMode,
} from '../components/TreeViewport';
import {
  WorkspacePhase,
} from '../components/StudioPhaseWindow';
import {
  getAllLibraryLeaves,
  loadSavedCustomLeaves,
  saveCustomLeafToLibrary,
  deleteCustomLeafFromLibrary,
  mixLeafPresetsFromPool,
  resolveSpeciesDefaultLeafDesign,
} from '../data/leafLibrary';
import {
  clearCustomLeafTextureCache,
} from '../engine/customLeafBuilder';
import {
  HDRI_ENVIRONMENT_META,
  clearHdriEnvironmentCache,
} from '../engine/proceduralHdriEnvironments';
import {
  createBlankSculptConfig,
  createStarterSculptConfig,
  extractSculptConfigFromPreset,
} from '../engine/sculptTreeBuilder';
import {
  DEFAULT_IVY_CONFIG,
} from '../engine/climbingIvyEngine';
import {
  PartThumbKind,
} from '../components/BotanicalVisualThumb';
import {
  clearAllReal3DThumbCaches,
  getCachedReal3DThumb,
  isUserInteracting,
  markUserInteraction,
  renderReal3DThumbnail,
} from '../utils/real3DThumbRenderer';
import {
  clearProceduralTextureCache,
} from '../engine/proceduralTextures';
import {
  clearMiniaturePreviewCache,
  SavedBotanicalModel,
  loadSavedModelsFromStorage,
  saveModelsToStorage,
  generateMiniaturePreviewDataUrl,
  parseImportedModelsJson,
} from '../utils/localModelLibrary';
import {
  synthesizeHybridSpecies,
  HybridGenerationOptions,
  HybridGenerationResult,
  inventHybridSpeciesName,
} from '../utils/hybridSpeciesSynthesizer';
import {
  getUnifiedPartsLibrary,
  UnifiedPartCategory,
} from '../utils/partsLibrary';
import {
  PreparedPlantImage,
  preparePlantImageForAI,
  identifySpeciesFirst,
  buildHeuristicIdentificationFromPrepared,
  designPlantFromImageWithAI,
  designPlantFromTextWithAI,
  AiPlantDesignResult,
  SpeciesIdentificationPass,
  loadSavedCustomElements,
  loadSavedCustomSpecies,
  saveCustomSpeciesToApp,
  deleteCustomSpeciesFromApp,
  AiProviderId,
  AiProviderConfig,
  AI_PROVIDER_META,
  loadAiProviderConfig,
  saveAiProviderConfig,
  detectLocalAiModels,
  isVisionCapableModelName,
  SavedPartModule,
  loadSavedPartsModules,
  BotanicalKingdomId,
} from '../utils/aiPlantDesigner';
import {
  cleanPartName,
  DEFAULT_QUALITY,
  speciesThumbKey,
} from '../components/studio/shared';

export function useStudioState() {
  const [params, setParams] = useState<TreeParams>(() => ({
    ...DEFAULT_TREE_PARAMS,
    ...SPECIES_CATALOG[0].params,
    presetId: SPECIES_CATALOG[0].id,
  }));
  const [quality, setQuality] = useState<QualitySettings>(() => ({ ...DEFAULT_QUALITY }));
  const [isCanvasBlank, setIsCanvasBlank] = useState<boolean>(false);
  const [isOptimizerOpen, setIsOptimizerOpen] = useState<boolean>(false);
  const [isCatalogStudioOpen, setIsCatalogStudioOpen] = useState<boolean>(false);
  const [renderViewMode, setRenderViewMode] = useState<RenderViewMode>('standard');
  const [cacheVersion, setCacheVersion] = useState<number>(0);

  type HistorySnapshot = {
    params: TreeParams;
    quality: QualitySettings;
    isCanvasBlank: boolean;
  };
  const historyStackRef = useRef<HistorySnapshot[]>([
    { params, quality, isCanvasBlank },
  ]);
  const historyIndexRef = useRef<number>(0);
  const isApplyingHistoryRef = useRef<boolean>(false);
  const lastHistoryPushMsRef = useRef<number>(0);
  const [historyMeta, setHistoryMeta] = useState<{
    canUndo: boolean;
    canRedo: boolean;
  }>({ canUndo: false, canRedo: false });
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [prehistoricEraFilter, setPrehistoricEraFilter] = useState<'all' | 'paleozoic' | 'mesozoic'>('all');
  const [speciesSearchQuery, setSpeciesSearchQuery] = useState<string>('');
  const [activePhase, setActivePhase] = useState<WorkspacePhase>('anatomy');
  const [librarySubTab, setLibrarySubTab] = useState<'models' | 'parts'>('models');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem('arborea_sidebar_width_v1'));
      if (Number.isFinite(raw) && raw >= 260 && raw <= 580) return raw;
    } catch {
      // ignore storage read error
    }
    return 355;
  });
  const [phaseWindowFloating, setPhaseWindowFloating] = useState<boolean>(() => {
    try {
      return localStorage.getItem('arborea_phase_floating_v1') === '1';
    } catch {
      return false;
    }
  });
  const [phaseWindowPos, setPhaseWindowPos] = useState<{ x: number; y: number }>({ x: 14, y: 54 });
  const workspaceContainerRef = useRef<HTMLDivElement | null>(null);
  const [swapperPos, setSwapperPos] = useState<{ x: number; y: number } | null>(null);

  const selectPhase = useCallback(
    (phase: WorkspacePhase, opts?: { openWindow?: boolean; keepTool?: boolean }) => {
      setActivePhase(phase);
      if (opts?.openWindow !== false) {
        setSidebarOpen(true);
      }
      if (!opts?.keepTool && phase !== 'sculpt' && phase !== 'vines') {
        setFreehandTool('none');
      }
    },
    []
  );

  const handleTogglePhaseFloating = useCallback(() => {
    setPhaseWindowFloating((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('arborea_phase_floating_v1', next ? '1' : '0');
      } catch {
        // ignore storage write error
      }
      return next;
    });
  }, []);
  const [stats, setStats] = useState<MeshStats>({
    vertices: 0,
    triangles: 0,
    trunkTriangles: 0,
    foliageTriangles: 0,
    crownDiameterM: 4.2,
    treeHeightM: 6.5,
    drawCalls: 2,
    generationTimeMs: 0,
  });

  // Local Model Library State
  const [savedModels, setSavedModels] = useState<SavedBotanicalModel[]>(() =>
    loadSavedModelsFromStorage()
  );
  const [activeSavedModelId, setActiveSavedModelId] = useState<string | null>(null);
  const [customModelName, setCustomModelName] = useState<string>('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [livePresetThumbs, setLivePresetThumbs] = useState<Record<string, string>>({});
  const [activeHybridInfo, setActiveHybridInfo] = useState<{
    name: string;
    scientificName?: string;
    lineage: string;
  } | null>(null);

  // AI Image-to-3D Botanical Designer State & Local AI Provider Configuration (Ollama, LM Studio, etc.)
  const [aiModalOpen, setAiModalOpen] = useState<boolean>(false);
  const [aiConfigTabOpen, setAiConfigTabOpen] = useState<boolean>(false);
  const [aiProviderConfig, setAiProviderConfig] = useState<AiProviderConfig>(() =>
    loadAiProviderConfig()
  );
  const [detectedLocalModels, setDetectedLocalModels] = useState<string[]>([]);
  const [aiDetectStatus, setAiDetectStatus] = useState<{
    loading: boolean;
    ok?: boolean;
    message?: string;
  }>({ loading: false });
  const [aiPreparedImage, setAiPreparedImage] = useState<PreparedPlantImage | null>(null);
  const [aiIdentification, setAiIdentification] = useState<SpeciesIdentificationPass | null>(null);
  const [aiIdentifying, setAiIdentifying] = useState<boolean>(false);
  const latestAiUploadPreviewRef = useRef<string>('');
  const [aiSelectedKingdom, setAiSelectedKingdom] = useState<BotanicalKingdomId | 'auto'>('auto');
  const [aiSelectedSubfamily, setAiSelectedSubfamily] = useState<string>('auto');
  const [aiUserNotes, setAiUserNotes] = useState<string>('');
  const [aiDirectPhotoSculpt, setAiDirectPhotoSculpt] = useState<boolean>(true);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [textSpeciesPrompt, setTextSpeciesPrompt] = useState<string>('');
  const [isGeneratingText, setIsGeneratingText] = useState<boolean>(false);
  const [activeAiDesignInfo, setActiveAiDesignInfo] = useState<{
    name: string;
    scientificName: string;
    summary: string;
    previewDataUrl: string;
    providerUsed?: string;
    detectedKingdom?: BotanicalKingdomId;
    detectedSubfamily?: string;
  } | null>(null);
  const [showAiStep2Inspector, setShowAiStep2Inspector] = useState<boolean>(false);
  const [freehandTool, setFreehandTool] = useState<FreehandToolMode>('none');
  const [trimBrushRadiusM, setTrimBrushRadiusM] = useState<number>(0.85);
  const [selectedSculptLimbId, setSelectedSculptLimbId] = useState<string | null>(null);
  const [proceduralBranchNodes, setProceduralBranchNodes] = useState<ProceduralBranchNodeInfo[]>([]);
  const [selectedProceduralBranchId, setSelectedProceduralBranchId] = useState<string | null>(null);
  const [proceduralBranchPickMode, setProceduralBranchPickMode] = useState<boolean>(false);
  const [surfaceSculptMode, setSurfaceSculptMode] = useState<SurfaceSculptMode>('add');
  const [surfaceSculptRadius, setSurfaceSculptRadius] = useState<number>(0.28);
  const [surfaceSculptFalloff, setSurfaceSculptFalloff] = useState<number>(0.55);
  const [surfaceSculptStrength, setSurfaceSculptStrength] = useState<number>(0.45);
  const [sculptFocusActiveLimb, setSculptFocusActiveLimb] = useState<boolean>(true);
  const [sculptBrushRadius, setSculptBrushRadius] = useState<number>(0.24);

  // Permanent AI-created custom elements & custom species saved in the app
  const [customElements, setCustomElements] = useState<CustomBotanicalElement[]>(() =>
    loadSavedCustomElements()
  );
  const [savedPartModules, setSavedPartModules] = useState<SavedPartModule[]>(() =>
    loadSavedPartsModules()
  );
  const [newPartNameInput, setNewPartNameInput] = useState<string>('');
  const [partSearchQuery, setPartSearchQuery] = useState<string>('');
  const [partCategoryFilter, setPartCategoryFilter] = useState<'all' | 'novel' | UnifiedPartCategory>('all');
  const [swapperSubCat, setSwapperSubCat] = useState<UnifiedPartCategory>('canopy');
  const [swapperQuery, setSwapperQuery] = useState<string>('');
  const [activePartPicker, setActivePartPicker] = useState<PartThumbKind | null>(null);
  const [customSpeciesList, setCustomSpeciesList] = useState<SpeciesPreset[]>(() =>
    loadSavedCustomSpecies()
  );
  const [savedCustomLeaves, setSavedCustomLeaves] = useState<CustomLeafDesign[]>(() =>
    loadSavedCustomLeaves()
  );
  const [leafEditorDraft, setLeafEditorDraft] = useState<CustomLeafDesign | null>(null);

  const allLibraryLeaves = React.useMemo(
    () => getAllLibraryLeaves(),
    [savedCustomLeaves]
  );

  const speciesDefaultLeaf = React.useMemo(
    () => resolveSpeciesDefaultLeafDesign(params),
    [
      params.presetId,
      params.foliageType,
      params.engine,
      params.colorLeafMain,
      params.colorLeafTip,
      params.colorFlower,
      params.fascicleCount,
      params.customLeaf,
    ]
  );

  const unifiedParts = React.useMemo(
    () => getUnifiedPartsLibrary(),
    [savedPartModules, customSpeciesList, savedCustomLeaves]
  );

  const filteredUnifiedParts = React.useMemo(() => {
    const q = partSearchQuery.trim().toLowerCase();
    return unifiedParts.filter((part) => {
      if (partCategoryFilter === 'novel') {
        if (part.source !== 'ai_generated' && part.source !== 'user_saved') return false;
      } else if (partCategoryFilter !== 'all') {
        if (part.category !== partCategoryFilter) return false;
      }
      if (!q) return true;
      return (
        part.name.toLowerCase().includes(q) ||
        part.description.toLowerCase().includes(q) ||
        (part.subGroup || '').toLowerCase().includes(q) ||
        (part.sourceSpeciesName || '').toLowerCase().includes(q) ||
        part.thumbValue.toLowerCase().includes(q)
      );
    });
  }, [unifiedParts, partSearchQuery, partCategoryFilter]);
  const [hiddenSpeciesIds, setHiddenSpeciesIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('arborea_hidden_species_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Merge user's saved AI species into the full catalog, filtering out deleted/hidden ones
  const allCatalogSpecies = React.useMemo(() => {
    const hiddenSet = new Set(hiddenSpeciesIds);
    const existingIds = new Set(SPECIES_CATALOG.map((s) => s.id));
    const uniqueCustom = customSpeciesList.filter((s) => !existingIds.has(s.id));
    return [...uniqueCustom, ...SPECIES_CATALOG].filter((s) => !hiddenSet.has(s.id));
  }, [customSpeciesList, hiddenSpeciesIds]);

  // Progressive True 3D Thumbnail Renderer (throttled & strictly gated to visible catalog tabs)
  useEffect(() => {
    let cancelled = false;

    // 1. Hydrate any already cached 3D thumbnails immediately
    const preCached: Record<string, string> = {};
    allCatalogSpecies.forEach((sp) => {
      const hit = getCachedReal3DThumb(speciesThumbKey(sp));
      if (hit) preCached[sp.id] = hit;
    });
    if (Object.keys(preCached).length > 0) {
      setLivePresetThumbs((prev) => ({ ...preCached, ...prev }));
    }

    const isCatalogTab = activePhase === 'catalog' && sidebarOpen;
    if (!isCatalogTab) return;

    // 2. Render ONLY species belonging to the visible filter, coalescing state updates into batches
    const qNorm = speciesSearchQuery.trim().toLowerCase();
    const matchesVisibleTab = (sp: SpeciesPreset) => {
      if (selectedCategory !== 'Todas' && sp.category !== selectedCategory) return false;
      if (selectedCategory === 'Flora Prehistórica (Paleozoico & Mesozoico)') {
        if (prehistoricEraFilter === 'paleozoic' && !sp.description.includes('[Paleozoico')) {
          return false;
        }
        if (prehistoricEraFilter === 'mesozoic' && !sp.description.includes('[Mesozoico')) {
          return false;
        }
      }
      if (
        qNorm &&
        !sp.name.toLowerCase().includes(qNorm) &&
        !sp.scientificName.toLowerCase().includes(qNorm) &&
        !sp.description.toLowerCase().includes(qNorm) &&
        !sp.category.toLowerCase().includes(qNorm)
      ) {
        return false;
      }
      return true;
    };

    const queue = allCatalogSpecies.filter(
      (sp) => matchesVisibleTab(sp) && !getCachedReal3DThumb(speciesThumbKey(sp))
    );
    if (queue.length === 0) return;

    let idx = 0;
    let pendingBatch: Record<string, string> = {};
    let timerId: number | null = null;
    let idleId: number | null = null;

    const flushBatch = () => {
      if (!cancelled && Object.keys(pendingBatch).length > 0) {
        const batch = pendingBatch;
        pendingBatch = {};
        setLivePresetThumbs((prev) => ({ ...prev, ...batch }));
      }
    };

    const scheduleStep = (delayMs: number) => {
      if (cancelled) return;
      timerId = window.setTimeout(() => {
        timerId = null;
        if (cancelled) return;
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          idleId = (window as unknown as {
            requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
          }).requestIdleCallback(() => {
            idleId = null;
            step();
          }, { timeout: 400 });
        } else {
          step();
        }
      }, delayMs);
    };

    const step = () => {
      if (cancelled || idx >= queue.length) {
        flushBatch();
        return;
      }
      if (isUserInteracting(900)) {
        scheduleStep(450);
        return;
      }
      const sp = queue[idx++];
      const isAquatic = sp.category === 'Mundo Acuático (Corales & Algas)';
      const isAlien = sp.category === 'Xenobotánica & Extraterrestres';
      const isMoss = sp.category === 'Musgos, Líquenes & Hongos (Roca 3D)';
      const bgHex = isAquatic ? '#062c38' : isAlien ? '#120d24' : isMoss ? '#0c1914' : '#0a111a';
      const url = renderReal3DThumbnail(
        speciesThumbKey(sp),
        { ...DEFAULT_TREE_PARAMS, ...sp.params, presetId: sp.id },
        bgHex,
        'full'
      );
      if (url && !cancelled) {
        pendingBatch[sp.id] = url;
        if (Object.keys(pendingBatch).length >= 4 || idx >= queue.length) {
          flushBatch();
        }
      }
      if (!cancelled && idx < queue.length) {
        scheduleStep(180);
      } else {
        flushBatch();
      }
    };

    scheduleStep(1200);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (idleId !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId);
      }
    };
  }, [allCatalogSpecies, activePhase, sidebarOpen, selectedCategory, prehistoricEraFilter, speciesSearchQuery]);

  const viewportRef = useRef<TreeViewportHandle | null>(null);
  const mainViewportRef = useRef<HTMLElement | null>(null);
  const swapperPanelRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const aiFileInputRef = useRef<HTMLInputElement | null>(null);
  const trunkSectionRef = useRef<HTMLDetailsElement | null>(null);
  const canopySectionRef = useRef<HTMLDetailsElement | null>(null);
  const rootsSectionRef = useRef<HTMLDetailsElement | null>(null);
  const baseSectionRef = useRef<HTMLDivElement | null>(null);
  const [highlightedPart, setHighlightedPart] = useState<ViewportHitPart | null>(null);

  const currentSpecies =
    allCatalogSpecies.find((s) => s.id === params.presetId) || allCatalogSpecies[0] || SPECIES_CATALOG[0];

  const handleRemoveSpecies = useCallback(
    (sp: SpeciesPreset, e: React.MouseEvent) => {
      e.stopPropagation();
      const isCustom = customSpeciesList.some((c) => c.id === sp.id);
      if (isCustom) {
        const nextCustom = deleteCustomSpeciesFromApp(sp.id);
        setCustomSpeciesList(nextCustom);
      } else {
        setHiddenSpeciesIds((prev) => {
          if (prev.includes(sp.id)) return prev;
          const next = [...prev, sp.id];
          try {
            localStorage.setItem('arborea_hidden_species_v1', JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
      }
      if (params.presetId === sp.id) {
        const fallback = allCatalogSpecies.find((s) => s.id !== sp.id) || SPECIES_CATALOG[0];
        if (fallback) {
          setParams((prev) => ({
            ...DEFAULT_TREE_PARAMS,
            ...fallback.params,
            presetId: fallback.id,
            sunElevation: prev.sunElevation,
            sunAzimuth: prev.sunAzimuth,
          }));
        }
      }
      setSaveNotice(`Especie "${sp.name}" eliminada`);
      window.setTimeout(() => setSaveNotice(null), 2200);
    },
    [customSpeciesList, allCatalogSpecies, params.presetId]
  );

  const showTempNotice = useCallback((msg: string) => {
    setSaveNotice(msg);
    window.setTimeout(() => {
      setSaveNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    const stack = historyStackRef.current;
    const idx = historyIndexRef.current;
    const currentTop = stack[idx];
    if (
      currentTop &&
      currentTop.params === params &&
      currentTop.quality === quality &&
      currentTop.isCanvasBlank === isCanvasBlank
    ) {
      isApplyingHistoryRef.current = false;
      return;
    }
    if (isApplyingHistoryRef.current) {
      isApplyingHistoryRef.current = false;
      return;
    }

    const now = Date.now();
    const shouldCoalesce =
      now - lastHistoryPushMsRef.current < 400 &&
      idx > 0 &&
      currentTop &&
      currentTop.params.presetId === params.presetId &&
      currentTop.isCanvasBlank === isCanvasBlank;

    let nextStack: HistorySnapshot[];
    let nextIdx: number;
    if (shouldCoalesce) {
      nextStack = stack.slice(0, idx);
      nextStack.push({ params, quality, isCanvasBlank });
      nextIdx = nextStack.length - 1;
    } else {
      nextStack = stack.slice(0, idx + 1);
      nextStack.push({ params, quality, isCanvasBlank });
      if (nextStack.length > 40) {
        nextStack = nextStack.slice(nextStack.length - 40);
      }
      nextIdx = nextStack.length - 1;
    }
    lastHistoryPushMsRef.current = now;
    historyStackRef.current = nextStack;
    historyIndexRef.current = nextIdx;
    setHistoryMeta({
      canUndo: nextIdx > 0,
      canRedo: nextIdx < nextStack.length - 1,
    });
  }, [params, quality, isCanvasBlank]);

  const handleUndo = useCallback(() => {
    const idx = historyIndexRef.current;
    if (idx <= 0) return;
    const targetIdx = idx - 1;
    const snap = historyStackRef.current[targetIdx];
    if (!snap) return;
    isApplyingHistoryRef.current = true;
    historyIndexRef.current = targetIdx;
    setParams(snap.params);
    setQuality(snap.quality);
    setIsCanvasBlank(snap.isCanvasBlank);
    setHistoryMeta({
      canUndo: targetIdx > 0,
      canRedo: targetIdx < historyStackRef.current.length - 1,
    });
    showTempNotice('Deshecho (Ctrl+Z)');
  }, [showTempNotice]);

  const handleRedo = useCallback(() => {
    const stack = historyStackRef.current;
    const idx = historyIndexRef.current;
    if (idx >= stack.length - 1) return;
    const targetIdx = idx + 1;
    const snap = stack[targetIdx];
    if (!snap) return;
    isApplyingHistoryRef.current = true;
    historyIndexRef.current = targetIdx;
    setParams(snap.params);
    setQuality(snap.quality);
    setIsCanvasBlank(snap.isCanvasBlank);
    setHistoryMeta({
      canUndo: targetIdx > 0,
      canRedo: targetIdx < stack.length - 1,
    });
    showTempNotice('Rehecho (Ctrl+Y)');
  }, [showTempNotice]);

  const handleClearCanvas = useCallback(() => {
    markUserInteraction();
    setHighlightedPart(null);
    setFreehandTool('none');
    setActiveAiDesignInfo(null);
    setActiveHybridInfo(null);
    setActiveSavedModelId(null);
    setParams((prev) => ({
      ...prev,
      freehandSplinePts: [],
      trimmedPruneSpheres: [],
      vineEnabled: false,
      customLeaf: null,
      customFlower: null,
      ivyConfig: {
        ...DEFAULT_IVY_CONFIG,
        enabled: false,
        seedPoints: [],
      },
    }));
    setIsCanvasBlank(true);
    showTempNotice('Lienzo limpiado (Ctrl+Z para deshacer)');
  }, [showTempNotice]);

  const handleClearCache = useCallback(() => {
    clearAllReal3DThumbCaches();
    clearProceduralTextureCache();
    clearCustomLeafTextureCache();
    clearHdriEnvironmentCache();
    clearMiniaturePreviewCache();
    setLivePresetThumbs({});
    setCacheVersion((v) => v + 1);
    showTempNotice('Caché de miniaturas, HDRI y texturas 3D limpiada');
  }, [showTempNotice]);

  const handleApplyCustomLeaf = useCallback(
    (leaf: CustomLeafDesign) => {
      const clonedLeaf: CustomLeafDesign = {
        ...leaf,
        profile: leaf.profile.map((pt) => ({ ...pt })),
      };
      setParams((prev) => {
        if (prev.customLeaf?.id !== clonedLeaf.id) {
          showTempNotice(`Hoja "${clonedLeaf.name}" aplicada al espécimen 3D`);
        }
        return {
          ...prev,
          customLeaf: clonedLeaf,
        };
      });
    },
    [showTempNotice]
  );

  const handleClearCustomLeaf = useCallback(() => {
    setParams((prev) => ({
      ...prev,
      customLeaf: null,
    }));
    showTempNotice('Hoja personalizada quitada; usando hoja nativa de la especie');
  }, [showTempNotice]);

  const handleSaveCustomLeaf = useCallback(
    (leaf: CustomLeafDesign) => {
      const next = saveCustomLeafToLibrary(leaf);
      setSavedCustomLeaves(next);
      showTempNotice(`Hoja "${leaf.name}" guardada en la Biblioteca (🍃 Hojas)`);
    },
    [showTempNotice]
  );

  const handleDeleteCustomLeaf = useCallback(
    (id: string) => {
      const next = deleteCustomLeafFromLibrary(id);
      setSavedCustomLeaves(next);
      showTempNotice('Hoja guardada eliminada de la Biblioteca');
    },
    [showTempNotice]
  );

  const handleOpenLeafInDesigner = useCallback(
    (leaf: CustomLeafDesign) => {
      setLeafEditorDraft({
        ...leaf,
        profile: leaf.profile.map((pt) => ({ ...pt })),
      });
      selectPhase('leaves');
    },
    [selectPhase]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key === 'Escape') {
        setHighlightedPart(null);
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setSidebarOpen((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        viewportRef.current?.setCameraPreset('overview');
      } else if (e.key === 'g' || e.key === 'G') {
        setQuality((prev) => ({ ...prev, showGrid: !prev.showGrid }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  useEffect(() => {
    if (!highlightedPart) return;
    const onGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Keep selection when interacting inside the floating Swapper panel
      if (swapperPanelRef.current && swapperPanelRef.current.contains(target)) {
        return;
      }
      // If clicking directly on the 3D WebGL/Freehand canvas, TreeViewport's raycaster handles hit/deselect
      if (
        mainViewportRef.current &&
        mainViewportRef.current.contains(target) &&
        target.tagName === 'CANVAS'
      ) {
        return;
      }
      // Clicking anywhere else on screen deselects the active 3D part
      setHighlightedPart(null);
    };
    window.addEventListener('pointerdown', onGlobalPointerDown, true);
    return () => window.removeEventListener('pointerdown', onGlobalPointerDown, true);
  }, [highlightedPart]);

  const handleViewportPartClick = useCallback(
    (part: ViewportHitPart) => {
      setSidebarOpen(true);
      setHighlightedPart(part);
      setSwapperQuery('');
      if (part === 'canopy') {
        setLeafEditorDraft(null);
      }
      setSwapperSubCat(
        part === 'canopy'
          ? 'canopy'
          : part === 'trunk'
          ? 'stem'
          : part === 'roots'
          ? 'hanging'
          : 'basal'
      );

      if (part === 'ecosystem_base') {
        selectPhase('scene');
        showTempNotice('Base del Ecosistema seleccionada en el visor');
        window.setTimeout(() => {
          baseSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
        return;
      }

      if (!['sculpt', 'shaders', 'leaves'].includes(activePhase)) {
        selectPhase('anatomy');
      } else {
        setSidebarOpen(true);
      }
      const labels: Record<Exclude<ViewportHitPart, 'ecosystem_base'>, string> = {
        trunk: 'Tronco / Tallos / Roca',
        canopy: 'Copa / Flores / Hojas',
        roots: 'Raíces / Filamentos / Espinas',
      };
      showTempNotice(`Parte seleccionada: ${labels[part]}`);

      window.setTimeout(() => {
        const targetRef =
          part === 'canopy'
            ? canopySectionRef.current || trunkSectionRef.current
            : part === 'roots'
            ? rootsSectionRef.current || trunkSectionRef.current
            : trunkSectionRef.current;
        if (targetRef) {
          targetRef.open = true;
          targetRef.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 60);
    },
    [showTempNotice, activePhase, selectPhase]
  );

  const updateParam = useCallback(<K extends keyof TreeParams>(key: K, value: TreeParams[K]) => {
    markUserInteraction();
    setIsCanvasBlank(false);
    setParams((prev) => {
      const next: TreeParams = { ...prev, [key]: value };
      if (key === 'barkType') next.useRealTextures = false;
      if (prev.engine === 'custom_sculpt' && prev.sculptTree) {
        const sc = { ...prev.sculptTree };
        if (key === 'barkType') {
          sc.trunkBarkType = value as BarkType;
          sc.rootBarkType = value as BarkType;
        } else if (key === 'barkRoughness') {
          sc.trunkRoughness = Number(value);
        } else if (key === 'colorTrunk') {
          sc.trunkColor = String(value);
        } else if (key === 'showRoots') {
          sc.rootsEnabled = Boolean(value);
        } else if (key === 'rootCount') {
          sc.autoRootsCount = Number(value);
        } else if (key === 'rootLength') {
          sc.rootLength = Number(value);
        } else if (key === 'rootThickness') {
          sc.rootThickness = Number(value);
        } else if (key === 'leafScale') {
          sc.leaves = { ...sc.leaves, scale: Number(value) };
        }
        next.sculptTree = sc;
      }
      return next;
    });
  }, []);

  const handleAssignBarkShader = useCallback(
    (barkId: BarkType, targetPart?: 'trunk' | 'roots' | 'canopy' | null) => {
      const meta = BARK_TYPE_META[barkId];
      const label = meta ? cleanPartName(meta.label) : barkId;
      markUserInteraction();
      setIsCanvasBlank(false);

      const part = targetPart || highlightedPart;
      const isRoots = part === 'roots';

      setParams((prev) => {
        const next: TreeParams = {
          ...prev,
          barkType: barkId,
          useRealTextures: false,
        };
        if (prev.sculptTree) {
          next.sculptTree = {
            ...prev.sculptTree,
            trunkBarkType: isRoots ? prev.sculptTree.trunkBarkType : barkId,
            rootBarkType: isRoots ? barkId : (prev.sculptTree.rootBarkType || barkId),
          };
        }
        return next;
      });

      showTempNotice(
        isRoots
          ? `🪵 Shader de corteza "${label}" aplicado a raíces`
          : `✨ Shader de corteza "${label}" aplicado a tronco y ramas`
      );
    },
    [highlightedPart, markUserInteraction, showTempNotice]
  );

  const handleDropShader = useCallback(
    (hitPart: ViewportHitPart | null, shaderKind: string, shaderId: string) => {
      if (shaderKind === 'bark' || Object.prototype.hasOwnProperty.call(BARK_TYPE_META, shaderId)) {
        handleAssignBarkShader(shaderId as BarkType, hitPart === 'roots' ? 'roots' : 'trunk');
      } else if (shaderKind === 'tonal' || Object.prototype.hasOwnProperty.call(TONAL_SHADER_META, shaderId)) {
        updateParam('tonalMode', shaderId as TonalShaderMode);
        showTempNotice(`✨ Shader tonal "${shaderId}" aplicado a la especie`);
      }
    },
    [handleAssignBarkShader, updateParam, showTempNotice]
  );

  const handleSaveCurrentSpeciesToCatalog = useCallback(() => {
    markUserInteraction();
    const existingPreset = allCatalogSpecies.find((s) => s.id === params.presetId);
    const isHybrid = Boolean(activeHybridInfo) || params.presetId.startsWith('hybrid_');

    let defaultName = activeAiDesignInfo?.name || existingPreset?.name || 'Especie Personalizada';
    let defaultSci = activeAiDesignInfo?.scientificName || existingPreset?.scientificName || 'Botanica nova';

    if (isHybrid && !activeAiDesignInfo) {
      const takenNames = [
        ...allCatalogSpecies.map((s) => s.name),
        ...savedModels.map((m) => m.name),
      ];
      const existingHybridCollision =
        !activeHybridInfo?.name ||
        allCatalogSpecies.some(
          (s) => s.name.trim().toLowerCase() === activeHybridInfo.name.trim().toLowerCase()
        );
      const invented = inventHybridSpeciesName({
        params,
        existingNames: takenNames,
      });
      defaultName = existingHybridCollision ? invented.name : activeHybridInfo!.name;
      defaultSci = existingHybridCollision
        ? invented.scientificName
        : activeHybridInfo?.scientificName || invented.scientificName;
    }

    const chosenName = window.prompt(
      isHybrid
        ? 'Nombre inventado para guardar esta nueva especie híbrida en tu Catálogo (IA / Creadas):'
        : 'Nombre para guardar esta especie en tu Catálogo (IA / Creadas):',
      defaultName
    );
    if (!chosenName || !chosenName.trim()) return;

    let thumbUrl = activeAiDesignInfo?.previewDataUrl;
    try {
      const shot = viewportRef.current?.captureThumbnail(280, 190);
      if (shot) thumbUrl = shot;
    } catch {
      // fallback
    }

    const finalName = chosenName.trim();
    const newId = `custom_created_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const savedPreset: SpeciesPreset = {
      id: newId,
      name: finalName,
      scientificName: defaultSci,
      category: 'Creadas por IA & Combinación de Elementos',
      description: isHybrid && activeHybridInfo?.lineage
        ? `Nueva especie híbrida (${activeHybridInfo.lineage}). Motor: ${params.engine}. Shaders: ${params.tonalMode}.`
        : `Especie botánica guardada desde el visor. Motor: ${params.engine}. Shaders: ${params.tonalMode}.`,
      params: {
        ...params,
        presetId: newId,
      },
    };

    const updated = saveCustomSpeciesToApp(savedPreset);
    setCustomSpeciesList(updated);
    setSelectedCategory('Creadas por IA & Combinación de Elementos');
    setCustomModelName(finalName);
    if (isHybrid) {
      setActiveHybridInfo((prev) => ({
        name: finalName,
        scientificName: defaultSci,
        lineage: prev?.lineage || 'Especie Híbrida Generativa',
      }));
    }
    setParams((prev) => ({ ...prev, presetId: newId }));
    showTempNotice(`💾 ¡Especie "${savedPreset.name}" (${defaultSci}) guardada en Catálogo!`);
  }, [activeAiDesignInfo, activeHybridInfo, allCatalogSpecies, savedModels, params, viewportRef, markUserInteraction, showTempNotice]);

  const updateQuality = useCallback(
    <K extends keyof QualitySettings>(key: K, value: QualitySettings[K]) => {
      markUserInteraction();
      setQuality((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const updateIvyConfig = useCallback((patch: Partial<ClimbingIvyConfig>) => {
    markUserInteraction();
    setIsCanvasBlank(false);
    setParams((prev) => ({
      ...prev,
      ivyConfig: {
        ...DEFAULT_IVY_CONFIG,
        ...(prev.ivyConfig || {}),
        ...patch,
      },
    }));
  }, []);

  const normalizeLegacyPresetId = (id: string | undefined): string => {
    if (id && allCatalogSpecies.some((s) => s.id === id)) return id;
    return allCatalogSpecies[0]?.id || 'silver_birch';
  };

  const selectSpeciesPreset = (presetId: string) => {
    const resolvedId = normalizeLegacyPresetId(presetId);
    const found = allCatalogSpecies.find((s) => s.id === resolvedId);
    if (found) {
      setIsCanvasBlank(false);
      setActiveSavedModelId(null);
      setActiveHybridInfo(null);
      setActiveAiDesignInfo(null);
      setLeafEditorDraft(null);
      setQuality((prev) => ({ ...prev, displayLayer: 'all' }));
      setCustomModelName(found.name.split(' (')[0]);
      setParams((prev) => ({
        ...DEFAULT_TREE_PARAMS,
        ...found.params,
        presetId: found.id,
        seed: prev.seed,
        sunElevation: prev.sunElevation,
        sunAzimuth: prev.sunAzimuth,
        representationStyle: found.params.representationStyle || 'botanical_leaves',
      }));
    }
  };

  // Capture live 3D thumbnail and save as a new model in Local Library
  const handleSaveNewLocalModel = useCallback(() => {
    const capturedThumb =
      viewportRef.current?.captureThumbnail(280, 190) ||
      generateMiniaturePreviewDataUrl(params, quality.backgroundColor, quality.groundColor);

    const isHybrid = Boolean(activeHybridInfo) || params.presetId.startsWith('hybrid_');
    let resolvedName = customModelName.trim();
    let resolvedSci = activeAiDesignInfo
      ? activeAiDesignInfo.scientificName
      : currentSpecies.scientificName;

    if (isHybrid && !activeAiDesignInfo) {
      const alreadySavedInLocal =
        !resolvedName ||
        savedModels.some(
          (m) => m.name.trim().toLowerCase() === resolvedName.toLowerCase()
        );
      const invented = inventHybridSpeciesName({
        params,
        existingNames: [
          ...allCatalogSpecies.map((s) => s.name),
          ...savedModels.map((m) => m.name),
        ],
      });
      if (alreadySavedInLocal) {
        resolvedName = invented.name;
        resolvedSci = invented.scientificName;
      } else {
        resolvedName = resolvedName || activeHybridInfo?.name || invented.name;
        resolvedSci = activeHybridInfo?.scientificName || invented.scientificName;
      }
    }

    const baseName =
      resolvedName ||
      (activeAiDesignInfo
        ? activeAiDesignInfo.name
        : activeHybridInfo
        ? activeHybridInfo.name
        : `${currentSpecies.name.split(' (')[0]} #${params.seed}`);

    const newEntry: SavedBotanicalModel = {
      id: `local_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: baseName,
      scientificName: resolvedSci,
      category: activeAiDesignInfo
        ? 'Diseño IA desde Imagen'
        : isHybrid
        ? 'Híbrido Generativo'
        : currentSpecies.category,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      thumbnailDataUrl: capturedThumb,
      params: { ...params },
      backgroundColor: quality.backgroundColor,
      groundColor: quality.groundColor,
      stats: {
        triangles: stats.triangles,
        treeHeightM: stats.treeHeightM,
        crownDiameterM: stats.crownDiameterM,
      },
    };

    setSavedModels((prev) => {
      const next = [newEntry, ...prev];
      saveModelsToStorage(next);
      return next;
    });
    setActiveSavedModelId(newEntry.id);
    setCustomModelName('');
    showTempNotice(`Guardado "${newEntry.name}" en Biblioteca Local`);
  }, [
    customModelName,
    activeAiDesignInfo,
    activeHybridInfo,
    allCatalogSpecies,
    savedModels,
    currentSpecies,
    params,
    quality.backgroundColor,
    quality.groundColor,
    stats,
    showTempNotice,
  ]);

  // Overwrite an existing saved model with current 3D params and fresh WebGL thumbnail
  const handleUpdateSavedModel = useCallback(
    (targetId: string) => {
      const capturedThumb =
        viewportRef.current?.captureThumbnail(280, 190) ||
        generateMiniaturePreviewDataUrl(params, quality.backgroundColor, quality.groundColor);

      setSavedModels((prev) => {
        const next = prev.map((m) => {
          if (m.id !== targetId) return m;
          return {
            ...m,
            name: customModelName.trim() ? customModelName.trim() : m.name,
            updatedAt: Date.now(),
            thumbnailDataUrl: capturedThumb,
            params: { ...params },
            backgroundColor: quality.backgroundColor,
            groundColor: quality.groundColor,
            stats: {
              triangles: stats.triangles,
              treeHeightM: stats.treeHeightM,
              crownDiameterM: stats.crownDiameterM,
            },
          };
        });
        saveModelsToStorage(next);
        return next;
      });
      showTempNotice('Modelo y miniatura 3D actualizados en local');
    },
    [customModelName, params, quality.backgroundColor, quality.groundColor, stats, showTempNotice]
  );

  // Load a saved model from Local Library into the 3D Studio
  const handleLoadSavedModel = useCallback(
    (model: SavedBotanicalModel) => {
      setIsCanvasBlank(false);
      setParams({
        ...DEFAULT_TREE_PARAMS,
        ...model.params,
        presetId: normalizeLegacyPresetId(model.params.presetId),
      });
      setQuality((prev) => ({
        ...prev,
        backgroundColor: model.backgroundColor || prev.backgroundColor,
        groundColor: model.groundColor || prev.groundColor,
      }));
      setActiveSavedModelId(model.id);
      setActiveHybridInfo(null);
      setActiveAiDesignInfo(null);
      setCustomModelName(model.name);
      showTempNotice(`Cargado: ${model.name}`);
    },
    [showTempNotice]
  );

  // Duplicate a saved model
  const handleDuplicateSavedModel = useCallback(
    (model: SavedBotanicalModel, e: React.MouseEvent) => {
      e.stopPropagation();
      const copy: SavedBotanicalModel = {
        ...model,
        id: `local_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        name: `${model.name} (Copia)`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setSavedModels((prev) => {
        const next = [copy, ...prev];
        saveModelsToStorage(next);
        return next;
      });
      showTempNotice(`Duplicado: ${copy.name}`);
    },
    [showTempNotice]
  );

  // Delete a saved model from Local Library
  const handleDeleteSavedModel = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setSavedModels((prev) => {
        const next = prev.filter((m) => m.id !== id);
        saveModelsToStorage(next);
        return next;
      });
      if (activeSavedModelId === id) {
        setActiveSavedModelId(null);
      }
      showTempNotice('Modelo eliminado de la biblioteca local');
    },
    [activeSavedModelId, showTempNotice]
  );

  // Import .json / .arborea.json models from local disk
  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const imported = parseImportedModelsJson(text);
        if (imported.length > 0) {
          setSavedModels((prev) => {
            const next = [...imported, ...prev];
            saveModelsToStorage(next);
            return next;
          });
          handleLoadSavedModel(imported[0]);
          showTempNotice(`${imported.length} modelo(s) importado(s) desde disco`);
        }
      } catch (err) {
        console.warn('Error importing JSON model library:', err);
        showTempNotice('Archivo JSON no válido');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyTonalPalette = (pal: TonalPalettePreset) => {
    setIsCanvasBlank(false);
    setParams((prev) => ({
      ...prev,
      tonalMode: pal.tonalMode,
      colorTrunk: pal.colorTrunk,
      colorLeafMain: pal.colorLeafMain,
      colorLeafTip: pal.colorLeafTip,
      colorFlower: pal.colorFlower,
      colorAccent: pal.colorAccent,
      emissiveIntensity: pal.emissiveIntensity,
      iridescenceAmount: pal.iridescenceAmount,
      patternScale: pal.patternScale,
      patternContrast: pal.patternContrast,
      wetnessGloss: pal.wetnessGloss,
      hueShift: 0,
      translucency: pal.translucency ?? 0,
      refractionIOR: pal.refractionIOR ?? prev.refractionIOR ?? 1.38,
      multiColorEnabled: pal.multiColorEnabled ?? false,
      multiColorPalette: pal.multiColorPalette ? [...pal.multiColorPalette] : prev.multiColorPalette,
    }));
  };

  const randomizePolychromeMottledStyle = () => {
    const mottledShaders: TonalShaderMode[] = [
      'spotted_orchid_mottled',
      'freckled_polka_spots',
      'jaguar_rosette_mottled',
      'zebra_tiger_stripes',
      'stained_glass_venation',
      'marbled_polychrome_swirl',
      'picotee_rimmed_petal',
      'cosmic_speckled_dust',
      'iridescent_dragon_scales',
      'chlorophyll_variegated',
      'caladium_neon_vein',
      'dalmatian_ink_splatter',
      'rainbow_umbel_spectrum',
      'obsidian_gold_ember_rim',
      'nebula_biolum_crystal',
      'veined_vascular_rib',
      'phosphor_mycelial_rim',
      'voronoi_cracked',
      'iridescent_chitin',
    ];
    const palA =
      TONAL_PALETTE_PRESETS[Math.floor(Math.random() * TONAL_PALETTE_PRESETS.length)];
    const palB =
      TONAL_PALETTE_PRESETS[Math.floor(Math.random() * TONAL_PALETTE_PRESETS.length)];
    const shaderPick =
      Math.random() < 0.45
        ? palA.tonalMode === 'natural_botanical'
          ? mottledShaders[Math.floor(Math.random() * mottledShaders.length)]
          : palA.tonalMode
        : mottledShaders[Math.floor(Math.random() * mottledShaders.length)];
    setIsCanvasBlank(false);
    setParams((prev) => ({
      ...prev,
      tonalMode: shaderPick,
      colorTrunk: palA.colorTrunk,
      colorLeafMain: palA.colorLeafMain,
      colorLeafTip: palB.colorLeafTip,
      colorFlower: palB.colorFlower,
      colorAccent: palA.colorAccent === palA.colorLeafMain ? palB.colorAccent : palA.colorAccent,
      patternScale: Number((0.85 + Math.random() * 0.85).toFixed(2)),
      patternContrast: Number((0.72 + Math.random() * 0.25).toFixed(2)),
      emissiveIntensity: Number((0.18 + Math.random() * 0.55).toFixed(2)),
      iridescenceAmount: Number((0.15 + Math.random() * 0.55).toFixed(2)),
      hueShift: Math.round((Math.random() - 0.5) * 40),
    }));
    showTempNotice(`Combinación aplicada: ${TONAL_SHADER_META[shaderPick].short}`);
  };

  const applyBackgroundPreset = (bgPreset: BackgroundPreset) => {
    setQuality((prev) => ({
      ...prev,
      hdriEnvironment: 'none',
      backgroundColor: bgPreset.bg,
      groundColor: bgPreset.ground,
    }));
  };

  const applyHdriEnvironment = (hdriId: HdriEnvironmentId, syncBase = false) => {
    const meta = HDRI_ENVIRONMENT_META[hdriId] || HDRI_ENVIRONMENT_META.none;
    setQuality((prev) => ({
      ...prev,
      hdriEnvironment: hdriId,
      ...(hdriId !== 'none'
        ? {
            groundColor: meta.groundHex,
            ...(syncBase && meta.recommendedBase !== 'auto'
              ? { ecosystemBase: meta.recommendedBase, showGroundDisk: true }
              : {}),
          }
        : {}),
    }));
    showTempNotice(
      hdriId === 'none'
        ? 'Fondo cambiado a Color Sólido de Estudio'
        : `Panorama HDRI 360° activo: ${meta.short}`
    );
  };

  const randomizeSeed = () => {
    const nextSeed = Math.floor(1000 + Math.random() * 9000);
    setIsCanvasBlank(false);

    // Case A: Isolated Leaf Studio or Leaves Phase — actually vary leaf 3D morphology & shaders
    if (params.isolatedPartPreview === 'leaf' || activePhase === 'leaves') {
      const nextLeaf = mixLeafPresetsFromPool(allLibraryLeaves, undefined, {
        currentLeaf: params.customLeaf || speciesDefaultLeaf,
      });
      setLeafEditorDraft(nextLeaf);
      setParams((prev) => ({
        ...prev,
        seed: nextSeed,
        customLeaf: nextLeaf,
      }));
      showTempNotice(`🎲 Hoja aleatoria #${nextSeed}: ${nextLeaf.name}`);
      return;
    }

    const pickRand = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const randBetween = (min: number, max: number, d = 2) =>
      Number((min + Math.random() * (max - min)).toFixed(d));

    // Case B & C: Taller 3D Isolated Part or Full Composed Botanical Element
    if (
      params.engine === 'composed_custom' ||
      (params.isolatedPartPreview && params.isolatedPartPreview !== 'none')
    ) {
      const iso = params.isolatedPartPreview || 'none';
      const stemKeys = Object.keys(STEM_STRUCTURE_META) as StemStructureType[];
      const canopyKeys = Object.keys(CANOPY_ELEMENT_META) as CanopyElementType[];
      const surfaceKeys = (Object.keys(SURFACE_ELEMENT_META) as SurfaceElementType[]).filter(
        (k) => k !== 'smooth_striated'
      );
      const hangingKeys = (Object.keys(HANGING_ELEMENT_META) as HangingElementType[]).filter(
        (k) => k !== 'none'
      );

      setParams((prev) => {
        const el = inferDefaultCustomElement(prev);
        let nextEl: CustomBotanicalElement = { ...el };
        let extraPatch: Partial<TreeParams> = {};

        if (iso === 'stem') {
          const nextButtress = Math.random() > 0.4 ? Math.round(randBetween(3, 9, 0)) : 0;
          nextEl = {
            ...el,
            stemStructure: pickRand(stemKeys),
            radialSides: Math.round(randBetween(4, 24, 0)),
            crossSectionProfile: pickRand(['straight', 'fluted', 'concave', 'convex'] as const),
            fluteCount: Math.round(randBetween(3, 12, 0)),
            radialDepth: randBetween(0.08, 0.72),
            trunkBentS: randBetween(0.08, 0.85),
            twistAngle: randBetween(0, 0.75),
            taperRatio: randBetween(0.35, 1.25),
            buttressCount: nextButtress,
            buttressProjection: nextButtress >= 3 ? randBetween(0.25, 0.8) : 0,
            organicAxisNoise: randBetween(0.05, 0.65),
            basalLean: randBetween(0, 0.42),
          };
        } else if (iso === 'branches') {
          const bCount = Math.round(randBetween(3, 11, 0));
          const droop = randBetween(0, 0.75);
          const chaos = randBetween(0.05, 0.85);
          nextEl = {
            ...el,
            primaryBranchCount: bCount,
            branchSpread: randBetween(0.45, 1.35),
            branchDroop: droop,
            branchChaos: chaos,
          };
          extraPatch = { branchCount: bCount, branchChaos: chaos, gravity: -droop * 0.55 };
        } else if (iso === 'canopy') {
          nextEl = {
            ...el,
            canopyElement: pickRand(canopyKeys),
            padLayers: Math.round(randBetween(2, 11, 0)),
            lobeCount: Math.round(randBetween(3, 14, 0)),
            petalOpenness: randBetween(0.15, 0.95),
            petalCupping: randBetween(0.05, 0.85),
          };
          extraPatch = {
            leafScale: randBetween(0.65, 1.45),
            leafDensity: Math.round(randBetween(3, 8, 0)),
          };
        } else if (iso === 'surface') {
          nextEl = {
            ...el,
            surfaceElement: pickRand(surfaceKeys),
            thornDensity: randBetween(0.2, 0.95),
            thornLength: randBetween(0.35, 1.85),
            thornCurvature: randBetween(0, 0.85),
          };
        } else if (iso === 'hanging') {
          nextEl = {
            ...el,
            hangingElement: pickRand(hangingKeys),
            filamentCount: Math.round(randBetween(8, 56, 0)),
            filamentLength: randBetween(0.45, 3.0),
            spiralTurns: randBetween(0.35, 3.2),
          };
        } else {
          // Full composed organism: keep identity while mutating organic curves & chaos
          nextEl = {
            ...el,
            trunkBentS: randBetween(0.08, 0.78),
            twistAngle: randBetween(0, 0.55),
            organicAxisNoise: randBetween(0.06, 0.52),
            basalLean: randBetween(0, 0.35),
            branchSpread: randBetween(0.55, 1.25),
            branchDroop: randBetween(0.02, 0.65),
            branchChaos: randBetween(0.08, 0.72),
            padLayers: Math.max(2, Math.min(12, Math.round((el.padLayers ?? 5) + (Math.random() - 0.5) * 4))),
          };
        }

        return {
          ...prev,
          seed: nextSeed,
          ...extraPatch,
          customElement: nextEl,
        };
      });
      showTempNotice(
        iso !== 'none'
          ? `🎲 Pieza "${iso}" aleatorizada (#${nextSeed})`
          : `🎲 Variación orgánica #${nextSeed}`
      );
      return;
    }

    // Case D: Freehand custom_sculpt tree
    if (params.engine === 'custom_sculpt' && params.sculptTree) {
      setParams((prev) => {
        if (!prev.sculptTree) return { ...prev, seed: nextSeed };
        return {
          ...prev,
          seed: nextSeed,
          sculptTree: {
            ...prev.sculptTree,
            gnarl: randBetween(0.1, 0.75),
            windStaticBend: randBetween(-0.28, 0.28),
            trunkVariation: randBetween(0.1, 0.55),
          },
        };
      });
      showTempNotice(`🎲 Variación esculpida #${nextSeed}`);
      return;
    }

    // Case E: Standard procedural branching engines (sympodial, monopodial, weeping, palm, etc.)
    updateParam('seed', nextSeed);
    showTempNotice(`🎲 Nueva semilla #${nextSeed}`);
  };

  const applyHybridCandidate = (hybrid: HybridGenerationResult) => {
    setIsCanvasBlank(false);
    setActiveSavedModelId(null);
    setActiveAiDesignInfo(null);
    setActiveHybridInfo({
      name: hybrid.hybridName,
      scientificName: hybrid.scientificName,
      lineage: hybrid.lineageSummary,
    });
    setCustomModelName(hybrid.hybridName);
    setParams((prev) => ({
      ...hybrid.params,
      presetId: `hybrid_${hybrid.params.seed}_${Date.now()}`,
      sunElevation: prev.sunElevation,
      sunAzimuth: prev.sunAzimuth,
      representationStyle: hybrid.params.representationStyle || 'botanical_leaves',
    }));
    showTempNotice(`Nuevo híbrido: ${hybrid.hybridName} (${hybrid.scientificName})`);
  };

  const generateHybridCandidates = (
    options: HybridGenerationOptions,
    count: number
  ): HybridGenerationResult[] => {
    const candidateCount = Math.max(1, Math.min(4, Math.floor(count)));
    return Array.from({ length: candidateCount }, () =>
      synthesizeHybridSpecies({
        ...options,
        currentPresetId: params.presetId,
      })
    );
  };

  const generateHybridVegetation = () => {
    applyHybridCandidate(
      synthesizeHybridSpecies({ currentPresetId: params.presetId })
    );
  };

  const runStep1Identification = useCallback(
    async (prepared: PreparedPlantImage, notesOverride?: string) => {
      latestAiUploadPreviewRef.current = prepared.previewDataUrl;
      const heuristicSeed = buildHeuristicIdentificationFromPrepared(prepared);
      setAiIdentification(heuristicSeed);
      if ((heuristicSeed.confidencePct ?? 0) >= 80 && !heuristicSeed.userEdited) {
        setAiSelectedKingdom(heuristicSeed.detectedKingdom ?? heuristicSeed.kingdom);
      }
      if (aiProviderConfig.provider === 'local_vision_offline') {
        setAiIdentifying(false);
        return;
      }
      setAiIdentifying(true);
      try {
        const idPass = await identifySpeciesFirst(prepared, aiProviderConfig, notesOverride || '');
        if (latestAiUploadPreviewRef.current === prepared.previewDataUrl) {
          setAiIdentification(idPass);
          if ((idPass.confidencePct ?? 0) >= 80 && !idPass.userEdited) {
            setAiSelectedKingdom(idPass.detectedKingdom ?? idPass.kingdom);
          }
        }
      } finally {
        if (latestAiUploadPreviewRef.current === prepared.previewDataUrl) {
          setAiIdentifying(false);
        }
      }
    },
    [aiProviderConfig]
  );

  const handleSelectAiImageFile = async (file: File | undefined | null) => {
    if (!file) return;
    setAiError(null);
    try {
      const prepared = await preparePlantImageForAI(file);
      setAiPreparedImage(prepared);
      // STAGE 1: Leave kingdom in 'auto' so Vision AI inspects the image freely unless user picks a category
      setAiSelectedKingdom('auto');
      setAiSelectedSubfamily('auto');
      void runStep1Identification(prepared);
    } catch (err: any) {
      setAiError(err?.message || 'No se pudo procesar la imagen seleccionada.');
    }
  };

  const updateAiConfig = useCallback((patch: Partial<AiProviderConfig>) => {
    setAiProviderConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAiProviderConfig(next);
      return next;
    });
  }, []);

  const handleSelectAiProvider = useCallback((provider: AiProviderId) => {
    const meta = AI_PROVIDER_META[provider];
    setAiProviderConfig((prev) => {
      const next: AiProviderConfig = {
        ...prev,
        provider,
        endpointUrl: meta.defaultEndpoint || prev.endpointUrl,
        modelName: meta.defaultModel || prev.modelName,
      };
      saveAiProviderConfig(next);
      return next;
    });
    setDetectedLocalModels([]);
    setAiDetectStatus({ loading: false });
  }, []);

  const handleDetectLocalModels = useCallback(async () => {
    setAiDetectStatus({ loading: true, message: 'Buscando modelos locales...' });
    const res = await detectLocalAiModels(aiProviderConfig);
    setDetectedLocalModels(res.models);
    if (res.ok && res.models.length > 0 && !res.models.includes(aiProviderConfig.modelName)) {
      const preferredModel = res.models.find((m) => isVisionCapableModelName(m)) || res.models[0];
      updateAiConfig({ modelName: preferredModel });
    }
    setAiDetectStatus({
      loading: false,
      ok: res.ok,
      message: res.message,
    });
  }, [aiProviderConfig, updateAiConfig]);

  const applyDesignedBotanicalModel = (
    designed: AiPlantDesignResult,
    previewDataUrl = '',
    fallbackKingdom?: BotanicalKingdomId,
    fallbackSubfamily?: string
  ) => {
    // Refresh permanent custom elements, species & auto-saved modular parts lists
    setCustomElements(loadSavedCustomElements());
    setCustomSpeciesList(loadSavedCustomSpecies());
    setSavedPartModules(loadSavedPartsModules());

    setIsCanvasBlank(false);
    setActiveSavedModelId(null);
    setActiveHybridInfo(null);
    setActiveAiDesignInfo({
      name: designed.identifiedName,
      scientificName: designed.scientificName,
      summary: designed.reasoningSummary,
      previewDataUrl,
      providerUsed: designed.providerUsed,
      detectedKingdom:
        designed.detectedKingdom ||
        (aiSelectedKingdom !== 'auto' ? aiSelectedKingdom : fallbackKingdom),
      detectedSubfamily:
        designed.detectedSubfamily ||
        (aiSelectedSubfamily !== 'auto' ? aiSelectedSubfamily : fallbackSubfamily),
    });
    setCustomModelName(designed.identifiedName);
    setParams((prev) => ({
      ...designed.params,
      sunElevation: prev.sunElevation,
      sunAzimuth: prev.sunAzimuth,
    }));
    setQuality((prev) => ({
      ...prev,
      ecosystemBase: designed.recommendedBase,
      showGroundDisk: true,
      backgroundColor: designed.backgroundHex,
      groundColor: designed.groundHex,
    }));
    setAiModalOpen(false);
    selectPhase(designed.params.engine === 'custom_sculpt' ? 'sculpt' : 'anatomy');
    const newCount = designed.partLibraryReport?.newlySavedNames.length ?? 0;
    const reusedCount = designed.partLibraryReport?.reusedNames.length ?? 0;
    const partsNote =
      newCount > 0
        ? ` (+${newCount} parte${newCount > 1 ? 's' : ''} nueva${newCount > 1 ? 's' : ''} en Biblioteca)`
        : reusedCount > 0
        ? ` (${reusedCount} parte${reusedCount > 1 ? 's' : ''} reutilizada${reusedCount > 1 ? 's' : ''} de Biblioteca)`
        : '';
    showTempNotice(
      `Elemento "${designed.identifiedName}" creado con ${designed.providerUsed || 'IA'}${partsNote}`
    );
    window.setTimeout(() => {
      viewportRef.current?.setCameraPreset('overview');
      const thumb =
        viewportRef.current?.captureThumbnail(280, 190) ||
        previewDataUrl;
      const autoSavedEntry: SavedBotanicalModel = {
        id: `local_ai_${Date.now()}`,
        name: designed.identifiedName,
        scientificName: designed.scientificName,
        category: 'Creadas por IA & Combinación de Elementos',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        thumbnailDataUrl: thumb,
        params: { ...designed.params },
        backgroundColor: designed.backgroundHex,
        groundColor: designed.groundHex,
        stats: {
          triangles: stats.triangles,
          treeHeightM: stats.treeHeightM,
          crownDiameterM: stats.crownDiameterM,
        },
      };
      setSavedModels((prev) => {
        const next = [autoSavedEntry, ...prev];
        saveModelsToStorage(next);
        return next;
      });
    }, 220);
  };

  const handleCreateFromText = async () => {
    if (!textSpeciesPrompt.trim() || isGeneratingText || aiLoading) return;
    setIsGeneratingText(true);
    setAiError(null);
    try {
      const designed = await designPlantFromTextWithAI(textSpeciesPrompt, aiSelectedKingdom);
      applyDesignedBotanicalModel(designed, '');
    } catch (err: any) {
      setAiError(err?.message || 'Error creando especie desde texto con Gemini.');
    } finally {
      setIsGeneratingText(false);
    }
  };

  const handleRunAiPlantDesign = async () => {
    if (!aiPreparedImage || aiLoading || isGeneratingText) return;
    setAiLoading(true);
    setAiError(null);
    try {
      // Only lock [reino:...] / [subfamilia:...] when the user explicitly selects a category instead of 'auto'
      const hierarchyTag =
        aiSelectedKingdom !== 'auto'
          ? `[reino:${aiSelectedKingdom}]${
              aiSelectedSubfamily !== 'auto' ? `[subfamilia:${aiSelectedSubfamily}]` : ''
            }`
          : '';
      const combinedNotes = `${hierarchyTag} ${aiUserNotes}`.trim();
      const confirmedStep1ForDesign =
        !aiIdentifying &&
        aiIdentification &&
        (Boolean(aiIdentification.userEdited) ||
          !String(aiIdentification.providerUsed || '').startsWith('Pre-escaneo'))
          ? aiIdentification
          : null;
      const designed = await designPlantFromImageWithAI(
        aiPreparedImage,
        combinedNotes,
        aiProviderConfig,
        aiDirectPhotoSculpt,
        confirmedStep1ForDesign
      );
      applyDesignedBotanicalModel(
        designed,
        aiPreparedImage.previewDataUrl,
        aiPreparedImage.detectedKingdom,
        aiPreparedImage.detectedSubfamily
      );
    } catch (err: any) {
      setAiError(
        err?.message || 'Error al analizar la imagen con IA. Inténtalo de nuevo.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const inferDefaultCustomElement = useCallback((p: TreeParams): CustomBotanicalElement => {
    if (p.customElement) return p.customElement;
    const stemStructure: StemStructureType =
      p.engine === 'weeping'
        ? 'weeping_willow'
        : p.engine === 'palm'
        ? 'herbaceous_curved_stalk'
        : p.engine === 'bamboo'
        ? 'segmented_bamboo_equisetum'
        : p.engine === 'rosette'
        ? 'rosette_cluster'
        : p.engine === 'cactus'
        ? 'thorny_horn_crown'
        : 'sympodial_tree';
    const canopyElement: CanopyElementType =
      p.engine === 'palm'
        ? 'pinnate_fern_palm_fronds'
        : p.engine === 'rosette'
        ? 'succulent_fleshy_rosettes'
        : p.foliageType === 'blossom_clusters'
        ? 'custom_flower_corolla'
        : p.foliageType === 'alien_umbrella_caps'
        ? 'custom_fungi_cap'
        : p.foliageType === 'fronds_pinnate' || p.foliageType === 'fronds_palmate' || p.foliageType === 'fronds_fern'
        ? 'pinnate_fern_palm_fronds'
        : 'custom_leaf_lamina';
    const hangingElement: HangingElementType =
      p.engine === 'weeping' || p.foliageType === 'weeping_strands' ? 'weeping_filaments' : 'none';
    return {
      id: `elem_custom_${Date.now()}`,
      name: `Elemento Modular #${p.seed}`,
      scientificName: 'Botanica modularis sp.',
      description: 'Combinación modular de tallo, copa, superficie y filamentos.',
      createdAt: Date.now(),
      stemStructure,
      canopyElement,
      surfaceElement: 'smooth_striated',
      hangingElement,
      lobeCount: 6,
      cupDepth: 0.45,
      spiralTurns: 1.25,
      spiralArms: Math.max(2, p.branchCount || 5),
      stemCount: Math.max(2, p.branchCount || 5),
      trunkBentS: 0.25,
      branchSpread: 0.65,
      branchDroop: p.engine === 'weeping' ? 0.55 : 0.15,
      capDomeHeight: 0.56,
      capSpotDensity: 0.45,
      gillCount: 20,
      petalOpenness: 0.4,
      leafSerration: 0.35,
      thornDensity: p.engine === 'cactus' ? 0.75 : 0.1,
      thornLength: 0.9,
      filamentCount: hangingElement === 'none' ? 8 : 24,
      filamentLength: 1.2,
      padLayers: 6,
    };
  }, []);

  const updateCustomPart = useCallback(
    (patch: Partial<CustomBotanicalElement>) => {
      setIsCanvasBlank(false);
      setParams((prev) => {
        const base = inferDefaultCustomElement(prev);
        const touchesCanopyShape =
          patch.canopyElement !== undefined ||
          patch.petalContourProfile !== undefined ||
          patch.latheProfileRadii !== undefined ||
          patch.synthesizedHeadTopology !== undefined;
        return {
          ...prev,
          engine: 'composed_custom',
          foliageType:
            prev.engine === 'composed_custom' && prev.foliageType
              ? prev.foliageType
              : 'ai_custom_element',
          ...(touchesCanopyShape ? { customLeaf: undefined } : {}),
          customElement: {
            ...base,
            ...patch,
          },
        };
      });
    },
    [inferDefaultCustomElement]
  );

  const ensureSculptConfigForParams = useCallback(
    (p: TreeParams): CustomSculptTreeConfig => {
      if (p.engine === 'custom_sculpt' && p.sculptTree) {
        return p.sculptTree;
      }
      const preset = allCatalogSpecies.find((s) => s.id === p.presetId);
      return extractSculptConfigFromPreset(p, quality.polygonLod, preset?.name);
    },
    [allCatalogSpecies, quality.polygonLod]
  );

  const handleStartSculptFromScratch = useCallback(() => {
    markUserInteraction();
    setHighlightedPart(null);
    setIsCanvasBlank(false);
    setSelectedSculptLimbId(null);
    setActiveAiDesignInfo(null);
    setParams((prev) => ({
      ...prev,
      presetId: `custom_sculpt_blank_${Date.now().toString(36)}`,
      engine: 'custom_sculpt',
      foliageType: 'none',
      vineEnabled: false,
      ivyConfig: prev.ivyConfig ? { ...prev.ivyConfig, enabled: false } : undefined,
      trimmedPruneSpheres: [],
      freehandSplinePts: [],
      sculptTree: createBlankSculptConfig(),
    }));
    selectPhase('sculpt', { keepTool: true });
    setFreehandTool('sculpt_trunk');
    showTempNotice('Modo Desde Cero activo: dibuja el tronco en el visor 3D');
  }, [showTempNotice, selectPhase]);

  const handleLoadStarterSculptTemplate = useCallback(() => {
    markUserInteraction();
    setHighlightedPart(null);
    const starter = createStarterSculptConfig();
    setIsCanvasBlank(false);
    setSelectedSculptLimbId(starter.limbs[0]?.id || null);
    setParams((prev) => ({
      ...prev,
      presetId: `custom_sculpt_starter_${Date.now().toString(36)}`,
      engine: 'custom_sculpt',
      foliageType: 'none',
      vineEnabled: false,
      trimmedPruneSpheres: [],
      freehandSplinePts: [],
      sculptTree: starter,
    }));
    selectPhase('sculpt', { keepTool: true });
    setFreehandTool('sculpt_edit');
    showTempNotice('Plantilla base 3D cargada: añade ramas o mueve nodos');
  }, [showTempNotice, selectPhase]);

  const handleConvertPresetToSculpt = useCallback(() => {
    markUserInteraction();
    setHighlightedPart(null);
    setIsCanvasBlank(false);
    const preset = allCatalogSpecies.find((s) => s.id === params.presetId);
    const extracted = extractSculptConfigFromPreset(params, quality.polygonLod, preset?.name);
    setSelectedSculptLimbId(extracted.limbs[0]?.id || null);
    setParams((prev) => ({
      ...prev,
      presetId: prev.presetId.startsWith('custom_sculpt_')
        ? prev.presetId
        : `custom_sculpt_${prev.presetId}_${Date.now().toString(36)}`,
      engine: 'custom_sculpt',
      trimmedPruneSpheres: [],
      freehandSplinePts: [],
      sculptTree: extracted,
    }));
    selectPhase('sculpt', { keepTool: true });
    setFreehandTool('sculpt_edit');
    showTempNotice('Preset convertido a esqueleto 3D editable');
  }, [params, allCatalogSpecies, quality.polygonLod, showTempNotice, selectPhase]);

  const activateSculptTool = useCallback(
    (tool: FreehandToolMode) => {
      if (tool.startsWith('sculpt_') && params.engine !== 'custom_sculpt') {
        handleConvertPresetToSculpt();
      }
      if (tool === 'sculpt_edit' && !selectedSculptLimbId) {
        const curLimbs = params.sculptTree?.limbs;
        if (curLimbs && curLimbs.length > 0) {
          setSelectedSculptLimbId(curLimbs[0].id);
        }
      }
      setFreehandTool(tool);
    },
    [params.engine, params.sculptTree?.limbs, selectedSculptLimbId, handleConvertPresetToSculpt]
  );

  const handleUpdateSculptConfig = useCallback(
    (patch: Partial<CustomSculptTreeConfig>) => {
      setIsCanvasBlank(false);
      setParams((prev) => {
        const patchKeys = Object.keys(patch);
        const isVeteranOrKnotsOnly =
          prev.engine !== 'custom_sculpt' &&
          patchKeys.length > 0 &&
          patchKeys.every((k) => k === 'veteranTrunk' || k === 'knots');
        if (isVeteranOrKnotsOnly) {
          const baseSculpt = prev.sculptTree || createBlankSculptConfig();
          return {
            ...prev,
            sculptTree: {
              ...baseSculpt,
              ...patch,
            },
          };
        }
        const cur = ensureSculptConfigForParams(prev);
        const nextSculpt: CustomSculptTreeConfig = {
          ...cur,
          ...patch,
        };
        const touchesLimbShader =
          patch.trunkBarkType !== undefined ||
          patch.rootBarkType !== undefined ||
          patch.trunkColor !== undefined ||
          patch.rootColor !== undefined ||
          patch.trunkSecondaryColor !== undefined ||
          patch.leaves?.tonalMode !== undefined ||
          patch.leaves?.colorMain !== undefined ||
          patch.leaves?.colorTip !== undefined;
        if (touchesLimbShader && !patch.limbs && Array.isArray(nextSculpt.limbs)) {
          nextSculpt.limbs = nextSculpt.limbs.map((l) => {
            const isRoot = l.kind === 'root';
            const nl: SculptLimbNode = { ...l };
            if (isRoot) {
              if (patch.rootBarkType !== undefined) nl.barkTypeOverride = patch.rootBarkType;
              if (patch.rootColor !== undefined) nl.colorOverride = patch.rootColor;
            } else {
              if (patch.trunkBarkType !== undefined) nl.barkTypeOverride = patch.trunkBarkType;
              if (patch.trunkColor !== undefined) nl.colorOverride = patch.trunkColor;
            }
            if (patch.trunkSecondaryColor !== undefined) nl.secondaryColorOverride = patch.trunkSecondaryColor;
            if (patch.leaves?.tonalMode !== undefined) nl.leafTonalModeOverride = patch.leaves.tonalMode;
            if (patch.leaves?.colorMain !== undefined) nl.leafColorMainOverride = patch.leaves.colorMain;
            if (patch.leaves?.colorTip !== undefined) nl.leafColorTipOverride = patch.leaves.colorTip;
            return nl;
          });
        }
        return {
          ...prev,
          engine: 'custom_sculpt',
          barkType: patch.trunkBarkType ?? prev.barkType,
          colorTrunk: patch.trunkColor ?? prev.colorTrunk,
          tonalMode: patch.leaves?.tonalMode ?? prev.tonalMode,
          sculptTree: nextSculpt,
          windDirectionDeg: patch.windDirectionDeg ?? prev.windDirectionDeg,
        };
      });
    },
    [ensureSculptConfigForParams]
  );

  const handleAddSculptLimb = useCallback(
    (newLimb: SculptLimbNode) => {
      markUserInteraction();
      setIsCanvasBlank(false);
      setSelectedSculptLimbId(newLimb.id);
      setParams((prev) => {
        const cur = ensureSculptConfigForParams(prev);
        const existingTrunks = cur.limbs.filter((l) => l.kind === 'trunk');
        // Case A: First trunk drawn from scratch -> adopt its drawn height & radius so heightScale === 1.0 (zero stretch!)
        if (existingTrunks.length === 0 && newLimb.kind === 'trunk') {
          const maxDrawnY = Math.max(0.5, ...newLimb.points.map((pt) => pt.y));
          return {
            ...prev,
            engine: 'custom_sculpt',
            height: Number(maxDrawnY.toFixed(2)),
            radius: Number(Math.max(0.05, newLimb.radiusStart).toFixed(3)),
            sculptTree: {
              ...cur,
              limbs: [...cur.limbs, newLimb],
            },
          };
        }

        // Case B: Adding limbs onto an existing sculpt tree -> convert world-space drawn points back into
        // the tree's unscaled local space so generateCustomSculptTreeGeometries renders the exact drawn shape!
        let naturalTrunkHeight = 0;
        let naturalTrunkRadius = 0.35;
        existingTrunks.forEach((t) => {
          if (t.radiusStart > naturalTrunkRadius) naturalTrunkRadius = t.radiusStart;
          t.points.forEach((pt) => {
            if (pt.y > naturalTrunkHeight) naturalTrunkHeight = pt.y;
          });
        });
        if (naturalTrunkHeight < 0.5) naturalTrunkHeight = 5.0;
        const effHeight = prev.height > 0 ? prev.height : naturalTrunkHeight;
        const heightScale = effHeight / naturalTrunkHeight;
        const effRadius = prev.radius > 0 ? prev.radius : naturalTrunkRadius;
        const radiusScale = effRadius / naturalTrunkRadius;
        const widthScale = radiusScale * (1.0 + (heightScale - 1.0) * 0.15);
        const effRootLenMult = (prev.rootLength ?? 1.2) * (cur.rootLength ?? 1.0);
        const effRootThickMult = (prev.rootThickness ?? 1.0) * (cur.rootThickness ?? 1.0);

        const invLimb: SculptLimbNode =
          newLimb.kind === 'root'
            ? {
                ...newLimb,
                points: newLimb.points.map((pt) => ({
                  x: Number((pt.x / Math.max(0.05, effRootLenMult)).toFixed(3)),
                  y: Number((pt.y / Math.max(0.05, effRootLenMult)).toFixed(3)),
                  z: Number((pt.z / Math.max(0.05, effRootLenMult)).toFixed(3)),
                })),
                radiusStart: Number((newLimb.radiusStart / Math.max(0.05, effRootThickMult)).toFixed(3)),
                radiusEnd: Number((newLimb.radiusEnd / Math.max(0.05, effRootThickMult)).toFixed(3)),
              }
            : {
                ...newLimb,
                points: newLimb.points.map((pt) => ({
                  x: Number((pt.x / Math.max(0.05, widthScale)).toFixed(3)),
                  y: Number((pt.y / Math.max(0.05, heightScale)).toFixed(3)),
                  z: Number((pt.z / Math.max(0.05, widthScale)).toFixed(3)),
                })),
                radiusStart: Number((newLimb.radiusStart / Math.max(0.05, radiusScale)).toFixed(3)),
                radiusEnd: Number((newLimb.radiusEnd / Math.max(0.05, radiusScale)).toFixed(3)),
              };

        return {
          ...prev,
          engine: 'custom_sculpt',
          sculptTree: {
            ...cur,
            limbs: [...cur.limbs, invLimb],
          },
        };
      });
      if (newLimb.kind === 'trunk') {
        showTempNotice('Tronco dibujado: cambia a 🌿 Rama / Ramita para añadir ramas');
      } else if (newLimb.kind === 'root') {
        showTempNotice('Raíz añadida al tronco');
      } else {
        showTempNotice(`${newLimb.kind === 'twig' ? 'Ramita' : 'Rama'} Nv.${newLimb.level} añadida`);
      }
    },
    [ensureSculptConfigForParams]
  );

  const handleUpdateSculptLimb = useCallback(
    (limbId: string, patch: Partial<SculptLimbNode>) => {
      setParams((prev) => {
        const cur = ensureSculptConfigForParams(prev);
        return {
          ...prev,
          engine: 'custom_sculpt',
          sculptTree: {
            ...cur,
            limbs: cur.limbs.map((l) => (l.id === limbId ? { ...l, ...patch } : l)),
          },
        };
      });
    },
    [ensureSculptConfigForParams]
  );

  const handleUpdateSculptLimbPoint = useCallback(
    (limbId: string, pointIndex: number, pos: SculptControlPoint, _isFinal: boolean) => {
      setParams((prev) => {
        const cur = ensureSculptConfigForParams(prev);
        return {
          ...prev,
          engine: 'custom_sculpt',
          sculptTree: {
            ...cur,
            limbs: cur.limbs.map((l) => {
              if (l.id !== limbId) return l;
              if (pointIndex === 0 && l.parentId) {
                const parentLimb = cur.limbs.find((pLimb) => pLimb.id === l.parentId);
                if (parentLimb && parentLimb.points.length >= 2) {
                  let bestT = l.parentT ?? 0.5;
                  let bestDistSq = Infinity;
                  let bestAnchor = pos;
                  const segs = parentLimb.points.length - 1;
                  for (let seg = 0; seg < segs; seg++) {
                    const a = parentLimb.points[seg];
                    const b = parentLimb.points[seg + 1];
                    const abx = b.x - a.x;
                    const aby = b.y - a.y;
                    const abz = b.z - a.z;
                    const abLenSq = Math.max(1e-6, abx * abx + aby * aby + abz * abz);
                    const rawProj =
                      ((pos.x - a.x) * abx + (pos.y - a.y) * aby + (pos.z - a.z) * abz) /
                      abLenSq;
                    const localU = Math.max(0, Math.min(1, rawProj));
                    const cand = {
                      x: a.x + abx * localU,
                      y: a.y + aby * localU,
                      z: a.z + abz * localU,
                    };
                    const dx = cand.x - pos.x;
                    const dy = cand.y - pos.y;
                    const dz = cand.z - pos.z;
                    const dSq = dx * dx + dy * dy + dz * dz;
                    if (dSq < bestDistSq) {
                      bestDistSq = dSq;
                      bestT = Math.max(0.04, Math.min(0.98, (seg + localU) / segs));
                      bestAnchor = cand;
                    }
                  }
                  const oldBase = l.points[0] || bestAnchor;
                  const shiftX = bestAnchor.x - oldBase.x;
                  const shiftY = bestAnchor.y - oldBase.y;
                  const shiftZ = bestAnchor.z - oldBase.z;
                  const shiftedPts = l.points.map((pt, idx) =>
                    idx === 0
                      ? bestAnchor
                      : {
                          x: Number((pt.x + shiftX).toFixed(3)),
                          y: Number(Math.max(-0.08, pt.y + shiftY).toFixed(3)),
                          z: Number((pt.z + shiftZ).toFixed(3)),
                        }
                  );
                  return {
                    ...l,
                    parentT: Number(bestT.toFixed(3)),
                    points: shiftedPts,
                  };
                }
              }
              const nextPts = l.points.map((pt, idx) => (idx === pointIndex ? pos : pt));
              return { ...l, points: nextPts };
            }),
          },
        };
      });
    },
    [ensureSculptConfigForParams]
  );

  const handleDeleteSculptLimb = useCallback(
    (limbId: string) => {
      setParams((prev) => {
        const cur = ensureSculptConfigForParams(prev);
        const toDelete = new Set<string>([limbId]);
        let added = true;
        while (added) {
          added = false;
          for (const l of cur.limbs) {
            if (l.parentId && toDelete.has(l.parentId) && !toDelete.has(l.id)) {
              toDelete.add(l.id);
              added = true;
            }
          }
        }
        return {
          ...prev,
          engine: 'custom_sculpt',
          sculptTree: {
            ...cur,
            limbs: cur.limbs.filter((l) => !toDelete.has(l.id)),
          },
        };
      });
      if (selectedSculptLimbId === limbId) {
        setSelectedSculptLimbId(null);
      }
      showTempNotice('Extremidad eliminada junto con sus sub-ramas');
    },
    [ensureSculptConfigForParams, selectedSculptLimbId]
  );

  const handleAddWoodKnot = useCallback(
    (knot: ManualWoodKnot) => {
      setParams((prev) => {
        const cur = ensureSculptConfigForParams(prev);
        const curKnots = cur.knots || {
          enabled: true,
          density: 0.45,
          size: 0.85,
          holeDepth: 0.65,
          manualKnots: [],
        };
        const existing = curKnots.manualKnots || [];
        return {
          ...prev,
          engine: 'custom_sculpt',
          sculptTree: {
            ...cur,
            knots: {
              ...curKnots,
              enabled: true,
              manualKnots: [...existing.slice(-24), knot],
            },
          },
        };
      });
      showTempNotice('🪵 Nudo de madera esculpido en la rama');
    },
    [ensureSculptConfigForParams]
  );

  const handleRemoveWoodKnot = useCallback(
    (knotId: string) => {
      setParams((prev) => {
        const cur = ensureSculptConfigForParams(prev);
        if (!cur.knots?.manualKnots) return prev;
        return {
          ...prev,
          engine: 'custom_sculpt',
          sculptTree: {
            ...cur,
            knots: {
              ...cur.knots,
              manualKnots: cur.knots.manualKnots.filter((k) => k.id !== knotId),
            },
          },
        };
      });
      showTempNotice('🗑️ Nudo eliminado');
    },
    [ensureSculptConfigForParams]
  );

  const prehistoricPresets = allCatalogSpecies.filter(
    (s) => s.category === 'Flora Prehistórica (Paleozoico & Mesozoico)'
  );

  const speciesQueryNorm = speciesSearchQuery.trim().toLowerCase();
  const filteredSpecies = allCatalogSpecies.filter((s) => {
    if (selectedCategory !== 'Todas' && s.category !== selectedCategory) return false;
    if (selectedCategory === 'Flora Prehistórica (Paleozoico & Mesozoico)') {
      if (prehistoricEraFilter === 'paleozoic' && !s.description.includes('[Paleozoico')) {
        return false;
      }
      if (prehistoricEraFilter === 'mesozoic' && !s.description.includes('[Mesozoico')) {
        return false;
      }
    }
    if (
      speciesQueryNorm &&
      !s.name.toLowerCase().includes(speciesQueryNorm) &&
      !s.scientificName.toLowerCase().includes(speciesQueryNorm) &&
      !s.description.toLowerCase().includes(speciesQueryNorm) &&
      !s.category.toLowerCase().includes(speciesQueryNorm)
    ) {
      return false;
    }
    return true;
  });

  const underwaterBgPresets = BACKGROUND_PRESETS.filter((b) =>
    ['coral_reef_turquoise', 'kelp_emerald_depth', 'abyssal_trench'].includes(b.id)
  );

  const tonalModeNow: TonalShaderMode = params.tonalMode || 'natural_botanical';

  return {
    params,
    setParams,
    quality,
    setQuality,
    isCanvasBlank,
    setIsCanvasBlank,
    isOptimizerOpen,
    setIsOptimizerOpen,
    isCatalogStudioOpen,
    setIsCatalogStudioOpen,
    renderViewMode,
    setRenderViewMode,
    cacheVersion,
    setCacheVersion,
    historyStackRef,
    historyIndexRef,
    isApplyingHistoryRef,
    lastHistoryPushMsRef,
    historyMeta,
    setHistoryMeta,
    selectedCategory,
    setSelectedCategory,
    prehistoricEraFilter,
    setPrehistoricEraFilter,
    speciesSearchQuery,
    setSpeciesSearchQuery,
    activePhase,
    setActivePhase,
    librarySubTab,
    setLibrarySubTab,
    sidebarOpen,
    setSidebarOpen,
    sidebarWidth,
    setSidebarWidth,
    phaseWindowFloating,
    setPhaseWindowFloating,
    phaseWindowPos,
    setPhaseWindowPos,
    workspaceContainerRef,
    swapperPos,
    setSwapperPos,
    selectPhase,
    handleTogglePhaseFloating,
    stats,
    setStats,
    savedModels,
    setSavedModels,
    activeSavedModelId,
    setActiveSavedModelId,
    customModelName,
    setCustomModelName,
    saveNotice,
    setSaveNotice,
    livePresetThumbs,
    setLivePresetThumbs,
    activeHybridInfo,
    setActiveHybridInfo,
    aiModalOpen,
    setAiModalOpen,
    aiConfigTabOpen,
    setAiConfigTabOpen,
    aiProviderConfig,
    setAiProviderConfig,
    detectedLocalModels,
    setDetectedLocalModels,
    aiDetectStatus,
    setAiDetectStatus,
    aiPreparedImage,
    setAiPreparedImage,
    aiIdentification,
    setAiIdentification,
    aiIdentifying,
    setAiIdentifying,
    latestAiUploadPreviewRef,
    aiSelectedKingdom,
    setAiSelectedKingdom,
    aiSelectedSubfamily,
    setAiSelectedSubfamily,
    aiUserNotes,
    setAiUserNotes,
    aiDirectPhotoSculpt,
    setAiDirectPhotoSculpt,
    aiLoading,
    setAiLoading,
    aiError,
    setAiError,
    textSpeciesPrompt,
    setTextSpeciesPrompt,
    isGeneratingText,
    setIsGeneratingText,
    activeAiDesignInfo,
    setActiveAiDesignInfo,
    showAiStep2Inspector,
    setShowAiStep2Inspector,
    freehandTool,
    setFreehandTool,
    trimBrushRadiusM,
    setTrimBrushRadiusM,
    selectedSculptLimbId,
    setSelectedSculptLimbId,
    proceduralBranchNodes,
    setProceduralBranchNodes,
    selectedProceduralBranchId,
    setSelectedProceduralBranchId,
    proceduralBranchPickMode,
    setProceduralBranchPickMode,
    surfaceSculptMode,
    setSurfaceSculptMode,
    surfaceSculptRadius,
    setSurfaceSculptRadius,
    surfaceSculptFalloff,
    setSurfaceSculptFalloff,
    surfaceSculptStrength,
    setSurfaceSculptStrength,
    sculptFocusActiveLimb,
    setSculptFocusActiveLimb,
    sculptBrushRadius,
    setSculptBrushRadius,
    customElements,
    setCustomElements,
    savedPartModules,
    setSavedPartModules,
    newPartNameInput,
    setNewPartNameInput,
    partSearchQuery,
    setPartSearchQuery,
    partCategoryFilter,
    setPartCategoryFilter,
    swapperSubCat,
    setSwapperSubCat,
    swapperQuery,
    setSwapperQuery,
    activePartPicker,
    setActivePartPicker,
    customSpeciesList,
    setCustomSpeciesList,
    savedCustomLeaves,
    setSavedCustomLeaves,
    leafEditorDraft,
    setLeafEditorDraft,
    allLibraryLeaves,
    speciesDefaultLeaf,
    unifiedParts,
    filteredUnifiedParts,
    hiddenSpeciesIds,
    setHiddenSpeciesIds,
    allCatalogSpecies,
    viewportRef,
    mainViewportRef,
    swapperPanelRef,
    fileInputRef,
    aiFileInputRef,
    trunkSectionRef,
    canopySectionRef,
    rootsSectionRef,
    baseSectionRef,
    highlightedPart,
    setHighlightedPart,
    currentSpecies,
    handleRemoveSpecies,
    showTempNotice,
    handleUndo,
    handleRedo,
    handleClearCanvas,
    handleClearCache,
    handleApplyCustomLeaf,
    handleClearCustomLeaf,
    handleSaveCustomLeaf,
    handleDeleteCustomLeaf,
    handleOpenLeafInDesigner,
    handleViewportPartClick,
    updateParam,
    handleAssignBarkShader,
    handleDropShader,
    handleSaveCurrentSpeciesToCatalog,
    updateQuality,
    updateIvyConfig,
    normalizeLegacyPresetId,
    selectSpeciesPreset,
    handleSaveNewLocalModel,
    handleUpdateSavedModel,
    handleLoadSavedModel,
    handleDuplicateSavedModel,
    handleDeleteSavedModel,
    handleImportFileChange,
    applyTonalPalette,
    randomizePolychromeMottledStyle,
    applyBackgroundPreset,
    applyHdriEnvironment,
    randomizeSeed,
    generateHybridVegetation,
    generateHybridCandidates,
    applyHybridCandidate,
    runStep1Identification,
    handleSelectAiImageFile,
    updateAiConfig,
    handleSelectAiProvider,
    handleDetectLocalModels,
    applyDesignedBotanicalModel,
    handleCreateFromText,
    handleRunAiPlantDesign,
    inferDefaultCustomElement,
    updateCustomPart,
    ensureSculptConfigForParams,
    handleStartSculptFromScratch,
    handleLoadStarterSculptTemplate,
    handleConvertPresetToSculpt,
    activateSculptTool,
    handleUpdateSculptConfig,
    handleAddSculptLimb,
    handleUpdateSculptLimb,
    handleUpdateSculptLimbPoint,
    handleDeleteSculptLimb,
    handleAddWoodKnot,
    handleRemoveWoodKnot,
    prehistoricPresets,
    speciesQueryNorm,
    filteredSpecies,
    underwaterBgPresets,
    tonalModeNow,
  };
}

export type StudioState = ReturnType<typeof useStudioState>;
