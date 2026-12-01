import fs from 'node:fs';

const p = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/App.tsx';
let code = fs.readFileSync(p, 'utf-8');

// Buscamos onClick en RENDER_VIEW_MODE_META en App.tsx
const oldClick = `                onClick={() => {
                  setRenderViewMode(mode);
                  showTempNotice(\`Modo de vista: \${meta.label}\`);
                }}`;

const newClick = `                onClick={() => {
                  setRenderViewMode(mode);
                  updateQuality('viewportMode', mode === 'standard' ? 'lit' : mode);
                  viewportRef.current?.setRenderViewMode?.(mode);
                  showTempNotice(\`Modo de vista: \${meta.label}\`);
                }}`;

if (code.includes(oldClick)) {
  code = code.replace(oldClick, newClick);
  fs.writeFileSync(p, code, 'utf-8');
  console.log('APP_ONCLICK_UPDATED_WITH_DOUBLE_ACTION');
} else {
  console.log('OLD_CLICK_NOT_FOUND');
}
