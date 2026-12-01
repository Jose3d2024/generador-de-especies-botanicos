import {
  LeafDesignerPanel,
} from './components/LeafDesignerPanel';
import {
  StudioPhaseWindow,
} from './components/StudioPhaseWindow';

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

export default function App() {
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
  } = studio;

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

      {/* Single-Row Clean Studio Phase Header */}
      <StudioHeader studio={studio} />

      {/* Clean Studio Phase Workspace: Dockable/Floating Active Phase Window + Unobstructed 3D Viewport */}
      <div ref={workspaceContainerRef} className="flex-1 flex overflow-hidden relative">
        <StudioPhaseWindow
          phase={activePhase}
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
          onClose={() => setSidebarOpen(false)}
        >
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
        </StudioPhaseWindow>

        {/* Right 3D Viewport Pane — Clean & Unobstructed (Contextual Action Bar sits inside) */}
        <ViewportPane studio={studio} />
      </div>

      {/* AI Image-to-3D Botanical Designer & Local AI Provider Configuration Modal */}
      <AiDesignerModal studio={studio} />
    </div>
  );
}
