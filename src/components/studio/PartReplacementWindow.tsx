import {
  PartVisualThumb,
} from '../BotanicalVisualThumb';
import {
  UnifiedPartCategory,
  UnifiedPartEntry,
  applyUnifiedPartToTreeParams,
} from '../../utils/partsLibrary';
import type { StudioState } from '../../hooks/useStudioState';

export function PartReplacementWindow({ studio }: { studio: StudioState }) {
  const {
    params,
    setParams,
    swapperPos,
    setSwapperPos,
    swapperSubCat,
    setSwapperSubCat,
    swapperQuery,
    setSwapperQuery,
    unifiedParts,
    mainViewportRef,
    swapperPanelRef,
    highlightedPart,
    setHighlightedPart,
    showTempNotice,
    inferDefaultCustomElement,
  } = studio;
  return (
    <>
{highlightedPart && (() => {
            const curEl = inferDefaultCustomElement(params);
            const subTabs: Array<{ cat: UnifiedPartCategory; label: string }> =
              highlightedPart === 'canopy'
                ? [
                    { cat: 'canopy', label: '🌿 Copas / Flores' },
                    { cat: 'leaf', label: '🍃 Hojas' },
                    { cat: 'tip', label: '✨ Puntas' },
                    { cat: 'shader', label: '🎨 Shaders' },
                  ]
                : highlightedPart === 'trunk'
                ? [
                    { cat: 'stem', label: '🌳 Tallos / Troncos' },
                    { cat: 'surface', label: '🌵 Superficies' },
                    { cat: 'bark', label: '🪵 Cortezas' },
                  ]
                : [
                    { cat: 'hanging', label: '🍃 Colgantes' },
                    { cat: 'basal', label: '🌱 Base / Raíz' },
                  ];

            const activeCat = subTabs.some((t) => t.cat === swapperSubCat)
              ? swapperSubCat
              : subTabs[0].cat;

            const qNorm = swapperQuery.trim().toLowerCase();
            const matchingParts = unifiedParts.filter(
              (pItem) =>
                pItem.category === activeCat &&
                (!qNorm ||
                  pItem.name.toLowerCase().includes(qNorm) ||
                  (pItem.subGroup || '').toLowerCase().includes(qNorm))
            );

            const isPartCurrentlyActive = (pItem: UnifiedPartEntry): boolean => {
              if (pItem.category === 'canopy') {
                return curEl.canopyElement === pItem.customElementPatch?.canopyElement;
              }
              if (pItem.category === 'stem') {
                return curEl.stemStructure === pItem.customElementPatch?.stemStructure;
              }
              if (pItem.category === 'surface') {
                return curEl.surfaceElement === pItem.customElementPatch?.surfaceElement;
              }
              if (pItem.category === 'hanging') {
                return curEl.hangingElement === pItem.customElementPatch?.hangingElement;
              }
              if (pItem.category === 'tip') {
                return curEl.synthesizedTipPrimitive === pItem.customElementPatch?.synthesizedTipPrimitive;
              }
              if (pItem.category === 'basal') {
                return curEl.synthesizedBasalFoliage === pItem.customElementPatch?.synthesizedBasalFoliage;
              }
              if (pItem.category === 'bark') {
                return params.barkType === pItem.barkType;
              }
              if (pItem.category === 'shader') {
                return params.tonalMode === pItem.tonalMode;
              }
              if (pItem.category === 'leaf') {
                return Boolean(
                  params.customLeaf &&
                    pItem.customLeafDesign &&
                    params.customLeaf.id === pItem.customLeafDesign.id
                );
              }
              return false;
            };

            const grouped = new Map<string, UnifiedPartEntry[]>();
            for (const item of matchingParts) {
              const gName = item.subGroup || 'General';
              if (!grouped.has(gName)) grouped.set(gName, []);
              grouped.get(gName)!.push(item);
            }

            return (
              <div
                ref={swapperPanelRef}
                style={
                  swapperPos
                    ? { left: `${swapperPos.x}px`, top: `${swapperPos.y}px` }
                    : { top: '52px', right: '12px' }
                }
                className="absolute w-76 h-[min(78%,560px)] max-h-[calc(100%-56px)] bg-[#0b1320]/95 backdrop-blur-md border-2 border-rose-500/80 rounded-xl shadow-2xl z-30 pointer-events-auto flex flex-col overflow-hidden"
              >
                {/* Draggable Header */}
                <div
                  onPointerDown={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return;
                    const mainEl = mainViewportRef.current;
                    const panelEl = swapperPanelRef.current;
                    if (!mainEl || !panelEl) return;
                    e.preventDefault();
                    const mainRect = mainEl.getBoundingClientRect();
                    const panelRect = panelEl.getBoundingClientRect();
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const startLeft = panelRect.left - mainRect.left;
                    const startTop = panelRect.top - mainRect.top;
                    const panelW = panelRect.width || 304;

                    const onMove = (mv: PointerEvent) => {
                      const nextX = Math.round(
                        Math.max(
                          8,
                          Math.min(
                            Math.max(8, mainRect.width - panelW - 8),
                            startLeft + (mv.clientX - startX)
                          )
                        )
                      );
                      const nextY = Math.round(
                        Math.max(
                          8,
                          Math.min(
                            Math.max(8, mainRect.height - 80),
                            startTop + (mv.clientY - startY)
                          )
                        )
                      );
                      setSwapperPos({ x: nextX, y: nextY });
                    };
                    const onUp = () => {
                      window.removeEventListener('pointermove', onMove);
                      window.removeEventListener('pointerup', onUp);
                    };
                    window.addEventListener('pointermove', onMove);
                    window.addEventListener('pointerup', onUp);
                  }}
                  title="Arrastra desde aquí para mover esta ventana"
                  className="px-3 py-2 bg-[#131f31] border-b border-slate-800 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-slate-400 text-xs leading-none shrink-0">⋮⋮</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                    <span className="text-[11px] font-bold text-rose-200 truncate">
                      Sustituir:{' '}
                      {highlightedPart === 'canopy'
                        ? 'Copa / Flor'
                        : highlightedPart === 'trunk'
                        ? 'Tronco / Tallo'
                        : 'Raíces / Base'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {swapperPos && (
                      <button
                        type="button"
                        onClick={() => setSwapperPos(null)}
                        title="Volver a la esquina derecha"
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-600 cursor-pointer"
                      >
                        ↺
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHighlightedPart(null)}
                      className="px-2 py-0.5 rounded bg-rose-950/80 hover:bg-rose-800 text-[10px] text-rose-200 border border-rose-500/40 cursor-pointer"
                      title="Cerrar selector visual (o pulsa en el fondo)"
                    >
                      Cerrar ✕
                    </button>
                  </div>
                </div>

                {/* Sub-category tabs + quick Search */}
                <div className="p-2 bg-[#0e1726] border-b border-slate-800/90 space-y-1.5">
                  <div className="grid grid-cols-3 gap-1">
                    {subTabs.map((tab) => (
                      <button
                        key={tab.cat}
                        type="button"
                        onClick={() => setSwapperSubCat(tab.cat)}
                        className={`px-1.5 py-1 rounded text-[10px] font-semibold cursor-pointer truncate border transition-colors ${
                          activeCat === tab.cat
                            ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                            : 'bg-[#142033] border-slate-700/80 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={swapperQuery}
                    onChange={(e) => setSwapperQuery(e.target.value)}
                    placeholder={`Buscar en ${subTabs.find((t) => t.cat === activeCat)?.label || 'partes'} (${matchingParts.length})...`}
                    className="w-full bg-[#090f18] border border-slate-700 rounded px-2 py-1 text-[10px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                  />
                </div>

                {/* Scrollable Visual 3D Part Grid grouped by Subtype */}
                <div className="flex-1 overflow-y-auto studio-scroll p-2 space-y-2.5">
                  {Array.from(grouped.entries()).map(([groupTitle, items]) => (
                    <div key={groupTitle} className="space-y-1.5">
                      <div className="px-1.5 py-0.5 rounded bg-[#152236] text-[10px] font-semibold text-amber-200 flex items-center justify-between">
                        <span className="truncate">{groupTitle}</span>
                        <span className="text-[9px] font-mono text-emerald-300">{items.length}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {items.map((part) => {
                          const isActive = isPartCurrentlyActive(part);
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
                                showTempNotice(`Sustituida por "${part.name}"`);
                              }}
                              className={`relative rounded-lg border p-1.5 flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                isActive
                                  ? 'bg-rose-950/40 border-rose-400 ring-1 ring-rose-400/60'
                                  : 'bg-[#131d2b] border-slate-800 hover:border-emerald-400/75 hover:bg-[#172436]'
                              }`}
                            >
                              {isActive && (
                                <span className="absolute top-1 right-1 z-10 px-1 py-0.2 rounded bg-rose-500 text-white text-[8px] font-bold">
                                  ✓ Activa
                                </span>
                              )}
                              <div className="w-full aspect-square rounded bg-[#080d15] border border-slate-800/80 flex items-center justify-center overflow-hidden p-0.5">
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
                                    colorTrunk={params.colorTrunk || part.palette.trunk}
                                    colorMain={params.colorLeafMain || part.palette.main}
                                    colorTip={params.colorLeafTip || part.palette.tip}
                                    colorFlower={params.colorFlower || part.palette.flower}
                                    colorAccent={params.colorAccent || part.palette.accent}
                                    size={78}
                                  />
                                ) : (
                                  <div
                                    className="w-14 h-14 rounded-full border border-white/20 shadow-inner"
                                    style={{
                                      background: `radial-gradient(circle at 30% 30%, ${part.palette.tip} 0%, ${part.palette.main} 45%, ${part.palette.flower} 75%, ${part.palette.accent} 100%)`,
                                    }}
                                  />
                                )}
                              </div>
                              <div className="w-full text-center font-semibold text-[10px] text-slate-100 leading-tight line-clamp-2">
                                {part.name}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
    </>
  );
}
