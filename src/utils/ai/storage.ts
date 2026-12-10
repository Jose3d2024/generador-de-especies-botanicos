import {
  CustomBotanicalElement,
  SpeciesPreset,
  TreeParams,
} from '../../types/botany';

const CUSTOM_ELEMENTS_STORAGE_KEY = 'arborea_custom_elements_v1';

const CUSTOM_SPECIES_STORAGE_KEY = 'arborea_custom_species_v1';

export function upgradeSynthesizedCustomElement(
  el: CustomBotanicalElement
): CustomBotanicalElement {
  const text = `${el.name || ''} ${el.scientificName || ''} ${el.description || ''}`.toLowerCase();
  const isLegacyCanopy =
    el.canopyElement === 'custom_flower_corolla' ||
    el.canopyElement === 'cloud_bonsai_pads' ||
    el.canopyElement === 'custom_leaf_lamina';

  const isBubbleUmbel =
    isLegacyCanopy &&
    (text.includes('burbuja') ||
      text.includes('sphaer') ||
      text.includes('diente de le') ||
      (text.includes('iridisc') && text.includes('esf')));

  if (isBubbleUmbel) {
    return {
      ...el,
      stemStructure: 'herbaceous_curved_stalk',
      canopyElement: 'spherical_bubble_umbel',
      surfaceElement: 'smooth_striated',
      hangingElement: 'hanging_pods_berries',
      synthesizedHeadTopology: 'spherical_umbel_rays',
      synthesizedTipPrimitive: 'iridescent_bubble',
      synthesizedBasalFoliage: 'long_grass_blades',
      stemCount: 1,
      trunkBentS: Math.max(0.32, el.trunkBentS ?? 0.36),
      umbelRayCount: el.umbelRayCount ?? 68,
      umbelSphereRatio: el.umbelSphereRatio ?? 0.96,
      tipBubbleScale: el.tipBubbleScale ?? 1.18,
      basalLeafCount: el.basalLeafCount ?? 16,
      basalLeafLength: el.basalLeafLength ?? 1.25,
      iridescentShift: el.iridescentShift ?? 0.92,
      aiNewPartsReport:
        el.aiNewPartsReport ||
        'Nuevas piezas 3D sintetizadas por IA: 1) Tallo herbáceo verde estriado en S, 2) Umbela esférica 360° de filamentos radiantes con burbujas iridiscentes multicolores y gotas de rocío, 3) Penacho basal de hojas herbáceas arqueadas.',
    };
  }

  const isMossyTrunk =
    el.canopyElement === 'custom_leaf_lamina' &&
    (text.includes('lignum') || text.includes('muñon') || text.includes('deadwood')) &&
    (text.includes('musgo') || text.includes('bryophyt')) &&
    !text.includes('floración') &&
    !text.includes('bonsái') &&
    !text.includes('bonsai');

  if (isMossyTrunk) {
    return {
      ...el,
      stemStructure: 'serpentine_mossy_deadwood',
      canopyElement: 'moss_velvet_mantle',
      surfaceElement: 'moss_lichen_bark',
      hangingElement: 'mycelial_fuzz',
      synthesizedHeadTopology: 'none',
      synthesizedTipPrimitive: 'bryophyte_moss_pad',
      synthesizedBasalFoliage: 'none',
      trunkBentS: Math.max(0.78, el.trunkBentS ?? 0.82),
      aiNewPartsReport:
        'Síntesis 3D de nuevas partes: 1) Tronco de madera envejecida en doble curva S serpentina con fibras helicoidales, 2) Muñones leñosos apicales y laterales desgastados sin hojas planas, 3) Manto de cojines y micro-filamentos de musgo briófito verde adheridos a las crestas de la corteza.',
    };
  }

  if (
    el.canopyElement === 'spotted_orchid_labellum_corolla' &&
    ((el.petalOpenness ?? 0.4) < 0.75 || (el.stemCount ?? 1) > 1)
  ) {
    return {
      ...el,
      stemStructure: 'herbaceous_curved_stalk',
      canopyElement: 'spotted_orchid_labellum_corolla',
      petalOpenness: Math.max(0.88, el.petalOpenness ?? 0.88),
      stemCount: 1,
    };
  }

  return el;
}

export function loadSavedCustomElements(): CustomBotanicalElement[] {
  try {
    const raw = localStorage.getItem(CUSTOM_ELEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let mutated = false;
    const upgraded = parsed.map((item: CustomBotanicalElement) => {
      const next = upgradeSynthesizedCustomElement(item);
      if (next !== item) mutated = true;
      return next;
    });
    if (mutated) {
      localStorage.setItem(CUSTOM_ELEMENTS_STORAGE_KEY, JSON.stringify(upgraded));
    }
    return upgraded;
  } catch {
    return [];
  }
}

function safePersistListWithQuotaFallback<T>(
  storageKey: string,
  items: T[],
  compactOlderItem?: (item: T) => T
): T[] {
  const tryWrite = (list: T[]): boolean => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  };

  if (tryWrite(items)) return items;

  // QuotaExceededError fallback #1: trim history to 25 most recent items
  const trimmed25 = items.slice(0, 25);
  if (tryWrite(trimmed25)) return trimmed25;

  // QuotaExceededError fallback #2: compact bulky photoSculptData on older items (keep newest 6 intact)
  if (compactOlderItem) {
    const compacted = trimmed25.map((item, idx) => (idx < 6 ? item : compactOlderItem(item)));
    if (tryWrite(compacted)) return compacted;
    const compacted12 = compacted.slice(0, 12);
    if (tryWrite(compacted12)) return compacted12;
  }

  // Final fallback: keep newest 10 items
  const trimmed10 = items.slice(0, 10);
  tryWrite(trimmed10);
  return trimmed10;
}

export function saveCustomElementToApp(el: CustomBotanicalElement): CustomBotanicalElement[] {
  const upgradedEl = upgradeSynthesizedCustomElement(el);
  const existing = loadSavedCustomElements().filter((item) => item.id !== upgradedEl.id);
  const next = [upgradedEl, ...existing].slice(0, 60);
  return safePersistListWithQuotaFallback(CUSTOM_ELEMENTS_STORAGE_KEY, next, (item) => {
    const { photoSculptData: _dropped, ...rest } = item;
    return rest;
  });
}

export function deleteCustomElementFromApp(elementId: string, matchName?: string): CustomBotanicalElement[] {
  const existing = loadSavedCustomElements();
  const next = existing.filter(
    (item) => item.id !== elementId && (!matchName || item.name !== matchName)
  );
  try {
    localStorage.setItem(CUSTOM_ELEMENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function loadSavedCustomSpecies(): SpeciesPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SPECIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let mutated = false;
    const upgraded = parsed.map((sp: SpeciesPreset) => {
      if (!sp?.params?.customElement) return sp;
      const nextEl = upgradeSynthesizedCustomElement(sp.params.customElement);
      const isOrchid = nextEl.canopyElement === 'spotted_orchid_labellum_corolla';
      const isOrchidOrFlower =
        isOrchid ||
        nextEl.canopyElement === 'custom_flower_corolla' ||
        Boolean(sp.name && /orqu[ií]dea/i.test(sp.name));
      const isGreenHex = (hex?: string) => {
        if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return g > r + 12 && g > b + 6;
      };
      const needsOrchidFix =
        isOrchidOrFlower &&
        (sp.params.showRoots !== false ||
          isGreenHex(sp.params.colorLeafMain) ||
          (sp.params.height ?? 0) > 1.8 ||
          nextEl.canopyElement !== 'spotted_orchid_labellum_corolla');
      if (nextEl !== sp.params.customElement || needsOrchidFix) {
        mutated = true;
        const isMoss = nextEl.canopyElement === 'moss_velvet_mantle';
        if (isOrchidOrFlower) {
          const fixGreen = isGreenHex(sp.params.colorLeafMain);
          const sanitizedEl: CustomBotanicalElement = {
            ...nextEl,
            stemStructure: 'herbaceous_curved_stalk',
            canopyElement: 'spotted_orchid_labellum_corolla',
            petalOpenness: 0.88,
            stemCount: 1,
            lobeCount: 5,
          };
          return {
            ...sp,
            params: {
              ...sp.params,
              height:
                sp.params.height && sp.params.height <= 1.8
                  ? sp.params.height
                  : 1.15,
              radius: Math.min(0.065, sp.params.radius || 0.055),
              showRoots: false,
              colorTrunk: '#2e6f23',
              colorLeafMain: fixGreen ? '#2b1638' : sp.params.colorLeafMain,
              colorLeafTip: fixGreen ? '#6b21a8' : sp.params.colorLeafTip,
              colorFlower: fixGreen ? '#eab308' : sp.params.colorFlower,
              colorAccent: fixGreen ? '#facc15' : sp.params.colorAccent,
              customElement: sanitizedEl,
            },
          };
        }
        return {
          ...sp,
          params: {
            ...sp.params,
            barkType: isMoss ? 'mossy_deadwood' : sp.params.barkType,
            colorTrunk: isMoss ? '#583e2a' : '#2e6f23',
            colorLeafMain: isMoss ? '#4a7c1d' : '#fb923c',
            colorLeafTip: isMoss ? '#7cb524' : '#f472b6',
            colorFlower: isMoss ? '#5c8f22' : '#c084fc',
            colorAccent: isMoss ? '#8ec435' : '#38bdf8',
            customElement: nextEl,
          },
        };
      }
      return sp;
    });
    if (mutated) {
      localStorage.setItem(CUSTOM_SPECIES_STORAGE_KEY, JSON.stringify(upgraded));
    }
    return upgraded;
  } catch {
    return [];
  }
}

export function saveCustomSpeciesToApp(preset: SpeciesPreset): SpeciesPreset[] {
  const existing = loadSavedCustomSpecies().filter((item) => item.id !== preset.id);
  const next = [preset, ...existing].slice(0, 60);
  return safePersistListWithQuotaFallback(CUSTOM_SPECIES_STORAGE_KEY, next, (sp) => {
    if (!sp.params?.customElement?.photoSculptData) return sp;
    const { photoSculptData: _dropped, ...restEl } = sp.params.customElement;
    return {
      ...sp,
      params: {
        ...sp.params,
        customElement: restEl,
      },
    };
  });
}

export function deleteCustomSpeciesFromApp(presetId: string): SpeciesPreset[] {
  const existing = loadSavedCustomSpecies().filter((item) => item.id !== presetId);
  try {
    localStorage.setItem(CUSTOM_SPECIES_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // ignore storage quota errors
  }
  return existing;
}

export type PartModuleType =
  | 'stem'
  | 'branches'
  | 'canopy'
  | 'surface'
  | 'hanging'
  | 'synthesizedTip'
  | 'basalFoliage'
  | 'flower';

export interface SavedPartModule {
  id: string;
  name: string;
  partType: PartModuleType;
  element: CustomBotanicalElement;
  treeParamsPatch?: Partial<TreeParams>;
  socketAnchor?: { x: number; y: number; z: number };
  socketDirection?: { x: number; y: number; z: number };
  thumbnailDataUrl?: string;
  isolatedThumbV2?: boolean;
  createdAt: number;
}

const SAVED_PARTS_KEY = 'arborea_saved_parts_modules_v1';

export function loadSavedPartsModules(): SavedPartModule[] {
  try {
    const raw = localStorage.getItem(SAVED_PARTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function replaceSavedPartModules(next: SavedPartModule[]): SavedPartModule[] {
  try {
    localStorage.setItem(SAVED_PARTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function saveCustomPartModule(
  partName: string,
  partType: PartModuleType,
  element: CustomBotanicalElement,
  treeParamsPatch?: Partial<TreeParams>,
  socketAnchor?: { x: number; y: number; z: number },
  socketDirection?: { x: number; y: number; z: number },
  thumbnailDataUrl?: string,
  isolatedThumbV2?: boolean
): SavedPartModule[] {
  try {
    const cleanName = partName.trim() || element.name || 'Parte Modular';
    const existing = loadSavedPartsModules().filter((p) => p.name !== cleanName);
    const newPart: SavedPartModule = {
      id: `part_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      partType,
      element: {
        ...element,
        name: cleanName,
        aiNewPartsReport:
          element.aiNewPartsReport ||
          'Pieza modular diseñada en Taller 3D para la biblioteca de partes.',
      },
      ...(treeParamsPatch ? { treeParamsPatch } : {}),
      ...(socketAnchor ? { socketAnchor } : { socketAnchor: { x: 0, y: 0, z: 0 } }),
      ...(socketDirection ? { socketDirection } : { socketDirection: { x: 0, y: 1, z: 0 } }),
      ...(thumbnailDataUrl ? { thumbnailDataUrl } : {}),
      ...(isolatedThumbV2 ? { isolatedThumbV2: true } : {}),
      createdAt: Date.now(),
    };
    const next = [newPart, ...existing].slice(0, 100);
    localStorage.setItem(SAVED_PARTS_KEY, JSON.stringify(next));
    return next;
  } catch (e) {
    console.error('Error guardando la parte modular en localStorage:', e);
    return loadSavedPartsModules();
  }
}

export function deleteSavedPartModule(partId: string): SavedPartModule[] {
  try {
    const next = loadSavedPartsModules().filter((p) => p.id !== partId);
    localStorage.setItem(SAVED_PARTS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return loadSavedPartsModules();
  }
}
