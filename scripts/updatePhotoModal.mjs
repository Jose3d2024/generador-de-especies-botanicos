import fs from 'node:fs';

let content = fs.readFileSync('src/components/PhotoToPBRPackModal.tsx', 'utf8');

// Agregar estados
if (!content.includes('const [makeSeamless, setMakeSeamless]')) {
  const target = `const [normalStrength, setNormalStrength] = useState<number>(2.8);`;
  const repl = `const [normalStrength, setNormalStrength] = useState<number>(2.8);
  const [makeSeamless, setMakeSeamless] = useState<boolean>(true);
  const [autoCrop, setAutoCrop] = useState<boolean>(true);`;
  content = content.replace(target, repl);
}

// En handleProcessPBR pasar makeSeamless y autoCropContent
const oldCall = `makeSeamless: target === 'bark',`;
const newCall = `makeSeamless,
        autoCropContent: autoCrop,`;
content = content.replace(oldCall, newCall);

// Agregar checkboxes en la UI justo después de Param Settings
const oldSettingsClose = `className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>`;

const newSettingsWithToggles = `className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Toggles de Recorte y Seamless */}
              <div className="flex items-center justify-between gap-3 px-1 text-xs text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCrop}
                    onChange={(e) => setAutoCrop(e.target.checked)}
                    className="rounded accent-emerald-500 w-3.5 h-3.5"
                  />
                  <span>✂️ Auto-encuadre a corteza (descarta fondos blancos/vacíos)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={makeSeamless}
                    onChange={(e) => setMakeSeamless(e.target.checked)}
                    className="rounded accent-emerald-500 w-3.5 h-3.5"
                  />
                  <span>🔄 Tileable sin costuras</span>
                </label>
              </div>`;

if (content.includes(oldSettingsClose)) {
  content = content.replace(oldSettingsClose, newSettingsWithToggles);
  console.log('Added toggles to PhotoToPBRPackModal UI');
}

fs.writeFileSync('src/components/PhotoToPBRPackModal.tsx', content, 'utf8');
console.log('PhotoToPBRPackModal.tsx updated');
