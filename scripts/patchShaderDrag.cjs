const fs = require('fs');
const base = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/';
function patch(file, edits) {
  let c = fs.readFileSync(base + file, 'utf8');
  const crlf = c.includes('\r\n');
  c = c.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    if (!c.includes(a)) { console.error('NOT FOUND in', file, ':', a.slice(0, 70)); process.exit(1); }
    c = c.replace(a, b);
  }
  if (crlf) c = c.replace(/\n/g, '\r\n');
  fs.writeFileSync(base + file, c);
}

patch('components/SculptTreeDesignerPanel.tsx', [
  [`                        onClick={() =>
                          onUpdateConfig({
                            trunkBarkType: bk,
                            rootBarkType: bk,
                          })
                        }
                        title={BARK_TYPE_META[bk]?.label || bk}`,
   `                        onClick={() =>
                          onUpdateConfig({
                            trunkBarkType: bk,
                            rootBarkType: bk,
                          })
                        }
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-arborea-shader', JSON.stringify({ kind: 'bark', value: bk }));
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        title={(BARK_TYPE_META[bk]?.label || bk) + ' — clic o arrastra al árbol 3D'}`],
  [`                        title={\`\${meta.label}: \${meta.description}\`}
                        className={\`flex flex-col items-center p-1 rounded border text-center cursor-pointer transition-all \${`,
   `                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-arborea-shader', JSON.stringify({ kind: 'tonal', value: tm }));
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        title={\`\${meta.label}: \${meta.description}\`}
                        className={\`flex flex-col items-center p-1 rounded border text-center cursor-pointer transition-all \${`],
]);

patch('App.tsx', [
  [`<div ref={workspaceContainerRef} className="flex-1 flex overflow-hidden relative">`,
   `<div
        ref={workspaceContainerRef}
        className="flex-1 flex overflow-hidden relative"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-arborea-shader')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={(e) => {
          const raw = e.dataTransfer.getData('application/x-arborea-shader');
          if (!raw) return;
          e.preventDefault();
          try {
            const d = JSON.parse(raw) as { kind: 'bark' | 'tonal'; value: string };
            if (d.kind === 'bark') {
              handleUpdateSculptConfig({ trunkBarkType: d.value as BarkType, rootBarkType: d.value as BarkType });
              showTempNotice('Corteza aplicada al árbol');
            } else if (d.kind === 'tonal') {
              const cur = ensureSculptConfigForParams(params);
              handleUpdateSculptConfig({ leaves: { ...cur.leaves, tonalMode: d.value as TonalShaderMode } });
              showTempNotice('Shader de hojas aplicado');
            }
          } catch {
            /* ignore malformed drop */
          }
        }}
      >`],
]);
console.log('ok');
