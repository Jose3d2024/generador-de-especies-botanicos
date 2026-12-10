import { useEffect, useRef, useState } from 'react';
import {
  HdriEnvironmentId,
} from '../../types/botany';
import {
  CameraPreset,
} from '../TreeViewport';
import {
  downloadEntireLibraryJson,
} from '../../utils/localModelLibrary';
import {
  AI_PROVIDER_META,
} from '../../utils/aiPlantDesigner';
import { renderReal3DThumbnail } from '../../utils/real3DThumbRenderer';
import type { HybridGenerationResult } from '../../utils/hybridSpeciesSynthesizer';
import type { StudioState } from '../../hooks/useStudioState';

export function ContextActionBar({ studio }: { studio: StudioState }) {
  const [hybridPanelOpen, setHybridPanelOpen] = useState(false);
  const [hybridDonorA, setHybridDonorA] = useState('');
  const [hybridDonorB, setHybridDonorB] = useState('random');
  const [hybridCandidates, setHybridCandidates] = useState<HybridGenerationResult[]>([]);
  const [hybridPreviewUrls, setHybridPreviewUrls] = useState<Record<number, string | null>>({});
  const [hybridBatchId, setHybridBatchId] = useState(0);
  const [activeHybridCandidateIndex, setActiveHybridCandidateIndex] = useState<number | null>(null);
  const renderedHybridPreviewKeys = useRef(new Set<string>());
  const {
    params,
    setParams,
    quality,
    activePhase,
    setLibrarySubTab,
    selectPhase,
    savedModels,
    setAiModalOpen,
    setAiConfigTabOpen,
    aiProviderConfig,
    freehandTool,
    setFreehandTool,
    sculptFocusActiveLimb,
    setSculptFocusActiveLimb,
    unifiedParts,
    viewportRef,
    fileInputRef,
    showTempNotice,
    handleClearCanvas,
    handleClearCache,
    handleClearCustomLeaf,
    updateParam,
    handleSaveCurrentSpeciesToCatalog,
    updateQuality,
    updateIvyConfig,
    handleSaveNewLocalModel,
    randomizePolychromeMottledStyle,
    applyHdriEnvironment,
    randomizeSeed,
    generateHybridCandidates,
    applyHybridCandidate,
    allCatalogSpecies,
    handleStartSculptFromScratch,
    handleConvertPresetToSculpt,
    activateSculptTool,
  } = studio;

  useEffect(() => {
    if (!hybridPanelOpen || hybridCandidates.length === 0) return;

    let cancelled = false;
    let candidateIndex = hybridCandidates.findIndex(
      (_, index) => !renderedHybridPreviewKeys.current.has(`${hybridBatchId}_${index}`)
    );
    if (candidateIndex === -1) return;
    let timer = 0;
    const renderNextPreview = () => {
      if (cancelled || candidateIndex >= hybridCandidates.length) return;
      timer = window.setTimeout(() => {
        if (cancelled) return;
        const index = candidateIndex++;
        const candidate = hybridCandidates[index];
        const previewParams = {
          ...candidate.params,
          leafDensity: Math.min(candidate.params.leafDensity, 3),
        };
        const preview = renderReal3DThumbnail(
          `hybrid_preview_${hybridBatchId}_${index}`,
          previewParams,
          '#0a111a',
          'full'
        );
        renderedHybridPreviewKeys.current.add(`${hybridBatchId}_${index}`);
        setHybridPreviewUrls((current) => ({ ...current, [index]: preview }));
        renderNextPreview();
      }, candidateIndex === 0 ? 0 : 80);
    };

    renderNextPreview();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hybridBatchId, hybridCandidates, hybridPanelOpen]);

  return (
<div className="pointer-events-none absolute top-2.5 left-0 right-0 flex justify-center z-25 px-3">
            <div className="pointer-events-auto flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0b1320]/90 backdrop-blur-md border border-slate-700/80 shadow-xl max-w-full overflow-x-auto studio-scroll text-[10.5px]">
              {activePhase === 'catalog' && (
                <>
                  <button
                    type="button"
                    onClick={randomizeSeed}
                    className="px-2 py-0.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-mono flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Nueva semilla aleatoria dentro de esta especie"
                  >
                    🎲 #{params.seed}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!hybridPanelOpen) {
                        if (!hybridDonorA) {
                          const currentSpecies = allCatalogSpecies.find(
                            (species) => species.id === params.presetId
                          );
                          setHybridDonorA(
                            currentSpecies?.id || allCatalogSpecies[0]?.id || ''
                          );
                        }
                      }
                      setHybridPanelOpen((open) => !open);
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 hover:bg-indigo-500/35 text-indigo-200 border border-indigo-400/50 font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Configurar progenitores y crear propuestas de especies híbridas"
                  >
                    🧬 Híbrido {hybridPanelOpen ? '▴' : '▾'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiConfigTabOpen(false);
                      setAiModalOpen(true);
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-100 border border-emerald-400/60 font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Subir imagen de una planta, árbol, hongo o flor para diseñarlo en 3D con IA"
                  >
                    📷 IA → 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiConfigTabOpen(true);
                      setAiModalOpen(true);
                    }}
                    className="px-2 py-0.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-violet-200 border border-violet-400/45 font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Configurar motor IA local o en la nube"
                  >
                    ⚙️ {AI_PROVIDER_META[aiProviderConfig.provider].shortLabel}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    className="px-2 py-0.5 rounded-full bg-slate-800/90 hover:bg-amber-900/50 text-amber-300 border border-slate-700 font-medium cursor-pointer whitespace-nowrap"
                    title="Vaciar el lienzo 3D actual"
                  >
                    🧹 Vaciar
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCurrentSpeciesToCatalog}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-600/35 hover:bg-emerald-600/55 text-emerald-200 border border-emerald-400/60 font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-sm shadow-emerald-950/40"
                    title="Guardar la especie botánica actual directamente en tu catálogo local (IA / Creadas)"
                  >
                    💾 Guardar Especie
                  </button>
                </>
              )}

              {activePhase === 'sculpt' && (
                <>
                  <button
                    type="button"
                    onClick={() => setFreehandTool('none')}
                    className={`px-2.5 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      freehandTool === 'none'
                        ? 'bg-sky-500/25 border-sky-400 text-sky-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    🖱️ Cámara
                  </button>
                  <button
                    type="button"
                    onClick={handleStartSculptFromScratch}
                    className="px-2.5 py-0.5 rounded-full font-semibold bg-emerald-600/85 hover:bg-emerald-500 text-slate-950 border border-emerald-300 cursor-pointer whitespace-nowrap"
                    title="Empezar árbol completamente desde cero en el visor 3D"
                  >
                    ✨ Desde Cero
                  </button>
                  {params.engine !== 'custom_sculpt' ? (
                    <>
                      <button
                        type="button"
                        onClick={handleConvertPresetToSculpt}
                        className="px-2.5 py-0.5 rounded-full font-semibold bg-sky-600/80 hover:bg-sky-500 text-white border border-sky-300 cursor-pointer whitespace-nowrap"
                        title="Convertir este preset en esqueleto 3D editable"
                      >
                        🔧 Editar Preset 3D
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFreehandTool((prev) =>
                            prev === 'spline_draw' ? 'none' : 'spline_draw'
                          )
                        }
                        className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                          freehandTool === 'spline_draw'
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-bold'
                            : 'bg-[#121c2c] border-slate-700 text-emerald-300 hover:border-emerald-400/60'
                        }`}
                      >
                        ✏️ Spline
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFreehandTool((prev) =>
                            prev === 'trim_brush' ? 'none' : 'trim_brush'
                          )
                        }
                        className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                          freehandTool === 'trim_brush'
                            ? 'bg-rose-500 text-white border-rose-300 font-bold'
                            : 'bg-[#121c2c] border-slate-700 text-rose-300 hover:border-rose-400/60'
                        }`}
                      >
                        ✂️ Podar
                      </button>
                      {((params.freehandSplinePts?.length ?? 0) >= 2 ||
                        (params.trimmedPruneSpheres?.length ?? 0) > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setParams((prev) => ({
                              ...prev,
                              freehandSplinePts: [],
                              trimmedPruneSpheres: [],
                            }));
                            setFreehandTool('none');
                            showTempNotice('Spline y poda restablecidos');
                          }}
                          className="px-2 py-0.5 rounded-full font-medium bg-amber-950/80 hover:bg-amber-900 border border-amber-500/50 text-amber-200 cursor-pointer whitespace-nowrap"
                        >
                          🔄 Reset
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      {(
                        [
                          { id: 'sculpt_trunk', label: '🪵 Tronco' },
                          { id: 'sculpt_branch', label: '🌿 Rama' },
                          { id: 'sculpt_root', label: '🌱 Raíz' },
                          { id: 'wood_knot', label: '🪵 Nudo' },
                          { id: 'surface_sculpt', label: '🖌 Esculpir' },
                          { id: 'paint_detail', label: '✦ Subdividir' },
                          { id: 'sculpt_edit', label: '✋ Nodos' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            activateSculptTool(freehandTool === t.id ? 'none' : t.id)
                          }
                          className={`px-2.5 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                            freehandTool === t.id
                              ? 'bg-amber-400 text-slate-950 border-amber-200 font-bold'
                              : 'bg-[#121c2c] border-slate-700 text-amber-200 hover:border-amber-400/60'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                      {freehandTool === 'sculpt_edit' && (
                        <button
                          type="button"
                          onClick={() => setSculptFocusActiveLimb((prev) => !prev)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-all shadow-sm ${
                            sculptFocusActiveLimb
                              ? 'bg-violet-600 text-white border-violet-400'
                              : 'bg-[#0f172a] text-slate-300 border-slate-600 hover:border-violet-400'
                          }`}
                          title={
                            sculptFocusActiveLimb
                              ? 'Modo Foco: Solo rama activa (haz clic en cualquier rama para activarla)'
                              : 'Modo Completo: Ver puntos de todas las ramas a la vez'
                          }
                        >
                          {sculptFocusActiveLimb ? '🎯 Solo rama activa' : '🌐 Ver todas'}
                        </button>
                      )}
                    </>
                  )}
                </>
              )}

              {activePhase === 'anatomy' && (
                <>
                  <button
                    type="button"
                    onClick={randomizeSeed}
                    className="px-2 py-0.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-mono cursor-pointer whitespace-nowrap"
                    title="Variar semilla aleatoria"
                  >
                    🎲 #{params.seed}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateParam('showRoots', !params.showRoots)}
                    className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      params.showRoots
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-300'
                    }`}
                  >
                    🌱 Raíces {params.showRoots ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLibrarySubTab('parts');
                      selectPhase('library');
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 font-semibold cursor-pointer whitespace-nowrap"
                  >
                    🧩 Partes ({unifiedParts.length})
                  </button>
                  <span className="px-2 py-0.5 text-[10px] text-slate-400 hidden md:inline whitespace-nowrap">
                    💡 Clic en tronco, copa o raíz en el 3D para sustituir pieza
                  </span>
                </>
              )}

              {activePhase === 'leaves' && (
                <>
                  <button
                    type="button"
                    onClick={randomizeSeed}
                    className="px-2 py-0.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-mono cursor-pointer whitespace-nowrap"
                    title="Generar variación aleatoria de hoja dentro de la categoría"
                  >
                    🎲 #{params.seed}
                  </button>
                  {params.customLeaf ? (
                    <>
                      <span className="px-2.5 py-0.5 rounded-full bg-lime-500/20 border border-lime-400/50 text-lime-200 font-semibold whitespace-nowrap">
                        🍃 {params.customLeaf.name}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearCustomLeaf}
                        className="px-2 py-0.5 rounded-full bg-rose-950/85 hover:bg-rose-800 border border-rose-500/45 text-rose-200 font-medium cursor-pointer whitespace-nowrap"
                      >
                        ✕ Quitar Hoja
                      </button>
                    </>
                  ) : (
                    <span className="px-2 py-0.5 text-[10px] text-slate-300 whitespace-nowrap">
                      Diseña la silueta y pulsa «Aplicar» en el panel
                    </span>
                  )}
                </>
              )}

              {activePhase === 'vines' && (
                <>
                  <button
                    type="button"
                    onClick={() => setFreehandTool('none')}
                    className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      freehandTool === 'none'
                        ? 'bg-sky-500/25 border-sky-400 text-sky-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    🖱️ Cámara
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !params.vineEnabled;
                      updateParam('vineEnabled', next);
                      showTempNotice(
                        next
                          ? 'Lianas y trepadoras con física activadas'
                          : 'Lianas desactivadas'
                      );
                    }}
                    className={`px-2.5 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      params.vineEnabled
                        ? 'bg-lime-500/30 border-lime-400 text-lime-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-lime-300 hover:border-lime-400/60'
                    }`}
                  >
                    🌿 Lianas {params.vineEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !(params.ivyConfig?.enabled ?? false);
                      updateIvyConfig({ enabled: next });
                      if (!next && freehandTool === 'ivy_seed') {
                        setFreehandTool('none');
                      }
                      showTempNotice(
                        next
                          ? 'Enredadera 3D activada sobre la malla'
                          : 'Enredadera 3D desactivada'
                      );
                    }}
                    className={`px-2.5 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      params.ivyConfig?.enabled
                        ? 'bg-emerald-500/35 border-emerald-400 text-emerald-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-emerald-300 hover:border-emerald-400/60'
                    }`}
                  >
                    🪴 Hiedra {params.ivyConfig?.enabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!params.ivyConfig?.enabled) {
                        updateIvyConfig({ enabled: true });
                      }
                      setFreehandTool((prev) => (prev === 'ivy_seed' ? 'none' : 'ivy_seed'));
                    }}
                    className={`px-2.5 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      freehandTool === 'ivy_seed'
                        ? 'bg-lime-500 text-slate-950 border-lime-300 font-bold'
                        : 'bg-[#121c2c] border-slate-700 text-lime-300 hover:border-lime-400/60'
                    }`}
                  >
                    🌱 Sembrar Clic
                  </button>
                  {(params.ivyConfig?.seedPoints?.length ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        updateIvyConfig({ seedPoints: [] });
                        showTempNotice('Semillas manuales de hiedra limpiadas');
                      }}
                      className="px-2 py-0.5 rounded-full font-medium bg-lime-950/80 hover:bg-lime-900 border border-lime-500/50 text-lime-200 cursor-pointer whitespace-nowrap"
                    >
                      🌱×{params.ivyConfig?.seedPoints?.length} ✕
                    </button>
                  )}
                </>
              )}

              {activePhase === 'shaders' && (
                <>
                  <button
                    type="button"
                    onClick={randomizePolychromeMottledStyle}
                    className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-fuchsia-600/85 to-emerald-600/85 hover:from-fuchsia-500 hover:to-emerald-500 text-white font-semibold cursor-pointer whitespace-nowrap"
                  >
                    🎲 Mezclar 5 Colores
                  </button>
                  <button
                    type="button"
                    onClick={() => updateParam('multiColorEnabled', !params.multiColorEnabled)}
                    className={`px-2.5 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      params.multiColorEnabled
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-300'
                    }`}
                  >
                    🌈 Multicolor {params.multiColorEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuality(
                        'viewportMode',
                        quality.viewportMode === 'wireframe' ? 'lit' : 'wireframe'
                      )
                    }
                    className={`px-2.5 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      quality.viewportMode === 'wireframe'
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-300'
                    }`}
                  >
                    🔲 {quality.viewportMode === 'wireframe' ? 'Sólido' : 'Alambre'}
                  </button>
                </>
              )}

              {activePhase === 'scene' && (
                <>
                  {(
                    [
                      { id: 'temperate_forest', label: '🌲 Bosque' },
                      { id: 'golden_desert', label: '🏜️ Desierto' },
                      { id: 'alpine_mountains', label: '🏔️ Montañas' },
                      { id: 'coral_seabed', label: '🌊 Fondo Mar' },
                      { id: 'none', label: '🎨 Sólido' },
                    ] as { id: HdriEnvironmentId; label: string }[]
                  ).map((hBtn) => {
                    const activeHdri = (quality.hdriEnvironment || 'none') === hBtn.id;
                    return (
                      <button
                        key={hBtn.id}
                        type="button"
                        onClick={() => applyHdriEnvironment(hBtn.id, false)}
                        className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                          activeHdri
                            ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100 font-semibold'
                            : 'bg-[#121c2c] border-slate-700 text-slate-300 hover:border-emerald-400/50'
                        }`}
                      >
                        {hBtn.label}
                      </button>
                    );
                  })}
                  <span className="text-slate-700">|</span>
                  {(
                    [
                      { id: 'overview', label: 'Perspectiva' },
                      { id: 'front', label: 'Frontal' },
                      { id: 'top', label: 'Planta' },
                    ] as { id: CameraPreset; label: string }[]
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => viewportRef.current?.setCameraPreset(cam.id)}
                      className="px-2 py-0.5 rounded-full bg-[#121c2c] hover:bg-emerald-500/20 border border-slate-700 hover:border-emerald-400/50 text-slate-200 hover:text-emerald-200 cursor-pointer whitespace-nowrap"
                    >
                      {cam.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateQuality('shadowsEnabled', !(quality.shadowsEnabled ?? true))
                    }
                    className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      quality.shadowsEnabled ?? true
                        ? 'bg-amber-500/25 border-amber-400 text-amber-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-400'
                    }`}
                  >
                    🌓 Sombras {quality.shadowsEnabled ?? true ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQuality('showCompassSolar', !quality.showCompassSolar)}
                    className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      quality.showCompassSolar
                        ? 'bg-yellow-500/25 border-yellow-400 text-yellow-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-400'
                    }`}
                  >
                    ☀️ Sol 3D {quality.showCompassSolar ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQuality('showGrid', !quality.showGrid)}
                    className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      quality.showGrid
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-400'
                    }`}
                  >
                    Rejilla
                  </button>
                  <button
                    type="button"
                    onClick={() => updateParam('windEnabled', !params.windEnabled)}
                    className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                      params.windEnabled
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100 font-semibold'
                        : 'bg-[#121c2c] border-slate-700 text-slate-400'
                    }`}
                  >
                    🌬️ Viento
                  </button>
                </>
              )}

              {activePhase === 'library' && (
                <>
                  <button
                    type="button"
                    onClick={handleSaveNewLocalModel}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/60 text-emerald-100 font-semibold cursor-pointer whitespace-nowrap"
                  >
                    💾 Guardar Modelo
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadEntireLibraryJson(savedModels)}
                    className="px-2 py-0.5 rounded-full bg-[#121c2c] hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    📤 Exportar JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-0.5 rounded-full bg-[#121c2c] hover:bg-slate-800 border border-slate-700 text-sky-200 cursor-pointer whitespace-nowrap"
                  >
                    📥 Importar JSON
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCache}
                    className="px-2 py-0.5 rounded-full bg-[#121c2c] hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/50 text-slate-300 hover:text-rose-200 cursor-pointer whitespace-nowrap"
                  >
                    🗑️ Limpiar Caché
                  </button>
                </>
              )}

              <span className="text-slate-700">|</span>
              <button
                type="button"
                onClick={() => viewportRef.current?.setCameraPreset('overview')}
                className="px-2 py-0.5 rounded-full bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 font-semibold cursor-pointer whitespace-nowrap"
                title="Reencuadrar automáticamente la figura 3D actual en el visor"
              >
                🎯 Encuadrar
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextAuto = !(quality.autoFrameCamera ?? true);
                  updateQuality('autoFrameCamera', nextAuto);
                  if (nextAuto) {
                    viewportRef.current?.setCameraPreset('overview');
                  }
                  showTempNotice(
                    nextAuto
                      ? '🔍 Auto-Zoom automático activado (ajusta cámara al tamaño 3D)'
                      : '🔍 Auto-Zoom automático desactivado (zoom manual)'
                  );
                }}
                className={`px-2 py-0.5 rounded-full font-medium border cursor-pointer whitespace-nowrap ${
                  quality.autoFrameCamera ?? true
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 font-semibold'
                    : 'bg-[#121c2c] border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
                title="Ajustar automáticamente el zoom cuando cambia el tamaño de la figura 3D"
              >
                🔍 Auto {quality.autoFrameCamera ?? true ? 'ON' : 'OFF'}
              </button>
            </div>
            {hybridPanelOpen && activePhase === 'catalog' && (
              <div className="pointer-events-auto absolute top-11 left-2 right-2 z-50 grid grid-cols-[12.5rem_minmax(0,1fr)] items-stretch gap-2 rounded-xl border border-indigo-400/35 bg-[#0b1320]/[0.94] p-2 text-left text-xs text-slate-200 shadow-xl shadow-black/40 backdrop-blur-xl">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex h-5 items-center justify-between">
                    <h3 className="text-[11px] font-semibold text-indigo-100">Híbrido</h3>
                    <button
                      type="button"
                      onClick={() => setHybridPanelOpen(false)}
                      className="rounded px-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      aria-label="Cerrar generador de híbridos"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="flex min-w-0 gap-1">
                    <select
                      aria-label="Progenitor A"
                      value={hybridDonorA}
                      onChange={(event) => setHybridDonorA(event.target.value)}
                      className="h-6 min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 text-[10px] text-slate-100"
                    >
                      {allCatalogSpecies.map((species) => (
                        <option key={species.id} value={species.id}>{species.name}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Progenitor B"
                      value={hybridDonorB}
                      onChange={(event) => setHybridDonorB(event.target.value)}
                      className="h-6 min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 text-[10px] text-slate-100"
                    >
                      <option value="random">Aleatorio</option>
                      {allCatalogSpecies.map((species) => (
                        <option key={species.id} value={species.id}>{species.name}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const candidates = generateHybridCandidates({
                        donorAId: hybridDonorA || undefined,
                        donorBId: hybridDonorB === 'random' ? undefined : hybridDonorB,
                        novelty: 0.55,
                      }, 3);
                      renderedHybridPreviewKeys.current.clear();
                      setHybridPreviewUrls({});
                      setHybridBatchId((batch) => batch + 1);
                      setActiveHybridCandidateIndex(null);
                      setHybridCandidates(candidates);
                    }}
                    className="h-6 rounded-md border border-indigo-400/50 bg-indigo-500/20 px-2 text-[10px] font-semibold text-indigo-100 hover:bg-indigo-500/35"
                  >
                    Generar 3 nuevas
                  </button>
                </div>
                {hybridCandidates.length > 0 ? (
                  <div className="grid min-w-0 grid-cols-3 gap-1.5">
                    {hybridCandidates.map((candidate, index) => (
                      <button
                        key={`${candidate.hybridName}-${index}`}
                        type="button"
                        onClick={() => {
                          applyHybridCandidate(candidate);
                          setActiveHybridCandidateIndex(index);
                        }}
                        className={`flex min-w-0 items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left ${
                          activeHybridCandidateIndex === index
                            ? 'border-emerald-400/60 bg-emerald-500/10'
                            : 'border-slate-800 bg-slate-900/60 hover:border-indigo-400/60 hover:bg-indigo-500/10'
                        }`}
                      >
                        <span className="flex h-[4.25rem] w-[4.25rem] shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#080f18] text-[9px] text-slate-500">
                          {hybridPreviewUrls[index] ? (
                            <img
                              src={hybridPreviewUrls[index] || undefined}
                              alt={`Vista previa de ${candidate.hybridName}`}
                              className="h-full w-full object-contain"
                            />
                          ) : Object.prototype.hasOwnProperty.call(hybridPreviewUrls, index) ? (
                            'Sin vista'
                          ) : (
                            'Preparando'
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[10px] font-semibold text-slate-100">
                            {candidate.hybridName}
                            {activeHybridCandidateIndex === index && (
                              <span className="ml-1 text-[9px] font-normal text-emerald-300">Vista</span>
                            )}
                          </span>
                          <span className="mt-0.5 block truncate text-[9px] text-slate-400">
                            {candidate.lineageSummary}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center rounded-lg border border-dashed border-slate-700/70 text-[10px] text-slate-500">
                    Las tres miniaturas aparecerán aquí
                  </div>
                )}
              </div>
            )}
          </div>
  );
}
