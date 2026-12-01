import {
  Trash2,
} from 'lucide-react';
import {
  REPRESENTATION_STYLE_META,
  FOLIAGE_TYPE_META,
  TONAL_SHADER_META,
} from '../../data/speciesCatalog';
import {
  generateMiniaturePreviewDataUrl,
} from '../../utils/localModelLibrary';
import {
  CATEGORIES,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';

export function CatalogPhase({ studio }: { studio: StudioState }) {
  const {
    params,
    quality,
    selectedCategory,
    setSelectedCategory,
    prehistoricEraFilter,
    setPrehistoricEraFilter,
    speciesSearchQuery,
    setSpeciesSearchQuery,
    activePhase,
    activeSavedModelId,
    livePresetThumbs,
    hiddenSpeciesIds,
    setHiddenSpeciesIds,
    allCatalogSpecies,
    handleRemoveSpecies,
    showTempNotice,
    handleSaveCurrentSpeciesToCatalog,
    selectSpeciesPreset,
    applyBackgroundPreset,
    prehistoricPresets,
    filteredSpecies,
    underwaterBgPresets,
  } = studio;
  return (
    <>
{activePhase === 'catalog' && (() => {
                const categoryPillLabel: Record<string, string> = {
                  'Todas': `Todas (${allCatalogSpecies.length})`,
                  'Flora Prehistórica (Paleozoico & Mesozoico)': '🦴 Prehistóricas',
                  'Creadas por IA & Combinación de Elementos': '✨ IA / Creadas',
                  'Mundo Acuático (Corales & Algas)': '🌊 Acuáticas',
                  'Musgos, Líquenes & Hongos (Roca 3D)': '🍄 Musgos / Setas',
                  'Xenobotánica & Extraterrestres': '👽 Xenobotánica',
                  'Frondosos & Planifolios': '🌳 Frondosos',
                  'Coníferas & Aciculares': '🌲 Coníferas',
                  'Ornamentales & Floración': '🌸 Ornamentales',
                  'Palmeras & Tropicales': '🌴 Tropicales',
                  'Sabana & Zonas Áridas': '🏜️ Sabana & Áridas',
                  'Norteamérica & Bosques Templados': '🍁 Norteamérica',
                  'Otoño & Follaje Cromático': '🍂 Otoño',
                  'Cactáceas & Suculentas': '🌵 Cactáceas',
                };
                const isPrehistoricCat =
                  selectedCategory === 'Flora Prehistórica (Paleozoico & Mesozoico)';
                const isAquaticCat = selectedCategory === 'Mundo Acuático (Corales & Algas)';

                return (
                  <div className="flex flex-col gap-2.5">
                    <div className="bg-[#131d2b] border border-slate-800 rounded-lg p-2 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={speciesSearchQuery}
                          onChange={(e) => setSpeciesSearchQuery(e.target.value)}
                          placeholder="Buscar especie, nombre científico..."
                          className="flex-1 min-w-0 bg-[#0b1119] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                        />
                        {speciesSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setSpeciesSearchQuery('')}
                            className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] cursor-pointer"
                            title="Limpiar búsqueda"
                          >
                            ✕
                          </button>
                        )}
                        {hiddenSpeciesIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setHiddenSpeciesIds([]);
                              try {
                                localStorage.removeItem('arborea_hidden_species_v1');
                              } catch {
                                // ignore
                              }
                              showTempNotice('Especies ocultas restauradas');
                            }}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] text-amber-300 font-medium cursor-pointer shrink-0"
                            title="Restaurar especies eliminadas del catálogo"
                          >
                            Restaurar ({hiddenSpeciesIds.length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSaveCurrentSpeciesToCatalog}
                          className="px-2 py-1 rounded bg-emerald-600/35 hover:bg-emerald-600/55 border border-emerald-400/50 text-[10px] text-emerald-200 font-semibold cursor-pointer shrink-0 flex items-center gap-1"
                          title="Guardar la especie botánica del visor en el catálogo (IA / Creadas)"
                        >
                          💾 Guardar
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {CATEGORIES.map((cat) => {
                          const active = selectedCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setSelectedCategory(cat);
                                if (cat !== 'Flora Prehistórica (Paleozoico & Mesozoico)') {
                                  setPrehistoricEraFilter('all');
                                }
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                                active
                                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-semibold'
                                  : 'bg-[#0c131d] border-slate-700/80 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {categoryPillLabel[cat] || cat}
                            </button>
                          );
                        })}
                      </div>

                      {isPrehistoricCat && (
                        <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-slate-800/80">
                          {(
                            [
                              { id: 'all', label: `Todas (${prehistoricPresets.length})` },
                              {
                                id: 'paleozoic',
                                label: `Paleozoico (${prehistoricPresets.filter((s) => s.description.includes('[Paleozoico')).length})`,
                              },
                              {
                                id: 'mesozoic',
                                label: `Mesozoico (${prehistoricPresets.filter((s) => s.description.includes('[Mesozoico')).length})`,
                              },
                            ] as const
                          ).map((eraBtn) => (
                            <button
                              key={eraBtn.id}
                              type="button"
                              onClick={() => setPrehistoricEraFilter(eraBtn.id)}
                              className={`px-1.5 py-1 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                                prehistoricEraFilter === eraBtn.id
                                  ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                                  : 'bg-[#0e141d] border-slate-700/80 text-slate-400 hover:border-amber-500/40 hover:text-slate-200'
                              }`}
                            >
                              {eraBtn.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {isAquaticCat && (
                        <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-slate-800/80">
                          {underwaterBgPresets.map((bgp) => {
                            const activeBg =
                              quality.backgroundColor.toLowerCase() === bgp.bg.toLowerCase();
                            return (
                              <button
                                key={bgp.id}
                                type="button"
                                onClick={() => applyBackgroundPreset(bgp)}
                                className={`px-1.5 py-1 rounded border text-[10px] flex items-center justify-between gap-1 cursor-pointer transition-all ${
                                  activeBg
                                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-semibold'
                                    : 'bg-[#081922] border-slate-700/80 text-slate-300 hover:border-cyan-500/50'
                                }`}
                              >
                                <span className="truncate">{bgp.name}</span>
                                <span
                                  className="w-2.5 h-2.5 rounded-xs border border-white/30 shrink-0"
                                  style={{ backgroundColor: bgp.bg }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {filteredSpecies.length === 0 ? (
                      <div className="bg-[#141d2b] border border-slate-800 rounded-lg p-6 text-center space-y-2">
                        <p className="text-xs text-slate-300 font-medium">
                          No hay especies que coincidan con el filtro actual.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSpeciesSearchQuery('');
                            setSelectedCategory('Todas');
                            setPrehistoricEraFilter('all');
                          }}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] cursor-pointer"
                        >
                          Mostrar todas las especies ({allCatalogSpecies.length})
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {filteredSpecies.map((sp) => {
                          const isSelected = sp.id === params.presetId && !activeSavedModelId;
                          const isAquatic = sp.category === 'Mundo Acuático (Corales & Algas)';
                          const isAlien = sp.category === 'Xenobotánica & Extraterrestres';
                          const isMoss = sp.category === 'Musgos, Líquenes & Hongos (Roca 3D)';
                          const isPrehistoric = sp.category === 'Flora Prehistórica (Paleozoico & Mesozoico)';
                          const thumbUrl =
                            livePresetThumbs[sp.id] ||
                            generateMiniaturePreviewDataUrl(
                              sp.params,
                              isAquatic ? '#062c38' : isAlien ? '#120d24' : isMoss ? '#0c1914' : isPrehistoric ? '#0b1410' : '#0c131d',
                              isAquatic ? '#083b4a' : isAlien ? '#1d1536' : isMoss ? '#14261d' : isPrehistoric ? '#172419' : '#101824',
                              sp.id
                            );

                          return (
                            <div
                              key={sp.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => selectSpeciesPreset(sp.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  selectSpeciesPreset(sp.id);
                                }
                              }}
                              className={`group text-left rounded-lg border overflow-hidden transition-all cursor-pointer flex flex-col justify-between ${
                                isSelected
                                  ? 'bg-emerald-950/50 border-emerald-500/80 shadow-sm'
                                  : isAquatic
                                  ? 'bg-[#0c202c] border-cyan-500/30 hover:border-cyan-400/60'
                                  : isMoss
                                  ? 'bg-[#11221c] border-lime-500/30 hover:border-lime-400/60'
                                  : isAlien
                                  ? 'bg-[#171528] border-purple-500/30 hover:border-purple-400/60'
                                  : isPrehistoric
                                  ? 'bg-[#131710] border-amber-500/30 hover:border-amber-400/60'
                                  : 'bg-[#151e2c] border-slate-800/80 hover:border-slate-700'
                              }`}
                            >
                              <div className="relative w-full h-20 bg-[#090e15] border-b border-slate-800/80 overflow-hidden">
                                <img
                                  src={thumbUrl}
                                  alt={sp.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                />
                                <button
                                  onClick={(e) => handleRemoveSpecies(sp, e)}
                                  title="Eliminar esta especie del catálogo"
                                  className="absolute top-1.5 left-1.5 p-1 rounded bg-slate-950/85 hover:bg-rose-900 border border-slate-700 hover:border-rose-400 text-slate-300 hover:text-rose-200 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                                <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 bg-slate-950/80 px-1 py-0.5 rounded border border-slate-800">
                                  <span
                                    className="w-2 h-2 rounded-xs"
                                    style={{ backgroundColor: sp.params.colorTrunk || '#78350f' }}
                                  />
                                  <span
                                    className="w-2 h-2 rounded-xs"
                                    style={{ backgroundColor: sp.params.colorLeafMain || '#15803d' }}
                                  />
                                  <span
                                    className="w-2 h-2 rounded-xs"
                                    style={{ backgroundColor: sp.params.colorLeafTip || '#84cc16' }}
                                  />
                                </div>
                              </div>

                              <div className="p-2 flex flex-col gap-1">
                                <div className="font-semibold text-[11px] text-slate-100 leading-tight line-clamp-1">
                                  {sp.name}
                                </div>
                                <div className="text-[10px] italic text-slate-400 leading-tight truncate">
                                  {sp.scientificName}
                                </div>

                                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px]">
                                  <span
                                    className={`truncate ${
                                      isAquatic
                                        ? 'text-cyan-300 font-medium'
                                        : isMoss
                                        ? 'text-lime-300 font-medium'
                                        : isAlien
                                        ? 'text-purple-300 font-medium'
                                        : isPrehistoric
                                        ? 'text-amber-300 font-medium'
                                        : 'text-emerald-400'
                                    }`}
                                  >
                                    {isAquatic
                                      ? 'Arrecife / Marino 3D'
                                      : isMoss
                                      ? 'Roca 3D + Briófitos'
                                      : sp.params.tonalMode &&
                                        sp.params.tonalMode !== 'natural_botanical'
                                      ? TONAL_SHADER_META[sp.params.tonalMode].short
                                      : sp.params.representationStyle &&
                                        sp.params.representationStyle !== 'botanical_leaves'
                                      ? REPRESENTATION_STYLE_META[sp.params.representationStyle].short
                                      : FOLIAGE_TYPE_META[sp.params.foliageType || 'broadleaf_ovate']
                                          .badge}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
    </>
  );
}
