import { useEffect } from 'react';
import {
  Camera,
  Download,
  Trash2,
  Copy,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  CustomBotanicalElement,
} from '../../types/botany';
import {
  STEM_STRUCTURE_META,
  CANOPY_ELEMENT_META,
} from '../../data/speciesCatalog';
import {
  PartVisualThumb,
} from '../BotanicalVisualThumb';
import {
  downloadModelJson,
  downloadEntireLibraryJson,
} from '../../utils/localModelLibrary';
import {
  deduplicateUnifiedPartsLibrary,
  UnifiedPartCategory,
  applyUnifiedPartToTreeParams,
} from '../../utils/partsLibrary';
import {
  saveCustomElementToApp,
  saveCustomPartModule,
  replaceSavedPartModules,
  deleteSavedPartModule,
  deleteCustomElementFromApp,
} from '../../utils/aiPlantDesigner';
import { renderIsolatedSavedPartThumbnail } from '../../utils/real3DThumbRenderer';
import type { StudioState } from '../../hooks/useStudioState';

export function LibraryPhase({ studio }: { studio: StudioState }) {
  const {
    params,
    setParams,
    activePhase,
    librarySubTab,
    setLibrarySubTab,
    selectPhase,
    savedModels,
    activeSavedModelId,
    customModelName,
    setCustomModelName,
    setSaveNotice,
    setAiModalOpen,
    setCustomElements,
    savedPartModules,
    setSavedPartModules,
    newPartNameInput,
    setNewPartNameInput,
    partSearchQuery,
    setPartSearchQuery,
    partCategoryFilter,
    setPartCategoryFilter,
    savedCustomLeaves,
    allLibraryLeaves,
    unifiedParts,
    filteredUnifiedParts,
    fileInputRef,
    currentSpecies,
    showTempNotice,
    handleClearCustomLeaf,
    handleDeleteCustomLeaf,
    handleOpenLeafInDesigner,
    updateParam,
    handleSaveNewLocalModel,
    handleUpdateSavedModel,
    handleLoadSavedModel,
    handleDuplicateSavedModel,
    handleDeleteSavedModel,
    inferDefaultCustomElement,
  } = studio;

  useEffect(() => {
    const needsUpgrade = savedPartModules.some((m) => !m.isolatedThumbV2);
    if (!needsUpgrade) return;
    let changed = false;
    const upgraded = savedPartModules.map((m) => {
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
      setSavedPartModules(upgraded);
    }
  }, [savedPartModules]);

  return (
    <>
{activePhase === 'library' && (
                <div className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-2 gap-1.5 bg-[#0b111a] p-1 rounded-lg border border-slate-800/90">
                    <button
                      type="button"
                      onClick={() => setLibrarySubTab('models')}
                      className={`px-2 py-1.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        librarySubTab === 'models'
                          ? 'bg-emerald-500 text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      <span>🔖 Modelos Locales ({savedModels.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLibrarySubTab('parts')}
                      className={`px-2 py-1.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        librarySubTab === 'parts'
                          ? 'bg-amber-400 text-slate-950 shadow-sm'
                          : 'text-amber-200 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      <span>✨ Partes y Hojas ({unifiedParts.length})</span>
                    </button>
                  </div>

                  {librarySubTab === 'models' ? (
                <div className="flex flex-col gap-2.5">
                  <div className="bg-[#131f2e] border border-emerald-500/35 rounded-lg p-2 space-y-1.5">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={customModelName}
                        onChange={(e) => setCustomModelName(e.target.value)}
                        placeholder={`${currentSpecies.name.split(' (')[0]} #${params.seed}`}
                        className="flex-1 min-w-0 bg-[#0b1119] border border-slate-700 rounded px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        onClick={handleSaveNewLocalModel}
                        className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Camera className="w-3 h-3" />
                        Guardar
                      </button>
                      {activeSavedModelId && (
                        <button
                          onClick={() => handleUpdateSavedModel(activeSavedModelId)}
                          title="Sobrescribir modelo activo con la vista actual"
                          className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[11px] font-semibold text-slate-300">
                        Mis Modelos Guardados ({savedModels.length})
                      </span>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <button
                          onClick={() => downloadEntireLibraryJson(savedModels)}
                          className="text-emerald-400 hover:underline cursor-pointer"
                        >
                          Exportar .JSON
                        </button>
                        <span className="text-slate-600">·</span>
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="text-sky-400 hover:underline cursor-pointer"
                        >
                          Importar .JSON
                        </button>
                      </div>
                    </div>

                    {savedModels.length === 0 ? (
                      <div className="bg-[#141d2b] border border-slate-800 rounded-lg p-6 text-center space-y-2">
                        <p className="text-xs text-slate-300 font-medium">
                          Tu biblioteca local está vacía.
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Personaliza cualquier árbol, roca con musgo u hongo y pulsa «Guardar» para almacenar el modelo con su miniatura 3D.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {savedModels.map((model) => {
                          const isSelected = activeSavedModelId === model.id;
                          const isAlien =
                            model.category === 'Xenobotánica & Extraterrestres' ||
                            model.params.engine === 'alien_xenobotany';

                          return (
                            <div
                              key={model.id}
                              onClick={() => handleLoadSavedModel(model)}
                              className={`group rounded-lg border overflow-hidden transition-all cursor-pointer flex flex-col justify-between ${
                                isSelected
                                  ? 'bg-emerald-950/40 border-emerald-400 shadow-md'
                                  : isAlien
                                  ? 'bg-[#161527] border-purple-500/35 hover:border-purple-400/70'
                                  : 'bg-[#141d2b] border-slate-800/90 hover:border-slate-600'
                              }`}
                            >
                              <div className="relative w-full h-24 bg-[#090e15] overflow-hidden border-b border-slate-800/80">
                                <img
                                  src={model.thumbnailDataUrl}
                                  alt={model.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                />
                                <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[9px] font-mono text-slate-300 bg-slate-950/75 px-1.5 py-0.5 rounded">
                                  <span>H {model.stats?.treeHeightM ?? model.params.height}m</span>
                                  <span>·</span>
                                  <span>
                                    {Math.round((model.stats?.triangles || 42000) / 1000)}k tris
                                  </span>
                                </div>
                              </div>

                              <div className="p-2 flex flex-col gap-1">
                                <div className="font-semibold text-[11px] text-slate-100 leading-tight truncate">
                                  {model.name}
                                </div>
                                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 gap-1">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleLoadSavedModel(model);
                                      selectPhase(
                                        model.params.engine === 'custom_sculpt'
                                          ? 'sculpt'
                                          : 'anatomy'
                                      );
                                    }}
                                    className="flex-1 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-[10px] text-center cursor-pointer"
                                    title="Cargar modelo y abrir su ventana de edición"
                                  >
                                    Editar 3D
                                  </button>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      downloadModelJson(model);
                                    }}
                                    title="Descargar este modelo (.arborea.json)"
                                    className="p-1 rounded bg-slate-800/90 hover:bg-slate-700 text-emerald-400 cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" />
                                  </button>

                                  <button
                                    onClick={(e) => handleDuplicateSavedModel(model, e)}
                                    title="Duplicar modelo"
                                    className="p-1 rounded bg-slate-800/90 hover:bg-slate-700 text-slate-300 cursor-pointer"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>

                                  <button
                                    onClick={(e) => handleDeleteSavedModel(model.id, e)}
                                    title="Eliminar de la biblioteca local"
                                    className="p-1 rounded bg-slate-800/90 hover:bg-rose-950 text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
                  ) : (
                <div className="flex flex-col gap-2.5">
                  <div className="bg-[#131f2e] border border-amber-500/35 rounded-lg p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        Biblioteca de Partes ({unifiedParts.length})
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const { removedCount, remaining } = deduplicateUnifiedPartsLibrary();
                            setSavedPartModules(remaining);
                            setSaveNotice(
                              removedCount > 0
                                ? `🧹 Se eliminaron ${removedCount} partes repetidas de la biblioteca.`
                                : '✅ No hay partes repetidas en la biblioteca.'
                            );
                            setTimeout(() => setSaveNotice(null), 3000);
                          }}
                          title="Eliminar partes duplicadas o que ya existen en el catálogo nativo"
                          className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-[10px] font-semibold cursor-pointer"
                        >
                          🧹 Limpiar Repetidas
                        </button>
                        <button
                          onClick={() => setAiModalOpen(true)}
                          className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-[10px] font-semibold cursor-pointer"
                        >
                          + Foto
                        </button>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">
                      Contiene todas las partes nativas, extraídas de especies, shaders e inventadas por IA. La IA busca aquí antes de crear partes nuevas, guarda las inéditas que genera y los Híbridos toman sus piezas de esta biblioteca.
                    </p>
                    <input
                      type="text"
                      value={partSearchQuery}
                      onChange={(e) => setPartSearchQuery(e.target.value)}
                      placeholder="Buscar parte, especie o shader..."
                      className="w-full bg-[#0b1119] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          { id: 'all', label: 'Todas' },
                          { id: 'novel', label: `✨ IA/User (${savedPartModules.length + savedCustomLeaves.length})` },
                          { id: 'leaf', label: `🍃 Hojas (${allLibraryLeaves.length})` },
                          { id: 'canopy', label: 'Copas/Flores' },
                          { id: 'stem', label: 'Tallos' },
                          { id: 'surface', label: 'Superficies' },
                          { id: 'hanging', label: 'Colgantes' },
                          { id: 'tip', label: 'Puntas' },
                          { id: 'basal', label: 'Base' },
                          { id: 'bark', label: 'Cortezas' },
                          { id: 'shader', label: 'Shaders' },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setPartCategoryFilter(pill.id)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition cursor-pointer ${
                            partCategoryFilter === pill.id
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : 'bg-[#0d1520] border-slate-700/80 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800/80">
                      <input
                        type="text"
                        value={newPartNameInput}
                        onChange={(e) => setNewPartNameInput(e.target.value)}
                        placeholder="Guardar parte actual como..."
                        className="flex-1 min-w-0 bg-[#0b1119] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        onClick={() => {
                          const currentElem: CustomBotanicalElement = {
                            ...inferDefaultCustomElement(params),
                            ...(params.customElement || {}),
                          };
                          const autoLabel = `${STEM_STRUCTURE_META[currentElem.stemStructure]?.label.split(' ')[0] || 'Parte'} + ${CANOPY_ELEMENT_META[currentElem.canopyElement]?.label.split(' ')[0] || 'Copa'} #${params.seed}`;
                          const finalName = newPartNameInput.trim() || autoLabel;
                          const toSave: CustomBotanicalElement = {
                            ...currentElem,
                            id: `elem_user_${Date.now()}`,
                            name: finalName,
                            createdAt: Date.now(),
                          };
                          const updated = saveCustomElementToApp(toSave);
                          setCustomElements(updated);
                          const thumbUrl = renderIsolatedSavedPartThumbnail('canopy', toSave, params) || undefined;
                          const updatedModules = saveCustomPartModule(
                            finalName,
                            'canopy',
                            toSave,
                            undefined,
                            undefined,
                            undefined,
                            thumbUrl,
                            true
                          );
                          setSavedPartModules(updatedModules);
                          setNewPartNameInput('');
                          updateParam('engine', 'composed_custom');
                          updateParam('foliageType', 'ai_custom_element');
                          updateParam('customElement', toSave);
                          showTempNotice(`Parte "${finalName}" guardada en la Biblioteca`);
                        }}
                        className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-[10px] font-semibold cursor-pointer shrink-0"
                      >
                        + Guardar actual
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => selectPhase('leaves')}
                        className="flex-1 px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-[10px] font-semibold cursor-pointer flex items-center justify-center gap-1"
                      >
                        <span>🍃 Abrir Diseñador de Hojas y Shaders</span>
                      </button>
                      {params.customLeaf && (
                        <button
                          type="button"
                          onClick={handleClearCustomLeaf}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-rose-900/60 border border-slate-700 text-slate-300 text-[10px] cursor-pointer shrink-0"
                          title={`Quitar hoja activa (${params.customLeaf.name})`}
                        >
                          ✕ Hoja
                        </button>
                      )}
                    </div>
                  </div>

                  {filteredUnifiedParts.length === 0 ? (
                    <div className="bg-[#141d2b] border border-slate-800 rounded-lg p-6 text-center space-y-2">
                      <p className="text-xs text-slate-300 font-medium">
                        No hay partes que coincidan con el filtro actual.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPartSearchQuery('');
                          setPartCategoryFilter('all');
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
                      >
                        Mostrar todas las partes ({unifiedParts.length})
                      </button>
                    </div>
                  ) : (
                    (() => {
                      const catBadge: Record<UnifiedPartCategory, string> = {
                        stem: 'Tallo',
                        canopy: 'Copa/Flor',
                        leaf: 'Hoja',
                        surface: 'Superficie',
                        hanging: 'Colgante',
                        tip: 'Punta',
                        basal: 'Base',
                        bark: 'Corteza',
                        shader: 'Shader',
                        flower: 'Flor',
                      };
                      const groupsMap = new Map<string, typeof filteredUnifiedParts>();
                      for (const pItem of filteredUnifiedParts) {
                        const gKey = pItem.subGroup || catBadge[pItem.category] || 'Otros';
                        if (!groupsMap.has(gKey)) groupsMap.set(gKey, []);
                        groupsMap.get(gKey)!.push(pItem);
                      }
                      const groupedList = Array.from(groupsMap.entries());
                      const expandByDefault =
                        partSearchQuery.trim().length > 0 || partCategoryFilter !== 'all';

                      return (
                        <div className="space-y-2">
                          {groupedList.map(([groupTitle, groupItems], gIdx) => (
                            <details
                              key={groupTitle}
                              open={expandByDefault || gIdx < 2}
                              className="bg-[#111926] border border-slate-800/90 rounded-lg overflow-hidden group"
                            >
                              <summary className="px-2.5 py-2 bg-[#162133] cursor-pointer flex items-center justify-between text-[11px] font-semibold text-amber-200 select-none hover:bg-[#1b2940]">
                                <span className="truncate">{groupTitle}</span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  <span className="px-1.5 py-0.2 rounded bg-slate-900/90 text-emerald-300 text-[9px] font-mono">
                                    {groupItems.length}
                                  </span>
                                  <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">
                                    ▾
                                  </span>
                                </span>
                              </summary>
                              <div className="p-2 grid grid-cols-2 gap-2">
                                {groupItems.map((part) => {
                                  const sourceTag =
                                    part.source === 'ai_generated'
                                      ? '✨ IA'
                                      : part.source === 'user_saved'
                                      ? '★ User'
                                      : null;

                                  return (
                                    <div
                                      key={part.id}
                                      onClick={() => {
                                        setParams((prev) =>
                                          applyUnifiedPartToTreeParams(
                                            prev,
                                            part,
                                            inferDefaultCustomElement(prev)
                                          )
                                        );
                                        showTempNotice(
                                          `${catBadge[part.category]} "${part.name}" aplicada al modelo 3D`
                                        );
                                      }}
                                      title={`${part.name} — Haz clic para aplicar al 3D`}
                                      className="relative group/card rounded-lg border p-1.5 flex flex-col items-center gap-1.5 transition-all cursor-pointer bg-[#141d2b] border-slate-800/90 hover:border-emerald-400/75 hover:bg-[#182538]"
                                    >
                                      {sourceTag && (
                                        <span className="absolute top-1 left-1 z-10 px-1 py-0.2 rounded bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[8px] font-bold">
                                          {sourceTag}
                                        </span>
                                      )}
                                      {part.customLeafDesign && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleOpenLeafInDesigner(part.customLeafDesign!);
                                          }}
                                          className={`absolute top-1 ${
                                            part.savedModuleId || part.savedLeafId ? 'right-7' : 'right-1'
                                          } z-10 w-5 h-5 rounded bg-sky-950/90 hover:bg-sky-700 border border-sky-400/40 text-sky-200 text-[10px] flex items-center justify-center opacity-0 group-hover/card:opacity-100 transition-opacity cursor-pointer`}
                                          title="Editar forma, color, grosor y shader en el Diseñador de Hojas"
                                        >
                                          ✏️
                                        </button>
                                      )}
                                      {(part.savedModuleId || part.savedLeafId) && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (part.savedLeafId) {
                                              handleDeleteCustomLeaf(part.savedLeafId);
                                              return;
                                            }
                                            const nextModules = deleteSavedPartModule(
                                              part.savedModuleId!
                                            );
                                            setSavedPartModules(nextModules);
                                            if (part.customElementPatch?.id) {
                                              setCustomElements(
                                                deleteCustomElementFromApp(
                                                  part.customElementPatch.id,
                                                  part.name
                                                )
                                              );
                                            }
                                            showTempNotice(
                                              `Parte "${part.name}" borrada de la Biblioteca`
                                            );
                                          }}
                                          className="absolute top-1 right-1 z-10 w-5 h-5 rounded bg-rose-950/85 hover:bg-rose-700 border border-rose-500/40 text-rose-200 flex items-center justify-center opacity-0 group-hover/card:opacity-100 transition-opacity cursor-pointer"
                                          title="Eliminar esta parte guardada"
                                        >
                                          <Trash2 className="w-2.5 h-2.5" />
                                        </button>
                                      )}
                                      <div className="w-full aspect-square rounded-md bg-[#0a1019] border border-slate-800/80 flex items-center justify-center overflow-hidden p-1">
                                        {part.previewDataUrl ? (
                                          <img
                                            src={part.previewDataUrl}
                                            alt={part.name}
                                            className="w-full h-full object-contain"
                                            loading="lazy"
                                          />
                                        ) : part.thumbKind ? (
                                          <PartVisualThumb
                                            kind={part.thumbKind}
                                            value={part.thumbValue}
                                            colorTrunk={part.palette.trunk}
                                            colorMain={part.palette.main}
                                            colorTip={part.palette.tip}
                                            colorFlower={part.palette.flower}
                                            colorAccent={part.palette.accent}
                                            size={88}
                                          />
                                        ) : (
                                          <div
                                            className="w-16 h-16 rounded-full border border-white/20 shadow-inner"
                                            style={{
                                              background: `radial-gradient(circle at 30% 30%, ${part.palette.tip} 0%, ${part.palette.main} 45%, ${part.palette.flower} 75%, ${part.palette.accent} 100%)`,
                                            }}
                                          />
                                        )}
                                      </div>
                                      <div className="w-full text-center px-0.5">
                                        <div className="font-semibold text-[10px] text-slate-100 leading-tight line-clamp-2 group-hover/card:text-emerald-200">
                                          {part.name}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </details>
                          ))}
                        </div>
                      );
                    })()
                  )}
                </div>
                  )}
                </div>
              )}
    </>
  );
}
