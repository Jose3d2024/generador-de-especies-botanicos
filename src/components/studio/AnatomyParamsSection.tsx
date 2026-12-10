import {
  SpeedTreeCurvesAndForcesPanel,
} from '../SpeedTreeCurvesAndForcesPanel';
import {
  SliderControl,
} from './shared';
import type { StudioState } from '../../hooks/useStudioState';
import {
  BOTANICAL_DIMENSIONS_M,
  CENTIMETERS_PER_METER,
  getMetricLeafLengthM,
  getMetricLeafScale,
} from '../../utils/metricUnits';

export function AnatomyParamsSection({ studio }: { studio: StudioState }) {
  const {
    params,
    selectPhase,
    proceduralBranchNodes,
    selectedProceduralBranchId,
    setSelectedProceduralBranchId,
    proceduralBranchPickMode,
    setProceduralBranchPickMode,
    trunkSectionRef,
    canopySectionRef,
    rootsSectionRef,
    highlightedPart,
    handleClearCustomLeaf,
    updateParam,
    updateCustomPart,
  } = studio;
  return (
    <>
{(() => {
                    const isComposed = params.engine === 'composed_custom';
                    const isPalm = params.engine === 'palm';
                    const isCactus = params.engine === 'cactus';
                    const isConifer = params.engine === 'monopodial';
                    const foliarScaleBaseM = isPalm
                      ? BOTANICAL_DIMENSIONS_M.palmFrondLength
                      : isConifer
                      ? BOTANICAL_DIMENSIONS_M.coniferShootLength
                      : BOTANICAL_DIMENSIONS_M.broadLeafLength;
                    const foliarScale = isPalm || isConifer
                      ? params.leafScale
                      : getMetricLeafScale(params.leafScale, params.height);
                    const leafLengthM = isPalm || isConifer
                      ? params.leafScale * foliarScaleBaseM
                      : getMetricLeafLengthM(params.leafScale, params.height);
                    const leafWidthM = Math.max(
                      BOTANICAL_DIMENSIONS_M.minLeafWidth,
                      Math.min(leafLengthM, leafLengthM * params.leafWidthRatio)
                    );
                    const maxLeafLengthM = Math.min(
                      BOTANICAL_DIMENSIONS_M.maxLeafLength,
                      Math.max(BOTANICAL_DIMENSIONS_M.minLeafLength, params.height * 0.12)
                    );
                    const needleLengthM = Math.min(
                      maxLeafLengthM,
                      Math.max(
                        BOTANICAL_DIMENSIONS_M.minLeafLength,
                        foliarScale *
                          BOTANICAL_DIMENSIONS_M.coniferNeedleLength *
                          params.needleLength
                      )
                    );
                    const maxFoliarScaleM = isPalm || isConifer
                      ? foliarScaleBaseM * 2.6
                      : maxLeafLengthM;
                    const isMossFungiEngine = params.engine === 'moss_fungi_rock';
                    const isAquatic = params.engine === 'aquatic_coral_algae';
                    const isTreeLike = ['sympodial', 'monopodial', 'weeping', 'palm', 'shrub', 'bamboo'].includes(params.engine);

                    const stem = params.customElement?.stemStructure || 'multi_stalk_umbel_colony';
                    const canopy = params.customElement?.canopyElement || 'custom_fungi_cap';
                    const surface = params.customElement?.surfaceElement || 'smooth_striated';
                    const hanging = params.customElement?.hangingElement || 'none';
                    const basal = params.customElement?.synthesizedBasalFoliage || 'none';
                    const headTopo = params.customElement?.synthesizedHeadTopology || 'none';

                    const showMultiStemSlider =
                      isComposed && !['herbaceous_curved_stalk', 'baobab_pachycaul_bottle'].includes(stem);
                    const showSCurveSlider =
                      isComposed && !['rosette_cluster', 'segmented_bamboo_equisetum'].includes(stem);
                    const showBranchSpreadSlider =
                      isComposed && !['rosette_cluster', 'creeping_rhizome_runners'].includes(stem);
                    const showDroopSlider =
                      isComposed && ['weeping_willow', 'sympodial_tree', 'mangrove_stilt_arch', 'dichotomous_dragon_tree'].includes(stem);
                    const showSpiralSlider =
                      isComposed && (stem === 'spiral_volute_vine' || stem === 'braided_helix_trunks' || surface === 'braided_vines' || hanging === 'curling_tendrils');
                    const showGnarlSlider =
                      isTreeLike || (isComposed && !['herbaceous_curved_stalk', 'segmented_bamboo_equisetum'].includes(stem));

                    const showFungiSliders =
                      isComposed &&
                      ['custom_fungi_cap', 'curled_witchhat_mushroom_cap', 'terraced_pagoda_caps'].includes(canopy);
                    const showUmbelOrSciFiSliders =
                      isComposed &&
                      (canopy === 'spherical_bubble_umbel' ||
                        headTopo === 'spherical_umbel_rays' ||
                        canopy === 'scifi_biolum_plasma_globes' ||
                        canopy === 'scifi_voronoi_ova_balloons');
                    const showBasalSliders = isComposed && basal !== 'none';
                    const tipPrim = params.customElement?.synthesizedTipPrimitive ?? 'none';
                    const showFlowerOpennessSlider =
                      params.foliageType === 'blossom_clusters' ||
                      (isComposed &&
                        ([
                          'custom_flower_corolla',
                          'radiating_floret_head',
                          'lotus_magnolia_corolla_crown',
                          'passionflower_filament_corona',
                          'heliconia_bract_candelabra',
                          'custom_spline_leaf_crown',
                          'hanging_bell_cluster',
                          'succulent_fleshy_rosettes',
                          'dehiscent_seed_pods_coronas',
                          'procedural_lathe_head',
                          'conical_floral_spike',
                          'spotted_orchid_labellum_corolla',
                          'giant_arum_spathe_spadix',
                          'toothed_venus_jaw_trap',
                          'crater_tentacle_anemone',
                          'perforated_blossom_urn',
                        ].includes(canopy) ||
                          headTopo === 'spline_petal_corona' ||
                          tipPrim === 'micro_floret_star' ||
                          tipPrim === 'cupped_bell_calyx'));
                    const showFlowerSliders =
                      isComposed &&
                      ([
                        'custom_flower_corolla',
                        'radiating_floret_head',
                        'lotus_magnolia_corolla_crown',
                        'passionflower_filament_corona',
                        'heliconia_bract_candelabra',
                        'custom_spline_leaf_crown',
                        'hanging_bell_cluster',
                        'crystal_prism_crown',
                        'succulent_fleshy_rosettes',
                        'dehiscent_seed_pods_coronas',
                        'conical_floral_spike',
                        'spotted_orchid_labellum_corolla',
                        'giant_arum_spathe_spadix',
                        'toothed_venus_jaw_trap',
                        'crater_tentacle_anemone',
                        'perforated_blossom_urn',
                      ].includes(canopy) ||
                        headTopo === 'spline_petal_corona');
                    const showLeafShapeSliders =
                      (isTreeLike && params.foliageType !== 'none') ||
                      (isComposed &&
                        [
                          'custom_leaf_lamina',
                          'stem_hugging_leaves',
                          'fenestrated_monstera_leaves',
                          'palmate_maple_star_leaves',
                          'pinnate_fern_palm_fronds',
                          'custom_spline_leaf_crown',
                        ].includes(canopy));
                    const showPadLayerSlider =
                      isComposed &&
                      [
                        'cloud_bonsai_pads',
                        'succulent_fleshy_rosettes',
                        'lotus_magnolia_corolla_crown',
                        'custom_spline_leaf_crown',
                        'conical_floral_spike',
                        'terraced_pagoda_caps',
                        'spiny_fenestrated_pods',
                      ].includes(canopy);

                    const showFilamentSliders =
                      isComposed &&
                      (hanging !== 'none' || canopy === 'custom_fungi_cap' || canopy === 'passionflower_filament_corona');
                    const showThornSliders =
                      isComposed &&
                      (['curved_thorns_spines', 'rose_hooked_prickles', 'cactus_areole_spine_bursts'].includes(surface) ||
                        canopy === 'thorn_spur_clusters' ||
                        stem === 'thorny_horn_crown' ||
                        hanging === 'thorny_barbed_whips');

                    const showRootsControls =
                      !['moss_fungi_rock', 'aquatic_coral_algae', 'cactus', 'rosette', 'bamboo'].includes(params.engine);
                    const showSection4 = showFilamentSliders || showThornSliders || showRootsControls;

                    return (
                      <>
                        {/* 2. SLIDERS DE TRONCO, TALLOS Y RAMAS / ROCA */}
                        <details
                          ref={trunkSectionRef}
                          open
                          className={`bg-[#131d2b] border rounded-lg overflow-hidden group transition-all ${
                            highlightedPart === 'trunk'
                              ? 'border-emerald-400 ring-2 ring-emerald-400/70 shadow-lg'
                              : 'border-slate-800/90'
                          }`}
                        >
                          <summary className="px-3 py-2 bg-[#162130] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-400 select-none">
                            <span>
                              {isMossFungiEngine
                                ? '2. Roca 3D, Musgo y Colonia'
                                : isAquatic
                                ? '2. Arrecife, Corales y Frondas'
                                : '2. Tronco, Tallos y Ramas'}
                            </span>
                            <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                          </summary>
                          <div className="p-2.5 space-y-2">
                            {!isMossFungiEngine && (
                              <>
                                <SliderControl
                                  label="Altura Total del Espécimen"
                                  value={params.height}
                                    min={0.2}
                                    max={30}
                                  step={0.1}
                                  unit="m"
                                  onChange={(v) => updateParam('height', v)}
                                />
                                <SliderControl
                                  label="Grosor de Tronco / Tallos"
                                  value={params.radius}
                                  min={0.08}
                                  max={1.8}
                                  step={0.02}
                                  unit="m"
                                  onChange={(v) => updateParam('radius', v)}
                                />
                              </>
                            )}
                            {isTreeLike && (
                              <>
                                <SliderControl
                                  label="Troncos desde Raíz Común"
                                  value={params.multiTrunkCount ?? 1}
                                  min={1}
                                  max={5}
                                  step={1}
                                  onChange={(v) => updateParam('multiTrunkCount', v)}
                                />
                                {(params.multiTrunkCount ?? 1) > 1 && (
                                  <SliderControl
                                    label="Apertura de Troncos (Base en V)"
                                    value={params.multiTrunkSpread ?? 0.48}
                                    min={0.15}
                                    max={0.95}
                                    step={0.05}
                                    onChange={(v) => updateParam('multiTrunkSpread', v)}
                                  />
                                )}
                                <SliderControl
                                  label="Nº de Ramas por Nivel"
                                  value={params.branchCount}
                                  min={2}
                                  max={9}
                                  step={1}
                                  onChange={(v) => updateParam('branchCount', v)}
                                />
                                <SliderControl
                                  label="Ángulo de Ramificación"
                                  value={params.angle}
                                  min={15}
                                  max={82}
                                  step={1}
                                  unit="°"
                                  onChange={(v) => updateParam('angle', v)}
                                />
                              </>
                            )}
                            {isCactus && (
                              <>
                                <SliderControl
                                  label="Costillas del Cactus"
                                  value={params.cactusRibs}
                                  min={6}
                                  max={24}
                                  step={1}
                                  onChange={(v) => updateParam('cactusRibs', v)}
                                />
                                <SliderControl
                                  label="Brazos del Cactus"
                                  value={params.armCount}
                                  min={0}
                                  max={10}
                                  step={1}
                                  onChange={(v) => updateParam('armCount', v)}
                                />
                                <SliderControl
                                  label="Espinas por Aréola"
                                  value={params.spinesPerAreole}
                                  min={0}
                                  max={14}
                                  step={1}
                                  onChange={(v) => updateParam('spinesPerAreole', v)}
                                />
                              </>
                            )}
                            {isMossFungiEngine && (
                              <>
                                <SliderControl
                                  label="Escala de Roca Base"
                                  value={params.rockScale ?? 1.0}
                                  min={0.5}
                                  max={1.8}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateParam('rockScale', v)}
                                />
                                <SliderControl
                                  label="Rugosidad & Estratos de Roca"
                                  value={params.rockRoughness ?? 0.65}
                                  min={0.15}
                                  max={1.3}
                                  step={0.05}
                                  onChange={(v) => updateParam('rockRoughness', v)}
                                />
                                <SliderControl
                                  label="Cobertura de Musgo"
                                  value={params.mossCoverage ?? 0.75}
                                  min={0.1}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateParam('mossCoverage', v)}
                                />
                                <SliderControl
                                  label="Cantidad de Hongos / Esporofitos"
                                  value={params.branchCount}
                                  min={1}
                                  max={12}
                                  step={1}
                                  onChange={(v) => updateParam('branchCount', v)}
                                />
                              </>
                            )}
                            {isAquatic && (
                              <>
                                <SliderControl
                                  label="Ramas / Tubos / Frondas"
                                  value={params.branchCount}
                                  min={2}
                                  max={10}
                                  step={1}
                                  onChange={(v) => updateParam('branchCount', v)}
                                />
                                <SliderControl
                                  label="Tamaño de Pólipos / Frondas"
                                  value={params.leafScale}
                                  min={0.5}
                                  max={2.2}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateParam('leafScale', v)}
                                />
                                <SliderControl
                                  label="Escala de Roca Arrecifal"
                                  value={params.rockScale ?? 1.0}
                                  min={0.5}
                                  max={1.8}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateParam('rockScale', v)}
                                />
                                <SliderControl
                                  label="Ondulación Corriente Marina"
                                  value={params.gnarl}
                                  min={0}
                                  max={0.8}
                                  step={0.05}
                                  onChange={(v) => updateParam('gnarl', v)}
                                />
                              </>
                            )}
                            {showMultiStemSlider && (
                              <SliderControl
                                label="Nº de Tallos / Ramas Principales"
                                value={params.customElement?.stemCount ?? params.customElement?.spiralArms ?? 6}
                                min={1}
                                max={12}
                                step={1}
                                onChange={(v) => updateCustomPart({ stemCount: v, spiralArms: v })}
                              />
                            )}
                            {showSCurveSlider && (
                              <SliderControl
                                label="Curvatura en S del Tronco / Tallo"
                                value={params.customElement?.trunkBentS ?? 0.35}
                                min={0}
                                max={1}
                                step={0.05}
                                onChange={(v) => updateCustomPart({ trunkBentS: v })}
                              />
                            )}
                            {showBranchSpreadSlider && (
                              <SliderControl
                                label="Apertura / Extensión de Ramas"
                                value={params.customElement?.branchSpread ?? 0.65}
                                min={0.15}
                                max={1.2}
                                step={0.05}
                                onChange={(v) => {
                                  updateParam('angle', Math.round(18 + v * 52));
                                  updateCustomPart({ branchSpread: v });
                                }}
                              />
                            )}
                            {showDroopSlider && (
                              <SliderControl
                                label="Caída Péndula de Ramas"
                                value={params.customElement?.branchDroop ?? Math.max(0, -params.gravity)}
                                min={0}
                                max={1}
                                step={0.05}
                                onChange={(v) => {
                                  updateParam('gravity', -v * 0.55);
                                  updateCustomPart({ branchDroop: v });
                                }}
                              />
                            )}
                            {showSpiralSlider && (
                              <SliderControl
                                label="Vueltas de Espiral / Voluta"
                                value={params.customElement?.spiralTurns ?? 1.35}
                                min={0.4}
                                max={2.6}
                                step={0.05}
                                onChange={(v) => updateCustomPart({ spiralTurns: v })}
                              />
                            )}
                            {showGnarlSlider && !isPalm && (
                              <SliderControl
                                label="Torsión / Nudosidad de Corteza"
                                value={params.gnarl}
                                min={0}
                                max={1}
                                step={0.05}
                                onChange={(v) => updateParam('gnarl', v)}
                              />
                            )}
                            {/* Advanced Parametric Cross-Section & Profiles */}
                            <div className="mt-2.5 pt-2.5 border-t border-slate-800 space-y-2 bg-[#0b1119]/60 p-2 rounded-lg">
                              <div className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                                <span>✨</span> Modelado Paramétrico Avanzado (Tronco)
                              </div>
                              <SliderControl
                                label="Lados Radiales (Resolución 3–64)"
                                value={params.customElement?.radialSides ?? 8}
                                min={3}
                                max={64}
                                step={1}
                                onChange={(v) => updateCustomPart({ radialSides: v })}
                              />
                              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                                <span>Perfil de Sección Transversal</span>
                                <select
                                  value={params.customElement?.crossSectionProfile || 'straight'}
                                  onChange={(e) => updateCustomPart({ crossSectionProfile: e.target.value as any })}
                                  className="w-full bg-[#0b1119] border border-slate-700 rounded px-2 py-1.5 text-[11px] text-slate-100 focus:outline-none focus:border-emerald-500"
                                >
                                  <option value="straight">Recto (Circular/Poligonal)</option>
                                  <option value="fluted">Estriado / Acanalado (Puntas)</option>
                                  <option value="concave">Cóncavo (Ranurado)</option>
                                  <option value="convex">Convexo (Lobulado / Contrafuerte)</option>
                                </select>
                              </label>
                              <SliderControl
                                label="Número de Estrías / Puntas"
                                value={params.customElement?.fluteCount ?? 6}
                                min={3}
                                max={24}
                                step={1}
                                onChange={(v) => updateCustomPart({ fluteCount: v })}
                              />
                              <SliderControl
                                label="Profundidad / Curvatura Radial"
                                value={params.customElement?.radialDepth ?? 0.2}
                                min={-1}
                                max={1}
                                step={0.05}
                                onChange={(v) => updateCustomPart({ radialDepth: v })}
                              />
                            </div>
                            {!isPalm && (
                              <div className="mt-1.5 pt-2 border-t border-slate-800/80 space-y-1.5">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400/90">
                                  Ramas Naturales y Caos Orgánico (Global)
                                </div>
                                <SliderControl
                                  label="Caos y Codos en Ramas (Kinks)"
                                  value={params.branchChaos ?? 0}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateParam('branchChaos', v)}
                                />
                                <SliderControl
                                  label="Asimetría de Bifurcaciones"
                                  value={params.branchAsymmetry ?? 0}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateParam('branchAsymmetry', v)}
                                />
                                <SliderControl
                                  label="Ramas Terciarias Retorcidas"
                                  value={params.tertiaryTwigs ?? 0}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateParam('tertiaryTwigs', v)}
                                />
                                <SliderControl
                                  label="Acanalado Profundo del Tronco"
                                  value={params.trunkFlutingDepth ?? 0}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateParam('trunkFlutingDepth', v)}
                                />
                                <SliderControl
                                  label="Ancho Lateral del Tronco (Elíptico)"
                                  value={params.trunkLateralWidth ?? 1.0}
                                  min={0.5}
                                  max={2.5}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateParam('trunkLateralWidth', v)}
                                />
                              </div>
                            )}
                            {isPalm && (
                              <>
                                <SliderControl
                                  label="Curvatura del Estípite (Arco Costero)"
                                  value={params.noise}
                                  min={0}
                                  max={1.2}
                                  step={0.05}
                                  onChange={(v) => updateParam('noise', v)}
                                />
                                <SliderControl
                                  label="Contracurva en S del Tronco"
                                  value={params.gnarl}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateParam('gnarl', v)}
                                />
                                <SliderControl
                                  label="Dirección de Inclinación"
                                  value={params.angle}
                                  min={0}
                                  max={360}
                                  step={5}
                                  unit="°"
                                  onChange={(v) => updateParam('angle', v)}
                                />
                              </>
                            )}
                          </div>
                        </details>

                        {/* 2B, 2C, 2D, 2E & 2F. SPEEDTREE STUDIO: CURVAS, FUERZAS, TOPOLOGÍA, LEAF CARDS PBR Y NODOS */}
                        {!isMossFungiEngine && !isAquatic && !isCactus && (
                          <SpeedTreeCurvesAndForcesPanel
                            params={params}
                            onUpdateCurves={(next) => updateParam('speedTreeCurves', next)}
                            onUpdateForces={(next) => updateParam('spatialForces', next)}
                            onUpdateOrganTopology={(next) => updateParam('organTopology', next)}
                            onUpdateLeafCardBake={(next) => updateParam('leafCardBake', next)}
                            onUpdateSelectiveSeeds={(next) => updateParam('selectiveSeeds', next)}
                            onUpdateBranchOverrides={(next) => updateParam('branchOverrides', next)}
                            onUpdateGroveSim={(next) => updateParam('groveSim', next)}
                            proceduralBranchNodes={proceduralBranchNodes}
                            selectedBranchId={selectedProceduralBranchId}
                            branchPickMode={proceduralBranchPickMode}
                            onToggleBranchPickMode={() => setProceduralBranchPickMode((v) => !v)}
                            onSelectBranchId={(id) => {
                              setSelectedProceduralBranchId(id);
                              if (id) setProceduralBranchPickMode(false);
                            }}
                          />
                        )}

                        {/* 2H. ENVEJECIMIENTO DEL ÁRBOL (TREE AGING / VETERANIZATION) */}
                        {!isMossFungiEngine && !isAquatic && !isCactus && (
                          <div className="p-3 rounded-lg bg-[#131d2b] border border-amber-500/30 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-base leading-none">🪵</span>
                                <div className="min-w-0">
                                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-amber-300 truncate">
                                    Envejecimiento del Árbol
                                  </h4>
                                  <p className="text-[10px] text-slate-400 truncate">
                                    Ramas rotas, nudos, liquen y corteza veterana
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateParam('aging', {
                                    ...params.aging,
                                    enabled: !params.aging?.enabled,
                                    level: params.aging?.level ?? 0.55,
                                  })
                                }
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition shrink-0 ${
                                  params.aging?.enabled
                                    ? 'bg-amber-600 text-white shadow-sm shadow-amber-500/30'
                                    : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
                                }`}
                              >
                                {params.aging?.enabled ? 'Activo' : 'Activar'}
                              </button>
                            </div>

                            {params.aging?.enabled && (
                              <div className="space-y-2 pt-2 border-t border-slate-800/80">
                                <div className="flex justify-between text-[11px]">
                                  <span className="text-slate-300">Edad / Deterioro</span>
                                  <span className="font-mono text-amber-400">
                                    {Math.round((params.aging.level ?? 0.55) * 100)}% ·{' '}
                                    {(params.aging.level ?? 0.55) < 0.3
                                      ? 'Joven'
                                      : (params.aging.level ?? 0.55) < 0.65
                                      ? 'Maduro'
                                      : (params.aging.level ?? 0.55) < 0.88
                                      ? 'Anciano'
                                      : 'Milenario'}
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={1}
                                  step={0.02}
                                  value={params.aging.level ?? 0.55}
                                  onChange={(e) =>
                                    updateParam('aging', {
                                      ...params.aging,
                                      enabled: true,
                                      level: parseFloat(e.target.value),
                                    })
                                  }
                                  className="studio-slider w-full accent-amber-500"
                                />
                                <div className="flex justify-between text-[9px] text-slate-500 px-0.5">
                                  <span>Joven</span>
                                  <span>Maduro</span>
                                  <span>Anciano</span>
                                  <span>Milenario</span>
                                </div>
                                <details className="pt-1">
                                  <summary className="text-[10px] text-slate-400 hover:text-amber-300 cursor-pointer select-none">
                                    Ajuste fino (ramas rotas, nudos, corteza, cima)
                                  </summary>
                                  <div className="pt-2 space-y-1.5">
                                    <SliderControl
                                      label="Ramas Rotas / Tocones"
                                      value={params.aging.brokenBranchesRatio ?? 1.0}
                                      min={0}
                                      max={1.8}
                                      step={0.05}
                                      onChange={(v) =>
                                        updateParam('aging', {
                                          ...params.aging,
                                          enabled: true,
                                          level: params.aging?.level ?? 0.55,
                                          brokenBranchesRatio: v,
                                        })
                                      }
                                    />
                                    <SliderControl
                                      label="Nudos & Huecos"
                                      value={params.aging.knotsDensity ?? 1.0}
                                      min={0}
                                      max={1.8}
                                      step={0.05}
                                      onChange={(v) =>
                                        updateParam('aging', {
                                          ...params.aging,
                                          enabled: true,
                                          level: params.aging?.level ?? 0.55,
                                          knotsDensity: v,
                                        })
                                      }
                                    />
                                    <SliderControl
                                      label="Deterioro Corteza & Liquen"
                                      value={params.aging.barkDeterioration ?? 1.0}
                                      min={0}
                                      max={1.4}
                                      step={0.05}
                                      onChange={(v) =>
                                        updateParam('aging', {
                                          ...params.aging,
                                          enabled: true,
                                          level: params.aging?.level ?? 0.55,
                                          barkDeterioration: v,
                                        })
                                      }
                                    />
                                    <SliderControl
                                      label="Puntas Secas (Stag-heading)"
                                      value={params.aging.deadwoodTips ?? 1.0}
                                      min={0}
                                      max={1.6}
                                      step={0.05}
                                      onChange={(v) =>
                                        updateParam('aging', {
                                          ...params.aging,
                                          enabled: true,
                                          level: params.aging?.level ?? 0.55,
                                          deadwoodTips: v,
                                        })
                                      }
                                    />
                                  </div>
                                </details>
                              </div>
                            )}
                          </div>
                        )}

                        {/* 3. SLIDERS CONTEXTUALES DE COPA, FLORES U HOJAS */}
                        {!isCactus && !isAquatic && (
                          <details
                            ref={canopySectionRef}
                            open
                            className={`bg-[#131d2b] border rounded-lg overflow-hidden group transition-all ${
                              highlightedPart === 'canopy'
                                ? 'border-emerald-400 ring-2 ring-emerald-400/70 shadow-lg'
                                : 'border-slate-800/90'
                            }`}
                          >
                            <summary className="px-3 py-2 bg-[#162130] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-400 select-none">
                              <span>3. Copa, Flores y Hojas</span>
                              <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                            </summary>
                            <div className="p-2.5 space-y-2">
                              <div className="bg-[#0d1824] border border-emerald-500/35 rounded-md p-2 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[10px] font-semibold text-emerald-300 truncate">
                                    {params.customLeaf
                                      ? `🍃 Hoja activa: ${params.customLeaf.name}`
                                      : '🍃 Hoja Personalizada & Shaders 3D'}
                                  </div>
                                  <div className="text-[9px] text-slate-400 truncate">
                                    {params.customLeaf
                                      ? `Grosor ${(params.customLeaf.thickness * 100).toFixed(0)}% · ${params.customLeaf.symmetric ? 'Simétrica' : 'Asimétrica'} · Aplicada a esta especie`
                                      : 'Diseña silueta, simetría, ángulo, carnosidad y shader'}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => selectPhase('leaves')}
                                    className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                                  >
                                    {params.customLeaf ? '✏️ Editar' : '🍃 Diseñar Hoja'}
                                  </button>
                                  {params.customLeaf && (
                                    <button
                                      type="button"
                                      onClick={handleClearCustomLeaf}
                                      className="px-1.5 py-1 rounded bg-slate-800 hover:bg-rose-900/60 border border-slate-700 text-slate-300 text-[10px] cursor-pointer"
                                      title="Quitar hoja personalizada"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              </div>
                              {showFlowerOpennessSlider && (
                                <div className="bg-[#0d1824] border border-pink-500/30 rounded-md p-2 space-y-1.5">
                                  <SliderControl
                                    label="Apertura de Flor / Capullo"
                                    value={Math.round(
                                      (isComposed
                                        ? params.customElement?.petalOpenness ??
                                          (canopy === 'lotus_magnolia_corolla_crown' ||
                                          canopy === 'radiating_floret_head' ||
                                          canopy === 'passionflower_filament_corona'
                                            ? 0.82
                                            : 0.55)
                                        : params.petalOpenness ?? 0.68) * 100
                                    )}
                                    min={0}
                                    max={100}
                                    step={2}
                                    unit="%"
                                    onChange={(pct) => {
                                      const v = Number((pct / 100).toFixed(2));
                                      if (isComposed) {
                                        updateCustomPart({ petalOpenness: v });
                                      } else {
                                        updateParam('petalOpenness', v);
                                      }
                                    }}
                                  />
                                  <div className="grid grid-cols-3 gap-1">
                                    {[
                                      { label: 'Capullo (0%)', val: 0 },
                                      { label: 'Copa (50%)', val: 0.5 },
                                      { label: 'Abierta (100%)', val: 1 },
                                    ].map((preset) => {
                                      const cur = isComposed
                                        ? params.customElement?.petalOpenness ?? 0.55
                                        : params.petalOpenness ?? 0.68;
                                      const active = Math.abs(cur - preset.val) < 0.06;
                                      return (
                                        <button
                                          key={preset.label}
                                          type="button"
                                          onClick={() =>
                                            isComposed
                                              ? updateCustomPart({ petalOpenness: preset.val })
                                              : updateParam('petalOpenness', preset.val)
                                          }
                                          className={`px-1.5 py-1 rounded text-[10px] font-medium transition border ${
                                            active
                                              ? 'bg-pink-500/20 border-pink-400/70 text-pink-200'
                                              : 'bg-[#131f2e] border-slate-700/70 text-slate-300 hover:border-pink-400/40'
                                          }`}
                                        >
                                          {preset.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                              <SliderControl
                                label={
                                  isPalm
                                    ? 'Longitud nominal de Fronda'
                                    : isConifer
                                    ? 'Longitud nominal de Brote'
                                    : 'Longitud nominal de Hoja / Flor'
                                }
                                value={leafLengthM * CENTIMETERS_PER_METER}
                                min={
                                  (isPalm || isConifer ? 0.35 * foliarScaleBaseM : BOTANICAL_DIMENSIONS_M.minLeafLength) *
                                  CENTIMETERS_PER_METER
                                }
                                max={maxFoliarScaleM * CENTIMETERS_PER_METER}
                                step={0.1}
                                unit=" cm"
                                onChange={(v) =>
                                  updateParam(
                                    'leafScale',
                                    (v / CENTIMETERS_PER_METER) / foliarScaleBaseM
                                  )
                                }
                              />
                              <SliderControl
                                label="Densidad de Copa / Follaje"
                                value={params.leafDensity}
                                min={1}
                                max={8}
                                step={1}
                                onChange={(v) => updateParam('leafDensity', v)}
                              />
                              {isConifer && (
                                <>
                                  <SliderControl
                                    label="Longitud de Acículas"
                                    value={needleLengthM * CENTIMETERS_PER_METER}
                                    min={BOTANICAL_DIMENSIONS_M.minLeafLength * CENTIMETERS_PER_METER}
                                    max={maxLeafLengthM * CENTIMETERS_PER_METER}
                                    step={0.1}
                                    unit=" cm"
                                    onChange={(v) =>
                                      updateParam(
                                        'needleLength',
                                        (v / CENTIMETERS_PER_METER) /
                                          (foliarScale *
                                            BOTANICAL_DIMENSIONS_M.coniferNeedleLength)
                                      )
                                    }
                                  />
                                  <SliderControl
                                    label="Densidad de Piñas"
                                    value={params.pineConeDensity}
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    onChange={(v) => updateParam('pineConeDensity', v)}
                                  />
                                </>
                              )}
                              {showUmbelOrSciFiSliders && (
                                <>
                                  <SliderControl
                                    label="Radios de Umbela Esférica"
                                    value={params.customElement?.umbelRayCount ?? 64}
                                    min={16}
                                    max={110}
                                    step={2}
                                    onChange={(v) => updateCustomPart({ umbelRayCount: v })}
                                  />
                                  <SliderControl
                                    label="Esfericidad 3D de Umbela"
                                    value={params.customElement?.umbelSphereRatio ?? 0.94}
                                    min={0.25}
                                    max={1.0}
                                    step={0.02}
                                    onChange={(v) => updateCustomPart({ umbelSphereRatio: v })}
                                  />
                                  <SliderControl
                                    label="Tamaño de Burbujas / Orbes"
                                    value={params.customElement?.tipBubbleScale ?? 1.15}
                                    min={0.4}
                                    max={2.2}
                                    step={0.05}
                                    unit="×"
                                    onChange={(v) => updateCustomPart({ tipBubbleScale: v })}
                                  />
                                  <SliderControl
                                    label="Iridiscencia Multicolor"
                                    value={params.customElement?.iridescentShift ?? 0.85}
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    onChange={(v) => updateCustomPart({ iridescentShift: v })}
                                  />
                                </>
                              )}
                              {showBasalSliders && (
                                <>
                                  <SliderControl
                                    label="Nº Hojas Basales"
                                    value={params.customElement?.basalLeafCount ?? 14}
                                    min={0}
                                    max={28}
                                    step={1}
                                    onChange={(v) => updateCustomPart({ basalLeafCount: v })}
                                  />
                                  <SliderControl
                                    label="Longitud Hojas Basales"
                                    value={params.customElement?.basalLeafLength ?? 1.15}
                                    min={0.4}
                                    max={2.2}
                                    step={0.05}
                                    unit="×"
                                    onChange={(v) => updateCustomPart({ basalLeafLength: v })}
                                  />
                                </>
                              )}
                              {showFungiSliders && (
                                <>
                                  <SliderControl
                                    label="Abombamiento de Domo / Sombrero"
                                    value={params.customElement?.capDomeHeight ?? 0.62}
                                    min={0.15}
                                    max={1.25}
                                    step={0.05}
                                    onChange={(v) => updateCustomPart({ capDomeHeight: v })}
                                  />
                                  <SliderControl
                                    label="Motas / Verrugas 3D en Sombrero"
                                    value={params.customElement?.capSpotDensity ?? 0.65}
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    onChange={(v) => updateCustomPart({ capSpotDensity: v })}
                                  />
                                  <SliderControl
                                    label="Nº de Laminillas Inferiores"
                                    value={params.customElement?.gillCount ?? 22}
                                    min={8}
                                    max={36}
                                    step={2}
                                    onChange={(v) => updateCustomPart({ gillCount: v })}
                                  />
                                </>
                              )}
                              {showFlowerSliders && (
                                <>
                                  <SliderControl
                                    label="Nº de Pétalos / Lóbulos"
                                    value={params.customElement?.lobeCount ?? 6}
                                    min={3}
                                    max={12}
                                    step={1}
                                    onChange={(v) => updateCustomPart({ lobeCount: v })}
                                  />
                                  <SliderControl
                                    label="Concavidad de Copa / Flor"
                                    value={params.customElement?.cupDepth ?? 0.45}
                                    min={0.05}
                                    max={0.95}
                                    step={0.05}
                                    onChange={(v) => updateCustomPart({ cupDepth: v })}
                                  />
                                </>
                              )}
                              {showPadLayerSlider && (
                                <SliderControl
                                  label="Capas / Niveles de Copa"
                                  value={params.customElement?.padLayers ?? 6}
                                  min={2}
                                  max={12}
                                  step={1}
                                  onChange={(v) => updateCustomPart({ padLayers: v })}
                                />
                              )}
                              {showLeafShapeSliders && (
                                <>
                                  {isComposed && (
                                    <SliderControl
                                      label="Aserrado de Borde de Hoja"
                                      value={params.customElement?.leafSerration ?? 0.35}
                                      min={0}
                                      max={1}
                                      step={0.05}
                                      onChange={(v) => updateCustomPart({ leafSerration: v })}
                                    />
                                  )}
                                  {!isPalm && !isConifer && <SliderControl
                                    label="Ancho de Lámina Foliar"
                                    value={leafWidthM * CENTIMETERS_PER_METER}
                                    min={BOTANICAL_DIMENSIONS_M.minLeafWidth * CENTIMETERS_PER_METER}
                                    max={leafLengthM * CENTIMETERS_PER_METER}
                                    step={0.5}
                                    unit=" cm"
                                    onChange={(v) =>
                                      updateParam('leafWidthRatio', (v / CENTIMETERS_PER_METER) / leafLengthM)
                                    }
                                  />}
                                  <SliderControl
                                    label="Curvatura / Arco de Hoja"
                                    value={params.leafBend}
                                    min={0}
                                    max={0.9}
                                    step={0.05}
                                    onChange={(v) => updateParam('leafBend', v)}
                                  />
                                </>
                              )}
                            </div>
                          </details>
                        )}

                        {/* 4. SLIDERS CONTEXTUALES DE FILAMENTOS, ESPINAS Y RAÍCES */}
                        {showSection4 && (
                        <details
                          ref={rootsSectionRef}
                          open
                          className={`bg-[#131d2b] border rounded-lg overflow-hidden group transition-all ${
                            highlightedPart === 'roots'
                              ? 'border-emerald-400 ring-2 ring-emerald-400/70 shadow-lg'
                              : 'border-slate-800/90'
                          }`}
                        >
                          <summary className="px-3 py-2 bg-[#162130] cursor-pointer flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-400 select-none">
                            <span>
                              4.{' '}
                              {[
                                showFilamentSliders ? 'Filamentos' : '',
                                showThornSliders ? 'Espinas' : '',
                                showRootsControls ? 'Raíces' : '',
                              ]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                            <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▾</span>
                          </summary>
                          <div className="p-2.5 space-y-2">
                            {showFilamentSliders && (
                              <>
                                <SliderControl
                                  label="Cantidad de Filamentos / Zarcillos"
                                  value={params.customElement?.filamentCount ?? 22}
                                  min={0}
                                  max={48}
                                  step={2}
                                  onChange={(v) => updateCustomPart({ filamentCount: v })}
                                />
                                <SliderControl
                                  label="Longitud de Filamentos Colgantes"
                                  value={params.customElement?.filamentLength ?? 1.15}
                                  min={0.2}
                                  max={2.5}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateCustomPart({ filamentLength: v })}
                                />
                              </>
                            )}
                            {showThornSliders && (
                              <>
                                <SliderControl
                                  label="Densidad de Espinas / Aguijones"
                                  value={params.customElement?.thornDensity ?? 0.2}
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  onChange={(v) => updateCustomPart({ thornDensity: v })}
                                />
                                <SliderControl
                                  label="Longitud de Espinas"
                                  value={params.customElement?.thornLength ?? 0.85}
                                  min={0.2}
                                  max={2.2}
                                  step={0.05}
                                  unit="×"
                                  onChange={(v) => updateCustomPart({ thornLength: v })}
                                />
                              </>
                            )}
                            {showRootsControls && (
                              <>
                                <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between">
                                  <span className="text-[11px] text-slate-300">Raíces Superficiales Visibles</span>
                                  <input
                                    type="checkbox"
                                    checked={params.showRoots}
                                    onChange={(e) => updateParam('showRoots', e.target.checked)}
                                    className="accent-emerald-400 cursor-pointer"
                                  />
                                </div>
                                {params.showRoots && (
                                  <>
                                    <SliderControl
                                      label="Número de Raíces Principales"
                                      value={params.rootCount ?? 5}
                                      min={2}
                                      max={14}
                                      step={1}
                                      onChange={(v) => updateParam('rootCount', v)}
                                    />
                                    <SliderControl
                                      label="Extensión Radial de Raíces"
                                      value={params.rootLength ?? 1.2}
                                      min={0.6}
                                      max={4.5}
                                      step={0.1}
                                      unit="m"
                                      onChange={(v) => updateParam('rootLength', v)}
                                    />
                                    <SliderControl
                                      label="Grosor de Raíces"
                                      value={params.rootThickness ?? 1.0}
                                      min={0.25}
                                      max={1.5}
                                      step={0.05}
                                      unit="×"
                                      onChange={(v) => updateParam('rootThickness', v)}
                                    />
                                    <SliderControl
                                      label="Elevación / Erosión Radicular"
                                      value={params.rootElevation ?? 0.35}
                                      min={0}
                                      max={1}
                                      step={0.05}
                                      onChange={(v) => updateParam('rootElevation', v)}
                                    />
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </details>
                        )}
                      </>
                    );
                  })()}
    </>
  );
}
