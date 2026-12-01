import {
  EcosystemBaseType,
} from '../../types/botany';

export type DetectedBotanicalArchetype =
  | 'umbel_bubble_flower'
  | 'mossy_deadwood_trunk'
  | 'fungi_umbel_colony'
  | 'flower_bud_stalk'
  | 'spiny_claw_rosette'
  | 'spiral_volute_vine'
  | 'gnarled_bonsai_cloud'
  | 'weeping_tree'
  | 'sympodial_broadleaf_tree';

/**
 * STAGE 1 PRIMARY MACRO-CATEGORIES (REINOS / TIPOS BOTÁNICOS)
 * The AI Species Creator FIRST distinguishes what kind of organism/object the photo represents,
 * and THEN narrows down the subfamily and allowed 3D anatomy strictly within that kingdom.
 */
export type BotanicalKingdomId =
  | 'flower'
  | 'succulent_cactus'
  | 'tree_bonsai'
  | 'herb_fern_plant'
  | 'fungus_mushroom'
  | 'coral_marine'
  | 'carnivorous_trap'
  | 'alien_crystal_xeno';

export interface BotanicalSubfamilyMeta {
  id: string;
  icon: string;
  label: string;
  tag: string;
  description: string;
}

export interface BotanicalKingdomMeta {
  id: BotanicalKingdomId;
  icon: string;
  label: string;
  shortLabel: string;
  description: string;
  allowedStems: string[];
  allowedCanopies: string[];
  defaultStem: string;
  defaultCanopy: string;
  defaultBark: string;
  defaultBase: EcosystemBaseType;
  subfamilies: BotanicalSubfamilyMeta[];
}

export const BOTANICAL_KINGDOM_CATALOG: Record<BotanicalKingdomId, BotanicalKingdomMeta> = {
  flower: {
    id: 'flower',
    icon: '🌸',
    label: 'Flor / Inflorescencia',
    shortLabel: 'Flor',
    description: 'Flores solitarias, orquídeas, umbelas esféricas, espigas florales, proteas y campánulas.',
    allowedStems: [
      'herbaceous_curved_stalk',
      'swollen_ovary_calyx_stem',
      'multi_stalk_umbel_colony',
      'spiral_volute_vine',
    ],
    allowedCanopies: [
      'lotus_magnolia_corolla_crown',
      'passionflower_filament_corona',
      'spotted_orchid_labellum_corolla',
      'spherical_bubble_umbel',
      'conical_floral_spike',
      'king_protea_crown',
      'hanging_bell_cluster',
      'radiating_floret_head',
      'heliconia_bract_candelabra',
      'giant_arum_spathe_spadix',
      'custom_flower_corolla',
    ],
    defaultStem: 'herbaceous_curved_stalk',
    defaultCanopy: 'lotus_magnolia_corolla_crown',
    defaultBark: 'smooth_ash',
    defaultBase: 'mossy_forest_floor',
    subfamilies: [
      {
        id: 'solitary_corolla',
        icon: '🌺',
        label: 'Corola / Loto / Pasiflora',
        tag: '[reino:flower][subfamilia:solitary_corolla]',
        description: 'Flor solitaria de pétalos abiertos en cáliz, loto, magnolia o pasiflora.',
      },
      {
        id: 'orchid_zygomorphic',
        icon: '🦋',
        label: 'Orquídea / Lirio Moteado',
        tag: '[reino:flower][subfamilia:orchid_zygomorphic]',
        description: 'Corola zigomorfa con labelo central y sépalos moteados.',
      },
      {
        id: 'spherical_umbel',
        icon: '🫧',
        label: 'Umbela Esférica / Allium',
        tag: '[reino:flower][subfamilia:spherical_umbel]',
        description: 'Esfera floral radiante 360° tipo diente de león, allium o burbujas.',
      },
      {
        id: 'conical_spike',
        icon: '🔥',
        label: 'Espiga / Antorcha Kniphofia',
        tag: '[reino:flower][subfamilia:conical_spike]',
        description: 'Inflorescencia cónica vertical densa de flósculos imbricados.',
      },
      {
        id: 'protea_crown',
        icon: '👑',
        label: 'Protea Rey / Brácteas',
        tag: '[reino:flower][subfamilia:protea_crown]',
        description: 'Corona escultórica de brácteas triangulares gruesas alrededor de un domo.',
      },
      {
        id: 'hanging_bell_raceme',
        icon: '🔔',
        label: 'Campánulas / Racimo Colgante',
        tag: '[reino:flower][subfamilia:hanging_bell_raceme]',
        description: 'Tallos arqueados con cálices y campanas florales péndulas.',
      },
      {
        id: 'heliconia_candelabra',
        icon: '🦜',
        label: 'Heliconia / Platanillo Péndulo',
        tag: '[reino:flower][subfamilia:heliconia_candelabra]',
        description: 'Inflorescencia tropical colgante en zigzag de brácteas escarlata con bordes amarillos.',
      },
    ],
  },
  succulent_cactus: {
    id: 'succulent_cactus',
    icon: '🪴',
    label: 'Suculenta / Caudex / Cactus',
    shortLabel: 'Suculenta / Cactus',
    description: 'Rosetas carnosas Echeveria, árboles caudex suculentos, agaves, aloes y cactus.',
    allowedStems: [
      'caudex_rosette_branch_tree',
      'rosette_cluster',
      'scaled_armored_caudex',
      'thorny_horn_crown',
      'baobab_pachycaul_bottle',
    ],
    allowedCanopies: [
      'succulent_fleshy_rosettes',
      'curled_horn_rosette',
      'spiny_crater_dragon_orb',
      'thorn_spur_clusters',
    ],
    defaultStem: 'rosette_cluster',
    defaultCanopy: 'succulent_fleshy_rosettes',
    defaultBark: 'cork_oak_quercus',
    defaultBase: 'desert_dunes',
    subfamilies: [
      {
        id: 'caudex_rosette_tree',
        icon: '🌳',
        label: 'Árbol Caudex de Rosetas',
        tag: '[reino:succulent_cactus][subfamilia:caudex_rosette_tree]',
        description: 'Tronco caudex grueso con brazos cortos coronados por rosetas carnosas.',
      },
      {
        id: 'fleshy_rosette',
        icon: '🪷',
        label: 'Roseta Echeveria / Dálmata',
        tag: '[reino:succulent_cactus][subfamilia:fleshy_rosette]',
        description: 'Roseta compacta de pétalos carnosos acucharados en espiral Fibonacci.',
      },
      {
        id: 'horned_agave_aloe',
        icon: '😈',
        label: 'Agave / Aloe / Cuernos',
        tag: '[reino:succulent_cactus][subfamilia:horned_agave_aloe]',
        description: 'Pencas cónicas arqueadas o espirales con puntas afiladas.',
      },
      {
        id: 'columnar_cactus',
        icon: '🌵',
        label: 'Cactus Columnar / Cardón',
        tag: '[reino:succulent_cactus][subfamilia:columnar_cactus]',
        description: 'Tallos columnares acanalados con areolas de espinas radiales.',
      },
      {
        id: 'globular_dragon_orb',
        icon: '🟢',
        label: 'Cactus Globular / Equinocactus',
        tag: '[reino:succulent_cactus][subfamilia:globular_dragon_orb]',
        description: 'Cuerpo esférico o abombado con costillas y corona espinosa.',
      },
    ],
  },
  tree_bonsai: {
    id: 'tree_bonsai',
    icon: '🌳',
    label: 'Árbol / Bonsái Leñoso',
    shortLabel: 'Árbol / Bonsái',
    description: 'Bonsáis de nubes, pinos/coníferas, arces japoneses, sauces llorones, glicinias y baobabs.',
    allowedStems: [
      'ebony_fluted_bonsai_arch',
      'gnarled_bonsai',
      'sympodial_tree',
      'weeping_willow',
      'baobab_pachycaul_bottle',
      'dichotomous_dragon_tree',
      'braided_helix_trunks',
      'strangler_root_cage',
      'hollow_ancient_snag',
      'lepidodendron_scale_pillar',
    ],
    allowedCanopies: [
      'cloud_bonsai_pads',
      'conifer_needle_brushes',
      'palmate_maple_star_leaves',
      'hanging_bell_cluster',
      'custom_leaf_lamina',
      'pinnate_fern_palm_fronds',
      'prehistoric_strap_cycad_crown',
    ],
    defaultStem: 'ebony_fluted_bonsai_arch',
    defaultCanopy: 'cloud_bonsai_pads',
    defaultBark: 'fissured',
    defaultBase: 'alpine_granite',
    subfamilies: [
      {
        id: 'cloud_bonsai',
        icon: '🌳',
        label: 'Bonsái de Nubes / Ébano',
        tag: '[reino:tree_bonsai][subfamilia:cloud_bonsai]',
        description: 'Tronco escultural retorcido con almohadillas estratificadas de hojas.',
      },
      {
        id: 'conifer_pine_bonsai',
        icon: '🌲',
        label: 'Bonsái Pino / Enebro',
        tag: '[reino:tree_bonsai][subfamilia:conifer_pine_bonsai]',
        description: 'Conífera leñosa con abanicos densos de acículas y agujas.',
      },
      {
        id: 'palmate_maple_tree',
        icon: '🍁',
        label: 'Arce Japonés Palmeado',
        tag: '[reino:tree_bonsai][subfamilia:palmate_maple_tree]',
        description: 'Ramificación en capas horizontales con hojas estrelladas de 5–7 puntas.',
      },
      {
        id: 'weeping_wisteria_tree',
        icon: '🌸',
        label: 'Glicinia / Wisteria en Cascada',
        tag: '[reino:tree_bonsai][subfamilia:weeping_wisteria_tree]',
        description: 'Árbol o bonsái florido con racimos colgantes en cascada.',
      },
      {
        id: 'flowering_canopy_tree',
        icon: '🌺',
        label: 'Árbol Monumental en Floración',
        tag: '[reino:tree_bonsai][subfamilia:flowering_canopy_tree]',
        description: 'Árbol leñoso de tronco grueso musgoso y copa floral frondosa sin campanas colgantes.',
      },
      {
        id: 'weeping_willow_tree',
        icon: '🌿',
        label: 'Sauce Llorón en Cascada',
        tag: '[reino:tree_bonsai][subfamilia:weeping_willow_tree]',
        description: 'Copa arqueada con lianas y cortinas de follaje péndulo.',
      },
      {
        id: 'baobab_drago_tree',
        icon: '🍾',
        label: 'Baobab / Sangre de Drago',
        tag: '[reino:tree_bonsai][subfamilia:baobab_drago_tree]',
        description: 'Tronco botella pachycaul o ramificación dicotómica en parasol.',
      },
      {
        id: 'prehistoric_lepidodendron',
        icon: '🦴',
        label: 'Lepidodendron / Sigillaria',
        tag: '[reino:tree_bonsai][subfamilia:prehistoric_lepidodendron]',
        description: 'Licópodo arborescente escamoso del Carbonífero con copa dicotómica.',
      },
      {
        id: 'prehistoric_cycad_bennett',
        icon: '🦴',
        label: 'Cícada / Williamsonia Mesozoica',
        tag: '[reino:tree_bonsai][subfamilia:prehistoric_cycad_bennett]',
        description: 'Tronco acorazado con corona de hojas en cinta o conos florales jurásicos.',
      },
    ],
  },
  herb_fern_plant: {
    id: 'herb_fern_plant',
    icon: '🌿',
    label: 'Planta Foliar / Helecho / Arbusto',
    shortLabel: 'Planta / Helecho',
    description: 'Plantas ornamentales de hojas (Caladium, Monstera), helechos, palmeras, bambú y musgo.',
    allowedStems: [
      'herbaceous_curved_stalk',
      'creeping_rhizome_runners',
      'scaled_armored_caudex',
      'segmented_bamboo_equisetum',
      'serpentine_mossy_deadwood',
      'spiral_volute_vine',
      'prehistoric_monolith_spire',
    ],
    allowedCanopies: [
      'caladium_heart_leaf_cluster',
      'fenestrated_monstera_leaves',
      'pinnate_fern_palm_fronds',
      'stem_hugging_leaves',
      'moss_velvet_mantle',
      'custom_leaf_lamina',
      'custom_spline_leaf_crown',
      'whorled_calamites_plumes',
      'prehistoric_strap_cycad_crown',
    ],
    defaultStem: 'herbaceous_curved_stalk',
    defaultCanopy: 'caladium_heart_leaf_cluster',
    defaultBark: 'smooth_ash',
    defaultBase: 'mossy_forest_floor',
    subfamilies: [
      {
        id: 'caladium_heart_leaves',
        icon: '❤️',
        label: 'Caladium / Hojas Acorazonadas',
        tag: '[reino:herb_fern_plant][subfamilia:caladium_heart_leaves]',
        description: 'Mata tupida de grandes hojas acorazonadas con nervaduras marcadas.',
      },
      {
        id: 'monstera_fenestrated',
        icon: '🍃',
        label: 'Monstera / Hojas Tropicales',
        tag: '[reino:herb_fern_plant][subfamilia:monstera_fenestrated]',
        description: 'Planta tropical de láminas anchas fenestradas y peciolos arqueados.',
      },
      {
        id: 'fern_palm_fronds',
        icon: '🌿',
        label: 'Helecho / Palmera / Cícada',
        tag: '[reino:herb_fern_plant][subfamilia:fern_palm_fronds]',
        description: 'Corona radial de frondas pinnadas arqueadas.',
      },
      {
        id: 'bamboo_segmented',
        icon: '🎍',
        label: 'Bambú / Caña Segmentada',
        tag: '[reino:herb_fern_plant][subfamilia:bamboo_segmented]',
        description: 'Cañas anilladas verticales con penachos de hojas lanceoladas.',
      },
      {
        id: 'moss_deadwood',
        icon: '🪵',
        label: 'Musgo Briófito sobre Tronco',
        tag: '[reino:herb_fern_plant][subfamilia:moss_deadwood]',
        description: 'Madera serpentina cubierta por almohadillas densas de musgo.',
      },
      {
        id: 'prehistoric_calamites_equisetum',
        icon: '🦴',
        label: 'Calamites / Asterophyllites',
        tag: '[reino:herb_fern_plant][subfamilia:prehistoric_calamites_equisetum]',
        description: 'Equiseto gigante anillado del Paleozoico con verticilos de agujas.',
      },
      {
        id: 'prehistoric_pioneer_monolith',
        icon: '🦴',
        label: 'Prototaxites / Cooksonia Pionera',
        tag: '[reino:herb_fern_plant][subfamilia:prehistoric_pioneer_monolith]',
        description: 'Monolito fúngico devónico o ejes dicotómicos pioneros sin hojas.',
      },
    ],
  },
  fungus_mushroom: {
    id: 'fungus_mushroom',
    icon: '🍄',
    label: 'Hongo / Seta / Micelio',
    shortLabel: 'Hongo / Seta',
    description: 'Setas con sombrero y láminas, colonias de micenas, setas con velo de encaje y políporos.',
    allowedStems: [
      'multi_stalk_umbel_colony',
      'herbaceous_curved_stalk',
      'serpentine_mossy_deadwood',
    ],
    allowedCanopies: [
      'custom_fungi_cap',
      'lacy_veil_spiked_mushroom',
      'terraced_pagoda_caps',
      'curled_witchhat_mushroom_cap',
    ],
    defaultStem: 'multi_stalk_umbel_colony',
    defaultCanopy: 'custom_fungi_cap',
    defaultBark: 'smooth_ash',
    defaultBase: 'mossy_forest_floor',
    subfamilies: [
      {
        id: 'classic_gilled_cap',
        icon: '🍄',
        label: 'Seta Clásica con Láminas',
        tag: '[reino:fungus_mushroom][subfamilia:classic_gilled_cap]',
        description: 'Estípite carnoso con sombrero acampanado y laminillas radiales.',
      },
      {
        id: 'mycena_cluster_colony',
        icon: '✨',
        label: 'Colonia de Setas / Micenas',
        tag: '[reino:fungus_mushroom][subfamilia:mycena_cluster_colony]',
        description: 'Racimo de múltiples tallos esbeltos con sombreros luminosos o moteados.',
      },
      {
        id: 'lacy_veil_mushroom',
        icon: '🕸️',
        label: 'Seta con Velo de Encaje',
        tag: '[reino:fungus_mushroom][subfamilia:lacy_veil_mushroom]',
        description: 'Sombrero cónico con falda reticulada (indusio) y relieve espinoso.',
      },
      {
        id: 'tiered_pagoda_mushroom',
        icon: '🏯',
        label: 'Seta Pagoda en Pisos',
        tag: '[reino:fungus_mushroom][subfamilia:tiered_pagoda_mushroom]',
        description: 'Sombreros superpuestos en terrazas o conos rizados.',
      },
    ],
  },
  coral_marine: {
    id: 'coral_marine',
    icon: '🪸',
    label: 'Coral / Anémona / Flora Marina',
    shortLabel: 'Coral / Marino',
    description: 'Corales ramificados de arrecife, corales tubulares/esponjas y anémonas con tentáculos.',
    allowedStems: [
      'dichotomous_dragon_tree',
      'segmented_siphon_tubes',
      'scaled_armored_caudex',
      'mangrove_stilt_arch',
      'scifi_tendril_cradle',
    ],
    allowedCanopies: [
      'coral_clavaria_fingers',
      'crater_tentacle_anemone',
      'perforated_blossom_urn',
      'spiny_fenestrated_pods',
    ],
    defaultStem: 'dichotomous_dragon_tree',
    defaultCanopy: 'coral_clavaria_fingers',
    defaultBark: 'smooth_ash',
    defaultBase: 'aquatic_reef_seabed',
    subfamilies: [
      {
        id: 'branching_coral_fingers',
        icon: '🪸',
        label: 'Coral Ramificado de Arrecife',
        tag: '[reino:coral_marine][subfamilia:branching_coral_fingers]',
        description: 'Bifurcaciones calcáreas digitadas tipo Acropora o Clavaria.',
      },
      {
        id: 'tubular_siphon_coral',
        icon: '🧪',
        label: 'Coral Tubular / Esponja',
        tag: '[reino:coral_marine][subfamilia:tubular_siphon_coral]',
        description: 'Colonia de sifones y cilindros porosos abiertos en el ápice.',
      },
      {
        id: 'sea_anemone_tentacles',
        icon: '🪼',
        label: 'Anémona de Tentáculos',
        tag: '[reino:coral_marine][subfamilia:sea_anemone_tentacles]',
        description: 'Disco basal carnoso coronado por tentáculos radiales ondulantes.',
      },
    ],
  },
  carnivorous_trap: {
    id: 'carnivorous_trap',
    icon: '🪷',
    label: 'Planta Carnívora / Trampa',
    shortLabel: 'Carnívora',
    description: 'Trampas dentadas tipo Venus atrapamoscas, jarras Nepenthes/Sarracenia y Droseras.',
    allowedStems: [
      'herbaceous_curved_stalk',
      'spiral_volute_vine',
      'rosette_cluster',
      'scaled_armored_caudex',
    ],
    allowedCanopies: [
      'toothed_venus_jaw_trap',
      'carnivorous_nepenthes_pitchers',
      'crater_tentacle_anemone',
      'giant_arum_spathe_spadix',
    ],
    defaultStem: 'herbaceous_curved_stalk',
    defaultCanopy: 'toothed_venus_jaw_trap',
    defaultBark: 'smooth_ash',
    defaultBase: 'mossy_forest_floor',
    subfamilies: [
      {
        id: 'venus_jaw_trap',
        icon: '🦷',
        label: 'Venus Atrapamoscas Dentada',
        tag: '[reino:carnivorous_trap][subfamilia:venus_jaw_trap]',
        description: 'Valvas articuladas cóncavas con pestañas marginales soldadas al borde.',
      },
      {
        id: 'nepenthes_pitchers',
        icon: '🏺',
        label: 'Jarras Nepenthes / Sarracenia',
        tag: '[reino:carnivorous_trap][subfamilia:nepenthes_pitchers]',
        description: 'Ascidios tubulares con peristoma acanalado y opérculo superior.',
      },
      {
        id: 'sundew_tentacles',
        icon: '💧',
        label: 'Drosera / Tentáculos de Rocío',
        tag: '[reino:carnivorous_trap][subfamilia:sundew_tentacles]',
        description: 'Roseta glandular con filamentos coronados por gotas de mucílago.',
      },
    ],
  },
  alien_crystal_xeno: {
    id: 'alien_crystal_xeno',
    icon: '🔮',
    label: 'Cristal / Xenobotánica / Abisal',
    shortLabel: 'Cristal / Xeno',
    description: 'Geodas y prismas minerales, flora bioluminiscente abisal y cápsulas alienígenas.',
    allowedStems: [
      'thorny_horn_crown',
      'scifi_tendril_cradle',
      'scaled_armored_caudex',
      'segmented_siphon_tubes',
    ],
    allowedCanopies: [
      'crystal_prism_crown',
      'scifi_biolum_plasma_globes',
      'scifi_voronoi_ova_balloons',
      'spiny_fenestrated_pods',
      'spiny_crater_dragon_orb',
    ],
    defaultStem: 'thorny_horn_crown',
    defaultCanopy: 'crystal_prism_crown',
    defaultBark: 'smooth_ash',
    defaultBase: 'exoplanetary_crater',
    subfamilies: [
      {
        id: 'crystal_prism_geode',
        icon: '💎',
        label: 'Geoda / Prismas de Cristal',
        tag: '[reino:alien_crystal_xeno][subfamilia:crystal_prism_geode]',
        description: 'Agrupación radial de agujas de cuarzo y prismas minerales facetados.',
      },
      {
        id: 'biolum_plasma_globes',
        icon: '🔮',
        label: 'Orbes de Plasma Bioluminiscentes',
        tag: '[reino:alien_crystal_xeno][subfamilia:biolum_plasma_globes]',
        description: 'Cuna de zarcillos sosteniendo esferas translúcidas luminosas.',
      },
      {
        id: 'voronoi_ova_pods',
        icon: '🧬',
        label: 'Cápsulas Voronoi Fenestradas',
        tag: '[reino:alien_crystal_xeno][subfamilia:voronoi_ova_pods]',
        description: 'Vainas celulares reticuladas con núcleos internos brillantes.',
      },
    ],
  },
};

export const BOTANICAL_KINGDOM_LIST: BotanicalKingdomMeta[] = Object.values(BOTANICAL_KINGDOM_CATALOG);
