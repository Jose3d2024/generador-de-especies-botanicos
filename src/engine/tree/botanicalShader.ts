import * as THREE from 'three';

import {
  BarkType,
  TreeParams,
  TonalShaderMode,
} from '../../types/botany';

import {
  TONAL_MODE_INDEX,
  resolveEffectiveTranslucency,
  shiftColorHue,
} from './treeHelpers';

const BARK_SHADER_VARIANTS: Partial<Record<BarkType, { index: number; tint: string }>> = {
  mossy_deadwood: { index: 1, tint: '#56713f' },
  eucalyptus_rainbow: { index: 2, tint: '#a65b48' },
  scifi_biolum_veins: { index: 3, tint: '#36a99c' },
  volcanic_magma_crust: { index: 4, tint: '#9b3b20' },
  cork_oak_quercus: { index: 5, tint: '#805c40' },
  dragon_scales_cycad: { index: 6, tint: '#655b43' },
  strangler_vine_lattice: { index: 7, tint: '#756044' },
  birch_lenticels: { index: 8, tint: '#d9d2bd' },
  birch_paper: { index: 8, tint: '#d9d2bd' },
  amber_peeling_bark: { index: 9, tint: '#c65a20' },
  paperbark_melaleuca: { index: 10, tint: '#c6ad83' },
  exfoliating_plates: { index: 11, tint: '#80906a' },
  bungeana_white_camouflage: { index: 12, tint: '#b7aa82' },
  plated_conifer: { index: 13, tint: '#77634c' },
  orange_fissure_pine: { index: 14, tint: '#a54b1d' },
  pinus_rugged_scales: { index: 28, tint: '#70614f' },
  deep_fissured: { index: 15, tint: '#5d4031' },
  fissured: { index: 15, tint: '#5d4031' },
  ancient_crag_oak: { index: 16, tint: '#6b5140' },
  stringybark_cedar: { index: 17, tint: '#71513b' },
  twisted_juniper_fibers: { index: 18, tint: '#75523f' },
  smooth_beech_lichen: { index: 19, tint: '#8a8177' },
  lichen_crust_stone: { index: 20, tint: '#687a3d' },
  ceiba_spiny_bark: { index: 21, tint: '#784c35' },
  palm_ringed_bark: { index: 22, tint: '#887057' },
  palm_rings: { index: 22, tint: '#887057' },
  bamboo_culm: { index: 23, tint: '#77943b' },
  ficus_elephant_bark: { index: 24, tint: '#71513d' },
  gnarled_olive_burl: { index: 25, tint: '#66503b' },
  armored_scale_bark: { index: 26, tint: '#645847' },
  braided_fibrous_bark: { index: 27, tint: '#79583e' },
  fibrous_redwood: { index: 17, tint: '#71513b' },
};

/**
 * Advanced Botanical & Xenobotanical GLSL Shader Injection:
 * Supports GPU Wind + 9 Tonal/Alien Shader Modes (Voronoi Cracks, Bioluminescence,
 * Iridescent Chitin, Acid Jelly, Tri-Tone Gradient, Mineral Striations, Cel-Shading, Spectral).
 */
export function attachBotanicalShader(
  material: THREE.Material,
  p: TreeParams,
  windUniform: { value: number },
  isFoliage: boolean,
  barkDispScale = 0
): void {
  if (
    !(
      material instanceof THREE.MeshStandardMaterial ||
      material instanceof THREE.MeshPhysicalMaterial ||
      material instanceof THREE.MeshLambertMaterial
    )
  ) {
    return;
  }

  const tonalMode: TonalShaderMode = p.tonalMode || 'natural_botanical';
  const modeIndex = TONAL_MODE_INDEX[tonalMode] ?? 0;
  const windStrength = p.windEnabled ? p.windStrength : 0.0;
  const windTurbulence = p.windTurbulence ?? 0.35;
  const windDirDeg = p.sculptTree?.windDirectionDeg ?? p.windDirectionDeg ?? 30;
  const windDirRad = (windDirDeg * Math.PI) / 180;
  const windDirVec = new THREE.Vector2(Math.cos(windDirRad), Math.sin(windDirRad));

  const hShift = p.hueShift ?? 0;
  const colMain = new THREE.Color(shiftColorHue(p.colorLeafMain, hShift));
  const colTip = new THREE.Color(shiftColorHue(p.colorLeafTip, hShift));
  const colFlower = new THREE.Color(shiftColorHue(p.colorFlower || p.colorLeafTip, hShift));
  const colAccent = new THREE.Color(shiftColorHue(p.colorAccent || p.colorFlower, hShift));
  const colTrunk = new THREE.Color(shiftColorHue(p.colorTrunk || '#5c3c24', hShift));

  const barkVariant = BARK_SHADER_VARIANTS[p.barkType];
  const barkShaderIndex = barkVariant?.index ?? 0;
  const barkShaderTint = new THREE.Color(barkVariant?.tint || '#ffffff');

  const effectiveTranslucency = resolveEffectiveTranslucency(p);
  const subThickness = THREE.MathUtils.clamp(p.subsurfaceThickness ?? 0.95, 0.1, 3.0);
  const multiColorActive =
    p.multiColorEnabled || (isFoliage && Boolean(p.customLeaf)) ? 1.0 : 0.0;

  const vtSculpt = p.sculptTree?.veteranTrunk;
  const agingUniformVal =
    !isFoliage && p.aging?.enabled
      ? THREE.MathUtils.clamp((p.aging.level ?? 0.55) * (p.aging.barkDeterioration ?? 1.0), 0, 1.35)
      : !isFoliage && vtSculpt?.treeAge !== undefined
      ? THREE.MathUtils.clamp(vtSculpt.treeAge, 0, 1.35)
      : 0.0;
  const lichenUniformVal =
    !isFoliage && p.aging?.enabled
      ? THREE.MathUtils.clamp(
          (p.aging.level ?? 0.55) > 0.35 ? ((p.aging.level ?? 0.55) - 0.35) * 1.45 * (p.aging.barkDeterioration ?? 1.0) : 0,
          0,
          1.35
        )
      : !isFoliage && vtSculpt?.lichenCoverage !== undefined
      ? THREE.MathUtils.clamp(vtSculpt.lichenCoverage, 0, 1.35)
      : 0.0;
  const basalMossUniformVal =
    !isFoliage && p.aging?.enabled
      ? THREE.MathUtils.clamp(
          (p.aging.level ?? 0.55) > 0.2 ? ((p.aging.level ?? 0.55) - 0.2) * 1.2 * (p.aging.barkDeterioration ?? 1.0) : 0,
          0,
          1.35
        )
      : !isFoliage && vtSculpt?.mossCoverage !== undefined
      ? THREE.MathUtils.clamp(vtSculpt.mossCoverage, 0, 1.35)
      : 0.0;

  material.customProgramCacheKey = () =>
    `botany_tri19_${p.barkType || 'fissured'}_${modeIndex}_${barkShaderIndex}_${isFoliage ? 1 : 0}_${p.windEnabled ? 1 : 0}_${multiColorActive > 0.5 ? 1 : 0}_${effectiveTranslucency > 0.03 ? 1 : 0}_${agingUniformVal > 0.01 || lichenUniformVal > 0.01 || basalMossUniformVal > 0.01 ? 1 : 0}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniform;
    shader.uniforms.uWindStrength = { value: windStrength };
    shader.uniforms.uWindTurbulence = { value: windTurbulence };
    shader.uniforms.uWindDir = { value: windDirVec };
    shader.uniforms.uTonalMode = { value: modeIndex };
    shader.uniforms.uBarkShaderMode = { value: barkShaderIndex };
    shader.uniforms.uBarkShaderTint = { value: barkShaderTint };
    shader.uniforms.uIsFoliage = { value: isFoliage ? 1.0 : 0.0 };
    shader.uniforms.uTreeHeight = { value: Math.max(1.5, p.height) };
    shader.uniforms.uMainColor = { value: colMain };
    shader.uniforms.uTipColor = { value: colTip };
    shader.uniforms.uFlowerColor = { value: colFlower };
    shader.uniforms.uAccentColor = { value: colAccent };
    shader.uniforms.uTrunkColor = { value: colTrunk };
    shader.uniforms.uEmissiveIntensity = { value: p.emissiveIntensity ?? 0.35 };
    shader.uniforms.uIridescence = { value: p.iridescenceAmount ?? 0.3 };
    shader.uniforms.uPatternScale = { value: p.patternScale ?? 1.0 };
    shader.uniforms.uPatternContrast = { value: p.patternContrast ?? 0.55 };
    shader.uniforms.uTranslucency = { value: effectiveTranslucency };
    shader.uniforms.uSubsurfaceThickness = { value: subThickness };
    shader.uniforms.uMultiColorActive = { value: multiColorActive };
    // Uniform isotropic 1:1:1 world-space triplanar scale driven by uPatternScale + Stochastic Non-Tiling
    shader.uniforms.uTriplanarScale = { value: 2.35 * (p.patternScale ?? 1.0) };
    shader.uniforms.uBarkDispScale = { value: isFoliage ? 0.0 : barkDispScale };
    shader.uniforms.uIsBirchOrPine = {
      value:
        p.barkType === 'birch_lenticels' ||
        p.barkType === 'birch_paper' ||
        p.barkType === 'orange_fissure_pine'
          ? 1.0
          : 0.0,
    };
    shader.uniforms.uIsBirchOnly = {
      value: p.barkType === 'birch_lenticels' || p.barkType === 'birch_paper' ? 1.0 : 0.0,
    };
    shader.uniforms.uAgingLevel = { value: agingUniformVal };
    shader.uniforms.uLichenAmount = { value: lichenUniformVal };
    shader.uniforms.uBasalMossAmount = { value: basalMossUniformVal };

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uWindTurbulence;
      uniform vec2 uWindDir;
      uniform float uBarkDispScale;
      uniform float uPatternScale;
      attribute float aWeldInv;
      attribute vec2 aParentBarkUv;
      attribute float aParentBarkUvValid;
      attribute float aWeldUvBlend;
      varying float vBotanyWeld;
      varying vec2 vBotanyParentBarkUv;
      varying float vBotanyParentBarkUvValid;
      varying vec3 vBotanyWorldPos;
      varying vec3 vBotanyBarkPos;
      varying vec3 vBotanyObjNormal;
      varying vec3 vTriBasisX;
      varying vec3 vTriBasisY;
      varying vec3 vTriBasisZ;
      ` + shader.vertexShader;

    const flutterCode = isFoliage
      ? `
        float leafFlutter = sin(uTime * 5.2 + position.x * 6.0 + position.y * 5.0 + position.z * 6.0) * 0.032 * uWindTurbulence * uWindStrength;
        transformed.x += leafFlutter;
        transformed.y += leafFlutter * 0.6;
        transformed.z += leafFlutter;
      `
      : '';

    const barkGpuDispCode = !isFoliage
      ? `
      // Continuous 3D World-Space GPU Bark Displacement + 3D Finite-Difference Normal Recalculation
      if (uBarkDispScale > 0.0005) {
        float freqScale = 8.2 * max(0.35, uPatternScale);
        vec3 dp = position * freqScale;
        float f1 = abs(sin(dp.x * 2.4 + cos(dp.y * 0.42 + dp.z * 2.5)));
        float f2 = abs(cos(dp.z * 3.6 - sin(dp.y * 0.58 - dp.x * 3.2)));
        float f3 = sin(dp.x * 6.8 + dp.z * 6.5) * cos(dp.y * 0.95 + dp.x * 2.0);
        float h0 = (f1 * 0.50 + f2 * 0.34 + f3 * 0.16) - 0.46;

        float eps = 0.04;
        vec3 dpx = (position + vec3(eps, 0.0, 0.0)) * freqScale;
        vec3 dpy = (position + vec3(0.0, eps, 0.0)) * freqScale;
        vec3 dpz = (position + vec3(0.0, 0.0, eps)) * freqScale;

        float hx = ((abs(sin(dpx.x * 2.4 + cos(dpx.y * 0.42 + dpx.z * 2.5))) * 0.50 + abs(cos(dpx.z * 3.6 - sin(dpx.y * 0.58 - dpx.x * 3.2))) * 0.34 + sin(dpx.x * 6.8 + dpx.z * 6.5) * cos(dpx.y * 0.95 + dpx.x * 2.0) * 0.16) - 0.46);
        float hy = ((abs(sin(dpy.x * 2.4 + cos(dpy.y * 0.42 + dpy.z * 2.5))) * 0.50 + abs(cos(dpy.z * 3.6 - sin(dpy.y * 0.58 - dpy.x * 3.2))) * 0.34 + sin(dpy.x * 6.8 + dpy.z * 6.5) * cos(dpy.y * 0.95 + dpy.x * 2.0) * 0.16) - 0.46);
        float hz = ((abs(sin(dpz.x * 2.4 + cos(dpz.y * 0.42 + dpz.z * 2.5))) * 0.50 + abs(cos(dpz.z * 3.6 - sin(dpz.y * 0.58 - dpz.x * 3.2))) * 0.34 + sin(dpz.x * 6.8 + dpz.z * 6.5) * cos(dpz.y * 0.95 + dpz.x * 2.0) * 0.16) - 0.46);

        float twigFade = 1.0 - smoothstep(0.55, 0.92, clamp(position.y / max(2.0, ${Math.max(2.0, p.height || 6.5).toFixed(2)}), 0.0, 1.0));
        float weldMask = clamp(aWeldInv, 0.0, 1.0);
        float ampPos = uBarkDispScale * (0.25 + 0.75 * twigFade) * (1.0 - weldMask);
        float weldAtten = 1.0 - clamp(weldMask, 0.0, 1.0);
        float ampNorm = uBarkDispScale * (0.25 + 0.75 * twigFade) * weldAtten;

        vec3 nObj = normalize(objectNormal);
        transformed += nObj * (h0 * ampPos * weldAtten);
        vec3 grad = vec3(hx - h0, hy - h0, hz - h0) / eps;
        objectNormal = normalize(nObj - grad * (ampNorm * 1.8));
      }
      `
      : '';

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vBotanyBarkPos = position;
      vBotanyWeld = clamp(aWeldUvBlend, 0.0, 1.0);
      #ifdef USE_MAP
        vBotanyParentBarkUv = (mapTransform * vec3(aParentBarkUv, 1.0)).xy;
      #else
        vBotanyParentBarkUv = aParentBarkUv;
      #endif
      vBotanyParentBarkUvValid = aParentBarkUvValid;
      ${barkGpuDispCode}
      vBotanyObjNormal = normalize(objectNormal);
      #ifndef FLAT_SHADED
        vNormal = normalize(normalMatrix * vBotanyObjNormal);
      #endif
      vTriBasisX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
      vTriBasisY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
      vTriBasisZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
      if (uWindStrength > 0.001) {
        float hFactor = max(0.0, position.y - 0.05) * 0.14;
        float trunkSway = sin(uTime * 1.45 + position.y * 0.45 + position.x * 0.25) * hFactor * hFactor * 0.28 * uWindStrength;
        float gust = cos(uTime * 2.6 + position.z * 0.7) * hFactor * 0.09 * uWindTurbulence * uWindStrength;
        vec2 perpDir = vec2(-uWindDir.y, uWindDir.x);
        transformed.x += uWindDir.x * trunkSway + perpDir.x * gust;
        transformed.z += uWindDir.y * trunkSway + perpDir.y * gust;
        ${flutterCode}
      }
      vBotanyWorldPos = transformed;
      `
    );

    if (
      material instanceof THREE.MeshStandardMaterial ||
      material instanceof THREE.MeshPhysicalMaterial
    ) {
      shader.fragmentShader =
        `
        #define BOTANY_TONAL_MODE ${modeIndex}
        #define BOTANY_BARK_MODE ${barkShaderIndex}
        #define BOTANY_IS_FOLIAGE ${isFoliage ? 1 : 0}
        uniform float uTime;
        uniform int uTonalMode;
        uniform int uBarkShaderMode;
        uniform vec3 uBarkShaderTint;
        uniform float uIsFoliage;
        uniform float uTreeHeight;
        uniform vec3 uMainColor;
        uniform vec3 uTipColor;
        uniform vec3 uFlowerColor;
        uniform vec3 uAccentColor;
        uniform vec3 uTrunkColor;
        uniform float uEmissiveIntensity;
        uniform float uIridescence;
        uniform float uPatternScale;
        uniform float uPatternContrast;
        uniform float uTranslucency;
        uniform float uSubsurfaceThickness;
        uniform float uMultiColorActive;
        uniform float uTriplanarScale;
        uniform float uIsBirchOrPine;
      uniform float uIsBirchOnly;
      uniform float uAgingLevel;
      uniform float uLichenAmount;
      uniform float uBasalMossAmount;
        varying float vBotanyWeld;
        varying vec2 vBotanyParentBarkUv;
        varying float vBotanyParentBarkUvValid;
        varying vec3 vBotanyWorldPos;
        varying vec3 vBotanyBarkPos;
        varying vec3 vBotanyObjNormal;
        varying vec3 vTriBasisX;
        varying vec3 vTriBasisY;
        varying vec3 vTriBasisZ;

        vec3 botanyHash3(vec3 p) {
          p = vec3(
            dot(p, vec3(127.1, 311.7, 74.7)),
            dot(p, vec3(269.5, 183.3, 246.1)),
            dot(p, vec3(113.5, 271.9, 124.6))
          );
          return fract(sin(p) * 43758.5453123);
        }

        float botanyNoise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = botanyHash3(i + vec3(0.0, 0.0, 0.0)).x;
          float n100 = botanyHash3(i + vec3(1.0, 0.0, 0.0)).x;
          float n010 = botanyHash3(i + vec3(0.0, 1.0, 0.0)).x;
          float n110 = botanyHash3(i + vec3(1.0, 1.0, 0.0)).x;
          float n001 = botanyHash3(i + vec3(0.0, 0.0, 1.0)).x;
          float n101 = botanyHash3(i + vec3(1.0, 0.0, 1.0)).x;
          float n011 = botanyHash3(i + vec3(0.0, 1.0, 1.0)).x;
          float n111 = botanyHash3(i + vec3(1.0, 1.0, 1.0)).x;
          float nx00 = mix(n000, n100, f.x);
          float nx10 = mix(n010, n110, f.x);
          float nx01 = mix(n001, n101, f.x);
          float nx11 = mix(n011, n111, f.x);
          float nxy0 = mix(nx00, nx10, f.y);
          float nxy1 = mix(nx01, nx11, f.y);
          return mix(nxy0, nxy1, f.z);
        }

        // Inigo Quilez Stochastic Non-Tiling Sampler with continuous screen-space derivatives (textureGrad):
        // assigns a unique hash-random UV phase offset to every 1x1 cell while eliminating ALL mipmap seam stripes!
        vec4 sampleNoTile(sampler2D tex, vec2 x) {
          vec2 ddx = dFdx(x);
          vec2 ddy = dFdy(x);
          vec2 i = floor(x);
          vec2 f = fract(x);
          vec2 u = f * f * (3.0 - 2.0 * f);
          vec2 offA = fract(sin(vec2(dot(i + vec2(0.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 0.0), vec2(269.5, 183.3)))) * 43758.5453);
          vec2 offB = fract(sin(vec2(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(269.5, 183.3)))) * 43758.5453);
          vec2 offC = fract(sin(vec2(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(269.5, 183.3)))) * 43758.5453);
          vec2 offD = fract(sin(vec2(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7)), dot(i + vec2(1.0, 1.0), vec2(269.5, 183.3)))) * 43758.5453);
          vec4 va = textureGrad(tex, x + offA, ddx, ddy);
          vec4 vb = textureGrad(tex, x + offB, ddx, ddy);
          vec4 vc = textureGrad(tex, x + offC, ddx, ddy);
          vec4 vd = textureGrad(tex, x + offD, ddx, ddy);
          return mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y);
        }

        #if (BOTANY_IS_FOLIAGE == 0 && (BOTANY_BARK_MODE == 3 || BOTANY_BARK_MODE == 4)) || BOTANY_TONAL_MODE == 1 || BOTANY_TONAL_MODE == 2 || BOTANY_TONAL_MODE == 9 || BOTANY_TONAL_MODE == 11 || BOTANY_TONAL_MODE == 13 || BOTANY_TONAL_MODE == 14 || BOTANY_TONAL_MODE == 16 || BOTANY_TONAL_MODE == 19 || BOTANY_TONAL_MODE == 20 || BOTANY_TONAL_MODE == 22 || BOTANY_TONAL_MODE == 23 || BOTANY_TONAL_MODE == 26
        // Returns vec3(closestDist, edgeCrackFactor, cellIdHash) for 3D cellular Voronoi pattern
        vec3 botanyVoronoiCell(vec3 x) {
          vec3 n = floor(x);
          vec3 f = fract(x);
          float md1 = 8.0;
          float md2 = 8.0;
          float cellId = 0.0;
          for (int k = -1; k <= 1; k++) {
            for (int j = -1; j <= 1; j++) {
              for (int i = -1; i <= 1; i++) {
                vec3 g = vec3(float(i), float(j), float(k));
                vec3 o = botanyHash3(n + g);
                vec3 r = g + o - f;
                float d = dot(r, r);
                if (d < md1) {
                  md2 = md1;
                  md1 = d;
                  cellId = o.x;
                } else if (d < md2) {
                  md2 = d;
                }
              }
            }
          }
          float edge = sqrt(md2) - sqrt(md1);
          return vec3(sqrt(md1), edge, cellId);
        }

        vec2 botanyVoronoiEdge(vec3 x) {
          vec3 c = botanyVoronoiCell(x);
          return c.xy;
        }
        #endif
        ` + shader.fragmentShader;

      // World-Space Triplanar Mapping with 3D GPU Macro-Variation, Domain Warping & Botanical Height Gradients:
      // Eliminates 100% of vertical seams, tiling grids, and adds organic dark aged basal bark + young upper twigs.
      if (!isFoliage) {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
            #ifdef USE_MAP
              // 1. 3D World-Space Macro-Variation & Domain Warping (breaks all visible tiling patterns)
              vec3 wp_m = vBotanyBarkPos;
              float macroWave1_m = sin(wp_m.x * 1.7 + cos(wp_m.y * 1.1 + wp_m.z * 1.5)) * 0.5 + 0.5;
              float macroWave2_m = cos(wp_m.z * 2.3 - sin(wp_m.y * 0.85 - wp_m.x * 1.9)) * 0.5 + 0.5;
              float macroMask_m = mix(macroWave1_m, macroWave2_m, 0.5);
              vec3 warpedBarkPos_m = wp_m + vec3(
                (macroWave1_m - 0.5) * 0.16,
                (macroWave2_m - 0.5) * 0.12,
                (macroMask_m - 0.5) * 0.16
              );

              vec2 barkUvOffset_m = vec2((macroWave1_m - 0.5) * 0.035, (macroWave2_m - 0.5) * 0.025);
              vec2 barkUv_m = vMapUv + barkUvOffset_m;
              vec4 sampledDiffuseColor = sampleNoTile(map, barkUv_m);
              if (vBotanyWeld > 0.002) {
                float weldBlend = smoothstep(0.0, 0.92, vBotanyWeld);
                if (vBotanyParentBarkUvValid > 0.5) {
                  vec4 trunkSharedCol = sampleNoTile(map, vBotanyParentBarkUv + barkUvOffset_m);
                  sampledDiffuseColor = mix(sampledDiffuseColor, trunkSharedCol, weldBlend);
                } else {
                  vec3 weldP = warpedBarkPos_m * uTriplanarScale;
                  vec3 weldW = pow(abs(normalize(vBotanyObjNormal)), vec3(4.0));
                  weldW /= max(0.0001, weldW.x + weldW.y + weldW.z);
                  vec4 trunkProjCol =
                    sampleNoTile(map, weldP.zy) * weldW.x +
                    sampleNoTile(map, weldP.xz + vec2(0.37, 0.71)) * weldW.y +
                    sampleNoTile(map, weldP.xy + vec2(0.63, 0.29)) * weldW.z;
                  sampledDiffuseColor = mix(sampledDiffuseColor, trunkProjCol, weldBlend);
                }
              }
              // Luminance-preserving tint preserves multi-tone bark crust (ash rims, terracotta flakes, deep crevices)
              // instead of darkening/crushing grey & warm highlights under saturated trunk vertex colors
              float vLuma_m = max(0.08, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
              vec3 trunkHueNorm_m = clamp(mix(vec3(1.0), diffuseColor.rgb / vLuma_m, 0.38), vec3(0.45), vec3(1.65));
              float vertexAO_m = mix(0.80, 1.12, clamp(vLuma_m * 1.50, 0.0, 1.0));
              diffuseColor.rgb = sampledDiffuseColor.rgb * trunkHueNorm_m * vertexAO_m;
              diffuseColor.a *= sampledDiffuseColor.a;

              // 1B. Double-Scale UV Macro-Patina along the branch axis -> 0% tiling + organic patina
              vec3 macroTriCol = sampleNoTile(map, barkUv_m * 0.32 + vec2(3.7, 1.9)).rgb;
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.65 + macroTriCol * 0.75), 0.35);

              // 2. Large-scale natural tonal modulation (~2.5m variation)
              vec3 macroTint_m = mix(vec3(0.84, 0.82, 0.79), vec3(1.10, 1.07, 1.02), macroMask_m);
              diffuseColor.rgb *= macroTint_m;

              // 3. Dark aged basal collar on Birch; subtle ground-moisture darkening on other barks (keeps trunk & root color unified!)
              float basalNoise_m = ((macroWave1_m * 0.6 + macroWave2_m * 0.4) - 0.5) * (uIsBirchOnly > 0.5 ? 0.24 : 0.38);
              float basalTopY_m = uIsBirchOnly > 0.5 ? 0.58 : 0.72;
              float basalFactor_m = 1.0 - smoothstep(0.04, basalTopY_m, wp_m.y + basalNoise_m);
              vec3 basalBarkCol = mix(diffuseColor.rgb * vec3(0.24, 0.21, 0.19), vec3(0.14, 0.12, 0.10), 0.45);
              float basalMix = uIsBirchOnly > 0.5 ? 0.84 : 0.26;
              diffuseColor.rgb = mix(diffuseColor.rgb, basalBarkCol, basalFactor_m * basalMix);

              // 4. The Grove Old-to-Young Bark Transition on upper/thin branches
              float youngStart_m = uIsBirchOrPine > 0.5 ? 0.66 : 0.45;
              float youngBarkMask_m = smoothstep(youngStart_m, 0.96, wp_m.y / max(1.0, uTreeHeight));
              if (uIsBirchOrPine > 0.5) {
                vec3 youngCopperCol = vec3(0.30, 0.21, 0.15);
                diffuseColor.rgb = mix(diffuseColor.rgb, youngCopperCol, youngBarkMask_m * 0.72);
              } else {
                vec3 youngOliveTint = diffuseColor.rgb * mix(vec3(0.95, 0.96, 0.84), vec3(0.76, 0.84, 0.64), macroMask_m);
                diffuseColor.rgb = mix(diffuseColor.rgb, youngOliveTint, youngBarkMask_m * 0.65);
              }

              // 5. Veteran Tree Aging Deterioration (deepened crevices, moss, lichen & stripped silver deadwood)
              if (uAgingLevel > 0.02 || uLichenAmount > 0.02 || uBasalMossAmount > 0.02) {
                float agingL = clamp(uAgingLevel, 0.0, 1.35);
                float lumaBark = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                float creviceMask = 1.0 - smoothstep(0.18, 0.55, lumaBark);
                diffuseColor.rgb *= mix(1.0, 0.68, creviceMask * min(1.0, agingL));

                // Basal & north-side moss colonies driven by uBasalMossAmount
                float mossAmt = clamp(max(uBasalMossAmount, agingL * 0.75), 0.0, 1.35);
                float northMoss = clamp(-normalize(vBotanyObjNormal).z * 0.45 + 0.55, 0.0, 1.0);
                float mossHeight = 1.0 - smoothstep(0.25, 2.6, wp_m.y + (macroMask_m - 0.5) * 0.65);
                float mossPatch = smoothstep(0.38, 0.78, macroWave1_m * 0.6 + macroWave2_m * 0.4) * northMoss * mossHeight;
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.28, 0.08), mossPatch * min(1.0, mossAmt) * 0.78);

                // Crustose golden/silver lichen colonies driven by uLichenAmount
                float lichenAmt = clamp(uLichenAmount, 0.0, 1.35);
                float lichenCell = sin(wp_m.x * 8.5 + cos(wp_m.y * 5.8)) * cos(wp_m.z * 8.2 - sin(wp_m.y * 4.9));
                float lichenMask = smoothstep(0.42, 0.80, lichenCell * 0.5 + 0.5) * smoothstep(0.30, 1.3, wp_m.y);
                vec3 lichenCol = mix(vec3(0.54, 0.56, 0.50), vec3(0.46, 0.48, 0.34), macroMask_m);
                diffuseColor.rgb = mix(diffuseColor.rgb, lichenCol, lichenMask * min(1.0, lichenAmt) * 0.46);

                // Stripped silver-grey deadwood patches when veteran (uAgingLevel > 0.52)
                if (agingL > 0.52) {
                  float stripNoise = sin(wp_m.x * 2.6 + wp_m.y * 1.1) * cos(wp_m.z * 2.8 - wp_m.y * 0.9);
                  float stripMask = smoothstep(0.32, 0.62, stripNoise * 0.5 + 0.5);
                  float stripStrength = smoothstep(0.52, 1.0, agingL) * 0.72;
                  vec3 deadwoodCol = vec3(0.47, 0.44, 0.42) * (0.78 + 0.32 * macroMask_m);
                  diffuseColor.rgb = mix(diffuseColor.rgb, deadwoodCol, stripMask * stripStrength);
                }
              }

              #ifdef USE_COLOR
                // Exposed sapwood/heartwood cut caps (warm vColor.r > vColor.b) bypass white birch bark overlay
                float cutWoodMask = smoothstep(0.08, 0.20, vColor.r - vColor.b);
                diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb, cutWoodMask * 0.92);
              #endif
            #endif
            `
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
            float roughnessFactor = roughness;
            vec3 wp_r = vBotanyBarkPos;
            float macroWave1_r = sin(wp_r.x * 1.7 + cos(wp_r.y * 1.1 + wp_r.z * 1.5)) * 0.5 + 0.5;
            float macroWave2_r = cos(wp_r.z * 2.3 - sin(wp_r.y * 0.85 - wp_r.x * 1.9)) * 0.5 + 0.5;
            float macroMask_r = mix(macroWave1_r, macroWave2_r, 0.5);
            vec3 warpedBarkPos_r = wp_r + vec3(
              (macroWave1_r - 0.5) * 0.16,
              (macroWave2_r - 0.5) * 0.12,
              (macroMask_r - 0.5) * 0.16
            );
            #ifdef USE_ROUGHNESSMAP
              vec2 barkUv_r = vRoughnessMapUv + vec2((macroWave1_r - 0.5) * 0.035, (macroWave2_r - 0.5) * 0.025);
              roughnessFactor *= sampleNoTile(roughnessMap, barkUv_r).g;
            #endif
            float basalNoise_r = ((macroWave1_r * 0.6 + macroWave2_r * 0.4) - 0.5) * 0.55;
            float basalFactor_r = 1.0 - smoothstep(0.10, 1.45, wp_r.y + basalNoise_r);
            roughnessFactor = mix(roughnessFactor, 0.98, basalFactor_r * 0.85);
            float youngBarkMask_r = smoothstep(0.45, 0.92, wp_r.y / max(1.0, uTreeHeight));
            roughnessFactor = mix(roughnessFactor, 0.78, youngBarkMask_r * 0.45);
            roughnessFactor = clamp(roughnessFactor, 0.64, 0.99);
            `
          );
      }

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        vec3 viewDir = normalize(vViewPosition);
        float ndotv = clamp(abs(dot(normal, viewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.2);
        float hNorm = clamp(vBotanyWorldPos.y / max(1.0, uTreeHeight), 0.0, 1.0);

        // Specialized Trunk Bark Shaders (BOTANY_IS_FOLIAGE == 0)
        #if BOTANY_IS_FOLIAGE == 0 && BOTANY_BARK_MODE > 0
          #if BOTANY_BARK_MODE == 1
            // mossy_deadwood: fine weathered moss concentrated softly in damp crevices and lower fissures
            float coarseMoss = botanyNoise3(vBotanyWorldPos * 4.5 + vec3(1.7, 0.4, 3.1));
            float microMoss = botanyNoise3(vBotanyWorldPos * 12.0);
            float baseDampness = mix(1.0, 0.52, clamp(hNorm * 1.15, 0.0, 1.0));
            float mossMask = smoothstep(0.62, 0.86, coarseMoss * 0.72 + microMoss * 0.45) * baseDampness;
            vec3 mossVelvet = vec3(0.18, 0.30, 0.10);
            reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, mossVelvet * (0.42 + length(reflectedLight.directDiffuse) * 0.72), mossMask * 0.34);
            reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, mossVelvet * 0.32, mossMask * 0.34);
          #elif BOTANY_BARK_MODE == 2
            // eucalyptus_rainbow: exfoliating multi-hued vertical strips
            float strip = fract(atan(vBotanyWorldPos.z, vBotanyWorldPos.x) * 1.6 + vBotanyWorldPos.y * 0.55 + sin(vBotanyWorldPos.y * 3.2) * 0.25);
            vec3 eucCol = strip < 0.25
              ? vec3(0.25, 0.68, 0.36)
              : strip < 0.5
              ? vec3(0.88, 0.46, 0.18)
              : strip < 0.75
              ? vec3(0.56, 0.28, 0.68)
              : vec3(0.72, 0.26, 0.22);
            reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, eucCol * (0.4 + length(reflectedLight.directDiffuse) * 0.7), 0.52);
          #elif BOTANY_BARK_MODE == 3
            // scifi_biolum_veins: pulsing bioluminescent vascular sap channels on trunk
            vec3 bp = vBotanyWorldPos * 3.4;
            bp += 0.35 * sin(bp.yzx * 2.2);
            vec2 bVor = botanyVoronoiEdge(bp);
            float sapVein = 1.0 - smoothstep(0.015, 0.11, bVor.y);
            float pulse = 0.72 + 0.28 * sin(uTime * 2.6 - vBotanyWorldPos.y * 2.2);
            vec3 sapCol = mix(uTipColor, uAccentColor, 0.5 + 0.5 * sin(vBotanyWorldPos.y * 1.8));
            totalEmissiveRadiance += sapCol * sapVein * max(0.55, uEmissiveIntensity * 1.35) * pulse;
          #elif BOTANY_BARK_MODE == 4
            // volcanic_magma_crust: charred basalt trunk with glowing ember fissures
            vec3 vp = vBotanyWorldPos * 3.8;
            vp += 0.3 * cos(vp.zxy * 2.5);
            vec2 vVor = botanyVoronoiEdge(vp);
            float emberCrack = 1.0 - smoothstep(0.015, 0.10, vVor.y);
            float emberPulse = 0.78 + 0.22 * sin(uTime * 2.0 + vBotanyWorldPos.y * 3.0);
            vec3 magmaCol = mix(vec3(1.0, 0.24, 0.04), vec3(1.0, 0.78, 0.12), emberCrack);
            reflectedLight.directDiffuse *= mix(0.45, 0.18, emberCrack);
            totalEmissiveRadiance += magmaCol * emberCrack * max(0.65, uEmissiveIntensity * 1.4) * emberPulse;
          #endif
        #endif

          #if BOTANY_IS_FOLIAGE == 0 && BOTANY_BARK_MODE >= 8
            reflectedLight.directDiffuse *= mix(vec3(1.0), uBarkShaderTint, 0.42);
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), uBarkShaderTint, 0.42);
          #endif

        // Mode 0: Natural Botanical Subsurface Scattering + Subtle Multi-Tone Organic Depth
        #if BOTANY_TONAL_MODE == 0
          if (uIsFoliage > 0.5) {
            vec3 instBase = diffuseColor.rgb;
            vec3 rimTarget = uMultiColorActive > 0.5 ? mix(instBase, vec3(1.0), 0.28) : uTipColor;
            if (uMultiColorActive < 0.5) {
              float orgMottle = botanyNoise3(vBotanyWorldPos * (3.4 * max(0.3, uPatternScale)));
              float midribFactor = pow(abs(sin((vBotanyWorldPos.x * 4.5 + vBotanyWorldPos.z * 4.5) * max(0.4, uPatternScale))), 8.0);
              vec3 naturalBlend = mix(uMainColor, uTipColor, smoothstep(0.38, 0.78, orgMottle) * 0.35 + hNorm * 0.18);
              naturalBlend = mix(naturalBlend, uFlowerColor, midribFactor * 0.22 * uPatternContrast);
              float lightMag = max(0.22, length(reflectedLight.directDiffuse));
              reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, naturalBlend * lightMag, 0.32);
            } else {
              reflectedLight.indirectDiffuse += instBase * 0.18;
            }
            reflectedLight.directDiffuse += rimTarget * fresnel * 0.38;
            reflectedLight.indirectDiffuse += mix(rimTarget, uFlowerColor, uMultiColorActive > 0.5 ? 0.08 : 0.3) * 0.14;
          }
          if (uEmissiveIntensity > 0.02) {
            totalEmissiveRadiance += (uMultiColorActive > 0.5 ? diffuseColor.rgb : uAccentColor) * fresnel * uEmissiveIntensity * 0.45;
          }
        // Mode 1: Bioluminescent Abyss (Organic Pulsing Veins + Neon Rim Glow)
        #elif BOTANY_TONAL_MODE == 1
          float pulse = 0.68 + 0.32 * sin(uTime * 2.4 - vBotanyWorldPos.y * 1.8);
          vec3 bioPos = vBotanyWorldPos * (3.2 * max(0.25, uPatternScale));
          bioPos += 0.42 * sin(bioPos.yzx * 1.9 + uTime * 0.4) + 0.22 * cos(bioPos.zxy * 3.7);
          vec2 bioVor = botanyVoronoiEdge(bioPos);
          float veinWave = 1.0 - smoothstep(0.02, 0.14, bioVor.y);
          vec3 bioGlow = mix(uTipColor, uAccentColor, fresnel * 0.65 + veinWave * 0.35);
          totalEmissiveRadiance += bioGlow * (fresnel * 1.15 + veinWave * uPatternContrast * 1.1) * max(0.35, uEmissiveIntensity) * pulse;
          reflectedLight.directDiffuse += uAccentColor * fresnel * 0.42;
        // Mode 2: Organic Curvilinear Cellular Membranes & Living Sap Veins (Domain-Warped Voronoi)
        #elif BOTANY_TONAL_MODE == 2
          vec3 wp = vBotanyWorldPos * (2.65 * max(0.25, uPatternScale));
          // 3D harmonic curl domain-warping eliminates straight polygon edges and creates organic biological cells
          wp += 0.38 * sin(wp.yzx * 2.3) + 0.19 * cos(wp.zxy * 4.5);
          vec2 vor = botanyVoronoiEdge(wp);
          vec2 subVor = botanyVoronoiEdge(wp * 2.15 + vec3(1.7, 3.1, 2.4));
          float mainVein = 1.0 - smoothstep(0.015, 0.11 + (1.0 - uPatternContrast) * 0.08, vor.y);
          float capVein = (1.0 - smoothstep(0.01, 0.08, subVor.y)) * 0.38;
          float crack = clamp(mainVein + capVein, 0.0, 1.0);
          float cellPillow = smoothstep(0.08, 0.72, vor.x);
          reflectedLight.directDiffuse *= mix(1.0, 0.32, mainVein * uPatternContrast);
          reflectedLight.indirectDiffuse *= mix(1.0, 0.42, mainVein * uPatternContrast);
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, reflectedLight.directDiffuse * (1.18 - cellPillow * 0.26), 0.7);
          float sapPulse = 0.82 + 0.18 * sin(uTime * 2.1 + vBotanyWorldPos.y * 2.5);
          totalEmissiveRadiance += mix(uAccentColor, uTipColor, capVein) * crack * uEmissiveIntensity * 1.35 * sapPulse;
        // Mode 3: Iridescent Chitin / Rainbow Bubble Film
        #elif BOTANY_TONAL_MODE == 3
          if (uIsFoliage > 0.5) {
            vec3 iridA = uMainColor;
            vec3 iridB = uTipColor;
            vec3 iridC = uAccentColor;
            float spatialPhase = fract(
              ndotv * (1.2 + uIridescence * 1.4) +
              hNorm * 0.45 +
              (vBotanyWorldPos.x * 0.35 + vBotanyWorldPos.z * 0.35)
            );
            vec3 iridCol = spatialPhase < 0.5
              ? mix(iridA, iridB, spatialPhase * 2.0)
              : mix(iridB, iridC, (spatialPhase - 0.5) * 2.0);
            reflectedLight.directDiffuse = mix(
              reflectedLight.directDiffuse,
              iridCol * max(0.35, length(reflectedLight.directDiffuse) * 0.85),
              0.28 + uIridescence * 0.22
            );
            reflectedLight.directSpecular += iridCol * fresnel * (0.55 + uIridescence * 0.65);
            totalEmissiveRadiance += iridCol * fresnel * max(0.22, uEmissiveIntensity * 0.55);
          } else {
            reflectedLight.directSpecular += uTipColor * fresnel * 0.22;
          }
        // Mode 4: Translucent Acid Jelly / Iridescent Dew Bubble
        #elif BOTANY_TONAL_MODE == 4
          if (uIsFoliage > 0.5) {
            float innerGlow = pow(ndotv, 1.35);
            vec3 localHue = diffuseColor.rgb;
            vec3 jellyCol = uMultiColorActive > 0.5
              ? mix(localHue * 0.85, mix(localHue, vec3(1.0), 0.38), innerGlow)
              : mix(uAccentColor, uTipColor, innerGlow);
            reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, jellyCol * 0.9, uMultiColorActive > 0.5 ? 0.18 : 0.25);
            reflectedLight.indirectDiffuse += jellyCol * (0.24 + uTranslucency * 0.25);
            vec3 rimHue = uMultiColorActive > 0.5 ? localHue : mix(uMainColor, uAccentColor, fresnel);
            totalEmissiveRadiance += rimHue * (0.18 + fresnel * 0.35 + uEmissiveIntensity * 0.48);
          }
        // Mode 5: Tri-Tone Xenogradient (Root -> Mid -> Crown Apex)
        #elif BOTANY_TONAL_MODE == 5
          if (uIsFoliage > 0.5) {
            vec3 gradCol = hNorm < 0.5
              ? mix(uMainColor, uTipColor, hNorm * 2.0)
              : mix(uTipColor, uAccentColor, (hNorm - 0.5) * 2.0);
            reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, gradCol * (0.45 + length(reflectedLight.directDiffuse) * 0.65), 0.45);
            totalEmissiveRadiance += gradCol * fresnel * uEmissiveIntensity * 0.55;
          }
        // Mode 6: Striated Mineral Bands (Foliage/Petals only so bark keeps real wood color)
        #elif BOTANY_TONAL_MODE == 6
          if (uIsFoliage > 0.5) {
            float warp = sin(vBotanyWorldPos.x * 3.5 + vBotanyWorldPos.z * 3.5) * 0.25;
            float band = 0.5 + 0.5 * sin((vBotanyWorldPos.y + warp) * 10.0 * uPatternScale);
            float sharpBand = smoothstep(0.35, 0.65, band);
            vec3 bandCol = mix(uMainColor, uAccentColor, sharpBand * uPatternContrast);
            reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, bandCol * (0.4 + length(reflectedLight.directDiffuse) * 0.65), 0.65);
            totalEmissiveRadiance += uAccentColor * sharpBand * uEmissiveIntensity * 0.45;
          }
        // Mode 7: Cel-Shaded Concept Art (Sci-Fi Illustration)
        #elif BOTANY_TONAL_MODE == 7
          float lum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
          float qLum = floor(lum * 3.5 + 0.5) / 3.5;
          reflectedLight.directDiffuse *= (qLum / max(0.001, lum));
          float inkOutline = smoothstep(0.18, 0.28, ndotv);
          reflectedLight.directDiffuse *= inkOutline;
          reflectedLight.indirectDiffuse *= inkOutline;
          totalEmissiveRadiance += uAccentColor * (1.0 - inkOutline) * uEmissiveIntensity * 0.5;
        // Mode 8: Thermal Exobiological Spectrum
        #elif BOTANY_TONAL_MODE == 8
          float heat = fract(hNorm * 0.85 + fresnel * 0.25);
          vec3 cCold = vec3(0.08, 0.12, 0.55);
          vec3 cMid = vec3(0.0, 0.85, 0.65);
          vec3 cHot = vec3(1.0, 0.22, 0.45);
          vec3 cApex = vec3(1.0, 0.92, 0.2);
          vec3 specCol = heat < 0.33
            ? mix(cCold, cMid, heat * 3.0)
            : heat < 0.66
            ? mix(cMid, cHot, (heat - 0.33) * 3.0)
            : mix(cHot, cApex, (heat - 0.66) * 3.0);
          reflectedLight.directDiffuse = specCol * (0.45 + length(reflectedLight.directDiffuse) * 0.55);
          totalEmissiveRadiance += specCol * (0.25 + uEmissiveIntensity * 0.55);
        // Modes 9..28: Foliage/Petal/Cap Pattern Shaders (applied strictly to foliage/detail, NEVER painting bark!)
        #elif BOTANY_IS_FOLIAGE == 1
        #if BOTANY_TONAL_MODE == 9
          vec3 sp = vBotanyWorldPos * (4.8 * max(0.3, uPatternScale));
          sp += 0.28 * sin(sp.yzx * 2.1);
          vec3 spotVor = botanyVoronoiCell(sp);
          float spotRadius = 0.26 + 0.14 * sin(vBotanyWorldPos.y * 5.0 + vBotanyWorldPos.x * 4.0);
          float spotMask = 1.0 - smoothstep(spotRadius * 0.62, spotRadius * 1.12, spotVor.x);
          vec3 spotTint = spotVor.z > 0.5 ? uAccentColor : uFlowerColor;
          vec3 ocelliCol = mix(spotTint, uTipColor, smoothstep(0.0, spotRadius * 0.45, spotVor.x));
          float lScale = 0.42 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(
            reflectedLight.directDiffuse,
            ocelliCol * lScale,
            spotMask * clamp(0.55 + uPatternContrast * 0.45, 0.35, 0.98)
          );
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, ocelliCol * 0.42, spotMask * 0.65);
          totalEmissiveRadiance += spotTint * spotMask * (0.14 + fresnel * 0.45) * uEmissiveIntensity;
        #elif BOTANY_TONAL_MODE == 10
          float microGrain = fract(sin(dot(floor(vBotanyWorldPos * 38.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float powderMask = clamp(pow(fresnel, 0.72) * 0.82 + microGrain * 0.24 * uPatternContrast, 0.0, 1.0);
          vec3 powderCol = uMultiColorActive > 0.5
            ? mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(1.0), 0.32), 0.4 + 0.4 * hNorm)
            : mix(uTipColor, uAccentColor, 0.35 + 0.45 * hNorm);
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, powderCol * 0.92, powderMask * 0.58);
          reflectedLight.indirectDiffuse += powderCol * powderMask * 0.28;
          totalEmissiveRadiance += powderCol * pow(fresnel, 1.2) * (0.12 + uEmissiveIntensity * 0.55);
        #elif BOTANY_TONAL_MODE == 11
          vec3 vp = vBotanyWorldPos * (3.6 * max(0.3, uPatternScale));
          float angCoord = atan(vp.z, vp.x) * 3.5 + sin(vp.y * 2.2) * 0.6;
          float ribs = pow(abs(sin(angCoord + vp.y * 1.4)), 6.0);
          vec2 vCell = botanyVoronoiEdge(vp * 1.8);
          float fineNet = 1.0 - smoothstep(0.015, 0.09, vCell.y);
          float veinMask = clamp(ribs * 0.65 + fineNet * 0.55, 0.0, 1.0) * uPatternContrast;
          vec3 veinCol = mix(uTipColor, uAccentColor, ribs);
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, veinCol * (0.42 + length(reflectedLight.directDiffuse) * 0.78), veinMask * 0.78);
          totalEmissiveRadiance += veinCol * veinMask * uEmissiveIntensity * 0.48;
        #elif BOTANY_TONAL_MODE == 12
          float rimIntensity = pow(fresnel, 1.35);
          float pulse = 0.78 + 0.22 * sin(uTime * 2.0 + vBotanyWorldPos.y * 2.8);
          reflectedLight.directDiffuse *= mix(0.68, 0.35, (1.0 - rimIntensity) * 0.55);
          vec3 phosphorCol = mix(uTipColor, uAccentColor, hNorm);
          reflectedLight.directDiffuse += phosphorCol * rimIntensity * 0.65;
          totalEmissiveRadiance += phosphorCol * rimIntensity * max(0.35, uEmissiveIntensity * 1.45) * pulse;
        #elif BOTANY_TONAL_MODE == 13
          vec3 p1 = vBotanyWorldPos * (5.2 * max(0.3, uPatternScale));
          vec3 p2 = vBotanyWorldPos * (11.5 * max(0.3, uPatternScale)) + vec3(4.1, 1.7, 3.3);
          vec3 c1 = botanyVoronoiCell(p1);
          vec3 c2 = botanyVoronoiCell(p2);
          float dot1 = 1.0 - smoothstep(0.22, 0.27, c1.x);
          float dot2 = (1.0 - smoothstep(0.18, 0.23, c2.x)) * (step(0.35, c2.z));
          float mask = clamp(dot1 + dot2, 0.0, 1.0) * clamp(0.45 + uPatternContrast * 0.55, 0.25, 1.0);
          vec3 dotCol = dot1 > dot2 ? uAccentColor : uFlowerColor;
          float lScale = 0.45 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, dotCol * lScale, mask);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, dotCol * 0.38, mask * 0.65);
          totalEmissiveRadiance += dotCol * mask * uEmissiveIntensity * 0.45;
        #elif BOTANY_TONAL_MODE == 14
          vec3 jp = vBotanyWorldPos * (4.0 * max(0.3, uPatternScale));
          jp += 0.32 * sin(jp.yzx * 1.8);
          vec3 jCell = botanyVoronoiCell(jp);
          float outerRing = smoothstep(0.18, 0.24, jCell.x) * (1.0 - smoothstep(0.34, 0.40, jCell.x));
          float innerEye = 1.0 - smoothstep(0.15, 0.22, jCell.x);
          float lScale = 0.45 + length(reflectedLight.directDiffuse) * 0.75;
          vec3 rosetteCol = outerRing > innerEye ? uAccentColor : uFlowerColor;
          float rosetteMask = clamp(outerRing + innerEye, 0.0, 1.0) * clamp(0.5 + uPatternContrast * 0.5, 0.3, 1.0);
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, rosetteCol * lScale, rosetteMask);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, rosetteCol * 0.36, rosetteMask * 0.6);
          totalEmissiveRadiance += uFlowerColor * innerEye * uEmissiveIntensity * 0.55;
        #elif BOTANY_TONAL_MODE == 15
          vec3 zp = vBotanyWorldPos * (4.2 * max(0.3, uPatternScale));
          float wave = sin(zp.x * 1.4 + botanyNoise3(zp * 0.8) * 3.8 + zp.z * 1.3);
          float stripe = smoothstep(0.15, 0.38, abs(wave));
          float subStripe = 1.0 - smoothstep(0.0, 0.14, abs(wave));
          vec3 tigerCol = mix(uAccentColor, mix(uFlowerColor, uTipColor, subStripe), stripe);
          float lScale = 0.44 + length(reflectedLight.directDiffuse) * 0.76;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, tigerCol * lScale, clamp(0.4 + uPatternContrast * 0.6, 0.25, 0.95));
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, tigerCol * 0.35, 0.45 * uPatternContrast);
          totalEmissiveRadiance += uAccentColor * (1.0 - stripe) * uEmissiveIntensity * 0.42;
        #elif BOTANY_TONAL_MODE == 16
          vec3 gp = vBotanyWorldPos * (4.4 * max(0.3, uPatternScale));
          gp += 0.24 * sin(gp.yzx * 2.2);
          vec3 gCell = botanyVoronoiCell(gp);
          float vein = 1.0 - smoothstep(0.02, 0.10, gCell.y);
          vec3 glassCol = gCell.z < 0.33 ? uMainColor : (gCell.z < 0.66 ? uTipColor : uFlowerColor);
          vec3 cellFinal = mix(glassCol, uAccentColor, vein * clamp(0.6 + uPatternContrast * 0.4, 0.3, 1.0));
          float lScale = 0.48 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, cellFinal * lScale, 0.82);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, cellFinal * 0.42, 0.65);
          totalEmissiveRadiance += uAccentColor * vein * max(0.25, uEmissiveIntensity * 0.9);
        #elif BOTANY_TONAL_MODE == 17
          vec3 mp = vBotanyWorldPos * (2.6 * max(0.3, uPatternScale));
          float n1 = botanyNoise3(mp + botanyNoise3(mp * 1.7) * 2.4);
          float n2 = botanyNoise3(mp * 2.3 + vec3(n1 * 3.2));
          float phase = fract(n1 * 0.65 + n2 * 0.55 + hNorm * 0.35);
          vec3 mCol = phase < 0.25
            ? mix(uTrunkColor, uMainColor, phase * 4.0)
            : phase < 0.50
            ? mix(uMainColor, uTipColor, (phase - 0.25) * 4.0)
            : phase < 0.75
            ? mix(uTipColor, uFlowerColor, (phase - 0.50) * 4.0)
            : mix(uFlowerColor, uAccentColor, (phase - 0.75) * 4.0);
          float lScale = 0.45 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, mCol * lScale, 0.78);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, mCol * 0.4, 0.55);
          totalEmissiveRadiance += mCol * fresnel * uEmissiveIntensity * 0.55;
        #elif BOTANY_TONAL_MODE == 18
          float edgeGlow = pow(fresnel, 1.35);
          float contrastBoost = clamp(0.45 + uPatternContrast * 0.55, 0.25, 1.0);
          vec3 petalTint = mix(diffuseColor.rgb, uTipColor, edgeGlow * 0.58 * contrastBoost);
          float lScale = 0.48 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, petalTint * lScale, 0.34);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, petalTint * 0.42, 0.30);
          totalEmissiveRadiance += mix(uTipColor, uAccentColor, 0.32) * edgeGlow * max(0.14, uEmissiveIntensity * 0.95);
        #elif BOTANY_TONAL_MODE == 19
          vec3 cp = vBotanyWorldPos * (7.5 * max(0.3, uPatternScale));
          vec3 cSmall = botanyVoronoiCell(cp * 2.2);
          vec3 cMed = botanyVoronoiCell(cp * 0.85 + vec3(2.5));
          float sp1 = (1.0 - smoothstep(0.08, 0.16, cSmall.x)) * step(0.45, cSmall.z);
          float sp2 = (1.0 - smoothstep(0.14, 0.24, cMed.x)) * step(0.55, cMed.z);
          vec3 speckCol = sp2 > sp1 ? uAccentColor : (cSmall.z > 0.72 ? uFlowerColor : uTipColor);
          float spMask = clamp(sp1 + sp2, 0.0, 1.0) * clamp(0.4 + uPatternContrast * 0.6, 0.2, 1.0);
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse * 0.78, speckCol * 0.95, spMask);
          totalEmissiveRadiance += speckCol * spMask * max(0.3, uEmissiveIntensity * 1.35);
        #elif BOTANY_TONAL_MODE == 20
          vec3 scP = vBotanyWorldPos * (5.0 * max(0.3, uPatternScale));
          scP.y *= 1.55;
          vec3 sc = botanyVoronoiCell(scP);
          float scaleRim = smoothstep(0.32, 0.48, sc.x);
          vec3 scaleFill = sc.z < 0.35 ? uMainColor : (sc.z < 0.7 ? uTipColor : uFlowerColor);
          vec3 scCol = mix(scaleFill, uAccentColor, scaleRim * 0.75 * uPatternContrast);
          float lScale = 0.42 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, scCol * lScale, 0.76);
          reflectedLight.directSpecular += uAccentColor * (scaleRim + fresnel) * 0.35;
          totalEmissiveRadiance += uAccentColor * scaleRim * uEmissiveIntensity * 0.45;
        #elif BOTANY_TONAL_MODE == 21
          vec3 vp = vBotanyWorldPos * (2.2 * max(0.3, uPatternScale));
          float sectorA = botanyNoise3(vp * 1.4 + vec3(1.2, 3.4, 0.7));
          float sectorB = botanyNoise3(vp * 3.1 + vec3(4.5, 0.9, 2.8));
          float varMaskA = smoothstep(0.54, 0.64, sectorA);
          float varMaskB = smoothstep(0.60, 0.70, sectorB) * 0.7;
          vec3 varCol = varMaskB > varMaskA ? uFlowerColor : uTipColor;
          float combinedVar = clamp(max(varMaskA, varMaskB), 0.0, 1.0) * clamp(0.45 + uPatternContrast * 0.55, 0.25, 1.0);
          float lScale = 0.46 + length(reflectedLight.directDiffuse) * 0.76;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, varCol * lScale, combinedVar * 0.88);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, varCol * 0.42, combinedVar * 0.7);
          totalEmissiveRadiance += uAccentColor * varMaskB * fresnel * uEmissiveIntensity * 0.35;
        #elif BOTANY_TONAL_MODE == 22
          vec3 cp = vBotanyWorldPos * (3.8 * max(0.3, uPatternScale));
          float angV = atan(cp.z, cp.x) * 4.5 + sin(cp.y * 2.8) * 0.8;
          float mainRib = pow(abs(sin(angV + cp.y * 1.6)), 10.0);
          vec3 netCell = botanyVoronoiCell(cp * 2.2);
          float fineVein = (1.0 - smoothstep(0.015, 0.08, netCell.y)) * 0.65;
          float veinMask = clamp(mainRib * 0.85 + fineVein, 0.0, 1.0) * clamp(0.5 + uPatternContrast * 0.5, 0.25, 1.0);
          float freck = (1.0 - smoothstep(0.14, 0.22, botanyVoronoiCell(cp * 3.1).x)) * step(0.55, netCell.z);
          float rimBand = pow(fresnel, 1.35);
          vec3 leafCol = mix(uMainColor, uFlowerColor, veinMask);
          leafCol = mix(leafCol, uAccentColor, freck * 0.75 * uPatternContrast);
          leafCol = mix(leafCol, uTipColor, rimBand * 0.88);
          float lScale = 0.46 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, leafCol * lScale, 0.85);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, leafCol * 0.4, 0.65);
          totalEmissiveRadiance += uFlowerColor * veinMask * uEmissiveIntensity * 0.75;
        #elif BOTANY_TONAL_MODE == 23
          vec3 dp = vBotanyWorldPos * (4.6 * max(0.3, uPatternScale));
          dp += 0.35 * sin(dp.yzx * 2.4) + 0.18 * cos(dp.zxy * 4.8);
          vec3 dCell1 = botanyVoronoiCell(dp);
          vec3 dCell2 = botanyVoronoiCell(dp * 2.1 + vec3(3.7, 1.4, 2.9));
          float blotch1 = (1.0 - smoothstep(0.18, 0.28, dCell1.x)) * step(0.38, dCell1.z);
          float blotch2 = (1.0 - smoothstep(0.12, 0.20, dCell2.x)) * step(0.50, dCell2.z);
          float inkMask = clamp(max(blotch1, blotch2), 0.0, 1.0) * clamp(0.55 + uPatternContrast * 0.45, 0.3, 1.0);
          vec3 baseBody = mix(uMainColor, uTipColor, smoothstep(0.2, 0.9, hNorm) * 0.55 + fresnel * 0.3);
          vec3 finalCol = mix(baseBody, uAccentColor, inkMask);
          float lScale = 0.48 + length(reflectedLight.directDiffuse) * 0.75;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, finalCol * lScale, 0.86);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, finalCol * 0.42, 0.68);
        #elif BOTANY_TONAL_MODE == 24
          float angP = (atan(vBotanyWorldPos.z, vBotanyWorldPos.x) / 6.2831853) + 0.5;
          float radP = clamp(length(vBotanyWorldPos.xz) / max(0.4, uTreeHeight * 0.38), 0.0, 1.0);
          float phase = fract(hNorm * 0.72 + radP * 0.48 + angP * 0.18 * uPatternScale);
          vec3 specCol = phase < 0.33
            ? mix(uMainColor, uTipColor, phase * 3.0)
            : phase < 0.66
            ? mix(uTipColor, uFlowerColor, (phase - 0.33) * 3.0)
            : mix(uFlowerColor, uAccentColor, (phase - 0.66) * 3.0);
          float lScale = 0.5 + length(reflectedLight.directDiffuse) * 0.78;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, specCol * lScale, 0.85);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, specCol * 0.44, 0.65);
          totalEmissiveRadiance += specCol * (0.12 + fresnel * 0.55) * max(0.25, uEmissiveIntensity);
        #elif BOTANY_TONAL_MODE == 25
          vec3 op = vBotanyWorldPos * (4.2 * max(0.3, uPatternScale));
          float rib = pow(abs(sin(atan(op.z, op.x) * 8.0 + botanyNoise3(op) * 2.4)), 4.0);
          float rimMask = clamp(pow(fresnel, 1.15) * 1.15 + smoothstep(0.65, 0.96, hNorm) * 0.45 * uPatternContrast, 0.0, 1.0);
          vec3 darkBody = mix(uMainColor, uTrunkColor, rib * 0.45) * 0.42;
          vec3 goldRim = mix(uTipColor, uAccentColor, fresnel);
          vec3 obsCol = mix(darkBody, goldRim, smoothstep(0.32, 0.78, rimMask));
          float lScale = 0.44 + length(reflectedLight.directDiffuse) * 0.82;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, obsCol * lScale, 0.88);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, obsCol * 0.35, 0.65);
          totalEmissiveRadiance += goldRim * smoothstep(0.45, 0.88, rimMask) * max(0.3, uEmissiveIntensity * 1.25);
        #elif BOTANY_TONAL_MODE == 26
          vec3 np = vBotanyWorldPos * (3.6 * max(0.3, uPatternScale));
          np += 0.42 * sin(np.yzx * 2.1 + uTime * 0.35);
          vec3 nCell = botanyVoronoiCell(np);
          float filament = 1.0 - smoothstep(0.02, 0.14, nCell.y);
          float coreGlow = pow(ndotv, 1.4) * (0.5 + 0.5 * botanyNoise3(np * 1.8));
          float pulse = 0.8 + 0.2 * sin(uTime * 2.2 - vBotanyWorldPos.y * 2.5);
          vec3 shellCol = mix(uMainColor, uTipColor, fresnel * 0.75);
          vec3 nebCol = mix(uFlowerColor, uAccentColor, filament);
          float lScale = 0.4 + length(reflectedLight.directDiffuse) * 0.72;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, shellCol * lScale, 0.78);
          totalEmissiveRadiance += (nebCol * (filament * 0.9 + coreGlow * 0.65) + uTipColor * fresnel * 0.45) * max(0.4, uEmissiveIntensity * 1.35) * pulse;
        #elif BOTANY_TONAL_MODE == 27
          vec3 baseHue = uMultiColorActive > 0.5 ? diffuseColor.rgb : mix(diffuseColor.rgb, uMainColor, 0.25);
          float rimGlass = pow(1.0 - ndotv, 2.0);
          float backGlow = pow(ndotv, 1.25) * 0.42;
          vec3 prismShift = mix(baseHue, mix(uTipColor, uAccentColor, fresnel), uMultiColorActive > 0.5 ? 0.16 : 0.35);
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, baseHue * 0.72, 0.22);
          reflectedLight.indirectDiffuse += prismShift * (0.28 + backGlow);
          reflectedLight.directSpecular += mix(vec3(1.0), prismShift, 0.45) * (rimGlass * 0.75 + 0.18);
          totalEmissiveRadiance += prismShift * (rimGlass * 0.38 + backGlow * 0.25) * max(0.28, uEmissiveIntensity + uTranslucency * 0.45);
        #elif BOTANY_TONAL_MODE == 28
          vec3 capHue = diffuseColor.rgb;
          float thicknessDenom = max(0.35, uSubsurfaceThickness);
          float thinEdge = clamp(pow(1.0 - ndotv, 1.45) / thicknessDenom, 0.0, 1.2);
          float radialGill = 0.5 + 0.5 * sin(atan(vBotanyWorldPos.z, vBotanyWorldPos.x) * 24.0);
          float innerTransmission = clamp((0.35 + pow(ndotv, 1.3) * 0.55) / thicknessDenom, 0.0, 1.0);
          vec3 glowTone = mix(capHue, mix(capHue, vec3(1.0), 0.32), thinEdge * 0.55 + radialGill * 0.12);
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, capHue * (0.55 + length(reflectedLight.directDiffuse) * 0.65), 0.32);
          reflectedLight.indirectDiffuse += glowTone * (0.34 + thinEdge * 0.52 + innerTransmission * 0.22);
          totalEmissiveRadiance += glowTone * (0.16 + thinEdge * 0.68 + radialGill * 0.08) * max(0.35, uEmissiveIntensity + uTranslucency * 0.5);
        #endif
        #endif

        // Global Subsurface Scattering & Backlit Translucency (works with ANY tonal shader when translucency > 0)
        #if BOTANY_IS_FOLIAGE == 1
        if (uTranslucency > 0.02) {
          float sssScale = uTranslucency / max(0.35, uSubsurfaceThickness);
          float edgeRim = pow(1.0 - ndotv, 1.65);
          float coreTransmit = pow(ndotv, 1.15);
          vec3 scatterHue = uMultiColorActive > 0.5 ? diffuseColor.rgb : mix(diffuseColor.rgb, uTipColor, 0.28);
          reflectedLight.indirectDiffuse += scatterHue * sssScale * (0.26 * coreTransmit + 0.38 * edgeRim);
          totalEmissiveRadiance += scatterHue * sssScale * (0.12 + 0.34 * edgeRim) * max(0.22, uEmissiveIntensity * 0.65);
        }
        #endif
        `
      );
    }
  };
  material.needsUpdate = true;
}
