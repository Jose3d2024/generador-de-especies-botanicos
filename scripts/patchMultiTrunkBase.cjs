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

// 1. src/types/botany.ts
patch('src/types/botany.ts', [[
  `  trunkSplitHeight: number;`,
  `  trunkSplitHeight: number;\n  /** Número de troncos principales saliendo de una misma base/raíz común (1..5, ej. 2 = tronco gemelo en V) */\n  multiTrunkCount?: number;\n  /** Apertura angular de los troncos múltiples desde la base común (0.15..0.95) */\n  multiTrunkSpread?: number;`
]]);

// 2. src/engine/treeGenerator.ts
patch('src/engine/treeGenerator.ts', [
  [
    `    const agedBaseRadius = (p.radius || 0.28) * (1.0 + agingLevel * 0.90);\n    const agedRootCount = Math.min(10, rootCount + Math.round(agingLevel * 3));`,
    `    const multiTrunkCnt = Math.max(1, Math.min(5, Math.round(p.multiTrunkCount ?? 1)));\n    const multiBaseScale = 1.0 + Math.min(0.65, (multiTrunkCnt - 1) * 0.22);\n    const agedBaseRadius = (p.radius || 0.28) * (1.0 + agingLevel * 0.90) * multiBaseScale;\n    const agedRootCount = Math.min(12, rootCount + Math.round(agingLevel * 3) + (multiTrunkCnt > 1 ? Math.min(3, multiTrunkCnt) : 0));`
  ],
  [
    `    const stems = p.engine === 'shrub' ? Math.max(3, p.branchCount + 1) : 1;`,
    `    const multiTrunks = Math.max(1, Math.min(5, Math.round(p.multiTrunkCount ?? 1)));\n    const stems = p.engine === 'shrub' ? Math.max(3, p.branchCount + 1) : multiTrunks;`
  ],
  [
    `    for (let st = 0; st < stems; st++) {\n      const stemMat = new THREE.Matrix4().makeTranslation(0, trunkStartY, 0);\n      if (stems > 1) {\n        const ang = (st / stems) * Math.PI * 2 + rand() * 0.3;\n        stemMat.multiply(new THREE.Matrix4().makeRotationY(ang));\n        stemMat.multiply(\n          new THREE.Matrix4().makeRotationZ(0.22 + rand() * 0.25)\n        );\n      }\n      const agedHeightMult = agingLevel > 0.72 ? 1.0 - (agingLevel - 0.72) * 0.42 : 1.0;\n      const effTreeH = Math.max(1.2, (p.height - trunkStartY) * agedHeightMult);\n      const splitRatio = THREE.MathUtils.clamp(p.trunkSplitHeight ?? 0.35, 0.15, 0.75);\n      const baseLen =\n        effTreeH *\n        (p.engine === 'shrub'\n          ? 0.36\n          : (p.trunkSplitCount ?? 1) > 1\n          ? splitRatio\n          : 0.42);\n      const baseRad =\n        p.radius *\n        (p.engine === 'shrub' ? 0.65 : 1.0) *\n        (1.0 + agingLevel * 0.90);\n      growSympodial(stemMat, 0, baseLen, baseRad, radialSegsBase);\n    }`,
    `    const spreadAmt = THREE.MathUtils.clamp(p.multiTrunkSpread ?? 0.48, 0.12, 0.95);\n    const multiSpin = rand() * Math.PI * 2;\n    for (let st = 0; st < stems; st++) {\n      const isMultiTree = stems > 1 && p.engine !== 'shrub';\n      const baseRadFull =\n        p.radius *\n        (p.engine === 'shrub' ? 0.65 : 1.0) *\n        (1.0 + agingLevel * 0.90);\n      // En multi-tronco (Sokan / Kabudachi): tronco líder más grueso (1.0×), secundarios 0.76..0.90×\n      const trunkRankScale = !isMultiTree\n        ? 1.0\n        : st === 0\n        ? 0.96\n        : Math.max(0.68, 0.88 - (st - 1) * 0.06 + (rand() - 0.5) * 0.08);\n      const baseRad = baseRadFull * trunkRankScale;\n\n      const stemMat = new THREE.Matrix4().makeTranslation(0, trunkStartY, 0);\n      if (stems > 1) {\n        const ang = multiSpin + (st / stems) * Math.PI * 2 + (rand() - 0.5) * 0.38;\n        if (isMultiTree) {\n          // Nacen fusionados dentro de la misma base/raíz común con un ligero desplazamiento para soldarse en V\n          const fuseOff = baseRadFull * 0.24;\n          stemMat.setPosition(\n            Math.cos(ang) * fuseOff,\n            trunkStartY,\n            Math.sin(ang) * fuseOff\n          );\n          stemMat.multiply(new THREE.Matrix4().makeRotationY(ang));\n          const tiltRad = (st === 0 ? 0.68 : 1.0) * (0.16 + spreadAmt * 0.48) + (rand() - 0.5) * 0.08;\n          stemMat.multiply(new THREE.Matrix4().makeRotationZ(-tiltRad));\n        } else {\n          stemMat.multiply(new THREE.Matrix4().makeRotationY(ang));\n          stemMat.multiply(new THREE.Matrix4().makeRotationZ(0.22 + rand() * 0.25));\n        }\n      }\n      const agedHeightMult = agingLevel > 0.72 ? 1.0 - (agingLevel - 0.72) * 0.42 : 1.0;\n      const effTreeH = Math.max(1.2, (p.height - trunkStartY) * agedHeightMult * (isMultiTree && st > 0 ? 0.84 + rand() * 0.14 : 1.0));\n      const splitRatio = THREE.MathUtils.clamp(p.trunkSplitHeight ?? 0.35, 0.15, 0.75);\n      const baseLen =\n        effTreeH *\n        (p.engine === 'shrub'\n          ? 0.36\n          : (p.trunkSplitCount ?? 1) > 1\n          ? splitRatio\n          : isMultiTree\n          ? 0.34\n          : 0.42);\n      growSympodial(stemMat, 0, baseLen, baseRad, radialSegsBase);\n    }`
  ],
]);

// 3. src/components/studio/AnatomyParamsSection.tsx
patch('src/components/studio/AnatomyParamsSection.tsx', [[
  `                                <SliderControl\n                                  label="Nº de Ramas por Nivel"`,
  `                                <SliderControl
                                  label="Troncos desde Raíz Común"
                                  value={params.multiTrunkCount ?? 1}
                                  min={1}
                                  max={5}
                                  step={1}
                                  onChange={(v) => updateParam('multiTrunkCount', v)}
                                />
                                {(params.multiTrunkCount ?? 1) > 1 && (
                                  <SliderControl
                                    label="Apertura de Troncos (Base en V)"
                                    value={params.multiTrunkSpread ?? 0.48}
                                    min={0.15}
                                    max={0.95}
                                    step={0.05}
                                    onChange={(v) => updateParam('multiTrunkSpread', v)}
                                  />
                                )}
                                <SliderControl\n                                  label="Nº de Ramas por Nivel"`
]]);
