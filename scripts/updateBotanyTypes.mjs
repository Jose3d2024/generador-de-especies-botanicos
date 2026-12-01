import fs from 'node:fs';

const p = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/types/botany.ts';
let code = fs.readFileSync(p, 'utf-8');
code = code.replace(
  "export type ViewportShadingMode = 'lit' | 'wireframe' | 'normals' | 'clay' | 'xray_canopy';",
  "export type ViewportShadingMode = 'lit' | 'wireframe' | 'normals' | 'clay' | 'xray_canopy' | 'scribed' | 'ao' | 'albedo' | 'subsurface';"
);
fs.writeFileSync(p, code, 'utf-8');
console.log('TYPES_UPDATED_OK');
