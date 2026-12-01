const fs = require('fs');
const filePath = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/engine/proceduralTextures.ts';
let code = fs.readFileSync(filePath, 'utf8');

// 1. Update getBarkCanvases function
const oldGetBarkCanvases = /export function getBarkCanvases\([\s\S]*?^}/m;
const newGetBarkCanvases = `export function getBarkCanvases(
  barkType: BarkType,
  quality: TextureQuality = 'med_512',
  baseColorHex?: string,
  secondaryColorHex?: string
): BarkPBRCanvases {
  const pbrKey = \`bark_pbr_v7_\${barkType}_\${quality}\`;
  const paramKey = \`\${barkType}_\${quality}_\${baseColorHex || ''}_\${secondaryColorHex || ''}\`;
  if (customBarkCanvasesCache.has(paramKey)) {
    return customBarkCanvasesCache.get(paramKey)!;
  }
  if (customBarkCanvasesCache.has(pbrKey)) {
    return customBarkCanvasesCache.get(pbrKey)!;
  }
  if (customBarkCanvasesCache.has(barkType)) {
    return customBarkCanvasesCache.get(barkType)!;
  }
  // Force generation to populate customBarkCanvasesCache
  getBarkTextures(barkType, quality, 4, baseColorHex, secondaryColorHex);
  const found =
    customBarkCanvasesCache.get(paramKey) ||
    customBarkCanvasesCache.get(pbrKey) ||
    customBarkCanvasesCache.get(barkType);
  if (found) return found;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColorHex || '#785233';
  ctx.fillRect(0, 0, size, size);
  return {
    albedoCanvas: c,
    normalCanvas: c,
    roughnessCanvas: c,
    displacementCanvas: c,
  };
}`;

if (!oldGetBarkCanvases.test(code)) {
  console.error('oldGetBarkCanvases not found!');
  process.exit(1);
}
code = code.replace(oldGetBarkCanvases, newGetBarkCanvases);

// 2. Fix directCached check in getBarkTextures
const oldDirectCheck = 'const directCached = getCachedTextureSet(barkType);\r\n  if (directCached) return directCached;';
const oldDirectCheckLF = 'const directCached = getCachedTextureSet(barkType);\n  if (directCached) return directCached;';
const newDirectCheck = 'const directCached = getCachedTextureSet(barkType);\r\n  if (directCached && (customBarkCanvasesCache.has(barkType) || customBarkCanvasesCache.has(`bark_pbr_v7_${barkType}_${quality}`))) return directCached;';

if (code.includes(oldDirectCheck)) {
  code = code.replace(oldDirectCheck, newDirectCheck);
} else if (code.includes(oldDirectCheckLF)) {
  code = code.replace(oldDirectCheckLF, newDirectCheck);
} else {
  console.warn('oldDirectCheck check skipped or already updated');
}

// 3. Ensure paramKey is also stored in customBarkCanvasesCache at the end of getBarkTextures
const oldSaveCanvases = 'customBarkCanvasesCache.set(barkType, canvasesObj);\r\n  customBarkCanvasesCache.set(key, canvasesObj);';
const oldSaveCanvasesLF = 'customBarkCanvasesCache.set(barkType, canvasesObj);\n  customBarkCanvasesCache.set(key, canvasesObj);';
const newSaveCanvases = `const paramKey = \`\${barkType}_\${quality}_\${baseColorHex || ''}_\${secondaryColorHex || ''}\`;\r\n  customBarkCanvasesCache.set(barkType, canvasesObj);\r\n  customBarkCanvasesCache.set(key, canvasesObj);\r\n  customBarkCanvasesCache.set(paramKey, canvasesObj);`;

if (code.includes(oldSaveCanvases)) {
  code = code.replace(oldSaveCanvases, newSaveCanvases);
} else if (code.includes(oldSaveCanvasesLF)) {
  code = code.replace(oldSaveCanvasesLF, newSaveCanvases);
} else {
  console.warn('oldSaveCanvases not matched, checking if already has paramKey');
}

fs.writeFileSync(filePath, code, 'utf8');
console.log('SUCCESS: proceduralTextures canvases cache updated!');
