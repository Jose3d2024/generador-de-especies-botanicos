import { SpeciesPreset } from '../../types/botany';

export const ORNAMENTALES_PALMERAS_PRESETS: SpeciesPreset[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 3. ORNAMENTALES & EN FLORACIÓN (SAKURA, MAGNOLIA, JACARANDA, GLICINIA, ACEBO)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'sakura_yoshino',
    name: 'Cerezo en Flor (Yoshino Sakura)',
    scientificName: 'Prunus × yedoensis',
    category: 'Ornamentales & Floración',
    description: 'Corteza pardo-grisácea con lenticelas horizontales y copa amplia en nube de flores rosado pálido a blanco.',
    params: {
      engine: 'sympodial', crownShape: 'umbrella',
      levels: 4, height: 5.4, trunkClearHeight: 0.26, crownWidthRatio: 0.64, radius: 0.36, taper: 0.68, flare: 0.40,
      angle: 48, decay: 0.78, noise: 0.34, gravity: -0.06, apicalDominance: 0.38, gnarl: 0.32, branchCount: 3, trunkSplitHeight: 0.28,
      foliageType: 'blossom_clusters', barkType: 'birch_lenticels',
      leafScale: 1.0, leafDensity: 6, petalOpenness: 0.84,
      colorTrunk: '#4d3838', colorLeafMain: '#f9a8d4', colorLeafTip: '#ffffff', colorFlower: '#fce7f3'
    }
  },
  {
    id: 'magnolia_soulangeana',
    name: 'Magnolia Imperial (Saucer Magnolia)',
    scientificName: 'Magnolia × soulangeana',
    category: 'Ornamentales & Floración',
    description: 'Ramas esculturales grises con grandes flores cáliz 3D blanco-nacaradas teñidas de rosa púrpura en la base.',
    params: {
      engine: 'sympodial', crownShape: 'hemispherical',
      levels: 4, height: 4.8, trunkClearHeight: 0.20, crownWidthRatio: 0.58, radius: 0.34, taper: 0.68, flare: 0.36,
      angle: 46, decay: 0.76, noise: 0.28, gravity: 0.12, apicalDominance: 0.36, gnarl: 0.24, branchCount: 3, trunkSplitHeight: 0.22,
      foliageType: 'blossom_clusters', barkType: 'smooth_ash',
      leafScale: 1.12, leafDensity: 5, petalOpenness: 0.65,
      colorTrunk: '#6e655e', colorLeafMain: '#2d6a32', colorLeafTip: '#fdf2f8', colorFlower: '#f472b6'
    }
  },
  {
    id: 'jacaranda_mimosifolia',
    name: 'Jacarandá Violeta (Blue Jacaranda)',
    scientificName: 'Jacaranda mimosifolia',
    category: 'Ornamentales & Floración',
    description: 'Copa ancha aparasolada sobre corteza gris pálida fina, cubierta de densas panículas tubulares azul-violeta.',
    params: {
      engine: 'sympodial', crownShape: 'umbrella',
      levels: 4, height: 7.4, trunkClearHeight: 0.32, crownWidthRatio: 0.66, radius: 0.38, taper: 0.68, flare: 0.40,
      angle: 48, decay: 0.78, noise: 0.30, gravity: 0.08, apicalDominance: 0.42, gnarl: 0.28, branchCount: 3, trunkSplitHeight: 0.34,
      foliageType: 'blossom_clusters', barkType: 'smooth_ash',
      leafScale: 1.04, leafDensity: 6, petalOpenness: 0.78,
      colorTrunk: '#78716a', colorLeafMain: '#6d28d9', colorLeafTip: '#c4b5fd', colorFlower: '#8b5cf6'
    }
  },
  {
    id: 'wisteria_sinensis',
    name: 'Glicinia en Cascada (Chinese Wisteria)',
    scientificName: 'Wisteria sinensis',
    category: 'Ornamentales & Floración',
    description: 'Liana arborescente de tronco retorcido y largos racimos péndulos en cascadas malva y lavanda.',
    params: {
      engine: 'weeping', crownShape: 'umbrella',
      levels: 4, height: 4.2, trunkClearHeight: 0.32, crownWidthRatio: 0.62, radius: 0.32, taper: 0.68, flare: 0.44,
      angle: 48, decay: 0.80, noise: 0.38, gravity: -0.48, apicalDominance: 0.32, gnarl: 0.62, branchCount: 3,
      foliageType: 'weeping_strands', barkType: 'fissured',
      leafScale: 1.0, leafDensity: 5,
      colorTrunk: '#5c4b3d', colorLeafMain: '#7c3aed', colorLeafTip: '#e9d5ff', colorFlower: '#c084fc'
    }
  },
  {
    id: 'holly_european',
    name: 'Acebo Real con Bayas (European Holly)',
    scientificName: 'Ilex aquifolium',
    category: 'Ornamentales & Floración',
    description: 'Follaje verde oscuro lustroso acompañado de racimos densos de bayas rojas brillantes.',
    params: {
      engine: 'shrub', crownShape: 'conical',
      levels: 4, height: 3.8, trunkClearHeight: 0.10, crownWidthRatio: 0.48, radius: 0.28, taper: 0.68, flare: 0.35,
      angle: 38, decay: 0.74, noise: 0.22, gravity: 0.12, gnarl: 0.2, branchCount: 4,
      foliageType: 'berry_clusters', barkType: 'smooth_ash',
      leafScale: 0.92, leafDensity: 5,
      colorTrunk: '#473c33', colorLeafMain: '#14532d', colorLeafTip: '#22c55e', colorFlower: '#dc2626'
    }
  },
  {
    id: 'paulownia_imperial',
    name: 'Paulownia Imperial Violeta (Empress Tree)',
    scientificName: 'Paulownia tomentosa',
    category: 'Ornamentales & Floración',
    description: 'Árbol ornamental asiático de copa amplia coronada por grandes panículas verticales color lila.',
    params: {
      engine: 'sympodial', crownShape: 'spherical',
      levels: 4, height: 7.4, trunkClearHeight: 0.30, crownWidthRatio: 0.68, radius: 0.34, taper: 0.60, flare: 0.38, rootCount: 5,
      angle: 48, decay: 0.74, noise: 0.22, gravity: 0.06, apicalDominance: 0.42, gnarl: 0.20, branchCount: 3, trunkSplitHeight: 0.32,
      foliageType: 'blossom_clusters', barkType: 'smooth_ash',
      leafScale: 1.05, leafDensity: 5, petalOpenness: 0.72,
      colorTrunk: '#6b6259', colorLeafMain: '#4d7c2c', colorLeafTip: '#a78bfa', colorFlower: '#c084fc'
    }
  },
  {
    id: 'albizia_silk_tree',
    name: 'Árbol de la Seda Rosa (Persian Silk Tree)',
    scientificName: 'Albizia julibrissin',
    category: 'Ornamentales & Floración',
    description: 'Copa ligera aparasolada cubierta de flores sedosas en pompón rosa y blanco.',
    params: {
      engine: 'sympodial', crownShape: 'umbrella',
      levels: 4, height: 5.4, trunkClearHeight: 0.32, crownWidthRatio: 0.80, radius: 0.24, taper: 0.62, flare: 0.32, rootCount: 5,
      angle: 58, decay: 0.76, noise: 0.28, gravity: 0.02, apicalDominance: 0.25, gnarl: 0.22, branchCount: 3, trunkSplitHeight: 0.30,
      foliageType: 'blossom_clusters', barkType: 'smooth_ash',
      leafScale: 0.92, leafDensity: 5, petalOpenness: 0.85,
      colorTrunk: '#75685b', colorLeafMain: '#4a7a2c', colorLeafTip: '#f9a8d4', colorFlower: '#f472b6'
    }
  },
  {
    id: 'oleander_mediterranean',
    name: 'Adelfa Mediterránea en Flor (Oleander)',
    scientificName: 'Nerium oleander',
    category: 'Ornamentales & Floración',
    description: 'Arbusto mediterráneo de hojas lanceoladas verde oscuro con racimos florales rosa vivo.',
    params: {
      engine: 'shrub', crownShape: 'spherical',
      levels: 4, height: 3.4, trunkClearHeight: 0.14, crownWidthRatio: 0.65, radius: 0.16, taper: 0.68, flare: 0.2, showRoots: false,
      angle: 42, decay: 0.76, noise: 0.24, gravity: 0.08, gnarl: 0.16, branchCount: 5,
      foliageType: 'blossom_clusters', barkType: 'smooth_ash',
      leafScale: 0.88, leafDensity: 5, petalOpenness: 0.78,
      colorTrunk: '#665b4f', colorLeafMain: '#2d5a27', colorLeafTip: '#f472b6', colorFlower: '#ec4899'
    }
  },
  {
    id: 'illawarra_flame_tree',
    name: 'Árbol de Fuego Australiano (Illawarra Flame)',
    scientificName: 'Brachychiton acerifolius',
    category: 'Ornamentales & Floración',
    description: 'Árbol australiano espectacular cubierto de racimos florales rojo coral intenso.',
    params: {
      engine: 'sympodial', crownShape: 'spherical',
      levels: 4, height: 7.2, trunkClearHeight: 0.26, crownWidthRatio: 0.56, radius: 0.34, taper: 0.58, flare: 0.4, rootCount: 5,
      angle: 45, decay: 0.74, noise: 0.20, gravity: 0.04, apicalDominance: 0.52, gnarl: 0.18, branchCount: 3, trunkSplitHeight: 0.30,
      foliageType: 'blossom_clusters', barkType: 'fissured',
      leafScale: 1.0, leafDensity: 5, petalOpenness: 0.80,
      colorTrunk: '#52443a', colorLeafMain: '#3f6212', colorLeafTip: '#ef4444', colorFlower: '#dc2626'
    }
  },
  {
    id: 'horse_chestnut_bloom',
    name: 'Castaño de Indias en Flor (Horse Chestnut)',
    scientificName: 'Aesculus hippocastanum',
    category: 'Ornamentales & Floración',
    description: 'Árbol monumental de parque con copa densa y candelabros florales blanco-crema.',
    params: {
      engine: 'sympodial', crownShape: 'spherical',
      levels: 4, height: 8.6, trunkClearHeight: 0.22, crownWidthRatio: 0.64, radius: 0.42, taper: 0.58, flare: 0.45, rootCount: 6,
      angle: 48, decay: 0.74, noise: 0.22, gravity: 0.04, apicalDominance: 0.48, gnarl: 0.2, branchCount: 3, trunkSplitHeight: 0.26,
      foliageType: 'blossom_clusters', barkType: 'fissured',
      leafScale: 1.02, leafDensity: 5, petalOpenness: 0.75,
      colorTrunk: '#4d4137', colorLeafMain: '#365e1e', colorLeafTip: '#fef9c3', colorFlower: '#ffffff'
    }
  },
  {
    id: 'lavender_mediterranean_bush',
    name: 'Lavanda Gigante en Flor (Spanish Lavender)',
    scientificName: 'Lavandula stoechas',
    category: 'Ornamentales & Floración',
    description: 'Mata aromática gris-plateada rematada por espigas florales púrpura intenso.',
    params: {
      engine: 'shrub', crownShape: 'spherical',
      levels: 3, height: 1.6, trunkClearHeight: 0.08, crownWidthRatio: 0.82, radius: 0.12, taper: 0.70, flare: 0.15, showRoots: false,
      angle: 40, decay: 0.76, noise: 0.16, gravity: 0.12, gnarl: 0.12, branchCount: 6,
      foliageType: 'blossom_clusters', barkType: 'smooth_ash',
      leafScale: 0.78, leafDensity: 5, petalOpenness: 0.68,
      colorTrunk: '#78716c', colorLeafMain: '#849689', colorLeafTip: '#a855f7', colorFlower: '#9333ea'
    }
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. PALMERAS, MUSÁCEAS, BAMBÚES & HELECHOS ARBÓREOS
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'banyan_strangler_centenary',
    name: 'Baniano Centenario de Raíces Aéreas',
    scientificName: 'Ficus benghalensis',
    category: 'Palmeras & Tropicales',
    description:
      'Higuera estranguladora monumental con fuste ancho, ramas maestras horizontales abiertas, cortinas de raíces aéreas colgantes y corteza gris ceniza con liquen.',
    params: {
      engine: 'sympodial',
      crownShape: 'umbrella',
      levels: 4,
      height: 13.8,
      trunkClearHeight: 0.24,
      trunkSplitHeight: 0.24,
      trunkSplitCount: 4,
      crownWidthRatio: 0.72,
      radius: 0.54,
      taper: 0.58,
      flare: 0.52,
      angle: 60,
      decay: 0.76,
      noise: 0.34,
      gravity: -0.14,
      apicalDominance: 0.34,
      gnarl: 0.38,
      branchCount: 4,
      foliageType: 'broadleaf_ovate',
      barkType: 'smooth_ash',
      leafScale: 0.92,
      leafDensity: 7,
      leafWidthRatio: 0.72,
      leafBend: 0.24,
      colorTrunk: '#7d7770',
      colorLeafMain: '#2d4c24',
      colorLeafTip: '#84a938',
      colorFlower: '#a3e635',
      patternScale: 1.35,
      rootCount: 11,
      rootLength: 0.72,
      rootThickness: 1.15,
      groveSim: {
        enabled: true,
        instancedTwigsEnabled: true,
        twigLeafCount: 20,
        twigPhyllotaxis: 'alternate',
        twigScale: 1.05,
        onlyOnTips: false,
        favorBright: 0.35,
        dropWeak: 0.16,
        keepDeadShadedTwigs: true,
        bendByWeight: 0.42,
        shootUpwardLift: 0.22,
      },
      aging: {
        enabled: true,
        level: 0.72,
        brokenBranchesRatio: 0.30,
        knotsDensity: 0.50,
        barkDeterioration: 0.45,
        deadwoodTips: 0.18,
        adventitiousRoots: 0.95,
      },
    },
  },
  {
    id: 'palm_coconut',
    name: 'Cocotero Tropical (Coconut Palm)',
    scientificName: 'Cocos nucifera',
    category: 'Palmeras & Tropicales',
    description: 'Estípite anillado curvado por los vientos alisios con corona de frondas pinnadas arqueadas.',
    params: {
      engine: 'palm', crownShape: 'umbrella',
      levels: 4, height: 11.5, radius: 0.24, taper: 0.54, flare: 0.45, showRoots: false,
      angle: 50, decay: 0.86, noise: 0.42, gravity: -0.25, gnarl: 0.32,
      foliageType: 'fronds_pinnate', barkType: 'palm_rings',
      leafScale: 1.75, leafDensity: 4, leafBend: 0.55,
      colorTrunk: '#8c8378', colorLeafMain: '#2f5e1e', colorLeafTip: '#84a938', colorFlower: '#713f12'
    }
  },
  {
    id: 'palm_date',
    name: 'Palmera Datilera (Canary Date Palm)',
    scientificName: 'Phoenix dactylifera',
    category: 'Palmeras & Tropicales',
    description: 'Estípite robusto y erguido en piña romboidal con largos pedúnculos colgantes de dátiles dorados y gran corona plumosa.',
    params: {
      engine: 'palm', crownShape: 'spherical',
      levels: 4, height: 9.4, radius: 0.40, taper: 0.88, flare: 0.42, showRoots: false,
      angle: 42, decay: 0.88, noise: 0.12, gravity: -0.15, gnarl: 0.1,
      foliageType: 'fronds_pinnate', barkType: 'palm_ringed_bark',
      leafScale: 1.75, leafDensity: 5, leafBend: 0.45,
      colorTrunk: '#78624d', colorLeafMain: '#3a661b', colorLeafTip: '#84cc16', colorFlower: '#f5b81a'
    }
  },
  {
    id: 'palm_washingtonia',
    name: 'Palmera de Abanico (Mexican Fan Palm)',
    scientificName: 'Washingtonia robusta',
    category: 'Palmeras & Tropicales',
    description: 'Estípite alto y esbelto con enagua de abanicos secos marrones y frondas costapalmadas plisadas en acordeón.',
    params: {
      engine: 'palm', crownShape: 'spherical',
      levels: 4, height: 9.8, radius: 0.25, taper: 0.72, flare: 0.36, showRoots: false,
      angle: 45, decay: 0.88, noise: 0.18, gravity: -0.12, gnarl: 0.14,
      foliageType: 'fronds_palmate', barkType: 'palm_ringed_bark',
      leafScale: 1.55, leafDensity: 5, leafBend: 0.38,
      colorTrunk: '#7d7266', colorLeafMain: '#2d6b24', colorLeafTip: '#86efac', colorFlower: '#9c794c'
    }
  },
  {
    id: 'palm_mountain_cabbage',
    name: 'Árbol Col de Montaña (Mountain Cabbage)',
    scientificName: 'Cordyline indivisa',
    category: 'Palmeras & Tropicales',
    description: 'Mata multi-tallo esbelta con rosetas densas de hojas ensiformes verdes y falda colgante de hojas secas pajizas.',
    params: {
      engine: 'palm', crownShape: 'spherical',
      levels: 3, height: 4.8, radius: 0.14, taper: 0.68, flare: 0.25, showRoots: false,
      angle: 35, decay: 0.85, noise: 0.35, gravity: -0.15, gnarl: 0.2,
      foliageType: 'fronds_pinnate', barkType: 'palm_ringed_bark',
      leafScale: 1.05, leafDensity: 5, leafBend: 0.45,
      colorTrunk: '#7d634a', colorLeafMain: '#4d7320', colorLeafTip: '#9ac43b', colorFlower: '#b59867'
    }
  },
  {
    id: 'palm_fan_blossom',
    name: 'Palmera de Abanico Coral (Pritchardia)',
    scientificName: 'Pritchardia pacifica',
    category: 'Palmeras & Tropicales',
    description: 'Estípite alto y esbelto coronado por abanicos palmados abiertos con inflorescencias coral-rosadas entre los pecíolos.',
    params: {
      engine: 'palm', crownShape: 'spherical',
      levels: 4, height: 9.2, radius: 0.22, taper: 0.62, flare: 0.3, showRoots: false,
      angle: 45, decay: 0.88, noise: 0.18, gravity: -0.1, gnarl: 0.12,
      foliageType: 'fronds_palmate', barkType: 'palm_ringed_bark',
      leafScale: 1.6, leafDensity: 5, leafBend: 0.4,
      colorTrunk: '#8a8076', colorLeafMain: '#2e6b24', colorLeafTip: '#7db83d', colorFlower: '#e87c72'
    }
  },
  {
    id: 'palm_queen',
    name: 'Palmera Reina (Queen Palm)',
    scientificName: 'Syagrus romanzoffiana',
    category: 'Palmeras & Tropicales',
    description: 'Estípite gris anillado elegante con corona abierta de frondas largas arqueadas y hojas inferiores secas colgantes.',
    params: {
      engine: 'palm', crownShape: 'umbrella',
      levels: 4, height: 10.2, radius: 0.23, taper: 0.60, flare: 0.32, showRoots: false,
      angle: 50, decay: 0.88, noise: 0.30, gravity: -0.2, gnarl: 0.18,
      foliageType: 'fronds_pinnate', barkType: 'palm_ringed_bark',
      leafScale: 1.7, leafDensity: 4, leafBend: 0.5,
      colorTrunk: '#918980', colorLeafMain: '#3b7021', colorLeafTip: '#84cc16', colorFlower: '#9e8356'
    }
  },
  {
    id: 'palm_pygmy_date',
    name: 'Palmera Datilera Enana (Pygmy Date)',
    scientificName: 'Phoenix roebelenii',
    category: 'Palmeras & Tropicales',
    description: 'Palmera compacta de tronco rugoso y oscuro con corona erguida de frondas pinnadas finas y plumosas.',
    params: {
      engine: 'palm', crownShape: 'spherical',
      levels: 3, height: 3.1, radius: 0.16, taper: 0.78, flare: 0.25, showRoots: false,
      angle: 40, decay: 0.85, noise: 0.42, gravity: -0.1, gnarl: 0.25,
      foliageType: 'fronds_pinnate', barkType: 'palm_ringed_bark',
      leafScale: 1.1, leafDensity: 5, leafBend: 0.35,
      colorTrunk: '#594533', colorLeafMain: '#3d6e1e', colorLeafTip: '#8ec738', colorFlower: '#9e8356'
    }
  },
  {
    id: 'banana_musa',
    name: 'Bananero Tropical (Cavendish Banana)',
    scientificName: 'Musa acuminata',
    category: 'Palmeras & Tropicales',
    description: 'Pseudotallo herbáceo verde con corona radial de grandes hojas musáceas acanaladas y nervadas.',
    params: {
      engine: 'palm', crownShape: 'umbrella',
      levels: 3, height: 3.4, radius: 0.24, taper: 0.86, flare: 0.3, showRoots: false,
      angle: 42, decay: 0.86, noise: 0.08, gravity: -0.18, gnarl: 0.05,
      foliageType: 'paddle_banana', barkType: 'bamboo_culm',
      leafScale: 1.75, leafDensity: 4, leafBend: 0.48,
      colorTrunk: '#3f6212', colorLeafMain: '#16a34a', colorLeafTip: '#86efac', colorFlower: '#9f1239'
    }
  },
  {
    id: 'bamboo_moso',
    name: 'Bambú Gigante Moso (Moso Bamboo)',
    scientificName: 'Phyllostachys edulis',
    category: 'Palmeras & Tropicales',
    description: 'Bosquete de cañas altas segmentadas con anillos nodales prominentes verde-oliva y penachos de hojas lanceoladas.',
    params: {
      engine: 'bamboo', crownShape: 'cylindrical',
      levels: 4, height: 9.2, radius: 0.13, taper: 0.90, flare: 0.14, showRoots: false,
      angle: 35, decay: 0.85, noise: 0.14, gravity: -0.1, gnarl: 0.1,
      foliageType: 'bamboo_lance', barkType: 'bamboo_culm',
      leafScale: 1.25, leafDensity: 5,
      colorTrunk: '#6a8e32', colorLeafMain: '#366e22', colorLeafTip: '#bef264', colorFlower: '#ecfccb'
    }
  },
  {
    id: 'fern_cyathea',
    name: 'Helecho Arbóreo (Australian Tree Fern)',
    scientificName: 'Cyathea cooperi',
    category: 'Palmeras & Tropicales',
    description: 'Roseta prehistórica de frondas bipinnadas finamente divididas emergiendo de un cáudice fibroso.',
    params: {
      engine: 'palm', crownShape: 'umbrella',
      levels: 3, height: 2.8, radius: 0.22, taper: 0.88, flare: 0.35, showRoots: false,
      angle: 52, decay: 0.85, noise: 0.08, gravity: -0.25, gnarl: 0.06,
      foliageType: 'fronds_fern', barkType: 'fibrous_redwood',
      leafScale: 1.65, leafDensity: 5, leafBend: 0.5,
      colorTrunk: '#452719', colorLeafMain: '#15803d', colorLeafTip: '#a3e635', colorFlower: '#65a30d'
    }
  },
  {
    id: 'dragon_tree_socotra',
    name: 'Árbol Drago de Socotra (Dragon Blood Tree)',
    scientificName: 'Dracaena cinnabari',
    category: 'Palmeras & Tropicales',
    description: 'Copa densa en paraguas invertido (habitus dracoide) por bifurcación dicotómica y penachos rígidos verde-glauco; savia roja carmesí.',
    params: {
      engine: 'sympodial', crownShape: 'umbrella',
      levels: 5, height: 6.2, trunkClearHeight: 0.44, crownWidthRatio: 0.92, radius: 0.46, taper: 0.62, flare: 0.45, rootCount: 6,
      angle: 48, decay: 0.76, noise: 0.16, gravity: 0.24, apicalDominance: 0.16, gnarl: 0.18, branchCount: 3, trunkSplitHeight: 0.42,
      foliageType: 'succulent_rosette', barkType: 'smooth_ash',
      leafScale: 1.05, leafDensity: 5,
      colorTrunk: '#82786e', colorLeafMain: '#3d5e3a', colorLeafTip: '#84a97c', colorFlower: '#fde047'
    }
  },
  {
    id: 'pandanus_screw_pine',
    name: 'Pandanus de Zancos (Screw Pine)',
    scientificName: 'Pandanus tectorius',
    category: 'Palmeras & Tropicales',
    description: 'Árbol costero tropical apoyado en zancos aéreos con ramas bifurcadas y penachos de hojas en espiral.',
    params: {
      engine: 'sympodial', crownShape: 'umbrella',
      levels: 3, height: 4.6, trunkClearHeight: 0.34, crownWidthRatio: 0.76, radius: 0.24, taper: 0.72, flare: 0.85, rootCount: 8, rootArch: 0.85,
      angle: 50, decay: 0.78, noise: 0.28, gravity: 0.12, apicalDominance: 0.25, gnarl: 0.25, branchCount: 3, trunkSplitHeight: 0.36,
      foliageType: 'succulent_rosette', barkType: 'palm_ringed_bark',
      leafScale: 1.15, leafDensity: 5,
      colorTrunk: '#736252', colorLeafMain: '#2d6a22', colorLeafTip: '#84cc16', colorFlower: '#f59e0b'
    }
  },
  {
    id: 'papaya_tropical',
    name: 'Papayo Tropical (Tropical Papaya)',
    scientificName: 'Carica papaya',
    category: 'Palmeras & Tropicales',
    description: 'Estípite hueco anillado coronado por grandes hojas palmeadas y racimo compacto bajo la copa.',
    params: {
      engine: 'palm', crownShape: 'umbrella',
      levels: 3, height: 4.5, radius: 0.18, taper: 0.65, flare: 0.3, showRoots: false,
      angle: 45, decay: 0.85, noise: 0.12, gravity: -0.1, gnarl: 0.08,
      foliageType: 'fronds_palmate', barkType: 'palm_ringed_bark',
      leafScale: 1.45, leafDensity: 4, leafBend: 0.45,
      colorTrunk: '#807a68', colorLeafMain: '#4d8c22', colorLeafTip: '#a3e635', colorFlower: '#65a30d'
    }
  },
];
