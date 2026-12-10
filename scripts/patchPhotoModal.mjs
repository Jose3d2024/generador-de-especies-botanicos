import fs from 'fs';
let code = fs.readFileSync('src/components/PhotoToPBRPackModal.tsx', 'utf8');

// 1. Add cropMargin state
code = code.replace(
  '  const [autoCrop, setAutoCrop] = useState<boolean>(true);',
  '  const [autoCrop, setAutoCrop] = useState<boolean>(true);\n  const [cropMargin, setCropMargin] = useState<number>(0.10);'
);

// 2. Pass innerCropMargin to generatePBRPackFromImage
code = code.replace(
  'autoCropContent: autoCrop,',
  'autoCropContent: autoCrop,\n        innerCropMargin: cropMargin,'
);

// 3. Add slider UI under toggles
const targetToggle = `                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={makeSeamless}
                    onChange={(e) => setMakeSeamless(e.target.checked)}
                    className="rounded accent-emerald-500 w-3.5 h-3.5"
                  />
                  <span>🔄 Tileable sin costuras</span>
                </label>
              </div>`;

const replToggle = `                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={makeSeamless}
                    onChange={(e) => setMakeSeamless(e.target.checked)}
                    className="rounded accent-emerald-500 w-3.5 h-3.5"
                  />
                  <span>🔄 Tileable sin costuras</span>
                </label>
              </div>

              {autoCrop && (
                <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800 text-xs space-y-1.5">
                  <div className="flex justify-between text-slate-300">
                    <span className="font-semibold text-emerald-400">🛡️ Margen interior seguro (Zoom útil a corteza)</span>
                    <span className="text-emerald-400 font-mono font-bold">{Math.round(cropMargin * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.04"
                    max="0.30"
                    step="0.02"
                    value={cropMargin}
                    onChange={(e) => setCropMargin(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <span className="text-[10px] text-slate-400 block leading-relaxed">
                    Aisla únicamente la madera útil y descarta completamente cualquier fondo blanco, sombra o silueta del contorno.
                  </span>
                </div>
              )}`;

const targetToggleCRLF = targetToggle.replace(/\n/g, '\r\n');
const replToggleCRLF = replToggle.replace(/\n/g, '\r\n');

if (code.includes(targetToggleCRLF)) {
  code = code.replace(targetToggleCRLF, replToggleCRLF);
} else if (code.includes(targetToggle)) {
  code = code.replace(targetToggle, replToggle);
}

fs.writeFileSync('src/components/PhotoToPBRPackModal.tsx', code, 'utf8');
console.log('PhotoToPBRPackModal.tsx updated with cropMargin slider!');
