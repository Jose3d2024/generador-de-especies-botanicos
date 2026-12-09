import { useState } from 'react';
import { CatalogStudio } from './components/CatalogStudio';
import { CustomBarkShaderStudio } from './components/CustomBarkShaderStudio';
import { BotanicalOptimizerModal } from './components/BotanicalOptimizerModal';
import { BonsaiStudioModal } from './components/BonsaiStudioModal';
import { BotanicalPartStudioPanel } from './components/BotanicalPartStudioPanel';
import { LeafDesignerPanel } from './components/LeafDesignerPanel';
import { StudioPhaseWindow } from './components/StudioPhaseWindow';
import { BarkType, TonalShaderMode } from './types/botany';

import { useStudioState } from './hooks/useStudioState';
import { AiDesignerModal } from './components/studio/AiDesignerModal';
import { ViewportPane } from './components/studio/ViewportPane';
import { ScenePhase } from './components/studio/ScenePhase';
import { VinesPhase } from './components/studio/VinesPhase';
import { AnatomyPhase } from './components/studio/AnatomyPhase';
import { SculptPhase } from './components/studio/SculptPhase';
import { ShadersPhase } from './components/studio/ShadersPhase';
import { CatalogPhase } from './components/studio/CatalogPhase';
import { LibraryPhase } from './components/studio/LibraryPhase';
import { ActiveAiBanner } from './components/studio/ActiveAiBanner';
import { StudioHeader } from './components/studio/StudioHeader';

function StudioApp() {
  const [isBonsaiStudioOpen, setIsBonsaiStudioOpen] = useState(false);
  const [isPartStudioOpen, setIsPartStudioOpen] = useState(false);
  const [returnToPartStudio, setReturnToPartStudio] = useState(false);
  const studio = useStudioState();
  const {
    params,
    activePhase,
    sidebarOpen,
    setSidebarOpen,
    sidebarWidth,
    setSidebarWidth,
    phaseWindowFloating,
    phaseWindowPos,
    setPhaseWindowPos,
    workspaceContainerRef,
    handleTogglePhaseFloating,
    setAiModalOpen,
    leafEditorDraft,
    allLibraryLeaves,
    speciesDefaultLeaf,
    fileInputRef,
    aiFileInputRef,
    handleApplyCustomLeaf,
    handleClearCustomLeaf,
    handleSaveCustomLeaf,
    handleDeleteCustomLeaf,
    handleImportFileChange,
    handleSelectAiImageFile,
    updateParam,
    selectPhase,
    showTempNotice,
    handleUpdateSculptConfig,
    ensureSculptConfigForParams,
    isOptimizerOpen,
    setIsOptimizerOpen,
    isCatalogStudioOpen,
    setIsCatalogStudioOpen,
    viewportRef,
    stats,
  } = studio;

  if (isCatalogStudioOpen) {
    return <CatalogStudio onClose={() => setIsCatalogStudioOpen(false)} />;
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#0a0f16] text-slate-100 flex flex-col select-none">
      {/* Hidden File Input for Local Disk JSON Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.arborea.json"
        onChange={handleImportFileChange}
        className="hidden"
      />

      {/* Hidden File Input for AI Plant Image Upload */}
      <input
        ref={aiFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleSelectAiImageFile(f);
            setAiModalOpen(true);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Single-Row Clean Studio Phase Header with Collapsible Persianas */}
      <StudioHeader
        studio={studio}
        isPartStudioOpen={isPartStudioOpen}
        onClosePartStudio={() => setIsPartStudioOpen(false)}
        onOpenBonsaiStudio={() => setIsBonsaiStudioOpen((v) => !v)}
        onOpenPartStudio={() => {
          if (isPartStudioOpen) {
            if (!sidebarOpen) {
              setSidebarOpen(true);
            } else {
              setIsPartStudioOpen(false);
            }
          } else {
            setSidebarOpen(true);
            setIsPartStudioOpen(true);
          }
        }}
      />

      {/* Clean Studio Phase Workspace: Dockable/Floating Active Phase Window + Unobstructed 3D Viewport */}
      <div
        ref={workspaceContainerRef}
        className="flex-1 flex overflow-hidden relative"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-arborea-shader')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={(e) => {
          const raw = e.dataTransfer.getData('application/x-arborea-shader');
          if (!raw) return;
          e.preventDefault();
          try {
            const d = JSON.parse(raw) as { kind: 'bark' | 'tonal'; value: string };
            if (d.kind === 'bark') {
              handleUpdateSculptConfig({
                trunkBarkType: d.value as BarkType,
                rootBarkType: d.value as BarkType,
              });
              showTempNotice('Corteza aplicada al árbol');
            } else if (d.kind === 'tonal') {
              const cur = ensureSculptConfigForParams(params);
              handleUpdateSculptConfig({
                leaves: { ...cur.leaves, tonalMode: d.value as TonalShaderMode },
              });
              showTempNotice('Shader de hojas aplicado');
            }
          } catch {
            /* ignore malformed drop */
          }
        }}
      >
        {(activePhase as string) === 'shaders' && !isPartStudioOpen ? (
          <CustomBarkShaderStudio
            params={params}
            onUpdateParam={(key, value) => {
              updateParam(key, value);
              if (params.engine === 'custom_sculpt') {
                if (key === 'barkType') {
                  handleUpdateSculptConfig({
                    trunkBarkType: value as BarkType,
                    rootBarkType: value as BarkType,
                  });
                } else if (key === 'colorTrunk') {
                  handleUpdateSculptConfig({
                    trunkColor: value as string,
                    rootColor: value as string,
                  });
                }
              }
            }}
            onCloseStudio={() => {
              if (returnToPartStudio) {
                setReturnToPartStudio(false);
                setSidebarOpen(true);
                setIsPartStudioOpen(true);
                selectPhase('anatomy');
              } else {
                selectPhase('anatomy');
              }
            }}
            showTempNotice={showTempNotice}
          />
        ) : (
          <>
            <StudioPhaseWindow
              phase={isPartStudioOpen ? 'parts' : activePhase}
              isOpen={sidebarOpen}
              floating={phaseWindowFloating}
              width={sidebarWidth}
              pos={phaseWindowPos}
              containerRef={workspaceContainerRef}
              onChangeWidth={setSidebarWidth}
              onCommitWidth={(w) => {
                try {
                  localStorage.setItem('arborea_sidebar_width_v1', String(w));
                } catch {
                  // ignore storage write error
                }
              }}
              onChangePos={setPhaseWindowPos}
              onResetPos={() => setPhaseWindowPos({ x: 14, y: 54 })}
              onToggleFloating={handleTogglePhaseFloating}
              onClose={() => {
                if (isPartStudioOpen) {
                  setIsPartStudioOpen(false);
                } else {
                  setSidebarOpen(false);
                }
              }}
            >
              {isPartStudioOpen ? (
                <BotanicalPartStudioPanel
                  studio={studio}
                  onClose={() => setIsPartStudioOpen(false)}
                  onOpenBarkShaderStudio={() => {
                    setReturnToPartStudio(true);
                    setIsPartStudioOpen(false);
                    selectPhase('shaders');
                  }}
                />
              ) : (
                <>
                  {/* Compact 1-Line Active AI Banner in Catalog or Anatomy */}
                  <ActiveAiBanner studio={studio} />

                  {/* FASE BIBLIOTECA: MODELOS LOCALES vs PARTES Y HOJAS */}
                  <LibraryPhase studio={studio} />

                  {/* FASE ESPECIES: CATÁLOGO UNIFICADO (BÚSQUEDA + REINO/CATEGORÍA + PREHISTORIA + ACUÁTICAS) */}
                  <CatalogPhase studio={studio} />

                  {/* FASE SHADERS: MODOS GLSL, 5 COLORES, MULTICOLOR POR PIEZA, TRANSLUCIDEZ PBR Y PALETAS */}
                  <ShadersPhase studio={studio} />

                  {/* FASE MODELAR 3D: CONSTRUCTOR DESDE CERO + HERRAMIENTAS RÁPIDAS SOBRE PRESETS */}
                  <SculptPhase studio={studio} />

                  {/* FASE HOJAS: DISEÑADOR DE HOJAS 3D Y SHADERS DE HOJA */}
                  {activePhase === 'leaves' && (
                    <LeafDesignerPanel
                      activeLeaf={params.customLeaf}
                      speciesLeaf={speciesDefaultLeaf}
                      isAppliedToTree={Boolean(params.customLeaf)}
                      libraryLeaves={allLibraryLeaves}
                      onApplyLeafToTree={handleApplyCustomLeaf}
                      onClearLeafFromTree={handleClearCustomLeaf}
                      onSaveLeafToLibrary={handleSaveCustomLeaf}
                      onDeleteLeafFromLibrary={handleDeleteCustomLeaf}
                      initialDraftLeaf={leafEditorDraft}
                    />
                  )}

                  {/* FASE ANATOMÍA: PIEZAS MODULARES Y SLIDERS ESTRUCTURALES */}
                  <AnatomyPhase studio={studio} />

                  {/* FASE TREPADORAS: LIANAS CON FÍSICA + HIEDRA ADHERENTE 3D */}
                  <VinesPhase studio={studio} />

                  {/* FASE ESCENA: BASE 3D, FONDO, AYUDAS DEL VISOR, ILUMINACIÓN, ESTILOS Y EXPORTACIÓN */}
                  <ScenePhase studio={studio} />
                </>
              )}
            </StudioPhaseWindow>

            {/* Right 3D Viewport Pane — Clean & Unobstructed (Contextual Action Bar sits inside) */}
            <ViewportPane studio={studio} hideEmptyCanvasNotice={isPartStudioOpen} />
          </>
        )}
      </div>

      {/* Botanical Mesh Optimizer Modal */}
      {isOptimizerOpen && (
        <BotanicalOptimizerModal
          isOpen={isOptimizerOpen}
          onClose={() => setIsOptimizerOpen(false)}
          currentTris={stats.triangles}
          currentVerts={stats.vertices}
          onOptimize={async (opts) => {
            const res = (await viewportRef.current?.optimizeTreeMesh?.(opts)) ?? null;
            if (res) {
              showTempNotice(
                `Malla optimizada: -${res.reductionPercentage}% triángulos (${res.originalTris.toLocaleString()} → ${res.optimizedTris.toLocaleString()})`
              );
            }
            return res;
          }}
        />
      )}

      {/* Universal Bonsai Studio Modal (works on any loaded species) */}
      {isBonsaiStudioOpen && (
        <BonsaiStudioModal
          params={params}
          onPatchParams={(patch) => {
            studio.setParams((prev) => ({ ...prev, ...patch }));
          }}
          onClose={() => setIsBonsaiStudioOpen(false)}
          showTempNotice={showTempNotice}
        />
      )}

      {/* AI Image-to-3D Botanical Designer & Local AI Provider Configuration Modal */}
      <AiDesignerModal studio={studio} />
    </div>
  );
}

export default function App() {
  const catalogMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('catalogRender') === '1';
  return catalogMode ? <CatalogStudio /> : <StudioApp />;
}
