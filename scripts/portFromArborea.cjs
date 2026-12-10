const fs = require('fs');
const root = 'C:/Users/josei/antigravity/generador de especies botanicos/';

function patch(relPath, edits) {
  const fullPath = root + relPath;
  let c = fs.readFileSync(fullPath, 'utf8');
  const crlf = c.includes('\r\n');
  c = c.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    if (!c.includes(a)) {
      console.error('NOT FOUND in', relPath, ':\n', a.slice(0, 120));
      process.exit(1);
    }
    c = c.replace(a, b);
  }
  if (crlf) c = c.replace(/\n/g, '\r\n');
  fs.writeFileSync(fullPath, c, 'utf8');
  console.log('Patched', relPath);
}

// 1. package.json
const pkgPath = root + 'package.json';
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
if (!pkg.scripts['catalog:export']) {
  pkg.scripts['catalog:export'] = 'tsx scripts/exportPartsCatalog.ts';
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  console.log('Patched package.json');
}

// 2. server.ts
const serverContent = fs.readFileSync(root + 'server.ts', 'utf8');
if (!serverContent.includes('/api/catalog/manifest')) {
  patch('server.ts', [[
    `  app.get('/api/health', (_req: Request, res: Response) => {\n    res.json({ ok: true, service: 'arborea-studio-pro' });\n  });`,
    `  app.get('/api/health', (_req: Request, res: Response) => {\n    res.json({ ok: true, service: 'arborea-studio-pro' });\n  });

  // ---------------------------------------------------------------------------
  // Parts Library catalog: manifest + 4-angle render sheets
  // ---------------------------------------------------------------------------
  const partsLibraryDir = path.join(currentDir, 'docs', 'parts-library');
  const partsManifestPath = path.join(partsLibraryDir, 'parts_manifest.json');
  const partsRendersDir = path.join(partsLibraryDir, 'renders');

  app.get('/api/catalog/manifest', (_req: Request, res: Response) => {
    try {
      if (!fs.existsSync(partsManifestPath)) {
        return res.status(404).json({
          error: 'No existe docs/parts-library/parts_manifest.json.',
          hint: 'Ejecuta: npm.cmd run catalog:export',
        });
      }
      res.type('application/json').send(fs.readFileSync(partsManifestPath, 'utf8'));
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'No se pudo leer el manifiesto.',
      });
    }
  });

  app.post('/api/catalog/save-render', (req: Request, res: Response) => {
    const { filename, dataUrl } = (req.body || {}) as {
      filename?: unknown;
      dataUrl?: unknown;
    };

    if (
      typeof filename !== 'string' ||
      !/^[a-z0-9][a-z0-9_-]*\\.png$/i.test(filename)
    ) {
      return res.status(400).json({
        error: 'filename inválido. Debe ser "<categoria>_<id>.png" sin rutas.',
      });
    }
    if (
      typeof dataUrl !== 'string' ||
      !dataUrl.startsWith('data:image/png;base64,')
    ) {
      return res.status(400).json({ error: 'dataUrl debe ser un PNG base64.' });
    }

    const base64 = dataUrl.slice('data:image/png;base64,'.length);
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length < 1000) {
      return res.status(400).json({ error: 'El PNG recibido está vacío o corrupto.' });
    }
    if (buffer.length > 12 * 1024 * 1024) {
      return res.status(413).json({ error: 'El PNG supera el límite de 12 MB.' });
    }

    try {
      fs.mkdirSync(partsRendersDir, { recursive: true });
      const target = path.join(partsRendersDir, filename);
      fs.writeFileSync(target, buffer);
      res.json({
        ok: true,
        path: \`docs/parts-library/renders/\${filename}\`,
        bytes: buffer.length,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'No se pudo guardar el PNG.',
      });
    }
  });

  app.get('/api/catalog/renders', (_req: Request, res: Response) => {
    try {
      const files = fs.existsSync(partsRendersDir)
        ? fs
            .readdirSync(partsRendersDir)
            .filter((file) => file.toLowerCase().endsWith('.png'))
            .sort()
        : [];
      res.json({ count: files.length, files });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'No se pudo listar renders.',
      });
    }
  });`
  ]]);
}

// 3. src/engine/tree/botanicalMaterials.ts
const bmContent = fs.readFileSync(root + 'src/engine/tree/botanicalMaterials.ts', 'utf8');
if (!bmContent.includes('applySpeciesRealPBRToMaterial')) {
  patch('src/engine/tree/botanicalMaterials.ts', [
    [
      `import {\n  attachBotanicalShader,\n} from './botanicalShader';`,
      `import {\n  attachBotanicalShader,\n} from './botanicalShader';\nimport { applySpeciesRealPBRToMaterial } from '../pbrTextureLoader';`
    ],
    [
      `  attachBotanicalShader(barkMat, barkParams, windUniform, false, barkGpuDispScale);\n  attachBotanicalShader(folMat, p, windUniform, true);\n\n  return { barkMaterial: barkMat, foliageMaterial: folMat };`,
      `  attachBotanicalShader(barkMat, barkParams, windUniform, false, barkGpuDispScale);\n  attachBotanicalShader(folMat, p, windUniform, true);\n\n  // Integración PBR real: cargar mapas fotográficos descargados (WebP) si useRealTextures !== false\n  // Si el usuario aplicó explícitamente una textura personalizada o especie real desde Shader Studio\n  // (custom_photo_*), respetar esa textura sin sobrescribirla con el presetId original.\n  const targetSpeciesId = p.id || p.presetId;\n  const isCustomPhotoBark = String(p.barkType || '').startsWith('custom_photo_');\n  if (targetSpeciesId && p.useRealTextures !== false) {\n    if (!isCustomPhotoBark) {\n      applySpeciesRealPBRToMaterial(barkMat, targetSpeciesId, 'bark', {\n        normalStrength: 2.8,\n        normalScale: 2.0,\n      });\n    }\n    if (p.customLeafAlphaMap && folMat instanceof THREE.MeshStandardMaterial) {\n      folMat.alphaTest = Math.max(folMat.alphaTest, 0.45);\n      applySpeciesRealPBRToMaterial(folMat, targetSpeciesId, 'foliage', {\n        normalStrength: 1.6,\n        normalScale: 1.2,\n      });\n    }\n  }\n\n  return { barkMaterial: barkMat, foliageMaterial: folMat };`
    ],
  ]);
}

// 4. src/hooks/useStudioState.tsx
const hookContent = fs.readFileSync(root + 'src/hooks/useStudioState.tsx', 'utf8');
const hookEdits = [];
if (!hookContent.includes("import { RenderViewMode } from '../engine/canopyAOBaker'")) {
  hookEdits.push([
    `import { useState, useRef, useCallback, useEffect } from 'react';`,
    `import { useState, useRef, useCallback, useEffect } from 'react';\nimport { RenderViewMode } from '../engine/canopyAOBaker';`
  ]);
}
if (!hookContent.includes('isOptimizerOpen')) {
  hookEdits.push([
    `  const [isCanvasBlank, setIsCanvasBlank] = useState<boolean>(false);`,
    `  const [isCanvasBlank, setIsCanvasBlank] = useState<boolean>(false);\n  const [isOptimizerOpen, setIsOptimizerOpen] = useState<boolean>(false);\n  const [renderViewMode, setRenderViewMode] = useState<RenderViewMode>('standard');`
  ]);
  hookEdits.push([
    `    isCanvasBlank,\n    setIsCanvasBlank,`,
    `    isCanvasBlank,\n    setIsCanvasBlank,\n    isOptimizerOpen,\n    setIsOptimizerOpen,\n    renderViewMode,\n    setRenderViewMode,`
  ]);
}
if (!hookContent.includes('touchesLimbShader')) {
  hookEdits.push([
    `        const cur = ensureSculptConfigForParams(prev);\n        return {\n          ...prev,\n          engine: 'custom_sculpt',\n          sculptTree: {\n            ...cur,\n            ...patch,\n          },\n          windDirectionDeg: patch.windDirectionDeg ?? prev.windDirectionDeg,\n        };`,
    `        const cur = ensureSculptConfigForParams(prev);\n        const nextSculpt: CustomSculptTreeConfig = {\n          ...cur,\n          ...patch,\n        };\n        const touchesLimbShader =\n          patch.trunkBarkType !== undefined ||\n          patch.rootBarkType !== undefined ||\n          patch.trunkColor !== undefined ||\n          patch.rootColor !== undefined ||\n          patch.trunkSecondaryColor !== undefined ||\n          patch.leaves?.tonalMode !== undefined ||\n          patch.leaves?.colorMain !== undefined ||\n          patch.leaves?.colorTip !== undefined;\n        if (touchesLimbShader && !patch.limbs && Array.isArray(nextSculpt.limbs)) {\n          nextSculpt.limbs = nextSculpt.limbs.map((l) => {\n            const isRoot = l.kind === 'root';\n            const nl: SculptLimbNode = { ...l };\n            if (isRoot) {\n              if (patch.rootBarkType !== undefined) nl.barkTypeOverride = patch.rootBarkType;\n              if (patch.rootColor !== undefined) nl.colorOverride = patch.rootColor;\n            } else {\n              if (patch.trunkBarkType !== undefined) nl.barkTypeOverride = patch.trunkBarkType;\n              if (patch.trunkColor !== undefined) nl.colorOverride = patch.trunkColor;\n            }\n            if (patch.trunkSecondaryColor !== undefined) nl.secondaryColorOverride = patch.trunkSecondaryColor;\n            if (patch.leaves?.tonalMode !== undefined) nl.leafTonalModeOverride = patch.leaves.tonalMode;\n            if (patch.leaves?.colorMain !== undefined) nl.leafColorMainOverride = patch.leaves.colorMain;\n            if (patch.leaves?.colorTip !== undefined) nl.leafColorTipOverride = patch.leaves.colorTip;\n            return nl;\n          });\n        }\n        return {\n          ...prev,\n          engine: 'custom_sculpt',\n          barkType: patch.trunkBarkType ?? prev.barkType,\n          colorTrunk: patch.trunkColor ?? prev.colorTrunk,\n          tonalMode: patch.leaves?.tonalMode ?? prev.tonalMode,\n          sculptTree: nextSculpt,\n          windDirectionDeg: patch.windDirectionDeg ?? prev.windDirectionDeg,\n        };`
  ]);
}
if (hookEdits.length > 0) {
  patch('src/hooks/useStudioState.tsx', hookEdits);
}
