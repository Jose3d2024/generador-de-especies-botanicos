import fs from 'fs';
let code = fs.readFileSync('src/components/TreeViewport.tsx', 'utf8');

// 1. Add renderViewModeRef
const targetEff = `  useEffect(() => {
    if (treeGroupRef.current) {
      applyRenderViewMode(treeGroupRef.current, renderViewMode);
      needsRenderRef.current = true;
    }
  }, [renderViewMode]);`;

const replEff = `  const renderViewModeRef = useRef<RenderViewMode>(renderViewMode);
  renderViewModeRef.current = renderViewMode;

  useEffect(() => {
    renderViewModeRef.current = renderViewMode;
    if (treeGroupRef.current) {
      applyRenderViewMode(treeGroupRef.current, renderViewMode);
      needsRenderRef.current = true;
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    }
  }, [renderViewMode]);`;

const targetEffCRLF = targetEff.replace(/\n/g, '\r\n');
const replEffCRLF = replEff.replace(/\n/g, '\r\n');

if (code.includes(targetEffCRLF)) {
  code = code.replace(targetEffCRLF, replEffCRLF);
} else if (code.includes(targetEff)) {
  code = code.replace(targetEff, replEff);
}

// 2. In setRenderViewMode:
const targetHandle = `      setRenderViewMode: (mode: RenderViewMode) => {
        if (!treeGroupRef.current) return;
        applyRenderViewMode(treeGroupRef.current, mode);
        needsRenderRef.current = true;
      },`;

const replHandle = `      setRenderViewMode: (mode: RenderViewMode) => {
        renderViewModeRef.current = mode;
        if (!treeGroupRef.current) return;
        applyRenderViewMode(treeGroupRef.current, mode);
        needsRenderRef.current = true;
        if (rendererRef.current && sceneRef.current && cameraRef.current) {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
      },`;

const targetHandleCRLF = targetHandle.replace(/\n/g, '\r\n');
const replHandleCRLF = replHandle.replace(/\n/g, '\r\n');

if (code.includes(targetHandleCRLF)) {
  code = code.replace(targetHandleCRLF, replHandleCRLF);
} else if (code.includes(targetHandle)) {
  code = code.replace(targetHandle, replHandle);
}

// 3. In rebuildTree: use renderViewModeRef.current
code = code.replace(
  `if (renderViewMode && renderViewMode !== 'standard') { applyRenderViewMode(group, renderViewMode); }`,
  `if (renderViewModeRef.current && renderViewModeRef.current !== 'standard') { applyRenderViewMode(group, renderViewModeRef.current); }`
);

// 4. Remove quality.viewportMode from Effect A dependencies so changing shading mode doesn't freeze or rebuild entire geometry tree
code = code.replace(
  `      quality.textureQuality,\n      quality.viewportMode,\n      quality.showDimensions,`,
  `      quality.textureQuality,\n      quality.showDimensions,`
);
code = code.replace(
  `      quality.textureQuality,\r\n      quality.viewportMode,\r\n      quality.showDimensions,`,
  `      quality.textureQuality,\r\n      quality.showDimensions,`
);

fs.writeFileSync('src/components/TreeViewport.tsx', code, 'utf8');
console.log('TreeViewport.tsx successfully patched for instant render modes!');
