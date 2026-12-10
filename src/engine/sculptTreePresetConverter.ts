import * as THREE from 'three';
import {
  CustomSculptTreeConfig,
  PolygonLOD,
  SculptControlPoint,
  SculptLimbArchetype,
  SculptLimbKind,
  SculptLimbNode,
  TonalShaderMode,
  TreeParams,
} from '../types/botany';
import { generateComposedBotanicalGeometry } from './composedElementGenerator';
import { evaluateCrownEnvelopeRatio } from './volumetricCanopy';
import { createBlankSculptConfig, createStarterSculptConfig } from './sculptTreePresets';
function seededRand(seedVal: number): () => number {
  let s = Math.abs(Math.floor(seedVal || 1)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}


function mapPresetFoliageToSculptLayers(
  p: TreeParams,
  base: CustomSculptTreeConfig
): void {
  const tonal: TonalShaderMode = p.tonalMode || 'natural_botanical';
  base.leaves.colorMain = p.colorLeafMain || '#2e7d32';
  base.leaves.colorTip = p.colorLeafTip || '#84cc16';
  base.leaves.tonalMode = tonal;
  base.leaves.translucency = p.translucency ?? 0.14;
  base.leaves.glossiness = p.wetnessGloss ?? 0.26;
  base.leaves.scale = THREE.MathUtils.clamp((p.leafScale || 1.0) * 0.85, 0.4, 2.2);

  base.flowers.colorPetal = p.colorFlower || p.colorLeafTip || '#f472b6';
  base.flowers.colorCenter = p.colorAccent || '#fde047';
  base.flowers.tonalMode = tonal;

  base.fruits.colorMain = p.colorFlower || '#dc2626';
  base.fruits.colorHighlight = p.colorAccent || '#fde047';
  base.fruits.tonalMode = tonal;

  base.seeds.colorMain = p.colorTrunk || '#784824';
  base.seeds.colorAccent = p.colorAccent || p.colorLeafTip || '#ca8a04';

  const ft = p.foliageType;
  const pidLower = (p.presetId || '').toLowerCase();
  if (ft === 'needles_scale') {
    base.leaves.shape = 'conifer_scales';
    base.seeds.enabled = (p.pineConeDensity ?? 0) > 0.15;
    base.seeds.type = 'pine_cones';
  } else if (ft.startsWith('needles_')) {
    base.leaves.shape = 'conifer_needles';
    base.seeds.enabled = (p.pineConeDensity ?? 0) > 0.15;
    base.seeds.type = 'pine_cones';
  } else if (ft === 'broadleaf_palmate') {
    base.leaves.shape = 'maple_palmate';
  } else if (ft === 'broadleaf_ginkgo') {
    base.leaves.shape = 'ginkgo_fan';
  } else if (ft === 'broadleaf_heart') {
    base.leaves.shape = 'heart_cordate';
  } else if (ft === 'broadleaf_lobed') {
    base.leaves.shape = 'broadleaf_oak_lobed';
  } else if (ft === 'broadleaf_ovate') {
    base.leaves.shape = 'broadleaf_ovate';
  } else if (ft === 'bamboo_lance') {
    base.leaves.shape = 'bamboo_culm_spray';
  } else if (ft === 'broadleaf_lanceolate' || ft === 'weeping_strands') {
    base.leaves.shape = 'lanceolate_willow';
    if (ft === 'weeping_strands') base.leaves.gravityDroop = 0.72;
  } else if (ft === 'fronds_palmate') {
    base.leaves.shape = 'palm_fan_washingtonia';
  } else if (ft === 'paddle_banana') {
    base.leaves.shape = pidLower.includes('traveler') || pidLower.includes('ravenala')
      ? 'palm_travelers_ravenala'
      : 'palm_banana_musa';
  } else if (ft === 'fronds_pinnate') {
    base.leaves.shape = pidLower.includes('phoenix') || pidLower.includes('date') || pidLower.includes('datilera')
      ? 'palm_date_phoenix'
      : pidLower.includes('queen') || pidLower.includes('syagrus') || pidLower.includes('reina')
      ? 'palm_queen_syagrus'
      : pidLower.includes('cycad') || pidLower.includes('cica')
      ? 'palm_cycad_stiff'
      : 'palm_pinnate_coconut';
  } else if (ft === 'fronds_fern') {
    base.leaves.shape = 'fern_pinna';
  } else if (ft === 'succulent_rosette') {
    base.leaves.shape = 'succulent_rosette_agave';
  } else if (ft === 'blossom_clusters') {
    base.leaves.shape = 'jasmine_compound';
    base.flowers.enabled = true;
    base.flowers.type = p.engine === 'weeping' ? 'wisteria_raceme' : 'climbing_rose_rosette';
    base.flowers.density = 0.72;
  } else if (ft === 'berry_clusters') {
    base.leaves.shape = 'jasmine_compound';
    base.fruits.enabled = true;
    base.fruits.type = 'berry_clusters';
    base.fruits.density = 0.65;
  } else if (ft === 'none') {
    base.leaves.enabled = false;
  }

  // Adjust from composed_custom canopy archetypes when converting complex presets
  if (p.engine === 'composed_custom' && p.customElement) {
    const c = p.customElement.canopyElement;
    if (c === 'conifer_needle_brushes') {
      base.leaves.shape = 'conifer_needles';
      base.seeds.enabled = true;
      base.seeds.type = 'pine_cones';
    } else if (c === 'palmate_maple_star_leaves') {
      base.leaves.shape = 'maple_palmate';
    } else if (c === 'fenestrated_monstera_leaves') {
      base.leaves.shape = 'monstera_fenestrated';
    } else if (c === 'pinnate_fern_palm_fronds' || c === 'prehistoric_strap_cycad_crown') {
      base.leaves.shape = 'fern_pinna';
      base.leaves.scale = Math.max(1.05, base.leaves.scale);
    } else if (c === 'whorled_calamites_plumes') {
      base.leaves.shape = 'lanceolate_willow';
      base.leaves.minBranchLevel = 0;
    } else if (c === 'caladium_heart_leaf_cluster') {
      base.leaves.shape = 'heart_cordate';
    } else if (c === 'hanging_bell_cluster') {
      if (p.engine !== 'composed_custom') {
        base.flowers.enabled = true;
        base.flowers.type = 'wisteria_raceme';
        base.flowers.density = 0.75;
      }
    } else if (
      c === 'lotus_magnolia_corolla_crown' ||
      c === 'spotted_orchid_labellum_corolla' ||
      c === 'custom_flower_corolla' ||
      c === 'passionflower_filament_corona'
    ) {
      if (p.engine !== 'composed_custom') {
        base.flowers.enabled = true;
        base.flowers.type =
          c === 'passionflower_filament_corona'
            ? 'passionflower_corona'
            : c === 'spotted_orchid_labellum_corolla'
            ? 'orchid_cascade'
            : 'clematis_star_bloom';
        base.flowers.density = 0.72;
      }
      base.leaves.minBranchLevel = 0;
    } else if (c === 'dehiscent_seed_pods_coronas') {
      base.seeds.enabled = true;
      base.seeds.type = 'hanging_pods';
    }
  }
}

/**
 * Converts ANY catalog preset into a fully editable 3D sculpted skeleton + materials + layers.
 */
export function extractSculptConfigFromPreset(
  p: TreeParams,
  _lod: PolygonLOD,
  presetName?: string
): CustomSculptTreeConfig {
  const rand = seededRand(p.seed || 42);
  const cfg = createBlankSculptConfig();
  cfg.sourcePresetId = p.presetId;
  cfg.sourcePresetName = presetName || p.presetId;
  cfg.trunkBarkType = p.barkType || 'fissured';
  cfg.trunkColor = p.colorTrunk || '#5c4033';
  cfg.trunkSecondaryColor =
    '#' + new THREE.Color(cfg.trunkColor).offsetHSL(0.015, -0.05, 0.11).getHexString();
  cfg.trunkRoughness = p.barkRoughness ?? 0.84;
  cfg.trunkVariation = THREE.MathUtils.clamp((p.gnarl ?? 0.35) * 0.85, 0.15, 0.9);
  cfg.rootsEnabled = p.showRoots !== false;
  cfg.autoRootsCount = Math.max(0, Math.min(10, Math.round(p.rootCount ?? 5)));
  cfg.rootBarkType = p.barkType || 'fissured';
  cfg.rootColor = p.colorTrunk || '#4f3524';
  cfg.rootLength = p.rootLength ?? 1.15;
  cfg.rootThickness = p.rootThickness ?? 1.0;
  cfg.gravityStrength = THREE.MathUtils.clamp(-(p.gravity ?? 0.05) * 0.35 + (p.engine === 'weeping' ? 0.35 : 0.12), -0.8, 1.2);
  cfg.windDirectionDeg = p.windDirectionDeg ?? 30;
  cfg.autoSubTwigsDensity = 0.65;
  cfg.leaves.minBranchLevel = 1;
  cfg.leaves.onlyOnTips = true;
  cfg.leaves.density = 0.85;
  cfg.flowers.minBranchLevel = 1;
  cfg.fruits.minBranchLevel = 1;
  cfg.seeds.minBranchLevel = 1;

  mapPresetFoliageToSculptLayers(p, cfg);

  const limbs: SculptLimbNode[] = [];
  let idCounter = 1;
  const nextId = (prefix: string) => `${prefix}_${idCounter++}`;

  if (p.engine === 'composed_custom') {
    const composedRes = generateComposedBotanicalGeometry(p, 'low', 0.65, rand);
    const curves = composedRes.skeletonCurves || [];
    // Dispose temporary generated geometries cleanly to prevent WebGL/heap waste
    composedRes.bodyGeometries.forEach((g) => g.dispose());
    composedRes.detailGeometries.forEach((g) => g.dispose());

    const maxCurves = Math.min(curves.length, 52);
    const createdMeta: { id: string; curve: THREE.CatmullRomCurve3; level: number }[] = [];

    for (let i = 0; i < maxCurves; i++) {
      const entry = curves[i];
      const startPt = entry.curve.getPointAt(0);
      let parentId: string | null = null;
      let parentT = 0;
      let bestDist = Infinity;
      let level = i === 0 ? 0 : 1;

      for (const prev of createdMeta) {
        const samples = 14;
        for (let s = 0; s <= samples; s++) {
          const st = s / samples;
          const dist = prev.curve.getPointAt(st).distanceTo(startPt);
          if (dist < bestDist) {
            bestDist = dist;
            if (dist < Math.max(0.75, (p.radius || 0.25) * 3.5)) {
              parentId = prev.id;
              parentT = st;
              level = Math.min(2, prev.level + 1);
            }
          }
        }
      }

      if (i > 0 && !parentId && createdMeta.length > 0) {
        parentId = createdMeta[0].id;
        parentT = 0.65;
        level = 1;
      }

      const ptCount = level === 0 ? 5 : 3;
      const pts: SculptControlPoint[] = [];
      for (let k = 0; k < ptCount; k++) {
        const vec = entry.curve.getPointAt(k / (ptCount - 1));
        pts.push({
          x: Number(vec.x.toFixed(3)),
          y: Number(vec.y.toFixed(3)),
          z: Number(vec.z.toFixed(3)),
        });
      }

      const id = nextId(level === 0 ? 'trunk' : level === 1 ? 'branch' : 'twig');
      const kind: SculptLimbKind = level === 0 ? 'trunk' : level === 1 ? 'branch' : 'twig';
      limbs.push({
        id,
        kind,
        parentId,
        parentT,
        level,
        points: pts,
        radiusStart: Math.max(0.012, Number(entry.rStart.toFixed(3))),
        radiusEnd: Math.max(0.006, Number(entry.rEnd.toFixed(3))),
        gnarl: p.gnarl ?? 0.3,
        gravityWeight: 0,
      });
      createdMeta.push({ id, curve: entry.curve, level });
    }
  } else if (p.engine === 'palm') {
    cfg.activeLimbArchetype = 'palm';
    cfg.rootStyle = 'palm_fibrous';
    const H = Math.max(2.0, p.height || 5.5);
    const trunkId = nextId('trunk');
    const curvePts: SculptControlPoint[] = [
      { x: 0, y: 0, z: 0 },
      { x: p.gnarl * 0.45, y: H * 0.35, z: p.gnarl * 0.2 },
      { x: p.gnarl * 0.85, y: H * 0.72, z: -p.gnarl * 0.15 },
      { x: p.gnarl * 0.95, y: H, z: 0 },
    ];
    limbs.push({
      id: trunkId,
      kind: 'trunk',
      parentId: null,
      parentT: 0,
      level: 0,
      points: curvePts,
      radiusStart: p.radius || 0.26,
      radiusEnd: (p.radius || 0.26) * 0.58,
      gnarl: p.gnarl ?? 0.25,
      gravityWeight: 0,
      limbArchetype: 'palm',
      barkTypeOverride: cfg.trunkBarkType,
      colorOverride: cfg.trunkColor,
      secondaryColorOverride: cfg.trunkSecondaryColor,
      leafShapeOverride: cfg.leaves.shape,
      leafTonalModeOverride: cfg.leaves.tonalMode,
      leafColorMainOverride: cfg.leaves.colorMain,
      leafColorTipOverride: cfg.leaves.colorTip,
    });
  } else if (p.engine === 'bamboo') {
    const H = Math.max(2.0, p.height || 5.0);
    const culms = Math.max(3, Math.min(7, p.branchCount + 2));
    for (let c = 0; c < culms; c++) {
      const ang = (c / culms) * Math.PI * 2;
      const dist = c === 0 ? 0 : (p.radius || 0.2) * 2.2;
      const lean = H * 0.14;
      limbs.push({
        id: nextId('trunk'),
        kind: 'trunk',
        parentId: null,
        parentT: 0,
        level: 0,
        points: [
          { x: Math.cos(ang) * dist, y: 0, z: Math.sin(ang) * dist },
          { x: Math.cos(ang) * (dist + lean * 0.35), y: H * 0.48, z: Math.sin(ang) * (dist + lean * 0.35) },
          { x: Math.cos(ang) * (dist + lean), y: H * (0.78 + (c % 2) * 0.18), z: Math.sin(ang) * (dist + lean) },
        ],
        radiusStart: (p.radius || 0.22) * 0.45,
        radiusEnd: (p.radius || 0.22) * 0.22,
        gnarl: 0.12,
        gravityWeight: 0,
      });
    }
    cfg.leaves.minBranchLevel = 0;
  } else {
    // Trace sympodial / monopodial / weeping / shrub / generic tree skeleton cleanly (capped ~52 limbs)
    const H = Math.max(2.0, p.height || 6.0);
    const maxTraceLevel = Math.min(2, Math.max(1, (p.levels || 3) - 1));
    const branchAngleRad = ((p.angle || 36) * Math.PI) / 180;
    const stems = p.engine === 'shrub' ? Math.max(3, Math.min(5, p.branchCount + 1)) : 1;
    const GOLDEN_ANGLE = 2.39996323;

    const traceBranch = (
      mat: THREE.Matrix4,
      level: number,
      length: number,
      rad: number,
      parentId: string | null,
      parentT: number
    ) => {
      if (limbs.length >= 52) return;
      const steps = level === 0 ? 4 : 3;
      const stepLen = length / steps;
      const currMat = mat.clone();
      const pts: SculptControlPoint[] = [];
      const pStart = new THREE.Vector3().setFromMatrixPosition(currMat);
      pts.push({ x: Number(pStart.x.toFixed(3)), y: Number(pStart.y.toFixed(3)), z: Number(pStart.z.toFixed(3)) });

      const curveStr = (p.gnarl ?? 0.3) * 0.28 + (p.noise ?? 0.15) * 0.22;
      const childSpawns: { mat: THREE.Matrix4; t: number; rad: number }[] = [];

      for (let s = 0; s < steps; s++) {
        currMat.multiply(new THREE.Matrix4().makeTranslation(0, stepLen, 0));
        currMat.multiply(
          new THREE.Matrix4().makeRotationFromEuler(
            new THREE.Euler(
              (rand() - 0.5) * curveStr,
              (rand() - 0.5) * curveStr * 0.4,
              (rand() - 0.5) * curveStr
            )
          )
        );
        const pt = new THREE.Vector3().setFromMatrixPosition(currMat);
        pts.push({ x: Number(pt.x.toFixed(3)), y: Number(pt.y.toFixed(3)), z: Number(pt.z.toFixed(3)) });

        if (level < maxTraceLevel && s >= Math.floor(steps * (p.trunkSplitHeight || 0.35)) && s < steps - 1 && limbs.length < 44) {
          const sMat = currMat.clone();
          sMat.multiply(new THREE.Matrix4().makeRotationY(s * GOLDEN_ANGLE + rand() * 0.8));
          sMat.multiply(new THREE.Matrix4().makeRotationZ(branchAngleRad * 0.92));
          childSpawns.push({ mat: sMat, t: (s + 1) / steps, rad: rad * 0.52 });
        }
      }

      const id = nextId(level === 0 ? 'trunk' : level === 1 ? 'branch' : 'twig');
      const kind: SculptLimbKind = level === 0 ? 'trunk' : level === 1 ? 'branch' : 'twig';
      const endRad = Math.max(0.008, rad * (level === 0 ? 0.55 : 0.45));

      limbs.push({
        id,
        kind,
        parentId,
        parentT,
        level,
        points: pts,
        radiusStart: Math.max(0.012, Number(rad.toFixed(3))),
        radiusEnd: Number(endRad.toFixed(3)),
        gnarl: p.gnarl ?? 0.3,
        gravityWeight: level > 0 && p.engine === 'weeping' ? 0.45 : 0,
      });

      if (level < maxTraceLevel && limbs.length < 50) {
        for (const sp of childSpawns) {
          const posNow = new THREE.Vector3().setFromMatrixPosition(sp.mat);
          const normH = THREE.MathUtils.clamp((posNow.y - H * 0.2) / Math.max(0.5, H * 0.8), 0, 1);
          const envS = 0.65 + evaluateCrownEnvelopeRatio(p.crownShape || 'spherical', normH) * 0.5;
          traceBranch(sp.mat, level + 1, length * (p.decay || 0.72) * 0.85 * envS, sp.rad, id, sp.t);
        }

        const children = Math.max(2, Math.min(4, p.branchCount || 3));
        const baseSpin = rand() * Math.PI * 2;
        for (let i = 0; i < children && limbs.length < 52; i++) {
          const cMat = currMat.clone();
          cMat.multiply(new THREE.Matrix4().makeRotationY(baseSpin + (i / children) * Math.PI * 2 + (rand() - 0.5) * 0.3));
          cMat.multiply(new THREE.Matrix4().makeRotationZ(branchAngleRad * (i === 0 ? 0.38 : 0.85)));
          // Leonardo da Vinci's pipe model: leader continues upward at 0.82, laterals at 0.55
          const childRad = i === 0 ? endRad * 0.82 : endRad * (0.62 / Math.sqrt(Math.max(1, children - 1)));
          traceBranch(
            cMat,
            level + 1,
            length * (p.decay || 0.72) * (i === 0 ? 1.05 : 0.88),
            childRad,
            id,
            1.0
          );
        }
      }
    };

    for (let st = 0; st < stems; st++) {
      const stMat = new THREE.Matrix4();
      if (stems > 1) {
        stMat.multiply(new THREE.Matrix4().makeRotationY((st / stems) * Math.PI * 2));
        stMat.multiply(new THREE.Matrix4().makeRotationZ(0.24));
      }
      traceBranch(stMat, 0, H * (p.engine === 'shrub' ? 0.38 : 0.46), (p.radius || 0.28) * (p.engine === 'shrub' ? 0.65 : 1), null, 0);
    }

    // Apply existing freehand spline offset onto the primary trunk if the preset used one
    if (p.freehandSplinePts && p.freehandSplinePts.length >= 2 && limbs.length > 0 && limbs[0].kind === 'trunk') {
      const sCurve = new THREE.CatmullRomCurve3(
        p.freehandSplinePts.map((pt) => new THREE.Vector3(pt.x * H, pt.y * H, pt.z * H))
      );
      const tLimb = limbs[0];
      tLimb.points = tLimb.points.map((_, idx) => {
        const u = idx / Math.max(1, tLimb.points.length - 1);
        const v = sCurve.getPointAt(THREE.MathUtils.clamp(u * 0.55, 0, 1));
        return { x: Number(v.x.toFixed(3)), y: Number(v.y.toFixed(3)), z: Number(v.z.toFixed(3)) };
      });
    }
  }

  if (limbs.length === 0) {
    return createStarterSculptConfig();
  }

  // Freeze initial per-limb shaders on converted presets so drawing extra trunks never alters converted ones
  const frozenArch: SculptLimbArchetype =
    p.engine === 'palm'
      ? 'palm'
      : p.engine === 'bamboo'
      ? 'bamboo'
      : p.engine === 'cactus'
      ? 'cactus'
      : 'wood';
  cfg.activeLimbArchetype = frozenArch;
  cfg.limbs = limbs.map((l) => ({
    ...l,
    limbArchetype: l.limbArchetype || frozenArch,
    barkTypeOverride: l.barkTypeOverride || (l.kind === 'root' ? cfg.rootBarkType : cfg.trunkBarkType),
    colorOverride: l.colorOverride || (l.kind === 'root' ? cfg.rootColor : cfg.trunkColor),
    secondaryColorOverride: l.secondaryColorOverride || cfg.trunkSecondaryColor,
    leafTonalModeOverride: l.leafTonalModeOverride || cfg.leaves.tonalMode,
    leafColorMainOverride: l.leafColorMainOverride || cfg.leaves.colorMain,
    leafColorTipOverride: l.leafColorTipOverride || cfg.leaves.colorTip,
  }));
  return cfg;
}
