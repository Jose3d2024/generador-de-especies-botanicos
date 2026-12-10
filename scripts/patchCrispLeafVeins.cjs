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

// 1. Make leaf venation clearly visible & organic in proceduralTextures.ts
patch('src/engine/proceduralTextures.ts', [
  [
    `  const key = \`foliage_vein_v3_\${quality}\`;`,
    `  const key = \`foliage_vein_v4_\${quality}\`;`
  ],
  [
    `  // Pass 1: Build botanical leaf venation heightfield (midrib + arched secondary veins + Voronoi reticulated micro-veins)
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const distMid = Math.abs(u - 0.5) * 2;
      const midrib = Math.exp(-distMid * 20) * (1.0 - v * 0.35);
      // Curved secondary lateral veins arching gently toward leaf tip
      const veinWarp = (fbmT(u, v, 6, 6, 2) - 0.5) * 0.04;
      const archV = v - Math.pow(distMid, 0.88) * 0.48 + veinWarp;
      const secVein =
        Math.pow(Math.abs(Math.sin(archV * Math.PI * 6)), 14) *
        smoothstep(0.02, 0.12, distMid) *
        (1.0 - distMid * 0.55) * 0.7;
      // Reticulated tertiary micro-venation (cellular Voronoi web)
      const retic = voronoi2D(u + veinWarp, v + veinWarp, 18, 22, 0.85);
      const microVein = (1.0 - smoothstep(0.0, 0.10, retic.edge)) * 0.14;
      const waxyCell = (fbmT(u, v, 36, 36, 2) - 0.5) * 0.08;

      const h = Math.min(1, Math.max(0, 0.28 + midrib * 0.46 + secVein * 0.24 + microVein * 0.14 + waxyCell));
      heightField[y * size + x] = h;

      const lum = Math.min(1, 0.80 + midrib * 0.10 + secVein * 0.05 + microVein * 0.02 + waxyCell * 0.4);
      const pIdx = (y * size + x) * 4;
      const c = Math.round(lum * 255);
      imgData.data[pIdx] = c;
      imgData.data[pIdx + 1] = c;
      imgData.data[pIdx + 2] = c;
      imgData.data[pIdx + 3] = 255;
    }
  }

  // Pass 2: Full 3x3 Sobel normal map over vein heightfield for crisp waxy leaf relief
  const leafNormalStrength = 1.5;`,
    `  // Pass 1: Build crisp botanical leaf venation (central midrib + 7 arched lateral veins + lamina pockets + micro-veins)
  for (let y = 0; y < size; y++) {
    const v = 1.0 - y / (size - 1); // 0 = base (petiole), 1 = apex (tip)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1); // 0 = left edge, 0.5 = midrib, 1 = right edge
      const distMid = Math.abs(u - 0.5) * 2.0;

      // 1. Central midrib tapering smoothly from petiole to tip
      const midribW = 0.045 * (1.0 - v * 0.72) + 0.010;
      const midrib = Math.exp(-Math.pow(distMid / midribW, 2.0));

      // 2. Arched pinnate secondary veins (7 pairs fanning upward toward tip)
      const veinWarp = (fbmT(u, v, 4, 4, 2) - 0.5) * 0.035;
      const archV = v - Math.pow(distMid, 0.90) * 0.44 + veinWarp;
      const veinPhase = Math.abs(Math.sin(archV * Math.PI * 7.0));
      const secVein =
        Math.pow(1.0 - veinPhase, 7.0) *
        smoothstep(0.02, 0.10, distMid) *
        (1.0 - distMid * 0.35) *
        (1.0 - v * 0.25);

      // Subtle inter-vein lamina pillowing (gives realistic 3D quilted leaf feel)
      const pillow = Math.sin(veinPhase * Math.PI) * 0.10 * (1.0 - distMid * 0.4);

      // 3. Fine cellular reticulation & chlorophyll mottle
      const retic = voronoi2D(u + veinWarp, v + veinWarp, 16, 20, 0.82);
      const microVein = (1.0 - smoothstep(0.0, 0.11, retic.edge)) * 0.22;
      const mottle = (fbmT(u, v, 8, 8, 2) - 0.5) * 0.14;
      const marginShade = smoothstep(0.76, 1.0, distMid) * 0.14;

      const h = Math.min(1, Math.max(0, 0.30 + midrib * 0.45 + secVein * 0.28 + pillow + microVein * 0.12));
      heightField[y * size + x] = h;

      // Warm pale veins over richer shaded lamina (multiplied by species vertexColors)
      const veinHighlight = Math.min(1.0, midrib * 0.95 + secVein * 0.72 + microVein * 0.22);
      const baseLum = Math.max(0.56, Math.min(0.92, 0.74 + mottle - marginShade - pillow * 0.35));
      const rLum = Math.min(1.0, baseLum + veinHighlight * 0.26);
      const gLum = Math.min(1.0, baseLum + veinHighlight * 0.24);
      const bLum = Math.min(1.0, baseLum * 0.93 + veinHighlight * 0.14);

      const pIdx = (y * size + x) * 4;
      imgData.data[pIdx] = Math.round(rLum * 255);
      imgData.data[pIdx + 1] = Math.round(gLum * 255);
      imgData.data[pIdx + 2] = Math.round(bLum * 255);
      imgData.data[pIdx + 3] = 255;
    }
  }

  // Pass 2: Full 3x3 Sobel normal map over vein heightfield for crisp waxy leaf relief
  const leafNormalStrength = 3.0;`
  ],
]);

// 2. Increase foliage normalScale in botanicalMaterials.ts so vein relief catches light clearly
patch('src/engine/tree/botanicalMaterials.ts', [
  [
    `        normalScale: new THREE.Vector2(0.45, 0.45),`,
    `        normalScale: new THREE.Vector2(1.15, 1.15),`
  ],
  [
    `        normalScale: new THREE.Vector2(0.4, 0.4),`,
    `        normalScale: new THREE.Vector2(1.05, 1.05),`
  ],
]);
