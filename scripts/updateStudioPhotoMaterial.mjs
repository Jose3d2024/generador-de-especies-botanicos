import fs from 'node:fs';

const p = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/components/CustomBarkShaderStudio.tsx';
let code = fs.readFileSync(p, 'utf-8');

// Buscamos dentro de onMaterialCreated
const targetSnippet = `            // Actualizar material 3D en vivo
            if (currentMaterialRef.current) {
              const makeTex = (c: HTMLCanvasElement, srgb = false) => {
                const t = new THREE.CanvasTexture(c);
                if (srgb) t.colorSpace = THREE.SRGBColorSpace;
                t.wrapS = THREE.RepeatWrapping;
                t.wrapT = THREE.RepeatWrapping;
                t.repeat.set(patternScale, patternScale);
                return t;
              };

              currentMaterialRef.current.map = makeTex(albC, true);
              currentMaterialRef.current.normalMap = makeTex(normC);
              currentMaterialRef.current.roughnessMap = makeTex(roughC);
              currentMaterialRef.current.aoMap = makeTex(aoC);
              currentMaterialRef.current.needsUpdate = true;
            }`;

const replacementSnippet = `            // Registrar texturas en el registro global para que el árbol las use
            const customKey = \`custom_photo_\${pack.id}\`;
            const makeTex = (c: HTMLCanvasElement, srgb = false) => {
              const t = new THREE.CanvasTexture(c);
              if (srgb) t.colorSpace = THREE.SRGBColorSpace;
              t.wrapS = THREE.RepeatWrapping;
              t.wrapT = THREE.RepeatWrapping;
              t.repeat.set(patternScale, patternScale);
              t.needsUpdate = true;
              return t;
            };

            const pbrTexSet: ProceduralTextureSet = {
              map: makeTex(albC, true),
              normalMap: makeTex(normC),
              roughnessMap: makeTex(roughC),
              displacementMap: makeTex(aoC),
            };

            registerCustomBarkTextures(customKey, pbrTexSet);

            // Actualizar material 3D en vivo en el visor de estudio
            if (currentMaterialRef.current) {
              currentMaterialRef.current.color.setHex(0xffffff); // Neutralizar color base para ver la foto real pura
              currentMaterialRef.current.map = pbrTexSet.map;
              currentMaterialRef.current.normalMap = pbrTexSet.normalMap;
              currentMaterialRef.current.normalScale.set(1.4 * relief, 1.4 * relief);
              currentMaterialRef.current.roughnessMap = pbrTexSet.roughnessMap;
              currentMaterialRef.current.roughness = 0.9;
              currentMaterialRef.current.aoMap = pbrTexSet.displacementMap || null;
              currentMaterialRef.current.aoMapIntensity = 1.0;
              currentMaterialRef.current.needsUpdate = true;
            }`;

if (code.includes(targetSnippet)) {
  code = code.replace(targetSnippet, replacementSnippet);
  fs.writeFileSync(p, code, 'utf-8');
  console.log('CUSTOM_BARK_STUDIO_PHOTO_UPDATED');
} else {
  console.log('TARGET_SNIPPET_NOT_FOUND');
}
