const fs = require('fs');
const filePath = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/components/TreeViewport.tsx';
let code = fs.readFileSync(filePath, 'utf8');

// 1. Add imports
const oldImport = "  LocalDetailZone,\r\n} from '../types/botany';";
const oldImportLF = "  LocalDetailZone,\n} from '../types/botany';";
const newImport = `  LocalDetailZone,
  StudioLightingConfig,
  STUDIO_LIGHTING_PRESETS,
} from '../types/botany';`;

if (code.includes(oldImport)) {
  code = code.replace(oldImport, newImport);
} else if (code.includes(oldImportLF)) {
  code = code.replace(oldImportLF, newImport);
} else {
  console.error('Failed to patch imports in TreeViewport.tsx');
  process.exit(1);
}

// 2. Add createProceduralBotanicalEnvironment helper function right before TreeViewport component
const compStart = 'export const TreeViewport = forwardRef<TreeViewportHandle, TreeViewportProps>(';
const envHelper = `export function createProceduralBotanicalEnvironment(
  renderer: THREE.WebGLRenderer,
  skyHex = '#9ec5e8',
  groundHex = '#5c6642',
  sunHex = '#fff3db'
): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const skyUpper = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: skyHex, side: THREE.BackSide })
  );
  const groundLower = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: groundHex, side: THREE.BackSide })
  );
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(4.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: sunHex })
  );
  sunDisc.position.set(30, 34, 30);

  envScene.add(skyUpper);
  envScene.add(groundLower);
  envScene.add(sunDisc);

  const renderTarget = pmremGenerator.fromScene(envScene, 0.04);

  skyUpper.geometry.dispose();
  (skyUpper.material as THREE.Material).dispose();
  groundLower.geometry.dispose();
  (groundLower.material as THREE.Material).dispose();
  sunDisc.geometry.dispose();
  (sunDisc.material as THREE.Material).dispose();
  pmremGenerator.dispose();

  return renderTarget.texture;
}

`;

code = code.replace(compStart, envHelper + compStart);

// 3. Add lastEnvPresetRef right below defaultRoomEnvTexRef
const oldEnvRef = 'const defaultRoomEnvTexRef = useRef<THREE.Texture | null>(null);';
const newEnvRef = `const defaultRoomEnvTexRef = useRef<THREE.Texture | null>(null);
    const lastEnvPresetRef = useRef<string>('');`;
code = code.replace(oldEnvRef, newEnvRef);

// 4. Update initial renderer & environment setup
const oldInitEnv = /const pmremGenerator = new THREE\.PMREMGenerator\(renderer\);[\s\S]*?pmremGenerator\.dispose\(\);/;
const newInitEnv = `const defaultProceduralEnvTex = createProceduralBotanicalEnvironment(
        renderer,
        '#9ec5e8',
        '#5c6642',
        '#fff3db'
      );
      scene.environment = defaultProceduralEnvTex;
      scene.environmentIntensity = 0.95;
      defaultRoomEnvTexRef.current = defaultProceduralEnvTex;
      lastEnvPresetRef.current = 'studio_day';`;

code = code.replace(oldInitEnv, newInitEnv);

// 5. Update initial lights in mount effect
const oldInitLights = /\/\/ High-Contrast Botanical Directional Sun \+ Balanced Studio Fill Lighting[\s\S]*?rimLightRef\.current = rimLight;/;
const newInitLights = `// 3-Point Botanical Lighting: Bounce Fill + Warm Sun + Translucency Rim
      const hemiLight = new THREE.HemisphereLight('#cfe6ff', '#6e6448', 1.15);
      scene.add(hemiLight);
      hemiLightRef.current = hemiLight;

      const dirLight = new THREE.DirectionalLight('#fff3db', 2.4);
      dirLight.position.set(9, 14, 10);
      dirLight.target.position.set(0, 1.0, 0);
      scene.add(dirLight.target);
      dirLight.castShadow = qualityRef.current.shadowsEnabled ?? true;
      dirLight.shadow.mapSize.set(2048, 2048);
      dirLight.shadow.camera.left = -9.5;
      dirLight.shadow.camera.right = 9.5;
      dirLight.shadow.camera.top = 11.5;
      dirLight.shadow.camera.bottom = -9.5;
      dirLight.shadow.camera.near = 0.5;
      dirLight.shadow.camera.far = 48;
      dirLight.shadow.bias = -0.0004;
      dirLight.shadow.normalBias = 0.03;
      dirLight.shadow.radius = 2.0;
      dirLight.shadow.intensity = qualityRef.current.shadowIntensity ?? 0.88;
      scene.add(dirLight);
      dirLightRef.current = dirLight;

      const rimLight = new THREE.DirectionalLight('#b8dcff', 0.75);
      rimLight.position.set(-9, 10, -10);
      scene.add(rimLight);
      rimLightRef.current = rimLight;`;

code = code.replace(oldInitLights, newInitLights);

// 6. Update Effect A lighting application
const oldEffectAElse = /} else \{\s*const bgHex = quality\.backgroundColor \|\| '#0c131d';[\s\S]*?dirLightRef\.current\.intensity = shadowsOn \? 3\.6 : 2\.65;\s*\}\s*\}/;
const newEffectAElse = `} else {
        const bgHex = quality.backgroundColor || '#0c131d';
        const bgCol = new THREE.Color(bgHex);
        scene.background = bgCol;
        scene.backgroundBlurriness = 0;
        scene.backgroundIntensity = 1.0;
        scene.environmentIntensity = shadowsOn ? 0.85 : 1.10;
        scene.backgroundRotation.set(0, 0, 0);
        scene.environmentRotation.set(0, 0, 0);

        const cfg = quality.lightingConfig;
        const presetKey = cfg?.preset || 'studio_day';
        const presetInfo = STUDIO_LIGHTING_PRESETS[presetKey] || STUDIO_LIGHTING_PRESETS.studio_day;
        const sunIntensity = cfg?.sunIntensity ?? 2.4;
        const fillBounce = cfg?.fillBounceIntensity ?? 1.15;
        const exposure = cfg?.exposure ?? 1.15;

        // Regenerar entorno procedural si cambia el preset lumínico
        if (renderer && (!defaultRoomEnvTexRef.current || lastEnvPresetRef.current !== presetKey)) {
          defaultRoomEnvTexRef.current?.dispose();
          const newEnv = createProceduralBotanicalEnvironment(
            renderer,
            presetInfo.skyHex,
            presetInfo.groundHex,
            presetInfo.sunHex
          );
          defaultRoomEnvTexRef.current = newEnv;
          lastEnvPresetRef.current = presetKey;
        }
        if (defaultRoomEnvTexRef.current) {
          scene.environment = defaultRoomEnvTexRef.current;
        }
        if (renderer) {
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = exposure;
        }
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(bgCol);
          scene.fog.density = presetKey === 'misty_forest' ? 0.024 : 0.014;
        }
        if (hemiLightRef.current) {
          hemiLightRef.current.color.set(presetInfo.skyHex);
          hemiLightRef.current.groundColor.set(presetInfo.groundHex);
          hemiLightRef.current.intensity = fillBounce;
        }
        if (dirLightRef.current) {
          dirLightRef.current.color.set(presetInfo.sunHex);
          dirLightRef.current.intensity = sunIntensity;
          dirLightRef.current.shadow.bias = -0.0004;
          dirLightRef.current.shadow.normalBias = 0.03;
        }
        if (rimLightRef.current) {
          rimLightRef.current.color.set(presetInfo.rimHex);
          rimLightRef.current.intensity = 0.75 * (sunIntensity / 2.4);
        }
      }`;

code = code.replace(oldEffectAElse, newEffectAElse);

// 7. Update sun and rim light positions in Effect A
const oldSunCalc = /const elevRad = THREE\.MathUtils\.degToRad\(params\.sunElevation\);[\s\S]*?dl\.shadow\.needsUpdate = true;\s*\}/;
const newSunCalc = `const cfgL = quality.lightingConfig;
      const sunElev = cfgL?.sunElevationDeg ?? params.sunElevation ?? 48;
      const sunAzim = cfgL?.sunAzimuthDeg ?? params.sunAzimuth ?? 42;
      const elevRad = THREE.MathUtils.degToRad(sunElev);
      const azimRad = THREE.MathUtils.degToRad(sunAzim);
      const lightDist = 18;
      const sunX = Math.cos(elevRad) * Math.sin(azimRad);
      const sunY = Math.max(0.12, Math.sin(elevRad));
      const sunZ = Math.cos(elevRad) * Math.cos(azimRad);

      if (dirLightRef.current) {
        const dl = dirLightRef.current;
        dl.castShadow = shadowsOn;
        dl.shadow.intensity = shIntensity;
        const targetY = Math.max(1.0, (params.height || 5.0) * 0.45);
        dl.target.position.set(0, targetY, 0);
        dl.position.set(sunX * lightDist, sunY * lightDist + targetY * 0.35, sunZ * lightDist);
        dl.target.updateMatrixWorld();
        dl.shadow.camera.updateProjectionMatrix();
        dl.shadow.needsUpdate = true;
      }

      if (rimLightRef.current) {
        const rl = rimLightRef.current;
        const targetY = Math.max(1.0, (params.height || 5.0) * 0.45);
        rl.position.set(-sunX * lightDist, sunY * lightDist * 0.75 + targetY * 0.35, -sunZ * lightDist);
      }`;

code = code.replace(oldSunCalc, newSunCalc);

// 8. Add quality.lightingConfig to dependency array
const oldDeps = `      quality.autoRotate,
      params.sunElevation,
      params.sunAzimuth,`;
const newDeps = `      quality.autoRotate,
      quality.lightingConfig,
      params.sunElevation,
      params.sunAzimuth,`;

code = code.replace(oldDeps, newDeps);

fs.writeFileSync(filePath, code, 'utf8');
console.log('SUCCESS: TreeViewport.tsx updated with procedural environment and 3-point botanical lights!');
