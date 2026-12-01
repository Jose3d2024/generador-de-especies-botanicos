import { SpeciesPreset } from '../../types/botany';

export const CACTUS_XENO_PRESETS: SpeciesPreset[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 5. CACTÁCEAS & SUCULENTAS (SAGUARO, PITAYO, NOPAL, BIZNAGA, AGAVE)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'cactus_saguaro',
    name: 'Saguaro Imperial (Giant Saguaro)',
    scientificName: 'Carnegiea gigantea',
    category: 'Cactáceas & Suculentas',
    description: 'Gigante columnar de Sonora (12–24 costillas) con brazos arqueados en codo vertical y flores cerosas blanco-crema apicales.',
    params: {
      engine: 'cactus', cactusSubType: 'saguaro',
      levels: 3, height: 8.5, radius: 0.40, taper: 0.90, showRoots: false,
      angle: 68, decay: 0.72, noise: 0.06, gravity: 0.45,
      foliageType: 'none', barkType: 'cactus_ribs',
      cactusRibs: 16, ribDepth: 0.14, armCount: 5, armSpread: 0.85, armHeightMin: 0.36, armElbowCurve: 0.72, subArmProb: 0.4,
      spineDensity: 1.5, spineLength: 1.15, spinesPerAreole: 8, cactusFlowerCount: 6,
      colorTrunk: '#3d5e24', colorLeafMain: '#5d8a32', colorLeafTip: '#9dc454', colorSpine: '#f1f5f9', colorFlower: '#fefce8'
    }
  },
  {
    id: 'cactus_organ_pipe',
    name: 'Pitayo / Órgano (Organ Pipe Cactus)',
    scientificName: 'Stenocereus thurberi',
    category: 'Cactáceas & Suculentas',
    description: 'Cactus multicaule cuyos numerosos brazos columnares nacen curvados desde la base con flores rosado-crema.',
    params: {
      engine: 'cactus', cactusSubType: 'organ_pipe',
      levels: 3, height: 5.4, radius: 0.22, taper: 0.92, showRoots: false,
      angle: 58, decay: 0.85, noise: 0.08, gravity: 0.52,
      foliageType: 'none', barkType: 'cactus_ribs',
      cactusRibs: 14, ribDepth: 0.12, armCount: 9, armSpread: 1.05, armHeightMin: 0.06, armElbowCurve: 0.82, subArmProb: 0.2,
      spineDensity: 1.5, spineLength: 1.0, spinesPerAreole: 8, cactusFlowerCount: 6,
      colorTrunk: '#365314', colorLeafMain: '#4d7c1e', colorLeafTip: '#84b838', colorSpine: '#cbd5e1', colorFlower: '#fce7f3'
    }
  },
  {
    id: 'cactus_candelabra',
    name: 'Cardón Candelabro (Candelabra Cactus)',
    scientificName: 'Pachycereus weberi',
    category: 'Cactáceas & Suculentas',
    description: 'Gigante mexicano azul-verdoso ceroso de 8–11 costillas gruesas ramificado en densa corona de candelabro y flores blanco-crema.',
    params: {
      engine: 'cactus', cactusSubType: 'candelabra',
      levels: 4, height: 8.8, radius: 0.44, taper: 0.88, showRoots: false,
      angle: 62, decay: 0.76, noise: 0.08, gravity: 0.48,
      foliageType: 'none', barkType: 'cactus_ribs',
      cactusRibs: 10, ribDepth: 0.17, armCount: 7, armSpread: 1.12, armHeightMin: 0.24, armElbowCurve: 0.68, subArmProb: 0.78,
      spineDensity: 1.6, spineLength: 1.4, spinesPerAreole: 8, cactusFlowerCount: 6,
      colorTrunk: '#2f5241', colorLeafMain: '#4d7c66', colorLeafTip: '#8ab89f', colorSpine: '#78716c', colorFlower: '#fef3c7'
    }
  },
  {
    id: 'cactus_opuntia',
    name: 'Nopal / Chumbera (Prickly Pear Opuntia)',
    scientificName: 'Opuntia ficus-indica',
    category: 'Cactáceas & Suculentas',
    description: 'Cladodios ovalados aplanados (pencas) articulados en cadena, base subleñosa, espinas blancas y flores diurnas amarillas.',
    params: {
      engine: 'cactus', cactusSubType: 'opuntia',
      levels: 4, height: 3.6, radius: 0.36, taper: 0.85, showRoots: false,
      angle: 48, decay: 0.82, noise: 0.15, gravity: 0.1,
      foliageType: 'none', barkType: 'cactus_ribs',
      cactusRibs: 8, ribDepth: 0.08, armCount: 6, armSpread: 0.92, armHeightMin: 0.2, armElbowCurve: 0.4, subArmProb: 0.65,
      spineDensity: 1.4, spineLength: 1.15, spinesPerAreole: 5, cactusFlowerCount: 7,
      colorTrunk: '#446b22', colorLeafMain: '#659624', colorLeafTip: '#a3cc45', colorSpine: '#f8fafc', colorFlower: '#facc15'
    }
  },
  {
    id: 'cactus_barrel',
    name: 'Biznaga Dorada (Golden Barrel Cactus)',
    scientificName: 'Kroenleinia grusonii',
    category: 'Cactáceas & Suculentas',
    description: 'Esfera globosa compacta con 20–35 costillas profundas y densa armadura de espinas amarillo-oro entrecruzadas.',
    params: {
      engine: 'cactus', cactusSubType: 'barrel',
      levels: 2, height: 1.6, radius: 0.72, taper: 0.95, showRoots: false,
      angle: 45, decay: 0.75, noise: 0.04, gravity: 0.2,
      foliageType: 'none', barkType: 'cactus_ribs',
      cactusRibs: 24, ribDepth: 0.16, armCount: 3, armSpread: 0.65, armHeightMin: 0.1, armElbowCurve: 0.5, subArmProb: 0,
      spineDensity: 1.9, spineLength: 1.45, spinesPerAreole: 9, cactusFlowerCount: 6,
      colorTrunk: '#3a5c18', colorLeafMain: '#528020', colorLeafTip: '#84b838', colorSpine: '#fde047', colorFlower: '#fef08a'
    }
  },
  {
    id: 'agave_tequilana',
    name: 'Agave Azul (Blue Weber Agave)',
    scientificName: 'Agave tequilana',
    category: 'Cactáceas & Suculentas',
    description: 'Roseta radial de pencas lanceoladas azul-glauco con espina terminal oscura.',
    params: {
      engine: 'rosette',
      levels: 3, height: 2.0, radius: 0.45, taper: 0.80, showRoots: false,
      angle: 52, decay: 0.80, noise: 0.08, gravity: 0.05,
      foliageType: 'succulent_rosette', barkType: 'cactus_ribs',
      leafScale: 1.4, leafDensity: 5,
      colorTrunk: '#224a4c', colorLeafMain: '#2b6a6c', colorLeafTip: '#89c4be', colorFlower: '#fde047'
    }
  },
  {
    id: 'quiver_tree_aloe',
    name: 'Árbol Carcaj del Desierto (Quiver Tree)',
    scientificName: 'Aloidendron dichotomum',
    category: 'Cactáceas & Suculentas',
    description: 'Tronco grueso dorado-pálido de corteza escamosa afilada, bifurcación dicotómica regular y rosetas azul-verdoso.',
    params: {
      engine: 'sympodial', crownShape: 'umbrella',
      levels: 4, height: 5.4, trunkClearHeight: 0.44, crownWidthRatio: 0.62, radius: 0.40, taper: 0.56, flare: 0.40, rootCount: 4,
      angle: 44, decay: 0.76, noise: 0.16, gravity: 0.16, apicalDominance: 0.20, gnarl: 0.16, branchCount: 2, trunkSplitHeight: 0.44,
      foliageType: 'succulent_rosette', barkType: 'exfoliating_plates',
      leafScale: 0.95, leafDensity: 4,
      colorTrunk: '#c2ad91', colorLeafMain: '#476b4c', colorLeafTip: '#8eb38d', colorFlower: '#facc15'
    }
  },
  {
    id: 'ocotillo_desert_flame',
    name: 'Ocotillo del Desierto en Flor (Ocotillo)',
    scientificName: 'Fouquieria splendens',
    category: 'Cactáceas & Suculentas',
    description: 'Haz de varas espinosas divergentes desde la base rematadas por espigas florales rojo-naranja.',
    params: {
      engine: 'shrub', crownShape: 'inverse_conical',
      levels: 3, height: 3.8, trunkClearHeight: 0.04, crownWidthRatio: 0.75, radius: 0.12, taper: 0.65, flare: 0.2, showRoots: false,
      angle: 28, decay: 0.85, noise: 0.26, gravity: 0.18, gnarl: 0.22, branchCount: 7,
      foliageType: 'blossom_clusters', barkType: 'cactus_ribs',
      leafScale: 0.72, leafDensity: 4, petalOpenness: 0.72,
      colorTrunk: '#665c4e', colorLeafMain: '#4d6b2c', colorLeafTip: '#ea580c', colorFlower: '#dc2626'
    }
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. XENOBOTÁNICA & FLORA EXTRATERRESTRE (FOLIOS 1, 2 & 3)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'alien_mega_mushroom',
    name: 'Mega-Seta Marciana en Terrazas (Martian Canopy Fungus)',
    scientificName: 'Xenomyces altissimus',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 1 & 3: Estípites fúngicos gigantes con sombreros en terrazas, laminillas radiales luminiscentes, filamentos colgantes y raíces zanco.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'mega_mushroom_terraced',
      levels: 4, height: 7.4, crownWidthRatio: 0.48, radius: 0.42, taper: 0.68, flare: 0.55,
      showRoots: true, rootCount: 7, rootLength: 1.5, rootThickness: 1.15, rootArch: 0.85,
      branchCount: 3, gnarl: 0.25, leafScale: 1.15, leafDensity: 4,
      foliageType: 'alien_umbrella_caps', barkType: 'fibrous_redwood',
      tonalMode: 'striated_banded',
      colorTrunk: '#27272a', colorLeafMain: '#9a3412', colorLeafTip: '#fb923c', colorFlower: '#fde047', colorAccent: '#f97316',
      emissiveIntensity: 0.55, iridescenceAmount: 0.2, patternScale: 1.2, patternContrast: 0.68, wetnessGloss: 0.35
    }
  },
  {
    id: 'alien_spiral_tentacle',
    name: 'Espiral Tentacular de Ventosas Doradas (Fiddlehead Coil)',
    scientificName: 'Helixophyta aurea',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 1: Colonia de tentáculos de obsidiana enrollados en espiral de Fibonacci con ventosas anulares doradas y alfombra de micro-setas.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'spiral_fiddlehead_tentacle',
      levels: 4, height: 5.8, crownWidthRatio: 0.42, radius: 0.36, taper: 0.55, flare: 0.4,
      showRoots: true, rootCount: 6, rootLength: 1.3, rootThickness: 1.0, rootArch: 0.4,
      branchCount: 5, gnarl: 0.45, leafScale: 1.1, leafDensity: 4,
      foliageType: 'alien_tentacle_coils', barkType: 'cactus_ribs',
      tonalMode: 'iridescent_chitin',
      colorTrunk: '#18181b', colorLeafMain: '#3f3f46', colorLeafTip: '#eab308', colorFlower: '#facc15', colorAccent: '#fde047',
      emissiveIntensity: 0.5, iridescenceAmount: 0.72, patternScale: 1.0, patternContrast: 0.6, wetnessGloss: 0.65
    }
  },
  {
    id: 'alien_carnivorous_pitcher',
    name: 'Colonia de Cáliz Carnívoro Ácido (Xeno-Ascidium)',
    scientificName: 'Nepenthes xenomorpha',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 1 & 2: Trompetas tubulares translúcidas verde-lima con labio peristoma escarlata emergiendo de un charco mucilaginoso.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'carnivorous_pitcher_colony',
      levels: 3, height: 4.8, crownWidthRatio: 0.45, radius: 0.42, taper: 0.8, flare: 0.35,
      showRoots: false, rootCount: 4, rootLength: 1.0, rootThickness: 0.9, rootArch: 0.3,
      branchCount: 6, gnarl: 0.2, leafScale: 1.15, leafDensity: 4,
      foliageType: 'alien_pitcher_traps', barkType: 'smooth_ash',
      tonalMode: 'translucent_jelly',
      colorTrunk: '#3f6212', colorLeafMain: '#65a30d', colorLeafTip: '#bef264', colorFlower: '#ef4444', colorAccent: '#dc2626',
      emissiveIntensity: 0.6, iridescenceAmount: 0.25, patternScale: 1.0, patternContrast: 0.55, wetnessGloss: 0.95
    }
  },
  {
    id: 'alien_fenestrated_coral',
    name: 'Torre Calcárea Perforada / Árbol Esponja (Spongia Spire)',
    scientificName: 'Calcispongia arborescens',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 1, 2 & 3: Pilares óseos calcificados fusionados formando arcos huecos trabeculares y plataformas de coral en voladizo.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'fenestrated_coral_spire',
      levels: 4, height: 7.2, crownWidthRatio: 0.46, radius: 0.44, taper: 0.78, flare: 0.6,
      showRoots: true, rootCount: 8, rootLength: 1.65, rootThickness: 1.3, rootArch: 1.15,
      branchCount: 6, gnarl: 0.35, leafScale: 1.15, leafDensity: 4,
      foliageType: 'alien_umbrella_caps', barkType: 'fissured',
      tonalMode: 'striated_banded',
      colorTrunk: '#d6d3d1', colorLeafMain: '#d97706', colorLeafTip: '#fde68a', colorFlower: '#f59e0b', colorAccent: '#78350f',
      emissiveIntensity: 0.18, iridescenceAmount: 0.15, patternScale: 1.1, patternContrast: 0.65, wetnessGloss: 0.2
    }
  },
  {
    id: 'alien_cracked_ova_ivory',
    name: 'Esferas Craqueladas Marfil (Voronoi Spore Ova)',
    scientificName: 'Ovosphaera reticulata',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 1: Racimo de esferas bulbosas color marfil con red celular Voronoi craquelada sostenidas por pedúnculos oscuros.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'cracked_ova_cluster',
      levels: 3, height: 4.2, crownWidthRatio: 0.45, radius: 0.38, taper: 0.72, flare: 0.45,
      showRoots: true, rootCount: 7, rootLength: 1.35, rootThickness: 1.1, rootArch: 0.6,
      branchCount: 5, gnarl: 0.3, leafScale: 1.15, leafDensity: 4,
      foliageType: 'alien_spore_bulbs', barkType: 'fibrous_redwood',
      tonalMode: 'voronoi_cracked',
      colorTrunk: '#291d18', colorLeafMain: '#f5f5f4', colorLeafTip: '#fef3c7', colorFlower: '#78350f', colorAccent: '#451a03',
      emissiveIntensity: 0.1, iridescenceAmount: 0.15, patternScale: 1.45, patternContrast: 0.9, wetnessGloss: 0.6
    }
  },
  {
    id: 'alien_cracked_ova_cobalt',
    name: 'Racimo Ova Cobalto Bioluminiscente (Cobalt Ova)',
    scientificName: 'Ovosphaera coerulea',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 2: Esferas bulbosas azul cobalto y violeta con fisuras celulares profundas sobre tallos negros brillantes.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'cracked_ova_cluster',
      levels: 4, height: 4.5, crownWidthRatio: 0.48, radius: 0.36, taper: 0.7, flare: 0.4,
      showRoots: true, rootCount: 6, rootLength: 1.25, rootThickness: 1.0, rootArch: 0.55,
      branchCount: 7, gnarl: 0.35, leafScale: 1.05, leafDensity: 5,
      foliageType: 'alien_spore_bulbs', barkType: 'smooth_ash',
      tonalMode: 'voronoi_cracked',
      colorTrunk: '#090d16', colorLeafMain: '#6366f1', colorLeafTip: '#93c5fd', colorFlower: '#38bdf8', colorAccent: '#020617',
      emissiveIntensity: 0.38, iridescenceAmount: 0.4, patternScale: 1.55, patternContrast: 0.92, wetnessGloss: 0.65
    }
  },
  {
    id: 'alien_star_caudex',
    name: 'Bulbo Tentacular con Flor Estrella (Star-Caudex)',
    scientificName: 'Astrophytum tentaculatum',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 2: Caudex basal abombado con látigos rastreros y tallo espinoso sinuoso rematado por una flor estrella carnosa de 4 puntas.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'star_flower_caudex',
      levels: 3, height: 5.2, crownWidthRatio: 0.42, radius: 0.42, taper: 0.65, flare: 0.55,
      showRoots: true, rootCount: 8, rootLength: 1.6, rootThickness: 1.15, rootArch: 0.5,
      branchCount: 5, gnarl: 0.35, leafScale: 1.2, leafDensity: 4,
      foliageType: 'succulent_rosette', barkType: 'cactus_ribs',
      tonalMode: 'natural_botanical',
      colorTrunk: '#334155', colorLeafMain: '#475569', colorLeafTip: '#eab308', colorFlower: '#facc15', colorAccent: '#991b1b',
      emissiveIntensity: 0.25, iridescenceAmount: 0.2, patternScale: 1.1, patternContrast: 0.6, wetnessGloss: 0.45
    }
  },
  {
    id: 'alien_azure_chimneys',
    name: 'Chimeneas Tubulares de Esporas Azules (Azure Spore Tubes)',
    scientificName: 'Siphonocladus cyanus',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 2 & 3: Colonia de tubos verticales acanalados azul eléctrico y turquesa coronados por anillos musgosos verde-lima.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'azure_spore_chimneys',
      levels: 3, height: 4.8, crownWidthRatio: 0.38, radius: 0.34, taper: 0.85, flare: 0.3,
      showRoots: false, rootCount: 5, rootLength: 1.0, rootThickness: 0.8, rootArch: 0.3,
      branchCount: 6, gnarl: 0.15, leafScale: 1.1, leafDensity: 5,
      foliageType: 'alien_pitcher_traps', barkType: 'cactus_ribs',
      tonalMode: 'bioluminescent_abyss',
      colorTrunk: '#0369a1', colorLeafMain: '#0284c7', colorLeafTip: '#38bdf8', colorFlower: '#a3e635', colorAccent: '#bef264',
      emissiveIntensity: 0.65, iridescenceAmount: 0.25, patternScale: 1.3, patternContrast: 0.65, wetnessGloss: 0.4
    }
  },
  {
    id: 'alien_sap_baobab',
    name: 'Baobab Xenomórfico de Savia Magmática (Blood-Sap Baobab)',
    scientificName: 'Adansonia pyrosap',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 1 & 3: Tronco paquicaule abombado con fisuras verticales de savia incandescente naranja y corona de rosetas suculentas.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'sap_fissure_baobab',
      levels: 3, height: 5.8, crownWidthRatio: 0.45, radius: 0.58, taper: 0.78, flare: 0.5,
      showRoots: true, rootCount: 7, rootLength: 1.4, rootThickness: 1.25, rootArch: 0.45,
      branchCount: 4, gnarl: 0.2, leafScale: 1.15, leafDensity: 4,
      foliageType: 'succulent_rosette', barkType: 'fissured',
      tonalMode: 'voronoi_cracked',
      colorTrunk: '#78716c', colorLeafMain: '#84cc16', colorLeafTip: '#d9f99d', colorFlower: '#f97316', colorAccent: '#ea580c',
      emissiveIntensity: 0.75, iridescenceAmount: 0.15, patternScale: 0.95, patternContrast: 0.78, wetnessGloss: 0.35
    }
  },
  {
    id: 'alien_spiky_sentinel',
    name: 'Centinela Maza Espinosa & Estrellas Aéreas (Spiky Mace Tree)',
    scientificName: 'Echinodendron stellaris',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 3: Tronco estriado curvo rematado por una maza esférica erizada de largas púas de obsidiana y esporas estelares flotantes.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'spiky_mace_sentinel',
      levels: 3, height: 6.4, crownWidthRatio: 0.4, radius: 0.44, taper: 0.6, flare: 0.65,
      showRoots: true, rootCount: 6, rootLength: 1.4, rootThickness: 1.1, rootArch: 0.5,
      branchCount: 3, gnarl: 0.3, leafScale: 1.15, leafDensity: 4,
      foliageType: 'alien_spore_bulbs', barkType: 'fibrous_redwood',
      tonalMode: 'iridescent_chitin',
      colorTrunk: '#312e81', colorLeafMain: '#1e1b4b', colorLeafTip: '#fef08a', colorFlower: '#f43f5e', colorAccent: '#a855f7',
      emissiveIntensity: 0.45, iridescenceAmount: 0.75, patternScale: 1.1, patternContrast: 0.65, wetnessGloss: 0.5
    }
  },
  {
    id: 'alien_crimson_gorgonian',
    name: 'Pilar de Coral Abisal Escarlata (Crimson Gorgonian)',
    scientificName: 'Corallium abyssalis',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 3: Columnas arrecifales tapizadas de cientos de pólipos tubulares carmesí, magenta y coral luminiscente.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'crimson_coral_plume',
      levels: 4, height: 6.0, crownWidthRatio: 0.38, radius: 0.38, taper: 0.75, flare: 0.4,
      showRoots: true, rootCount: 5, rootLength: 1.2, rootThickness: 1.0, rootArch: 0.35,
      branchCount: 4, gnarl: 0.25, leafScale: 1.1, leafDensity: 5,
      foliageType: 'alien_tentacle_coils', barkType: 'cactus_ribs',
      tonalMode: 'tri_tone_xenogradient',
      colorTrunk: '#4c0519', colorLeafMain: '#be123c', colorLeafTip: '#fb7185', colorFlower: '#fda4af', colorAccent: '#f43f5e',
      emissiveIntensity: 0.5, iridescenceAmount: 0.3, patternScale: 1.0, patternContrast: 0.6, wetnessGloss: 0.55
    }
  },
  {
    id: 'alien_biolum_crater',
    name: 'Domos Poro de Cráter Bioluminiscente (Bio-Crater Mounds)',
    scientificName: 'Crateropora viridis',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 3: Montículos celulares reticulados con venas carmesí y bocas de cráter que irradian bioluminiscencia verde neón.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'biolum_crater_mounds',
      levels: 3, height: 3.4, crownWidthRatio: 0.65, radius: 0.55, taper: 0.85, flare: 0.5,
      showRoots: false, rootCount: 4, rootLength: 1.0, rootThickness: 1.0, rootArch: 0.25,
      branchCount: 5, gnarl: 0.2, leafScale: 1.15, leafDensity: 4,
      foliageType: 'alien_spore_bulbs', barkType: 'pine_plates',
      tonalMode: 'voronoi_cracked',
      colorTrunk: '#0f172a', colorLeafMain: '#115e59', colorLeafTip: '#4ade80', colorFlower: '#22c55e', colorAccent: '#e11d48',
      emissiveIntensity: 0.95, iridescenceAmount: 0.25, patternScale: 1.3, patternContrast: 0.92, wetnessGloss: 0.5
    }
  },
  {
    id: 'alien_albino_palm',
    name: 'Palmera Albina de Cristal & Coral Púrpura (Xeno-Palm)',
    scientificName: 'Crystallopalma purpurea',
    category: 'Xenobotánica & Extraterrestres',
    description: 'Folio 2: Estípites marfil curvados desde un nudo radicular con frondas dorado-melocotón y cojines de coral violeta.',
    params: {
      engine: 'alien_xenobotany', alienArchetype: 'albino_crystal_palm',
      levels: 4, height: 6.2, crownWidthRatio: 0.48, radius: 0.3, taper: 0.72, flare: 0.45,
      showRoots: true, rootCount: 8, rootLength: 1.45, rootThickness: 0.95, rootArch: 0.65,
      branchCount: 4, gnarl: 0.3, leafScale: 1.25, leafDensity: 4,
      foliageType: 'fronds_pinnate', barkType: 'palm_rings',
      tonalMode: 'tri_tone_xenogradient',
      colorTrunk: '#f1f5f9', colorLeafMain: '#fcd34d', colorLeafTip: '#fef08a', colorFlower: '#a855f7', colorAccent: '#9333ea',
      emissiveIntensity: 0.3, iridescenceAmount: 0.35, patternScale: 1.0, patternContrast: 0.5, wetnessGloss: 0.35
    }
  },
];
