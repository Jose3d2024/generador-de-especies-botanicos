import {
  Check,
} from 'lucide-react';
import {
  IvySeedPoint,
  SurfaceSculptStamp,
  LocalDetailZone,
} from '../../types/botany';
import {
  TONAL_SHADER_META,
} from '../../data/speciesCatalog';
import {
  TreeViewport,
} from '../TreeViewport';
import {
  DEFAULT_IVY_CONFIG,
} from '../../engine/climbingIvyEngine';
import type { StudioState } from '../../hooks/useStudioState';
import { PartReplacementWindow } from './PartReplacementWindow';
import { ContextActionBar } from './ContextActionBar';

export function ViewportPane({
  studio,
  hideEmptyCanvasNotice = false,
}: {
  studio: StudioState;
  hideEmptyCanvasNotice?: boolean;
}) {
  const {
    params,
    setParams,
    quality,
    isCanvasBlank,
    setIsCanvasBlank,
    cacheVersion,
    historyMeta,
    stats,
    setStats,
    saveNotice,
    activeHybridInfo,
    activeAiDesignInfo,
    freehandTool,
    trimBrushRadiusM,
    selectedSculptLimbId,
    setSelectedSculptLimbId,
    setProceduralBranchNodes,
    selectedProceduralBranchId,
    setSelectedProceduralBranchId,
    proceduralBranchPickMode,
    setProceduralBranchPickMode,
    surfaceSculptMode,
    surfaceSculptRadius,
    surfaceSculptFalloff,
    surfaceSculptStrength,
    sculptFocusActiveLimb,
    sculptBrushRadius,
    viewportRef,
    mainViewportRef,
    highlightedPart,
    setHighlightedPart,
    currentSpecies,
    showTempNotice,
    handleUndo,
    handleViewportPartClick,
    updateParam,
    handleDropShader,
    handleStartSculptFromScratch,
    handleAddSculptLimb,
    handleUpdateSculptLimbPoint,
    handleAddWoodKnot,
    handleRemoveWoodKnot,
    tonalModeNow,
  } = studio;
  return (
<main ref={mainViewportRef} className="flex-1 h-full relative overflow-hidden">
          <TreeViewport
            ref={viewportRef}
            params={params}
            quality={quality}
            onStatsUpdate={setStats}
            isCanvasBlank={isCanvasBlank}
            cacheVersion={cacheVersion}
            onPartClick={handleViewportPartClick}
            selectedPart={highlightedPart}
            onBackgroundClick={() => setHighlightedPart(null)}
            onDropShader={handleDropShader}
            selectedProceduralBranchId={selectedProceduralBranchId}
            proceduralBranchPickMode={proceduralBranchPickMode}
            onSelectProceduralBranch={(nodeId) => {
              setSelectedProceduralBranchId(nodeId);
              if (nodeId) {
                setProceduralBranchPickMode(false);
                showTempNotice(`Rama seleccionada: ${nodeId}`);
              }
            }}
            onProceduralBranchNodesReady={setProceduralBranchNodes}
            surfaceSculptMode={surfaceSculptMode}
            surfaceSculptRadius={surfaceSculptRadius}
            surfaceSculptFalloff={surfaceSculptFalloff}
            surfaceSculptStrength={surfaceSculptStrength}
            onAddSurfaceSculptStamp={(stamp: SurfaceSculptStamp) => {
              setParams((prev) => {
                const sc = prev.sculptTree;
                if (!sc) return prev;
                return {
                  ...prev,
                  sculptTree: {
                    ...sc,
                    surfaceSculptStamps: [...(sc.surfaceSculptStamps || []).slice(-180), stamp],
                  },
                };
              });
            }}
            onAddLocalDetailZone={(zone: LocalDetailZone) => {
              setParams((prev) => {
                const sc = prev.sculptTree;
                if (!sc) return prev;
                return {
                  ...prev,
                  sculptTree: {
                    ...sc,
                    detailZones: [...(sc.detailZones || []).slice(-60), zone],
                  },
                };
              });
            }}
            freehandTool={freehandTool}
            trimBrushRadiusM={trimBrushRadiusM}
            selectedSculptLimbId={selectedSculptLimbId}
            sculptFocusActiveLimbOnly={sculptFocusActiveLimb}
            sculptBrushRadius={sculptBrushRadius}
            onAddSculptLimb={handleAddSculptLimb}
            onSelectSculptLimb={setSelectedSculptLimbId}
            onUpdateSculptLimbPoint={handleUpdateSculptLimbPoint}
            onFreehandSplineChange={(pts) => {
              updateParam('freehandSplinePts', pts);
              showTempNotice('Curva Spline aplicada a mano alzada');
            }}
            onAddTrimSphere={(sp) => {
              setParams((prev) => ({
                ...prev,
                trimmedPruneSpheres: [...(prev.trimmedPruneSpheres || []).slice(-35), sp],
              }));
            }}
            onAddIvySeedPoint={(pt: IvySeedPoint) => {
              setParams((prev) => {
                const cur = { ...DEFAULT_IVY_CONFIG, ...(prev.ivyConfig || {}) };
                return {
                  ...prev,
                  ivyConfig: {
                    ...cur,
                    enabled: true,
                    seedPoints: [...(cur.seedPoints || []).slice(-15), pt],
                  },
                };
              });
              showTempNotice('Semilla de hiedra sembrada en la malla 3D');
            }}
            onAddWoodKnot={handleAddWoodKnot}
            onRemoveWoodKnot={handleRemoveWoodKnot}
          />

          {/* Clean Phase-Exclusive Contextual Action Bar (Shows ONLY tools for the active phase) */}
          <ContextActionBar studio={studio} />

          {saveNotice && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-35">
              <div className="px-3 py-1.5 rounded-lg bg-emerald-950/95 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-1.5 font-medium shadow-xl">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            </div>
          )}

          {isCanvasBlank && !hideEmptyCanvasNotice && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
              <div className="pointer-events-auto bg-[#0b1320]/90 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-3 shadow-2xl flex flex-col items-center gap-2 text-center">
                <div className="text-xs font-semibold text-slate-200">
                  Lienzo 3D vacío
                </div>
                <div className="text-[10px] text-slate-400 max-w-[240px]">
                  Elige cualquier especie del catálogo, ajusta un parámetro o restaura el modelo anterior.
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleStartSculptFromScratch}
                    className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-bold cursor-pointer"
                  >
                    ✨ Diseñar Árbol Desde Cero
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCanvasBlank(false)}
                    className="px-2.5 py-1 rounded bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-200 text-[10px] font-semibold cursor-pointer"
                  >
                    🌳 Restaurar Especie
                  </button>
                  {historyMeta.canUndo && (
                    <button
                      type="button"
                      onClick={handleUndo}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[10px] font-medium cursor-pointer"
                    >
                      ↩️ Deshacer
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {freehandTool.startsWith('sculpt_') && (
            <div className="pointer-events-none absolute bottom-14 left-3 z-25 bg-[#0b1320]/90 backdrop-blur-md border border-emerald-500/45 rounded-lg px-3 py-1.5 shadow-lg text-[10px] text-slate-200 flex items-center gap-2">
              <span className="font-bold text-emerald-300">
                {freehandTool === 'sculpt_trunk'
                  ? '🪵 Arrastra desde el suelo hacia arriba para dibujar el tronco'
                  : freehandTool === 'sculpt_branch'
                  ? '🌿 Arrastra desde cualquier tronco o rama para sacar ramas o ramitas'
                  : freehandTool === 'sculpt_root'
                  ? '🌱 Arrastra desde la base del tronco hacia afuera para dibujar una raíz'
                  : '✋ Haz clic en una rama y arrastra sus nodos numerados para deformar en 3D'}
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-amber-300 font-semibold">[Espacio] = Rotar Cámara 3D</span>
            </div>
          )}

          {/* Floating Right-Docked Visual Part Replacement Window (Opens when clicking any 3D part!) */}
          <PartReplacementWindow studio={studio} />

          {/* Compact Telemetry Badge at Bottom-Right Corner */}
          <div className="absolute bottom-2.5 right-3 pointer-events-none z-20">
            <div className="pointer-events-auto bg-[#0e151f] border border-slate-800/90 rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs shadow-md">
              <span className="font-semibold text-slate-100">
                {activeAiDesignInfo
                  ? activeAiDesignInfo.name
                  : activeHybridInfo
                  ? activeHybridInfo.name
                  : currentSpecies.name}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-emerald-400 font-medium">
                {TONAL_SHADER_META[tonalModeNow].short}
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono text-sky-400 tabular-nums">
                H {stats.treeHeightM}m × Ø {stats.crownDiameterM}m
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono text-slate-300 tabular-nums">
                {stats.triangles.toLocaleString()} tris ({stats.vertices.toLocaleString()} verts)
              </span>
            </div>
          </div>
        </main>
  );
}
