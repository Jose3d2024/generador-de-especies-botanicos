const fs = require('fs');
const f = 'C:/Users/josei/antigravity/Arborea-Studio-Pro-—-3D-Botanical-Modeler/src/App.tsx';
let c = fs.readFileSync(f, 'utf8');
const crlf = c.includes('\r\n');
c = c.replace(/\r\n/g, '\n');
const a = `        const cur = ensureSculptConfigForParams(prev);
        const nextSculpt = {
          ...cur,
          ...patch,
        };
        return {
          ...prev,
          engine: 'custom_sculpt',
          barkType: patch.trunkBarkType ?? prev.barkType,`;
if (!c.includes(a)) { console.error('not found'); process.exit(1); }
const b = `        const cur = ensureSculptConfigForParams(prev);
        const nextSculpt: CustomSculptTreeConfig = {
          ...cur,
          ...patch,
        };
        // Per-limb overrides (frozen when a preset is converted) take priority over the
        // global config in the builder, so propagate explicit shader choices to every limb.
        const touchesLimbShader =
          patch.trunkBarkType !== undefined ||
          patch.rootBarkType !== undefined ||
          patch.trunkColor !== undefined ||
          patch.rootColor !== undefined ||
          patch.trunkSecondaryColor !== undefined ||
          patch.leaves?.tonalMode !== undefined ||
          patch.leaves?.colorMain !== undefined ||
          patch.leaves?.colorTip !== undefined;
        if (touchesLimbShader && !patch.limbs && Array.isArray(nextSculpt.limbs)) {
          nextSculpt.limbs = nextSculpt.limbs.map((l) => {
            const isRoot = l.kind === 'root';
            const nl: SculptLimbNode = { ...l };
            if (isRoot) {
              if (patch.rootBarkType !== undefined) nl.barkTypeOverride = patch.rootBarkType;
              if (patch.rootColor !== undefined) nl.colorOverride = patch.rootColor;
            } else {
              if (patch.trunkBarkType !== undefined) nl.barkTypeOverride = patch.trunkBarkType;
              if (patch.trunkColor !== undefined) nl.colorOverride = patch.trunkColor;
            }
            if (patch.trunkSecondaryColor !== undefined) nl.secondaryColorOverride = patch.trunkSecondaryColor;
            if (patch.leaves?.tonalMode !== undefined) nl.leafTonalModeOverride = patch.leaves.tonalMode;
            if (patch.leaves?.colorMain !== undefined) nl.leafColorMainOverride = patch.leaves.colorMain;
            if (patch.leaves?.colorTip !== undefined) nl.leafColorTipOverride = patch.leaves.colorTip;
            return nl;
          });
        }
        return {
          ...prev,
          engine: 'custom_sculpt',
          barkType: patch.trunkBarkType ?? prev.barkType,`;
c = c.replace(a, b);
if (crlf) c = c.replace(/\n/g, '\r\n');
fs.writeFileSync(f, c);
console.log('ok');
