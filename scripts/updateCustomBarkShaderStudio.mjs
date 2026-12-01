import fs from 'node:fs';

let content = fs.readFileSync('src/components/CustomBarkShaderStudio.tsx', 'utf8');

// 1. Reemplazar luz azul rimLight por luz de estudio neutra
content = content.replace(
  "const rimLight = new THREE.DirectionalLight('#38bdf8', 1.4);",
  "const rimLight = new THREE.DirectionalLight('#f8fafc', 0.85);"
);

// 2. Agregar estados customPbrSet y customPackMeta si no existen
if (!content.includes('customPbrSet')) {
  const stateHookTarget = "const [showPhotoPBRModal, setShowPhotoPBRModal] = useState(false);";
  const stateHookRepl = `const [showPhotoPBRModal, setShowPhotoPBRModal] = useState(false);
  const [customPbrSet, setCustomPbrSet] = useState<ProceduralTextureSet | null>(null);
  const [customPackMeta, setCustomPackMeta] = useState<{ id: string; name: string } | null>(null);`;
  content = content.replace(stateHookTarget, stateHookRepl);
}

// 3. Reemplazar el useEffect del material 3D
const oldUseEffectRegex = /\/\/ Update Live 3D Material whenever any PBR shader parameter changes[\s\S]*?mat\.needsUpdate = true;\s*\}, \[selectedBark, colorTrunk, colorSecondary, roughness, relief, patternScale, patternContrast, wetness, iridescence, emissive, hueShift\]\);/;

const newUseEffect = `// Update Live 3D Material whenever any PBR shader parameter changes
  useEffect(() => {
    if (!currentMaterialRef.current) return;
    const mat = currentMaterialRef.current;

    let activeTex = customPbrSet;
    if (!activeTex) {
      activeTex = getBarkTextures(selectedBark, 'high_1024', 4, colorTrunk, colorSecondary);
    }

    mat.color.setHex(0xffffff); // Mantener color base neutro
    mat.map = activeTex.map;
    mat.normalMap = activeTex.normalMap;
    mat.roughnessMap = activeTex.roughnessMap;
    mat.aoMap = activeTex.displacementMap || null;
    mat.aoMapIntensity = 1.0;

    const repeatY = previewMeshType === 'TRUNK' ? patternScale * 1.5 : patternScale;
    if (activeTex.map) {
      activeTex.map.repeat.set(patternScale, repeatY);
      activeTex.map.needsUpdate = true;
    }
    if (activeTex.normalMap) {
      activeTex.normalMap.repeat.set(patternScale, repeatY);
      activeTex.normalMap.needsUpdate = true;
      mat.normalScale.set(1.4 * relief, 1.4 * relief);
    }
    if (activeTex.roughnessMap) {
      activeTex.roughnessMap.repeat.set(patternScale, repeatY);
      activeTex.roughnessMap.needsUpdate = true;
    }
    if (activeTex.displacementMap) {
      activeTex.displacementMap.repeat.set(patternScale, repeatY);
      activeTex.displacementMap.needsUpdate = true;
    }

    mat.roughness = roughness;
    mat.metalness = iridescence > 0 ? iridescence * 0.4 : 0.02;

    if (emissive > 0) {
      mat.emissive = new THREE.Color(colorSecondary);
      mat.emissiveIntensity = emissive;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }

    mat.needsUpdate = true;
  }, [customPbrSet, selectedBark, colorTrunk, colorSecondary, roughness, relief, patternScale, patternContrast, wetness, iridescence, emissive, hueShift, previewMeshType]);`;

if (oldUseEffectRegex.test(content)) {
  content = content.replace(oldUseEffectRegex, newUseEffect);
  console.log('Replaced 3D material useEffect');
} else {
  console.log('oldUseEffectRegex did not match');
}

// 4. En handleApplyToWholeTree usar effectiveBark
const oldApplyTarget = `const handleApplyToWholeTree = () => {
    onUpdateParam('barkType', selectedBark);`;
const newApplyRepl = `const handleApplyToWholeTree = () => {
    const effectiveBark = customPackMeta ? (\`custom_photo_\${customPackMeta.id}\` as BarkType) : selectedBark;
    onUpdateParam('barkType', effectiveBark);`;

if (content.includes(oldApplyTarget)) {
  content = content.replace(oldApplyTarget, newApplyRepl);
  console.log('Updated handleApplyToWholeTree');
}

// 5. Al seleccionar un preset de la biblioteca de la izquierda, limpiar customPbrSet
const oldSelectPresetTarget = `onClick={() => setSelectedBark(bKey)}`;
const newSelectPresetRepl = `onClick={() => { setCustomPbrSet(null); setCustomPackMeta(null); setSelectedBark(bKey); }}`;
content = content.replaceAll(oldSelectPresetTarget, newSelectPresetRepl);

// 6. Al crear pack fotográfico, setear customPbrSet y customPackMeta
const oldPackCreationTarget = `registerCustomBarkTextures(customKey, pbrTexSet);

            // Actualizar material 3D en vivo en el visor de estudio`;

const newPackCreationRepl = `registerCustomBarkTextures(customKey, pbrTexSet, newCanvases);
            setCustomPbrSet(pbrTexSet);
            setCustomPackMeta({ id: pack.id, name: pack.name });
            setSelectedBark(customKey as any);

            // Actualizar material 3D en vivo en el visor de estudio`;

if (content.includes(oldPackCreationTarget)) {
  content = content.replace(oldPackCreationTarget, newPackCreationRepl);
  console.log('Updated onMaterialCreated in CustomBarkShaderStudio');
}

// 7. En el editor de mapas individuales PBRMapEditorModal onApply:
const oldEditorOnApplyTarget = `// Update live Three.js material with modified canvas texture
            if (currentMaterialRef.current) {
              const newTex = new THREE.CanvasTexture(updatedCanvas);
              newTex.colorSpace = THREE.SRGBColorSpace;
              newTex.wrapS = THREE.RepeatWrapping;
              newTex.wrapT = THREE.RepeatWrapping;
              newTex.repeat.set(patternScale, patternScale);

              if (activeEditingMap === 'albedo') currentMaterialRef.current.map = newTex;
              if (activeEditingMap === 'normal') currentMaterialRef.current.normalMap = newTex;
              if (activeEditingMap === 'roughness') currentMaterialRef.current.roughnessMap = newTex;
              currentMaterialRef.current.needsUpdate = true;
            }`;

const newEditorOnApplyRepl = `// Update live Three.js material with modified canvas texture
            const repeatY = previewMeshType === 'TRUNK' ? patternScale * 1.5 : patternScale;
            const newTex = new THREE.CanvasTexture(updatedCanvas);
            if (activeEditingMap === 'albedo') newTex.colorSpace = THREE.SRGBColorSpace;
            newTex.wrapS = THREE.RepeatWrapping;
            newTex.wrapT = THREE.RepeatWrapping;
            newTex.repeat.set(patternScale, repeatY);
            newTex.needsUpdate = true;

            if (currentMaterialRef.current) {
              if (activeEditingMap === 'albedo') currentMaterialRef.current.map = newTex;
              if (activeEditingMap === 'normal') currentMaterialRef.current.normalMap = newTex;
              if (activeEditingMap === 'roughness') currentMaterialRef.current.roughnessMap = newTex;
              if (activeEditingMap === 'displacement') currentMaterialRef.current.aoMap = newTex;
              currentMaterialRef.current.needsUpdate = true;
            }

            if (customPbrSet) {
              const updatedSet = { ...customPbrSet };
              if (activeEditingMap === 'albedo') updatedSet.map = newTex;
              if (activeEditingMap === 'normal') updatedSet.normalMap = newTex;
              if (activeEditingMap === 'roughness') updatedSet.roughnessMap = newTex;
              if (activeEditingMap === 'displacement') updatedSet.displacementMap = newTex;
              setCustomPbrSet(updatedSet);
              if (customPackMeta) {
                registerCustomBarkTextures(\`custom_photo_\${customPackMeta.id}\`, updatedSet, updated);
              }
            }`;

if (content.includes(oldEditorOnApplyTarget)) {
  content = content.replace(oldEditorOnApplyTarget, newEditorOnApplyRepl);
  console.log('Updated PBRMapEditorModal onApply');
}

fs.writeFileSync('src/components/CustomBarkShaderStudio.tsx', content, 'utf8');
console.log('CustomBarkShaderStudio.tsx updated successfully');
