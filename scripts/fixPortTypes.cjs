const fs = require('fs');
const root = 'C:/Users/josei/antigravity/generador de especies botanicos/';

function patch(relPath, edits) {
  const fullPath = root + relPath;
  let c = fs.readFileSync(fullPath, 'utf8');
  const crlf = c.includes('\r\n');
  c = c.replace(/\r\n/g, '\n');
  for (const [a, b] of edits) {
    if (!c.includes(a)) {
      console.error('NOT FOUND in', relPath, ':\n', a.slice(0, 140));
      process.exit(1);
    }
    c = c.replace(a, b);
  }
  if (crlf) c = c.replace(/\n/g, '\r\n');
  fs.writeFileSync(fullPath, c, 'utf8');
  console.log('Patched', relPath);
}

// 1. useStudioState.tsx
patch('src/hooks/useStudioState.tsx', [
  [
    `} from 'react';`,
    `} from 'react';\nimport { RenderViewMode } from '../engine/canopyAOBaker';`
  ],
  [
    `  const [isCanvasBlank, setIsCanvasBlank] = useState<boolean>(false);`,
    `  const [isCanvasBlank, setIsCanvasBlank] = useState<boolean>(false);\n  const [isOptimizerOpen, setIsOptimizerOpen] = useState<boolean>(false);\n  const [renderViewMode, setRenderViewMode] = useState<RenderViewMode>('standard');`
  ],
  [
    `    isCanvasBlank,\n    setIsCanvasBlank,`,
    `    isCanvasBlank,\n    setIsCanvasBlank,\n    isOptimizerOpen,\n    setIsOptimizerOpen,\n    renderViewMode,\n    setRenderViewMode,`
  ],
  [
    `        const cur = ensureSculptConfigForParams(prev);\n        return {\n          ...prev,\n          engine: 'custom_sculpt',\n          sculptTree: {\n            ...cur,\n            ...patch,\n          },\n          windDirectionDeg: patch.windDirectionDeg ?? prev.windDirectionDeg,\n        };`,
    `        const cur = ensureSculptConfigForParams(prev);\n        const nextSculpt: CustomSculptTreeConfig = {\n          ...cur,\n          ...patch,\n        };\n        const touchesLimbShader =\n          patch.trunkBarkType !== undefined ||\n          patch.rootBarkType !== undefined ||\n          patch.trunkColor !== undefined ||\n          patch.rootColor !== undefined ||\n          patch.trunkSecondaryColor !== undefined ||\n          patch.leaves?.tonalMode !== undefined ||\n          patch.leaves?.colorMain !== undefined ||\n          patch.leaves?.colorTip !== undefined;\n        if (touchesLimbShader && !patch.limbs && Array.isArray(nextSculpt.limbs)) {\n          nextSculpt.limbs = nextSculpt.limbs.map((l) => {\n            const isRoot = l.kind === 'root';\n            const nl: SculptLimbNode = { ...l };\n            if (isRoot) {\n              if (patch.rootBarkType !== undefined) nl.barkTypeOverride = patch.rootBarkType;\n              if (patch.rootColor !== undefined) nl.colorOverride = patch.rootColor;\n            } else {\n              if (patch.trunkBarkType !== undefined) nl.barkTypeOverride = patch.trunkBarkType;\n              if (patch.trunkColor !== undefined) nl.colorOverride = patch.trunkColor;\n            }\n            if (patch.trunkSecondaryColor !== undefined) nl.secondaryColorOverride = patch.trunkSecondaryColor;\n            if (patch.leaves?.tonalMode !== undefined) nl.leafTonalModeOverride = patch.leaves.tonalMode;\n            if (patch.leaves?.colorMain !== undefined) nl.leafColorMainOverride = patch.leaves.colorMain;\n            if (patch.leaves?.colorTip !== undefined) nl.leafColorTipOverride = patch.leaves.colorTip;\n            return nl;\n          });\n        }\n        return {\n          ...prev,\n          engine: 'custom_sculpt',\n          barkType: patch.trunkBarkType ?? prev.barkType,\n          colorTrunk: patch.trunkColor ?? prev.colorTrunk,\n          tonalMode: patch.leaves?.tonalMode ?? prev.tonalMode,\n          sculptTree: nextSculpt,\n          windDirectionDeg: patch.windDirectionDeg ?? prev.windDirectionDeg,\n        };`
  ],
]);

// 2. App.tsx
patch('src/App.tsx', [
  [
    `      {isOptimizerOpen && (\n        <BotanicalOptimizerModal\n          isOpen={isOptimizerOpen}\n          onClose={() => setIsOptimizerOpen(false)}\n          currentStats={stats}\n          onOptimize={(opts) => {\n            const res = viewportRef.current?.optimizeCurrentMesh?.(opts) ?? null;\n            if (res) {\n              showTempNotice(\n                \`Malla optimizada: -\${res.reductionPercent}% triángulos (\${res.originalTriangles.toLocaleString()} → \${res.optimizedTriangles.toLocaleString()})\`\n              );\n            }\n            return res;\n          }}\n        />\n      )}`,
    `      {isOptimizerOpen && (\n        <BotanicalOptimizerModal\n          isOpen={isOptimizerOpen}\n          onClose={() => setIsOptimizerOpen(false)}\n          currentTris={stats.triangles}\n          currentVerts={stats.vertices}\n          onOptimize={async (opts) => {\n            const res = viewportRef.current?.optimizeTreeMesh?.(opts) ?? null;\n            if (res) {\n              showTempNotice(\n                \`Malla optimizada: -\${res.reductionPercent}% triángulos (\${res.originalTriangles.toLocaleString()} → \${res.optimizedTriangles.toLocaleString()})\`\n              );\n            }\n            return res;\n          }}\n        />\n      )}`
  ],
]);

// 3. src/engine/treeGenerator.ts
patch('src/engine/treeGenerator.ts', [
  [
    `    const weldedRoots = buildWeldedRootExtensions(\n      new THREE.Vector3(0, 0, 0),\n      agedBaseRadius,\n      synchronizedRootSpecs,\n      (pts, rStart, rEnd, isSubRoot) =>\n        buildRealisticWoodLimbTube(pts, {\n          rStart,\n          rEnd,\n          tubularSegs: isSubRoot ? 14 : 24,\n          radialSegs: isSubRoot ? 8 : Math.min(14, Math.max(12, rSegs)),\n          roughnessAmt: (p.barkRoughness ?? 0.8) * 0.45 * (1.0 + agingLevel * 0.65),\n          colBaseHex: colTrunk,\n          colSecondaryHex: colTrunk,\n          isTrunk: false,\n          hasParentCollar: true,\n          isRoot: true,\n          emitWeldMask: true,\n          rand,\n          barkType: p.barkType,\n        }),\n      rand,\n      rootThickMult,\n      agingLevel\n    );`,
    `    const isUltraLOD = q.polygonLod === 'ultra';\n    const isHighLOD = q.polygonLod === 'high';\n    const rootTubularSegs = isUltraLOD ? 18 : isHighLOD ? 13 : 9;\n    const rootRadialSegs = isUltraLOD ? 10 : isHighLOD ? 8 : 6;\n    const weldedRoots = buildWeldedRootExtensions(\n      new THREE.Vector3(0, 0, 0),\n      agedBaseRadius,\n      synchronizedRootSpecs,\n      (pts, tubeOpts) =>\n        buildRealisticWoodLimbTube(pts, {\n          ...tubeOpts,\n          emitWeldMask: true,\n          patternScale: p.patternScale,\n        }),\n      rand,\n      rootThickMult,\n      agingLevel,\n      rootTubularSegs,\n      rootRadialSegs,\n      {\n        colBaseHex: colTrunk,\n        colSecondaryHex: colTrunk,\n        roughnessAmt: (p.barkRoughness ?? 0.8) * 0.45 * (1.0 + agingLevel * 0.65),\n        barkType: p.barkType,\n      }\n    );`
  ],
]);

// 4. src/data/speciesMeta.ts (change strict Record<..., ...> to Partial or add missing keys)
const metaPath = root + 'src/data/speciesMeta.ts';
let metaContent = fs.readFileSync(metaPath, 'utf8');
const crlf = metaContent.includes('\r\n');
metaContent = metaContent.replace(/\r\n/g, '\n');

if (!metaContent.includes('ficus_elephant_bark:')) {
  metaContent = metaContent.replace(
    `export const BARK_TYPE_META: Record<BarkType, { label: string; group?: string }> = {`,
    `export const BARK_TYPE_META: Record<BarkType, { label: string; group?: string }> = {\n  ficus_elephant_bark: { label: 'Corteza de Ficus Elefante (Pliegues Lisos)', group: 'Monumentales & Ficus' },`
  );
}
if (!metaContent.includes('bennettitalean_branched_pillar:')) {
  metaContent = metaContent.replace(
    `export const STEM_STRUCTURE_META: Record<StemStructureType, { label: string }> = {`,
    `export const STEM_STRUCTURE_META: Record<StemStructureType, { label: string }> = {\n  colossal_tule_buttress_mega_trunk: { label: 'Mega-Tronco Acanalado Tipo Tule' },\n  monumental_ficus_macrophylla: { label: 'Ficus Centenario Monumental con Contrafuertes' },\n  bennettitalean_branched_pillar: { label: 'Pilar Ramificado Bennettitaleano (Mesozoico)' },\n  cycadeoidea_armored_barrel: { label: 'Barril Acorazado Cycadeoidea (Mesozoico)' },`
  );
}
if (!metaContent.includes('aquatic_kelp_shoal:')) {
  metaContent = metaContent.replace(
    `export const ECOSYSTEM_BASE_META: Record<`,
    `// patched missing aquatic bases\nexport const ECOSYSTEM_BASE_META: Record<`
  );
  metaContent = metaContent.replace(
    `  auto: {`,
    `  aquatic_kelp_shoal: { label: 'Banco de Algas Kelp', short: 'Kelp', description: 'Fondo marino rocoso con algas kelp.', swatchA: '#134e4a', swatchB: '#0f766e' },\n  aquatic_sand_ripples: { label: 'Arenas Marinas Onduladas', short: 'Arena Mar', description: 'Lecho arenoso marino con ondas de corriente.', swatchA: '#c2a878', swatchB: '#9a7b4f' },\n  aquatic_volcanic_reef: { label: 'Arrecife Volcánico Abisal', short: 'Volcán Mar', description: 'Basalto volcánico submarino con fauna bentónica.', swatchA: '#1f2937', swatchB: '#334155' },\n  auto: {`
  );
}

if (crlf) metaContent = metaContent.replace(/\n/g, '\r\n');
fs.writeFileSync(metaPath, metaContent, 'utf8');
console.log('Patched src/data/speciesMeta.ts');
