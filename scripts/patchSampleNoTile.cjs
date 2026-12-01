const fs = require('fs');
const filePath = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/engine/treeGenerator.ts';
let code = fs.readFileSync(filePath, 'utf8');

const oldSamplePattern = /\/\/ Inigo Quilez Stochastic Non-Tiling Sampler[\s\S]*?return mix\(mix\(va, vb, u\.x\), mix\(vc, vd, u\.x\), u\.y\);\s*\}/;
const newSample = `// Muestreo Estocastico Anti-Tiling GPU (rompe el patron de mosaico en 100% de las cortezas):
        vec4 sampleNoTile(sampler2D tex, vec2 uv) {
          vec2 i = floor(uv);
          vec2 f = fract(uv);

          // Hash pseudo-aleatorio por celda de repeticion
          vec2 h1 = fract(sin(vec2(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)))) * 43758.5453);
          vec2 h2 = fract(sin(vec2(dot(i + vec2(1.0, 0.5), vec2(127.1, 311.7)), dot(i + vec2(0.5, 1.0), vec2(269.5, 183.3)))) * 43758.5453);

          // Dos muestras con desplazamiento aleatorio + ligera variacion de escala
          vec2 uv1 = uv + h1;
          vec2 uv2 = uv * 1.13 + h2 + vec2(0.37, 0.71);

          // Mezcla senoidal organica entre las dos muestras para anular bordes de celda
          float blend = smoothstep(0.25, 0.75, sin(uv.x * 3.14159 + h1.x * 6.283) * 0.35 + cos(uv.y * 2.1 + h2.y * 6.283) * 0.35 + 0.5);

          return mix(texture2D(tex, uv1), texture2D(tex, uv2), blend);
        }`;

if (!oldSamplePattern.test(code)) {
  console.error('oldSamplePattern not found!');
  process.exit(1);
}
code = code.replace(oldSamplePattern, newSample);

const oldMapCall = 'vec4 sampledDiffuseColor = texture2D(map, vMapUv);';
const newMapCall = 'vec4 sampledDiffuseColor = sampleNoTile(map, vMapUv);';

if (!code.includes(oldMapCall)) {
  console.error('oldMapCall not found!');
  process.exit(1);
}
code = code.replace(oldMapCall, newMapCall);

fs.writeFileSync(filePath, code, 'utf8');
console.log('SUCCESS: sampleNoTile and map sampling updated in treeGenerator.ts');
