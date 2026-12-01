const fs = require('fs');
const filePath = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/engine/sculptTreeBuilder.ts';
let code = fs.readFileSync(filePath, 'utf8');

const oldRSegs = 'const rSegs = Math.max(7, radialSegBase - 1);';
const newRSegs = 'const rootRadialSegs = Math.min(10, Math.max(6, Math.round(radialSegBase * 0.55)));\r\n    const rootTubularSegs = Math.min(16, Math.max(10, Math.round(12 * lodSegMult)));';

if (!code.includes(oldRSegs)) {
  console.error('oldRSegs not found!');
  process.exit(1);
}
code = code.replace(oldRSegs, newRSegs);

const oldTubeUsage = 'tubularSegs: isSubRoot ? 8 : Math.max(10, Math.round(12 * lodSegMult)),\r\n            radialSegs: isSubRoot ? 6 : rSegs,';
const oldTubeUsageLF = 'tubularSegs: isSubRoot ? 8 : Math.max(10, Math.round(12 * lodSegMult)),\n            radialSegs: isSubRoot ? 6 : rSegs,';
const newTubeUsage = 'tubularSegs: isSubRoot ? 7 : rootTubularSegs,\r\n            radialSegs: isSubRoot ? 6 : rootRadialSegs,';

if (code.includes(oldTubeUsage)) {
  code = code.replace(oldTubeUsage, newTubeUsage);
} else if (code.includes(oldTubeUsageLF)) {
  code = code.replace(oldTubeUsageLF, newTubeUsage);
} else {
  console.error('oldTubeUsage not found!');
  process.exit(1);
}

fs.writeFileSync(filePath, code, 'utf8');
console.log('SUCCESS: sculptTreeBuilder roots density optimized!');
