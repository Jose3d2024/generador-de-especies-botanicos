import {
  BOTANICAL_KINGDOM_CATALOG,
  BotanicalKingdomId,
} from './kingdomCatalog';

export function inferKingdomFromAiResult(res: any): BotanicalKingdomId | null {
  if (
    typeof res?.kingdom === 'string' &&
    BOTANICAL_KINGDOM_CATALOG[res.kingdom as BotanicalKingdomId]
  ) {
    return res.kingdom as BotanicalKingdomId;
  }

  const ce = res?.customElement || {};
  const canopy = typeof ce.canopyElement === 'string' ? ce.canopyElement : '';
  const stem = typeof ce.stemStructure === 'string' ? ce.stemStructure : '';

  const canopyKingdomMap: Record<string, BotanicalKingdomId> = {
    custom_fungi_cap: 'fungus_mushroom',
    lacy_veil_spiked_mushroom: 'fungus_mushroom',
    terraced_pagoda_caps: 'fungus_mushroom',
    curled_witchhat_mushroom_cap: 'fungus_mushroom',
    coral_clavaria_fingers: 'coral_marine',
    crater_tentacle_anemone: 'coral_marine',
    perforated_blossom_urn: 'coral_marine',
    toothed_venus_jaw_trap: 'carnivorous_trap',
    carnivorous_nepenthes_pitchers: 'carnivorous_trap',
    crystal_prism_crown: 'alien_crystal_xeno',
    scifi_biolum_plasma_globes: 'alien_crystal_xeno',
    scifi_voronoi_ova_balloons: 'alien_crystal_xeno',
    spiny_fenestrated_pods: 'alien_crystal_xeno',
    succulent_fleshy_rosettes: 'succulent_cactus',
    curled_horn_rosette: 'succulent_cactus',
    thorn_spur_clusters: 'succulent_cactus',
    spiny_crater_dragon_orb: 'succulent_cactus',
    lotus_magnolia_corolla_crown: 'flower',
    passionflower_filament_corona: 'flower',
    spotted_orchid_labellum_corolla: 'flower',
    spherical_bubble_umbel: 'flower',
    conical_floral_spike: 'flower',
    king_protea_crown: 'flower',
    heliconia_bract_candelabra: 'flower',
    giant_arum_spathe_spadix: 'flower',
    custom_flower_corolla: 'flower',
    radiating_floret_head: 'flower',
    dehiscent_seed_pods_coronas: 'flower',
    hanging_bell_cluster: 'flower',
    caladium_heart_leaf_cluster: 'herb_fern_plant',
    fenestrated_monstera_leaves: 'herb_fern_plant',
    pinnate_fern_palm_fronds: 'herb_fern_plant',
    moss_velvet_mantle: 'herb_fern_plant',
    whorled_calamites_plumes: 'herb_fern_plant',
    stem_hugging_leaves: 'herb_fern_plant',
    cloud_bonsai_pads: 'tree_bonsai',
    conifer_needle_brushes: 'tree_bonsai',
    palmate_maple_star_leaves: 'tree_bonsai',
    prehistoric_strap_cycad_crown: 'tree_bonsai',
  };
  if (canopy && canopyKingdomMap[canopy]) {
    return canopyKingdomMap[canopy];
  }

  const stemKingdomMap: Record<string, BotanicalKingdomId> = {
    caudex_rosette_branch_tree: 'succulent_cactus',
    rosette_cluster: 'succulent_cactus',
    serpentine_mossy_deadwood: 'herb_fern_plant',
    segmented_bamboo_equisetum: 'herb_fern_plant',
    prehistoric_monolith_spire: 'herb_fern_plant',
    creeping_rhizome_runners: 'herb_fern_plant',
    ebony_fluted_bonsai_arch: 'tree_bonsai',
    gnarled_bonsai: 'tree_bonsai',
    weeping_willow: 'tree_bonsai',
    sympodial_tree: 'tree_bonsai',
    baobab_pachycaul_bottle: 'tree_bonsai',
    braided_helix_trunks: 'tree_bonsai',
    strangler_root_cage: 'tree_bonsai',
    hollow_ancient_snag: 'tree_bonsai',
    lepidodendron_scale_pillar: 'tree_bonsai',
    swollen_ovary_calyx_stem: 'flower',
  };
  if (stem && stemKingdomMap[stem]) {
    return stemKingdomMap[stem];
  }

  const text = `${res?.identifiedName || ''} ${res?.scientificName || ''} ${res?.reasoningSummary || ''}`.toLowerCase();
  if (/seta|hongo|mushroom|fungi|micena|amanita|micelio/.test(text)) return 'fungus_mushroom';
  if (/coral|an[eé]mona|arrecife|esponja/.test(text)) return 'coral_marine';
  if (/carn[ií]vora|venus|nepenthes|drosera|sarracenia/.test(text)) return 'carnivorous_trap';
  if (/cristal|geoda|xeno|plasma|voronoi|prism/.test(text)) return 'alien_crystal_xeno';
  if (/suculenta|cactus|agave|aloe|echeveria|caudex/.test(text)) return 'succulent_cactus';
  if (/flor|flower|orqu[ií]dea|orchid|rosa|rose|lirio|lily|tulip|loto|lotus|magnolia|protea|heliconia|girasol|pasiflora|corola|umbela|camp[aá]nula/.test(text)) {
    return 'flower';
  }
  if (/helecho|fern|palmera|palm|monstera|caladium|bamb[uú]|bamboo|musgo|moss|hierba|herb|arbusto/.test(text)) {
    return 'herb_fern_plant';
  }
  if (/bons[aá]i|bonsai|[aá]rbol|tree|pino|pine|arce|maple|sauce|willow|roble|oak|enebro/.test(text)) {
    return 'tree_bonsai';
  }
  return null;
}
