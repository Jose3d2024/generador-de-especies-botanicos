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

// 1. sculptTreeBuilder.ts: eliminate shark-fin spikes on roots + smooth organic root mesh
patch('src/engine/sculptTreeBuilder.ts', [
  // Lower startHeight slightly so roots emerge smoothly from the lower flare, never poking out mid-trunk
  [
    `    // Altura de nacimiento escalonada en el tramo inferior del tronco (como ramas invertidas)\n    const startHeight = baseRadius * (0.45 + rand() * 0.65);`,
    `    // Altura de nacimiento escalonada en la base del tronco (sin sobresalir a media altura)\n    const startHeight = baseRadius * (0.28 + rand() * 0.42);`
  ],
  // Clean smooth taper from collar to buried tip (no artificial 1.12x bulge at t=0)
  [
    `    const taper = Math.pow(t, 0.85);\n    const r = THREE.MathUtils.lerp(rStart * 1.12, rEnd, taper);`,
    `    const taper = Math.pow(t, 0.78);\n    const r = THREE.MathUtils.lerp(rStart, rEnd, taper);`
  ],
  // Smooth continuous sweeping downward trajectory anchored cleanly inside the trunk core (ZERO spikes!)
  [
    `    // P0: nace alto dentro del tronco con tangente descendente (como el tronco abriéndose en ramas invertidas)\n    const p0 = new THREE.Vector3(\n      baseOrigin.x + dirX * (baseRadius * 0.24),\n      baseOrigin.y + attachY * 1.38,\n      baseOrigin.z + dirZ * (baseRadius * 0.24)\n    );\n\n    // P1: sale en arco descendente fundiéndose con el contrafuerte del fuste\n    const p1 = new THREE.Vector3(\n      baseOrigin.x + dirX * (emergeR * 0.90),\n      baseOrigin.y + attachY * 0.80,\n      baseOrigin.z + dirZ * (emergeR * 0.90)\n    );\n\n    // P2: arco musculoso hacia afuera y abajo (hombro de raíz gruesa)\n    const d2 = emergeR + s.reachRadius * 0.26;\n    const p2 = new THREE.Vector3(\n      baseOrigin.x + dirX * d2 + perpX * (gnarlWave * 0.26),\n      baseOrigin.y + Math.max(0.05, attachY * 0.34),\n      baseOrigin.z + dirZ * d2 + perpZ * (gnarlWave * 0.26)\n    );\n\n    // P3: serpenteo orgánico bajando hacia el suelo (siempre descendente, nunca hacia arriba)\n    const d3 = emergeR + s.reachRadius * 0.54;\n    const p3 = new THREE.Vector3(\n      baseOrigin.x + dirX * d3 - perpX * (gnarlWave * 0.62),\n      baseOrigin.y + 0.015,\n      baseOrigin.z + dirZ * d3 - perpZ * (gnarlWave * 0.62)\n    );\n\n    // P4: se clava y afina suavemente bajo la superficie\n    const d4 = emergeR + s.reachRadius * 0.80;\n    const p4 = new THREE.Vector3(\n      baseOrigin.x + dirX * d4 + perpX * (gnarlWave * 0.45 + s.spreadAngle * d4 * 0.22),\n      baseOrigin.y - 0.055,\n      baseOrigin.z + dirZ * d4 + perpZ * (gnarlWave * 0.45 + s.spreadAngle * d4 * 0.22)\n    );\n\n    // P5: punta fina ahusada enterrada limpiamente bajo el terreno\n    const d5 = emergeR + s.reachRadius * 1.02;\n    const p5 = new THREE.Vector3(\n      baseOrigin.x + dirX * d5 + perpX * (s.spreadAngle * d5 * 0.30),\n      baseOrigin.y - 0.145,\n      baseOrigin.z + dirZ * d5 + perpZ * (s.spreadAngle * d5 * 0.30)\n    );\n\n    const rootPts = [p0, p1, p2, p3, p4, p5];\n    const rootCurve = new THREE.CatmullRomCurve3(rootPts, false, 'centripetal', 0.5);\n\n    // Raíz primaria gruesa en la base (~55-65% del radio del fuste), afinándose como rama invertida\n    const rOuter = Math.max(\n      0.042,\n      Math.min(baseRadius * 0.60, emergeR * 0.55) * s.strength * effThick\n    );\n    const rEnd = Math.max(0.004, rOuter * 0.04);`,
    `    // P0: anclado limpio en el núcleo inferior del tronco (nunca sobresale por encima del fuste)\n    const p0 = new THREE.Vector3(\n      baseOrigin.x + dirX * (baseRadius * 0.18),\n      baseOrigin.y + attachY * 0.85,\n      baseOrigin.z + dirZ * (baseRadius * 0.18)\n    );\n\n    // P1: emerge suavemente por el contrafuerte basal hacia afuera y abajo\n    const p1 = new THREE.Vector3(\n      baseOrigin.x + dirX * (emergeR * 0.88),\n      baseOrigin.y + attachY * 0.56,\n      baseOrigin.z + dirZ * (emergeR * 0.88)\n    );\n\n    // P2: arco orgánico suave descendiendo hacia el terreno\n    const d2 = emergeR + s.reachRadius * 0.28;\n    const p2 = new THREE.Vector3(\n      baseOrigin.x + dirX * d2 + perpX * (gnarlWave * 0.22),\n      baseOrigin.y + Math.max(0.04, attachY * 0.24),\n      baseOrigin.z + dirZ * d2 + perpZ * (gnarlWave * 0.22)\n    );\n\n    // P3: serpenteo suave a ras de suelo\n    const d3 = emergeR + s.reachRadius * 0.58;\n    const p3 = new THREE.Vector3(\n      baseOrigin.x + dirX * d3 - perpX * (gnarlWave * 0.42),\n      baseOrigin.y + 0.012,\n      baseOrigin.z + dirZ * d3 - perpZ * (gnarlWave * 0.42)\n    );\n\n    // P4: se sumerge suavemente en la tierra\n    const d4 = emergeR + s.reachRadius * 0.84;\n    const p4 = new THREE.Vector3(\n      baseOrigin.x + dirX * d4 + perpX * (gnarlWave * 0.25 + s.spreadAngle * d4 * 0.18),\n      baseOrigin.y - 0.055,\n      baseOrigin.z + dirZ * d4 + perpZ * (gnarlWave * 0.25 + s.spreadAngle * d4 * 0.18)\n    );\n\n    // P5: punta fina ahusada enterrada bajo el terreno\n    const d5 = emergeR + s.reachRadius * 1.05;\n    const p5 = new THREE.Vector3(\n      baseOrigin.x + dirX * d5 + perpX * (s.spreadAngle * d5 * 0.22),\n      baseOrigin.y - 0.14,\n      baseOrigin.z + dirZ * d5 + perpZ * (s.spreadAngle * d5 * 0.22)\n    );\n\n    const rootPts = [p0, p1, p2, p3, p4, p5];\n    const rootCurve = new THREE.CatmullRomCurve3(rootPts, false, 'centripetal', 0.5);\n\n    // Raíz gruesa y proporcionada (~44% del radio del fuste, sin sobresalir del tronco)\n    const rOuter = Math.max(\n      0.036,\n      Math.min(baseRadius * 0.44, emergeR * 0.42) * Math.min(1.18, s.strength) * effThick\n    );\n    const rEnd = Math.max(0.004, rOuter * 0.05);`
  ],
  // Disable hasParentCollar on roots (roots are already smoothly embedded via p0 + buttress + normal blend — hasParentCollar was causing the spiky fins!)
  [
    `      // Misma membrana de unión que una rama: la raíz se abre desde la corteza con\n      // un collar elíptico, no como un tubo enchufado.\n      hasParentCollar: true,\n      parentRadius: emergeR * 0.95,\n      maxParentRadius: emergeR * 1.05,\n      branchAngleRad: 1.15,\n      parentWeld: {\n        center: new THREE.Vector3(baseOrigin.x, baseOrigin.y + attachY * 0.88, baseOrigin.z),\n        radius: emergeR * 1.04,\n        axis: new THREE.Vector3(0, 1, 0),\n      },`,
    `      // Anclaje limpio dentro del contrafuerte sin aletas picudas (sin axilLift ni pinzamiento)\n      hasParentCollar: false,\n      parentRadius: emergeR,\n      maxParentRadius: emergeR * 0.96,`
  ],
  // Also disable hasParentCollar on sub-roots so they never sprout spikes at forks
  [
    `        hasParentCollar: true,\n        parentRadius: forkR * 0.95,\n        maxParentRadius: forkR * 1.05,\n        branchAngleRad: 0.48,\n        parentWeld: {\n          center: forkPt.clone(),\n          radius: forkR,\n          axis: forkTan.clone(),\n        },`,
    `        hasParentCollar: false,\n        parentRadius: forkR,\n        maxParentRadius: forkR * 0.95,`
  ],
  // Remove artificial 1.18x swell on roots at t < 0.26 (keep gentle smooth 1.08x)
  [
    `    if (opts.isRoot && t < 0.26) {\n      // Ensanchamiento continuo en el nacimiento (como una rama gruesa invertida saliendo del tronco)\n      const rk = 1.0 - t / 0.26;\n      const smoothRk = rk * rk * (3 - 2 * rk);\n      verticalStretch = 1.0 + smoothRk * 0.26;\n      baseR *= 1.0 + smoothRk * 0.18;\n    }`,
    `    if (opts.isRoot && t < 0.22) {\n      const rk = 1.0 - t / 0.22;\n      const smoothRk = rk * rk * (3 - 2 * rk);\n      verticalStretch = 1.0 + smoothRk * 0.12;\n      baseR *= 1.0 + smoothRk * 0.08;\n    }`
  ],
  // Reduce jagged 5-lobe rootFluting from 0.24 down to smooth organic 0.06
  [
    `      const rootGroove = opts.isRoot ? Math.sin(theta * 5 + phaseOffset) : 0;\n      const rootFluting = opts.isRoot\n        ? rootGroove * 0.24 * (1 - t * 0.30) +\n          Math.sin(theta * 10 - phaseOffset * 0.7) * 0.060 +\n          Math.sin(t * 22 + phaseOffset) * 0.05\n        : 0;`,
    `      const rootGroove = opts.isRoot ? Math.sin(theta * 4 + phaseOffset) : 0;\n      const rootFluting = opts.isRoot\n        ? rootGroove * 0.06 * (1 - t * 0.35) +\n          Math.sin(theta * 7 - phaseOffset * 0.7) * 0.025 +\n          Math.sin(t * 14 + phaseOffset) * 0.02\n        : 0;`
  ],
  // Also guard axilLift on branches so it NEVER creates spikes (cap webClimb cleanly)
  [
    `          if (uCollar > 0 && axilDot > 0) {\n            const webClimb = Math.pow(axilDot, 1.6) * uCollar * Math.min(pRad * 0.36, baseR * 0.58);\n            axilLiftX = pAxis.x * webClimb;\n            axilLiftY = pAxis.y * webClimb;\n            axilLiftZ = pAxis.z * webClimb;\n          }`,
    `          if (!opts.isRoot && uCollar > 0 && axilDot > 0) {\n            const webClimb = Math.pow(axilDot, 1.8) * uCollar * Math.min(pRad * 0.22, baseR * 0.35);\n            axilLiftX = pAxis.x * webClimb;\n            axilLiftY = pAxis.y * webClimb;\n            axilLiftZ = pAxis.z * webClimb;\n          }`
  ],
]);

// 2. treeGenerator.ts: smoother root radial & tubular segments so roots look round and organic, never faceted
patch('src/engine/treeGenerator.ts', [[
  `    const rootTubularSegs = isUltraLOD ? 18 : isHighLOD ? 13 : 9;\n    const rootRadialSegs = isUltraLOD ? 10 : isHighLOD ? 8 : 6;`,
  `    const rootTubularSegs = isUltraLOD ? 20 : isHighLOD ? 16 : 12;\n    const rootRadialSegs = isUltraLOD ? 12 : isHighLOD ? 10 : 8;`
]]);
