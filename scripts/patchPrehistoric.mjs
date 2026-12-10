import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

function findFile(dir, filename) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
      const found = findFile(full, filename);
      if (found) return found;
    } else if (entry.name === filename) {
      return full;
    }
  }
  return null;
}

// 1. PARCHEAR src/types/botany.ts
const botanyPath = path.join(ROOT, 'src', 'types', 'botany.ts');
if (!fs.existsSync(botanyPath)) {
  console.error('❌ No se encontró src/types/botany.ts');
  process.exit(1);
}
let botanySrc = fs.readFileSync(botanyPath, 'utf8');
if (!botanySrc.includes('bennettitalean_branched_pillar')) {
  const anchor = "| 'monumental_ficus_macrophylla';";
  if (!botanySrc.includes(anchor)) {
    console.error('❌ No se encontró el ancla en src/types/botany.ts');
    process.exit(1);
  }
  botanySrc = botanySrc.replace(
    anchor,
    `| 'monumental_ficus_macrophylla'\n  | 'bennettitalean_branched_pillar'\n  | 'cycadeoidea_armored_barrel';`
  );
  fs.writeFileSync(botanyPath, botanySrc, 'utf8');
  console.log('✅ src/types/botany.ts actualizado con los 2 nuevos StemStructureType');
} else {
  console.log('ℹ️ src/types/botany.ts ya contenía los tipos nuevos');
}

// 2. PARCHEAR src/engine/composedElementGenerator.ts
const genPath = path.join(ROOT, 'src', 'engine', 'composedElementGenerator.ts');
if (!fs.existsSync(genPath)) {
  console.error('❌ No se encontró src/engine/composedElementGenerator.ts');
  process.exit(1);
}
let genSrc = fs.readFileSync(genPath, 'utf8');
if (!genSrc.includes("el.stemStructure === 'bennettitalean_branched_pillar'")) {
  const anchorRegex = /\}\s*else\s*\{\s*\r?\n\s*const isWeeping = el\.stemStructure === 'weeping_willow'/;
  if (!anchorRegex.test(genSrc)) {
    console.error('❌ No se encontró el ancla en src/engine/composedElementGenerator.ts');
    process.exit(1);
  }

  const newStructuresCode = `} else if (el.stemStructure === 'bennettitalean_branched_pillar') {
    // ───────────────────────────────────────────────────────────────────────
    // 26. PILAR ESCAMOSO CON BROTES LATERALES CORTOS (Williamsonia gigas)
    // ───────────────────────────────────────────────────────────────────────
    const pillarH = H * 0.72;
    const tR0 = R * 1.18;
    const tR1 = R * 0.92;
    const trunkPts = [
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(Math.sin(0.8) * R * 0.12 * gnarl, pillarH * 0.45, 0),
      new THREE.Vector3(Math.sin(1.5) * R * 0.08 * gnarl, pillarH, 0),
    ];
    const tCurve = new THREE.CatmullRomCurve3(trunkPts);
    bodyGeometries.push(
      buildSmoothCurveTube(
        trunkPts,
        tR0,
        tR1,
        Math.max(16, Math.round(24 * densityMult)),
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        6,
        0.08,
        false
      )
    );
    mainStemCurves.push({ curve: tCurve, rStart: tR0, rEnd: tR1 });

    const apexPt = tCurve.getPointAt(1.0);
    const apexCap = new THREE.SphereGeometry(tR1 * 0.96, radialSegs, 8);
    apexCap.scale(1.0, 0.85, 1.0);
    apexCap.translate(apexPt.x, apexPt.y, apexPt.z);
    const acStd = ensureStandardAttributes(apexCap);
    colorizeGeometryGradient(acStd, colTrunkDark, colTrunk, rand, 0.03);
    bodyGeometries.push(acStd);

    const rings = Math.max(12, Math.round(18 * Math.min(1.25, densityMult)));
    const frames = computeTwistFreeFrames(tCurve, rings);
    for (let i = 1; i < rings; i++) {
      const t = i / rings;
      const pt = tCurve.getPointAt(t);
      const T = frames.tangents[i];
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const rHere = THREE.MathUtils.lerp(tR0, tR1, t);
      for (let s = 0; s < 7; s++) {
        const ang = (s / 7) * Math.PI * 2 + (i % 2) * 0.45;
        const out = new THREE.Vector3(
          Math.cos(ang) * N.x + Math.sin(ang) * B.x,
          Math.cos(ang) * N.y + Math.sin(ang) * B.y,
          Math.cos(ang) * N.z + Math.sin(ang) * B.z
        ).normalize();
        const dirS = out.clone().multiplyScalar(0.45).addScaledVector(T, 0.82).normalize();
        const scaleLeaf = buildCustomContouredLeaf(
          Math.max(0.08, rHere * 0.95),
          0.78,
          1,
          0.12,
          colTrunkDark,
          colTrunk,
          rand
        );
        const m = new THREE.Matrix4().makeRotationFromQuaternion(
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirS)
        );
        m.setPosition(
          pt.x + out.x * rHere * 0.86,
          pt.y + out.y * rHere * 0.86,
          pt.z + out.z * rHere * 0.86
        );
        scaleLeaf.applyMatrix4(m);
        bodyGeometries.push(scaleLeaf);
      }
    }

    canopyAttachmentNodes.push({
      pos: apexPt.clone().add(new THREE.Vector3(0, tR1 * 0.35, 0)),
      radius: H * 0.28 * leafScale,
      stemRadius: tR1,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });

    const sideStubCount = Math.max(2, Math.min(3, (el.stemCount || 3) - 1));
    const stubHeights = [0.56, 0.72, 0.64];
    const stubYaws = [0.15, Math.PI + 0.25, Math.PI * 0.55];
    for (let st = 0; st < sideStubCount; st++) {
      const ht = stubHeights[st % stubHeights.length];
      const yaw = stubYaws[st % stubYaws.length];
      const origin = tCurve.getPointAt(ht);
      const stubLen = H * (0.14 + (st % 2) * 0.04) * THREE.MathUtils.clamp(el.branchSpread ?? 0.9, 0.5, 1.3);
      const outDir = new THREE.Vector3(Math.cos(yaw) * 0.76, 0.65, Math.sin(yaw) * 0.76).normalize();
      const sStart = origin.clone().addScaledVector(outDir, -tR1 * 0.18);
      const sMid = origin.clone().addScaledVector(outDir, stubLen * 0.55);
      const sEnd = origin.clone().addScaledVector(outDir, stubLen);
      const sR0 = tR1 * 0.68;
      const sR1 = tR1 * 0.52;

      bodyGeometries.push(
        buildSmoothCurveTube([sStart, sMid, sEnd], sR0, sR1, 8, radialSegs, colTrunkDark, colTrunk, rand, 6, 0.1, false)
      );
      const sCurve = new THREE.CatmullRomCurve3([sStart, sMid, sEnd]);
      mainStemCurves.push({ curve: sCurve, rStart: sR0, rEnd: sR1 });

      const stubCap = new THREE.SphereGeometry(sR1 * 0.96, 8, 6);
      stubCap.translate(sEnd.x, sEnd.y, sEnd.z);
      const scStd = ensureStandardAttributes(stubCap);
      colorizeGeometryGradient(scStd, colTrunkDark, colTrunk, rand, 0.03);
      bodyGeometries.push(scStd);

      canopyAttachmentNodes.push({
        pos: sEnd.clone().add(new THREE.Vector3(0, sR1 * 0.25, 0)),
        radius: H * 0.19 * leafScale,
        stemRadius: sR1,
        dir: outDir.clone().lerp(new THREE.Vector3(0, 1, 0), 0.55).normalize(),
      });
    }
  } else if (el.stemStructure === 'cycadeoidea_armored_barrel') {
    // ───────────────────────────────────────────────────────────────────────
    // 27. BARRIL ACORAZADO CON CONOS INCRUSTADOS (Cycadeoidea dacotica)
    // ───────────────────────────────────────────────────────────────────────
    const barrelH = H * 0.66;
    const barrelR = Math.max(R * 1.15, barrelH * 0.36);
    const profilePts: THREE.Vector2[] = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bulge = Math.sin(Math.pow(t, 0.85) * Math.PI);
      const rad = barrelR * (0.48 + 0.56 * bulge) * (i === steps ? 0.55 : 1.0);
      profilePts.push(new THREE.Vector2(Math.max(0.05, rad), -0.04 + t * barrelH));
    }
    const barrelGeo = new THREE.LatheGeometry(profilePts, Math.max(16, Math.round(24 * densityMult)));
    colorizeGeometryByHeight(barrelGeo, colTrunkDark, colTrunk, -0.04, barrelH);
    bodyGeometries.push(ensureStandardAttributes(barrelGeo));

    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(0, barrelH * 0.5, 0),
      new THREE.Vector3(0, barrelH, 0),
    ]);
    mainStemCurves.push({ curve: spineCurve, rStart: barrelR, rEnd: barrelR * 0.55 });

    const coneCount = Math.max(6, Math.min(14, (el.lobeCount || 7) + 2));
    const goldenAng = 2.39996323;
    for (let c = 0; c < coneCount; c++) {
      const u = 0.25 + (c / Math.max(1, coneCount - 1)) * 0.58;
      const ang = c * goldenAng;
      const rAtU = barrelR * (0.48 + 0.56 * Math.sin(Math.pow(u, 0.85) * Math.PI));
      const conePos = new THREE.Vector3(Math.cos(ang) * rAtU * 0.94, u * barrelH, Math.sin(ang) * rAtU * 0.94);
      const coneGeo = new THREE.IcosahedronGeometry(barrelR * 0.14, 1);
      coneGeo.scale(1.1, 0.85, 1.1);
      coneGeo.translate(conePos.x, conePos.y, conePos.z);
      const cStd = ensureStandardAttributes(coneGeo);
      colorizeGeometryGradient(cStd, colFlower, colAccent, rand, 0.04);
      detailGeometries.push(cStd);
    }

    canopyAttachmentNodes.push({
      pos: new THREE.Vector3(0, barrelH * 0.96, 0),
      radius: H * 0.34 * leafScale,
      stemRadius: barrelR * 0.5,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });
  } else {
    const isWeeping = el.stemStructure === 'weeping_willow'`;

  genSrc = genSrc.replace(anchorRegex, newStructuresCode);
  fs.writeFileSync(genPath, genSrc, 'utf8');
  console.log('✅ src/engine/composedElementGenerator.ts actualizado con las 2 piezas nuevas');
} else {
  console.log('ℹ️ src/engine/composedElementGenerator.ts ya contenía las piezas nuevas');
}

// 3. REESCRIBIR prehistoric.ts
const prehistoricPath = findFile(path.join(ROOT, 'src'), 'prehistoric.ts');
if (!prehistoricPath) {
  console.error('❌ No se encontró prehistoric.ts dentro de src/');
  process.exit(1);
}

const prehistoricContent = `import { SpeciesPreset } from '../../types/botany';

export const PREHISTORIC_PRESETS: SpeciesPreset[] = [
  // ═════════════════════════════════════════════════════════════════════════
  // FLORA PREHISTÓRICA — PALEOZOICO (Silúrico · Devónico · Carbonífero · Pérmico)
  // ═════════════════════════════════════════════════════════════════════════
  {
    id: 'lepidodendron_carboniferous',
    name: 'Lepidodendron (Árbol Escama Gigante)',
    scientificName: 'Lepidodendron aculeatum',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Carbonífero] Licópodo arborescente gigante de tronco columnar recto con cicatrices romboidales, rizomas Stigmaria y copa dicotómica apical.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'armored_scale_bark',
      tonalMode: 'natural_botanical',
      height: 6.8,
      radius: 0.34,
      gnarl: 0.08,
      leafScale: 0.92,
      leafDensity: 5,
      showRoots: true,
      rootLength: 1.25,
      colorTrunk: '#4d5c3b',
      colorLeafMain: '#366824',
      colorLeafTip: '#84cc16',
      colorFlower: '#eab308',
      colorAccent: '#ca8a04',
      patternScale: 1.3,
      patternContrast: 0.8,
      wetnessGloss: 0.22,
      customElement: {
        id: 'el_lepidodendron_carboniferous',
        name: 'Lepidodendron Carbonífero',
        scientificName: 'Lepidodendron aculeatum',
        description: 'Tronco escamoso columnar recto con ramificación dicotómica apical y rizomas Stigmaria.',
        createdAt: 1732000000001,
        stemStructure: 'lepidodendron_scale_pillar',
        canopyElement: 'prehistoric_strap_cycad_crown',
        surfaceElement: 'rhomboid_pinecone_scales',
        hangingElement: 'hanging_pods_berries',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 4,
        stemCount: 4,
        branchSpread: 0.82,
        thornDensity: 0.3,
        thornLength: 0.4,
        filamentCount: 8,
        filamentLength: 0.55,
        padLayers: 2,
        lobeCount: 3,
        cupDepth: 0.28,
        petalOpenness: 0.3,
        leafSerration: 0.76,
      },
    },
  },
  {
    id: 'sigillaria_forked_scale',
    name: 'Sigillaria (Licópodo Bifurcado)',
    scientificName: 'Sigillaria elegans',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Carbonífero] Tronco columnar robusto acanalado en costillas verticales dividido arriba en una horquilla doble con penachos densos de púas verdes.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'armored_scale_bark',
      tonalMode: 'natural_botanical',
      height: 4.8,
      radius: 0.38,
      gnarl: 0.06,
      leafScale: 1.32,
      leafDensity: 5,
      showRoots: true,
      rootLength: 1.0,
      colorTrunk: '#3f5233',
      colorLeafMain: '#2d6a22',
      colorLeafTip: '#65a30d',
      colorFlower: '#eab308',
      colorAccent: '#facc15',
      patternScale: 1.45,
      patternContrast: 0.84,
      customElement: {
        id: 'el_sigillaria_forked_scale',
        name: 'Sigillaria Bifurcada',
        scientificName: 'Sigillaria elegans',
        description: 'Pilar acanalado en horquilla Y cerrada coronado por pompones esféricos de hojas lineares.',
        createdAt: 1732000000002,
        stemStructure: 'lepidodendron_scale_pillar',
        canopyElement: 'radiating_floret_head',
        surfaceElement: 'armored_dragon_scales',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 2,
        stemCount: 2,
        branchSpread: 0.48,
        thornDensity: 0.25,
        thornLength: 0.42,
        filamentCount: 6,
        filamentLength: 0.45,
        padLayers: 2,
        lobeCount: 2,
        cupDepth: 0.24,
        petalOpenness: 0.22,
        leafSerration: 0.86,
      },
    },
  },
  {
    id: 'calamites_giant_horsetail',
    name: 'Calamites (Equiseto Arborescente)',
    scientificName: 'Calamites striata',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Carbonífero] Cañas huecas gigantes segmentadas en nudos con verticilos radiales de hojas aciculares.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'bamboo_culm',
      tonalMode: 'natural_botanical',
      height: 5.6,
      radius: 0.20,
      gnarl: 0.06,
      leafScale: 1.08,
      leafDensity: 5,
      showRoots: true,
      colorTrunk: '#556b2f',
      colorLeafMain: '#15803d',
      colorLeafTip: '#a3e635',
      colorFlower: '#d97706',
      colorAccent: '#84cc16',
      patternScale: 1.15,
      patternContrast: 0.72,
      customElement: {
        id: 'el_calamites_giant_horsetail',
        name: 'Calamites Carbonífero',
        scientificName: 'Calamites striata',
        description: 'Cañas segmentadas en nudos con pisos verticilados de hojas aciculares.',
        createdAt: 1732000000003,
        stemStructure: 'segmented_bamboo_equisetum',
        canopyElement: 'whorled_calamites_plumes',
        surfaceElement: 'smooth_striated',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 5,
        stemCount: 5,
        branchSpread: 0.60,
        thornDensity: 0.0,
        thornLength: 0.4,
        filamentCount: 0,
        filamentLength: 0.4,
        padLayers: 6,
        lobeCount: 3,
        cupDepth: 0.34,
        petalOpenness: 0.55,
      },
    },
  },
  {
    id: 'asterophyllites_conical_horsetail',
    name: 'Asterophyllites (Equiseto Cónico)',
    scientificName: 'Asterophyllites equisetiformis',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Carbonífero] Equiseto estilizado de silueta piramidal estrecha con densos collares de agujas curvadas hacia arriba.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'bamboo_culm',
      tonalMode: 'natural_botanical',
      height: 3.6,
      radius: 0.13,
      gnarl: 0.05,
      leafScale: 0.90,
      leafDensity: 5,
      showRoots: true,
      colorTrunk: '#3f6212',
      colorLeafMain: '#166534',
      colorLeafTip: '#bef264',
      colorFlower: '#ca8a04',
      colorAccent: '#65a30d',
      customElement: {
        id: 'el_asterophyllites_conical',
        name: 'Asterophyllites Piramidal',
        scientificName: 'Asterophyllites equisetiformis',
        description: 'Collares cónicos estrellados y acopados a lo largo de cañas finas erguidas.',
        createdAt: 1732000000004,
        stemStructure: 'segmented_bamboo_equisetum',
        canopyElement: 'whorled_calamites_plumes',
        surfaceElement: 'smooth_striated',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 2,
        stemCount: 2,
        branchSpread: 0.35,
        thornDensity: 0.0,
        thornLength: 0.35,
        filamentCount: 0,
        filamentLength: 0.4,
        padLayers: 8,
        lobeCount: 4,
        cupDepth: 0.68,
        petalOpenness: 0.52,
      },
    },
  },
  {
    id: 'prototaxites_devonian_monolith',
    name: 'Prototaxites (Monolito Devónico)',
    scientificName: 'Prototaxites loganii',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Devónico] Colosal monolito fúngico cilíndrico pardo-grisáceo sin ramas ni raíces verdaderas.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'mossy_deadwood',
      tonalMode: 'veined_vascular_rib',
      height: 6.2,
      radius: 0.48,
      gnarl: 0.14,
      leafScale: 0.25,
      leafDensity: 1,
      showRoots: false,
      colorTrunk: '#6b655c',
      colorLeafMain: '#4a5d23',
      colorLeafTip: '#8c867a',
      colorFlower: '#ca8a04',
      colorAccent: '#65a30d',
      patternScale: 1.35,
      patternContrast: 0.72,
      wetnessGloss: 0.28,
      customElement: {
        id: 'el_prototaxites_monolith',
        name: 'Monolito Prototaxites',
        scientificName: 'Prototaxites loganii',
        description: 'Torre columnar fúngica acanalada sin copa foliar ni raíces vasculares.',
        createdAt: 1732000000005,
        stemStructure: 'prehistoric_monolith_spire',
        canopyElement: 'moss_velvet_mantle',
        surfaceElement: 'moss_lichen_bark',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 1,
        stemCount: 1,
        thornDensity: 0.0,
        thornLength: 0.3,
        filamentCount: 0,
        filamentLength: 0.3,
        padLayers: 1,
        lobeCount: 2,
        cupDepth: 0.2,
      },
    },
  },
  {
    id: 'cooksonia_silurian_pioneer',
    name: 'Cooksonia & Rhynia (Pioneras Devónicas)',
    scientificName: 'Cooksonia pertoni',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Silúrico-Devónico] Mata primitiva diminuta de tallos verdes dicotómicos sin hojas y rematados en esporangios dorados.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'smooth_ash',
      tonalMode: 'natural_botanical',
      height: 1.3,
      radius: 0.07,
      gnarl: 0.14,
      leafScale: 0.35,
      leafDensity: 3,
      showRoots: false,
      colorTrunk: '#4d8b31',
      colorLeafMain: '#4d7c0f',
      colorLeafTip: '#eab308',
      colorFlower: '#d97706',
      colorAccent: '#facc15',
      customElement: {
        id: 'el_cooksonia_pioneer',
        name: 'Pionera Dicotómica Cooksonia',
        scientificName: 'Cooksonia pertoni',
        description: 'Ejes fotosintéticos finos en bifurcación Y con esporangios terminales.',
        createdAt: 1732000000006,
        stemStructure: 'multi_stalk_umbel_colony',
        canopyElement: 'spherical_bubble_umbel',
        surfaceElement: 'smooth_striated',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'cupped_bell_calyx',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 8,
        stemCount: 8,
        branchSpread: 0.72,
        thornDensity: 0.0,
        thornLength: 0.3,
        filamentCount: 0,
        filamentLength: 0.3,
        padLayers: 1,
        lobeCount: 4,
        cupDepth: 0.3,
      },
    },
  },
  {
    id: 'cordaites_strap_tree',
    name: 'Cordaites (Árbol de Hojas en Cinta)',
    scientificName: 'Cordaites principalis',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Carbonífero] Gimnosperma ancestral de tronco recto alto, raíces zancudas y copa abierta de largas hojas coriáceas acintadas.',
    params: {
      engine: 'sympodial',
      foliageType: 'broadleaf_lanceolate',
      crownShape: 'umbrella',
      barkType: 'fibrous_redwood',
      tonalMode: 'natural_botanical',
      height: 6.4,
      trunkClearHeight: 0.62,
      crownWidthRatio: 0.75,
      radius: 0.26,
      levels: 3,
      branchCount: 4,
      angle: 38,
      gnarl: 0.14,
      leafScale: 1.55,
      leafDensity: 4,
      leafWidthRatio: 0.22,
      showRoots: true,
      rootLength: 1.15,
      rootArch: 0.45,
      colorTrunk: '#5c4738',
      colorLeafMain: '#2d5a27',
      colorLeafTip: '#84cc16',
      colorFlower: '#eab308',
    },
  },
  {
    id: 'alethopteris_seed_fern',
    name: 'Alethopteris (Helecho con Semillas)',
    scientificName: 'Alethopteris serlii',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Carbonífero] Pteridosperma robusta (Medullosa) con tronco escamoso corto, grandes frondas bipinnadas arqueadas y semillas ovoides.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'palm_rings',
      tonalMode: 'natural_botanical',
      height: 3.1,
      radius: 0.25,
      gnarl: 0.16,
      leafScale: 1.38,
      leafDensity: 5,
      showRoots: true,
      colorTrunk: '#583e2a',
      colorLeafMain: '#1e5e28',
      colorLeafTip: '#65a30d',
      colorFlower: '#d97706',
      colorAccent: '#f59e0b',
      customElement: {
        id: 'el_alethopteris_seed_fern',
        name: 'Alethopteris Pteridosperma',
        scientificName: 'Alethopteris serlii',
        description: 'Tronco de bases foliares coronado por frondas pinnadas compuestas y semillas.',
        createdAt: 1732000000008,
        stemStructure: 'scaled_armored_caudex',
        canopyElement: 'pinnate_fern_palm_fronds',
        surfaceElement: 'rhomboid_pinecone_scales',
        hangingElement: 'hanging_pods_berries',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 6,
        stemCount: 1,
        thornDensity: 0.12,
        thornLength: 0.35,
        filamentCount: 6,
        filamentLength: 0.5,
        padLayers: 2,
        lobeCount: 7,
        cupDepth: 0.36,
        petalOpenness: 0.45,
      },
    },
  },
  {
    id: 'glossopteris_gondwana_tree',
    name: 'Glossopteris (Árbol de Gondwana)',
    scientificName: 'Glossopteris browniana',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Paleozoico · Pérmico] Árbol caducifolio dominante de Gondwana con copa natural y hojas en forma de lengua lanceolada verde-oliva y ámbar.',
    params: {
      engine: 'sympodial',
      foliageType: 'broadleaf_lanceolate',
      crownShape: 'spherical',
      barkType: 'fissured',
      tonalMode: 'chlorophyll_variegated',
      height: 5.8,
      trunkClearHeight: 0.38,
      crownWidthRatio: 0.85,
      radius: 0.28,
      levels: 4,
      branchCount: 5,
      angle: 42,
      gnarl: 0.24,
      leafScale: 1.25,
      leafDensity: 5,
      leafWidthRatio: 0.36,
      showRoots: true,
      colorTrunk: '#5c4033',
      colorLeafMain: '#3f6212',
      colorLeafTip: '#d97706',
      colorFlower: '#eab308',
    },
  },
  // ═════════════════════════════════════════════════════════════════════════
  // FLORA PREHISTÓRICA — MESOZOICO (Triásico · Jurásico · Cretácico)
  // ═════════════════════════════════════════════════════════════════════════
  {
    id: 'bjuvia_triassic_cycad',
    name: 'Bjuvia (Cícada Triásica de Hojas Anchas)',
    scientificName: 'Bjuvia simplex',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Triásico] Cícada primitiva de tronco grueso y compacto revestido de escamas romboidales y monumental penacho de hojas enteras en pala.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'dragon_scales_cycad',
      tonalMode: 'natural_botanical',
      height: 2.8,
      radius: 0.42,
      gnarl: 0.08,
      leafScale: 1.55,
      leafDensity: 5,
      showRoots: true,
      colorTrunk: '#583e2a',
      colorLeafMain: '#15803d',
      colorLeafTip: '#84cc16',
      colorFlower: '#f59e0b',
      colorAccent: '#65a30d',
      customElement: {
        id: 'el_bjuvia_triassic_cycad',
        name: 'Bjuvia Triásica',
        scientificName: 'Bjuvia simplex',
        description: 'Cícada maciza de hojas anchas enteras en roseta apical.',
        createdAt: 1732000000010,
        stemStructure: 'scaled_armored_caudex',
        canopyElement: 'prehistoric_strap_cycad_crown',
        surfaceElement: 'rhomboid_pinecone_scales',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'broad_rosette_leaves',
        spiralTurns: 1.0,
        spiralArms: 6,
        stemCount: 1,
        thornDensity: 0.08,
        thornLength: 0.35,
        filamentCount: 0,
        filamentLength: 0.4,
        padLayers: 2,
        lobeCount: 4,
        cupDepth: 0.9,
        petalOpenness: 0.56,
      },
    },
  },
  {
    id: 'dicroidium_mesozoic_shrub',
    name: 'Dicroidium (Arbusto Bifurcado Triásico)',
    scientificName: 'Dicroidium odontopteroides',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Triásico] Helecho con semillas arbustivo del Triásico austral con ramas múltiples bajas y frondas pinnadas luminosas.',
    params: {
      engine: 'shrub',
      foliageType: 'fronds_fern',
      barkType: 'gnarled_olive_burl',
      tonalMode: 'natural_botanical',
      height: 2.1,
      radius: 0.14,
      levels: 3,
      branchCount: 6,
      angle: 48,
      gnarl: 0.28,
      leafScale: 1.15,
      leafDensity: 5,
      showRoots: true,
      colorTrunk: '#4a3525',
      colorLeafMain: '#2f7a24',
      colorLeafTip: '#a3e635',
      colorFlower: '#eab308',
    },
  },
  {
    id: 'araucaria_jurassic_umbrella',
    name: 'Araucaria Jurásica (Paraguas Mesozoico)',
    scientificName: 'Araucaria mirabilis',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Jurásico] Conífera gigante clásica de paisajes jurásicos con tronco recto columnar y copa horizontal estratificada en paraguas.',
    params: {
      engine: 'monopodial',
      foliageType: 'needles_scale',
      crownShape: 'umbrella',
      barkType: 'plated_conifer',
      tonalMode: 'natural_botanical',
      height: 6.8,
      trunkClearHeight: 0.55,
      crownWidthRatio: 0.92,
      radius: 0.34,
      levels: 3,
      whorlBranches: 5,
      angle: 78,
      gravity: -0.08,
      gnarl: 0.08,
      leafScale: 1.1,
      leafDensity: 5,
      needleLength: 0.38,
      needleDensity: 5,
      showRoots: true,
      colorTrunk: '#5a3d2b',
      colorLeafMain: '#1e4d2b',
      colorLeafTip: '#65a30d',
      colorFlower: '#d97706',
    },
  },
  {
    id: 'williamsonia_bennettitalean',
    name: 'Williamsonia (Bennettitalea Columnar)',
    scientificName: 'Williamsonia gigas',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Jurásico] Bennettitalea de tronco columnar recto cubierto de escamas romboidales, brotes laterales cortos y penachos erguidos de frondas pinnadas.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'dragon_scales_cycad',
      tonalMode: 'natural_botanical',
      height: 3.4,
      radius: 0.26,
      gnarl: 0.06,
      leafScale: 1.05,
      leafDensity: 3,
      showRoots: false,
      colorTrunk: '#4a3c2e',
      colorLeafMain: '#2d5228',
      colorLeafTip: '#6b8c4e',
      colorFlower: '#a16207',
      colorAccent: '#78716c',
      patternScale: 1.45,
      patternContrast: 0.85,
      customElement: {
        id: 'el_williamsonia_bennettitalean',
        name: 'Williamsonia Jurásica',
        scientificName: 'Williamsonia gigas',
        description: 'Tronco columnar escamoso con brotes cortos y penachos erguidos de frondas pinnadas.',
        createdAt: 1732000000013,
        stemStructure: 'bennettitalean_branched_pillar',
        canopyElement: 'pinnate_fern_palm_fronds',
        surfaceElement: 'rhomboid_pinecone_scales',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 3,
        stemCount: 3,
        branchSpread: 0.85,
        thornDensity: 0.05,
        thornLength: 0.25,
        filamentCount: 0,
        filamentLength: 0.3,
        padLayers: 1,
        lobeCount: 3,
        cupDepth: 0.22,
        petalOpenness: 0.25,
      },
    },
  },
  {
    id: 'cycadeoidea_jurassic_cycad',
    name: 'Cycadeoidea (Barril Acorazado Jurásico)',
    scientificName: 'Cycadeoidea dacotica',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Jurásico-Cretácico] Tronco globular bajo acorazado en barril repleto de bases foliares romboidales, conos sésiles y penacho de frondas pinnadas.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'dragon_scales_cycad',
      tonalMode: 'natural_botanical',
      height: 1.6,
      radius: 0.56,
      gnarl: 0.06,
      leafScale: 1.25,
      leafDensity: 4,
      showRoots: false,
      colorTrunk: '#5c4028',
      colorLeafMain: '#1f5e2c',
      colorLeafTip: '#65a30d',
      colorFlower: '#d97706',
      colorAccent: '#ca8a04',
      customElement: {
        id: 'el_cycadeoidea_barrel',
        name: 'Cycadeoidea Acorazada',
        scientificName: 'Cycadeoidea dacotica',
        description: 'Barril bajo acorazado con conos sésiles y penacho radial de frondas pinnadas.',
        createdAt: 1732000000014,
        stemStructure: 'cycadeoidea_armored_barrel',
        canopyElement: 'pinnate_fern_palm_fronds',
        surfaceElement: 'armored_dragon_scales',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'none',
        spiralTurns: 1.0,
        spiralArms: 7,
        stemCount: 1,
        thornDensity: 0.15,
        thornLength: 0.35,
        filamentCount: 0,
        filamentLength: 0.3,
        padLayers: 1,
        lobeCount: 7,
        cupDepth: 0.35,
        petalOpenness: 0.55,
      },
    },
  },
  {
    id: 'dicksonia_jurassic_tree_fern',
    name: 'Dicksonia (Helecho Arbóreo Jurásico)',
    scientificName: 'Dicksonia antarctica fossilis',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Jurásico] Helecho arborescente clásico de sotobosque jurásico con tronco fibroso de raíces adventicias y roseta gigante de frondas arqueadas.',
    params: {
      engine: 'palm',
      foliageType: 'fronds_fern',
      barkType: 'braided_fibrous_bark',
      tonalMode: 'natural_botanical',
      height: 4.2,
      radius: 0.24,
      gnarl: 0.14,
      leafScale: 1.55,
      leafDensity: 5,
      leafBend: 0.65,
      showRoots: true,
      colorTrunk: '#3e2b1f',
      colorLeafMain: '#15803d',
      colorLeafTip: '#84cc16',
      colorFlower: '#65a30d',
    },
  },
  {
    id: 'tempskya_cretaceous_fern',
    name: 'Tempskya (Helecho Columnar Cretácico)',
    scientificName: 'Tempskya wesselii',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Cretácico] Helecho extinto de pseudotronco robusto de raíces entrelazadas con tupidos penachos brotando a lo largo de su mitad superior.',
    params: {
      engine: 'composed_custom',
      foliageType: 'ai_custom_element',
      barkType: 'braided_fibrous_bark',
      tonalMode: 'natural_botanical',
      height: 4.6,
      radius: 0.36,
      gnarl: 0.18,
      leafScale: 1.0,
      leafDensity: 5,
      showRoots: true,
      colorTrunk: '#523b28',
      colorLeafMain: '#2f6e24',
      colorLeafTip: '#a3e635',
      colorFlower: '#84cc16',
      colorAccent: '#65a30d',
      customElement: {
        id: 'el_tempskya_cretaceous',
        name: 'Tempskya Pseudotronco',
        scientificName: 'Tempskya wesselii',
        description: 'Columna trenzada de raíces fibrosas con pisos de frondas de helecho.',
        createdAt: 1732000000016,
        stemStructure: 'strangler_root_cage',
        canopyElement: 'pinnate_fern_palm_fronds',
        surfaceElement: 'strangler_root_web',
        hangingElement: 'none',
        synthesizedTipPrimitive: 'none',
        synthesizedBasalFoliage: 'fern_fiddleheads',
        spiralTurns: 1.0,
        spiralArms: 6,
        stemCount: 4,
        thornDensity: 0.0,
        thornLength: 0.4,
        filamentCount: 0,
        filamentLength: 0.4,
        padLayers: 4,
        lobeCount: 7,
        cupDepth: 0.35,
      },
    },
  },
  {
    id: 'metasequoia_cretaceous_giant',
    name: 'Metasequoia (Secuoya Cretácica Gigante)',
    scientificName: 'Metasequoia occidentalis',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Cretácico] Conífera fósil viviente con tronco gigantesco profundamente acanalado en contrafuertes basales y copa cónica plumosa.',
    params: {
      engine: 'monopodial',
      foliageType: 'needles_pectinate',
      crownShape: 'conical',
      barkType: 'fibrous_redwood',
      tonalMode: 'chlorophyll_variegated',
      height: 6.8,
      trunkClearHeight: 0.22,
      crownWidthRatio: 0.58,
      radius: 0.44,
      flare: 1.8,
      levels: 3,
      whorlBranches: 6,
      angle: 62,
      gnarl: 0.10,
      leafScale: 1.15,
      leafDensity: 5,
      needleLength: 0.42,
      needleDensity: 5,
      showRoots: true,
      rootLength: 1.35,
      colorTrunk: '#7c4328',
      colorLeafMain: '#3f7d20',
      colorLeafTip: '#bef264',
      colorFlower: '#d97706',
    },
  },
  {
    id: 'sabalites_cretaceous_fan_palm',
    name: 'Sabalites (Palmera Cretácica de Abanico)',
    scientificName: 'Sabalites carolinensis',
    category: 'Flora Prehistórica (Paleozoico & Mesozoico)',
    description: '[Mesozoico · Cretácico] Palmera angiosperma temprana de tronco anillado esbelto y espléndida corona radial de grandes frondas en abanico.',
    params: {
      engine: 'palm',
      foliageType: 'fronds_palmate',
      barkType: 'palm_rings',
      tonalMode: 'natural_botanical',
      height: 5.0,
      radius: 0.22,
      gnarl: 0.10,
      leafScale: 1.52,
      leafDensity: 5,
      leafBend: 0.45,
      showRoots: true,
      colorTrunk: '#6d5742',
      colorLeafMain: '#2e7d32',
      colorLeafTip: '#a3e635',
      colorFlower: '#f59e0b',
    },
  },
];
`;

fs.writeFileSync(prehistoricPath, prehistoricContent, 'utf8');
console.log(`✅ ${path.relative(ROOT, prehistoricPath)} actualizado con los 18 presets mejorados`);
console.log('🌿 Parche completado con éxito.');