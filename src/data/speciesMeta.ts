import {
  FoliageType,
  BarkType,
  GrowthEngine,
  RepresentationStyle,
  CrownEnvelopeShape,
  AlienArchetype,
  MossFungiArchetype,
  AquaticArchetype,
  BackgroundPreset,
  EcosystemBaseType,
  StemStructureType,
  CanopyElementType,
  SurfaceElementType,
  HangingElementType,
  SynthesizedTipPrimitive,
  SynthesizedBasalFoliageType,
} from '../types/botany';

export const REPRESENTATION_STYLE_META: Record<
  RepresentationStyle,
  { label: string; short: string; description: string }
> = {
  botanical_leaves: {
    label: 'Botánico Detallado (Hojas, Agujas, Setas y Flores 3D)',
    short: 'Botánico 3D',
    description: 'Geometría botánica y xenobotánica detallada por especie: hojas nervadas, acículas, sombreros fúngicos y odres.',
  },
  metaball_isosurface: {
    label: 'Metaballs / Iso-Superficie Volumétrica 3D',
    short: 'Metaballs Iso',
    description: 'Campo escalar 3D con extracción de iso-superficie continua (Marching Tetrahedra) fusionando los clústeres.',
  },
  geodesic_clusters: {
    label: 'Clústeres Geodésicos con Ruido Perlin',
    short: 'Geodésico',
    description: 'Esferas icosaédricas subdivididas en los extremos de las ramas con achatamiento y desplazamiento Perlin.',
  },
  fibonacci_phyllotaxis: {
    label: 'Filotaxis Espiral de Fibonacci (Ángulo Áureo)',
    short: 'Fibonacci',
    description: 'Placas foliares distribuidas en domos espirales según el ángulo áureo (137.5°).',
  },
  tiered_plates: {
    label: 'Placas Horizontales Estratificadas (Maqueta / Estudio Solar BIM)',
    short: 'Placas BIM',
    description: 'Estratos horizontales escalonados ideales para análisis de radiación solar y maquetas arquitectónicas.',
  },
  architectural_envelope: {
    label: 'Envolvente Paramétrica + Esqueleto Interno',
    short: 'Envolvente',
    description: 'Volumen de revolución paramétrico (cónico, flama, umbela, esférico) con control de transmitancia solar.',
  },
  voxel_grid: {
    label: 'Rejilla Volumétrica Voxelizada 3D (Estilizado / Voxel)',
    short: 'Voxel 3D',
    description: 'Cuantización espacial 3D del campo de copa con eliminación de caras internas.',
  },
};

export const CROWN_SHAPE_META: Record<CrownEnvelopeShape, { label: string }> = {
  spherical:        { label: 'Esférica / Globosa (Roble / Arce)' },
  conical:          { label: 'Cónica Piramidal (Abeto / Picea)' },
  hemispherical:    { label: 'Hemisférica Domo (Haya / Magnolia)' },
  flame:            { label: 'Flama / Fastigiada (Ciprés / Álamo)' },
  umbrella:         { label: 'Aparasolada / Umbela (Pino Piñonero / Acacia)' },
  cylindrical:      { label: 'Cilíndrica Columnar' },
  tapered_cylinder: { label: 'Cilindro Cónico (Abedul / Alerce)' },
  inverse_conical:  { label: 'Cónica Invertida (Vaso Abierto)' },
};

export const FOLIAGE_TYPE_META: Record<FoliageType, { label: string; group: string; badge: string }> = {
  needles_fascicle:   { label: 'Agujas en Fascículo (Pino / Pinus)', group: 'Coníferas (Acículas)', badge: 'Fascículos' },
  needles_pectinate:  { label: 'Agujas Pectinadas Planas (Abeto / Abies)', group: 'Coníferas (Acículas)', badge: 'Pectinadas' },
  needles_radial:     { label: 'Agujas Radiales 360° (Picea / Spruce)', group: 'Coníferas (Acículas)', badge: 'Cepillo 360°' },
  needles_scale:      { label: 'Escamas Imbricadas (Ciprés / Secuoya)', group: 'Coníferas (Acículas)', badge: 'Escamas' },
  needles_rosette:    { label: 'Rosetas de Braquiblastos (Cedro / Alerce)', group: 'Coníferas (Acículas)', badge: 'Verticilos' },

  broadleaf_lobed:      { label: 'Hoja Lobulada (Roble / Quercus)', group: 'Frondosos (Planifolios)', badge: 'Lobulada' },
  broadleaf_palmate:    { label: 'Hoja Palmada 5 Puntas (Arce / Liquidámbar)', group: 'Frondosos (Planifolios)', badge: 'Palmada' },
  broadleaf_ovate:      { label: 'Hoja Ovalada Aserrada (Abedul / Haya / Álamo)', group: 'Frondosos (Planifolios)', badge: 'Ovalada' },
  broadleaf_lanceolate: { label: 'Hoja Lanceolada (Eucalipto / Olivo / Sauce)', group: 'Frondosos (Planifolios)', badge: 'Lanceolada' },
  broadleaf_ginkgo:     { label: 'Hoja Flabelada en Abanico (Ginkgo Biloba)', group: 'Frondosos (Planifolios)', badge: 'Abanico' },
  broadleaf_heart:      { label: 'Hoja Cordiforme (Tilo / Álamo Temblón)', group: 'Frondosos (Planifolios)', badge: 'Corazón' },

  fronds_pinnate:  { label: 'Frondas Pinnadas Arqueadas (Cocotero / Datilera)', group: 'Tropicales & Frondas', badge: 'Pinnada' },
  fronds_palmate:  { label: 'Frondas Costapalmadas (Palmera Washingtonia)', group: 'Tropicales & Frondas', badge: 'Palmeada' },
  fronds_fern:     { label: 'Frondas Bipinnadas (Helecho Arbóreo)', group: 'Tropicales & Frondas', badge: 'Bipinnada' },
  paddle_banana:   { label: 'Hojas Anchas Musáceas (Bananero / Strelitzia)', group: 'Tropicales & Frondas', badge: 'Musácea' },
  bamboo_lance:    { label: 'Follaje Plumoso Caulinares (Bambú)', group: 'Tropicales & Frondas', badge: 'Bambusoide' },

  weeping_strands:   { label: 'Cortinas Péndulas (Sauce Llorón / Glicinia)', group: 'Ornamentales & Especiales', badge: 'Péndulo' },
  blossom_clusters:  { label: 'Corimbos Florales 3D + Hojas (Sakura / Magnolia)', group: 'Ornamentales & Especiales', badge: 'Floración 3D' },
  berry_clusters:    { label: 'Follaje + Racimos de Bayas (Acebo / Serbal)', group: 'Ornamentales & Especiales', badge: 'Frutos/Bayas' },
  succulent_rosette: { label: 'Pencas Carnosas Dentadas (Agave / Aloe / Yuca)', group: 'Ornamentales & Especiales', badge: 'Suculenta' },

  alien_umbrella_caps:  { label: 'Sombreros Fúngicos Bioluminiscentes (Xeno-Seta)', group: 'Xenobotánica & Alien', badge: 'Sombrero Xeno' },
  alien_pitcher_traps:  { label: 'Odres / Cálices Carnívoros Ácidos', group: 'Xenobotánica & Alien', badge: 'Cáliz Ácido' },
  alien_spore_bulbs:    { label: 'Esferas Craqueladas de Esporas (Ova)', group: 'Xenobotánica & Alien', badge: 'Esfera Ova' },
  alien_tentacle_coils: { label: 'Espirales Tentaculares con Ventosas', group: 'Xenobotánica & Alien', badge: 'Tentáculo' },
  ai_custom_element:    { label: '✨ Elemento Combinado IA / Personalizado', group: 'Combinación de Elementos IA', badge: 'Elemento IA' },

  canopy_volume:     { label: 'Volumen Poliédrico Estilizado (Low-Poly)', group: 'Ornamentales & Especiales', badge: 'Geométrico' },
  none:              { label: 'Sin Follaje (Ramas Desnudas / Solo Espinas)', group: 'Ornamentales & Especiales', badge: 'Desnudo' },
};

export const CURATED_BARK_TYPES: BarkType[] = [
  'birch_lenticels',
  'amber_peeling_bark',
  'paperbark_melaleuca',
  'exfoliating_plates',
  'bungeana_white_camouflage',
  'plated_conifer',
  'orange_fissure_pine',
  'deep_fissured',
  'ancient_crag_oak',
  'stringybark_cedar',
  'tule_ancient_cypress',
  'twisted_juniper_fibers',
  'smooth_beech_lichen',
  'lichen_crust_stone',
  'eucalyptus_rainbow',
  'mossy_deadwood',
  'ceiba_spiny_bark',
  'ficus_elephant_bark',
  'palm_ringed_bark',
  'bamboo_culm',
  'gnarled_olive_burl',
  'cork_oak_quercus',
  'dragon_scales_cycad',
  'strangler_vine_lattice',
  'armored_scale_bark',
  'braided_fibrous_bark',
  'scifi_biolum_veins',
  'volcanic_magma_crust',
  'pinus_rugged_scales',
];

export const BARK_TYPE_META: Record<BarkType, { label: string; group?: string }> = {
  ficus_elephant_bark: { label: '17. Corteza de Ficus Gigante con Pliegues Lisos', group: 'Monumentales & Ficus' },
  // 1. Abedules y Cortezas de Papel
  birch_lenticels:        { label: '1. 🌟 Abedul Blanco Níveo con Lenticelas y Liquen (Betula)', group: 'Papel & Lenticelas' },
  amber_peeling_bark:     { label: '2. 🌟 Ámbar Cobre Satinado en Rizos (Prunus serrula)', group: 'Papel & Lenticelas' },
  paperbark_melaleuca:    { label: '3. 🌟 Corteza de Papel Deshilachada en Capas (Melaleuca)', group: 'Papel & Lenticelas' },

  // 2. Placas y Camuflaje Exfoliante
  exfoliating_plates:     { label: '4. 🌟 Placas Exfoliantes de Camuflaje Salvia y Crema (Platanus)', group: 'Placas & Camuflaje' },
  bungeana_white_camouflage: { label: '5. 🌟 Mosaico de Placas Marfil y Ocre (Pinus bungeana)', group: 'Placas & Camuflaje' },
  plated_conifer:         { label: '6. 🌟 Placas Poligonales Gruesas de Conífera (Pinus ponderosa)', group: 'Placas & Camuflaje' },
  orange_fissure_pine:    { label: '7. 🌟 Pino con Fisuras Ámbar-Naranja Vivas (Pinus sylvestris)', group: 'Placas & Camuflaje' },

  // 3. Crestas y Fisuras Monumentales
  deep_fissured:          { label: '8. 🌟 Fisuras Monumentales Hiper-Surcadas de Roble (Quercus)', group: 'Fisuras & Maderas' },
  ancient_crag_oak:       { label: '9. 🌟 Corcho y Crestas en Bloques Rugosos (Alcornoque)', group: 'Fisuras & Maderas' },
  stringybark_cedar:      { label: '10. 🌟 Madera de Cedro y Ciprés en Tiras Fibrilares (Thuja)', group: 'Fisuras & Maderas' },
  tule_ancient_cypress:   { label: '10b. 🏛️ Corteza Milenaria de Ahuehuete / Árbol del Tule (Taxodium)', group: 'Fisuras & Maderas' },
  twisted_juniper_fibers: { label: '11. 🌟 Vetas Retorcidas de Sabina y Tejo Centenario (Juniperus)', group: 'Fisuras & Maderas' },

  // 4. Lisos, Líquenes y Exóticos
  smooth_beech_lichen:    { label: '12. 🌟 Haya Gris Satinada con Liquen Dorado (Xanthoria)', group: 'Líquenes & Exóticos' },
  lichen_crust_stone:     { label: '13. 🌟 Corteza Tapizada de Liquen Verde-Amarillo Intenso', group: 'Líquenes & Exóticos' },
  eucalyptus_rainbow:     { label: '14. 🌟 Eucalipto Arcoíris Multicolor (Eucalyptus deglupta)', group: 'Líquenes & Exóticos' },
  mossy_deadwood:         { label: '15. 🌟 Madera Envejecida con Musgo Briófito Terciopelo', group: 'Líquenes & Exóticos' },
  ceiba_spiny_bark:       { label: '16. 🌟 Palo Borracho con Espinas Cónicas (Ceiba speciosa)', group: 'Líquenes & Exóticos' },
  palm_ringed_bark:       { label: '18. Anillos Fibrosos de Palmera / Cocotero', group: 'Tropicales & Cañas' },
  pinus_rugged_scales:    { label: '28. Pino con Escamas Rocosas y Grietas Profundas', group: 'Coníferas & Pinos' },
  bamboo_culm:            { label: '19. Caña de Bambú con Nudos Cerosos', group: 'Tropicales & Cañas' },
  gnarled_olive_burl:     { label: '20. Olivo Centenario: Vetas Retorcidas y Nudos', group: 'Maderas Retorcidas' },
  cork_oak_quercus:       { label: '21. Alcornoque: Placas Gruesas de Corcho', group: 'Placas & Camuflaje' },
  dragon_scales_cycad:    { label: '22. Cícada: Escamas Superpuestas', group: 'Tropicales & Exóticas' },
  strangler_vine_lattice: { label: '23. Ficus Estrangulador: Red de Raíces', group: 'Monumentales & Ficus' },
  armored_scale_bark:     { label: '24. Escamas de Corcho Armadas', group: 'Placas & Camuflaje' },
  braided_fibrous_bark:   { label: '25. Fibras Leñosas Trenzadas', group: 'Maderas Retorcidas' },
  scifi_biolum_veins:     { label: '26. Venas Bioluminiscentes (Fantástico)', group: 'Fantásticos' },
  volcanic_magma_crust:   { label: '27. Costra Volcánica con Fisuras de Magma (Fantástico)', group: 'Fantásticos' },

  // Aliases de compatibilidad con presets antiguos
  fissured:               { label: '8. 🌟 Fisuras Monumentales Hiper-Surcadas de Roble (Quercus)' },
  pine_plates:            { label: '6. 🌟 Placas Poligonales Gruesas de Conífera (Pinus ponderosa)' },
  birch_paper:            { label: '1. 🌟 Abedul Blanco Níveo con Lenticelas y Liquen (Betula)' },
  smooth_ash:             { label: '12. 🌟 Haya Gris Satinada con Liquen Dorado (Xanthoria)' },
  fibrous_redwood:        { label: '10. 🌟 Madera de Cedro y Ciprés en Tiras Fibrilares (Thuja)' },
  palm_rings:             { label: 'Anillos Fibrosos de Palmera / Cocotero' },
  cactus_ribs:            { label: '16. 🌟 Palo Borracho con Espinas Cónicas (Ceiba speciosa)' },
};

export const ENGINE_META: Record<GrowthEngine, { label: string; description: string }> = {
  composed_custom:   { label: '✨ Gran Biblioteca Modular de Partes (IA & Estudio)', description: 'Construye cualquier planta, tronco con musgo, enredadera de raíces, planta sci-fi de globos, corona floral o árbol combinando 18 troncos, 24 copas/hojas/globos, 10 superficies/púas, 29 modos de shader tonal y 29 presets de corteza.' },
  sympodial:         { label: 'Simpodial (Árbol Frondoso / Deciduo)', description: 'Bifurcación continua con dominancia apical regulable, fototropismo y perfil de copa.' },
  monopodial:        { label: 'Monopodial (Conífera / Pino / Abeto)', description: 'Eje central dominante con verticilos escalonados y ramillas aciculares laterales.' },
  weeping:           { label: 'Péndulo / Llorón (Sauce / Glicinia)', description: 'Ramas ascendentes que caen en cascadas gravitacionales flexibles.' },
  palm:              { label: 'Estípite Apical (Palmeras / Musáceas)', description: 'Tronco esbelto anillado y curvado coronado por un penacho radial de frondas.' },
  cactus:            { label: 'Cactácea Columnar / Articulada', description: 'Tallos suculentos acanalados, brazos con codos curvos, areolas lanosas, púas y flores apicales.' },
  bamboo:            { label: 'Caulinar Segmentado (Bambú / Cañas)', description: 'Colonia de cañas huecas con entrenudos marcados y brotes foliares en los nudos.' },
  rosette:           { label: 'Roseta Basal (Agave / Aloe / Helecho)', description: 'Disposición espiral filotáxica desde el cuello basal.' },
  shrub:             { label: 'Arbustivo Multicaule (Matorral / Seto)', description: 'Múltiples tallos ramificados desde la base formando una mata densa.' },
  alien_xenobotany:  { label: 'Xenobotánica & Flora Extraterrestre (12 Diseños)', description: 'Morfologías exoplanetarias: mega-setas en terrazas, espirales tentaculares, odres ácidos, corales perforados y esferas craqueladas.' },
  moss_fungi_rock:   { label: 'Musgos, Líquenes & Hongos sobre Roca 3D (12 Especies)', description: 'Porción de roca natural 3D esculpida tapizada de almohadillas de musgo briófito, esporofitos, líquenes y colonias de setas del bosque.' },
  aquatic_coral_algae: { label: 'Mundo Acuático: Corales, Esponjas, Anémonas & Algas (12 Especies)', description: 'Colonias coralinas calcificadas, esponjas tubulares, anémonas bioluminiscentes y bosques de kelp y praderas marinas ancladas en roca de arrecife.' },
  custom_sculpt:     { label: '🎨 Constructor 3D Desde Cero & Editor Libre de Ramas', description: 'Diseña manualmente raíces opcionales, tronco, ramas y sub-ramas en el visor 3D con capas independientes de hojas, flores, semillas, frutos, texturas, gravedad y viento.' },
};

export const STEM_STRUCTURE_META: Record<StemStructureType, { label: string }> = {
  colossal_tule_buttress_mega_trunk: { label: 'Mega-Tronco Acanalado Tipo Tule' },
  monumental_ficus_macrophylla: { label: 'Ficus Centenario Monumental con Contrafuertes' },
  bennettitalean_branched_pillar: { label: 'Pilar Ramificado Bennettitaleano (Mesozoico)' },
  cycadeoidea_armored_barrel: { label: 'Barril Acorazado Cycadeoidea (Mesozoico)' },
  herbaceous_curved_stalk:    { label: '1. Tallo Herbáceo Curvado + Roseta Basal (Flor / Umbela / Allium)' },
  multi_stalk_umbel_colony:   { label: '2. Colonia de Tallos Esbeltos & Domos (Hongos / Umbelas)' },
  sympodial_tree:             { label: '3. Tronco & Ramas Bifurcadas en Y (Árbol Simpodial)' },
  gnarled_bonsai:             { label: '4. Tronco Retorcido en S con Pisos Horizontales (Bonsái)' },
  weeping_willow:             { label: '5. Ramas Arqueadas en Cascada Péndula (Sauce Llorón)' },
  thorny_horn_crown:          { label: '6. Corona Radial de Astas / Garras Carnosas Espinosas' },
  spiral_volute_vine:         { label: '7. Liana / Tronco en Espiral con Volutas Rizadas' },
  rosette_cluster:            { label: '8. Colonia / Roseta Basal Multicaule' },
  serpentine_mossy_deadwood:  { label: '9. ✨ Tronco Leñoso Serpenteante Doble-S con Muñones Rotos' },
  strangler_root_cage:        { label: '10. ✨ Enredadera de Raíces Estranguladoras / Jaula Banyan' },
  baobab_pachycaul_bottle:    { label: '11. ✨ Tronco Paquicaule Abombado (Baobab / Caudex Botella)' },
  mangrove_stilt_arch:        { label: '12. ✨ Raíces Zanco Arqueadas / Manglar Aéreo' },
  dichotomous_dragon_tree:    { label: '13. ✨ Ramificación Dicotómica en Paraguas (Drago / Candelabro)' },
  braided_helix_trunks:       { label: '14. ✨ Doble / Triple Tronco Trenzado en Hélice ADN' },
  segmented_bamboo_equisetum: { label: '15. ✨ Tallo Articulado con Anillos y Verticilos Radiales' },
  hollow_ancient_snag:        { label: '16. ✨ Tronco Ancestral Acanalado con Contrafuertes' },
  creeping_rhizome_runners:   { label: '17. ✨ Rizoma Rastrero Horizontal con Brotes Verticales' },
  scifi_tendril_cradle:       { label: '18. ✨ Cuna Xenobotánica de Tentáculos y Pedúnculos Sci-Fi' },
  scaled_armored_caudex:      { label: '19. ✨ Estípite / Caudex Escamoso Blindado' },
  segmented_siphon_tubes:     { label: '20. ✨ Sifones / Chimeneas Tubulares Anilladas' },
  swollen_ovary_calyx_stem:   { label: '21. ✨ Tallo con Bulbo Ovárico Panzudo & Estambres Laterales' },
  ebony_fluted_bonsai_arch:   { label: '22. ✨ Arco Bonsái Acanalado de Ébano (Tronco en Bucle)' },
  caudex_rosette_branch_tree: { label: '23. ✨ Árbol Suculento Caudex con Brazos de Rosetas' },
  lepidodendron_scale_pillar: { label: '24. 🦴 Pilar Escamoso Dicotómico & Rizomas Stigmaria' },
  prehistoric_monolith_spire: { label: '25. 🦴 Monolito Fúngico / Ejes Dicotómicos Pioneros' },
};

export const CANOPY_ELEMENT_META: Record<CanopyElementType, { label: string }> = {
  spherical_bubble_umbel:        { label: '1. ✨ Esfera / Umbela Radial de Burbujas Iridiscentes (Allium)' },
  custom_fungi_cap:              { label: '2. Domos / Sombreros Fúngicos con Motas, Láminas y Filamentos' },
  custom_flower_corolla:         { label: '3. Corolas / Capullos Florales 3D con Pétalos y Estambres' },
  radiating_floret_head:         { label: '4. ✨ Cabezuela / Estrella Multi-Pétalo (Protea / Girasol)' },
  hanging_bell_cluster:          { label: '5. ✨ Racimo de Campanas / Farolillos Acampanados Colgantes' },
  crystal_prism_crown:           { label: '6. ✨ Corona de Prismas / Cristales Translúcidos' },
  procedural_lathe_head:         { label: '7. ✨ Cáliz / Odre / Sombrero Esculpido por Revolución IA' },
  custom_leaf_lamina:            { label: '8. Láminas Foliares 3D Esculpidas y Nervadas a Medida' },
  cloud_bonsai_pads:             { label: '9. Nubes / Almohadillas Densas Estratificadas (Bonsái)' },
  thorn_spur_clusters:           { label: '10. Racimos de Bulbos / Esporas / Flores entre Espinas' },
  stem_hugging_leaves:           { label: '11. Hojas Adheridas a lo Largo del Tallo / Espiral' },
  moss_velvet_mantle:            { label: '12. ✨ Manto de Musgo Briófito y Muñones Leñosos (Sin Hojas)' },
  scifi_biolum_plasma_globes:    { label: '13. ✨ Globos Sci-Fi de Plasma Bioluminiscente con Anillos' },
  scifi_voronoi_ova_balloons:    { label: '14. ✨ Globos / Aerostatos Celulares Voronoi Flotantes (Sci-Fi)' },
  fenestrated_monstera_leaves:   { label: '15. ✨ Hojas Fenestradas / Perforadas Tropicales (Monstera)' },
  palmate_maple_star_leaves:     { label: '16. ✨ Hojas Palmadas de 5–7 Puntas Nervadas (Arce / Ricino)' },
  pinnate_fern_palm_fronds:      { label: '17. ✨ Frondas Pinnadas Arqueadas (Helecho / Palmera / Cycas)' },
  succulent_fleshy_rosettes:     { label: '18. ✨ Rosetas de Pencas Suculentas Carnosas con Espinas' },
  conifer_needle_brushes:        { label: '19. ✨ Escobillas de Acículas / Agujas de Pino y Piñas Leñosas' },
  lotus_magnolia_corolla_crown:  { label: '20. ✨ Corona Imperial de Pétalos Acopados y Receptáculo de Semillas' },
  passionflower_filament_corona: { label: '21. ✨ Corona Radial de Filamentos y Pétalos (Pasiflora / Xeno)' },
  heliconia_bract_candelabra:    { label: '22. ✨ Corona de Brácteas Escalonadas en Quilla (Ave del Paraíso)' },
  dehiscent_seed_pods_coronas:   { label: '23. ✨ Cápsulas de Semillas Abiertas, Piñas y Vainas con Semillas' },
  carnivorous_nepenthes_pitchers:{ label: '24. ✨ Odres / Trampas Carnívoras con Peristoma y Opérculo' },
  custom_spline_leaf_crown:      { label: '25. ✨ Hoja / Pétalo Esculpido por Curva Spline IA' },
  conical_floral_spike:          { label: '26. ✨ Espiga Floral Cónica Densa de Brácteas Imbricadas' },
  terraced_pagoda_caps:          { label: '27. ✨ Setas / Domos Escalonados en Torre Pagoda Luminosa' },
  curled_witchhat_mushroom_cap:  { label: '28. ✨ Seta Campana con Ápice en Rizo Espiral y Verrugas 3D' },
  spotted_orchid_labellum_corolla:{ label: '29. ✨ Corola Orquídea Moteada con Labelo Rizado y Zarcillos' },
  giant_arum_spathe_spadix:      { label: '30. ✨ Espata Plisada Gigante con Espádice Central (Árum)' },
  toothed_venus_jaw_trap:        { label: '31. ✨ Trampa / Fauces Dentadas con Pestañas Marginales' },
  crater_tentacle_anemone:       { label: '32. ✨ Anémona / Cráter Cóncavo con Corona de Tentáculos' },
  coral_clavaria_fingers:        { label: '33. ✨ Dedos Carnosos Coralinos Ramificados (Clavaria)' },
  spiny_fenestrated_pods:        { label: '34. ✨ Vainas Ovoides con Ocelos y Aguijones Radiales' },
  perforated_blossom_urn:        { label: '35. ✨ Urna / Bulbo Fenestrado con Costillas y Filamentos' },
  caladium_heart_leaf_cluster:   { label: '36. ✨ Hojas Corazón Caladium / Alocasia con Espatas' },
  king_protea_crown:             { label: '37. ✨ Corona Protea Rey (Brácteas Esculpidas + Domo)' },
  curled_horn_rosette:           { label: '38. ✨ Roseta Suculenta de Cuernos Espirales Curvos' },
  spiny_crater_dragon_orb:       { label: '39. ✨ Orbe Dragón Espinoso con Cráter de Estambres' },
  lacy_veil_spiked_mushroom:     { label: '40. ✨ Seta Espinosa con Velo de Encaje Colgante' },
  whorled_calamites_plumes:      { label: '41. 🦴 Verticilos / Penachos Anillados (Calamites & Equisetos)' },
  prehistoric_strap_cycad_crown: { label: '42. 🦴 Corona Prehistórica de Cintas, Cícadas & Conos Florales' },
  photo_sculpted_reconstruction: { label: '43. 🎯 Reconstrucción 3D Directa desde Foto (Silueta + Color Real)' },
};

export const SYNTHESIZED_TIP_META: Record<SynthesizedTipPrimitive, { label: string }> = {
  iridescent_bubble:       { label: '1. Burbujas / Esferas Iridiscentes Translúcidas' },
  dewy_droplet:            { label: '2. Gotas de Rocío / Néctar Luminiscente' },
  micro_floret_star:       { label: '3. Estrellas Florales / Flósculos de 5 Pétalos' },
  cupped_bell_calyx:       { label: '4. Mini-Campanas / Cálices Acopados' },
  faceted_crystal_gem:     { label: '5. Cristales / Gemas Facetadas' },
  spotted_spore_dome:      { label: '6. Mini-Domos Fúngicos Moteados' },
  lanceolate_blade:        { label: '7. Hojas / Brácteas Lanceoladas' },
  bryophyte_moss_pad:      { label: '8. ✨ Cojines y Pelusa de Musgo Briófito sobre Corteza' },
  scifi_plasma_orb:        { label: '9. ✨ Globo / Orbe Sci-Fi con Núcleo Pulsante y Anillo' },
  spiked_seed_burr:        { label: '10. ✨ Semilla / Cápsula Erizada de Púas (Cadillo / Datura)' },
  winged_helicoid_seed:    { label: '11. ✨ Semilla Alada / Sámara con Aletas en Hélice' },
  crowned_pomegranate_pod: { label: '12. ✨ Cápsula / Granada Coronada con Cáliz Real' },
  recurved_thorn_claw:     { label: '13. ✨ Garra / Púa Quitinoide Curvada' },
  feathery_pappus_plume:   { label: '14. ✨ Vilano Plumoso de Semilla (Diente de León / Cardo)' },
  sucker_tentacle_cup:     { label: '15. ✨ Ventosa / Cáliz Anular Bioluminiscente' },
  granulated_berry_cluster:{ label: '16. ✨ Racimo de Moras / Esporangios Granulados' },
  fuzzy_pom_floret_tuft:   { label: '17. ✨ Pompón Esponjoso de Micro-Filamentos' },
  none:                    { label: '18. Sin Pieza Terminal Extra' },
};

export const SYNTHESIZED_BASAL_META: Record<SynthesizedBasalFoliageType, { label: string }> = {
  long_grass_blades:     { label: '1. Hojas Herbáceas Largas Arqueadas (Hierba / Lirio / Allium)' },
  broad_rosette_leaves:  { label: '2. Roseta de Hojas Anchas Basales' },
  spiny_succulent_claws: { label: '3. Pencas / Garras Carnosas Espinosas' },
  fern_fiddleheads:      { label: '4. Frondas & Báculos de Helecho en Base' },
  baby_umbel_sprouts:    { label: '5. Brotes Jóvenes de Setas / Domos en Base' },
  none:                  { label: '6. Sin Follaje Basal Extra' },
};

export const SURFACE_ELEMENT_META: Record<SurfaceElementType, { label: string }> = {
  braided_vines:              { label: '1. Lianas & Cuerdas Leñosas Trenzadas alrededor del Tronco' },
  curved_thorns_spines:       { label: '2. Espinas & Aguijones Curvos 3D a lo Largo del Tallo' },
  moss_lichen_bark:           { label: '3. Corteza Rugosa con Musgo Briófito y Venas Orgánicas' },
  smooth_striated:            { label: '4. Epidermis Acanalada / Estriada Limpia' },
  strangler_root_web:         { label: '5. ✨ Enredadera de Raíces Aéreas Reticuladas y Abrazadoras' },
  rose_hooked_prickles:       { label: '6. ✨ Aguijones Ganchudos de Rosal / Zarza en Hélice' },
  cactus_areole_spine_bursts: { label: '7. ✨ Areolas Lanosas con Estrellas de Púas Largas' },
  armored_dragon_scales:      { label: '8. ✨ Placas / Escamas Leñosas Imbricadas de Cícada o Dragón' },
  shelf_fungi_conks:          { label: '9. ✨ Hongos de Repisa / Yesqueros Escalonados en el Tronco' },
  biolum_nodule_pustules:     { label: '10. ✨ Nódulos / Pústulas de Savia Bioluminiscente (Sci-Fi)' },
  rhomboid_pinecone_scales:   { label: '11. ✨ Escamas Rombales Gruesas (Piña / Palma Acorazada)' },
  fleshy_tubercles_warts:     { label: '12. ✨ Tubérculos, Verrugas y Esporangios sobre Corteza' },
};

export const HANGING_ELEMENT_META: Record<HangingElementType, { label: string }> = {
  curling_tendrils:              { label: '1. Zarcillos Enrollados en Espiral de Fibonacci' },
  weeping_filaments:             { label: '2. Filamentos / Raíces Aéreas Finas Colgando de la Copa' },
  mycelial_fuzz:                 { label: '3. Pelusas & Filamentos Orgánicos Suaves en Base' },
  hanging_pods_berries:          { label: '4. Frutos / Bayas / Cápsulas Colgantes' },
  aerial_root_curtains:          { label: '5. ✨ Cortinas de Raíces Aéreas Descendentes hasta el Suelo' },
  winged_samara_seeds:           { label: '6. ✨ Racimos de Semillas Aladas (Sámaras) y Vainas Largas' },
  tethered_scifi_lantern_globes: { label: '7. ✨ Globos / Farolillos Sci-Fi Bioluminiscentes Suspendidos' },
  spanish_moss_epiphyte_drapes:  { label: '8. ✨ Barbas de Musgo Epífito / Tillandsia en Cascada' },
  thorny_barbed_whips:           { label: '9. ✨ Látigos Rastreros con Púas y Ganchos' },
  none:                          { label: '10. Sin Elementos Colgantes Adicionales' },
};

export const ALIEN_ARCHETYPE_META: Record<AlienArchetype, { label: string; description: string }> = {
  mega_mushroom_terraced: {
    label: '1. Mega-Seta Marciana en Terrazas (Laminillas + Filamentos)',
    description: 'Estípite fúngico sinuoso con sombreros en terrazas, laminillas radiales luminosas y filamentos colgantes.',
  },
  spiral_fiddlehead_tentacle: {
    label: '2. Espiral Tentacular de Ventosas Doradas',
    description: 'Colonia de tentáculos oscuros enrollados en espiral de Fibonacci con ventosas anulares doradas.',
  },
  carnivorous_pitcher_colony: {
    label: '3. Colonia de Cáliz Carnívoro / Odres Ácidos',
    description: 'Trompetas translúcidas verde-lima y carmesí con labio peristoma acostillado sobre charco mucilaginoso.',
  },
  fenestrated_coral_spire: {
    label: '4. Torre Calcárea Perforada / Árbol Esponja',
    description: 'Pilares óseos fusionados con arcos huecos trabeculares y plataformas de coral en voladizo.',
  },
  cracked_ova_cluster: {
    label: '5. Racimo de Esferas Craqueladas (Ova Xeno)',
    description: 'Pedúnculos oscuros retorcidos que sostienen esferas bulbosas con fisuras celulares Voronoi.',
  },
  star_flower_caudex: {
    label: '6. Bulbo Caudex Tentacular con Flor Estrella',
    description: 'Bulbo basal verrugoso con látigos rastreros y tallo curvo coronado por una flor estrella carnosa de 4 puntas.',
  },
  azure_spore_chimneys: {
    label: '7. Chimeneas Tubulares de Esporas Azules',
    description: 'Colonia de tubos verticales acanalados azul eléctrico y turquesa con bocas musgosas amarillas.',
  },
  sap_fissure_baobab: {
    label: '8. Baobab Xenomórfico de Savia Magmática',
    description: 'Tronco paquicaule abombado con venas verticales de savia incandescente y rosetas suculentas apicales.',
  },
  spiky_mace_sentinel: {
    label: '9. Centinela Maza Espinosa & Estrellas Aéreas',
    description: 'Tallo estriado curvo rematado por una maza esférica erizada de largas púas y esporas estelares flotantes.',
  },
  crimson_coral_plume: {
    label: '10. Pilar de Coral Abisal / Gorgonia Escarlata',
    description: 'Arrecifes columnares cubiertos de cientos de pólipos tubulares en tonos carmesí, magenta y naranja.',
  },
  biolum_crater_mounds: {
    label: '11. Domos Poro de Cráter Bioluminiscente',
    description: 'Montículos celulares reticulados con venas rojas y bocas de cráter que emiten luz verde neón.',
  },
  albino_crystal_palm: {
    label: '12. Palmera Albina de Cristal & Coral Púrpura',
    description: 'Estípites blancos curvados con frondas plumosas dorado-melocotón y almohadillas de coral violeta en la base.',
  },
};

export const MOSS_FUNGI_ARCHETYPE_META: Record<
  MossFungiArchetype,
  { label: string; description: string }
> = {
  velvet_moss_sporophytes: {
    label: '1. Musgo Terciopelo & Cápsulas de Esporofitos (Bryum)',
    description: 'Almohadillas densas de musgo esmeralda sobre roca granítica coronadas por filamentos finos y cápsulas de esporas inclinadas.',
  },
  star_moss_polytrichum: {
    label: '2. Musgo Estrellado del Bosque (Polytrichum commune)',
    description: 'Talluelos gametofíticos estrellados de 6 puntas que tapizan las grietas húmedas de la roca con esporofitos dorados.',
  },
  sphagnum_bog_pillow: {
    label: '3. Cojín de Turbera Sphagnum Esmeralda & Rubí',
    description: 'Manto botroidal esponjoso de musgo Sphagnum de humedal en tonos verde lima y puntas carmesí húmedas.',
  },
  amanita_muscaria_moss: {
    label: '4. Colonia Amanita muscaria sobre Roca Musgosa',
    description: 'Setas rojas clásicas con motas blancas 3D en relieve, laminillas inferiores y anillo membranoso emergiendo del musgo.',
  },
  biolum_mycena_colony: {
    label: '5. Setas Bioluminiscentes Fantasma (Mycena chlorophos)',
    description: 'Colonia de pequeños hongos translúcidos de bosque húmedo que emiten bioluminiscencia verde-cian sobre musgo oscuro.',
  },
  turkey_tail_bracket: {
    label: '6. Hongos de Repisa Cola de Pavo (Trametes versicolor)',
    description: 'Abanicos concéntricos escalonados en bandas ámbar, caoba y crema adheridos a los flancos de la roca musgosa.',
  },
  golden_enoki_cluster: {
    label: '7. Ramillete Enoki Dorado Silvestre (Flammulina velutipes)',
    description: 'Denso ramillete de decenas de tallos esbeltos curvados con sombreros acaramelados brillantes.',
  },
  pixie_cup_lichen: {
    label: '8. Liquen Trompeta de Hadas (Cladonia pyxidata)',
    description: 'Copas podetiales verde-glauco en forma de cáliz con apotecios escarlata en el borde sobre roca tapizada.',
  },
  morel_sponge_moss: {
    label: '9. Colmenillas Alveoladas del Bosque (Morchella esculenta)',
    description: 'Sombreros cónicos esculpidos con celdillas en panal de abeja sobre pie blanquecino y cojín de briófitos.',
  },
  coral_fungus_ramaria: {
    label: '10. Hongo Coral Ramificado Dorado (Ramaria aurea)',
    description: 'Arbusto fúngico dicotómico en tonos coral y oro emergiendo entre las almohadillas de musgo húmedo.',
  },
  chanterelle_golden_moss: {
    label: '11. Rebozuelos Dorados / Cantarelas (Cantharellus cibarius)',
    description: 'Sombreros infundibuliformes ondulados color yema de huevo con pliegues decurrentes sobre roca del bosque.',
  },
  puffball_birds_nest: {
    label: '12. Bejines Perlados & Nidos de Pájaro (Lycoperdon & Cyathus)',
    description: 'Esferas fúngicas equinuladas con poro apical junto a pequeños cuencos con peridiolos («huevos») en su interior.',
  },
};

export const AQUATIC_ARCHETYPE_META: Record<
  AquaticArchetype,
  { label: string; description: string }
> = {
  staghorn_acropora: {
    label: '1. Coral Cuerno de Ciervo (Acropora cervicornis)',
    description: 'Ramas calcáreas dicotómicas con cientos de coralitos radiales y puntas apicales de crecimiento rápido.',
  },
  brain_coral_boulder: {
    label: '2. Coral Cerebro Laberíntico (Diploria labyrinthiformis)',
    description: 'Domos masivos esculpidos con meandros y crestas sinuosas biomineralizadas sobre lecho de arrecife.',
  },
  gorgonian_sea_fan: {
    label: '3. Abanico de Mar Gorgonia (Gorgonia ventalina)',
    description: 'Redes laminares planas en abanico orientadas perpendicularmente a la corriente marina.',
  },
  tube_sponge_cluster: {
    label: '4. Colonia de Esponjas Tubulares (Aplysina archeri)',
    description: 'Chimeneas orgánicas huecas con ósculos biselados y textura porosa en tonos púrpura o amarillo neón.',
  },
  giant_kelp_forest: {
    label: '5. Bosque de Kelp Gigante (Macrocystis pyrifera)',
    description: 'Estípites flexibles con flotadores pneumatocistos y grandes láminas onduladas mecidas por la corriente.',
  },
  bull_kelp_whip: {
    label: '6. Látigo Kelp Toro / Nereocystis (Nereocystis luetkeana)',
    description: 'Tallos largos rematados por un bulbo flotador esférico del que brotan cintas foliares en penacho.',
  },
  sea_anemone_tentacles: {
    label: '7. Anémona Marina & Corona Tentacular (Actiniaria)',
    description: 'Columna pedal muscular coronada por anillos concéntricos de tentáculos con puntas nematocisto brillantes.',
  },
  plate_montipora_whorl: {
    label: '8. Coral Plato en Espiral (Montipora capricornis)',
    description: 'Terrazas laminares concéntricas con bordes ondulados en roseta sobre pedestal central.',
  },
  pillar_organ_pipe_coral: {
    label: '9. Coral Tubo de Órgano & Pólipos Estrella (Tubipora musica)',
    description: 'Racimo de tubos calcáreos carmesí coronados por pólipos octocorales estrellados de 8 brazos.',
  },
  red_seaweed_dulse: {
    label: '10. Alga Roja Dulse & Abanicos Marinos (Palmaria palmata)',
    description: 'Láminas membranosas bifurcadas con bordes rizados translúcidos en tonos carmesí y rubí.',
  },
  bladder_wrack_sargassum: {
    label: '11. Sargazo & Alga Vejiga (Sargassum / Fucus)',
    description: 'Frondas marinas bifurcadas con vesículas aeríferas doradas flotantes a lo largo del nervio central.',
  },
  seagrass_posidonia_meadow: {
    label: '12. Pradera Submarina de Posidonia (Posidonia oceanica)',
    description: 'Haz denso de cintas verdes esmeralda arqueadas por la corriente sobre roca arenosa de arrecife.',
  },
  sun_coral_tubastraea: {
    label: '13. Coral Sol Naranja (Tubastraea faulkneri)',
    description: 'Tallos tubulares púrpura coronados por pólipos estrellados naranja brillante.',
  },
  star_favia_boulder: {
    label: '14. Coral Estrella Favia (Favia speciosa)',
    description: 'Domo arrecifal cubierto de cálices poligonales con bordes ámbar y centros verde neón.',
  },
  table_acropora_bush: {
    label: '15. Coral Arbusto Acropora (Acropora millepora)',
    description: 'Cojín hemisférico denso de ramillas digitadas pastel con puntas claras.',
  },
  pectinia_lettuce_coral: {
    label: '16. Coral Lechuga Ondulado (Pectinia lactuca)',
    description: 'Láminas calcáreas verticales profundamente rizadas con bordes contrastados.',
  },
};

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  { id: 'dark_studio', name: 'Estudio Oscuro', bg: '#0c131d', ground: '#101824' },
  { id: 'abyss_biolum', name: 'Abismo Bioluminiscente', bg: '#040a12', ground: '#061320' },
  { id: 'martian_dusk', name: 'Atardecer Marciano', bg: '#2b120c', ground: '#381911' },
  { id: 'sulfur_mist', name: 'Niebla Sulfúrica', bg: '#182214', ground: '#141d10' },
  { id: 'exo_saltflat', name: 'Salar Exoplanetario', bg: '#cfc7b8', ground: '#b5ab99' },
  { id: 'coastal_sky', name: 'Costa Tropical / Albina', bg: '#2c699a', ground: '#d4b88c' },
  { id: 'coral_reef_turquoise', name: 'Arrecife Turquesa', bg: '#084c61', ground: '#0b3847' },
  { id: 'kelp_emerald_depth', name: 'Bosque Kelp Profundo', bg: '#062c30', ground: '#082026' },
  { id: 'abyssal_trench', name: 'Fosa Abisal Biolum.', bg: '#020817', ground: '#040d21' },
  { id: 'daylight_arch', name: 'Cielo Arquitectónico', bg: '#dbeafe', ground: '#cbd5e1' },
  { id: 'pure_white', name: 'Blanco Puro CAD', bg: '#f8fafc', ground: '#e2e8f0' },
];

// patched missing aquatic bases
export const ECOSYSTEM_BASE_META: Record<
  EcosystemBaseType,
  { label: string; short: string; description: string; swatchA: string; swatchB: string }
> = {
  aquatic_kelp_shoal: { label: 'Banco de Algas Kelp', short: 'Kelp', description: 'Fondo marino rocoso con algas kelp.', swatchA: '#134e4a', swatchB: '#0f766e' },
  aquatic_sand_ripples: { label: 'Arenas Marinas Onduladas', short: 'Arena Mar', description: 'Lecho arenoso marino con ondas de corriente.', swatchA: '#c2a878', swatchB: '#9a7b4f' },
  aquatic_volcanic_reef: { label: 'Arrecife Volcánico Abisal', short: 'Volcán Mar', description: 'Basalto volcánico submarino con fauna bentónica.', swatchA: '#1f2937', swatchB: '#334155' },
  auto: {
    label: 'Automática según Especie (Integrada)',
    short: 'Auto Bioma',
    description: 'Adapta automáticamente la base 3D al hábitat natural de la especie seleccionada.',
    swatchA: '#10b981',
    swatchB: '#0ea5e9',
  },
  temperate_forest: {
    label: 'Bosque Templado (Humus, Rocas & Hierba)',
    short: 'Bosque',
    description: 'Suelo orgánico ondulado con tierra de sotobosque, piedras redondeadas y matas de hierba.',
    swatchA: '#3f6212',
    swatchB: '#4a3728',
  },
  mossy_forest_floor: {
    label: 'Lecho Musgoso Húmedo (Briófitos & Pizarra)',
    short: 'Lecho Musgo',
    description: 'Claro húmedo del bosque con almohadillas de musgo, humus oscuro y lajas de pizarra.',
    swatchA: '#15803d',
    swatchB: '#334155',
  },
  aquatic_reef_seabed: {
    label: 'Fondo Marino & Arrecife (Arena & Caliza)',
    short: 'Arrecife 3D',
    description: 'Arena marina ondulada por la corriente, terrazas coralinas calcáreas y guijarros de fondo.',
    swatchA: '#0891b2',
    swatchB: '#cbd5e1',
  },
  alpine_granite: {
    label: 'Roca Alpina & Pizarra (Granito & Líquenes)',
    short: 'Alpina/Roca',
    description: 'Plataforma montañosa escarpada con bloques de granito, grava alpina y líquenes.',
    swatchA: '#64748b',
    swatchB: '#78716c',
  },
  desert_dunes: {
    label: 'Desierto Árido (Dunas & Arenisca Roja)',
    short: 'Desierto',
    description: 'Dunas de arena rizadas por el viento con lajas de arenisca rojiza y grava seca.',
    swatchA: '#d97706',
    swatchB: '#9a3412',
  },
  exoplanetary_crater: {
    label: 'Cráter Exoplanetario (Basalto & Cristales)',
    short: 'Cráter Xeno',
    description: 'Relieve basáltico radial con grietas minerales y cristales luminiscentes emergiendo del borde.',
    swatchA: '#312e81',
    swatchB: '#a855f7',
  },
  clean_pedestal: {
    label: 'Pedestal Estudio Limpio (CAD / Maqueta)',
    short: 'Estudio CAD',
    description: 'Disco cilíndrico uniforme de estudio sin relieves para inspección técnica pura.',
    swatchA: '#1e293b',
    swatchB: '#0f172a',
  },
};
