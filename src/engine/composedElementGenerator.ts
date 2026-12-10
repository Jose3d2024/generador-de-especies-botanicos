import * as THREE from 'three';

import {
  TreeParams,
  PolygonLOD,
  CustomBotanicalElement,
  IvyLeafShape,
} from '../types/botany';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from './foliageGenerator';

import {
  computeTwistFreeFrames,
} from './alienFloraGenerator';

import {
  buildSculptedVineLeaf,
  buildSculptedVineFlower,
} from './vineBotanyPrimitives';

import {
  buildSculptedCrystalPrismCrown,
  buildSculptedSphericalBubbleUmbel,
} from './composed/exotic';

import {
  buildSculptedFlowerCorollaOrBud,
  buildSculptedHangingBellCluster,
  buildSculptedProceduralLatheHead,
  buildSculptedRadiatingFloretHead,
  buildSpottedOrchidLabellumCorolla,
} from './composed/flowers';

import {
  buildCustomElementFoliageCluster,
} from './composed/foliageCluster';

import {
  buildSculptedBarkMossMantle,
  buildSculptedCloudCushionCore,
  buildSculptedUmbrellaFungiCap,
} from './composed/fungiMoss';

import {
  applyHangingElementGeometries,
} from './composed/hanging';

import {
  buildCustomContouredLeaf,
  buildSculptedFleshyClawBlade,
} from './composed/leafBlades';

import {
  buildSculptedSplineLeafCrown,
} from './composed/leaves';

import {
  applyPhotoEnvelopeToGeometries,
} from './composed/photoEnvelope';

import {
  DEFAULT_CUSTOM_ELEMENT,
  LOD_MULT,
  ResolvedInstanceColors,
  ActiveStemTubeOverrides,
  applyParametricTrunkDeform,
  buildDeformedStemCurve,
  buildSmoothCurveTube,
  colorizeGeometryByHeight,
  evalWorldSpineOffset,
  resolveInstanceColors,
  resolveMossPalette,
  resolveStemColor,
  setActiveStemTubeOverrides,
} from './composed/shared';
import { buildCustomLeafCluster, buildCustomLeafGeometry } from './customLeafBuilder';
import { buildCustomFlowerGeometry } from './composed/flowerBuilder';
import { DEFAULT_CUSTOM_FLOWER_DESIGN } from '../data/flowerLibrary';
import { DEFAULT_CUSTOM_LEAF_DESIGN } from '../data/leafLibrary';

import {
  applySurfaceElementGeometries,
} from './composed/surfaces';

import {
  buildSynthesizedBasalFoliage,
} from './composed/tipPrimitives';

export {
  DEFAULT_CUSTOM_ELEMENT,
} from './composed/shared';
export {
  buildCustomElementFoliageCluster,
} from './composed/foliageCluster';
export {
  TIP_SIGNATURE_PALETTES,
  buildIsolatedTipPreviewGroup,
} from './composed/tipPrimitives';
export {
  buildIsolatedSurfacePreviewGroup,
} from './composed/surfaces';
export {
  buildIsolatedHangingPreviewGroup,
} from './composed/hanging';

/**
 * Master 4-Layer Combinatorial & Generative Part Synthesis Model Generator:
 * Guarantees 100% physical welding between roots, herbaceous/woody stems, basal grass/rosette blades,
 * spherical bubble umbels, radiating floret heads, hanging bell clusters, crystal crowns,
 * flower buds, umbrella/fungi colonies, claw rosettes, bonsai cloud pads, and hanging tendrils/filaments.
 */
export function generateComposedBotanicalGeometry(
  p: TreeParams,
  lod: PolygonLOD,
  meshDensity: number,
  rand: () => number
): {
  bodyGeometries: THREE.BufferGeometry[];
  detailGeometries: THREE.BufferGeometry[];
  skeletonCurves: { curve: THREE.CatmullRomCurve3; rStart: number; rEnd: number }[];
  canopyNodes: {
    pos: THREE.Vector3;
    radius: number;
    stemRadius: number;
    dir: THREE.Vector3;
    isPrimaryApex?: boolean;
  }[];
} {
  const bodyGeometries: THREE.BufferGeometry[] = [];
  const detailGeometries: THREE.BufferGeometry[] = [];

  const el: CustomBotanicalElement = p.customElement || DEFAULT_CUSTOM_ELEMENT;
  const densityMult = THREE.MathUtils.clamp(
    LOD_MULT[lod] * (meshDensity || 1.0),
    0.25,
    2.2
  );

  const H = Math.max(1.6, p.height || 5.0);
  const R = Math.max(0.12, p.radius || 0.34);
  const leafScale = THREE.MathUtils.clamp(p.leafScale || 1.15, 0.4, 2.4);
  const gnarl = THREE.MathUtils.clamp(el.trunkBentS ?? p.gnarl ?? 0.45, 0.05, 0.95);

  const allowsCustomSynthTopology =
    !el.canopyElement ||
    el.canopyElement === 'procedural_lathe_head' ||
    el.canopyElement === 'custom_spline_leaf_crown' ||
    el.canopyElement === 'custom_flower_corolla' ||
    el.canopyElement === 'custom_leaf_lamina';

  const isSynthesizedFloralOrUmbelHead =
    el.canopyElement === 'spherical_bubble_umbel' ||
    el.canopyElement === 'radiating_floret_head' ||
    el.canopyElement === 'hanging_bell_cluster' ||
    el.canopyElement === 'crystal_prism_crown' ||
    el.canopyElement === 'procedural_lathe_head' ||
    (allowsCustomSynthTopology &&
      el.synthesizedHeadTopology !== undefined &&
      el.synthesizedHeadTopology !== 'none');

  const elText = `${el.name || ''} ${el.scientificName || ''} ${el.description || ''} ${el.aiNewPartsReport || ''}`.toLowerCase();
  // Only treat as pure moss-mantle deadwood when canopyElement IS 'moss_velvet_mantle'
  // (NEVER hijack explicit foliage canopies like conifer_needle_brushes, cloud_bonsai_pads, etc. just because tip is bryophyte_moss_pad!)
  const isMossyDeadwoodTrunk =
    el.canopyElement === 'moss_velvet_mantle' ||
    (el.stemStructure === 'serpentine_mossy_deadwood' &&
      (!el.canopyElement || el.canopyElement === 'custom_leaf_lamina'));

  const isHerbaceousStalk =
    !isMossyDeadwoodTrunk &&
    el.stemStructure !== 'multi_stalk_umbel_colony' &&
    el.canopyElement !== 'coral_clavaria_fingers' &&
    el.canopyElement !== 'crater_tentacle_anemone' &&
    (el.stemStructure === 'herbaceous_curved_stalk' ||
      el.stemStructure === 'swollen_ovary_calyx_stem' ||
      (isSynthesizedFloralOrUmbelHead &&
        el.stemStructure !== 'scaled_armored_caudex' &&
        el.stemStructure !== 'braided_helix_trunks' &&
        el.stemStructure !== 'gnarled_bonsai' &&
        el.stemStructure !== 'baobab_pachycaul_bottle' &&
        el.stemStructure !== 'sympodial_tree' &&
        el.stemStructure !== 'ebony_fluted_bonsai_arch'));

  const colTrunk = resolveStemColor(
    p.colorTrunk || (isHerbaceousStalk ? '#2f6e24' : '#583e2a'),
    isHerbaceousStalk,
    isMossyDeadwoodTrunk
  );
  const colTrunkDark =
    '#' + new THREE.Color(colTrunk).multiplyScalar(0.62).getHexString();

  const mossPalette = isMossyDeadwoodTrunk
    ? resolveMossPalette(p.colorLeafMain, p.colorLeafTip)
    : null;

  const colLeafMain = mossPalette ? mossPalette.midMoss : p.colorLeafMain || '#f97316';
  const colLeafDark = mossPalette
    ? mossPalette.deepMoss
    : '#' + new THREE.Color(colLeafMain).multiplyScalar(0.48).getHexString();
  const colLeafTip = mossPalette ? mossPalette.tipMoss : p.colorLeafTip || '#f472b6';
  const colFlower = mossPalette ? mossPalette.midMoss : p.colorFlower || colLeafTip;
  const colAccent = mossPalette ? mossPalette.tipMoss : p.colorAccent || '#38bdf8';

  const radialSegs = el.radialSides
    ? Math.max(3, Math.min(64, Math.round(el.radialSides)))
    : Math.max(6, Math.round(10 * densityMult));
  const iso = p.isolatedPartPreview || 'none';
  const mainStemCurves: { curve: THREE.CatmullRomCurve3; rStart: number; rEnd: number }[] = [];
  const canopyAttachmentNodes: {
    pos: THREE.Vector3;
    radius: number;
    stemRadius: number;
    dir: THREE.Vector3;
    isPrimaryApex?: boolean;
    instanceColor?: ResolvedInstanceColors;
  }[] = [];

  const isClawOrCrownRosette =
    el.stemStructure === 'thorny_horn_crown' || el.stemStructure === 'rosette_cluster';
  const isFloralBudCanopy =
    el.canopyElement === 'custom_flower_corolla' ||
    el.canopyElement === 'spotted_orchid_labellum_corolla' ||
    el.canopyElement === 'giant_arum_spathe_spadix' ||
    el.canopyElement === 'toothed_venus_jaw_trap' ||
    el.canopyElement === 'crater_tentacle_anemone' ||
    el.canopyElement === 'conical_floral_spike' ||
    el.canopyElement === 'perforated_blossom_urn' ||
    el.canopyElement === 'caladium_heart_leaf_cluster' ||
    el.canopyElement === 'king_protea_crown' ||
    el.canopyElement === 'curled_horn_rosette' ||
    el.canopyElement === 'spiny_crater_dragon_orb' ||
    el.canopyElement === 'lacy_veil_spiked_mushroom' ||
    isSynthesizedFloralOrUmbelHead;
  const isMultiStalkColony = el.stemStructure === 'multi_stalk_umbel_colony';
  const isSoftLeafCanopy =
    isMossyDeadwoodTrunk ||
    el.canopyElement === 'cloud_bonsai_pads' ||
    el.canopyElement === 'conifer_needle_brushes' ||
    el.canopyElement === 'stem_hugging_leaves' ||
    el.canopyElement === 'moss_velvet_mantle' ||
    el.canopyElement === 'whorled_calamites_plumes' ||
    el.canopyElement === 'thorn_spur_clusters' ||
    (el.canopyElement === 'custom_leaf_lamina' && !isSynthesizedFloralOrUmbelHead);

  // ═══════════════════════════════════════════════════════════════════════════
  // ISOLATED PART PREVIEW MODES (Taller 3D individual part sculpting)
  // ═══════════════════════════════════════════════════════════════════════════
  if (iso === 'leaf') {
    const leafDesign = p.customLeaf || DEFAULT_CUSTOM_LEAF_DESIGN;
    const showcaseLen = THREE.MathUtils.clamp((p.leafScale || 1.0) * 1.22, 0.85, 1.55);
    const leafGeo = ensureStandardAttributes(
      buildCustomLeafGeometry(leafDesign, showcaseLen, 'ultra', rand)
    );
    detailGeometries.push(leafGeo);
    return { bodyGeometries: [], detailGeometries, skeletonCurves: [], canopyNodes: [] };
  }

  if (iso === 'flower') {
    const flowerDesign = p.customFlower || DEFAULT_CUSTOM_FLOWER_DESIGN;
    const flowerGeos = buildCustomFlowerGeometry(flowerDesign, { densityMult, rand });
    for (const fg of flowerGeos) detailGeometries.push(ensureStandardAttributes(fg));
    return { bodyGeometries, detailGeometries, skeletonCurves: [], canopyNodes: [] };
  }

  if (iso === 'surface') {
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05 * gnarl, 1.5, 0),
      new THREE.Vector3(0, 3.0, 0),
    ];
    const colCurve = new THREE.CatmullRomCurve3(pts);
    bodyGeometries.push(
      buildSmoothCurveTube(
        pts,
        0.4,
        0.32,
        Math.max(14, Math.round(18 * densityMult)),
        radialSegs,
        colTrunkDark,
        colTrunk,
        rand,
        Math.max(3, Math.round(el.fluteCount ?? 6)),
        0.08,
        false,
        { capTop: true, capBottom: true }
      )
    );
    mainStemCurves.push({ curve: colCurve, rStart: 0.4, rEnd: 0.32 });
    applySurfaceElementGeometries(
      el.surfaceElement,
      mainStemCurves,
      bodyGeometries,
      detailGeometries,
      colTrunk,
      colTrunkDark,
      colLeafMain,
      colLeafTip,
      colFlower,
      colAccent,
      leafScale,
      densityMult,
      el.thornDensity ?? 0.35,
      el.thornLength ?? 0.9,
      rand,
      el.thornCurvature ?? 0.3
    );
    return { bodyGeometries, detailGeometries, skeletonCurves: mainStemCurves, canopyNodes: [] };
  }

  if (iso === 'hanging') {
    const pts = [
      new THREE.Vector3(-1.35, 2.55, 0),
      new THREE.Vector3(0, 2.75, 0),
      new THREE.Vector3(1.35, 2.55, 0),
    ];
    const barCurve = new THREE.CatmullRomCurve3(pts);
    bodyGeometries.push(
      buildSmoothCurveTube(
        pts,
        0.12,
        0.09,
        12,
        Math.max(6, Math.min(16, radialSegs)),
        colTrunkDark,
        colTrunk,
        rand,
        4,
        0.05,
        false
      )
    );
    const barEntry = { curve: barCurve, rStart: 0.12, rEnd: 0.09 };
    mainStemCurves.push(barEntry);
    applyHangingElementGeometries(
      el.hangingElement === 'none' ? 'weeping_filaments' : el.hangingElement,
      Math.max(1, Math.round((el.filamentCount ?? 24) * Math.min(1.4, densityMult))),
      THREE.MathUtils.clamp(el.filamentLength ?? 1.2, 0.2, 3.5),
      [barEntry],
      3.2,
      0.25,
      leafScale,
      colTrunk,
      colTrunkDark,
      colLeafMain,
      colLeafTip,
      colFlower,
      colAccent,
      bodyGeometries,
      detailGeometries,
      rand,
      [barEntry]
    );
    return { bodyGeometries, detailGeometries, skeletonCurves: mainStemCurves, canopyNodes: [] };
  }

  if (iso === 'branches') {
    setActiveStemTubeOverrides({
      radialSides: el.radialSides,
      profile: el.crossSectionProfile,
      fluteCount: el.fluteCount,
      radialDepth: el.radialDepth,
      twistTurns: el.twistAngle,
      taperRatio: el.taperRatio,
      capTop: true,
      totalHeight: H,
      baseRadius: R,
    });
    try {
      const collarH = Math.max(0.45, H * 0.1);
      const collarPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, collarH * 0.5, 0),
        new THREE.Vector3(0, collarH, 0),
      ];
      const collarR0 = Math.max(0.14, R * 0.95);
      const collarR1 = Math.max(0.1, R * 0.65);
      bodyGeometries.push(
        buildSmoothCurveTube(
          collarPts,
          collarR0,
          collarR1,
          8,
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          Math.max(3, Math.round(el.fluteCount ?? 6)),
          0.1,
          false
        )
      );
      const forkOrigin = new THREE.Vector3(0, collarH, 0);
      const boughCount = Math.max(
        2,
        Math.min(12, Math.round(el.primaryBranchCount ?? p.branchCount ?? 5))
      );
      const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 0.85, 0.4, 1.4);
      const droop = THREE.MathUtils.clamp(el.branchDroop ?? 0.1, 0, 0.85);
      const chaos = THREE.MathUtils.clamp(el.branchChaos ?? 0, 0, 1);

      for (let b = 0; b < boughCount; b++) {
        const bYaw =
          (b / boughCount) * Math.PI * 2 +
          (rand() - 0.5) * (0.2 + chaos * 0.9);
        const bSpread =
          H *
          (0.28 + (b % 2) * 0.1) *
          spreadMult *
          (1 + (rand() - 0.5) * chaos * 0.5);
        const bRise = H * (0.36 + (rand() - 0.5) * chaos * 0.16);

        const pts: THREE.Vector3[] = [new THREE.Vector3(0, collarH - collarR1 * 0.45, 0)];
        for (let s = 0; s <= 4; s++) {
          const st = s / 4;
          const kinkYaw = bYaw + Math.sin(st * Math.PI * 2.2 + b) * 0.28 * chaos;
          const reach = bSpread * st;
          const archY =
            forkOrigin.y +
            bRise * Math.pow(st, 0.72) -
            H * 0.28 * droop * Math.pow(st, 1.65) +
            Math.sin(st * Math.PI * 2.0 + b * 1.3) * H * 0.05 * chaos;
          pts.push(
            new THREE.Vector3(
              forkOrigin.x + Math.cos(kinkYaw) * reach,
              Math.max(0.08, archY),
              forkOrigin.z + Math.sin(kinkYaw) * reach
            )
          );
        }

        const bRStart = collarR1 * 0.68;
        const bREnd = bRStart * 0.24;
        bodyGeometries.push(
          buildSmoothCurveTube(
            pts,
            bRStart,
            bREnd,
            Math.max(12, Math.round(16 * densityMult)),
            radialSegs,
            colTrunkDark,
            colTrunk,
            rand,
            5,
            0.1,
            false
          )
        );
        const bCurve = new THREE.CatmullRomCurve3(pts);
        mainStemCurves.push({ curve: bCurve, rStart: bRStart, rEnd: bREnd });

        const subCount = chaos > 0.45 ? 2 : 1;
        for (let sc = 0; sc < subCount; sc++) {
          const side = sc % 2 === 0 ? 1 : -1;
          const tAttach = 0.45 + sc * 0.22;
          const subOrigin = bCurve.getPointAt(tAttach);
          const subYaw = bYaw + side * (0.55 + rand() * 0.35 * (0.5 + chaos));
          const subLen = bSpread * (0.45 + rand() * 0.18);
          const subPts = [
            subOrigin.clone(),
            new THREE.Vector3(
              subOrigin.x + Math.cos(subYaw) * subLen * 0.52,
              Math.max(0.08, subOrigin.y + subLen * (0.24 - droop * 0.35)),
              subOrigin.z + Math.sin(subYaw) * subLen * 0.52
            ),
            new THREE.Vector3(
              subOrigin.x + Math.cos(subYaw + side * 0.15 * chaos) * subLen,
              Math.max(0.06, subOrigin.y + subLen * (0.35 - droop * 0.72)),
              subOrigin.z + Math.sin(subYaw + side * 0.15 * chaos) * subLen
            ),
          ];
          bodyGeometries.push(
            buildSmoothCurveTube(
              subPts,
              bRStart * 0.44,
              bREnd * 0.42,
              8,
              Math.max(5, radialSegs - 2),
              colTrunkDark,
              colTrunk,
              rand,
              4,
              0.08,
              true
            )
          );
        }
      }
    } finally {
      setActiveStemTubeOverrides(null);
    }

    return { bodyGeometries, detailGeometries: [], skeletonCurves: mainStemCurves, canopyNodes: [] };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // DIRECT IMAGE-TO-3D RECONSTRUCTION ENGINE ('photo_sculpted_reconstruction')
  // Builds an exact 3D sculpted volume + curved stem + radial petals directly
  // from the photo's 16-slice silhouette and 16x16 foreground pixel color map!
  // ═══════════════════════════════════════════════════════════════════════════
  if (
    el.canopyElement === 'photo_sculpted_reconstruction' &&
    el.photoSculptData &&
    Array.isArray(el.photoSculptData.slices) &&
    el.photoSculptData.slices.length >= 6
  ) {
    const bp = el.photoSculptData;
    const totalH = Math.max(1.8, H);
    const totalW = totalH / Math.max(0.48, Math.min(2.4, bp.aspectRatio || 1.0));
    const openness = THREE.MathUtils.clamp(el.petalOpenness ?? 0.68, 0, 1);
    const scaleMult = THREE.MathUtils.clamp(leafScale || 1.0, 0.45, 2.2);

    const gridW = Math.max(2, bp.colorGridW || 16);
    const gridH = Math.max(2, bp.colorGridH || 16);
    const tmpC00 = new THREE.Color();
    const tmpC10 = new THREE.Color();
    const tmpC01 = new THREE.Color();
    const tmpC11 = new THREE.Color();
    const tmpC0 = new THREE.Color();
    const tmpC1 = new THREE.Color();

    const samplePhotoColor = (uNorm: number, vNorm: number): THREE.Color => {
      const u = THREE.MathUtils.clamp(uNorm, 0, 1) * (gridW - 1);
      const v = THREE.MathUtils.clamp(vNorm, 0, 1) * (gridH - 1);
      const x0 = Math.floor(u);
      const y0 = Math.floor(v);
      const x1 = Math.min(gridW - 1, x0 + 1);
      const y1 = Math.min(gridH - 1, y0 + 1);
      const fx = u - x0;
      const fy = v - y0;
      const getHex = (gx: number, gy: number) =>
        bp.colorGridHex[gy * gridW + gx] || colLeafMain;
      tmpC00.set(getHex(x0, y0));
      tmpC10.set(getHex(x1, y0));
      tmpC01.set(getHex(x0, y1));
      tmpC11.set(getHex(x1, y1));
      tmpC0.copy(tmpC00).lerp(tmpC10, fx);
      tmpC1.copy(tmpC01).lerp(tmpC11, fx);
      return tmpC0.clone().lerp(tmpC1, fy);
    };

    const sampleSlice = (yNorm: number) => {
      const sl = bp.slices;
      const fIdx = THREE.MathUtils.clamp(yNorm, 0, 1) * (sl.length - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(sl.length - 1, i0 + 1);
      const t = fIdx - i0;
      return {
        cx: THREE.MathUtils.lerp(sl[i0].cx, sl[i1].cx, t),
        hw: THREE.MathUtils.lerp(sl[i0].hw, sl[i1].hw, t),
        color: t < 0.5 ? sl[i0].color : sl[i1].color,
      };
    };

    // 1. Exact Curved Stem / Trunk following lower photo centerline
    const stemTop = THREE.MathUtils.clamp(bp.stemTopFrac ?? 0.28, 0.14, 0.62);
    const stemPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const yN = (k / 6) * (stemTop * 1.06);
      const sl = sampleSlice(yN);
      let sx = sl.cx * totalW * 0.85;
      let sz = Math.sin(k * 0.7) * totalW * 0.02;

      // Apply extra S-curve or lean displacement if extracted from photo
      if (Array.isArray(el.trunkCurvePoints) && el.trunkCurvePoints.length > 0) {
        const pIdx = Math.min(el.trunkCurvePoints.length - 1, Math.floor((k / 6) * (el.trunkCurvePoints.length - 1)));
        sx += el.trunkCurvePoints[pIdx] * totalW * 0.45;
      }
      if (typeof el.trunkLeanAngle === 'number') {
        sx += Math.sin(el.trunkLeanAngle) * (yN * totalH);
      }

      stemPts.push(new THREE.Vector3(sx, yN * totalH, sz));
    }
    const baseSl = sampleSlice(0.05);
    const neckSl = sampleSlice(stemTop);
    const rBase = Math.max(0.08, Math.min(totalW * 0.28, baseSl.hw * totalW * 0.45));
    const rNeck = Math.max(0.05, Math.min(totalW * 0.22, neckSl.hw * totalW * 0.38));
    bodyGeometries.push(
      buildSmoothCurveTube(
        stemPts,
        rBase,
        rNeck,
        14,
        Math.max(8, radialSegs),
        baseSl.color || colTrunk,
        neckSl.color || colTrunk,
        rand,
        4,
        0.1,
        false
      )
    );

    if (p.showRoots !== false) {
      const rootCount = 6;
      for (let r = 0; r < rootCount; r++) {
        const ang = (r / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
        const rLen = Math.max(0.32, rBase * 2.1);
        const rPts = [
          new THREE.Vector3(stemPts[0].x, totalH * 0.06, stemPts[0].z),
          new THREE.Vector3(stemPts[0].x + Math.cos(ang) * rLen * 0.55, totalH * 0.02, stemPts[0].z + Math.sin(ang) * rLen * 0.55),
          new THREE.Vector3(stemPts[0].x + Math.cos(ang) * rLen, -0.02, stemPts[0].z + Math.sin(ang) * rLen),
        ];
        bodyGeometries.push(
          buildSmoothCurveTube(rPts, rBase * 0.42, rBase * 0.08, 6, 5, baseSl.color || colTrunk, colTrunkDark, rand, 0, 0, true)
        );
      }
    }

    // 2. Sculpted 3D Asymmetric Crown OR Multi-Interval Separate Branches/Arms
    const vSteps = Math.max(18, Math.round(26 * densityMult));
    const uSteps = Math.max(20, Math.round(30 * densityMult));
    const lobeCount = Math.max(5, Math.min(14, el.lobeCount || bp.lobeCount || 7));
    const lobeDepth = bp.isRadialLobes ? 0.14 + Math.min(0.18, bp.edgeSpikiness * 0.35) : 0.05;
    const crownStartY = Math.max(0.05, stemTop * 0.82);

    const hasRealMultiIntervals =
      Boolean(bp.hasMultiBranchGaps) &&
      bp.slices.some((s) => Array.isArray(s.intervals) && s.intervals.length >= 2);

    if (hasRealMultiIntervals) {
      // MULTI-INTERVAL BRANCH TRACKER:
      // Connects separated horizontal intervals vertically across the 16 slices so
      // multi-arm cacti, bifurcated trunks, and open branches stay separated in 3D!
      interface BranchNode {
        yNorm: number;
        cx: number;
        hw: number;
        color: string;
      }
      interface BranchChain {
        nodes: BranchNode[];
        zOffset: number;
        closed: boolean;
      }
      const chains: BranchChain[] = [];

      for (let si = 0; si < bp.slices.length; si++) {
        const sl = bp.slices[si];
        const ivs =
          Array.isArray(sl.intervals) && sl.intervals.length > 0
            ? sl.intervals
            : [{ start: sl.cx - sl.hw, end: sl.cx + sl.hw, cx: sl.cx, hw: sl.hw, color: sl.color }];
        const activeChains = chains.filter((c) => !c.closed);
        const usedChains = new Set<BranchChain>();

        for (const iv of ivs) {
          let bestChain: BranchChain | null = null;
          let bestDist = 0.24;
          for (const ch of activeChains) {
            if (usedChains.has(ch)) continue;
            const last = ch.nodes[ch.nodes.length - 1];
            const dist = Math.abs(last.cx - iv.cx);
            if (dist < bestDist) {
              bestDist = dist;
              bestChain = ch;
            }
          }
          if (bestChain) {
            bestChain.nodes.push({ yNorm: sl.y, cx: iv.cx, hw: iv.hw, color: iv.color });
            usedChains.add(bestChain);
          } else {
            // New emerging branch/arm: anchor its base to the nearest existing lower branch so it never floats!
            const newNodes: BranchNode[] = [];
            if (chains.length > 0 && si > 0) {
              let parentNode: BranchNode | null = null;
              let minP = Infinity;
              for (const ch of chains) {
                for (const nd of ch.nodes) {
                  if (nd.yNorm <= sl.y && sl.y - nd.yNorm <= 0.22) {
                    const d = Math.abs(nd.cx - iv.cx) + (sl.y - nd.yNorm);
                    if (d < minP) {
                      minP = d;
                      parentNode = nd;
                    }
                  }
                }
              }
              if (parentNode) {
                newNodes.push({
                  yNorm: Math.max(0.04, parentNode.yNorm),
                  cx: parentNode.cx,
                  hw: Math.min(parentNode.hw * 0.72, iv.hw * 0.95),
                  color: parentNode.color,
                });
              }
            }
            newNodes.push({ yNorm: sl.y, cx: iv.cx, hw: iv.hw, color: iv.color });
            const zSign = chains.length % 2 === 0 ? 1 : -1;
            const zMag = chains.length === 0 ? 0 : Math.min(0.18, 0.05 + chains.length * 0.03) * totalW;
            chains.push({ nodes: newNodes, zOffset: zSign * zMag, closed: false });
          }
        }
        for (const ch of activeChains) {
          if (!usedChains.has(ch)) ch.closed = true;
        }
      }

      const armRadialSegs = Math.max(8, Math.round(12 * densityMult));
      for (const ch of chains) {
        if (ch.nodes.length < 2) continue;
        const pts = ch.nodes.map(
          (nd, idx) =>
            new THREE.Vector3(
              nd.cx * totalW * 0.9,
              nd.yNorm * totalH,
              ch.zOffset * (idx / Math.max(1, ch.nodes.length - 1))
            )
        );
        const avgHw = ch.nodes.reduce((acc, n) => acc + n.hw, 0) / ch.nodes.length;
        const rStart = Math.max(0.055, ch.nodes[0].hw * totalW * 0.86);
        const rEnd = Math.max(0.035, ch.nodes[ch.nodes.length - 1].hw * totalW * 0.65);
        const armGeo = buildSmoothCurveTube(
          pts,
          rStart,
          rEnd,
          Math.max(8, ch.nodes.length * 2),
          armRadialSegs,
          ch.nodes[0].color || colLeafMain,
          ch.nodes[ch.nodes.length - 1].color || colLeafTip,
          rand,
          bp.isRadialLobes ? Math.min(10, lobeCount) : 5,
          bp.isRadialLobes ? 0.12 : 0.06,
          false
        );
        // Project exact 16x16 photo colors onto every vertex of this branch column
        const posAttr = armGeo.getAttribute('position');
        const colAttr = armGeo.getAttribute('color');
        if (posAttr && colAttr) {
          for (let vi = 0; vi < posAttr.count; vi++) {
            const vx = posAttr.getX(vi);
            const vy = posAttr.getY(vi);
            const uPhoto = THREE.MathUtils.clamp(0.5 + vx / Math.max(0.4, totalW * 1.05), 0, 1);
            const vPhoto = THREE.MathUtils.clamp(vy / totalH, 0, 1);
            const pc = samplePhotoColor(uPhoto, vPhoto);
            colAttr.setXYZ(vi, pc.r, pc.g, pc.b);
          }
          colAttr.needsUpdate = true;
        }
        // Thick main columns go to bodyGeometries; slimmer upper branches to detailGeometries
        if (avgHw > 0.14 && ch.nodes[0].yNorm < stemTop + 0.12) {
          bodyGeometries.push(ensureStandardAttributes(armGeo));
        } else {
          detailGeometries.push(ensureStandardAttributes(armGeo));
        }
      }
    } else {
      const posArr: number[] = [];
      const colArr: number[] = [];
      const uvArr: number[] = [];
      const idxArr: number[] = [];

      for (let iv = 0; iv <= vSteps; iv++) {
        const vt = iv / vSteps;
        const yNorm = THREE.MathUtils.lerp(crownStartY, 1.0, vt);
        const sl = sampleSlice(yNorm);
        // Taper cleanly closed at the very bottom & top caps
        const capTaper =
          iv === 0 ? 0.12 : iv === vSteps ? 0.04 : Math.sin(Math.min(1, vt * 7) * Math.PI * 0.5);
        const openFactor = THREE.MathUtils.lerp(0.62, 1.18, openness);
        const baseRad = Math.max(
          0.02,
          sl.hw * totalW * 0.92 * capTaper * openFactor * (0.75 + scaleMult * 0.25)
        );
        const yWorld = yNorm * totalH;
        const cxWorld = sl.cx * totalW * 0.85;

        for (let iu = 0; iu <= uSteps; iu++) {
          const ut = iu / uSteps;
          const theta = ut * Math.PI * 2;
          const flute = 1.0 + lobeDepth * Math.cos(theta * lobeCount + vt * 1.4);
          const rad = baseRad * flute;
          const px = cxWorld + Math.cos(theta) * rad;
          const pz = Math.sin(theta) * rad * 0.92;
          posArr.push(px, yWorld, pz);
          uvArr.push(ut, vt);

          // Map 3D surface point directly back to the uploaded photo's 16x16 color map!
          const photoU = THREE.MathUtils.clamp(0.5 + 0.47 * Math.cos(theta), 0, 1);
          const c = samplePhotoColor(photoU, yNorm);
          colArr.push(c.r, c.g, c.b);
        }
      }

      const rowStride = uSteps + 1;
      for (let iv = 0; iv < vSteps; iv++) {
        for (let iu = 0; iu < uSteps; iu++) {
          const a = iv * rowStride + iu;
          const b = a + 1;
          const c = (iv + 1) * rowStride + iu;
          const d = c + 1;
          idxArr.push(a, c, b, b, c, d);
        }
      }

      const crownGeo = new THREE.BufferGeometry();
      crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      crownGeo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
      crownGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
      crownGeo.setIndex(idxArr);
      crownGeo.computeVertexNormals();
      detailGeometries.push(ensureStandardAttributes(crownGeo));
    }

    // 3. Sculpted 3D Radiating Petals / Leaves / Fronds painted with Exact Photo Colors
    if (bp.isRadialLobes) {
      const tiers = 2;
      for (let tier = 0; tier < tiers; tier++) {
        const tierYNorm = THREE.MathUtils.lerp(crownStartY + 0.16, 0.78, tier * 0.65 + 0.2);
        const sl = sampleSlice(tierYNorm);
        const petalCnt = Math.max(5, Math.min(12, lobeCount + (tier === 0 ? 2 : -1)));
        const petalLen = Math.max(0.38, sl.hw * totalW * (tier === 0 ? 1.05 : 0.78) * scaleMult);
        for (let pIdx = 0; pIdx < petalCnt; pIdx++) {
          const ang = (pIdx / petalCnt) * Math.PI * 2 + tier * 0.35;
          const pColBase = samplePhotoColor(0.5, tierYNorm);
          const pColTip = samplePhotoColor(0.5 + 0.45 * Math.cos(ang), Math.min(1, tierYNorm + 0.14));
          const petal = buildCustomContouredLeaf(
            petalLen,
            0.44,
            1,
            THREE.MathUtils.lerp(0.12, 0.55, openness),
            '#' + pColBase.getHexString(),
            '#' + pColTip.getHexString(),
            rand
          );
          const tilt = THREE.MathUtils.lerp(0.24, 1.15, openness) + (tier === 0 ? 0.14 : -0.18);
          const pm = new THREE.Matrix4()
            .makeTranslation(sl.cx * totalW * 0.85, tierYNorm * totalH, 0)
            .multiply(new THREE.Matrix4().makeRotationY(ang))
            .multiply(new THREE.Matrix4().makeTranslation(0, 0, sl.hw * totalW * 0.38))
            .multiply(new THREE.Matrix4().makeRotationX(tilt));
          petal.applyMatrix4(pm);
          detailGeometries.push(petal);
        }
      }
    }

    return {
      bodyGeometries,
      detailGeometries,
      skeletonCurves: [],
      canopyNodes: canopyAttachmentNodes,
    };
  }

  if (iso === 'canopy') {
    const pedicelPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(0, 0.45, 0),
    ];
    bodyGeometries.push(
      buildSmoothCurveTube(
        pedicelPts,
        0.1,
        0.06,
        6,
        Math.max(6, Math.min(16, radialSegs)),
        colTrunkDark,
        colTrunk,
        rand,
        4,
        0.04,
        false
      )
    );
    const refCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.9, 0),
      new THREE.Vector3(0, 1.8, 0),
    ]);
    mainStemCurves.push({ curve: refCurve, rStart: 0.1, rEnd: 0.06 });
    canopyAttachmentNodes.push({
      pos: new THREE.Vector3(0, 0.55, 0),
      radius: Math.max(1.0, H * 0.28 * leafScale),
      stemRadius: 0.06,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });
  } else {
  // ═══════════════════════════════════════════════════════════════════════════
  // LAYER 1: PRIMARY STEM / CROWN STRUCTURE ("stemStructure")
  // (Root collar runs right after Layer 1 so roots weld directly into the trunk curve & lean!)
  // ═══════════════════════════════════════════════════════════════════════════
  const hasCustomStemParams =
    iso === 'stem' ||
    el.radialSides !== undefined ||
    (el.crossSectionProfile !== undefined && el.crossSectionProfile !== 'straight') ||
    el.fluteCount !== undefined ||
    el.radialDepth !== undefined ||
    (el.twistAngle !== undefined && Math.abs(el.twistAngle) > 0.005) ||
    (el.taperRatio !== undefined && Math.abs(el.taperRatio - 0.75) > 0.02) ||
    (el.buttressCount !== undefined && el.buttressCount >= 3) ||
    (el.internodeRingCount !== undefined && el.internodeRingCount >= 2) ||
    (el.basalLean !== undefined && Math.abs(el.basalLean) > 0.005) ||
    (el.organicAxisNoise !== undefined && el.organicAxisNoise > 0.005) ||
    (el.internodeZigzag !== undefined && el.internodeZigzag > 0.005);
  let appliedStemOverrides: ActiveStemTubeOverrides | null = null;
  if (hasCustomStemParams) {
    appliedStemOverrides = {
      radialSides: el.radialSides,
      profile: el.crossSectionProfile,
      fluteCount: el.fluteCount,
      radialDepth: el.radialDepth,
      twistTurns: el.twistAngle,
      taperRatio: el.taperRatio,
      capTop: iso === 'stem',
      crossSectionPoints: el.crossSectionPoints,
      trunkRadiusProfile: (el as any).trunkRadiusProfile,
      buttressHeight: el.buttressHeight,
      buttressCount: el.buttressCount,
      buttressProjection: el.buttressProjection,
      internodeRingCount: el.internodeRingCount,
      internodeRingRelief: el.internodeRingRelief,
      internodeZigzag: el.internodeZigzag,
      basalLean: el.basalLean,
      organicAxisNoise: el.organicAxisNoise,
      maxTubularSegs: (el.stemCount ?? 1) > 4 ? 96 : undefined,
      totalHeight: H,
      baseRadius: R,
    };
    setActiveStemTubeOverrides(appliedStemOverrides);
  }
  try {
  if (el.stemStructure === 'herbaceous_curved_stalk') {
    // ─────────────────────────────────────────────────────────────────────────
    // HERBACEOUS FLUTED CURVED FLOWER STALK ("Tallo Herbáceo Curvo con Hojas Basales")
    // Slender, graceful S-arched chlorophyll-green floral peduncle (never a thick brown tree log!)
    // ─────────────────────────────────────────────────────────────────────────
    const isOrchidOrRaceme =
      el.canopyElement === 'spotted_orchid_labellum_corolla' ||
      el.canopyElement === 'hanging_bell_cluster' ||
      el.canopyElement === 'heliconia_bract_candelabra';
    const isSingleHeadFlower =
      el.canopyElement === 'spherical_bubble_umbel' ||
      el.canopyElement === 'lotus_magnolia_corolla_crown' ||
      el.canopyElement === 'passionflower_filament_corona' ||
      el.canopyElement === 'king_protea_crown' ||
      el.canopyElement === 'giant_arum_spathe_spadix' ||
      el.canopyElement === 'toothed_venus_jaw_trap' ||
      el.canopyElement === 'custom_fungi_cap';
    const stalkCount =
      isOrchidOrRaceme || isSingleHeadFlower
        ? 1
        : Math.max(1, Math.min(5, Math.round(el.stemCount || 1)));
    const golden = 2.39996323;

    const isMarineStalk =
      el.canopyElement === 'coral_clavaria_fingers' ||
      el.canopyElement === 'crater_tentacle_anemone' ||
      el.canopyElement === 'perforated_blossom_urn';

    // Ensure herbaceous flower stems are chlorophyll green rather than dark woody brown (keep marine stems marine-hued!)
    const herbColTop = isMarineStalk
      ? colTrunk
      : '#' + new THREE.Color(colTrunk).lerp(new THREE.Color('#3a7d2c'), 0.62).getHexString();
    const herbColDark =
      '#' + new THREE.Color(herbColTop).multiplyScalar(0.64).getHexString();

    const isAgaveBloomMast =
      el.canopyElement === 'conical_floral_spike' &&
      el.synthesizedBasalFoliage === 'spiny_succulent_claws';

    for (let s = 0; s < stalkCount; s++) {
      const isPrimary = s === 0;
      const rank = s / Math.max(1, stalkCount);
      const yaw = s * golden + 0.25;
      const stalkH = isAgaveBloomMast
        ? H * 0.90
        : isMarineStalk
        ? H * (isPrimary ? 0.48 : 0.34 - rank * 0.08)
        : H * (isPrimary ? 0.68 : 0.48 - rank * 0.12);
      const baseOffset = isPrimary ? 0 : R * (0.28 + rank * 0.32);
      const archCurve = isAgaveBloomMast
        ? H * 0.032 * (0.45 + gnarl * 0.5)
        : H * (isPrimary ? 0.15 : 0.18) * (0.55 + gnarl * 0.65);

      const stalkPts: THREE.Vector3[] = [];
      const steps = 22;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const sWave = Math.sin(t * Math.PI * 1.18) * archCurve * (1.0 - t * 0.28);
        const sx = Math.cos(yaw) * (baseOffset + sWave);
        const sy = t * stalkH;
        const sz = Math.sin(yaw) * baseOffset + Math.sin(t * Math.PI) * archCurve * 0.32;
        stalkPts.push(new THREE.Vector3(sx, Math.max(-0.04, sy), sz));
      }

      // Slender floral peduncle radius (or sturdy Agave/marine column when applicable)
      const sRStart = isAgaveBloomMast
        ? Math.max(0.055, Math.min(0.11, R * 0.62))
        : isMarineStalk
        ? Math.max(0.095, R * 0.68)
        : Math.min(0.082, R * (isPrimary ? 0.28 : 0.2));
      const sREnd = isAgaveBloomMast ? Math.max(0.028, sRStart * 0.42) : Math.max(0.022, sRStart * 0.56);
      bodyGeometries.push(
        buildSmoothCurveTube(
          stalkPts,
          sRStart,
          sREnd,
          Math.max(16, Math.round(24 * densityMult)),
          radialSegs + 2,
          herbColDark,
          herbColTop,
          rand,
          8,
          0.08,
          false
        )
      );

      const sCurve = new THREE.CatmullRomCurve3(stalkPts);
      mainStemCurves.push({ curve: sCurve, rStart: sRStart, rEnd: sREnd });

      const apexNodeRadius = isAgaveBloomMast
        ? Math.max(0.24, H * 0.085 * leafScale)
        : isOrchidOrRaceme || isFloralBudCanopy
        ? Math.min(0.32, Math.max(0.16, H * 0.08 * leafScale))
        : H * (isPrimary ? 0.38 : 0.24) * leafScale;

      canopyAttachmentNodes.push({
        pos: sCurve.getPointAt(0.98),
        radius: apexNodeRadius,
        stemRadius: sREnd,
        dir: sCurve.getTangentAt(0.98).normalize(),
        isPrimaryApex: isPrimary,
      });

      // Blooming Agave americana candelabra panicle arms along upper half of the flower mast
      if (isAgaveBloomMast && isPrimary) {
        const armCount = 10;
        for (let a = 0; a < armCount; a++) {
          const frac = a / (armCount - 1);
          const lt = THREE.MathUtils.lerp(0.46, 0.92, frac);
          const origin = sCurve.getPointAt(lt);
          const armYaw = a * golden + 0.35;
          const armLen = H * (0.155 - frac * 0.075) * (0.9 + rand() * 0.2);
          const armLift = armLen * (0.48 + frac * 0.22);
          const dx = Math.cos(armYaw);
          const dz = Math.sin(armYaw);
          const mid = origin.clone().add(new THREE.Vector3(dx * armLen * 0.52, armLift * 0.36, dz * armLen * 0.52));
          const tip = origin.clone().add(new THREE.Vector3(dx * armLen, armLift, dz * armLen));
          const armR0 = THREE.MathUtils.lerp(sRStart * 0.55, sREnd * 0.72, frac);
          bodyGeometries.push(
            buildSmoothCurveTube(
              [origin, mid, tip],
              armR0,
              armR0 * 0.45,
              7,
              6,
              herbColDark,
              herbColTop,
              rand,
              0,
              0,
              false
            )
          );
          canopyAttachmentNodes.push({
            pos: tip,
            radius: Math.max(0.22, H * (0.105 - frac * 0.032) * leafScale),
            stemRadius: armR0 * 0.45,
            dir: tip.clone().sub(mid).normalize(),
            isPrimaryApex: false,
          });
        }
      }

      // For orchids, branch 2 delicate lateral floral pedicels off the upper arch so multiple blooms share one graceful stem
      if (isPrimary && el.canopyElement === 'spotted_orchid_labellum_corolla') {
        const lateralTs = [0.66, 0.82];
        lateralTs.forEach((lt, lIdx) => {
          const origin = sCurve.getPointAt(lt);
          const side = lIdx % 2 === 0 ? 1 : -1;
          const pedLen = Math.min(0.28, Math.max(0.14, H * 0.085));
          const mid = origin
            .clone()
            .add(new THREE.Vector3(side * pedLen * 0.52, pedLen * 0.18, pedLen * 0.32));
          const tip = origin
            .clone()
            .add(new THREE.Vector3(side * pedLen * 0.92, pedLen * 0.30, pedLen * 0.58));
          bodyGeometries.push(
            buildSmoothCurveTube(
              [origin, mid, tip],
              sREnd * 0.85,
              sREnd * 0.52,
              7,
              6,
              herbColDark,
              herbColTop,
              rand,
              0,
              0,
              false
            )
          );
          canopyAttachmentNodes.push({
            pos: tip,
            radius: Math.min(0.24, Math.max(0.13, H * 0.068 * leafScale)),
            stemRadius: sREnd * 0.52,
            dir: tip.clone().sub(mid).normalize(),
            isPrimaryApex: false,
          });
        });
      }
    }
  } else if (isClawOrCrownRosette) {
    // ─────────────────────────────────────────────────────────────────────────
    // SCULPTED FLESHY CLAW / SUCCULENT / THORNY CROWN ROSETTE
    // ("Aloe Feroz Escarlata" & "Corona de Espinas")
    // ─────────────────────────────────────────────────────────────────────────
    const caudexH = H * 0.22;
    const caudexPts = [
      new THREE.Vector3(0, -0.05, 0),
      new THREE.Vector3((rand() - 0.5) * R * 0.12, caudexH * 0.45, (rand() - 0.5) * R * 0.12),
      new THREE.Vector3(0, caudexH, 0),
    ];
    bodyGeometries.push(
      buildSmoothCurveTube(
        caudexPts,
        R * 1.35,
        R * 1.05,
        Math.max(8, Math.round(12 * densityMult)),
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        8,
        0.16,
        false
      )
    );

    const totalBlades = Math.max(
      26,
      Math.min(
        48,
        Math.round((28 + (el.spiralArms || 6) * 2) * Math.min(1.25, Math.max(0.75, densityMult)))
      )
    );
    const golden = 2.39996323;
    const bladeSteps = Math.max(10, Math.round(14 * Math.min(1.3, densityMult)));
    const effectiveThornDensity =
      el.surfaceElement === 'curved_thorns_spines'
        ? Math.max(0.65, el.thornDensity || 0.85)
        : el.thornDensity ?? 0.45;

    const cMainTest = new THREE.Color(colLeafMain);
    const cFlowTest = new THREE.Color(colFlower);
    const hslM = { h: 0, s: 0, l: 0 };
    const hslF = { h: 0, s: 0, l: 0 };
    cMainTest.getHSL(hslM);
    cFlowTest.getHSL(hslF);
    const bladeMidColor = hslF.s > hslM.s + 0.15 ? colFlower : colLeafMain;
    const bladeBaseColor =
      '#' +
      new THREE.Color(bladeMidColor)
        .multiplyScalar(0.38)
        .lerp(new THREE.Color(colTrunk), 0.25)
        .getHexString();
    const bladeTipColor = colLeafTip;
    const spineColor =
      '#' + new THREE.Color(bladeTipColor).lerp(new THREE.Color('#fff7ed'), 0.55).getHexString();

    for (let b = 0; b < totalBlades; b++) {
      const u = b / Math.max(1, totalBlades - 1);
      const yaw = b * golden + (rand() - 0.5) * 0.14;
      const radDir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));

      const bladeTopY = H * (0.96 - u * 0.28) * (0.92 + rand() * 0.14);
      const bellySpread = H * (0.14 + u * 0.36) * (0.92 + rand() * 0.14);
      const tipSpread = bellySpread * (0.42 + u * 0.26);

      const baseR = R * (0.22 + u * 0.62);
      const baseY = caudexH * (0.95 - u * 0.35);

      const bPts = [
        new THREE.Vector3(radDir.x * baseR, baseY, radDir.z * baseR),
        new THREE.Vector3(
          radDir.x * bellySpread * 0.72,
          baseY + (bladeTopY - baseY) * 0.26,
          radDir.z * bellySpread * 0.72
        ),
        new THREE.Vector3(
          radDir.x * bellySpread * 1.04,
          baseY + (bladeTopY - baseY) * 0.62,
          radDir.z * bellySpread * 1.04
        ),
        new THREE.Vector3(radDir.x * tipSpread, bladeTopY, radDir.z * tipSpread),
      ];

      const bladeHalfW = R * (0.28 + (1.0 - u * 0.35) * 0.22) * leafScale;
      const bladeThick = bladeHalfW * 0.58;

      const bladeGeos = buildSculptedFleshyClawBlade(
        bPts,
        radDir,
        bladeHalfW,
        bladeThick,
        bladeSteps,
        bladeBaseColor,
        bladeMidColor,
        bladeTipColor,
        spineColor,
        effectiveThornDensity,
        el.thornLength || 1.0,
        rand
      );
      for (const bg of bladeGeos) {
        detailGeometries.push(bg);
      }

      if (b < 5) {
        const bCurve = new THREE.CatmullRomCurve3(bPts);
        mainStemCurves.push({ curve: bCurve, rStart: bladeHalfW * 0.65, rEnd: bladeHalfW * 0.15 });
        canopyAttachmentNodes.push({
          pos: bPts[bPts.length - 1].clone(),
          radius: H * 0.17 * leafScale,
          stemRadius: bladeHalfW * 0.2,
          dir: bCurve.getTangentAt(1.0).normalize(),
          isPrimaryApex: b === 0,
        });
      }
    }
    if (mainStemCurves.length === 0) {
      mainStemCurves.push({ curve: new THREE.CatmullRomCurve3(caudexPts), rStart: R * 1.2, rEnd: R * 0.9 });
    }
    if (canopyAttachmentNodes.length === 0) {
      canopyAttachmentNodes.push({
        pos: new THREE.Vector3(0, caudexH * 1.05, 0),
        radius: H * 0.24 * leafScale,
        stemRadius: R * 0.8,
        dir: new THREE.Vector3(0, 1, 0),
        isPrimaryApex: true,
      });
    }
  } else if (isMultiStalkColony) {
    // ─────────────────────────────────────────────────────────────────────────
    // MULTI-STALK UMBRELLA / BIOLUMINESCENT MUSHROOM / SPORE DOME COLONY
    // ─────────────────────────────────────────────────────────────────────────
    const primaryStalkCount = Math.max(
      4,
      Math.min(12, Math.round(el.stemCount || el.spiralArms || 7))
    );
    const babyStalkCount = Math.max(3, Math.round(primaryStalkCount * 0.5));
    const totalStalks = primaryStalkCount + babyStalkCount;
    const golden = 2.39996323;

    if (iso !== 'stem') {
      const basalMound = buildSculptedCloudCushionCore(
        R * 2.2,
        R * 0.75,
        R * 2.2,
        colTrunkDark,
        colTrunk,
        colLeafDark,
        densityMult,
        rand
      );
      bodyGeometries.push(basalMound);
    }

    for (let s = 0; s < totalStalks; s++) {
      const isBaby = s >= primaryStalkCount;
      const rank = isBaby
        ? (s - primaryStalkCount) / Math.max(1, babyStalkCount)
        : s / Math.max(1, primaryStalkCount);
      const yaw = s * golden + (rand() - 0.5) * 0.22;

      const stalkH = isBaby
        ? H * (0.18 + (1 - rank) * 0.15) * (0.9 + rand() * 0.2)
        : H * (1.02 - rank * 0.46) * (0.92 + rand() * 0.14);

      const baseDist = isBaby
        ? R * (0.95 + rank * 1.05)
        : s === 0
        ? R * 0.08
        : R * (0.28 + rank * 0.85);
      const topSpread = isBaby
        ? baseDist + H * (0.06 + rand() * 0.06)
        : s === 0
        ? H * 0.05
        : baseDist + H * ((isSoftLeafCanopy ? 0.14 : 0.20) + rank * (isSoftLeafCanopy ? 0.22 : 0.28));

      const stalkRStart = isBaby
        ? R * (0.18 + (1 - rank) * 0.08)
        : R * (0.34 - rank * 0.11);
      const stalkREnd = stalkRStart * 0.52;

      const sWave = (rand() - 0.5) * H * 0.08 * (0.5 + gnarl);
      const perpX = -Math.sin(yaw);
      const perpZ = Math.cos(yaw);

      const sPts = [
        new THREE.Vector3(Math.cos(yaw) * baseDist * 0.6, -0.04, Math.sin(yaw) * baseDist * 0.6),
        new THREE.Vector3(
          Math.cos(yaw) * (baseDist + (topSpread - baseDist) * 0.35) + perpX * sWave,
          stalkH * 0.36,
          Math.sin(yaw) * (baseDist + (topSpread - baseDist) * 0.35) + perpZ * sWave
        ),
        new THREE.Vector3(
          Math.cos(yaw) * (baseDist + (topSpread - baseDist) * 0.78) - perpX * sWave * 0.6,
          stalkH * 0.72,
          Math.sin(yaw) * (baseDist + (topSpread - baseDist) * 0.78) - perpZ * sWave * 0.6
        ),
        new THREE.Vector3(
          Math.cos(yaw) * topSpread,
          stalkH,
          Math.sin(yaw) * topSpread
        ),
      ];

      const stalkInstColor = resolveInstanceColors(
        p,
        s,
        totalStalks,
        colTrunk,
        colLeafMain,
        colLeafTip,
        colFlower,
        colAccent,
        rand
      );

      bodyGeometries.push(
        buildSmoothCurveTube(
          sPts,
          stalkRStart,
          stalkREnd,
          Math.max(10, Math.round(16 * densityMult)),
          Math.max(6, radialSegs),
          colTrunkDark,
          p.multiColorEnabled ? stalkInstColor.stalkTip : colTrunk,
          rand,
          6,
          0.1,
          false
        )
      );

      const sCurve = new THREE.CatmullRomCurve3(sPts);
      mainStemCurves.push({ curve: sCurve, rStart: stalkRStart, rEnd: stalkREnd });

      const capRadiusScale = isBaby
        ? H * (0.12 + (1 - rank) * 0.06) * leafScale
        : H * (0.28 - rank * 0.09) * leafScale;

      canopyAttachmentNodes.push({
        pos: sCurve.getPointAt(1.0),
        radius: capRadiusScale,
        stemRadius: stalkREnd,
        dir: sCurve.getTangentAt(1.0).normalize(),
        isPrimaryApex: s === 0,
        instanceColor: stalkInstColor,
      });
    }

    const basalTufts = 8;
    for (let bt = 0; bt < basalTufts; bt++) {
      const bAng = (bt / basalTufts) * Math.PI * 2 + rand() * 0.3;
      const bDist = R * (0.8 + rand() * 1.1);
      const leaf = buildCustomContouredLeaf(
        R * (0.95 + rand() * 0.55),
        0.48,
        3,
        0.38,
        colTrunkDark,
        colLeafMain,
        rand
      );
      const m = new THREE.Matrix4()
        .makeTranslation(Math.cos(bAng) * bDist, R * 0.18, Math.sin(bAng) * bDist)
        .multiply(new THREE.Matrix4().makeRotationY(bAng))
        .multiply(new THREE.Matrix4().makeRotationX(0.75 + rand() * 0.35));
      leaf.applyMatrix4(m);
      detailGeometries.push(leaf);
    }
  } else if (el.stemStructure === 'spiral_volute_vine') {
    const armCount = Math.max(2, Math.min(4, Math.round(el.spiralArms || 2)));
    const turns = THREE.MathUtils.clamp(el.spiralTurns || 1.45, 0.85, 2.2);
    const tubeSegs = Math.max(28, Math.round(46 * densityMult));

    for (let a = 0; a < armCount; a++) {
      const isPrimary = a === 0;
      const side = a % 2 === 0 ? -1 : 1;
      const yawOffset = a < 2 ? 0 : ((a - 1) / armCount) * Math.PI * 0.75;
      const armH = H * (isPrimary ? 1.0 : a === 1 ? 0.84 : 0.62 + rand() * 0.18);
      const armRStart = R * (isPrimary ? 1.12 : a === 1 ? 0.88 : 0.55);
      const armREnd = isFloralBudCanopy ? armRStart * 0.28 : armRStart * 0.08;

      const pts: THREE.Vector3[] = [];
      const totalSteps = 36;
      const spiralCenterX = side * H * (isPrimary ? 0.21 : 0.26);
      const spiralCenterY = armH * (isPrimary ? 0.72 : 0.65);
      const maxSpiralR = H * (isPrimary ? 0.33 : 0.25);

      for (let i = 0; i <= totalSteps; i++) {
        const t = i / totalSteps;
        if (t < 0.36) {
          const st = t / 0.36;
          const sCurveX =
            Math.sin(st * Math.PI * 1.1) * H * 0.14 * (isPrimary ? 1 : 0.7) +
            side * Math.pow(st, 1.75) * H * 0.12;
          const sCurveY = st * (spiralCenterY - maxSpiralR * 0.65);
          const sCurveZ = Math.sin(st * Math.PI) * R * 0.5 * side;
          pts.push(new THREE.Vector3(sCurveX, Math.max(-0.04, sCurveY), sCurveZ));
        } else {
          const ct = (t - 0.36) / 0.64;
          const theta = ct * turns * Math.PI * 2;
          const curR = maxSpiralR * Math.pow(1.0 - ct * 0.84, 0.92);
          const startAng = isPrimary ? -Math.PI * 0.35 : -Math.PI * 0.65;
          const ang = startAng + side * theta;

          const x = spiralCenterX + Math.cos(ang) * curR;
          const y = spiralCenterY + Math.sin(ang) * curR;
          const z =
            Math.sin(ct * Math.PI * 2) * R * 0.35 +
            Math.sin(yawOffset) * curR * 0.35;
          pts.push(new THREE.Vector3(x, y, z));
        }
      }

      const stemGeo = buildSmoothCurveTube(
        pts,
        armRStart,
        armREnd,
        tubeSegs,
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        8,
        0.16,
        !isFloralBudCanopy
      );
      bodyGeometries.push(stemGeo);

      const curve = new THREE.CatmullRomCurve3(pts);
      mainStemCurves.push({ curve, rStart: armRStart, rEnd: armREnd });

      if (isFloralBudCanopy) {
        canopyAttachmentNodes.push({
          pos: curve.getPointAt(1.0),
          radius: H * (isPrimary ? 0.34 : 0.24) * leafScale,
          stemRadius: armREnd,
          dir: curve.getTangentAt(1.0).normalize(),
          isPrimaryApex: isPrimary,
        });
      } else {
        for (let k = 2; k <= 12; k++) {
          const kt = k / 13;
          canopyAttachmentNodes.push({
            pos: curve.getPointAt(kt),
            radius: THREE.MathUtils.lerp(armRStart, armREnd, kt) * 2.2,
            stemRadius: THREE.MathUtils.lerp(armRStart, armREnd, kt),
            dir: curve.getTangentAt(kt).normalize(),
          });
        }
      }
    }
  } else if (
    el.stemStructure === 'gnarled_bonsai' ||
    el.stemStructure === 'serpentine_mossy_deadwood'
  ) {
    if (isMossyDeadwoodTrunk || el.stemStructure === 'serpentine_mossy_deadwood') {
      // ───────────────────────────────────────────────────────────────────────
      // SERPENTINE DOUBLE-S WEATHERED DEADWOOD TRUNK WITH SHORT WOODY STUBS
      // Matches `download_85c90a64.png` ("Tronco Retorcido con Musgo"):
      // Sweeps right near base -> strongly left at mid-height -> right/upward to forked apex,
      // with deep twisted wood grain fibers and broken woody stubs ("muñones apicales").
      // ───────────────────────────────────────────────────────────────────────
      const trunkSteps = 34;
      const trunkPts: THREE.Vector3[] = [];
      const sAmp = 0.78 + gnarl * 0.42;

      for (let i = 0; i <= trunkSteps; i++) {
        const t = i / trunkSteps;
        const env = Math.pow(Math.sin(t * Math.PI * 0.92), 0.72);
        // Double-S serpentine wave: +X at t~0.22, -X at t~0.56, +X at t~0.92
        const sCurveX =
          (Math.sin(t * Math.PI * 2.35 + 0.15) * 0.22 -
            Math.sin(t * Math.PI * 1.15) * 0.08 +
            Math.pow(t, 2.2) * 0.16) *
          H *
          sAmp *
          (0.35 + 0.65 * env);
        const sy = t * H * 0.95;
        const sz = Math.sin(t * Math.PI * 1.85) * H * 0.07 * sAmp;
        trunkPts.push(new THREE.Vector3(sCurveX, Math.max(-0.04, sy), sz));
      }

      const trunkRStart = R * 1.38;
      const trunkREnd = R * 0.28;
      const trunkGeo = buildSmoothCurveTube(
        trunkPts,
        trunkRStart,
        trunkREnd,
        Math.max(26, Math.round(38 * densityMult)),
        radialSegs + 4,
        colTrunkDark,
        colTrunk,
        rand,
        12,
        0.24,
        false
      );
      bodyGeometries.push(trunkGeo);

      const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
      mainStemCurves.push({ curve: trunkCurve, rStart: trunkRStart, rEnd: trunkREnd });

      // Helical deadwood grain ribs fused into the trunk contour so wood fibers twist along the S-curve
      const grainFrames = computeTwistFreeFrames(trunkCurve, trunkSteps);
      const grainRibs = 4;
      for (let g = 0; g < grainRibs; g++) {
        const gPts: THREE.Vector3[] = [];
        const phase = (g / grainRibs) * Math.PI * 2;
        for (let i = 0; i <= trunkSteps; i++) {
          const t = i / trunkSteps;
          const pt = trunkCurve.getPointAt(t);
          const N = grainFrames.normals[i];
          const B = grainFrames.binormals[i];
          const rHere = THREE.MathUtils.lerp(trunkRStart, trunkREnd, Math.pow(t, 0.78));
          const ang = phase + t * Math.PI * 3.1;
          const offsetR = rHere * 0.56;
          gPts.push(
            new THREE.Vector3(
              pt.x + offsetR * (Math.cos(ang) * N.x + Math.sin(ang) * B.x),
              Math.max(-0.03, pt.y + offsetR * (Math.cos(ang) * N.y + Math.sin(ang) * B.y)),
              pt.z + offsetR * (Math.cos(ang) * N.z + Math.sin(ang) * B.z)
            )
          );
        }
        bodyGeometries.push(
          buildSmoothCurveTube(
            gPts,
            trunkRStart * 0.36,
            trunkREnd * 0.34,
            Math.max(18, Math.round(28 * densityMult)),
            6,
            colTrunkDark,
            colTrunk,
            rand,
            4,
            0.16,
            false
          )
        );
      }

      // 5 Weathered Woody Branch Stubs ("Muñones Leñosos Secos") at the bends & forked apex
      const stubConfigs = [
        // 1. Lower-mid inner right snag
        { bt: 0.39, dx: 0.08, dy: 0.14, dz: -0.05, rMult: 0.46, tipMult: 0.22 },
        // 2. Prominent vertical/upward broken limb on the outer left bend (matches left fork in download_85c90a64.png)
        { bt: 0.67, dx: -0.07, dy: 0.23, dz: 0.03, rMult: 0.58, tipMult: 0.24 },
        // 3. Sweeping upper-right woody fork (matches right branch in download_85c90a64.png)
        { bt: 0.76, dx: 0.22, dy: 0.15, dz: 0.02, rMult: 0.54, tipMult: 0.20 },
        // 4. Short gnarled knot on upper-left ridge
        { bt: 0.87, dx: -0.07, dy: 0.06, dz: 0.02, rMult: 0.42, tipMult: 0.28 },
        // 5. Secondary cleft snag at top apex
        { bt: 0.94, dx: -0.04, dy: 0.08, dz: -0.03, rMult: 0.52, tipMult: 0.32 },
      ];

      for (const sc of stubConfigs) {
        const origin = trunkCurve.getPointAt(sc.bt);
        const rHere = THREE.MathUtils.lerp(trunkRStart, trunkREnd, Math.pow(sc.bt, 0.78));
        const sPts = [
          origin.clone(),
          new THREE.Vector3(
            origin.x + H * sc.dx * 0.48,
            origin.y + H * sc.dy * 0.45,
            origin.z + H * sc.dz * 0.48
          ),
          new THREE.Vector3(
            origin.x + H * sc.dx * 0.82,
            origin.y + H * sc.dy * 0.78,
            origin.z + H * sc.dz * 0.82
          ),
          new THREE.Vector3(
            origin.x + H * sc.dx,
            origin.y + H * sc.dy,
            origin.z + H * sc.dz
          ),
        ];
        const stubRStart = rHere * sc.rMult;
        const stubREnd = stubRStart * sc.tipMult;
        bodyGeometries.push(
          buildSmoothCurveTube(
            sPts,
            stubRStart,
            stubREnd,
            Math.max(8, Math.round(12 * densityMult)),
            radialSegs,
            colTrunkDark,
            colTrunk,
            rand,
            8,
            0.22,
            false
          )
        );
        const sCurve = new THREE.CatmullRomCurve3(sPts);
        mainStemCurves.push({ curve: sCurve, rStart: stubRStart, rEnd: stubREnd });
        if (!isMossyDeadwoodTrunk) {
          canopyAttachmentNodes.push({
            pos: sCurve.getPointAt(1.0),
            radius: H * 0.22 * leafScale,
            stemRadius: stubREnd,
            dir: sCurve.getTangentAt(1.0).normalize(),
          });
        }
      }
      if (!isMossyDeadwoodTrunk) {
        canopyAttachmentNodes.push({
          pos: trunkCurve.getPointAt(1.0),
          radius: H * 0.32 * leafScale,
          stemRadius: trunkREnd,
          dir: trunkCurve.getTangentAt(1.0).normalize(),
          isPrimaryApex: true,
        });
      }
    } else {
      const trunkSteps = 26;
      const trunkPts: THREE.Vector3[] = [];
      const topHeightFrac = isFloralBudCanopy ? 0.68 : 0.82;

      for (let i = 0; i <= trunkSteps; i++) {
        const t = i / trunkSteps;
        const baseLock = Math.pow(t, 0.78);
        let sx =
          baseLock *
          (Math.sin(t * Math.PI * 1.35) * H * 0.24 * (0.65 + gnarl * 0.65) -
            Math.pow(t, 2.0) * H * 0.08);
        const sy = t * H * topHeightFrac;
        let sz = baseLock * Math.sin(t * Math.PI * 1.15) * H * 0.09 * gnarl;

        if (Array.isArray(el.trunkCurvePoints) && el.trunkCurvePoints.length > 0) {
          const pIdx = Math.min(el.trunkCurvePoints.length - 1, Math.floor(t * (el.trunkCurvePoints.length - 1)));
          sx += el.trunkCurvePoints[pIdx] * H * 0.25;
        }
        if (typeof el.trunkLeanAngle === 'number') {
          sx += Math.sin(el.trunkLeanAngle) * sy;
        }

        trunkPts.push(new THREE.Vector3(sx, Math.max(-0.04, sy), sz));
      }

      const trunkRStart = R * 1.45;
      const trunkREnd = R * (isFloralBudCanopy ? 0.38 : 0.24);
      const trunkGeo = buildSmoothCurveTube(
        trunkPts,
        trunkRStart,
        trunkREnd,
        Math.max(20, Math.round(30 * densityMult)),
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        8,
        0.18,
        false
      );
      bodyGeometries.push(trunkGeo);

      const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
      mainStemCurves.push({ curve: trunkCurve, rStart: trunkRStart, rEnd: trunkREnd });

      const topApex = trunkCurve.getPointAt(1.0);
      const topTangent = trunkCurve.getTangentAt(1.0).normalize();
      canopyAttachmentNodes.push({
        pos: topApex.clone(),
        radius: H * (isFloralBudCanopy ? 0.42 : 0.36) * leafScale,
        stemRadius: trunkREnd,
        dir: topTangent,
        isPrimaryApex: true,
      });

      const branchTiers = isFloralBudCanopy
        ? Math.min(2, Math.max(0, (el.spiralArms || 2) - 1))
        : Math.max(5, Math.min(10, Math.round(el.padLayers || 7)));
      const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 1.0, 0.5, 1.5);

      for (let b = 0; b < branchTiers; b++) {
        const bt = isFloralBudCanopy
          ? 0.38 + b * 0.24
          : 0.32 + (b / Math.max(1, branchTiers - 1)) * 0.56;
        const origin = trunkCurve.getPointAt(bt);
        const rHere = THREE.MathUtils.lerp(trunkRStart, trunkREnd, bt);
        const bYaw = b * 2.35 + (b % 2 === 0 ? 0.2 : -0.2);
        const bLen =
          H *
          (isFloralBudCanopy ? 0.26 : (0.48 - bt * 0.15) * spreadMult) *
          (0.85 + rand() * 0.22);

        const bPts = [
          origin.clone(),
          new THREE.Vector3(
            origin.x + Math.cos(bYaw) * bLen * 0.45,
            origin.y + bLen * (isFloralBudCanopy ? 0.25 : 0.14),
            origin.z + Math.sin(bYaw) * bLen * 0.45
          ),
          new THREE.Vector3(
            origin.x + Math.cos(bYaw + 0.18) * bLen * 0.78,
            origin.y + bLen * (isFloralBudCanopy ? 0.45 : 0.11),
            origin.z + Math.sin(bYaw + 0.18) * bLen * 0.78
          ),
          new THREE.Vector3(
            origin.x + Math.cos(bYaw + 0.28) * bLen,
            origin.y + bLen * (isFloralBudCanopy ? 0.68 : 0.16),
            origin.z + Math.sin(bYaw + 0.28) * bLen
          ),
        ];

        const brRStart = rHere * 0.62;
        const brREnd = brRStart * (isFloralBudCanopy ? 0.36 : 0.24);
        bodyGeometries.push(
          buildSmoothCurveTube(
            bPts,
            brRStart,
            brREnd,
            Math.max(8, Math.round(14 * densityMult)),
            radialSegs,
            colTrunkDark,
            colTrunk,
            rand,
            6,
            0.14,
            false
          )
        );

        const brCurve = new THREE.CatmullRomCurve3(bPts);
        mainStemCurves.push({ curve: brCurve, rStart: brRStart, rEnd: brREnd });

        canopyAttachmentNodes.push({
          pos: brCurve.getPointAt(1.0),
          radius: (isFloralBudCanopy ? H * 0.24 : bLen * 0.56) * leafScale,
          stemRadius: brREnd,
          dir: brCurve.getTangentAt(1.0).normalize(),
        });

        if (el.canopyElement === 'cloud_bonsai_pads') {
          canopyAttachmentNodes.push({
            pos: brCurve.getPointAt(0.62),
            radius: bLen * 0.42 * leafScale,
            stemRadius: THREE.MathUtils.lerp(brRStart, brREnd, 0.62),
            dir: new THREE.Vector3(0, 1, 0),
          });
        }
      }
    }
  } else if (el.stemStructure === 'strangler_root_cage') {
    // ───────────────────────────────────────────────────────────────────────
    // 10. JAULA DE RAÍCES ESTRANGULADORAS (BANYAN / FICUS)
    // Interwoven lattice of aerial strangler roots fusing into an upper crown
    // ───────────────────────────────────────────────────────────────────────
    const cageStrands = Math.max(6, Math.min(12, (el.spiralArms || 6) + 2));
    const cageH = H * 0.64;
    const crownCenter = new THREE.Vector3(0, cageH, 0);

    for (let s = 0; s < cageStrands; s++) {
      const baseAng = (s / cageStrands) * Math.PI * 2;
      const twistDir = s % 2 === 0 ? 1 : -1;
      const pts: THREE.Vector3[] = [];
      const steps = 22;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = baseAng + twistDir * t * Math.PI * 1.15 + Math.sin(t * Math.PI * 2) * 0.25;
        const rad =
          R *
          (2.4 * (1 - t * 0.62) + Math.sin(t * Math.PI) * 0.85) *
          (0.85 + 0.25 * Math.sin(s * 1.7 + t * 4));
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * rad,
            Math.max(-0.04, t * cageH),
            Math.sin(ang) * rad
          )
        );
      }
      const sRStart = R * 0.48;
      const sREnd = R * 0.34;
      bodyGeometries.push(
        buildSmoothCurveTube(
          pts,
          sRStart,
          sREnd,
          Math.max(16, Math.round(24 * densityMult)),
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          6,
          0.16,
          false
        )
      );
      const sCurve = new THREE.CatmullRomCurve3(pts);
      mainStemCurves.push({ curve: sCurve, rStart: sRStart, rEnd: sREnd });
    }

    // Horizontal anastomosing root bridges welding adjacent strands
    const bridgeCount = Math.max(5, Math.round(8 * densityMult));
    for (let br = 0; br < bridgeCount; br++) {
      const cA = mainStemCurves[br % mainStemCurves.length];
      const cB = mainStemCurves[(br + 1) % mainStemCurves.length];
      const tA = 0.22 + ((br * 0.19) % 0.62);
      const tB = THREE.MathUtils.clamp(tA + (rand() - 0.5) * 0.14, 0.18, 0.88);
      const pA = cA.curve.getPointAt(tA);
      const pB = cB.curve.getPointAt(tB);
      const mid = pA.clone().lerp(pB, 0.5);
      mid.y -= H * 0.03;
      bodyGeometries.push(
        buildSmoothCurveTube(
          [pA, mid, pB],
          R * 0.24,
          R * 0.22,
          8,
          6,
          colTrunkDark,
          colTrunk,
          rand,
          4,
          0.1,
          false
        )
      );
    }

    // Upper spreading boughs emerging from the fused root collar
    const boughCount = Math.max(4, Math.min(8, el.padLayers || 6));
    const spreadMult = THREE.MathUtils.clamp(
      el.branchSpread ?? 1.05,
      isSoftLeafCanopy ? 0.5 : 0.85,
      1.5
    );
    for (let b = 0; b < boughCount; b++) {
      const yaw = (b / boughCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
      const bLen = H * (0.34 + (b % 2) * 0.1) * spreadMult;
      const bPts = [
        crownCenter.clone(),
        new THREE.Vector3(
          Math.cos(yaw) * bLen * 0.52,
          cageH + H * 0.18,
          Math.sin(yaw) * bLen * 0.52
        ),
        new THREE.Vector3(
          Math.cos(yaw + 0.16) * bLen,
          cageH + H * (isSoftLeafCanopy ? 0.28 + (b % 2) * 0.07 : 0.25 + (b % 3) * 0.08),
          Math.sin(yaw + 0.16) * bLen
        ),
      ];
      const bR0 = R * 0.46;
      const bR1 = R * 0.18;
      bodyGeometries.push(
        buildSmoothCurveTube(
          bPts,
          bR0,
          bR1,
          12,
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          6,
          0.14,
          false
        )
      );
      const bCurve = new THREE.CatmullRomCurve3(bPts);
      mainStemCurves.push({ curve: bCurve, rStart: bR0, rEnd: bR1 });
      canopyAttachmentNodes.push({
        pos: bCurve.getPointAt(1.0),
        radius: H * 0.28 * leafScale,
        stemRadius: bR1,
        dir: bCurve.getTangentAt(1.0).normalize(),
        isPrimaryApex: b === 0,
      });
    }
  } else if (el.stemStructure === 'baobab_pachycaul_bottle') {
    // ───────────────────────────────────────────────────────────────────────
    // 11. TRONCO PAQUICAULE / BAOBAB BOTELLA
    // Massive swollen water-storing bottle trunk with compact root-like crown arms
    // ───────────────────────────────────────────────────────────────────────
    const isSteppedChaliceTrunk =
      el.canopyElement === 'procedural_lathe_head' ||
      el.synthesizedHeadTopology === 'revolved_lathe_chalice';
    const bottleR = isSteppedChaliceTrunk ? Math.min(R * 1.18, H * 0.135) : Math.min(R, H * 0.13);
    const bottleH = isSteppedChaliceTrunk ? H * 0.72 : H * 0.68;
    const bottleColTop =
      '#' +
      new THREE.Color(colTrunk)
        .lerp(new THREE.Color('#ffffff'), isSteppedChaliceTrunk ? 0.56 : 0.44)
        .getHexString();
    const bottleColBot =
      '#' +
      new THREE.Color(colTrunkDark)
        .lerp(new THREE.Color('#ffffff'), isSteppedChaliceTrunk ? 0.44 : 0.30)
        .getHexString();
    const lathePts: THREE.Vector2[] = [];
    const profileSteps = 32;
    for (let i = 0; i <= profileSteps; i++) {
      const t = i / profileSteps;
      const belly = isSteppedChaliceTrunk
        ? Math.sin(Math.pow(t, 0.45) * Math.PI) * 1.25 * Math.pow(1 - t, 0.72)
        : Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.05;
      const baseFlare = Math.pow(1 - t, 3.0) * 0.42;
      const neckTaper = isSteppedChaliceTrunk
        ? THREE.MathUtils.lerp(1.0, 0.44, Math.pow(t, 1.15))
        : THREE.MathUtils.lerp(1.0, 0.48, Math.pow(t, 1.7));
      const rad = bottleR * (1.16 + belly + baseFlare) * neckTaper;
      lathePts.push(new THREE.Vector2(Math.max(0.04, rad), -0.04 + t * bottleH));
    }
    const bottleGeo = new THREE.LatheGeometry(
      lathePts,
      Math.max(36, Math.round(48 * densityMult))
    );
    const bPos = bottleGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const vx = bPos.getX(i);
      const vy = bPos.getY(i);
      const vz = bPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const u = THREE.MathUtils.clamp(vy / bottleH, 0, 1);
      const flute =
        1 +
        Math.sin(ang * 10 + u * 1.4) * 0.028 * (1 - u * 0.35) +
        Math.cos(ang * 4) * 0.024;
      bPos.setXYZ(i, vx * flute, vy, vz * flute);
    }
    bottleGeo.computeVertexNormals();
    colorizeGeometryByHeight(bottleGeo, bottleColBot, bottleColTop, -0.04, bottleH);
    bodyGeometries.push(bottleGeo);

    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(0, bottleH * 0.5, 0),
      new THREE.Vector3(0, bottleH, 0),
    ]);
    mainStemCurves.push({ curve: spineCurve, rStart: bottleR * 1.75, rEnd: bottleR * 0.85 });

    const armCount = isSteppedChaliceTrunk
      ? 3
      : isSoftLeafCanopy
      ? Math.max(5, Math.min(9, el.padLayers || 6))
      : Math.max(4, Math.min(6, el.padLayers || 5));
    const spreadMult = THREE.MathUtils.clamp(
      el.branchSpread ?? 0.95,
      isSoftLeafCanopy ? 0.5 : 0.88,
      1.45
    );
    const armTipCol = isSteppedChaliceTrunk
      ? '#' + new THREE.Color(bottleColTop).lerp(new THREE.Color('#ebe5d9'), 0.62).getHexString()
      : bottleColTop;
    for (let a = 0; a < armCount; a++) {
      const yaw = isSteppedChaliceTrunk
        ? a === 0
          ? 0.25
          : a === 1
          ? 2.65
          : -1.15
        : (a / armCount) * Math.PI * 2 + (rand() - 0.5) * (isSoftLeafCanopy ? 0.25 : 0.14);
      const startY = isSteppedChaliceTrunk
        ? bottleH * (a === 0 ? 0.94 : a === 1 ? 0.62 : 0.42)
        : bottleH * 0.94;
      const armLen = isSteppedChaliceTrunk
        ? H * (a === 0 ? 0.05 : a === 1 ? 0.14 : 0.15) * spreadMult
        : H * ((isSoftLeafCanopy ? 0.26 : 0.32) + (a % 2) * 0.10) * spreadMult;
      const startR = isSteppedChaliceTrunk ? bottleR * (a === 0 ? 0.45 : 0.85) : bottleR * 0.65;
      const endY = isSteppedChaliceTrunk
        ? startY + H * (a === 0 ? 0.14 : a === 1 ? 0.11 : 0.09)
        : bottleH + H * (isSoftLeafCanopy ? 0.26 : 0.22 + (a % 2) * 0.11);
      const aPts = [
        new THREE.Vector3(Math.cos(yaw) * startR * 0.35, startY, Math.sin(yaw) * startR * 0.35),
        new THREE.Vector3(
          Math.cos(yaw) * (startR * 0.7 + armLen * 0.55),
          (startY + endY) * 0.5 + H * 0.02,
          Math.sin(yaw) * (startR * 0.7 + armLen * 0.55)
        ),
        new THREE.Vector3(
          Math.cos(yaw + 0.08) * (startR * 0.7 + armLen),
          endY,
          Math.sin(yaw + 0.08) * (startR * 0.7 + armLen)
        ),
      ];
      const aR0 = isSteppedChaliceTrunk ? bottleR * (a === 0 ? 0.52 : 0.42) : bottleR * 0.58;
      const aR1 = isSteppedChaliceTrunk ? bottleR * (a === 0 ? 0.30 : 0.24) : bottleR * 0.16;
      bodyGeometries.push(
        buildSmoothCurveTube(
          aPts,
          aR0,
          aR1,
          10,
          radialSegs,
          bottleColBot,
          armTipCol,
          rand,
          8,
          isSteppedChaliceTrunk ? 0.08 : 0.18,
          false
        )
      );
      const aCurve = new THREE.CatmullRomCurve3(aPts);
      mainStemCurves.push({ curve: aCurve, rStart: aR0, rEnd: aR1 });
      canopyAttachmentNodes.push({
        pos: aCurve.getPointAt(1.0),
        radius: (isSteppedChaliceTrunk ? H * (a === 0 ? 0.24 : 0.19) : H * 0.26) * leafScale,
        stemRadius: aR1,
        dir: aCurve.getTangentAt(1.0).normalize(),
        isPrimaryApex: a === 0,
      });
    }
  } else if (el.stemStructure === 'mangrove_stilt_arch') {
    // ───────────────────────────────────────────────────────────────────────
    // 12. RAÍCES ZANCO ARQUEADAS (MANGLAR / PANDANUS)
    // Elevated trunk perched on dramatic parabolic stilt root arches
    // ───────────────────────────────────────────────────────────────────────
    const stiltH = H * 0.42;
    const forkH = H * 0.68;
    const trunkPts = [
      new THREE.Vector3(0, stiltH * 0.55, 0),
      new THREE.Vector3(Math.sin(0.5) * H * 0.05 * gnarl, (stiltH + forkH) * 0.5, 0),
      new THREE.Vector3(0, forkH, 0),
    ];
    const trunkR0 = R * 1.15;
    const trunkR1 = R * 0.65;
    bodyGeometries.push(
      buildSmoothCurveTube(
        trunkPts,
        trunkR0,
        trunkR1,
        14,
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        6,
        0.14,
        false
      )
    );
    const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
    mainStemCurves.push({ curve: trunkCurve, rStart: trunkR0, rEnd: trunkR1 });

    // Parabolic stilt root arches radiating from the elevated stem down into the substrate
    const stiltCount = Math.max(7, Math.min(14, (el.spiralArms || 6) * 2));
    for (let s = 0; s < stiltCount; s++) {
      const tier = s % 2;
      const attachY = stiltH * (0.65 + tier * 0.32);
      const yaw = (s / stiltCount) * Math.PI * 2 + tier * 0.22;
      const spanR = H * (0.28 + tier * 0.14) * (0.88 + rand() * 0.24);
      const sPts = [
        new THREE.Vector3(0, attachY, 0),
        new THREE.Vector3(
          Math.cos(yaw) * spanR * 0.58,
          attachY * 0.86,
          Math.sin(yaw) * spanR * 0.58
        ),
        new THREE.Vector3(
          Math.cos(yaw) * spanR * 0.92,
          attachY * 0.38,
          Math.sin(yaw) * spanR * 0.92
        ),
        new THREE.Vector3(Math.cos(yaw) * spanR, -0.05, Math.sin(yaw) * spanR),
      ];
      const sr0 = R * (0.36 + tier * 0.08);
      const sr1 = R * 0.22;
      bodyGeometries.push(
        buildSmoothCurveTube(
          sPts,
          sr0,
          sr1,
          12,
          radialSegs - 1,
          colTrunkDark,
          colTrunk,
          rand,
          4,
          0.1,
          false
        )
      );
      mainStemCurves.push({
        curve: new THREE.CatmullRomCurve3(sPts),
        rStart: sr0,
        rEnd: sr1,
      });
    }

    // Upper crown branches
    const bCount = Math.max(4, Math.min(7, el.padLayers || 5));
    for (let b = 0; b < bCount; b++) {
      const yaw = (b / bCount) * Math.PI * 2;
      const bSpan = H * 0.32 * THREE.MathUtils.clamp(el.branchSpread ?? 0.95, 0.5, 1.4);
      const bPts = [
        new THREE.Vector3(0, forkH, 0),
        new THREE.Vector3(Math.cos(yaw) * bSpan * 0.55, forkH + H * 0.18, Math.sin(yaw) * bSpan * 0.55),
        new THREE.Vector3(Math.cos(yaw) * bSpan, forkH + H * 0.28, Math.sin(yaw) * bSpan),
      ];
      const br0 = trunkR1 * 0.65;
      const br1 = br0 * 0.34;
      bodyGeometries.push(
        buildSmoothCurveTube(bPts, br0, br1, 10, radialSegs, colTrunkDark, colTrunk, rand, 4, 0.1, false)
      );
      const bCurve = new THREE.CatmullRomCurve3(bPts);
      mainStemCurves.push({ curve: bCurve, rStart: br0, rEnd: br1 });
      canopyAttachmentNodes.push({
        pos: bCurve.getPointAt(1.0),
        radius: H * 0.26 * leafScale,
        stemRadius: br1,
        dir: bCurve.getTangentAt(1.0).normalize(),
        isPrimaryApex: b === 0,
      });
    }
  } else if (el.stemStructure === 'dichotomous_dragon_tree') {
    // ───────────────────────────────────────────────────────────────────────
    // 13. BIFURCACIÓN DICOTÓMICA (DRAGO / DRACAENA / SOCOTRA)
    // Symmetrical Y-forking umbrella architecture crowned by dense terminal rosettes
    // ───────────────────────────────────────────────────────────────────────
    const stemH = H * 0.46;
    const trunkPts = [
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(0, stemH * 0.5, 0),
      new THREE.Vector3(0, stemH, 0),
    ];
    const tR0 = R * 1.42;
    const tR1 = R * 0.92;
    bodyGeometries.push(
      buildSmoothCurveTube(
        trunkPts,
        tR0,
        tR1,
        14,
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        8,
        0.12,
        false
      )
    );
    mainStemCurves.push({
      curve: new THREE.CatmullRomCurve3(trunkPts),
      rStart: tR0,
      rEnd: tR1,
    });

    const primaryForks = Math.max(3, Math.min(5, el.spiralArms || 4));
    const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 1.0, 0.5, 1.45);
    const tier1Len = H * 0.24 * spreadMult;
    const tier2Len = H * 0.22 * spreadMult;

    for (let f1 = 0; f1 < primaryForks; f1++) {
      const yaw1 = (f1 / primaryForks) * Math.PI * 2;
      const p1End = new THREE.Vector3(
        Math.cos(yaw1) * tier1Len,
        stemH + H * 0.2,
        Math.sin(yaw1) * tier1Len
      );
      const p1Mid = new THREE.Vector3(
        Math.cos(yaw1) * tier1Len * 0.48,
        stemH + H * 0.09,
        Math.sin(yaw1) * tier1Len * 0.48
      );
      const r1Start = tR1 * 0.62;
      const r1End = r1Start * 0.72;
      bodyGeometries.push(
        buildSmoothCurveTube(
          [new THREE.Vector3(0, stemH, 0), p1Mid, p1End],
          r1Start,
          r1End,
          8,
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          4,
          0.08,
          false
        )
      );
      mainStemCurves.push({
        curve: new THREE.CatmullRomCurve3([new THREE.Vector3(0, stemH, 0), p1Mid, p1End]),
        rStart: r1Start,
        rEnd: r1End,
      });

      // Dichotomous Y-split into 2 secondary branches
      for (const side of [-1, 1]) {
        const yaw2 = yaw1 + side * 0.52;
        const p2End = new THREE.Vector3(
          p1End.x + Math.cos(yaw2) * tier2Len,
          p1End.y + H * 0.18,
          p1End.z + Math.sin(yaw2) * tier2Len
        );
        const p2Mid = p1End.clone().lerp(p2End, 0.5);
        p2Mid.y -= H * 0.02;
        const r2Start = r1End * 0.76;
        const r2End = r2Start * 0.68;
        bodyGeometries.push(
          buildSmoothCurveTube(
            [p1End.clone(), p2Mid, p2End],
            r2Start,
            r2End,
            8,
            radialSegs - 1,
            colTrunkDark,
            colTrunk,
            rand,
            0,
            0,
            false
          )
        );
        const c2 = new THREE.CatmullRomCurve3([p1End.clone(), p2Mid, p2End]);
        mainStemCurves.push({ curve: c2, rStart: r2Start, rEnd: r2End });
        canopyAttachmentNodes.push({
          pos: p2End.clone(),
          radius: H * 0.24 * leafScale,
          stemRadius: r2End,
          dir: new THREE.Vector3(Math.cos(yaw2) * 0.22, 0.96, Math.sin(yaw2) * 0.22).normalize(),
          isPrimaryApex: f1 === 0 && side === 1,
        });
      }
    }
  } else if (el.stemStructure === 'braided_helix_trunks') {
    // ───────────────────────────────────────────────────────────────────────
    // 14. TRONCOS TRENZADOS EN DOBLE / TRIPLE HÉLICE (FICUS / PACHIRA)
    // Tightly braided helical trunks opening into a symmetrical high crown
    // ───────────────────────────────────────────────────────────────────────
    const strandCount = Math.max(3, Math.min(5, el.spiralArms || 3));
    const braidH = H * 0.74;
    const braidR = R * 0.85;
    const turns = 1.8 + gnarl * 1.1;

    for (let s = 0; s < strandCount; s++) {
      const phase = (s / strandCount) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = phase + t * Math.PI * 2 * turns;
        const env = Math.sin(t * Math.PI * 0.85);
        const rOff = braidR * (0.45 + 0.55 * env);
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * rOff,
            Math.max(-0.04, t * braidH),
            Math.sin(ang) * rOff
          )
        );
      }
      // Flare outward at top of the braid
      const topYaw = phase + turns * Math.PI * 2;
      const flareDist = H * 0.24 * THREE.MathUtils.clamp(el.branchSpread ?? 0.95, 0.5, 1.4);
      pts.push(
        new THREE.Vector3(
          Math.cos(topYaw) * flareDist,
          braidH + H * 0.16,
          Math.sin(topYaw) * flareDist
        )
      );

      const sR0 = R * 0.58;
      const sR1 = R * 0.22;
      bodyGeometries.push(
        buildSmoothCurveTube(
          pts,
          sR0,
          sR1,
          Math.max(20, Math.round(28 * densityMult)),
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          4,
          0.12,
          false
        )
      );
      const sCurve = new THREE.CatmullRomCurve3(pts);
      mainStemCurves.push({ curve: sCurve, rStart: sR0, rEnd: sR1 });
      canopyAttachmentNodes.push({
        pos: sCurve.getPointAt(1.0),
        radius: H * 0.28 * leafScale,
        stemRadius: sR1,
        dir: sCurve.getTangentAt(1.0).normalize(),
        isPrimaryApex: s === 0,
      });
    }
  } else if (el.stemStructure === 'segmented_bamboo_equisetum') {
    // ───────────────────────────────────────────────────────────────────────
    // 15. CAÑAS SEGMENTADAS CON NUDOS (BAMBÚ / EQUISETUM)
    // Clump of gracefully arching segmented culms with prominent nodal rings
    // ───────────────────────────────────────────────────────────────────────
    const culmCount = Math.max(3, Math.min(9, el.spiralArms || 5));
    const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 0.85, 0.4, 1.4);

    for (let c = 0; c < culmCount; c++) {
      const yaw = (c / culmCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
      const culmH = H * (c === 0 ? 0.96 : 0.72 + (c % 3) * 0.1);
      const baseDist = c === 0 ? 0 : R * (0.85 + (c % 2) * 0.45);
      const archSpan = culmH * (0.14 + (c === 0 ? 0.05 : 0.16)) * spreadMult;
      const culmSteps = 24;
      const culmPts: THREE.Vector3[] = [];

      for (let i = 0; i <= culmSteps; i++) {
        const t = i / culmSteps;
        const arch = Math.pow(t, 1.75) * archSpan;
        culmPts.push(
          new THREE.Vector3(
            Math.cos(yaw) * (baseDist + arch),
            Math.max(-0.04, t * culmH),
            Math.sin(yaw) * (baseDist + arch)
          )
        );
      }

      const cR0 = R * (c === 0 ? 0.46 : 0.36);
      const cR1 = cR0 * 0.32;
      bodyGeometries.push(
        buildSmoothCurveTube(
          culmPts,
          cR0,
          cR1,
          Math.max(16, Math.round(24 * densityMult)),
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          0,
          0,
          false
        )
      );
      const cCurve = new THREE.CatmullRomCurve3(culmPts);
      mainStemCurves.push({ curve: cCurve, rStart: cR0, rEnd: cR1 });

      // Nodal rings + whorled nodal side twigs
      const nodeCount = 7;
      for (let n = 1; n <= nodeCount; n++) {
        const nt = n / (nodeCount + 0.5);
        const nPos = cCurve.getPointAt(nt);
        const nTan = cCurve.getTangentAt(nt).normalize();
        const rHere = THREE.MathUtils.lerp(cR0, cR1, Math.pow(nt, 0.78));

        const ringGeo = new THREE.TorusGeometry(rHere * 1.12, rHere * 0.22, 6, 12);
        ringGeo.rotateX(Math.PI * 0.5);
        const qAlign = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nTan);
        const mRing = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
        mRing.setPosition(nPos.x, nPos.y, nPos.z);
        ringGeo.applyMatrix4(mRing);
        colorizeGeometryByHeight(ringGeo, colTrunkDark, colAccent, -0.05, rHere * 0.25);
        bodyGeometries.push(ringGeo);

        if (n >= 4) {
          canopyAttachmentNodes.push({
            pos: nPos.clone(),
            radius: H * 0.16 * leafScale,
            stemRadius: rHere,
            dir: new THREE.Vector3(Math.cos(yaw + n * 1.9) * 0.65, 0.75, Math.sin(yaw + n * 1.9) * 0.65).normalize(),
          });
        }
      }

      canopyAttachmentNodes.push({
        pos: cCurve.getPointAt(1.0),
        radius: H * 0.22 * leafScale,
        stemRadius: cR1,
        dir: cCurve.getTangentAt(1.0).normalize(),
        isPrimaryApex: c === 0,
      });
    }
  } else if (el.stemStructure === 'hollow_ancient_snag') {
    // ───────────────────────────────────────────────────────────────────────
    // 16. TRONCO ANCESTRAL HUECO / TOCÓN PARTIDO
    // Split hollow cathedral trunk shell formed by fused buttress ribs and jagged snags
    // ───────────────────────────────────────────────────────────────────────
    const ribCount = 7;
    const snagH = H * 0.76;
    for (let r = 0; r < ribCount; r++) {
      // Leave a natural hollow cathedral opening on the front (+Z)
      const ang = ((r + 0.6) / (ribCount + 0.8)) * Math.PI * 1.72 + 0.45;
      const ribH = snagH * (0.72 + (r % 3) * 0.14);
      const pts: THREE.Vector3[] = [];
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const flare = Math.pow(1 - t, 2.2) * R * 1.35;
        const twist = t * 0.35 * gnarl;
        const rad = R * (1.05 - t * 0.25) + flare;
        pts.push(
          new THREE.Vector3(
            Math.cos(ang + twist) * rad,
            Math.max(-0.04, t * ribH),
            Math.sin(ang + twist) * rad
          )
        );
      }
      const rR0 = R * 0.56;
      const rR1 = R * 0.18;
      bodyGeometries.push(
        buildSmoothCurveTube(
          pts,
          rR0,
          rR1,
          14,
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          8,
          0.22,
          false
        )
      );
      const rCurve = new THREE.CatmullRomCurve3(pts);
      mainStemCurves.push({ curve: rCurve, rStart: rR0, rEnd: rR1 });

      if (r % 2 === 0) {
        const limbOrigin = rCurve.getPointAt(0.75);
        const limbLen = H * (0.22 + (r % 3) * 0.06);
        const lPts = [
          limbOrigin.clone(),
          new THREE.Vector3(
            limbOrigin.x + Math.cos(ang) * limbLen * 0.55,
            limbOrigin.y + limbLen * 0.35,
            limbOrigin.z + Math.sin(ang) * limbLen * 0.55
          ),
          new THREE.Vector3(
            limbOrigin.x + Math.cos(ang + 0.2) * limbLen,
            limbOrigin.y + limbLen * 0.55,
            limbOrigin.z + Math.sin(ang + 0.2) * limbLen
          ),
        ];
        bodyGeometries.push(
          buildSmoothCurveTube(
            lPts,
            rR0 * 0.52,
            rR1 * 0.45,
            8,
            radialSegs - 1,
            colTrunkDark,
            colTrunk,
            rand,
            6,
            0.18,
            false
          )
        );
        const lCurve = new THREE.CatmullRomCurve3(lPts);
        mainStemCurves.push({ curve: lCurve, rStart: rR0 * 0.52, rEnd: rR1 * 0.45 });
        canopyAttachmentNodes.push({
          pos: lCurve.getPointAt(1.0),
          radius: H * 0.25 * leafScale,
          stemRadius: rR1 * 0.45,
          dir: lCurve.getTangentAt(1.0).normalize(),
          isPrimaryApex: r === 0,
        });
      }
    }
  } else if (el.stemStructure === 'creeping_rhizome_runners') {
    // ───────────────────────────────────────────────────────────────────────
    // 17. RIZOMA RASTRERO CON ESTOLONES Y BROTES VERTICALES
    // Thick horizontal creeping rhizome runners sending up vertical shoots
    // ───────────────────────────────────────────────────────────────────────
    const runnerCount = Math.max(3, Math.min(6, el.spiralArms || 4));
    const spanR = H * 0.48 * THREE.MathUtils.clamp(el.branchSpread ?? 1.0, 0.5, 1.45);

    for (let r = 0; r < runnerCount; r++) {
      const yaw = (r / runnerCount) * Math.PI * 2 + 0.2;
      const rPts: THREE.Vector3[] = [];
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wig = Math.sin(t * Math.PI * 2.5 + r) * 0.22;
        const dist = t * spanR;
        const archY = Math.sin(t * Math.PI * 3) * R * 0.42 + R * 0.25;
        rPts.push(
          new THREE.Vector3(
            Math.cos(yaw + wig) * dist,
            Math.max(-0.02, archY),
            Math.sin(yaw + wig) * dist
          )
        );
      }
      const r0 = R * 0.72;
      const r1 = R * 0.34;
      bodyGeometries.push(
        buildSmoothCurveTube(
          rPts,
          r0,
          r1,
          14,
          radialSegs,
          colTrunkDark,
          colTrunk,
          rand,
          6,
          0.16,
          false
        )
      );
      const rCurve = new THREE.CatmullRomCurve3(rPts);
      mainStemCurves.push({ curve: rCurve, rStart: r0, rEnd: r1 });

      // Vertical ascending shoots rising from nodes along each creeping rhizome
      const shootNodes = [0.22, 0.58, 0.92];
      shootNodes.forEach((st, sIdx) => {
        if (r > 0 && sIdx === 0) return;
        const origin = rCurve.getPointAt(st);
        const shootH = H * (0.72 - st * 0.24) * (0.88 + rand() * 0.2);
        const sPts = [
          origin.clone(),
          new THREE.Vector3(
            origin.x + Math.cos(yaw) * shootH * 0.08,
            origin.y + shootH * 0.52,
            origin.z + Math.sin(yaw) * shootH * 0.08
          ),
          new THREE.Vector3(
            origin.x + Math.cos(yaw + 0.2) * shootH * 0.14,
            origin.y + shootH,
            origin.z + Math.sin(yaw + 0.2) * shootH * 0.14
          ),
        ];
        const sr0 = THREE.MathUtils.lerp(r0, r1, st) * 0.72;
        const sr1 = sr0 * 0.38;
        bodyGeometries.push(
          buildSmoothCurveTube(sPts, sr0, sr1, 10, radialSegs - 1, colTrunkDark, colTrunk, rand, 4, 0.1, false)
        );
        const sCurve = new THREE.CatmullRomCurve3(sPts);
        mainStemCurves.push({ curve: sCurve, rStart: sr0, rEnd: sr1 });
        canopyAttachmentNodes.push({
          pos: sCurve.getPointAt(1.0),
          radius: H * (sIdx === 0 ? 0.32 : 0.24) * leafScale,
          stemRadius: sr1,
          dir: sCurve.getTangentAt(1.0).normalize(),
          isPrimaryApex: r === 0 && sIdx === 0,
        });
      });
    }
  } else if (el.stemStructure === 'scifi_tendril_cradle') {
    // ───────────────────────────────────────────────────────────────────────
    // 18. CÁLIZ DE TENTÁCULOS / SOPORTE DE GLOBOS SCI-FI
    // Alien pedestal trunk splitting into curving biomechanical cradle ribs
    // that cup a central plasma globe and hold satellite orbs at each rib tip
    // ───────────────────────────────────────────────────────────────────────
    const pedH = H * 0.38;
    const pedPts = [
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(0, pedH * 0.5, 0),
      new THREE.Vector3(0, pedH, 0),
    ];
    const pR0 = R * 1.45;
    const pR1 = R * 0.88;
    bodyGeometries.push(
      buildSmoothCurveTube(
        pedPts,
        pR0,
        pR1,
        14,
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        8,
        0.18,
        false
      )
    );
    mainStemCurves.push({
      curve: new THREE.CatmullRomCurve3(pedPts),
      rStart: pR0,
      rEnd: pR1,
    });

    // Central suspended cradle apex inside the chalice
    canopyAttachmentNodes.push({
      pos: new THREE.Vector3(0, pedH + H * 0.24, 0),
      radius: H * 0.38 * leafScale,
      stemRadius: pR1 * 0.55,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });

    const cradleCount = Math.max(5, Math.min(10, el.spiralArms || 6));
    const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 1.0, 0.5, 1.45);
    const cupR = H * 0.32 * spreadMult;
    const cupH = H * 0.48;

    for (let c = 0; c < cradleCount; c++) {
      const yaw = (c / cradleCount) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        // Bow outward then curve inward at the rim like a cradling claw
        const bow = Math.sin(t * Math.PI * 0.88) * cupR * (1.05 - Math.pow(t, 2.4) * 0.25);
        const twist = yaw + t * 0.42 * gnarl;
        pts.push(
          new THREE.Vector3(
            Math.cos(twist) * bow,
            pedH + Math.pow(t, 0.88) * cupH,
            Math.sin(twist) * bow
          )
        );
      }
      const cR0 = pR1 * 0.52;
      const cR1 = cR0 * 0.24;
      bodyGeometries.push(
        buildSmoothCurveTube(
          pts,
          cR0,
          cR1,
          14,
          radialSegs,
          colTrunkDark,
          colAccent,
          rand,
          6,
          0.14,
          false
        )
      );
      const cCurve = new THREE.CatmullRomCurve3(pts);
      mainStemCurves.push({ curve: cCurve, rStart: cR0, rEnd: cR1 });
      canopyAttachmentNodes.push({
        pos: cCurve.getPointAt(1.0),
        radius: H * 0.22 * leafScale,
        stemRadius: cR1,
        dir: cCurve.getTangentAt(1.0).normalize(),
      });
    }
  } else if (el.stemStructure === 'scaled_armored_caudex') {
    // ───────────────────────────────────────────────────────────────────────
    // 19. ESTÍPITE / CAUDEX ESCAMOSO ACORAZADO
    // Stately sweeping armored caudex with overlapping diamond plate scales
    // ───────────────────────────────────────────────────────────────────────
    const lean = H * 0.24 * THREE.MathUtils.clamp(el.trunkBentS ?? 0.45, 0, 1);
    const pts = [
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(lean * 0.45, H * 0.35, lean * 0.18),
      new THREE.Vector3(lean * 0.85, H * 0.72, -lean * 0.12),
      new THREE.Vector3(lean * 0.68, H * 0.98, 0),
    ];
    const cR0 = R * 1.15;
    const cR1 = R * 0.42;
    bodyGeometries.push(
      buildSmoothCurveTube(pts, cR0, cR1, 18, radialSegs, colTrunkDark, colTrunk, rand, 6, 0.14, false)
    );
    const curve = new THREE.CatmullRomCurve3(pts);
    mainStemCurves.push({ curve, rStart: cR0, rEnd: cR1 });
    // Dense overlapping diamond scales along caudex
    const rings = Math.max(10, Math.round(16 * Math.min(1.25, densityMult)));
    const frames = computeTwistFreeFrames(curve, rings);
    for (let i = 1; i < rings; i++) {
      const t = i / rings;
      const pt = curve.getPointAt(t);
      const T = frames.tangents[i];
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const rHere = THREE.MathUtils.lerp(cR0, cR1, Math.pow(t, 0.75));
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2 + (i % 2) * 0.52;
        const out = new THREE.Vector3(
          Math.cos(ang) * N.x + Math.sin(ang) * B.x,
          Math.cos(ang) * N.y + Math.sin(ang) * B.y,
          Math.cos(ang) * N.z + Math.sin(ang) * B.z
        ).normalize();
        const dirS = out.clone().multiplyScalar(0.65).addScaledVector(T, 0.58).normalize();
        const scaleLeaf = buildCustomContouredLeaf(Math.max(0.1, rHere * 1.45), 0.75, 1, 0.2, colTrunkDark, colLeafMain, rand);
        const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirS));
        m.setPosition(pt.x + out.x * rHere * 0.72, pt.y + out.y * rHere * 0.72, pt.z + out.z * rHere * 0.72);
        scaleLeaf.applyMatrix4(m);
        bodyGeometries.push(scaleLeaf);
      }
    }
    canopyAttachmentNodes.push({
      pos: curve.getPointAt(1.0),
      radius: H * 0.44 * leafScale,
      stemRadius: cR1,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });
  } else if (el.stemStructure === 'segmented_siphon_tubes') {
    // ───────────────────────────────────────────────────────────────────────
    // 20. SIFONES / CHIMENEAS TUBULARES SEGMENTADAS
    // Curved ringed tubular siphons with fluted collar rims
    // ───────────────────────────────────────────────────────────────────────
    const siphonCount = Math.max(2, Math.min(5, el.stemCount ?? el.spiralArms ?? 3));
    for (let s = 0; s < siphonCount; s++) {
      const yaw = (s / siphonCount) * Math.PI * 2;
      const isMain = s === 0;
      const sH = H * (isMain ? 0.96 : 0.55 + (s % 2) * 0.18);
      const off = isMain ? 0 : R * 1.15;
      const bow = H * 0.18 * (el.trunkBentS ?? 0.45);
      const pts = [
        new THREE.Vector3(Math.cos(yaw) * off * 0.4, -0.04, Math.sin(yaw) * off * 0.4),
        new THREE.Vector3(Math.cos(yaw) * (off + bow), sH * 0.45, Math.sin(yaw) * (off + bow)),
        new THREE.Vector3(Math.cos(yaw) * (off + bow * 0.4), sH, Math.sin(yaw) * (off + bow * 0.4)),
      ];
      const sR0 = R * (isMain ? 0.92 : 0.62);
      const sR1 = sR0 * 0.74;
      bodyGeometries.push(
        buildSmoothCurveTube(pts, sR0, sR1, 16, radialSegs, colTrunkDark, colTrunk, rand, 0, 0, false)
      );
      const sCurve = new THREE.CatmullRomCurve3(pts);
      mainStemCurves.push({ curve: sCurve, rStart: sR0, rEnd: sR1 });
      // Segmented annular rings along each siphon tube
      for (let k = 1; k <= 6; k++) {
        const pt = sCurve.getPointAt(k / 7);
        const tan = sCurve.getTangentAt(k / 7).normalize();
        const rHere = THREE.MathUtils.lerp(sR0, sR1, k / 7);
        const ring = new THREE.TorusGeometry(rHere * 1.02, rHere * 0.1, 6, 12);
        ring.rotateX(Math.PI * 0.5);
        ring.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan)));
        ring.translate(pt.x, pt.y, pt.z);
        const rStd = ensureStandardAttributes(ring);
        colorizeGeometryGradient(rStd, colTrunk, colAccent, rand, 0.03);
        bodyGeometries.push(rStd);
      }
      canopyAttachmentNodes.push({
        pos: sCurve.getPointAt(1.0),
        radius: H * (isMain ? 0.36 : 0.25) * leafScale,
        stemRadius: sR1,
        dir: sCurve.getTangentAt(1.0).normalize(),
        isPrimaryApex: isMain,
      });
    }
  } else if (el.stemStructure === 'swollen_ovary_calyx_stem') {
    // ───────────────────────────────────────────────────────────────────────
    // 21. TALLO CON BULBO OVÁRICO PANZUDO Y ZARCILLOS LATERALES
    // Herbaceous stem swelling into a prominent fluted ovary bulb beneath the bloom
    // ───────────────────────────────────────────────────────────────────────
    const stemH = H * 0.74;
    const pts = [
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(R * 0.35, stemH * 0.45, R * 0.18),
      new THREE.Vector3(0, stemH, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const sR0 = R * 0.55;
    const sR1 = R * 0.42;
    bodyGeometries.push(
      buildSmoothCurveTube(pts, sR0, sR1, 14, radialSegs, colTrunkDark, colTrunk, rand, 5, 0.12, false)
    );
    mainStemCurves.push({ curve, rStart: sR0, rEnd: sR1 });

    // Swollen gourd-like ovary bulb perched at upper stem
    const ovaryPos = curve.getPointAt(0.76);
    const ovR = R * 1.65;
    const ovary = new THREE.IcosahedronGeometry(ovR, 2);
    ovary.scale(0.92, 1.32, 0.92);
    ovary.translate(ovaryPos.x, ovaryPos.y, ovaryPos.z);
    const ovStd = ensureStandardAttributes(ovary);
    colorizeGeometryGradient(ovStd, colTrunk, colLeafMain, rand, 0.04);
    bodyGeometries.push(ovStd);

    // Radiating lateral stamen filaments emerging from the swollen ovary bulb
    for (let f = 0; f < 10; f++) {
      const ang = (f / 10) * Math.PI * 2;
      const p0 = ovaryPos.clone();
      const p1 = new THREE.Vector3(ovaryPos.x + Math.cos(ang) * ovR * 1.75, ovaryPos.y - ovR * 0.15, ovaryPos.z + Math.sin(ang) * ovR * 1.75);
      bodyGeometries.push(
        buildSmoothCurveTube([p0, p1], R * 0.08, R * 0.03, 5, 4, colFlower, colAccent, rand, 0, 0, true)
      );
      const tip = new THREE.IcosahedronGeometry(R * 0.14, 0);
      tip.translate(p1.x, p1.y, p1.z);
      const tStd = ensureStandardAttributes(tip);
      colorizeGeometryGradient(tStd, colFlower, colAccent, rand, 0.03);
      bodyGeometries.push(tStd);
    }

    canopyAttachmentNodes.push({
      pos: curve.getPointAt(1.0),
      radius: H * 0.45 * leafScale,
      stemRadius: sR1,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });
  } else if (el.stemStructure === 'ebony_fluted_bonsai_arch') {
    // ───────────────────────────────────────────────────────────────────────
    // 22. ARCO BONSÁI ACANALADO DE ÉBANO (Sculptural twisted fluted S-arch trunk + tiered limbs)
    // ───────────────────────────────────────────────────────────────────────
    const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 0.78, 0.45, 1.35);

    const archPts = [
      new THREE.Vector3(-H * 0.11 * spreadMult, -0.04, 0),
      new THREE.Vector3(-H * 0.28 * spreadMult, H * 0.24, H * 0.06 * spreadMult),
      new THREE.Vector3(-H * 0.10 * spreadMult, H * 0.52, -H * 0.05 * spreadMult),
      new THREE.Vector3(H * 0.20 * spreadMult, H * 0.72, H * 0.05 * spreadMult),
      new THREE.Vector3(H * 0.07 * spreadMult, H * 0.92, -H * 0.02),
    ];
    const mainArchCurve = new THREE.CatmullRomCurve3(archPts);
    bodyGeometries.push(
      buildSmoothCurveTube(archPts, R * 1.55, R * 0.38, 24, 12, colTrunkDark, colTrunk, rand, 8, 0.26, false)
    );
    mainStemCurves.push({ curve: mainArchCurve, rStart: R * 1.55, rEnd: R * 0.38 });

    // 5 nervios musculares helicoidales bien marcados siguiendo las normales del arco
    const fluteFrames = computeTwistFreeFrames(mainArchCurve, 20);
    const ridgeHighlight =
      '#' + new THREE.Color(colTrunk).lerp(new THREE.Color('#6b5b4e'), 0.28).getHexString();

    for (let strand = 0; strand < 5; strand++) {
      const phase = (strand / 5) * Math.PI * 2;
      const strandPts: THREE.Vector3[] = [];
      const steps = 20;
      for (let k = 0; k <= steps; k++) {
        const kt = k / steps;
        const cPos = mainArchCurve.getPointAt(kt);
        const N = fluteFrames.normals[k];
        const B = fluteFrames.binormals[k];
        const radAt = THREE.MathUtils.lerp(R * 1.38, R * 0.30, kt);
        const ang = phase + kt * Math.PI * 4.2;
        const offsetR = radAt * 0.90;
        strandPts.push(
          new THREE.Vector3(
            cPos.x + offsetR * (Math.cos(ang) * N.x + Math.sin(ang) * B.x),
            Math.max(-0.04, cPos.y + offsetR * (Math.cos(ang) * N.y + Math.sin(ang) * B.y)),
            cPos.z + offsetR * (Math.cos(ang) * N.z + Math.sin(ang) * B.z)
          )
        );
      }
      bodyGeometries.push(
        buildSmoothCurveTube(
          strandPts,
          R * 0.44,
          R * 0.12,
          20,
          6,
          colTrunkDark,
          ridgeHighlight,
          rand,
          4,
          0.16,
          false
        )
      );
    }

    // 5 dramatic curved bonsai limbs with secondary twigs & generous foliage pad nodes
    const limbSpecs = [
      { t: 0.38, dx: -0.38, dy: 0.24, dz: 0.16, rF: 0.52, padF: 0.36 },
      { t: 0.56, dx: 0.38, dy: 0.22, dz: -0.18, rF: 0.46, padF: 0.38 },
      { t: 0.72, dx: -0.28, dy: 0.22, dz: -0.22, rF: 0.40, padF: 0.35 },
      { t: 0.84, dx: 0.26, dy: 0.18, dz: 0.20, rF: 0.34, padF: 0.34 },
      { t: 0.92, dx: -0.16, dy: 0.14, dz: 0.14, rF: 0.28, padF: 0.32 },
    ];
    limbSpecs.forEach((ls) => {
      const origin = mainArchCurve.getPointAt(ls.t);
      const dxScaled = ls.dx * H * spreadMult;
      const dzScaled = ls.dz * H * spreadMult;
      const mid = origin.clone().add(new THREE.Vector3(dxScaled * 0.52, ls.dy * H * 0.32, dzScaled * 0.52));
      const end = origin.clone().add(new THREE.Vector3(dxScaled, ls.dy * H, dzScaled));
      const lCurve = new THREE.CatmullRomCurve3([origin, mid, end]);
      bodyGeometries.push(
        buildSmoothCurveTube([origin, mid, end], R * ls.rF, R * 0.15, 14, 8, colTrunkDark, colTrunk, rand, 5, 0.18, false)
      );
      mainStemCurves.push({ curve: lCurve, rStart: R * ls.rF, rEnd: R * 0.15 });
      canopyAttachmentNodes.push({
        pos: end,
        radius: H * ls.padF * leafScale,
        stemRadius: R * 0.15,
        dir: new THREE.Vector3(ls.dx * 0.3, 0.95, ls.dz * 0.3).normalize(),
      });
    });
    canopyAttachmentNodes.push({
      pos: mainArchCurve.getPointAt(1.0),
      radius: H * 0.44 * leafScale,
      stemRadius: R * 0.36,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });
  } else if (el.stemStructure === 'caudex_rosette_branch_tree') {
    // ───────────────────────────────────────────────────────────────────────
    // 23. ÁRBOL CAUDEX SUCULENTO CON BRAZOS DE ROSETAS (Lavender Echeveria Tree)
    // ───────────────────────────────────────────────────────────────────────
    const trunkH = H * 0.82;
    const tPts = [
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(R * 0.14, trunkH * 0.38, -R * 0.10),
      new THREE.Vector3(-R * 0.08, trunkH * 0.72, R * 0.08),
      new THREE.Vector3(0, trunkH, 0),
    ];
    const tCurve = new THREE.CatmullRomCurve3(tPts);
    bodyGeometries.push(
      buildSmoothCurveTube(tPts, R * 2.15, R * 0.82, 20, 12, colTrunkDark, colTrunk, rand, 4, 0.12, false)
    );
    mainStemCurves.push({ curve: tCurve, rStart: R * 2.15, rEnd: R * 0.82 });

    const armCount = Math.max(5, Math.min(9, el.stemCount || 6));
    for (let i = 0; i < armCount; i++) {
      const u = i / Math.max(1, armCount - 1);
      const ang = i * 2.399963 + 0.35; // espiral áurea alrededor del caudex
      const tPos = THREE.MathUtils.lerp(0.38, 0.88, u);
      const start = tCurve.getPointAt(tPos);
      // Brazos cortos y gruesos tipo caudex pachycaul (no ramas largas de árbol)
      const armLen = H * THREE.MathUtils.lerp(0.22, 0.13, u);
      const mid = start.clone().add(new THREE.Vector3(Math.cos(ang) * armLen * 0.58, armLen * 0.32, Math.sin(ang) * armLen * 0.58));
      const end = start.clone().add(new THREE.Vector3(Math.cos(ang) * armLen, armLen * 0.62, Math.sin(ang) * armLen));
      const aCurve = new THREE.CatmullRomCurve3([start, mid, end]);
      const rStartArm = R * THREE.MathUtils.lerp(0.68, 0.48, u);
      const rEndArm = R * THREE.MathUtils.lerp(0.42, 0.30, u);
      bodyGeometries.push(
        buildSmoothCurveTube([start, mid, end], rStartArm, rEndArm, 10, 8, colTrunkDark, colTrunk, rand, 3, 0.08, false)
      );
      mainStemCurves.push({ curve: aCurve, rStart: rStartArm, rEnd: rEndArm });
      canopyAttachmentNodes.push({
        pos: aCurve.getPointAt(0.84),
        radius: H * THREE.MathUtils.lerp(0.22, 0.18, u) * leafScale,
        stemRadius: rEndArm,
        dir: new THREE.Vector3(Math.cos(ang) * 0.72, 0.68, Math.sin(ang) * 0.72).normalize(),
      });
    }
    canopyAttachmentNodes.push({
      pos: tCurve.getPointAt(0.88).clone(),
      radius: H * 0.25 * leafScale,
      stemRadius: R * 0.65,
      dir: new THREE.Vector3(0, 1, 0),
      isPrimaryApex: true,
    });
  } else if (el.stemStructure === 'lepidodendron_scale_pillar') {
    // ───────────────────────────────────────────────────────────────────────
    // 24. PILAR ESCAMOSO CARBONÍFERO & RIZOMAS STIGMARIA (Lepidodendron / Sigillaria)
    // Columnar diamond-scarred trunk splitting dichotomously at crown + Stigmaria arms
    // ───────────────────────────────────────────────────────────────────────
    const isSigillariaTwinFork = (el.stemCount || 3) <= 2;
    const splitFrac = isSigillariaTwinFork ? 0.78 : 0.64;
    const forkH = H * splitFrac;
    const trunkPts = [
      new THREE.Vector3(0, -0.04, 0),
      new THREE.Vector3(Math.sin(0.9) * R * 0.45 * gnarl, forkH * 0.48, Math.cos(0.9) * R * 0.25 * gnarl),
      new THREE.Vector3(Math.sin(1.7) * R * 0.32 * gnarl, forkH, 0),
    ];
    const tCurve = new THREE.CatmullRomCurve3(trunkPts);
    const tR0 = R * 1.38;
    const tR1 = R * (isSigillariaTwinFork ? 0.86 : 0.72);
    bodyGeometries.push(
      buildSmoothCurveTube(
        trunkPts,
        tR0,
        tR1,
        Math.max(14, Math.round(22 * densityMult)),
        radialSegs + 2,
        colTrunkDark,
        colTrunk,
        rand,
        isSigillariaTwinFork ? 10 : 6,
        isSigillariaTwinFork ? 0.14 : 0.08,
        false
      )
    );
    mainStemCurves.push({ curve: tCurve, rStart: tR0, rEnd: tR1 });

    const forkBasePt = tCurve.getPointAt(1.0);

    // Continuous welded branch crotch collar at the trunk fork apex
    const forkHub = new THREE.SphereGeometry(tR1 * 1.05, radialSegs + 2, 8);
    forkHub.scale(1.0, 0.72, 1.0);
    forkHub.translate(forkBasePt.x, forkBasePt.y, forkBasePt.z);
    const fhStd = ensureStandardAttributes(forkHub);
    colorizeGeometryGradient(fhStd, colTrunkDark, colTrunk, rand, 0.03);
    bodyGeometries.push(fhStd);

    // Stigmaria horizontal dichotomous swamp rhizomes anchored into collar
    if (p.showRoots !== false) {
      for (let st = 0; st < 4; st++) {
        const sAng = (st / 4) * Math.PI * 2 + 0.38;
        const armLen = H * (0.16 + (p.rootLength || 0.9) * 0.14);
        const aOrigin = new THREE.Vector3(Math.cos(sAng) * tR0 * 0.55, 0.08, Math.sin(sAng) * tR0 * 0.55);
        const aMid = new THREE.Vector3(Math.cos(sAng) * armLen * 0.52, 0.02, Math.sin(sAng) * armLen * 0.52);
        const forkBase = aMid.clone();
        bodyGeometries.push(
          buildSmoothCurveTube([aOrigin, forkBase], tR0 * 0.52, tR0 * 0.34, 6, 6, colTrunkDark, colTrunk, rand, 4, 0.08, false)
        );
        for (const fSign of [-1, 1]) {
          const fAng = sAng + fSign * 0.42;
          const fEnd = new THREE.Vector3(
            forkBase.x + Math.cos(fAng) * armLen * 0.58,
            -0.05,
            forkBase.z + Math.sin(fAng) * armLen * 0.58
          );
          const fCtrl = forkBase.clone().lerp(fEnd, 0.5);
          fCtrl.y += 0.02;
          bodyGeometries.push(
            buildSmoothCurveTube([forkBase, fCtrl, fEnd], tR0 * 0.34, tR0 * 0.11, 7, 5, colTrunkDark, colTrunk, rand, 3, 0.06, false)
          );
        }
      }
    }

    if (isSigillariaTwinFork) {
      // Sigillaria: stout short twin/triple upward Y-forks topped directly by dense tuft heads
      const arms = Math.max(2, Math.min(3, el.stemCount || 2));
      for (let a = 0; a < arms; a++) {
        const yaw = (a / arms) * Math.PI * 2 + 0.4;
        const spread = H * 0.12 * (el.branchSpread ?? 0.85);
        const endPt = new THREE.Vector3(
          forkBasePt.x + Math.cos(yaw) * spread,
          H * 0.96,
          forkBasePt.z + Math.sin(yaw) * spread
        );
        const bDir = endPt.clone().sub(forkBasePt).normalize();
        const startPt = forkBasePt.clone().addScaledVector(bDir, -tR1 * 0.22);
        const midPt = startPt.clone().lerp(endPt, 0.48);
        midPt.x *= 0.82;
        midPt.z *= 0.82;
        const aCurve = new THREE.CatmullRomCurve3([startPt, midPt, endPt]);
        bodyGeometries.push(
          buildSmoothCurveTube([startPt, midPt, endPt], tR1 * 0.78, tR1 * 0.52, 8, radialSegs, colTrunkDark, colTrunk, rand, 8, 0.12, false)
        );
        mainStemCurves.push({ curve: aCurve, rStart: tR1 * 0.78, rEnd: tR1 * 0.52 });
        canopyAttachmentNodes.push({
          pos: endPt,
          radius: H * 0.25 * leafScale,
          stemRadius: tR1 * 0.52,
          dir: new THREE.Vector3(Math.cos(yaw) * 0.28, 0.96, Math.sin(yaw) * 0.28).normalize(),
          isPrimaryApex: a === 0,
        });
      }
    } else {
      // Lepidodendron: dichotomous multi-tier chandelier arms + terminal secondary Y-forks
      const primaryArms = Math.max(3, Math.min(4, el.stemCount || 3));
      const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 0.95, 0.5, 1.4);
      for (let b = 0; b < primaryArms; b++) {
        const pYaw = (b / primaryArms) * Math.PI * 2 + 0.25;
        const pSpan = H * 0.19 * spreadMult;
        const pEnd = new THREE.Vector3(
          forkBasePt.x + Math.cos(pYaw) * pSpan,
          forkH + H * 0.16,
          forkBasePt.z + Math.sin(pYaw) * pSpan
        );
        const pDir = pEnd.clone().sub(forkBasePt).normalize();
        const pStart = forkBasePt.clone().addScaledVector(pDir, -tR1 * 0.22);
        const pMid = pStart.clone().lerp(pEnd, 0.52);
        const bR0 = tR1 * 0.72;
        const bR1 = bR0 * 0.76;
        bodyGeometries.push(
          buildSmoothCurveTube([pStart, pMid, pEnd], bR0, bR1, 8, radialSegs, colTrunkDark, colTrunk, rand, 4, 0.08, false)
        );
        mainStemCurves.push({ curve: new THREE.CatmullRomCurve3([pStart, pMid, pEnd]), rStart: bR0, rEnd: bR1 });

        // Secondary crotch collar at the branch bifurcation
        const secHub = new THREE.SphereGeometry(bR1 * 1.05, 8, 6);
        secHub.scale(1.0, 0.72, 1.0);
        secHub.translate(pEnd.x, pEnd.y, pEnd.z);
        const shStd = ensureStandardAttributes(secHub);
        colorizeGeometryGradient(shStd, colTrunkDark, colTrunk, rand, 0.03);
        bodyGeometries.push(shStd);

        for (const fSign of [-1, 1]) {
          const sYaw = pYaw + fSign * 0.52;
          const sSpan = H * 0.14 * spreadMult;
          const sEnd = new THREE.Vector3(
            pEnd.x + Math.cos(sYaw) * sSpan,
            H * (0.94 + (b === 0 && fSign > 0 ? 0.04 : 0)),
            pEnd.z + Math.sin(sYaw) * sSpan
          );
          const sDir = sEnd.clone().sub(pEnd).normalize();
          const sStart = pEnd.clone().addScaledVector(sDir, -bR1 * 0.20);
          const sMid = sStart.clone().lerp(sEnd, 0.5);
          sMid.y += H * 0.025;
          const sCurve = new THREE.CatmullRomCurve3([sStart, sMid, sEnd]);
          const sR0 = bR1 * 0.82;
          const sREnd = sR0 * 0.68;
          bodyGeometries.push(
            buildSmoothCurveTube([sStart, sMid, sEnd], sR0, sREnd, 7, Math.max(5, radialSegs - 2), colTrunkDark, colTrunk, rand, 3, 0.06, false)
          );
          mainStemCurves.push({ curve: sCurve, rStart: sR0, rEnd: sREnd });
          canopyAttachmentNodes.push({
            pos: sEnd,
            radius: H * 0.17 * leafScale,
            stemRadius: sREnd,
            dir: sCurve.getTangentAt(1.0).normalize(),
            isPrimaryApex: b === 0 && fSign === 1,
          });
        }
      }
    }
  } else if (el.stemStructure === 'prehistoric_monolith_spire') {
    // ───────────────────────────────────────────────────────────────────────
    // 25. MONOLITO FÚNGICO / EJES DICOTÓMICOS SIN HOJAS (Prototaxites / Cooksonia)
    // stemCount <= 2: Giant tapering fluted Devonian Prototaxites spire + basal pioners
    // stemCount >= 4: Multi-stemmed leafless Y-forking vascular cluster (Cooksonia)
    // ───────────────────────────────────────────────────────────────────────
    const isClusterPioneer = (el.stemCount || 1) >= 4;
    if (!isClusterPioneer) {
      const steps = 22;
      const monoPts: THREE.Vector3[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const leanX = Math.sin(t * 2.2) * R * 0.35 * gnarl;
        const leanZ = Math.cos(t * 1.6) * R * 0.18 * gnarl;
        monoPts.push(new THREE.Vector3(leanX, -0.04 + t * (H * 0.94), leanZ));
      }
      const mCurve = new THREE.CatmullRomCurve3(monoPts);
      const r0 = R * 2.15;
      const r1 = R * 0.58;
      bodyGeometries.push(
        buildSmoothCurveTube(
          monoPts,
          r0,
          r1,
          Math.max(16, Math.round(24 * densityMult)),
          radialSegs + 4,
          colTrunkDark,
          colTrunk,
          rand,
          8,
          0.14,
          false
        )
      );
      mainStemCurves.push({ curve: mCurve, rStart: r0, rEnd: r1 });

      // Rounded eroded blunt dome apex (Prototaxites log)
      const apexPt = mCurve.getPointAt(1.0);
      const dome = new THREE.SphereGeometry(r1 * 1.02, radialSegs + 2, 10);
      dome.scale(1.0, 1.45, 1.0);
      dome.translate(apexPt.x, apexPt.y, apexPt.z);
      const dStd = ensureStandardAttributes(dome);
      colorizeGeometryGradient(dStd, colTrunk, colLeafTip, rand, 0.05);
      bodyGeometries.push(dStd);

      // Subtle basal Cooksonia-like leafless shoots sprouting around the monolith plinth
      for (let sh = 0; sh < 5; sh++) {
        const ang = (sh / 5) * Math.PI * 2 + 0.5;
        const sR = r0 * (1.2 + rand() * 0.7);
        const sH = H * (0.14 + rand() * 0.1);
        const sOrigin = new THREE.Vector3(Math.cos(ang) * sR * 0.75, 0.0, Math.sin(ang) * sR * 0.75);
        const sFork = new THREE.Vector3(Math.cos(ang) * sR, sH * 0.58, Math.sin(ang) * sR);
        bodyGeometries.push(
          buildSmoothCurveTube([sOrigin, sFork], R * 0.14, R * 0.09, 5, 5, colLeafMain, colLeafTip, rand, 0, 0, false)
        );
        for (const fSign of [-1, 1]) {
          const fAng = ang + fSign * 0.45;
          const fTip = new THREE.Vector3(sFork.x + Math.cos(fAng) * sH * 0.36, sH, sFork.z + Math.sin(fAng) * sH * 0.36);
          const fDir = fTip.clone().sub(sFork).normalize();
          const fStart = sFork.clone().addScaledVector(fDir, -R * 0.02);
          bodyGeometries.push(
            buildSmoothCurveTube([fStart, fTip], R * 0.09, R * 0.055, 5, 5, colLeafMain, colLeafTip, rand, 0, 0, false)
          );
          const sporang = new THREE.IcosahedronGeometry(R * 0.14, 1);
          sporang.scale(1.1, 0.75, 1.1);
          sporang.translate(fTip.x, fTip.y, fTip.z);
          const spStd = ensureStandardAttributes(sporang);
          colorizeGeometryGradient(spStd, colAccent, colFlower, rand, 0.04);
          detailGeometries.push(spStd);
        }
      }
      canopyAttachmentNodes.push({
        pos: apexPt.clone().add(new THREE.Vector3(0, r1 * 0.4, 0)),
        radius: Math.max(0.28, r1 * 1.15),
        stemRadius: r1,
        dir: new THREE.Vector3(0, 1, 0),
        isPrimaryApex: true,
      });
    } else {
      // Leafless Silurian / Early Devonian Dichotomous Clump (Cooksonia / Rhynia)
      const shootCount = Math.max(5, Math.min(12, el.stemCount || 8));
      const spread = THREE.MathUtils.clamp(el.branchSpread ?? 0.9, 0.4, 1.4);
      for (let i = 0; i < shootCount; i++) {
        const yaw = i * 2.399963 + (rand() - 0.5) * 0.3;
        const frac = i / Math.max(1, shootCount - 1);
        const sH = H * THREE.MathUtils.lerp(0.62, 1.0, 1 - frac * 0.45);
        const rBaseOff = R * (0.4 + frac * 1.6) * spread;
        const s0 = new THREE.Vector3(Math.cos(yaw) * rBaseOff * 0.45, -0.02, Math.sin(yaw) * rBaseOff * 0.45);
        const sFork1 = new THREE.Vector3(Math.cos(yaw) * rBaseOff * 0.9, sH * 0.42, Math.sin(yaw) * rBaseOff * 0.9);
        const sCurve = new THREE.CatmullRomCurve3([s0, sFork1]);
        const rStem = R * 0.36;
        bodyGeometries.push(
          buildSmoothCurveTube([s0, sFork1], rStem, rStem * 0.72, 6, 5, colTrunkDark, colTrunk, rand, 0, 0, false)
        );
        if (i < 3) {
          mainStemCurves.push({ curve: sCurve, rStart: rStem, rEnd: rStem * 0.72 });
        }

        // First Y-fork -> Secondary Y-fork
        for (const f1 of [-1, 1]) {
          const y1 = yaw + f1 * 0.48;
          const sFork2 = new THREE.Vector3(
            sFork1.x + Math.cos(y1) * sH * 0.18 * spread,
            sH * 0.72,
            sFork1.z + Math.sin(y1) * sH * 0.18 * spread
          );
          const f1Dir = sFork2.clone().sub(sFork1).normalize();
          const f1Start = sFork1.clone().addScaledVector(f1Dir, -rStem * 0.12);
          bodyGeometries.push(
            buildSmoothCurveTube([f1Start, sFork2], rStem * 0.72, rStem * 0.48, 5, 5, colTrunkDark, colTrunk, rand, 0, 0, false)
          );
          for (const f2 of [-1, 1]) {
            const y2 = y1 + f2 * 0.38;
            const tipPos = new THREE.Vector3(
              sFork2.x + Math.cos(y2) * sH * 0.14 * spread,
              sH * (0.94 + rand() * 0.08),
              sFork2.z + Math.sin(y2) * sH * 0.14 * spread
            );
            const f2Dir = tipPos.clone().sub(sFork2).normalize();
            const f2Start = sFork2.clone().addScaledVector(f2Dir, -rStem * 0.08);
            const tipCtrl = f2Start.clone().lerp(tipPos, 0.5);
            tipCtrl.x += Math.cos(y2) * sH * 0.02;
            const tCurve2 = new THREE.CatmullRomCurve3([f2Start, tipCtrl, tipPos]);
            bodyGeometries.push(
              buildSmoothCurveTube([f2Start, tipCtrl, tipPos], rStem * 0.48, rStem * 0.28, 5, 4, colTrunkDark, colTrunk, rand, 0, 0, false)
            );
            canopyAttachmentNodes.push({
              pos: tipPos,
              radius: Math.max(0.18, H * 0.085 * leafScale),
              stemRadius: rStem * 0.28,
              dir: tCurve2.getTangentAt(1.0).normalize(),
              isPrimaryApex: i === 0 && f1 === 1 && f2 === 1,
            });
          }
        }
      }
    }
  } else if (el.stemStructure === 'bennettitalean_branched_pillar') {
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
    const isWeeping = el.stemStructure === 'weeping_willow' || (el.branchDroop ?? 0) > 0.25;
    const droop = THREE.MathUtils.clamp(el.branchDroop ?? (isWeeping ? 0.48 : -0.12), -0.5, 0.85);
    const spreadMult = THREE.MathUtils.clamp(el.branchSpread ?? 0.85, 0.4, 1.4);
    const stemTotal = Math.max(1, Math.min(12, Math.round(el.stemCount ?? 1)));
    const stemBraidTurns = THREE.MathUtils.clamp(el.stemBraidTurns ?? 0, 0, 3.5);
    const stemBraidFusion = THREE.MathUtils.clamp(el.stemBraidFusion ?? 0, 0, 1);
    const multiSpread = THREE.MathUtils.clamp(p.multiTrunkSpread ?? 0.45, 0.1, 1.0);
    const userForkRatio =
      el.forkHeight !== undefined ? THREE.MathUtils.clamp(el.forkHeight, 0.16, 0.88) : undefined;

    for (let sIdx = 0; sIdx < stemTotal; sIdx++) {
      const scale = sIdx === 0 ? 1.0 : THREE.MathUtils.lerp(0.88, 0.66, sIdx / stemTotal);
      const forkH =
        (userForkRatio ?? (iso === 'stem' ? 0.64 : isFloralBudCanopy ? 0.65 : 0.46)) * H * scale;
      const leanAz = (sIdx / Math.max(1, stemTotal)) * Math.PI * 2 + 0.4;
      const trunkPts: THREE.Vector3[] = [];

      if (stemTotal > 1 && (stemBraidTurns > 0.01 || stemBraidFusion > 0.01)) {
        const stepsK = Math.max(14, Math.round(12 + stemBraidTurns * 10));
        const baseOrbit = R * (0.38 + multiSpread * 0.45) * (1 - stemBraidFusion * 0.42);
        for (let k = 0; k <= stepsK; k++) {
          const kt = k / stepsK;
          const pinch = 1.0 - Math.sin(kt * Math.PI) * stemBraidFusion * 0.62;
          const az = (sIdx / stemTotal) * Math.PI * 2 + kt * stemBraidTurns * Math.PI * 2.0;
          const orbR =
            baseOrbit * pinch +
            Math.pow(kt, 1.6) * H * 0.05 * (1 - stemBraidFusion * 0.7) * multiSpread;
          trunkPts.push(
            new THREE.Vector3(
              Math.cos(az) * orbR,
              -0.04 + kt * (forkH + 0.04),
              Math.sin(az) * orbR
            )
          );
        }
      } else {
        const offsetR = sIdx === 0 ? 0 : R * (0.28 + multiSpread * 0.24);
        const baseX = Math.cos(leanAz) * offsetR;
        const baseZ = Math.sin(leanAz) * offsetR;
        const leanDist =
          H * (0.08 + 0.14 * gnarl) * (0.55 + multiSpread) * (sIdx === 0 ? 0.45 : 1.0);

        for (let k = 0; k <= 4; k++) {
          const kt = k / 4;
          const sCurve = Math.sin(kt * Math.PI * 1.15) * leanDist;
          const radialGrow = Math.pow(kt, 0.85) * leanDist * (sIdx === 0 ? 0.35 : 0.85);
          let tx = baseX + Math.cos(leanAz) * radialGrow + Math.cos(leanAz + Math.PI * 0.5) * sCurve * 0.45;
          let tz = baseZ + Math.sin(leanAz) * radialGrow + Math.sin(leanAz + Math.PI * 0.5) * sCurve * 0.45;

          if (sIdx === 0) {
            if (Array.isArray(el.trunkCurvePoints) && el.trunkCurvePoints.length > 0) {
              const pIdx = Math.min(el.trunkCurvePoints.length - 1, Math.floor(kt * (el.trunkCurvePoints.length - 1)));
              tx += el.trunkCurvePoints[pIdx] * H * 0.28;
            }
            if (typeof el.trunkLeanAngle === 'number') {
              tx += Math.sin(el.trunkLeanAngle) * (kt * forkH);
            }
          }

          trunkPts.push(new THREE.Vector3(tx, -0.04 + kt * (forkH + 0.04), tz));
        }
      }

      const trunkRStart = R * (iso === 'stem' ? 1.28 : 1.35) * scale;
      const trunkREnd = R * (iso === 'stem' ? 0.42 : 0.68) * scale;
      bodyGeometries.push(
        buildSmoothCurveTube(
          trunkPts,
          trunkRStart,
          trunkREnd,
          Math.max(16, Math.round(22 * densityMult)),
          radialSegs + 2,
          colTrunkDark,
          colTrunk,
          rand,
          8,
          0.16,
          false
        )
      );
      const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
      mainStemCurves.push({ curve: trunkCurve, rStart: trunkRStart, rEnd: trunkREnd });
      const forkOrigin = trunkCurve.getPointAt(1.0);
      const trunkTan = trunkCurve.getTangentAt(1.0).normalize();
      const isBraidedMulti = stemTotal > 1 && (stemBraidTurns > 0.01 || stemBraidFusion > 0.01);
      const topOutwardAz = isBraidedMulti
        ? (sIdx / stemTotal) * Math.PI * 2 +
          stemBraidTurns * Math.PI * 2.0 +
          Math.min(0.42, stemBraidTurns * 0.3)
        : leanAz;

      if (iso === 'stem') {
        const stubLen = H * 0.22 * scale;
        for (const side of [-1, 1]) {
          const stubYaw = topOutwardAz + side * 0.62 + (rand() - 0.5) * 0.2;
          const stubAnchor = forkOrigin.clone().addScaledVector(trunkTan, -trunkREnd * 0.65);
          const stubCollar = forkOrigin.clone().addScaledVector(trunkTan, trunkREnd * 0.15);
          const stubPts = [
            stubAnchor,
            stubCollar,
            new THREE.Vector3(
              forkOrigin.x + Math.cos(stubYaw) * stubLen * 0.52,
              forkOrigin.y + stubLen * 0.54,
              forkOrigin.z + Math.sin(stubYaw) * stubLen * 0.52
            ),
            new THREE.Vector3(
              forkOrigin.x + Math.cos(stubYaw) * stubLen,
              forkOrigin.y + stubLen * 0.9,
              forkOrigin.z + Math.sin(stubYaw) * stubLen
            ),
          ];
          const stubR0 = trunkREnd * 0.72;
          const stubR1 = trunkREnd * 0.34;
          bodyGeometries.push(
            buildSmoothCurveTube(
              stubPts,
              stubR0,
              stubR1,
              10,
              Math.max(6, radialSegs),
              colTrunkDark,
              colTrunk,
              rand,
              6,
              0.12,
              false
            )
          );
        }
        continue;
      }

      const boughCount =
        sIdx > 0
          ? Math.max(2, Math.round((el.primaryBranchCount ?? 4) * 0.6))
          : isFloralBudCanopy
          ? Math.min(3, Math.max(1, el.spiralArms || 1))
          : el.primaryBranchCount !== undefined
          ? Math.max(2, Math.min(12, Math.round(el.primaryBranchCount)))
          : Math.max(4, Math.min(8, Math.round(el.padLayers || el.spiralArms || 5)));
      const branchChaos = THREE.MathUtils.clamp(el.branchChaos ?? 0, 0, 1);

      for (let b = 0; b < boughCount; b++) {
        const bYaw =
          boughCount <= 3 && isBraidedMulti
            ? topOutwardAz + (b - (boughCount - 1) / 2) * 0.75 + (rand() - 0.5) * branchChaos * 0.4
            : (b / boughCount) * Math.PI * 2 +
              sIdx * 0.7 +
              (rand() - 0.5) * (0.25 + branchChaos * 0.8);
        const bSpread =
          H *
          (0.28 + (b % 2) * 0.12) *
          spreadMult *
          scale *
          (branchChaos > 0 ? 1 + (rand() - 0.5) * branchChaos * 0.45 : 1);
        const bTopY = forkH + H * (isWeeping ? 0.34 : 0.44) * scale * (0.88 + rand() * 0.18);
        const bTipY = bTopY - H * 0.22 * Math.max(0, droop);

        const boughPts = [
          forkOrigin.clone().addScaledVector(trunkTan, -trunkREnd * 0.55),
          forkOrigin.clone(),
          new THREE.Vector3(
            forkOrigin.x + Math.cos(bYaw) * bSpread * 0.52,
            forkOrigin.y + (bTopY - forkOrigin.y) * 0.65,
            forkOrigin.z + Math.sin(bYaw) * bSpread * 0.52
          ),
          new THREE.Vector3(
            forkOrigin.x + Math.cos(bYaw + 0.15) * bSpread,
            bTipY,
            forkOrigin.z + Math.sin(bYaw + 0.15) * bSpread
          ),
        ];
        const bRStart = trunkREnd * 0.68;
        const bREnd = bRStart * (isFloralBudCanopy ? 0.42 : 0.28);
        bodyGeometries.push(
          buildSmoothCurveTube(
            boughPts,
            bRStart,
            bREnd,
            Math.max(10, Math.round(14 * densityMult)),
            radialSegs,
            colTrunkDark,
            colTrunk,
            rand,
            6,
            0.12,
            false
          )
        );
        const bCurve = new THREE.CatmullRomCurve3(boughPts);
        mainStemCurves.push({ curve: bCurve, rStart: bRStart, rEnd: bREnd });

        canopyAttachmentNodes.push({
          pos: bCurve.getPointAt(1.0),
          radius: H * (isFloralBudCanopy ? 0.34 : 0.26) * leafScale * scale,
          stemRadius: bREnd,
          dir: bCurve.getTangentAt(1.0).normalize(),
          isPrimaryApex: sIdx === 0 && b === 0,
        });

        if (!isFloralBudCanopy) {
          for (const side of [-1, 1]) {
            const subOrigin = bCurve.getPointAt(0.58);
            const subYaw = bYaw + side * (0.58 + rand() * 0.22);
            const subLen = bSpread * 0.55;
            const subTipY = subOrigin.y + (isWeeping ? -subLen * 0.45 : subLen * 0.38);
            const subPts = [
              subOrigin.clone(),
              new THREE.Vector3(
                subOrigin.x + Math.cos(subYaw) * subLen * 0.55,
                subOrigin.y + subLen * 0.18,
                subOrigin.z + Math.sin(subYaw) * subLen * 0.55
              ),
              new THREE.Vector3(
                subOrigin.x + Math.cos(subYaw) * subLen,
                subTipY,
                subOrigin.z + Math.sin(subYaw) * subLen
              ),
            ];
            const sRStart = bRStart * 0.52;
            const sREnd = sRStart * 0.32;
            bodyGeometries.push(
              buildSmoothCurveTube(
                subPts,
                sRStart,
                sREnd,
                6,
                Math.max(5, radialSegs - 2),
                colTrunkDark,
                colTrunk,
                rand,
                4,
                0.08,
                false
              )
            );
            const sCurve = new THREE.CatmullRomCurve3(subPts);
            mainStemCurves.push({ curve: sCurve, rStart: sRStart, rEnd: sREnd });
            canopyAttachmentNodes.push({
              pos: sCurve.getPointAt(1.0),
              radius: H * 0.21 * leafScale * scale,
              stemRadius: sREnd,
              dir: sCurve.getTangentAt(1.0).normalize(),
            });
          }
        }
      }
    }
  }
  } finally {
    setActiveStemTubeOverrides(null);
  }
  applyParametricTrunkDeform(bodyGeometries, el, H);

  if (
    appliedStemOverrides &&
    (Math.abs(appliedStemOverrides.basalLean ?? 0) > 0.005 ||
      (appliedStemOverrides.internodeZigzag ?? 0) > 0.005 ||
      (appliedStemOverrides.organicAxisNoise ?? 0) > 0.005)
  ) {
    for (const entry of mainStemCurves) {
      entry.curve = buildDeformedStemCurve(entry.curve.points, appliedStemOverrides);
    }
    for (const node of canopyAttachmentNodes) {
      const off = evalWorldSpineOffset(node.pos.x, node.pos.y, node.pos.z, appliedStemOverrides);
      node.pos.x += off.dx;
      node.pos.z += off.dz;
    }
  }



  // ═══════════════════════════════════════════════════════════════════════════
  // LAYER 0 (POST-STEM WELDED): TRUNK-ATTACHED & LEAN-DEFORMED ROOT COLLAR
  // Only builds woody surface buttress roots on actual woody trees/bonsai/caudex
  // (never on herbaceous flower stalks, mushroom colonies, succulent rosettes, or coral tubes!)
  // ═══════════════════════════════════════════════════════════════════════════
  const stemSupportsWoodyButtressRoots =
    !isHerbaceousStalk &&
    !isMultiStalkColony &&
    !isClawOrCrownRosette &&
    el.stemStructure !== 'segmented_siphon_tubes' &&
    el.stemStructure !== 'creeping_rhizome_runners' &&
    el.stemStructure !== 'prehistoric_monolith_spire' &&
    el.stemStructure !== 'scifi_tendril_cradle';

  if (p.showRoots !== false && stemSupportsWoodyButtressRoots) {
    const totalRootBudget = Math.max(
      6,
      Math.round(
        (isClawOrCrownRosette ? 12 : p.rootCount || 8) * Math.min(1.4, densityMult)
      )
    );
    const groundThreshold = Math.max(0.35, H * 0.12);
    const candidateStems = mainStemCurves.filter(
      (s) => s.curve.getPointAt(0).y <= groundThreshold
    );
    const baseStems =
      candidateStems.length > 0
        ? candidateStems.slice(0, 3)
        : mainStemCurves.length > 0
        ? [mainStemCurves[0]]
        : [
            {
              curve: new THREE.CatmullRomCurve3([
                new THREE.Vector3(0, -0.04, 0),
                new THREE.Vector3(0, Math.max(0.8, H * 0.35), 0),
              ]),
              rStart: R,
              rEnd: R * 0.65,
            },
          ];

    baseStems.forEach((stemEntry, stemIdx) => {
      const nRoots =
        stemIdx === 0
          ? Math.max(5, Math.round(totalRootBudget * (baseStems.length === 1 ? 1.0 : 0.65)))
          : Math.max(3, Math.round((totalRootBudget * 0.35) / Math.max(1, baseStems.length - 1)));

      const basePt = stemEntry.curve.getPointAt(0);
      const baseTan = stemEntry.curve.getTangentAt(0.04).normalize();
      const trunkBaseR = Math.max(R * 0.92, stemEntry.rStart * 0.9);
      const leanXZ = new THREE.Vector3(baseTan.x, 0, baseTan.z);
      const leanMag = leanXZ.length();
      const leanDirX = leanMag > 0.04 ? leanXZ.x / leanMag : 0;
      const leanDirZ = leanMag > 0.04 ? leanXZ.z / leanMag : 0;
      const leanIntensity = Math.min(1.0, leanMag * 1.45);
      const stemScale = stemIdx === 0 ? 1.0 : 0.62;

      for (let r = 0; r < nRoots; r++) {
        const rAng = (r / nRoots) * Math.PI * 2 + (rand() - 0.5) * 0.28 + stemIdx * 0.45;
        const cosA = Math.cos(rAng);
        const sinA = Math.sin(rAng);
        const dotLean = leanMag > 0.04 ? cosA * leanDirX + sinA * leanDirZ : 0;

        // Tension side (dotLean < 0): climbs higher up the tilted trunk curve to brace against lean.
        // Compression side (dotLean > 0): tucks tightly lower under the arch with lateral S-curl.
        const tensionBoost = Math.max(0, -dotLean) * leanIntensity;
        const compressBoost = Math.max(0, dotLean) * leanIntensity;
        const tWeld = THREE.MathUtils.clamp(
          0.038 + (p.rootArch || 0.35) * 0.036 + tensionBoost * 0.068 - compressBoost * 0.015,
          0.02,
          0.16
        );

        const weldCenter = stemEntry.curve.getPointAt(tWeld);
        const weldTan = stemEntry.curve.getTangentAt(tWeld).normalize();

        const lenMult = 1.0 + tensionBoost * 0.44 - compressBoost * 0.12;
        const thickMult = 1.0 + tensionBoost * 0.28 + compressBoost * 0.14;
        const safeRootBase = stemEntry.rStart > 0 ? Math.min(R, stemEntry.rStart * 0.68) : R;
        const rLen =
          safeRootBase * (1.9 + (p.rootLength || 1.0) * (0.95 + rand() * 0.55)) * lenMult * stemScale;
        const rStartRad = trunkBaseR * (0.44 + rand() * 0.16) * thickMult;
        const wiggle = (rand() - 0.5) * 0.45 + dotLean * 0.22;

        // Point 0: buried right inside the curved trunk center so the joint is 100% continuous
        const p0 = new THREE.Vector3(
          weldCenter.x + cosA * trunkBaseR * 0.16,
          Math.max(0.03, weldCenter.y),
          weldCenter.z + sinA * trunkBaseR * 0.16
        );
        // Point 1: emergent root collar flare following trunk flare angle smoothly outward
        const collarOut = trunkBaseR * (0.72 + tensionBoost * 0.32);
        const flareDown = Math.max(
          0.04,
          p0.y * (0.64 + tensionBoost * 0.12) - weldTan.y * collarOut * 0.18
        );
        const p1 = new THREE.Vector3(
          weldCenter.x + cosA * collarOut,
          flareDown,
          weldCenter.z + sinA * collarOut
        );
        // Point 2: gnarled shoulder arching slightly before touching down
        const p2 = new THREE.Vector3(
          basePt.x + Math.cos(rAng + wiggle * 0.35) * rLen * 0.46,
          Math.max(0.035, p1.y * 0.46 + (p.rootArch || 0.35) * R * (0.28 + tensionBoost * 0.28)),
          basePt.z + Math.sin(rAng + wiggle * 0.35) * rLen * 0.46
        );
        // Point 3: surface crawl across the soil mound
        const p3 = new THREE.Vector3(
          basePt.x + Math.cos(rAng + wiggle * 0.85) * rLen * 0.80,
          0.025 + rand() * 0.025,
          basePt.z + Math.sin(rAng + wiggle * 0.85) * rLen * 0.80
        );
        // Point 4: plunging tip anchored beneath ground disk
        const p4 = new THREE.Vector3(
          basePt.x + Math.cos(rAng + wiggle * 1.15) * rLen,
          -0.06,
          basePt.z + Math.sin(rAng + wiggle * 1.15) * rLen
        );

        const rootCurvePts = [p0, p1, p2, p3, p4];
        bodyGeometries.push(
          buildSmoothCurveTube(
            rootCurvePts,
            rStartRad,
            rStartRad * 0.08,
            Math.max(7, Math.round(10 * densityMult)),
            Math.max(5, radialSegs - 2),
            colTrunkDark,
            colTrunk,
            rand,
            5,
            0.16,
            true
          )
        );

        // Secondary forked rootlet on primary roots for authentic gnarled nebari silhouette
        if (r % 2 === 0 && densityMult >= 0.7 && stemIdx === 0) {
          const forkSide = r % 4 === 0 ? 1 : -1;
          const forkAng = rAng + wiggle * 0.45 + forkSide * (0.42 + rand() * 0.24);
          const fStart = p2.clone().lerp(p3, 0.38);
          const fMid = new THREE.Vector3(
            basePt.x + Math.cos(forkAng) * rLen * 0.76,
            0.03,
            basePt.z + Math.sin(forkAng) * rLen * 0.76
          );
          const fTip = new THREE.Vector3(
            basePt.x + Math.cos(forkAng + forkSide * 0.22) * rLen * 0.96,
            -0.055,
            basePt.z + Math.sin(forkAng + forkSide * 0.22) * rLen * 0.96
          );
          bodyGeometries.push(
            buildSmoothCurveTube(
              [fStart, fMid, fTip],
              rStartRad * 0.36,
              rStartRad * 0.06,
              5,
              Math.max(4, radialSegs - 3),
              colTrunkDark,
              colTrunk,
              rand,
              3,
              0.10,
              true
            )
          );
        }
      }
    });
  }

  if (iso === 'stem') {
    return {
      bodyGeometries,
      detailGeometries: [],
      skeletonCurves: mainStemCurves,
      canopyNodes: [],
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYER 1B: AI-SYNTHESIZED BASAL FOLIAGE ("synthesizedBasalFoliage")
  // (e.g., Long arching green grass/allium blades around the base of a flower stalk)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const basalParts = buildSynthesizedBasalFoliage(
      el,
      H,
      R,
      mainStemCurves.length > 0 ? mainStemCurves[0].curve : null,
      colTrunk,
      colTrunkDark,
      colLeafMain,
      colLeafTip,
      colFlower,
      colAccent,
      densityMult,
      rand
    );
    for (const bp of basalParts) {
      // Put green basal grass blades into bodyGeometries so they use the organic stem/chlorophyll shader
      // without being tinted by floral iridescence!
      if (
        el.synthesizedBasalFoliage === 'long_grass_blades' ||
        el.stemStructure === 'herbaceous_curved_stalk' ||
        el.canopyElement === 'spherical_bubble_umbel'
      ) {
        bodyGeometries.push(bp);
      } else {
        detailGeometries.push(bp);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYER 2: SURFACE ELEMENT ALONG STEMS
  // ═══════════════════════════════════════════════════════════════════════════
  if (!isClawOrCrownRosette) {
    applySurfaceElementGeometries(
      el.surfaceElement,
      mainStemCurves,
      bodyGeometries,
      detailGeometries,
      colTrunk,
      colTrunkDark,
      colLeafMain,
      colLeafTip,
      colFlower,
      colAccent,
      leafScale,
      densityMult,
      el.thornDensity ?? 0,
      el.thornLength ?? 1.0,
      rand,
      el.thornCurvature ?? 0.3
    );
  }
  } // end if (iso !== 'canopy')

  // ═══════════════════════════════════════════════════════════════════════════
  // LAYER 3: CANOPY / FOLIAGE / SYNTHESIZED UMBEL / FLORET / BELL / BUD / CAP / MOSS MANTLE
  // ═══════════════════════════════════════════════════════════════════════════
  const golden = 2.39996323;
  const padSubBranchCurves: { curve: THREE.CatmullRomCurve3; rStart: number; rEnd: number }[] = [];

  // Anti-interpenetration solver for rigid/sculptural canopy heads (Proteas, Dragon Orbs, Plasma Globes,
  // Mushrooms, Bubble Umbels, Corollas, Rosettes, etc.): prunes near-duplicate stubs, fans heads outward,
  // and caps pairwise radii so sculpted elements never smash through each other or into neighbor trunks.
  if (!isSoftLeafCanopy && canopyAttachmentNodes.length > 1) {
    let cx = 0;
    let cz = 0;
    for (const n of canopyAttachmentNodes) {
      cx += n.pos.x;
      cz += n.pos.z;
    }
    cx /= canopyAttachmentNodes.length;
    cz /= canopyAttachmentNodes.length;

    const minNodeSpacing = Math.max(0.24, H * 0.11);
    const order = canopyAttachmentNodes
      .map((_, idx) => idx)
      .sort((a, b) => {
        const na = canopyAttachmentNodes[a];
        const nb = canopyAttachmentNodes[b];
        if (Boolean(na.isPrimaryApex) !== Boolean(nb.isPrimaryApex)) {
          return na.isPrimaryApex ? -1 : 1;
        }
        const sa = na.pos.y * 0.65 + Math.hypot(na.pos.x - cx, na.pos.z - cz) * 0.85;
        const sb = nb.pos.y * 0.65 + Math.hypot(nb.pos.x - cx, nb.pos.z - cz) * 0.85;
        return sb - sa;
      });

    const keptNodes: typeof canopyAttachmentNodes = [];
    for (const idx of order) {
      const cand = canopyAttachmentNodes[idx];
      let tooClose = false;
      for (const k of keptNodes) {
        if (cand.pos.distanceTo(k.pos) < minNodeSpacing) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose || keptNodes.length === 0) {
        keptNodes.push(cand);
      }
    }
    canopyAttachmentNodes.splice(0, canopyAttachmentNodes.length, ...keptNodes);

    if (canopyAttachmentNodes.length > 1) {
      const isWideBractOrCap =
        el.canopyElement === 'king_protea_crown' ||
        el.canopyElement === 'lacy_veil_spiked_mushroom' ||
        el.canopyElement === 'custom_fungi_cap' ||
        el.canopyElement === 'curled_horn_rosette' ||
        el.canopyElement === 'caladium_heart_leaf_cluster' ||
        el.canopyElement === 'pinnate_fern_palm_fronds' ||
        el.canopyElement === 'prehistoric_strap_cycad_crown' ||
        el.canopyElement === 'fenestrated_monstera_leaves' ||
        el.canopyElement === 'custom_spline_leaf_crown';
      const isCompactCorolla =
        el.canopyElement === 'spotted_orchid_labellum_corolla' ||
        el.canopyElement === 'custom_flower_corolla';
      const headExtentMult = isWideBractOrCap ? 1.42 : isCompactCorolla ? 0.92 : 1.28;

      for (let i = 0; i < canopyAttachmentNodes.length; i++) {
        const ni = canopyAttachmentNodes[i];
        const repulse = new THREE.Vector3(ni.pos.x - cx, H * 0.35, ni.pos.z - cz);
        if (repulse.lengthSq() > 1e-4) repulse.normalize();
        else repulse.set(0, 1, 0);

        let maxR = ni.radius;
        for (let j = 0; j < canopyAttachmentNodes.length; j++) {
          if (i === j) continue;
          const nj = canopyAttachmentNodes[j];
          const d = ni.pos.distanceTo(nj.pos);
          if (d < H * 0.65 && d > 1e-4) {
            const away = ni.pos.clone().sub(nj.pos).divideScalar(d);
            repulse.addScaledVector(away, (H * 0.45) / Math.max(0.15, d));
          }
          const share =
            ni.isPrimaryApex && !nj.isPrimaryApex
              ? 0.55
              : !ni.isPrimaryApex && nj.isPrimaryApex
              ? 0.45
              : 0.50;
          maxR = Math.min(maxR, (d * 0.92 * share) / headExtentMult);
        }

        for (const st of mainStemCurves) {
          if (Math.max(st.rStart, st.rEnd) <= R * 0.45) continue;
          if (st.curve.getPointAt(1.0).distanceTo(ni.pos) <= 0.25) continue;
          for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
            const pt = st.curve.getPointAt(t);
            const rSt = THREE.MathUtils.lerp(st.rStart, st.rEnd, t);
            const dSt = ni.pos.distanceTo(pt);
            if (dSt > rSt + 0.05) {
              maxR = Math.min(maxR, ((dSt - rSt) * 0.90) / headExtentMult);
            }
          }
        }

        if (el.canopyElement !== 'hanging_bell_cluster') {
          repulse.y = Math.max(0.28, repulse.y);
          repulse.normalize();
          ni.dir.lerp(repulse, 0.38).normalize();
        }
        ni.radius = Math.max(Math.max(0.11, ni.stemRadius * 1.45), maxR);
      }
    }
  }

  if (isMossyDeadwoodTrunk) {
    // 3D Bryophyte Moss Mantle & Gametophyte Filaments hugging the dorsal ridges & crevices of the twisted trunk!
    const mossParts = buildSculptedBarkMossMantle(
      mainStemCurves,
      colLeafMain,
      colLeafTip,
      leafScale,
      densityMult,
      1.05,
      rand
    );
    for (const mp of mossParts) {
      detailGeometries.push(mp);
    }
  } else if (
    el.canopyElement === 'spherical_bubble_umbel' ||
    el.synthesizedHeadTopology === 'spherical_umbel_rays'
  ) {
    // 3D Spherical Bubble / Dandelion / Allium Umbel welded onto each stalk apex!
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const umbelScale =
        canopyAttachmentNodes.length > 1
          ? Math.max(0.12, node.radius * (node.isPrimaryApex ? 1.02 : 0.9))
          : Math.max(0.45, node.radius * (node.isPrimaryApex ? 1.15 : 0.8));
      const umbelParts = buildSculptedSphericalBubbleUmbel(
        el,
        umbelScale,
        colTrunk,
        inst.main,
        inst.tip,
        inst.flower,
        inst.accent,
        densityMult,
        rand
      );
      const upDir = new THREE.Vector3(0, 1, 0);
      const aimDir = node.dir.clone().lerp(upDir, canopyAttachmentNodes.length > 1 ? 0.34 : 0.72).normalize();
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, aimDir);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      umbelParts.forEach((up) => {
        up.applyMatrix4(mat);
        detailGeometries.push(up);
      });
    });
  } else if (
    el.canopyElement === 'radiating_floret_head' ||
    el.synthesizedHeadTopology === 'layered_petal_starburst'
  ) {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const headScale =
        canopyAttachmentNodes.length > 1
          ? Math.max(0.12, node.radius * (node.isPrimaryApex ? 1.02 : 0.9))
          : Math.max(0.42, node.radius * (node.isPrimaryApex ? 1.12 : 0.78));
      const headParts = buildSculptedRadiatingFloretHead(
        el,
        headScale,
        colTrunk,
        inst.main,
        inst.tip,
        inst.flower,
        inst.accent,
        densityMult,
        rand
      );
      const upDir = new THREE.Vector3(0, 1, 0);
      const aimDir = node.dir.clone().lerp(upDir, canopyAttachmentNodes.length > 1 ? 0.34 : 0.65).normalize();
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, aimDir);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      headParts.forEach((hp) => {
        hp.applyMatrix4(mat);
        detailGeometries.push(hp);
      });
    });
  } else if (
    el.canopyElement === 'hanging_bell_cluster' ||
    el.synthesizedHeadTopology === 'hanging_bell_raceme'
  ) {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const bellScale =
        canopyAttachmentNodes.length > 1
          ? Math.max(0.12, node.radius * (node.isPrimaryApex ? 1.02 : 0.9))
          : Math.max(0.4, node.radius * (node.isPrimaryApex ? 1.1 : 0.78));
      const bellParts = buildSculptedHangingBellCluster(
        el,
        bellScale,
        colTrunk,
        inst.main,
        inst.tip,
        inst.flower,
        inst.accent,
        densityMult,
        rand
      );
      const mat = new THREE.Matrix4().makeTranslation(node.pos.x, node.pos.y, node.pos.z);
      bellParts.forEach((bp) => {
        bp.applyMatrix4(mat);
        detailGeometries.push(bp);
      });
    });
  } else if (
    el.canopyElement === 'crystal_prism_crown' ||
    el.synthesizedHeadTopology === 'crystal_spire_cluster'
  ) {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const crownScale =
        canopyAttachmentNodes.length > 1
          ? Math.max(0.12, node.radius * (node.isPrimaryApex ? 1.02 : 0.9))
          : Math.max(0.4, node.radius * (node.isPrimaryApex ? 1.12 : 0.8));
      const crownParts = buildSculptedCrystalPrismCrown(
        el,
        crownScale,
        colTrunk,
        inst.main,
        inst.tip,
        inst.flower,
        inst.accent,
        densityMult,
        rand
      );
      const upDir = new THREE.Vector3(0, 1, 0);
      const aimDir = node.dir.clone().lerp(upDir, canopyAttachmentNodes.length > 1 ? 0.34 : 0.65).normalize();
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, aimDir);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      crownParts.forEach((cp) => {
        cp.applyMatrix4(mat);
        detailGeometries.push(cp);
      });
    });
  } else if (
    el.canopyElement === 'procedural_lathe_head' ||
    (allowsCustomSynthTopology && el.synthesizedHeadTopology === 'revolved_lathe_chalice')
  ) {
    canopyAttachmentNodes.forEach((node) => {
      const latheScale =
        canopyAttachmentNodes.length > 1
          ? Math.max(0.12, node.radius * (node.isPrimaryApex ? 0.96 : 0.85))
          : Math.max(0.42, node.radius * (node.isPrimaryApex ? 0.96 : 0.78));
      const latheParts = buildSculptedProceduralLatheHead(
        el,
        latheScale,
        colTrunk,
        colLeafMain,
        colLeafTip,
        colFlower,
        colAccent,
        densityMult,
        rand
      );
      const upDir = new THREE.Vector3(0, 1, 0);
      const aimDir = node.dir.clone().lerp(upDir, canopyAttachmentNodes.length > 1 ? 0.34 : 0.65).normalize();
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, aimDir);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      latheParts.forEach((lp) => {
        lp.applyMatrix4(mat);
        detailGeometries.push(lp);
      });
    });
  } else if (
    el.canopyElement === 'custom_spline_leaf_crown' ||
    (allowsCustomSynthTopology && el.synthesizedHeadTopology === 'spline_petal_corona')
  ) {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const splineScale =
        canopyAttachmentNodes.length > 1
          ? Math.max(0.12, node.radius * (node.isPrimaryApex ? 1.02 : 0.9))
          : Math.max(0.42, node.radius * (node.isPrimaryApex ? 1.16 : 0.82));
      const splineParts = buildSculptedSplineLeafCrown(
        el,
        splineScale,
        colTrunk,
        inst.main,
        inst.tip,
        inst.flower,
        inst.accent,
        densityMult,
        rand
      );
      const upDir = new THREE.Vector3(0, 1, 0);
      const aimDir = node.dir.clone().lerp(upDir, canopyAttachmentNodes.length > 1 ? 0.34 : 0.58).normalize();
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, aimDir);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      splineParts.forEach((sp) => {
        sp.applyMatrix4(mat);
        detailGeometries.push(sp);
      });
    });
  } else if (el.canopyElement === 'custom_fungi_cap') {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const capScale =
        canopyAttachmentNodes.length > 1
          ? Math.max(0.12, node.radius * 1.0)
          : Math.max(0.28, node.radius * 1.15);
      const capParts = buildSculptedUmbrellaFungiCap(
        el,
        capScale,
        p.multiColorEnabled ? inst.stalkTip : colTrunkDark,
        inst.main,
        inst.tip,
        inst.flower,
        inst.accent,
        densityMult,
        true,
        rand
      );

      const upDir = new THREE.Vector3(0, 1, 0);
      const aimDir = node.dir.clone().lerp(upDir, canopyAttachmentNodes.length > 1 ? 0.38 : 0.72).normalize();
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, aimDir);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      capParts.forEach((cp) => {
        cp.applyMatrix4(mat);
        detailGeometries.push(cp);
      });
    });
  } else if (el.canopyElement === 'stem_hugging_leaves') {
    mainStemCurves.forEach(({ curve, rStart, rEnd }) => {
      const leafNodes = Math.max(
        14,
        Math.round((22 + (p.leafDensity || 5) * 4) * Math.min(1.4, densityMult))
      );
      const frames = computeTwistFreeFrames(curve, leafNodes);

      for (let i = 1; i <= leafNodes; i++) {
        const t = i / (leafNodes + 1);
        const pt = curve.getPointAt(t);
        const T = frames.tangents[i];
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));

        const leavesHere = t < 0.25 ? 3 : 4;
        for (let l = 0; l < leavesHere; l++) {
          const ang = i * golden + l * ((Math.PI * 2) / leavesHere);
          const radialOut = new THREE.Vector3(
            Math.cos(ang) * N.x + Math.sin(ang) * B.x,
            Math.cos(ang) * N.y + Math.sin(ang) * B.y,
            Math.cos(ang) * N.z + Math.sin(ang) * B.z
          ).normalize();

          const leafDir = radialOut
            .clone()
            .multiplyScalar(0.65)
            .addScaledVector(T, 0.55)
            .normalize();

          const lSize =
            (0.32 + (1 - t * 0.42) * 0.28) *
            leafScale *
            (0.85 + rand() * 0.3);
          const leafGeo = buildCustomContouredLeaf(
            lSize,
            p.leafWidthRatio || 0.62,
            el.lobeCount || 1,
            p.leafBend || 0.38,
            colLeafMain,
            colLeafTip,
            rand
          );

          const qRot = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            leafDir
          );
          const m = new THREE.Matrix4().makeRotationFromQuaternion(qRot);
          m.setPosition(
            pt.x + radialOut.x * rHere * 0.42,
            pt.y + radialOut.y * rHere * 0.42,
            pt.z + radialOut.z * rHere * 0.42
          );
          leafGeo.applyMatrix4(m);
          detailGeometries.push(leafGeo);
        }
      }
    });
  } else if (el.canopyElement === 'cloud_bonsai_pads') {
    // True individual bonsai foliage honoring species leaf morphology (`p.foliageType`):
    // builds bifurcating fine woody twigs fanning out from every branch tip and covers
    // every primary tip, forked secondary tip, and mid-twig node with zero naked twigs.
    const folType = p.foliageType || 'ai_custom_element';
    const bonsaiLeafSize = THREE.MathUtils.clamp(p.leafScale ?? 1, 0.22, 1.2);
    const bonsaiFoliageDensity = THREE.MathUtils.clamp(
      ((p.leafDensity ?? 5) - 2) / 8,
      0,
      1
    );
    const bonsaiAnchorStride = Math.round(
      THREE.MathUtils.lerp(3, 1, bonsaiFoliageDensity)
    );
    const isNeedlesBonsai =
      folType === 'needles_fascicle' ||
      folType === 'needles_pectinate' ||
      folType === 'needles_radial' ||
      folType === 'needles_scale' ||
      folType === 'needles_rosette';
    const isWeepingBonsai = folType === 'weeping_strands';
    const isBlossomBonsai = folType === 'blossom_clusters';

    let targetVineShape: Exclude<IvyLeafShape, 'none'> = 'jasmine_compound';
    if (folType === 'broadleaf_palmate' || (folType === 'ai_custom_element' && (el.lobeCount || 3) >= 5)) {
      targetVineShape = 'maple_palmate';
    } else if (
      folType === 'weeping_strands' ||
      folType === 'broadleaf_lanceolate' ||
      folType === 'bamboo_lance'
    ) {
      targetVineShape = 'lanceolate_willow';
    } else if (
      folType === 'fronds_fern' ||
      folType === 'fronds_pinnate' ||
      folType === 'fronds_palmate'
    ) {
      targetVineShape = 'fern_pinna';
    } else if (folType === 'broadleaf_heart') {
      targetVineShape = 'heart_cordate';
    } else if (folType === 'broadleaf_ginkgo') {
      targetVineShape = 'ginkgo_fan';
    } else if (folType === 'broadleaf_lobed') {
      targetVineShape = 'english_ivy_5lobe';
    } else {
      targetVineShape = 'jasmine_compound';
    }

    // Pre-build 3..6 cached leaf templates once per tree build so thousands of bonsai sprigs render smoothly
    const palettePool =
      p.multiColorEnabled && Array.isArray(p.multiColorPalette) && p.multiColorPalette.length >= 2
        ? p.multiColorPalette.slice(0, 6)
        : null;
    const templateVariants = palettePool ? Math.max(3, palettePool.length) : 3;
    const leafTemplates: THREE.BufferGeometry[] = [];
    const needleTemplates: THREE.BufferGeometry[][] = [];

    if (isNeedlesBonsai) {
      const needleCountPerTuft = lod === 'low' ? 5 : 7;
      for (let v = 0; v < templateVariants; v++) {
        const baseC = palettePool ? palettePool[v % palettePool.length] : v % 2 === 0 ? colLeafMain : colLeafDark;
        const tipC = palettePool ? palettePool[(v + 1) % palettePool.length] : v % 3 === 0 ? colAccent : colLeafTip;
        const tuft: THREE.BufferGeometry[] = [];
        for (let k = 0; k < needleCountPerTuft; k++) {
          const fanYaw = ((k / Math.max(1, needleCountPerTuft - 1)) - 0.5) * 1.15;
          const fanPitch = -0.25 + (k % 2) * 0.16;
          const nLen = 0.56 + (k % 3) * 0.08;
          const needle = new THREE.CylinderGeometry(0.004, 0.013, nLen, 3, 1);
          needle.translate(0, nLen * 0.5, 0);
          needle.rotateX(Math.PI * 0.5 + fanPitch);
          needle.rotateY(fanYaw);
          const nStd = ensureStandardAttributes(needle);
          colorizeGeometryGradient(nStd, baseC, tipC, rand, 0.03);
          tuft.push(nStd);
        }
        needleTemplates.push(tuft);
      }
    } else {
      const templateLod: PolygonLOD = lod === 'ultra' ? 'medium' : 'low';
      for (let v = 0; v < templateVariants; v++) {
        const bCol = palettePool
          ? palettePool[v % palettePool.length]
          : v === 0
          ? colLeafDark
          : colLeafMain;
        const tCol = palettePool
          ? palettePool[(v + 1) % palettePool.length]
          : v === 2
          ? colAccent
          : colLeafTip;
        leafTemplates.push(buildSculptedVineLeaf(targetVineShape, bCol, tCol, templateLod, rand));
      }
    }

    const blossomTemplates: THREE.BufferGeometry[] = [];
    if (isBlossomBonsai) {
      const fLod: PolygonLOD = lod === 'ultra' ? 'medium' : 'low';
      for (let v = 0; v < 2; v++) {
        blossomTemplates.push(
          buildSculptedVineFlower(
            v === 0 ? 'jasmine_star_clusters' : 'climbing_rose_rosette',
            v === 0 ? colFlower : colLeafTip,
            colAccent,
            colLeafDark,
            fLod,
            rand
          )
        );
      }
    }

    const basisMat = new THREE.Matrix4();
    const xAxis = new THREE.Vector3();
    const yAxis = new THREE.Vector3();
    const zAxis = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const altUp = new THREE.Vector3(1, 0, 0);

    const placeAlignedPlusZGeo = (
      srcGeo: THREE.BufferGeometry,
      origin: THREE.Vector3,
      aimDir: THREE.Vector3,
      uniformScale: number,
      rollRad: number
    ) => {
      zAxis.copy(aimDir).normalize();
      const upRef = Math.abs(zAxis.y) > 0.94 ? altUp : worldUp;
      xAxis.crossVectors(upRef, zAxis).normalize();
      yAxis.crossVectors(zAxis, xAxis).normalize();
      if (Math.abs(rollRad) > 0.001) {
        const cR = Math.cos(rollRad);
        const sR = Math.sin(rollRad);
        const rx = xAxis.clone().multiplyScalar(cR).addScaledVector(yAxis, sR);
        const ry = yAxis.clone().multiplyScalar(cR).addScaledVector(xAxis, -sR);
        xAxis.copy(rx);
        yAxis.copy(ry);
      }
      xAxis.multiplyScalar(uniformScale);
      yAxis.multiplyScalar(uniformScale);
      zAxis.multiplyScalar(uniformScale);
      basisMat.makeBasis(xAxis, yAxis, zAxis);
      basisMat.setPosition(origin.x, origin.y, origin.z);
      const clone = srcGeo.clone();
      clone.applyMatrix4(basisMat);
      detailGeometries.push(clone);
    };

    canopyAttachmentNodes.forEach((node) => {
      const padR = Math.max(0.58, node.radius * 1.04);
      const padH = padR * 0.44;
      const primaryTwigs = 7;

      interface LeafSprayAnchor {
        pos: THREE.Vector3;
        dir: THREE.Vector3;
        scale: number;
        isTip: boolean;
      }
      const sprayAnchors: LeafSprayAnchor[] = [
        {
          pos: node.pos.clone().add(new THREE.Vector3(0, padH * 0.24, 0)),
          dir: new THREE.Vector3(0, 1, 0),
          scale: padR * 0.34,
          isTip: true,
        },
      ];

      for (let sb = 0; sb < primaryTwigs; sb++) {
        const sbAng = (sb / primaryTwigs) * Math.PI * 2 + (rand() - 0.5) * 0.28;
        const sbDist = padR * (0.48 + (sb % 2) * 0.24);
        const sbEndPos = new THREE.Vector3(
          node.pos.x + Math.cos(sbAng) * sbDist,
          node.pos.y + padH * (isWeepingBonsai ? -0.08 : 0.14 + (sb % 3) * 0.14),
          node.pos.z + Math.sin(sbAng) * sbDist
        );
        const sbMidPos = new THREE.Vector3(
          node.pos.x + Math.cos(sbAng) * sbDist * 0.52,
          node.pos.y + padH * 0.05,
          node.pos.z + Math.sin(sbAng) * sbDist * 0.52
        );

        const twigRStart = Math.max(0.018, node.stemRadius * 0.68);
        const twigREnd = Math.max(0.008, twigRStart * 0.38);
        const twigPts = [node.pos.clone(), sbMidPos, sbEndPos];
        bodyGeometries.push(
          buildSmoothCurveTube(
            twigPts,
            twigRStart,
            twigREnd,
            6,
            Math.max(5, radialSegs - 2),
            colTrunkDark,
            colTrunk,
            rand,
            4,
            0.08,
            false
          )
        );
        padSubBranchCurves.push({
          curve: new THREE.CatmullRomCurve3(twigPts),
          rStart: twigRStart,
          rEnd: twigREnd,
        });

        sprayAnchors.push({
          pos: sbEndPos.clone(),
          dir: new THREE.Vector3(Math.cos(sbAng) * 0.4, 0.9, Math.sin(sbAng) * 0.4).normalize(),
          scale: padR * 0.31,
          isTip: true,
        });
        // Intermediate collar spray along primary twig so branches never look bare halfway out
        sprayAnchors.push({
          pos: sbMidPos.clone().lerp(sbEndPos, 0.55),
          dir: new THREE.Vector3(Math.cos(sbAng) * 0.5, 0.85, Math.sin(sbAng) * 0.5).normalize(),
          scale: padR * 0.24,
          isTip: false,
        });

        // 2 fine secondary forked twigs per primary twig + tip & mid anchors so every small twig bears leaves
        for (let fork = 0; fork < 2; fork++) {
          const fAng = sbAng + (fork === 0 ? -0.58 : 0.58) + (rand() - 0.5) * 0.18;
          const fLen = padR * (0.28 + rand() * 0.16);
          const fOrigin = sbMidPos.clone().lerp(sbEndPos, 0.45 + fork * 0.3);
          const fTip = new THREE.Vector3(
            fOrigin.x + Math.cos(fAng) * fLen,
            fOrigin.y + padH * (isWeepingBonsai ? -0.14 - rand() * 0.12 : 0.16 + rand() * 0.2),
            fOrigin.z + Math.sin(fAng) * fLen
          );
          const fMid = fOrigin.clone().lerp(fTip, 0.52);
          fMid.y += padH * (isWeepingBonsai ? -0.02 : 0.06);
          bodyGeometries.push(
            buildSmoothCurveTube(
              [fOrigin, fMid, fTip],
              twigREnd * 1.15,
              twigREnd * 0.45,
              4,
              4,
              colTrunkDark,
              colTrunk,
              rand,
              0,
              0,
              true
            )
          );
          sprayAnchors.push({
            pos: fTip,
            dir: new THREE.Vector3(Math.cos(fAng) * 0.45, 0.88, Math.sin(fAng) * 0.45).normalize(),
            scale: padR * (0.26 + rand() * 0.08),
            isTip: true,
          });
          sprayAnchors.push({
            pos: fMid,
            dir: new THREE.Vector3(Math.cos(fAng) * 0.55, 0.82, Math.sin(fAng) * 0.55).normalize(),
            scale: padR * 0.21,
            isTip: false,
          });
        }
      }

      const isCompoundShape =
        targetVineShape === 'jasmine_compound' || targetVineShape === 'fern_pinna';
      const maxLeavesPerTip = isCompoundShape ? 5 : 9;
      const maxLeavesPerMid = isCompoundShape ? 3 : 5;
      const leavesPerTip = Math.max(
        1,
        Math.round(THREE.MathUtils.lerp(1, maxLeavesPerTip, bonsaiFoliageDensity))
      );
      const leavesPerMid = Math.round(
        THREE.MathUtils.lerp(0, maxLeavesPerMid, bonsaiFoliageDensity)
      );
      const sizeBaseScale = isNeedlesBonsai
        ? 0.56
        : targetVineShape === 'maple_palmate'
        ? 0.54
        : targetVineShape === 'lanceolate_willow'
        ? 0.48
        : 0.46;

      let tipAnchorIndex = 0;
      let midAnchorIndex = 0;
      const activeSprayAnchors = sprayAnchors.filter((anchor, index) => {
        if (index === 0) return true;
        const anchorIndex = anchor.isTip ? tipAnchorIndex++ : midAnchorIndex++;
        return anchorIndex % bonsaiAnchorStride === 0;
      });

      activeSprayAnchors.forEach((anchor, aIdx) => {
        const countHere = anchor.isTip ? leavesPerTip : leavesPerMid;
        for (let l = 0; l < countHere; l++) {
          const ringT = l / Math.max(1, countHere);
          const lAng = l * golden + aIdx * 1.37;
          // Start at radial offset 0 on index 0 so a terminal sprig attaches directly at the twig tip
          const spreadR = l === 0 ? 0.0 : anchor.scale * (0.04 + Math.sqrt(ringT) * 0.52);
          const verticalSign = isWeepingBonsai ? -0.45 : 1.0;
          const liftY =
            anchor.scale *
            (verticalSign * (0.02 + (1.0 - ringT * 0.65) * 0.18) + (rand() - 0.5) * 0.06);

          const lx = anchor.pos.x + Math.cos(lAng) * spreadR;
          const lz = anchor.pos.z + Math.sin(lAng) * spreadR;
          const ly = anchor.pos.y + liftY;

          const outDir = new THREE.Vector3(
            Math.cos(lAng) * (0.58 + ringT * 0.36),
            isWeepingBonsai ? -0.35 - ringT * 0.48 : 0.32 - ringT * 0.22 + (rand() - 0.5) * 0.18,
            Math.sin(lAng) * (0.58 + ringT * 0.36)
          ).normalize();

          const sprScale =
            anchor.scale * sizeBaseScale * bonsaiLeafSize * (0.86 + rand() * 0.28);
          const rollRad = (rand() - 0.5) * 0.45;
          const tmplIdx = (l + aIdx) % templateVariants;

          if (isNeedlesBonsai) {
            needleTemplates[tmplIdx].forEach((nPart) => {
              placeAlignedPlusZGeo(
                nPart,
                new THREE.Vector3(lx, ly, lz),
                outDir,
                sprScale,
                rollRad
              );
            });
          } else {
            placeAlignedPlusZGeo(
              leafTemplates[tmplIdx],
              new THREE.Vector3(lx, ly, lz),
              outDir,
              sprScale,
              rollRad
            );
          }

          if (isBlossomBonsai && blossomTemplates.length > 0 && l % 4 === 1) {
            const fClone = blossomTemplates[(l + aIdx) % blossomTemplates.length].clone();
            const fScale = sprScale * 1.45;
            const fMat = new THREE.Matrix4().makeRotationY(lAng);
            fMat.scale(new THREE.Vector3(fScale, fScale, fScale));
            fMat.setPosition(lx, ly + anchor.scale * 0.06, lz);
            fClone.applyMatrix4(fMat);
            detailGeometries.push(fClone);
          }
        }

        // Extra weeping pendant foliage curtains for Weeping Willow bonsai pads
        if (isWeepingBonsai && anchor.isTip && !isNeedlesBonsai) {
          for (let wDrop = 1; wDrop <= 3; wDrop++) {
            const dropY = anchor.pos.y - wDrop * anchor.scale * 0.34;
            const dropPos = new THREE.Vector3(
              anchor.pos.x + Math.cos(aIdx * 1.7 + wDrop * 0.4) * anchor.scale * 0.14,
              dropY,
              anchor.pos.z + Math.sin(aIdx * 1.7 + wDrop * 0.4) * anchor.scale * 0.14
            );
            const downDir = new THREE.Vector3(
              Math.cos(aIdx + wDrop) * 0.22,
              -0.96,
              Math.sin(aIdx + wDrop) * 0.22
            ).normalize();
            placeAlignedPlusZGeo(
              leafTemplates[(aIdx + wDrop) % templateVariants],
              dropPos,
              downDir,
              anchor.scale * 0.42 * bonsaiLeafSize,
              (rand() - 0.5) * 0.35
            );
          }
        }
      });
    });
  } else if (el.canopyElement === 'spotted_orchid_labellum_corolla') {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const orchidScale = Math.min(0.38, Math.max(0.18, node.radius * (node.isPrimaryApex ? 1.0 : 0.78)));
      const orchidParts = buildSpottedOrchidLabellumCorolla(
        el,
        orchidScale,
        colTrunk,
        inst.main,
        inst.tip,
        inst.flower,
        inst.accent,
        densityMult,
        rand
      );

      // Direct flush alignment to stem tangent (zero sideways dislocation or gap)
      const stemTan = node.dir.clone().normalize();
      const upDir = new THREE.Vector3(0, 1, 0);
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, stemTan);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      orchidParts.forEach((op) => {
        op.applyMatrix4(mat);
        detailGeometries.push(op);
      });
    });
  } else if (el.canopyElement === 'custom_flower_corolla') {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      if (p.customFlower) {
        const flowerGeos = buildCustomFlowerGeometry(p.customFlower, { densityMult, rand });
        const scale = Math.min(0.75, Math.max(0.22, node.radius * (node.isPrimaryApex ? 1.0 : 0.82)));
        const stemTan = node.dir.clone().normalize();
        const upDir = new THREE.Vector3(0, 1, 0);
        const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, stemTan);
        const mat = new THREE.Matrix4().compose(
          node.pos.clone(),
          qAlign,
          new THREE.Vector3(scale, scale, scale)
        );
        flowerGeos.forEach((fg) => {
          fg.applyMatrix4(mat);
          detailGeometries.push(ensureStandardAttributes(fg));
        });
        return;
      }
      const budScale = Math.min(0.48, Math.max(0.18, node.radius * (node.isPrimaryApex ? 1.05 : 0.78)));
      const budParts = buildSculptedFlowerCorollaOrBud(
        el,
        budScale,
        colTrunk,
        inst.main,
        inst.tip,
        inst.flower,
        densityMult,
        rand
      );

      const stemTan = node.dir.clone().normalize();
      const upDir = new THREE.Vector3(0, 1, 0);
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, stemTan);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      budParts.forEach((bp) => {
        bp.applyMatrix4(mat);
        detailGeometries.push(bp);
      });
    });
  } else if (
    el.canopyElement === 'whorled_calamites_plumes' &&
    el.stemStructure === 'segmented_bamboo_equisetum'
  ) {
    // Tiered internodal whorls perpendicularly along every jointed Calamites/Asterophyllites culm + apical plumes
    mainStemCurves.forEach(({ curve, rStart, rEnd }, culmIdx) => {
      const tiers = Math.max(4, Math.min(7, el.padLayers || 5));
      const bladesPerWhorl = Math.max(
        10,
        Math.round((12 + (el.lobeCount || 2) * 2) * Math.min(1.15, densityMult))
      );
      const isNarrowConical = (el.cupDepth ?? 0.35) >= 0.45;
      const bladeW = Math.max(0.12, Math.min(0.22, p.leafWidthRatio ? p.leafWidthRatio * 0.42 : 0.14));

      for (let tIdx = 0; tIdx < tiers; tIdx++) {
        const u = tIdx / Math.max(1, tiers - 1);
        const ct = THREE.MathUtils.lerp(0.24, 0.94, u);
        const pt = curve.getPointAt(ct);
        const T = curve.getTangentAt(ct).normalize();
        const upAxis = new THREE.Vector3(0, 1, 0);
        const qStem = new THREE.Quaternion().setFromUnitVectors(upAxis, T);
        const rHere = THREE.MathUtils.lerp(rStart, rEnd, ct);
        const whorlSpan = H * THREE.MathUtils.lerp(isNarrowConical ? 0.24 : 0.20, 0.09, Math.pow(u, 0.9)) * leafScale;
        const tiltRad = THREE.MathUtils.lerp(1.22, 0.56, u);

        const inst = resolveInstanceColors(
          p,
          culmIdx + tIdx,
          tiers + mainStemCurves.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );

        for (let b = 0; b < bladesPerWhorl; b++) {
          const ang = (b / bladesPerWhorl) * Math.PI * 2 + tIdx * 0.44 + culmIdx * 0.7;
          const bLen = whorlSpan * (0.88 + rand() * 0.22);
          const needle = buildCustomContouredLeaf(bLen, bladeW, 1, 0.22, inst.main, inst.tip, rand);
          const mLocal = new THREE.Matrix4()
            .makeRotationY(ang)
            .multiply(new THREE.Matrix4().makeTranslation(0, 0, rHere * 0.9))
            .multiply(new THREE.Matrix4().makeRotationX(tiltRad));
          const mWorld = new THREE.Matrix4()
            .makeTranslation(pt.x, pt.y, pt.z)
            .multiply(new THREE.Matrix4().makeRotationFromQuaternion(qStem))
            .multiply(mLocal);
          needle.applyMatrix4(mWorld);
          detailGeometries.push(needle);
        }
      }

      // Apical fertile strobilus cone crowning each Calamites culm
      const apexPt = curve.getPointAt(1.0);
      const apexTan = curve.getTangentAt(1.0).normalize();
      const coneH = H * 0.085 * leafScale;
      const cone = new THREE.CylinderGeometry(rEnd * 0.45, rEnd * 1.15, coneH, 7, 2);
      cone.translate(0, coneH * 0.45, 0);
      const qApex = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), apexTan);
      const mApex = new THREE.Matrix4()
        .makeTranslation(apexPt.x, apexPt.y, apexPt.z)
        .multiply(new THREE.Matrix4().makeRotationFromQuaternion(qApex));
      cone.applyMatrix4(mApex);
      const cStd = ensureStandardAttributes(cone);
      colorizeGeometryGradient(cStd, colAccent, colFlower, rand, 0.04);
      detailGeometries.push(cStd);
    });
  } else if (!isClawOrCrownRosette || el.canopyElement !== 'thorn_spur_clusters') {
    canopyAttachmentNodes.forEach((node, nodeIdx) => {
      const inst =
        node.instanceColor ??
        resolveInstanceColors(
          p,
          nodeIdx,
          canopyAttachmentNodes.length,
          colTrunk,
          colLeafMain,
          colLeafTip,
          colFlower,
          colAccent,
          rand
        );
      const clusterParts =
        p.customLeaf && p.engine === 'composed_custom'
          ? [
              buildCustomLeafCluster(
                p.customLeaf,
                canopyAttachmentNodes.length > 1
                  ? Math.max(0.24, node.radius * 0.92)
                  : Math.max(0.42, node.radius),
                p.leafDensity || 5,
                lod,
                rand,
                p.leafWidthRatio,
                p.leafBend
              ),
            ]
          : buildCustomElementFoliageCluster(
              el,
              canopyAttachmentNodes.length > 1
                ? Math.max(0.12, node.radius)
                : Math.max(0.35, node.radius),
              inst.main,
              inst.tip,
              inst.flower,
              densityMult,
              rand
            );
      const upDir = new THREE.Vector3(0, 1, 0);
      const aimDir = node.dir.clone().lerp(upDir, canopyAttachmentNodes.length > 1 ? 0.34 : 0.62).normalize();
      const qAlign = new THREE.Quaternion().setFromUnitVectors(upDir, aimDir);
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(qAlign);
      mat.setPosition(node.pos.x, node.pos.y, node.pos.z);

      clusterParts.forEach((cp) => {
        cp.applyMatrix4(mat);
        detailGeometries.push(cp);
      });
    });
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // LAYER 4: HANGING / TENDRIL / FILAMENT ELEMENT ("hangingElement")
  // (Skip extra stem filaments if buildSculptedUmbrellaFungiCap already placed under-cap filaments or iso === 'canopy')
  // ═══════════════════════════════════════════════════════════════════════════
  if (iso !== 'canopy') {
    const filCount = Math.max(0, Math.round((el.filamentCount ?? 10) * Math.min(1.4, densityMult)));
    const filLenMult = THREE.MathUtils.clamp(el.filamentLength ?? 1.0, 0.3, 2.2);

    const branchSources =
      padSubBranchCurves.length > 0
        ? [...padSubBranchCurves, ...mainStemCurves.slice(1)]
        : mainStemCurves.length > 1
        ? mainStemCurves.slice(1)
        : mainStemCurves;

    const effectiveHanging =
      el.canopyElement === 'custom_fungi_cap' && el.hangingElement === 'weeping_filaments'
        ? 'none'
        : el.hangingElement;

    applyHangingElementGeometries(
      effectiveHanging,
      filCount,
      filLenMult,
      branchSources,
      H,
      R,
      leafScale,
      colTrunk,
      colTrunkDark,
      colLeafMain,
      colLeafTip,
      colFlower,
      colAccent,
      bodyGeometries,
      detailGeometries,
      rand,
      mainStemCurves
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HYBRID VLM + PHOTO BOUNDING ENVELOPE & COLOR-MAP PROJECTION
  // Only morphs tree/bonsai crowns; preserves 3D proportions & crisp colors of
  // dedicated flowers, orchids, mushrooms, and rosettes so they are never crushed or muddied!
  // ═══════════════════════════════════════════════════════════════════════════
  const isSculptedFloralFungalOrRosette =
    isFloralBudCanopy ||
    el.canopyElement === 'custom_fungi_cap' ||
    el.canopyElement === 'lacy_veil_spiked_mushroom' ||
    el.canopyElement === 'terraced_pagoda_caps' ||
    el.canopyElement === 'curled_witchhat_mushroom_cap' ||
    el.canopyElement === 'succulent_fleshy_rosettes' ||
    el.canopyElement === 'heliconia_bract_candelabra' ||
    el.canopyElement === 'custom_spline_leaf_crown' ||
    el.canopyElement === 'procedural_lathe_head';

  const hasStylizedOrPatternShader =
    Boolean(p.tonalMode) && p.tonalMode !== 'natural_botanical';

  if (
    el.photoSculptData &&
    (el.photoSculptData.photoEnvelopeStrength ?? 0) > 0.05 &&
    el.canopyElement !== 'photo_sculpted_reconstruction' &&
    !isSculptedFloralFungalOrRosette &&
    Array.isArray(el.photoSculptData.slices) &&
    el.photoSculptData.slices.length >= 6
  ) {
    applyPhotoEnvelopeToGeometries(
      bodyGeometries,
      detailGeometries,
      el.photoSculptData,
      colLeafMain,
      Boolean(p.multiColorEnabled),
      hasStylizedOrPatternShader
    );
  }



  return {
    bodyGeometries,
    detailGeometries,
    skeletonCurves: mainStemCurves,
    canopyNodes: canopyAttachmentNodes,
  };
}
