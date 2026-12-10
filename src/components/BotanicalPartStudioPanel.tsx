import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { LeafDesignerPanel } from './LeafDesignerPanel';
import { FlowerDesignerPanel } from './FlowerDesignerPanel';
import { TrunkCrossSectionEditor } from './TrunkCrossSectionEditor';
import { SliderControl } from './studio/shared';
import {
  BARK_TYPE_META,
  CANOPY_ELEMENT_META,
  CURATED_BARK_TYPES,
  HANGING_ELEMENT_META,
  STEM_STRUCTURE_META,
  SURFACE_ELEMENT_META,
} from '../data/speciesCatalog';
import { DEFAULT_CUSTOM_LEAF_DESIGN } from '../data/leafLibrary';
import { DEFAULT_CUSTOM_FLOWER_DESIGN, clampFlowerDesign } from '../data/flowerLibrary';
import { DEFAULT_CUSTOM_ELEMENT } from '../engine/composedElementGenerator';
import type {
  BarkType,
  CanopyElementType,
  CustomBotanicalElement,
  HangingElementType,
  StemStructureType,
  SurfaceElementType,
  TreeParams,
} from '../types/botany';
import type { StudioState } from '../hooks/useStudioState';
import {
  deleteSavedPartModule,
  replaceSavedPartModules,
  saveCustomPartModule,
} from '../utils/aiPlantDesigner';
import { extractScopedElementPatch } from '../utils/partsLibrary';
import { renderIsolatedSavedPartThumbnail } from '../utils/real3DThumbRenderer';
import {
  generateRandomProBarkRecipe,
  listSavedProBarkRecipes,
  loadProBarkRecipeFromRegistry,
} from '../engine/proBarkSynthesizer';
import { synthesizeAndRegisterProBark } from '../engine/proceduralTextures';
import { AI_PROVIDER_META } from '../utils/ai/providerConfig';
import type { AiProviderId } from '../utils/ai/providerConfig';
import { sculptPartWithAI } from '../utils/ai/sculptPartFromText';

type PartTab = 'stem' | 'branches' | 'canopy' | 'surface' | 'hanging' | 'leaf' | 'flower';

const PART_TABS: Array<{ id: PartTab; label: string; icon: string }> = [
  { id: 'stem', label: 'Tronco', icon: '🌲' },
  { id: 'branches', label: 'Ramas', icon: '🌿' },
  { id: 'canopy', label: 'Copa', icon: '🌱' },
  { id: 'surface', label: 'Superficie', icon: '🪵' },
  { id: 'hanging', label: 'Colgantes', icon: '〰️' },
  { id: 'leaf', label: 'Hojas', icon: '🍃' },
  { id: 'flower', label: 'Flores', icon: '🌸' },
];

const cleanLabel = (label: string) => label.replace(/^\d+\.\s*✨?\s*/, '');

function randomBetween(min: number, max: number, digits = 2): number {
  return Number((min + Math.random() * (max - min)).toFixed(digits));
}

function randomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function BotanicalPartStudioPanel({
  studio,
  onClose,
  onOpenBarkShaderStudio,
}: {
  studio: StudioState;
  onClose: () => void;
  onOpenBarkShaderStudio?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<PartTab>('stem');
  const [partName, setPartName] = useState('');
  const [randomIntensity, setRandomIntensity] = useState<'subtle' | 'natural' | 'extreme'>('natural');
  const [isolatedMode, setIsolatedMode] = useState<boolean>(true);
  const [galleryFilter, setGalleryFilter] = useState<'all' | 'current'>('all');
  const [proBarkListVersion, setProBarkListVersion] = useState(0);
  const [sculptText, setSculptText] = useState('');
  const [sculptLoading, setSculptLoading] = useState(false);
  const [sculptError, setSculptError] = useState<string | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaModelsLoading, setOllamaModelsLoading] = useState(false);
  const { params } = studio;

  const initialParamsRef = useRef<TreeParams | null>(null);
  if (!initialParamsRef.current) {
    initialParamsRef.current = {
      ...params,
      ...(params.customElement ? { customElement: { ...params.customElement } } : {}),
      ...(params.customLeaf ? { customLeaf: { ...params.customLeaf } } : {}),
    };
  }

  // Ensure isolated part creation mode when mounting or switching tabs
  useEffect(() => {
    studio.setParams((prev) => {
      const ensuredEl = prev.customElement || studio.inferDefaultCustomElement(prev);
      return {
        ...prev,
        engine: 'composed_custom',
        foliageType: 'ai_custom_element',
        customElement: ensuredEl,
        isolatedPartPreview: isolatedMode ? activeTab : 'none',
      };
    });
  }, [activeTab, isolatedMode]);

  // Always clear isolated preview on unmount so closing via any control restores full tree view
  useEffect(() => {
    return () => {
      studio.setParams((prev) =>
        prev.isolatedPartPreview && prev.isolatedPartPreview !== 'none'
          ? { ...prev, isolatedPartPreview: 'none' }
          : prev
      );
    };
  }, []);

  // Migrate legacy full-viewport screenshots into isolated part-only thumbnails
  useEffect(() => {
    const needsUpgrade = studio.savedPartModules.some((m) => !m.isolatedThumbV2);
    if (!needsUpgrade) return;
    let changed = false;
    const upgraded = studio.savedPartModules.map((m) => {
      if (m.isolatedThumbV2) return m;
      const cleanShot = renderIsolatedSavedPartThumbnail(m.partType, m.element, {
        colorTrunk: params.colorTrunk,
        colorLeafMain: params.colorLeafMain,
        colorLeafTip: params.colorLeafTip,
        colorFlower: params.colorFlower,
        colorAccent: params.colorAccent,
        barkType: params.barkType,
        ...(m.treeParamsPatch || {}),
      });
      if (!cleanShot) return { ...m, isolatedThumbV2: true };
      changed = true;
      return { ...m, thumbnailDataUrl: cleanShot, isolatedThumbV2: true };
    });
    if (changed) {
      replaceSavedPartModules(upgraded);
      studio.setSavedPartModules(upgraded);
    }
  }, [studio.savedPartModules]);

  useEffect(() => {
    let cancelled = false;
    const loadOllamaModels = async () => {
      setOllamaModelsLoading(true);
      try {
        const response = await fetch('http://127.0.0.1:11434/api/tags', {
          signal: AbortSignal.timeout(3000),
        });
        if (!response.ok) return;
        const data = await response.json();
        const list: string[] = Array.isArray(data?.models)
          ? data.models
              .map((m: any) => String(m.name || m.model || ''))
              .filter(Boolean)
          : [];
        const preferredRank = (name: string) => {
          if (name.startsWith('qwen2.5-coder:7b')) return 0;
          if (name.startsWith('qwen2.5:7b')) return 1;
          if (name.startsWith('qwen2.5vl:7b')) return 2;
          if (name.startsWith('qwen3-vl:2b')) return 3;
          return 4;
        };
        const sorted = [...new Set(list)].sort((a, b) => preferredRank(a) - preferredRank(b));
        if (!cancelled) setOllamaModels(sorted);
      } catch {
        // Ollama no disponible: se mantiene solo la opción de nube / proveedor actual
      } finally {
        if (!cancelled) setOllamaModelsLoading(false);
      }
    };
    void loadOllamaModels();
    return () => {
      cancelled = true;
    };
  }, []);

  const element = params.customElement || studio.inferDefaultCustomElement(params);
  const allSavedModules = studio.savedPartModules.filter((module) =>
    ['stem', 'branches', 'canopy', 'surface', 'hanging', 'flower'].includes(module.partType)
  );
  const savedModules =
    galleryFilter === 'current' && activeTab !== 'leaf'
      ? allSavedModules.filter((m) => m.partType === (activeTab === 'flower' ? 'flower' : activeTab))
      : allSavedModules;
  const activeTabMeta = PART_TABS.find((tab) => tab.id === activeTab) || PART_TABS[0];
  const aiProvider = studio.aiProviderConfig.provider;
  const aiModel = studio.aiProviderConfig.modelName;
  const aiModelSelectValue =
    aiProvider === 'cloud_default' ? '__cloud__' : `${aiProvider}::${aiModel}`;

  const handleClearPartStudio = () => {
    // Reset sculpting leftovers but DO NOT leave the canvas blank: the user wants
    // a clean, visible base trunk to start from (by hand or with the AI).
    studio.handleClearCanvas();
    studio.setIsCanvasBlank(false);
    const neutralElement: CustomBotanicalElement = {
      ...DEFAULT_CUSTOM_ELEMENT,
      id: `el_blank_${Date.now()}`,
      name: 'Tronco base limpio',
      scientificName: 'Caudex neutrus',
      description: 'Tronco cilíndrico vertical de un solo tallo, sin ramas, listo para esculpir.',
      createdAt: Date.now(),
      // Single unbranched, nearly vertical stalk.
      stemStructure: 'herbaceous_curved_stalk',
      canopyElement: 'stem_hugging_leaves',
      surfaceElement: 'smooth_striated',
      hangingElement: 'none',
      synthesizedHeadTopology: 'none',
      synthesizedTipPrimitive: 'none',
      synthesizedBasalFoliage: 'none',
      stemCount: 1,
      primaryBranchCount: 0,
      branchSpread: 0,
      branchDroop: 0,
      branchChaos: 0,
      organicAxisNoise: 0,
      basalLean: 0,
      trunkBentS: 0.05,
      trunkLeanAngle: 0,
      trunkCurvePoints: [],
      crossSectionProfile: 'straight',
      fluteCount: 0,
      radialDepth: 0,
      radialSides: 16,
      twistAngle: 0,
      taperRatio: 0.85,
      padLayers: 1,
      lobeCount: 3,
      latheProfileRadii: undefined,
      petalContourProfile: undefined,
      spiralArms: 0,
      spiralTurns: 0,
      filamentCount: 0,
      filamentLength: 0,
    };
    studio.setParams((prev) => ({
      ...prev,
      customElement: neutralElement,
      customLeaf: null,
      customFlower: null,
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      isolatedPartPreview: isolatedMode ? activeTab : 'none',
    }));
    setPartName('');
    setSculptText('');
    setSculptError(null);
    studio.showTempNotice('🧹 Tronco base limpio: listo para esculpir desde cero');
  };

  const handleSelectSculptModel = (value: string) => {
    if (value === '__cloud__') {
      studio.updateAiConfig({
        provider: 'cloud_default',
        modelName: AI_PROVIDER_META.cloud_default.defaultModel,
        endpointUrl: '',
      });
      return;
    }
    const sep = value.indexOf('::');
    if (sep === -1) return;
    const provider = value.slice(0, sep) as AiProviderId;
    const modelName = value.slice(sep + 2);
    if (provider === 'ollama') {
      studio.updateAiConfig({
        provider: 'ollama',
        modelName,
        endpointUrl: studio.aiProviderConfig.endpointUrl || 'http://127.0.0.1:11434',
      });
    } else {
      studio.updateAiConfig({ provider, modelName });
    }
  };

  const handleSculptWithAI = async () => {
    const text = sculptText.trim();
    if (!text || sculptLoading) return;
    setSculptLoading(true);
    setSculptError(null);
    try {
      const result = await sculptPartWithAI({
        activeTab,
        userText: text,
        currentElement: element,
        currentLeaf: params.customLeaf,
        currentParams: params,
        aiConfig: studio.aiProviderConfig,
      });

      const elementPatch = { ...result.elementPatch };
      const paramsPatch = { ...result.paramsPatch };

      // Keep macro geometry aliases in sync both ways for immediate visual feedback.
      if (typeof paramsPatch.radius === 'number' && elementPatch.trunkRadius === undefined) {
        elementPatch.trunkRadius = paramsPatch.radius;
      }
      if (typeof paramsPatch.height === 'number' && elementPatch.trunkHeight === undefined) {
        elementPatch.trunkHeight = paramsPatch.height;
      }
      if (typeof elementPatch.trunkRadius === 'number' && paramsPatch.radius === undefined) {
        paramsPatch.radius = elementPatch.trunkRadius;
      }
      if (typeof elementPatch.trunkHeight === 'number' && paramsPatch.height === undefined) {
        paramsPatch.height = elementPatch.trunkHeight;
      }

      if (Object.keys(elementPatch).length > 0) {
        studio.updateCustomPart(elementPatch);
      }

      if (Object.keys(paramsPatch).length > 0) {
        studio.setParams((prev) => ({
          ...prev,
          ...paramsPatch,
        }));
      }

      if (Object.keys(result.leafPatch).length > 0) {
        const baseLeaf = params.customLeaf || studio.speciesDefaultLeaf || DEFAULT_CUSTOM_LEAF_DESIGN;
        const leafName = result.suggestedName
          ? `${result.suggestedName} (Hoja)`
          : `Hoja IA #${params.seed}`;
        studio.handleApplyCustomLeaf({
          ...baseLeaf,
          ...result.leafPatch,
          id: `leaf_ai_${Date.now()}`,
          name: leafName,
          isBuiltin: false,
        });
      }

      studio.setParams((prev) => ({
        ...prev,
        engine: 'composed_custom',
        foliageType: 'ai_custom_element',
        isolatedPartPreview: isolatedMode ? activeTab : 'none',
      }));

      if (result.flowerPatch && Object.keys(result.flowerPatch).length > 0) {
        const baseFlower = params.customFlower || DEFAULT_CUSTOM_FLOWER_DESIGN;
        const flowerName = result.suggestedName
          ? `${result.suggestedName} (Flor)`
          : `Flor IA #${params.seed}`;
        const nextFlower = clampFlowerDesign({
          ...baseFlower,
          ...result.flowerPatch,
          id: `flower_ai_${Date.now()}`,
          name: flowerName,
          isBuiltin: false,
        });
        studio.setParams((prev) => ({
          ...prev,
          engine: 'composed_custom',
          foliageType: 'ai_custom_element',
          customFlower: nextFlower,
          isolatedPartPreview: isolatedMode ? (activeTab === 'flower' ? 'flower' : activeTab) : 'none',
        }));
        studio.updateCustomPart({ canopyElement: 'custom_flower_corolla' });
      }

      if (result.suggestedName) {
        setPartName(result.suggestedName);
      }
      studio.showTempNotice(
        `✨ ${result.reasoning || 'Pieza esculpida'} · ${result.providerUsed}`
      );
      setSculptText('');
    } catch (err: any) {
      setSculptError(err?.message || 'No se pudo esculpir la pieza con IA.');
    } finally {
      setSculptLoading(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const stemOptions = useMemo(
    () =>
      (Object.keys(STEM_STRUCTURE_META) as StemStructureType[]).map((value) => ({
        value,
        label: cleanLabel(STEM_STRUCTURE_META[value].label),
      })),
    []
  );
  const barkOptions = useMemo(() => {
    const savedPro = listSavedProBarkRecipes();
    const proEntries = savedPro.map((entry) => ({
      value: entry.key as BarkType,
      label: `✨ ${cleanLabel(entry.label)}`,
    }));
    const activeBark = params.barkType;
    const hasActive =
      !activeBark ||
      CURATED_BARK_TYPES.includes(activeBark) ||
      proEntries.some((entry) => entry.value === activeBark);
    const activeExtra = !hasActive && activeBark
      ? [
          {
            value: activeBark,
            label: `✨ ${
              loadProBarkRecipeFromRegistry(String(activeBark))?.label ||
              cleanLabel(BARK_TYPE_META[activeBark]?.label || String(activeBark))
            }`,
          },
        ]
      : [];
    const curatedEntries = CURATED_BARK_TYPES.map((value) => ({
      value,
      label: cleanLabel(BARK_TYPE_META[value]?.label || value),
    }));
    return [...activeExtra, ...proEntries, ...curatedEntries];
  }, [proBarkListVersion, params.barkType]);

  const handleSelectBarkType = (value: BarkType) => {
    studio.updateParam('barkType', value);
    if (String(value).startsWith('custom_pro_bark_')) {
      studio.updateParam('colorTrunk', '#ffffff');
    }
  };

  const handleGenerateRandomShaderBark = () => {
    const { recipe, label } = generateRandomProBarkRecipe();
    const { barkKey } = synthesizeAndRegisterProBark(recipe, label, 512);
    studio.updateParam('barkType', barkKey);
    studio.updateParam('colorTrunk', '#ffffff');
    studio.updateParam('barkRoughness', 0.88);
    studio.updateParam('barkNormalRelief', 1.15);
    setProBarkListVersion((v) => v + 1);
    studio.showTempNotice(`🎲 ${label} (5 mapas PBR — Shader Editor)`);
  };

  const renderBarkShaderActions = () => (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        onClick={handleGenerateRandomShaderBark}
        className="flex-1 min-w-[140px] rounded-md border border-amber-500/40 bg-amber-950/35 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-900/50 transition-colors cursor-pointer"
        title="Sintetizar una corteza procedural aleatoria de 5 mapas PBR con el motor del Shader Editor"
      >
        🎲 Corteza Aleatoria (Shader)
      </button>
      {onOpenBarkShaderStudio && (
        <button
          type="button"
          onClick={onOpenBarkShaderStudio}
          className="rounded-md border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-200 transition-colors cursor-pointer"
          title="Abrir el Shader Editor para personalizar los 20 nodos PBR de esta corteza y volver al Taller 3D"
        >
          🎨 Shader Editor
        </button>
      )}
    </div>
  );
  const canopyOptions = useMemo(
    () =>
      (Object.keys(CANOPY_ELEMENT_META) as CanopyElementType[]).map((value) => ({
        value,
        label: cleanLabel(CANOPY_ELEMENT_META[value].label),
      })),
    []
  );
  const surfaceOptions = useMemo(
    () =>
      (Object.keys(SURFACE_ELEMENT_META) as SurfaceElementType[]).map((value) => ({
        value,
        label: cleanLabel(SURFACE_ELEMENT_META[value].label),
      })),
    []
  );
  const hangingOptions = useMemo(
    () =>
      (Object.keys(HANGING_ELEMENT_META) as HangingElementType[]).map((value) => ({
        value,
        label: cleanLabel(HANGING_ELEMENT_META[value].label),
      })),
    []
  );

  const visibleSurfaceOptions = useMemo(
    () => surfaceOptions.filter((o) => o.value !== 'smooth_striated'),
    [surfaceOptions]
  );
  const nonEmptyHangingOptions = useMemo(
    () => hangingOptions.filter((o) => o.value !== 'none'),
    [hangingOptions]
  );

  const generatePart = () => {
    if (activeTab === 'stem') {
      studio.updateCustomPart({
        stemStructure: randomItem(stemOptions).value,
        stemCount: Math.round(randomBetween(1, 8, 0)),
        trunkBentS: randomBetween(0.05, 0.9),
        branchSpread: randomBetween(0.55, 1.3),
        radialSides: Math.round(randomBetween(6, 24, 0)),
        crossSectionProfile: randomItem(['straight', 'fluted', 'concave', 'convex'] as const),
        fluteCount: Math.round(randomBetween(4, 14, 0)),
        radialDepth: randomBetween(0.1, 0.65),
        twistAngle: randomBetween(0, 0.65),
        taperRatio: randomBetween(0.45, 1.15),
      });
    } else if (activeTab === 'branches') {
      const count = Math.round(randomBetween(3, 10, 0));
      const spread = randomBetween(0.5, 1.4);
      const droop = randomBetween(0, 0.78);
      const chaos = randomBetween(0.05, 0.85);
      studio.updateCustomPart({
        primaryBranchCount: count,
        branchSpread: spread,
        branchDroop: droop,
        branchChaos: chaos,
      });
      studio.updateParam('branchCount', count);
      studio.updateParam('branchChaos', chaos);
      studio.updateParam('gravity', -droop * 0.55);
    } else if (activeTab === 'canopy') {
      studio.updateCustomPart({
        canopyElement: randomItem(canopyOptions).value,
        padLayers: Math.round(randomBetween(2, 10, 0)),
        lobeCount: Math.round(randomBetween(3, 12, 0)),
        petalOpenness: randomBetween(0.1, 0.9),
        petalCupping: randomBetween(0.1, 0.8),
      });
      studio.updateParam('leafScale', randomBetween(0.55, 1.45));
      studio.updateParam('leafDensity', Math.round(randomBetween(2, 8, 0)));
    } else if (activeTab === 'surface') {
      const surfPick = visibleSurfaceOptions.length > 0 ? randomItem(visibleSurfaceOptions) : randomItem(surfaceOptions);
      studio.updateCustomPart({
        surfaceElement: surfPick.value,
        thornDensity: randomBetween(0.2, 0.9),
        thornLength: randomBetween(0.35, 1.8),
        thornCurvature: randomBetween(0.05, 0.95),
      });
    } else if (activeTab === 'hanging') {
      const hangPick = nonEmptyHangingOptions.length > 0 ? randomItem(nonEmptyHangingOptions) : randomItem(hangingOptions);
      studio.updateCustomPart({
        hangingElement: hangPick.value,
        filamentCount: Math.round(randomBetween(10, 56, 0)),
        filamentLength: randomBetween(0.45, 2.8),
        spiralTurns: randomBetween(0.5, 2.3),
      });
    } else if (activeTab === 'leaf') {
      const baseLeaf =
        studio.allLibraryLeaves.length > 0
          ? randomItem(studio.allLibraryLeaves)
          : DEFAULT_CUSTOM_LEAF_DESIGN;
      studio.handleApplyCustomLeaf({
        ...baseLeaf,
        id: `leaf_var_${Date.now()}`,
        name: `${baseLeaf.name} (Var)`,
        isBuiltin: false,
        archBend: randomBetween(-0.25, 0.65),
        crossCup: randomBetween(0, 0.65),
        marginWave: randomBetween(0, 0.35),
        aspectRatio: randomBetween(0.35, 1.25),
      });
    }
    setPartName('');
  };

  const randomizeActiveTab = (tab: PartTab, intensity: 'subtle' | 'natural' | 'extreme') => {
    const factor = intensity === 'subtle' ? 0.15 : intensity === 'natural' ? 0.5 : 1.0;
    if (tab === 'stem') {
      const nextButtress =
        Math.random() > 0.45
          ? Math.round(Math.min(10, Math.max(3, (element.buttressCount ?? 5) + (Math.random() - 0.5) * 4 * factor)))
          : 0;
      studio.updateCustomPart({
        stemStructure: randomItem(stemOptions).value,
        radialSides: Math.round(Math.min(64, Math.max(3, (element.radialSides ?? 8) + (Math.random() - 0.5) * 16 * factor))),
        crossSectionProfile: randomItem(['straight', 'fluted', 'concave', 'convex'] as const),
        fluteCount: Math.round(Math.min(24, Math.max(3, (element.fluteCount ?? 6) + (Math.random() - 0.5) * 10 * factor))),
        radialDepth: Number(Math.min(1, Math.max(-1, (element.radialDepth ?? 0.2) + (Math.random() - 0.5) * 0.8 * factor)).toFixed(2)),
        trunkBentS: Number(Math.min(1, Math.max(0, (element.trunkBentS ?? 0.32) + (Math.random() - 0.5) * 0.6 * factor)).toFixed(2)),
        twistAngle: Number(Math.min(1, Math.max(0, (element.twistAngle ?? 0) + (Math.random() - 0.5) * 0.8 * factor)).toFixed(2)),
        taperRatio: Number(Math.min(1.5, Math.max(0.2, (element.taperRatio ?? 0.75) + (Math.random() - 0.5) * 0.5 * factor)).toFixed(2)),
        buttressCount: nextButtress,
        buttressProjection: nextButtress >= 3 ? Number(randomBetween(0.25, 0.85 * factor + 0.25).toFixed(2)) : 0,
        organicAxisNoise: Number(Math.min(1, Math.max(0, (element.organicAxisNoise ?? 0.15) + (Math.random() - 0.3) * 0.5 * factor)).toFixed(2)),
        basalLean: Number(Math.min(0.6, Math.max(0, (element.basalLean ?? 0) + (Math.random() - 0.5) * 0.35 * factor)).toFixed(2)),
        ...((element.stemCount ?? 1) > 1 && Math.random() > 0.5
          ? { stemBraidTurns: Number(randomBetween(0.4, 2.2 * factor + 0.4).toFixed(1)) }
          : {}),
        ...(Math.random() > 0.75
          ? { internodeRingCount: Math.round(randomBetween(8, 26, 0)) }
          : {}),
      });
    } else if (tab === 'branches') {
      const count = Math.round(Math.min(12, Math.max(2, (element.primaryBranchCount ?? 5) + (Math.random() - 0.5) * 6 * factor)));
      const nextDroop = Number(Math.min(0.85, Math.max(0, (element.branchDroop ?? 0.1) + (Math.random() - 0.5) * 0.5 * factor)).toFixed(2));
      const nextChaos = Number(Math.min(1, Math.max(0, (element.branchChaos ?? 0) + (Math.random() - 0.5) * 0.8 * factor)).toFixed(2));
      studio.updateCustomPart({
        primaryBranchCount: count,
        branchSpread: Number(Math.min(1.4, Math.max(0.4, (element.branchSpread ?? 0.85) + (Math.random() - 0.5) * 0.6 * factor)).toFixed(2)),
        branchDroop: nextDroop,
        branchChaos: nextChaos,
      });
      studio.updateParam('branchCount', count);
      studio.updateParam('branchChaos', nextChaos);
      studio.updateParam('gravity', -nextDroop * 0.55);
    } else if (tab === 'canopy') {
      studio.updateCustomPart({
        canopyElement: randomItem(canopyOptions).value,
        padLayers: Math.round(Math.min(12, Math.max(1, (element.padLayers ?? 5) + (Math.random() - 0.5) * 6 * factor))),
        lobeCount: Math.round(Math.min(16, Math.max(3, (element.lobeCount ?? 6) + (Math.random() - 0.5) * 8 * factor))),
        petalOpenness: Number(Math.min(1, Math.max(0.1, (element.petalOpenness ?? 0.5) + (Math.random() - 0.5) * 0.7 * factor)).toFixed(2)),
        petalCupping: Number(Math.min(1, Math.max(0, (element.petalCupping ?? 0.4) + (Math.random() - 0.5) * 0.7 * factor)).toFixed(2)),
      });
    } else if (tab === 'surface') {
      const surfPick = visibleSurfaceOptions.length > 0 ? randomItem(visibleSurfaceOptions) : randomItem(surfaceOptions);
      studio.updateCustomPart({
        surfaceElement: surfPick.value,
        thornDensity: Number(Math.min(1, Math.max(0.1, (element.thornDensity ?? 0.25) + (Math.random() - 0.5) * 0.8 * factor)).toFixed(2)),
        thornLength: Number(Math.min(2, Math.max(0.15, (element.thornLength ?? 0.9) + (Math.random() - 0.5) * 1.0 * factor)).toFixed(2)),
        thornCurvature: Number(Math.min(1, Math.max(0, (element.thornCurvature ?? 0.3) + (Math.random() - 0.5) * 0.8 * factor)).toFixed(2)),
      });
    } else if (tab === 'hanging') {
      const hangPick = nonEmptyHangingOptions.length > 0 ? randomItem(nonEmptyHangingOptions) : randomItem(hangingOptions);
      studio.updateCustomPart({
        hangingElement: hangPick.value,
        filamentCount: Math.round(Math.min(80, Math.max(4, (element.filamentCount ?? 24) + (Math.random() - 0.5) * 30 * factor))),
        filamentLength: Number(Math.min(4, Math.max(0.2, (element.filamentLength ?? 1.2) + (Math.random() - 0.5) * 1.5 * factor)).toFixed(2)),
        spiralTurns: Number(Math.min(4, Math.max(0.2, (element.spiralTurns ?? 1.25) + (Math.random() - 0.5) * 1.6 * factor)).toFixed(2)),
      });
    }
    studio.showTempNotice(`🎲 Pestaña "${PART_TABS.find(t => t.id === tab)?.label}" aleatorizada (${intensity})`);
  };

  const loadSavedPart = (moduleId: string) => {
    const module = allSavedModules.find((item) => item.id === moduleId);
    if (!module) return;
    const tab: PartTab =
      module.partType === 'branches'
        ? 'branches'
        : module.partType === 'stem'
        ? 'stem'
        : module.partType === 'surface'
        ? 'surface'
        : module.partType === 'hanging'
        ? 'hanging'
        : module.partType === 'flower'
        ? 'flower'
        : 'canopy';
    setActiveTab(tab);
    if (module.partType === 'flower') {
      studio.updateCustomPart({ ...(extractScopedElementPatch(module.partType, module.element) as any), canopyElement: 'custom_flower_corolla' });
    } else {
      studio.updateCustomPart(extractScopedElementPatch(module.partType, module.element));
    }
    if (module.treeParamsPatch || module.partType === 'flower') {
      studio.setParams((prev) => ({
        ...prev,
        ...(module.treeParamsPatch || {}),
        engine: 'composed_custom',
        foliageType: 'ai_custom_element',
        ...(module.partType === 'flower'
          ? { customFlower: (module.treeParamsPatch as any)?.customFlower ?? prev.customFlower ?? null }
          : {}),
        isolatedPartPreview: isolatedMode ? tab : 'none',
      }));
    }
    setPartName(module.name);
    studio.showTempNotice(`Pieza "${module.name}" aplicada al visor`);
  };

  const getTreeParamsPatch = (): Partial<TreeParams> | undefined => {
    if (activeTab === 'branches') {
      return {
        branchCount: params.branchCount,
        branchChaos: params.branchChaos,
        angle: params.angle,
        gravity: params.gravity,
      };
    }
    if (activeTab === 'canopy') {
      return {
        leafScale: params.leafScale,
        leafDensity: params.leafDensity,
      };
    }
    if (activeTab === 'stem') {
      return {
        radius: params.radius,
        barkType: params.barkType,
        colorTrunk: params.colorTrunk,
      };
    }
    return undefined;
  };

  const savePart = () => {
    if (activeTab === 'leaf' || activeTab === 'flower') return;
    const name = partName.trim() || `${activeTabMeta.label} #${params.seed}`;
    const moduleType = activeTab === 'branches' ? 'branches' : activeTab;

    let thumbUrl: string | undefined = undefined;
    try {
      const shot = renderIsolatedSavedPartThumbnail(moduleType, { ...element, name }, params);
      if (shot) thumbUrl = shot;
    } catch {
      // ignore thumbnail capture error
    }

    const socketAnchor = { x: 0, y: 0.1, z: 0 }; // Default connection pivot (base collar / petiole base)
    const socketDirection = { x: 0, y: 1, z: 0 }; // Default normal / outward alignment vector
    const nextModules = saveCustomPartModule(
      name,
      moduleType,
      { ...element, name },
      getTreeParamsPatch(),
      socketAnchor,
      socketDirection,
      thumbUrl,
      true
    );
    studio.setSavedPartModules(nextModules);
    const wasSaved = nextModules.some(
      (module) => module.name === name && module.element.id === element.id
    );
    if (!wasSaved) {
      studio.showTempNotice('No se pudo guardar la pieza. Revisa el almacenamiento local.');
      return;
    }
    setPartName(name);
    studio.showTempNotice(`💾 Pieza "${name}" guardada con miniatura y pivote de anclaje`);
  };

  const updateBranches = (patch: {
    primaryBranchCount?: number;
    branchSpread?: number;
    branchDroop?: number;
    branchChaos?: number;
  }) => {
    studio.updateCustomPart(patch);
    if (patch.primaryBranchCount !== undefined) {
      studio.updateParam('branchCount', patch.primaryBranchCount);
    }
    if (patch.branchChaos !== undefined) {
      studio.updateParam('branchChaos', patch.branchChaos);
    }
    if (patch.branchDroop !== undefined) {
      studio.updateParam('gravity', -patch.branchDroop * 0.55);
    }
  };

  const renderSelect = (
    label: string,
    value: string,
    options: Array<{ value: string; label: string }>,
    onChange: (value: string) => void
  ) => (
    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full bg-[#0b1119] border border-slate-700 rounded px-2 py-1.5 text-[11px] text-slate-100 focus:outline-none focus:border-emerald-500"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section
      aria-label="Taller de piezas botánicas 3D"
      className="flex flex-col gap-2 text-slate-200"
    >
        {/* Compact Mode & Session Controls (Single bar — StudioPhaseWindow already owns the outer titlebar) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-cyan-500/35 bg-[#111a27] px-2 py-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsolatedMode((v) => !v)}
              title="Alterna entre diseñar solo la pieza actual en el visor o verla montada en el árbol completo"
              className={`rounded border px-2 py-1 text-[10px] font-semibold cursor-pointer transition-colors ${
                isolatedMode
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
              }`}
            >
              {isolatedMode ? '🔬 Vista Aislada' : '🌳 Ver en Árbol'}
            </button>
            <button
              type="button"
              onClick={handleClearPartStudio}
              title="Vacía la pieza actual del visor, limpia el texto y los mensajes de IA, y deja el taller listo para esculpir desde cero"
              className="rounded border border-rose-500/45 bg-rose-950/40 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-900/60 cursor-pointer"
            >
              🧹 Limpiar
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                if (initialParamsRef.current) {
                  studio.setParams({
                    ...initialParamsRef.current,
                    isolatedPartPreview: 'none',
                  });
                }
                studio.showTempNotice('Árbol original restaurado');
                onClose();
              }}
              title="Descarta los cambios temporales en el visor y restaura el árbol anterior (tus piezas guardadas permanecen en la biblioteca)"
              className="rounded border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              ↩ Restaurar
            </button>
            <button
              type="button"
              onClick={() => {
                studio.setParams((prev) => ({ ...prev, isolatedPartPreview: 'none' }));
                onClose();
              }}
              title="Mantiene los cambios aplicados al árbol completo y cierra el Taller 3D"
              className="rounded border border-emerald-500/50 bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/35 cursor-pointer"
            >
              ✓ Aplicar
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-fuchsia-500/35 bg-[#1a1527] p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-fuchsia-200">
            <span className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
              Asistente IA de Esculpido por Texto
            </span>
            <select
              value={aiModelSelectValue}
              onChange={(e) => handleSelectSculptModel(e.target.value)}
              title="Modelo de IA para esculpir la pieza"
              className="max-w-[170px] rounded border border-fuchsia-500/30 bg-fuchsia-500/10 px-1.5 py-0.5 text-[9px] text-fuchsia-200 focus:outline-none focus:border-fuchsia-400 cursor-pointer"
            >
              <option value="__cloud__">☁️ Nube</option>
              {ollamaModelsLoading && (
                <option value="" disabled>
                  Cargando modelos...
                </option>
              )}
              {ollamaModels.map((modelName) => (
                <option key={modelName} value={`ollama::${modelName}`}>
                  🦙 {modelName}
                </option>
              ))}
              {aiProvider === 'ollama' && !ollamaModels.includes(aiModel) && (
                <option value={`ollama::${aiModel}`}>🦙 {aiModel}</option>
              )}
              {aiProvider !== 'ollama' && aiProvider !== 'cloud_default' && (
                <option value={`${aiProvider}::${aiModel}`}>
                  {AI_PROVIDER_META[aiProvider]?.shortLabel || aiProvider} ({aiModel})
                </option>
              )}
            </select>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={sculptText}
              onChange={(e) => setSculptText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSculptWithAI();
                }
              }}
              disabled={sculptLoading}
              placeholder="Ej: Hoja alienígena en espiral con venas neón, o haz el tronco más retorcido..."
              className="flex-1 min-w-0 rounded border border-slate-700 bg-[#0d141d] px-2 py-1.5 text-[10px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-fuchsia-400 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => void handleSculptWithAI()}
              disabled={sculptLoading || !sculptText.trim()}
              className="shrink-0 rounded border border-fuchsia-400/60 bg-fuchsia-500/25 px-2.5 py-1.5 text-[10px] font-bold text-fuchsia-100 hover:bg-fuchsia-500/40 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1"
            >
              {sculptLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {sculptLoading ? 'Esculpiendo...' : '✨ Esculpir con IA'}
            </button>
          </div>
          {sculptError && (
            <p className="rounded border border-rose-500/40 bg-rose-950/40 px-2 py-1 text-[10px] text-rose-200">
              {sculptError}
            </p>
          )}
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-slate-800 px-1 py-1.5">
          {PART_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 rounded-md border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-800 bg-[#111a27] text-slate-400 hover:text-slate-100'
              }`}
            >
              <span className="mr-1">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-950/20 px-2.5 py-1.5">
            <div className="text-[10px] text-emerald-200/90 leading-tight">
              <strong className="text-emerald-200">✨ Diseño individual:</strong>{' '}
              {isolatedMode ? `Solo ${activeTabMeta.label}` : 'Árbol completo'}
            </div>
            <button
              type="button"
              onClick={() => {
                studio.setParams((prev) => ({
                  ...prev,
                  engine: 'composed_custom',
                  foliageType: 'ai_custom_element',
                  seed: Math.floor(Math.random() * 99999),
                  isolatedPartPreview: isolatedMode ? activeTab : 'none',
                }));
                generatePart();
                studio.showTempNotice(`✨ Nueva variación de ${activeTabMeta.label} generada`);
              }}
              className="shrink-0 rounded-md border border-emerald-400/60 bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-100 hover:bg-emerald-500/35 transition-colors cursor-pointer"
            >
              ⚡ Nueva Pieza
            </button>
          </div>

          {allSavedModules.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-[#0b1119] p-2">
              <div className="flex items-center justify-between gap-1 text-[10px] text-slate-300">
                <span className="font-bold text-slate-200">
                  Guardadas ({savedModules.length}/{allSavedModules.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setGalleryFilter((f) => (f === 'all' ? 'current' : 'all'))}
                    className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white cursor-pointer"
                  >
                    {galleryFilter === 'all' ? 'Todas' : activeTabMeta.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      studio.setPartCategoryFilter(activeTab === 'branches' ? 'stem' : activeTab);
                      studio.selectPhase('library');
                      onClose();
                    }}
                    className="rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
                  >
                    📚 Biblioteca
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {savedModules.map((module) => {
                  const partTypeBadgeMap: Record<string, { label: string; color: string }> = {
                    stem: { label: 'Tronco', color: 'bg-slate-950/85 backdrop-blur-sm text-amber-300 border-amber-400/60' },
                    branches: { label: 'Ramas', color: 'bg-slate-950/85 backdrop-blur-sm text-emerald-300 border-emerald-400/60' },
                    canopy: { label: 'Copa', color: 'bg-slate-950/85 backdrop-blur-sm text-sky-300 border-sky-400/60' },
                    surface: { label: 'Superficie', color: 'bg-slate-950/85 backdrop-blur-sm text-purple-300 border-purple-400/60' },
                    hanging: { label: 'Colgantes', color: 'bg-slate-950/85 backdrop-blur-sm text-pink-300 border-pink-400/60' },
                  };
                  const badge = partTypeBadgeMap[module.partType] || { label: module.partType, color: 'bg-slate-700 text-slate-200 border-slate-600' };
                  return (
                    <div
                      key={module.id}
                      onClick={() => loadSavedPart(module.id)}
                      className="group relative flex flex-col overflow-hidden rounded border border-slate-700/80 bg-[#111a27] p-1.5 text-left hover:border-emerald-400 cursor-pointer transition-all"
                    >
                      <div className="relative h-14 w-full bg-[#2c3a4f] rounded overflow-hidden flex items-center justify-center">
                        {module.thumbnailDataUrl ? (
                          <img src={module.thumbnailDataUrl} alt={module.name} className="h-full w-full object-contain" />
                        ) : (
                          <span className="text-[14px]">🌱</span>
                        )}
                        <span className={`absolute top-0.5 left-0.5 rounded px-1 py-0.5 text-[8px] font-semibold border ${badge.color}`}>
                          {badge.label}
                        </span>
                        <button
                          type="button"
                          title="Eliminar pieza guardada"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = deleteSavedPartModule(module.id);
                            studio.setSavedPartModules(next);
                            studio.showTempNotice(`Pieza "${module.name}" eliminada`);
                          }}
                          className="absolute top-0.5 right-0.5 hidden group-hover:flex w-4 h-4 items-center justify-center rounded bg-rose-950/90 text-[9px] text-rose-200 border border-rose-500/50 hover:bg-rose-700 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                      <span className="mt-1 truncate text-[10px] font-medium text-slate-200 group-hover:text-emerald-300" title={module.name}>
                        {module.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Polygon Budget / LOD Counter */}
          <div className="flex items-center justify-between rounded bg-[#0b1119] border border-slate-800 px-2.5 py-1.5 text-[10px] text-slate-300">
            <span className="text-slate-400">Presupuesto Polígonos (LOD):</span>
            <span className="font-mono text-emerald-300 font-semibold">
              {studio.stats.triangles.toLocaleString()} tris • {studio.stats.vertices.toLocaleString()} verts
            </span>
          </div>

          {activeTab === 'leaf' ? (
            <div className="space-y-2">
              <p className="rounded-md border border-slate-800 bg-[#111a27] p-2 text-[10px] text-slate-400">
                Diseña contorno, margen, lóbulos, composición y nerviación en 2D; aplica la malla de hoja al árbol cuando esté lista.
              </p>
              <LeafDesignerPanel
                activeLeaf={params.customLeaf}
                speciesLeaf={studio.speciesDefaultLeaf}
                isAppliedToTree={Boolean(params.customLeaf)}
                libraryLeaves={studio.allLibraryLeaves}
                onApplyLeafToTree={studio.handleApplyCustomLeaf}
                onClearLeafFromTree={studio.handleClearCustomLeaf}
                onSaveLeafToLibrary={studio.handleSaveCustomLeaf}
                onDeleteLeafFromLibrary={studio.handleDeleteCustomLeaf}
                initialDraftLeaf={studio.leafEditorDraft}
              />
            </div>
          ) : activeTab === 'flower' ? (
            <div className="space-y-2">
              <p className="rounded-md border border-slate-800 bg-[#111a27] p-2 text-[10px] text-slate-400">
                Diseña una flor 3D paramétrica completa: simetría, corola, pétalo por puntos, órganos reproductores, cáliz/inflorescencia y patrón de color.
              </p>
              <FlowerDesignerPanel
                value={params.customFlower || DEFAULT_CUSTOM_FLOWER_DESIGN}
                onChange={(next) => {
                  studio.setParams((prev) => ({ ...prev, engine: 'composed_custom', foliageType: 'ai_custom_element', customFlower: next, isolatedPartPreview: isolatedMode ? 'flower' : 'none' }));
                }}
                onApplyToTree={(next) => {
                  studio.updateCustomPart({ canopyElement: 'custom_flower_corolla' });
                  studio.setParams((prev) => ({ ...prev, engine: 'composed_custom', foliageType: 'ai_custom_element', customFlower: next, isolatedPartPreview: isolatedMode ? 'flower' : 'none' }));
                  studio.showTempNotice('🌸 Flor aplicada al árbol');
                }}
                onSaveToLibrary={(next) => {
                  const name = partName.trim() || next.name || `Flor #${params.seed}`;
                  const flowerToSave = { ...next, id: `flower_${Date.now()}`, name, isBuiltin: false };
                  studio.updateCustomPart({ canopyElement: 'custom_flower_corolla' });
                  studio.setParams((prev) => ({ ...prev, customFlower: flowerToSave }));
                  const socketAnchor = { x: 0, y: 0.1, z: 0 };
                  const socketDirection = { x: 0, y: 1, z: 0 };
                  let thumbUrl: string | undefined;
                  try { thumbUrl = renderIsolatedSavedPartThumbnail('flower' as any, { ...element, name }, { ...params, customFlower: flowerToSave }) || undefined; } catch {}
                  const nextModules = saveCustomPartModule(name, 'flower' as any, { ...element, name, canopyElement: 'custom_flower_corolla' } as any, { customFlower: flowerToSave, leafScale: params.leafScale } as any, socketAnchor, socketDirection, thumbUrl, true);
                  studio.setSavedPartModules(nextModules);
                  setPartName(name);
                  studio.showTempNotice(`💾 Flor "${name}" guardada en Biblioteca`);
                }}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-md border border-amber-500/35 bg-amber-950/15 p-2">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-200">
                  <span>🎲</span> Aleatorizar {activeTabMeta.label}
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="flex bg-[#0b1119] rounded border border-slate-700 p-0.5 text-[9px]">
                    {(['subtle', 'natural', 'extreme'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setRandomIntensity(lvl)}
                        className={`px-1.5 py-0.5 rounded capitalize ${
                          randomIntensity === lvl
                            ? 'bg-amber-500/30 text-amber-200 font-bold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lvl === 'subtle' ? 'Sutil' : lvl === 'natural' ? 'Natural' : 'Extremo'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => randomizeActiveTab(activeTab, randomIntensity)}
                    className="rounded bg-amber-500/25 border border-amber-400/60 px-2 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-500/40 transition-colors"
                  >
                    🎲 Aleatorio
                  </button>
                </div>
              </div>

              {activeTab === 'stem' && (
                <>
                  {renderSelect('Tipo de tallo / tronco', element.stemStructure, stemOptions, (value) =>
                    studio.updateCustomPart({ stemStructure: value as StemStructureType })
                  )}
                  <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
                    {renderSelect('Corteza PBR', params.barkType, barkOptions, (value) =>
                      handleSelectBarkType(value as BarkType)
                    )}
                    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                      <span>Color</span>
                      <input
                        type="color"
                        value={params.colorTrunk || '#583e2a'}
                        onChange={(e) => studio.updateParam('colorTrunk', e.target.value)}
                        title="Color base de la madera / corteza"
                        className="h-[30px] w-10 cursor-pointer rounded border border-slate-700 bg-[#0b1119] p-0.5"
                      />
                    </label>
                  </div>
                  {renderBarkShaderActions()}
                  <div className="grid grid-cols-2 gap-2">
                    <SliderControl
                      label="Altura (m)"
                      value={params.height}
                      min={1.2}
                      max={16}
                      step={0.2}
                      onChange={(value) => studio.updateParam('height', value)}
                    />
                    <SliderControl
                      label="Grosor base"
                      value={params.radius}
                      min={0.08}
                      max={1.8}
                      step={0.02}
                      onChange={(value) => studio.updateParam('radius', value)}
                    />
                  </div>
                  <SliderControl
                    label="Tallos principales"
                    value={element.stemCount ?? 3}
                    min={1}
                    max={12}
                    step={1}
                    onChange={(value) => studio.updateCustomPart({ stemCount: value })}
                  />
                  <SliderControl
                    label="Lados radiales / Resolución geométrica"
                    value={element.radialSides ?? 8}
                    min={3}
                    max={64}
                    step={1}
                    onChange={(value) => studio.updateCustomPart({ radialSides: value })}
                  />
                  {renderSelect(
                    'Perfil de Sección Transversal',
                    element.crossSectionProfile || 'straight',
                    [
                      { value: 'straight', label: 'Recto (Circular/Poligonal)' },
                      { value: 'fluted', label: 'Estriado / Acanalado (Puntas)' },
                      { value: 'concave', label: 'Cóncavo (Ranurado)' },
                      { value: 'convex', label: 'Convexo (Lobulado / Contrafuerte)' },
                      { value: 'custom_polygon', label: 'Personalizado 2D (Editor Gráfico por Puntos)' },
                    ],
                    (value) => studio.updateCustomPart({ crossSectionProfile: value as any })
                  )}
                  {element.crossSectionProfile === 'custom_polygon' ? (
                    <TrunkCrossSectionEditor
                      points={(element.crossSectionPoints || []).map((p: any) =>
                        Array.isArray(p) ? { x: Number(p[0]) || 0, y: Number(p[1]) || 0 } : { x: Number(p?.x) || 0, y: Number(p?.y) || 0 }
                      )}
                      onChange={(pts) =>
                        studio.updateCustomPart({
                          crossSectionProfile: 'custom_polygon',
                          crossSectionPoints: pts,
                        })
                      }
                    />
                  ) : (
                    element.crossSectionProfile &&
                    element.crossSectionProfile !== 'straight' && (
                      <>
                        <SliderControl
                          label="Número de estrías / puntas"
                          value={element.fluteCount ?? 6}
                          min={3}
                          max={24}
                          step={1}
                          onChange={(value) => studio.updateCustomPart({ fluteCount: value })}
                        />
                        <SliderControl
                          label="Profundidad / Curvatura radial"
                          value={element.radialDepth ?? 0.2}
                          min={-1}
                          max={1}
                          step={0.05}
                          onChange={(value) => studio.updateCustomPart({ radialDepth: value })}
                        />
                      </>
                    )
                  )}
                  <SliderControl
                    label="Curvatura del tronco en S"
                    value={element.trunkBentS ?? 0.32}
                    min={0}
                    max={1}
                    step={0.02}
                    onChange={(value) => studio.updateCustomPart({ trunkBentS: value })}
                  />
                  <SliderControl
                    label="Torsión helicoidal (Twist)"
                    value={element.twistAngle ?? 0}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ twistAngle: value })}
                  />
                  <SliderControl
                    label="Conicidad base-ápice (Taper)"
                    value={element.taperRatio ?? 0.75}
                    min={0.2}
                    max={1.5}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ taperRatio: value })}
                  />

                  <details className="rounded-lg border border-slate-800 bg-[#0b1119] p-2">
                    <summary className="cursor-pointer select-none text-[10.5px] font-semibold text-amber-300">
                      🦶 Contrafuertes Basales (Ceiba / Ficus / Manglar)
                    </summary>
                    <div className="mt-2 space-y-2">
                      <SliderControl
                        label="Número de aletas basales"
                        value={element.buttressCount ?? 0}
                        min={0}
                        max={12}
                        step={1}
                        onChange={(value) =>
                          studio.updateCustomPart({
                            buttressCount: value,
                            ...(value >= 3 && (element.buttressProjection ?? 0) === 0
                              ? { buttressProjection: 0.45 }
                              : {}),
                          })
                        }
                      />
                      <SliderControl
                        label="Altura de contrafuertes"
                        value={element.buttressHeight ?? 0.22}
                        min={0.08}
                        max={0.55}
                        step={0.02}
                        onChange={(value) => studio.updateCustomPart({ buttressHeight: value })}
                      />
                      <SliderControl
                        label="Proyección / Filo tabular"
                        value={element.buttressProjection ?? 0.45}
                        min={0}
                        max={1}
                        step={0.05}
                        onChange={(value) => studio.updateCustomPart({ buttressProjection: value })}
                      />
                    </div>
                  </details>

                  {(element.stemCount ?? 1) > 1 && (
                    <details className="rounded-lg border border-slate-800 bg-[#0b1119] p-2">
                      <summary className="cursor-pointer select-none text-[10.5px] font-semibold text-emerald-300">
                        🧬 Entrelazado y Fusión de Tallos
                      </summary>
                      <div className="mt-2 space-y-2">
                        <SliderControl
                          label="Trenzado helicoidal (Vueltas)"
                          value={element.stemBraidTurns ?? 0}
                          min={0}
                          max={3.5}
                          step={0.1}
                          onChange={(value) => studio.updateCustomPart({ stemBraidTurns: value })}
                        />
                        <SliderControl
                          label="Fusión / Abrazo entre tallos"
                          value={element.stemBraidFusion ?? 0}
                          min={0}
                          max={1}
                          step={0.05}
                          onChange={(value) => studio.updateCustomPart({ stemBraidFusion: value })}
                        />
                      </div>
                    </details>
                  )}

                  <details className="rounded-lg border border-slate-800 bg-[#0b1119] p-2">
                    <summary className="cursor-pointer select-none text-[10.5px] font-semibold text-lime-300">
                      🎋 Segmentación y Anillos (Bambú / Palmera / Yuca)
                    </summary>
                    <div className="mt-2 space-y-2">
                      <SliderControl
                        label="Nº de nudos / anillos"
                        value={element.internodeRingCount ?? 0}
                        min={0}
                        max={40}
                        step={1}
                        onChange={(value) => studio.updateCustomPart({ internodeRingCount: value })}
                      />
                      <SliderControl
                        label="Relieve (-Hendidura / +Nudo)"
                        value={element.internodeRingRelief ?? 0.14}
                        min={-0.35}
                        max={0.35}
                        step={0.02}
                        onChange={(value) => studio.updateCustomPart({ internodeRingRelief: value })}
                      />
                      <SliderControl
                        label="Escalonamiento en zigzag"
                        value={element.internodeZigzag ?? 0}
                        min={0}
                        max={1}
                        step={0.05}
                        onChange={(value) => studio.updateCustomPart({ internodeZigzag: value })}
                      />
                    </div>
                  </details>

                  <details className="rounded-lg border border-slate-800 bg-[#0b1119] p-2">
                    <summary className="cursor-pointer select-none text-[10.5px] font-semibold text-sky-300">
                      🌬️ Inclinación Basal, Horquilla e Irregularidad 3D
                    </summary>
                    <div className="mt-2 space-y-2">
                      <SliderControl
                        label="Inclinación basal diagonal (Lean)"
                        value={element.basalLean ?? 0}
                        min={0}
                        max={0.85}
                        step={0.05}
                        onChange={(value) => studio.updateCustomPart({ basalLean: value })}
                      />
                      <SliderControl
                        label="Altura de horquilla principal"
                        value={element.forkHeight ?? 0.64}
                        min={0.18}
                        max={0.88}
                        step={0.02}
                        onChange={(value) => {
                          studio.updateCustomPart({ forkHeight: value });
                          studio.updateParam('trunkClearHeight', value);
                        }}
                      />
                      <SliderControl
                        label="Irregularidad orgánica 3D (Baja frec.)"
                        value={element.organicAxisNoise ?? 0}
                        min={0}
                        max={1}
                        step={0.05}
                        onChange={(value) => studio.updateCustomPart({ organicAxisNoise: value })}
                      />
                    </div>
                  </details>
                </>
              )}

              {activeTab === 'branches' && (
                <>
                  <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
                    {renderSelect('Corteza PBR', params.barkType, barkOptions, (value) =>
                      handleSelectBarkType(value as BarkType)
                    )}
                    <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                      <span>Color</span>
                      <input
                        type="color"
                        value={params.colorTrunk || '#583e2a'}
                        onChange={(e) => studio.updateParam('colorTrunk', e.target.value)}
                        title="Color base de la madera / corteza"
                        className="h-[30px] w-10 cursor-pointer rounded border border-slate-700 bg-[#0b1119] p-0.5"
                      />
                    </label>
                  </div>
                  {renderBarkShaderActions()}
                  <SliderControl
                    label="Ramas principales"
                    value={element.primaryBranchCount ?? params.branchCount}
                    min={2}
                    max={12}
                    step={1}
                    onChange={(value) => updateBranches({ primaryBranchCount: value })}
                  />
                  <SliderControl
                    label="Extensión lateral"
                    value={element.branchSpread ?? 0.85}
                    min={0.4}
                    max={1.4}
                    step={0.05}
                    onChange={(value) => updateBranches({ branchSpread: value })}
                  />
                  <SliderControl
                    label="Caída de las ramas (Droop)"
                    value={element.branchDroop ?? 0.1}
                    min={0}
                    max={0.85}
                    step={0.05}
                    onChange={(value) => updateBranches({ branchDroop: value })}
                  />
                  <SliderControl
                    label="Variación de ángulos y longitudes (Chaos)"
                    value={element.branchChaos ?? 0}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(value) => updateBranches({ branchChaos: value })}
                  />
                </>
              )}

              {activeTab === 'canopy' && (
                <>
                  {renderSelect('Forma de copa / inflorescencia', element.canopyElement, canopyOptions, (value) =>
                    studio.updateCustomPart({ canopyElement: value as CanopyElementType })
                  )}
                  <SliderControl
                    label="Capas / módulos"
                    value={element.padLayers ?? 5}
                    min={1}
                    max={12}
                    step={1}
                    onChange={(value) => studio.updateCustomPart({ padLayers: value })}
                  />
                  <SliderControl
                    label="Lóbulos / elementos radiales"
                    value={element.lobeCount ?? 6}
                    min={3}
                    max={16}
                    step={1}
                    onChange={(value) => studio.updateCustomPart({ lobeCount: value })}
                  />
                  <SliderControl
                    label="Apertura de pétalos / corola"
                    value={element.petalOpenness ?? 0.5}
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ petalOpenness: value })}
                  />
                  <SliderControl
                    label="Curvatura de pétalos (Cupping)"
                    value={element.petalCupping ?? 0.4}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ petalCupping: value })}
                  />
                  <SliderControl
                    label="Profundidad de cáliz / copa"
                    value={element.cupDepth ?? 0.45}
                    min={0.1}
                    max={1.2}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ cupDepth: value })}
                  />
                </>
              )}

              {activeTab === 'surface' && (
                <>
                  {renderSelect('Textura / relieve superficial', element.surfaceElement, surfaceOptions, (value) =>
                    studio.updateCustomPart({ surfaceElement: value as SurfaceElementType })
                  )}
                  <SliderControl
                    label="Densidad de espinas / relieves"
                    value={element.thornDensity ?? 0.15}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ thornDensity: value })}
                  />
                  <SliderControl
                    label="Longitud del relieve"
                    value={element.thornLength ?? 0.9}
                    min={0.1}
                    max={2}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ thornLength: value })}
                  />
                  <SliderControl
                    label="Curvatura de espinas / ganchos"
                    value={element.thornCurvature ?? 0.3}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ thornCurvature: value })}
                  />
                </>
              )}

              {activeTab === 'hanging' && (
                <>
                  {renderSelect('Estructura colgante', element.hangingElement, hangingOptions, (value) =>
                    studio.updateCustomPart({ hangingElement: value as HangingElementType })
                  )}
                  <SliderControl
                    label="Número de filamentos"
                    value={element.filamentCount ?? 24}
                    min={1}
                    max={80}
                    step={1}
                    onChange={(value) => studio.updateCustomPart({ filamentCount: value })}
                  />
                  <SliderControl
                    label="Longitud de filamentos"
                    value={element.filamentLength ?? 1.2}
                    min={0.1}
                    max={4}
                    step={0.05}
                    onChange={(value) => studio.updateCustomPart({ filamentLength: value })}
                  />
                  <SliderControl
                    label="Frecuencia de espiral / zarcillos"
                    value={element.spiralTurns ?? 1.25}
                    min={0.2}
                    max={4}
                    step={0.1}
                    onChange={(value) => studio.updateCustomPart({ spiralTurns: value })}
                  />
                </>
              )}

              <div className="mt-2 border-t border-slate-800 pt-3">
                <label className="mb-2 flex flex-col gap-1 text-[10px] text-slate-400">
                  <span>Nombre de la pieza</span>
                  <input
                    value={partName}
                    onChange={(event) => setPartName(event.target.value)}
                    placeholder={`Mi ${activeTabMeta.label.toLowerCase()}`}
                    className="w-full bg-[#0b1119] border border-slate-700 rounded px-2 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={generatePart}
                    className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2 py-2 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                  >
                    Generar variación
                  </button>
                  <button
                    type="button"
                    onClick={savePart}
                    className="rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-2 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    Guardar pieza
                  </button>
                </div>
              </div>
            </div>
          )}

          <p className="mt-4 border-t border-slate-800 pt-2 text-[9px] text-slate-500">
            Selección morfológica práctica basada en el{' '}
            <a
              href="https://www.unavarra.es/herbario/pratenses/htm/glosario_bot.htm"
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 hover:underline"
            >
              glosario botánico de la UPNA
            </a>
            .
          </p>
        </div>
    </section>
  );
}
