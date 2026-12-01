import { SpeciesPreset } from '../../types/botany';

export const MOSS_AQUATIC_PRESETS: SpeciesPreset[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // 7. MUSGOS, LÍQUENES & HONGOS SOBRE ROCA 3D (MICRO-NATURALEZA DEL BOSQUE)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'moss_amanita_boulder',
    name: 'Colonia Amanita muscaria sobre Roca Musgosa',
    scientificName: 'Amanita muscaria & Bryophyta',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Roca natural del bosque tapizada de cojines de musgo esmeralda con una colonia de setas rojas con motas blancas 3D, anillo y laminillas.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'amanita_muscaria_moss',
      rockScale: 1.05, rockRoughness: 0.68, mossCoverage: 0.85,
      height: 2.2, radius: 0.45, showRoots: false,
      branchCount: 6, leafScale: 1.15, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#57534e', colorLeafMain: '#2d6a4f', colorLeafTip: '#dc2626', colorFlower: '#fef3c7', colorAccent: '#ef4444',
      emissiveIntensity: 0.12, wetnessGloss: 0.45
    }
  },
  {
    id: 'moss_velvet_sporophytes',
    name: 'Musgo Terciopelo & Cápsulas de Esporofitos sobre Roca',
    scientificName: 'Bryum capillare',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Porción de roca granítica cubierta de almohadillas botroidales de musgo terciopelo y decenas de tallos esporofitos con cápsulas de esporas.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'velvet_moss_sporophytes',
      rockScale: 1.0, rockRoughness: 0.62, mossCoverage: 0.92,
      height: 1.8, radius: 0.42, showRoots: false,
      branchCount: 7, leafScale: 1.1, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#64748b', colorLeafMain: '#15803d', colorLeafTip: '#84cc16', colorFlower: '#d97706', colorAccent: '#bef264',
      emissiveIntensity: 0.15, wetnessGloss: 0.35
    }
  },
  {
    id: 'moss_biolum_mycena',
    name: 'Colonia Bioluminiscente Mycena sobre Roca Húmeda',
    scientificName: 'Mycena chlorophos',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Pequeñas setas translúcidas de bosque subtropical que brillan en verde-cian neón sobre una roca basáltica cubierta de musgo.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'biolum_mycena_colony',
      rockScale: 1.05, rockRoughness: 0.72, mossCoverage: 0.80,
      height: 2.1, radius: 0.45, showRoots: false,
      branchCount: 8, leafScale: 1.15, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'bioluminescent_abyss',
      colorTrunk: '#334155', colorLeafMain: '#115e59', colorLeafTip: '#2dd4bf', colorFlower: '#4ade80', colorAccent: '#00f5d4',
      emissiveIntensity: 0.92, wetnessGloss: 0.75
    }
  },
  {
    id: 'moss_turkey_tail_rock',
    name: 'Hongos Cola de Pavo en Repisa & Musgo (Trametes)',
    scientificName: 'Trametes versicolor',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Abanicos concéntricos escalonados en bandas caoba, ocre y marfil brotando en terrazas sobre una roca musgosa.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'turkey_tail_bracket',
      rockScale: 1.1, rockRoughness: 0.75, mossCoverage: 0.76,
      height: 2.0, radius: 0.48, showRoots: false,
      branchCount: 6, leafScale: 1.2, leafDensity: 4,
      barkType: 'pine_plates', tonalMode: 'striated_banded',
      colorTrunk: '#52525b', colorLeafMain: '#3f6212', colorLeafTip: '#b45309', colorFlower: '#fef3c7', colorAccent: '#f59e0b',
      emissiveIntensity: 0.1, patternScale: 1.35, patternContrast: 0.75, wetnessGloss: 0.3
    }
  },
  {
    id: 'moss_golden_enoki',
    name: 'Ramillete Enoki Dorado Silvestre sobre Roca',
    scientificName: 'Flammulina velutipes',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Denso ramillete de setas de aguja de invierno con tallos largos curvados y sombreros acaramelados húmedos.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'golden_enoki_cluster',
      rockScale: 1.0, rockRoughness: 0.60, mossCoverage: 0.82,
      height: 2.2, radius: 0.42, showRoots: false,
      branchCount: 7, leafScale: 1.15, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'translucent_jelly',
      colorTrunk: '#57534e', colorLeafMain: '#365314', colorLeafTip: '#f59e0b', colorFlower: '#fef08a', colorAccent: '#fbbf24',
      emissiveIntensity: 0.28, wetnessGloss: 0.82
    }
  },
  {
    id: 'moss_pixie_cup_lichen',
    name: 'Liquen Trompeta de Hadas & Briófitos (Cladonia)',
    scientificName: 'Cladonia pyxidata & C. cristatella',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Cálices liquénicos verde-menta con coronas escarlata («Soldados Británicos») creciendo junto al musgo sobre roca.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'pixie_cup_lichen',
      rockScale: 1.0, rockRoughness: 0.68, mossCoverage: 0.88,
      height: 1.9, radius: 0.44, showRoots: false,
      branchCount: 7, leafScale: 1.2, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#64748b', colorLeafMain: '#4d7c0f', colorLeafTip: '#a7f3d0', colorFlower: '#ef4444', colorAccent: '#f43f5e',
      emissiveIntensity: 0.18, wetnessGloss: 0.25
    }
  },
  {
    id: 'moss_morel_sponge',
    name: 'Colmenillas del Bosque sobre Roca Musgosa (Morchella)',
    scientificName: 'Morchella esculenta',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Hongos colmenilla con sombreros cónicos alveolados en panal y pies huecos color crema emergiendo del musgo.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'morel_sponge_moss',
      rockScale: 1.05, rockRoughness: 0.65, mossCoverage: 0.80,
      height: 2.1, radius: 0.44, showRoots: false,
      branchCount: 5, leafScale: 1.2, leafDensity: 4,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#57534e', colorLeafMain: '#2d6a4f', colorLeafTip: '#92400e', colorFlower: '#fef3c7', colorAccent: '#b45309',
      emissiveIntensity: 0.1, wetnessGloss: 0.35
    }
  },
  {
    id: 'moss_coral_ramaria',
    name: 'Hongo Coral Dorado & Musgo (Ramaria aurea)',
    scientificName: 'Ramaria aurea',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Colonias ramificadas de hongos coralinos en tonos azafrán, salmón y oro sobre un bloque de roca tapizado de musgo.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'coral_fungus_ramaria',
      rockScale: 1.05, rockRoughness: 0.64, mossCoverage: 0.84,
      height: 2.0, radius: 0.44, showRoots: false,
      branchCount: 6, leafScale: 1.15, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#52525b', colorLeafMain: '#166534', colorLeafTip: '#fb923c', colorFlower: '#fde047', colorAccent: '#f97316',
      emissiveIntensity: 0.22, wetnessGloss: 0.45
    }
  },
  {
    id: 'moss_chanterelle_golden',
    name: 'Rebozuelos Dorados / Cantarelas sobre Roca (Cantharellus)',
    scientificName: 'Cantharellus cibarius',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Setas infundibuliformes en forma de trompeta ondulada color oro intenso con pliegues laminares decurrentes.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'chanterelle_golden_moss',
      rockScale: 1.05, rockRoughness: 0.66, mossCoverage: 0.85,
      height: 2.0, radius: 0.45, showRoots: false,
      branchCount: 6, leafScale: 1.2, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#57534e', colorLeafMain: '#15803d', colorLeafTip: '#f59e0b', colorFlower: '#fde047', colorAccent: '#fbbf24',
      emissiveIntensity: 0.16, wetnessGloss: 0.4
    }
  },
  {
    id: 'moss_star_polytrichum',
    name: 'Musgo Estrellado Gigante (Polytrichum commune)',
    scientificName: 'Polytrichum commune',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Densa colonia de gametofitos estrellados en rosetas de agujas verdes con cápsulas esporofíticas doradas.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'star_moss_polytrichum',
      rockScale: 1.0, rockRoughness: 0.60, mossCoverage: 0.94,
      height: 1.8, radius: 0.42, showRoots: false,
      branchCount: 8, leafScale: 1.15, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#475569', colorLeafMain: '#14532d', colorLeafTip: '#4ade80', colorFlower: '#facc15', colorAccent: '#84cc16',
      emissiveIntensity: 0.14, wetnessGloss: 0.35
    }
  },
  {
    id: 'moss_sphagnum_pillow',
    name: 'Cojín de Musgo Sphagnum Esmeralda & Rubí',
    scientificName: 'Sphagnum magellanicum',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Almohadilla botroidal húmeda de musgo de turbera con transición cromática entre verde lima, ámbar y carmesí.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'sphagnum_bog_pillow',
      rockScale: 1.05, rockRoughness: 0.58, mossCoverage: 0.96,
      height: 1.8, radius: 0.44, showRoots: false,
      branchCount: 7, leafScale: 1.2, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#44403c', colorLeafMain: '#65a30d', colorLeafTip: '#e11d48', colorFlower: '#fde047', colorAccent: '#fb7185',
      emissiveIntensity: 0.18, wetnessGloss: 0.65
    }
  },
  {
    id: 'moss_puffball_birdsnest',
    name: 'Bejines Perlados & Hongos Nido de Pájaro sobre Roca',
    scientificName: 'Lycoperdon perlatum & Cyathus striatus',
    category: 'Musgos, Líquenes & Hongos (Roca 3D)',
    description: 'Bejines piriformes cubiertos de aguijones perlados con ostiolo apical junto a pequeños cuencos fúngicos con peridiolos.',
    params: {
      engine: 'moss_fungi_rock', mossFungiArchetype: 'puffball_birds_nest',
      rockScale: 1.05, rockRoughness: 0.68, mossCoverage: 0.82,
      height: 1.9, radius: 0.44, showRoots: false,
      branchCount: 7, leafScale: 1.15, leafDensity: 5,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#57534e', colorLeafMain: '#365314', colorLeafTip: '#f5f5f4', colorFlower: '#d6d3d1', colorAccent: '#a8a29e',
      emissiveIntensity: 0.1, wetnessGloss: 0.3
    }
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. MUNDO ACUÁTICO (CORALES, ESPONJAS, ANÉMONAS, KELP & ALGAS MARINAS)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'aquatic_staghorn_coral',
    name: 'Coral Cuerno de Ciervo Terracota (Staghorn Acropora)',
    scientificName: 'Acropora cervicornis',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Colonia arborescente de coral cuerno de ciervo terracota-naranja con puntas claras sobre roca arrecifal.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'staghorn_acropora',
      rockScale: 1.0, height: 3.6, radius: 0.32, showRoots: false,
      branchCount: 5, leafScale: 1.15, leafDensity: 5, gnarl: 0.22,
      barkType: 'cactus_ribs', tonalMode: 'natural_botanical',
      colorTrunk: '#7c2d12', colorLeafMain: '#c2410c', colorLeafTip: '#fdba74', colorFlower: '#ffedd5', colorAccent: '#fb923c',
      emissiveIntensity: 0.12, wetnessGloss: 0.45
    }
  },
  {
    id: 'aquatic_brain_coral',
    name: 'Coral Cerebro Ámbar & Esmeralda (Brain Coral)',
    scientificName: 'Diploria labyrinthiformis',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Domos calcáreos laberínticos esculpidos con surcos verdes profundos y crestas naranja-ocre sobre roca marina.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'brain_coral_boulder',
      rockScale: 1.15, height: 2.8, radius: 0.42, showRoots: false,
      branchCount: 3, leafScale: 1.25, leafDensity: 5, gnarl: 0.2,
      barkType: 'fissured', tonalMode: 'striated_banded',
      colorTrunk: '#3f2a14', colorLeafMain: '#15803d', colorLeafTip: '#d97706', colorFlower: '#4ade80', colorAccent: '#f59e0b',
      emissiveIntensity: 0.22, patternScale: 1.2, patternContrast: 0.75, wetnessGloss: 0.55
    }
  },
  {
    id: 'aquatic_gorgonian_fan',
    name: 'Abanico de Mar Gorgonia Coral (Sea Fan)',
    scientificName: 'Gorgonia ventalina',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Abanico reticulado rosa-coral y magenta de múltiples órdenes adaptado al flujo de la corriente arrecifal.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'gorgonian_sea_fan',
      rockScale: 0.95, height: 4.0, radius: 0.28, showRoots: false,
      branchCount: 3, leafScale: 1.1, leafDensity: 5, gnarl: 0.25,
      barkType: 'cactus_ribs', tonalMode: 'natural_botanical',
      colorTrunk: '#881337', colorLeafMain: '#be185d', colorLeafTip: '#fda4af', colorFlower: '#ffe4e6', colorAccent: '#f472b6',
      emissiveIntensity: 0.18, wetnessGloss: 0.45
    }
  },
  {
    id: 'aquatic_tube_sponge',
    name: 'Esponjas Tubulares Estufa Violeta (Tube Sponge)',
    scientificName: 'Aplysina archeri',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Colonia de esponjas tubulares huecas con bocas ósculo abiertas en tonos lavanda y violeta.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'tube_sponge_cluster',
      rockScale: 1.05, height: 3.8, radius: 0.34, showRoots: false,
      branchCount: 6, leafScale: 1.15, leafDensity: 5, gnarl: 0.18,
      barkType: 'cactus_ribs', tonalMode: 'natural_botanical',
      colorTrunk: '#4c1d95', colorLeafMain: '#7c3aed', colorLeafTip: '#ddd6fe', colorFlower: '#f5f3ff', colorAccent: '#a78bfa',
      emissiveIntensity: 0.20, iridescenceAmount: 0.45, wetnessGloss: 0.55
    }
  },
  {
    id: 'aquatic_giant_kelp',
    name: 'Bosque de Kelp Gigante (Macrocystis Kelp)',
    scientificName: 'Macrocystis pyrifera',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Altos estípites ondulantes con vesículas flotadoras pneumatocistos y largas láminas rizadas doradas.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'giant_kelp_forest',
      rockScale: 1.1, height: 6.2, radius: 0.30, showRoots: false,
      branchCount: 5, leafScale: 1.2, leafDensity: 5, gnarl: 0.38,
      barkType: 'smooth_ash', tonalMode: 'natural_botanical',
      colorTrunk: '#365314', colorLeafMain: '#4d7c0f', colorLeafTip: '#bef264', colorFlower: '#facc15', colorAccent: '#84cc16',
      emissiveIntensity: 0.18, wetnessGloss: 0.85, windStrength: 0.65, windTurbulence: 0.45
    }
  },
  {
    id: 'aquatic_bull_kelp',
    name: 'Kelp Toro Látigo Ámbar (Bull Kelp)',
    scientificName: 'Nereocystis luetkeana',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Látigos submarinos rematados por un bulbo neumático flotante coronado por cintas translúcidas.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'bull_kelp_whip',
      rockScale: 1.0, height: 5.8, radius: 0.28, showRoots: false,
      branchCount: 4, leafScale: 1.15, leafDensity: 5, gnarl: 0.42,
      barkType: 'smooth_ash', tonalMode: 'translucent_jelly',
      colorTrunk: '#713f12', colorLeafMain: '#a16207', colorLeafTip: '#fde047', colorFlower: '#fef08a', colorAccent: '#f59e0b',
      emissiveIntensity: 0.24, wetnessGloss: 0.9, windStrength: 0.65, windTurbulence: 0.45
    }
  },
  {
    id: 'aquatic_sea_anemone',
    name: 'Anémona Corona Rosa & Magenta (Sea Anemone)',
    scientificName: 'Actinia equina / Heteractis',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Columna pedal carnosa con doble corona de tentáculos ondeantes rosa fucsia sobre roca arrecifal.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'sea_anemone_tentacles',
      rockScale: 1.05, height: 2.9, radius: 0.38, showRoots: false,
      branchCount: 4, leafScale: 1.2, leafDensity: 5, gnarl: 0.3,
      barkType: 'smooth_ash', tonalMode: 'natural_botanical',
      colorTrunk: '#831843', colorLeafMain: '#ec4899', colorLeafTip: '#fbcfe8', colorFlower: '#fdf2f8', colorAccent: '#f472b6',
      emissiveIntensity: 0.35, wetnessGloss: 0.78, windStrength: 0.6, windTurbulence: 0.5
    }
  },
  {
    id: 'aquatic_plate_montipora',
    name: 'Coral Plato Rosa & Burdeos (Montipora)',
    scientificName: 'Montipora capricornis',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Terrazas calcificadas en espiral de Fibonacci en tonos rosa-vino con bordes claros.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'plate_montipora_whorl',
      rockScale: 1.0, height: 3.2, radius: 0.36, showRoots: false,
      branchCount: 5, leafScale: 1.15, leafDensity: 5, gnarl: 0.2,
      barkType: 'pine_plates', tonalMode: 'natural_botanical',
      colorTrunk: '#6b213a', colorLeafMain: '#be185d', colorLeafTip: '#f9a8d4', colorFlower: '#fce7f3', colorAccent: '#f472b6',
      emissiveIntensity: 0.16, patternScale: 1.4, patternContrast: 0.65, wetnessGloss: 0.5
    }
  },
  {
    id: 'aquatic_organ_pipe_coral',
    name: 'Coral Tubo de Órgano & Pólipos Estrella (Tubipora)',
    scientificName: 'Tubipora musica',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Haz de tubos calcáreos rojo coral coronados por pólipos estrellados octocorales blanco-verde.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'pillar_organ_pipe_coral',
      rockScale: 1.0, height: 3.0, radius: 0.36, showRoots: false,
      branchCount: 5, leafScale: 1.1, leafDensity: 5, gnarl: 0.15,
      barkType: 'cactus_ribs', tonalMode: 'natural_botanical',
      colorTrunk: '#881337', colorLeafMain: '#e11d48', colorLeafTip: '#a7f3d0', colorFlower: '#ecfdf5', colorAccent: '#34d399',
      emissiveIntensity: 0.3, wetnessGloss: 0.45
    }
  },
  {
    id: 'aquatic_sun_coral',
    name: 'Coral Sol Naranja & Púrpura (Sun Coral)',
    scientificName: 'Tubastraea faulkneri',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Tallos tubulares púrpura coronados por pólipos en copa naranja intenso con tentáculos estrellados.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'sun_coral_tubastraea',
      rockScale: 1.0, height: 2.8, radius: 0.34, showRoots: false,
      branchCount: 6, leafScale: 1.15, leafDensity: 5, gnarl: 0.2,
      barkType: 'smooth_ash', tonalMode: 'natural_botanical',
      colorTrunk: '#581c87', colorLeafMain: '#9333ea', colorLeafTip: '#fb923c', colorFlower: '#f97316', colorAccent: '#facc15',
      emissiveIntensity: 0.32, wetnessGloss: 0.6
    }
  },
  {
    id: 'aquatic_favia_star',
    name: 'Coral Estrella Favia Verde & Naranja (Star Favia)',
    scientificName: 'Favia speciosa',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Domo arrecifal cubierto de cálices poligonales con bordes naranja-ámbar y centros verde neón.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'star_favia_boulder',
      rockScale: 1.1, height: 2.6, radius: 0.40, showRoots: false,
      branchCount: 5, leafScale: 1.15, leafDensity: 5, gnarl: 0.15,
      barkType: 'fissured', tonalMode: 'natural_botanical',
      colorTrunk: '#3f2e1d', colorLeafMain: '#ea580c', colorLeafTip: '#fed7aa', colorFlower: '#22c55e', colorAccent: '#4ade80',
      emissiveIntensity: 0.28, wetnessGloss: 0.55
    }
  },
  {
    id: 'aquatic_acropora_bush',
    name: 'Coral Arbusto Acropora Azul Pastel (Bush Acropora)',
    scientificName: 'Acropora millepora',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Cojín hemisférico denso de decenas de ramillas digitadas azul cielo con puntas crema.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'table_acropora_bush',
      rockScale: 1.0, height: 2.5, radius: 0.38, showRoots: false,
      branchCount: 6, leafScale: 1.15, leafDensity: 5, gnarl: 0.2,
      barkType: 'cactus_ribs', tonalMode: 'natural_botanical',
      colorTrunk: '#475569', colorLeafMain: '#7dd3fc', colorLeafTip: '#e0f2fe', colorFlower: '#f0f9ff', colorAccent: '#93c5fd',
      emissiveIntensity: 0.15, wetnessGloss: 0.45
    }
  },
  {
    id: 'aquatic_pectinia_lettuce',
    name: 'Coral Lechuga Ondulado Malva (Lettuce Coral)',
    scientificName: 'Pectinia lactuca',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Láminas calcáreas verticales profundamente rizadas en gris-azulado con bordes malva rosado.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'pectinia_lettuce_coral',
      rockScale: 1.0, height: 2.7, radius: 0.38, showRoots: false,
      branchCount: 5, leafScale: 1.2, leafDensity: 5, gnarl: 0.25,
      barkType: 'pine_plates', tonalMode: 'natural_botanical',
      colorTrunk: '#334155', colorLeafMain: '#64748b', colorLeafTip: '#f9a8d4', colorFlower: '#fbcfe8', colorAccent: '#94a3b8',
      emissiveIntensity: 0.14, wetnessGloss: 0.5
    }
  },
  {
    id: 'aquatic_red_dulse',
    name: 'Alga Roja Dulse & Abanico Rubí (Palmaria)',
    scientificName: 'Palmaria palmata',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Láminas anchas translúcidas carmesí y escarlata bifurcadas que ondulan suavemente bajo el agua.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'red_seaweed_dulse',
      rockScale: 1.0, height: 3.5, radius: 0.32, showRoots: false,
      branchCount: 5, leafScale: 1.2, leafDensity: 5, gnarl: 0.35,
      barkType: 'smooth_ash', tonalMode: 'translucent_jelly',
      colorTrunk: '#450a0a', colorLeafMain: '#b91c1c', colorLeafTip: '#fb7185', colorFlower: '#fda4af', colorAccent: '#f43f5e',
      emissiveIntensity: 0.25, wetnessGloss: 0.88, windStrength: 0.6, windTurbulence: 0.45
    }
  },
  {
    id: 'aquatic_bladder_wrack',
    name: 'Sargazo Dorado & Vesículas Aeríferas (Sargassum)',
    scientificName: 'Sargassum natans',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Matas marinas de frondas bifurcadas color bronce dorado con vesículas flotadoras esféricas.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'bladder_wrack_sargassum',
      rockScale: 1.0, height: 3.8, radius: 0.30, showRoots: false,
      branchCount: 5, leafScale: 1.15, leafDensity: 5, gnarl: 0.35,
      barkType: 'smooth_ash', tonalMode: 'natural_botanical',
      colorTrunk: '#78350f', colorLeafMain: '#b45309', colorLeafTip: '#fbbf24', colorFlower: '#fde047', colorAccent: '#f59e0b',
      emissiveIntensity: 0.18, wetnessGloss: 0.78, windStrength: 0.6, windTurbulence: 0.4
    }
  },
  {
    id: 'aquatic_posidonia_seagrass',
    name: 'Pradera de Posidonia Oceánica (Seagrass)',
    scientificName: 'Posidonia oceanica',
    category: 'Mundo Acuático (Corales & Algas)',
    description: 'Denso penacho de largas cintas verdes esmeralda arqueadas sobre roca submarina mediterránea.',
    params: {
      engine: 'aquatic_coral_algae', aquaticArchetype: 'seagrass_posidonia_meadow',
      rockScale: 1.1, height: 3.2, radius: 0.36, showRoots: false,
      branchCount: 6, leafScale: 1.2, leafDensity: 6, gnarl: 0.4,
      barkType: 'smooth_ash', tonalMode: 'natural_botanical',
      colorTrunk: '#14532d', colorLeafMain: '#15803d', colorLeafTip: '#4ade80', colorFlower: '#a3e635', colorAccent: '#22c55e',
      emissiveIntensity: 0.14, wetnessGloss: 0.65, windStrength: 0.65, windTurbulence: 0.45
    }
  },
];
