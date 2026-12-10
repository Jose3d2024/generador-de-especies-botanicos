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

// 1. server.ts: serve existing catalog render PNGs
const srv = fs.readFileSync(root + 'server.ts', 'utf8');
if (!srv.includes('/api/catalog/render/:filename')) {
  patch('server.ts', [[
    `  app.get('/api/catalog/renders', (_req: Request, res: Response) => {`,
    `  app.get('/api/catalog/render/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-z0-9][a-z0-9_-]*\\.png$/i.test(filename)) {
      return res.status(400).json({ error: 'filename inválido' });
    }
    const target = path.join(partsRendersDir, filename);
    if (!fs.existsSync(target)) {
      return res.status(404).json({ error: 'Render no encontrado' });
    }
    res.sendFile(target);
  });

  app.get('/api/catalog/renders', (_req: Request, res: Response) => {`
  ]]);
}

// 2. useStudioState.tsx: add isCatalogStudioOpen state
const hook = fs.readFileSync(root + 'src/hooks/useStudioState.tsx', 'utf8');
if (!hook.includes('isCatalogStudioOpen')) {
  patch('src/hooks/useStudioState.tsx', [
    [
      `  const [isOptimizerOpen, setIsOptimizerOpen] = useState<boolean>(false);`,
      `  const [isOptimizerOpen, setIsOptimizerOpen] = useState<boolean>(false);\n  const [isCatalogStudioOpen, setIsCatalogStudioOpen] = useState<boolean>(false);`
    ],
    [
      `    isOptimizerOpen,\n    setIsOptimizerOpen,`,
      `    isOptimizerOpen,\n    setIsOptimizerOpen,\n    isCatalogStudioOpen,\n    setIsCatalogStudioOpen,`
    ],
  ]);
}

// 3. App.tsx: wire isCatalogStudioOpen to render <CatalogStudio onClose={...} />
patch('src/App.tsx', [
  [
    `    isOptimizerOpen,\n    setIsOptimizerOpen,`,
    `    isOptimizerOpen,\n    setIsOptimizerOpen,\n    isCatalogStudioOpen,\n    setIsCatalogStudioOpen,`
  ],
  [
    `  return (\n    <div className="w-screen h-screen overflow-hidden bg-[#0a0f16] text-slate-100 flex flex-col select-none">`,
    `  if (isCatalogStudioOpen) {\n    return <CatalogStudio onClose={() => setIsCatalogStudioOpen(false)} />;\n  }\n\n  return (\n    <div className="w-screen h-screen overflow-hidden bg-[#0a0f16] text-slate-100 flex flex-col select-none">`
  ],
]);

// 4. StudioHeader.tsx: add visible Catálogo Partes (IA) button + entry in Archivo menu
patch('src/components/studio/StudioHeader.tsx', [
  [
    `    setIsOptimizerOpen,\n    renderViewMode,\n    setRenderViewMode,`,
    `    setIsOptimizerOpen,\n    setIsCatalogStudioOpen,\n    renderViewMode,\n    setRenderViewMode,`
  ],
  [
    `        <div className="relative">\n          <button\n            type="button"\n            onClick={() => setOpenTopMenu(openTopMenu === 'file' ? null : 'file')}`,
    `        <button
          type="button"
          onClick={() => {
            setOpenTopMenu(null);
            setIsCatalogStudioOpen(true);
          }}
          title="Abrir Catalog Studio: ver piezas OK y renderizar las hojas PNG pendientes en 1 clic"
          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer border bg-indigo-500/20 hover:bg-indigo-500/35 border-indigo-400/50 text-indigo-200 transition-all whitespace-nowrap"
        >
          <span>📚</span>
          <span className="hidden md:inline">Catálogo IA</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenTopMenu(openTopMenu === 'file' ? null : 'file')}`
  ],
  [
    `              <button\n                type="button"\n                onClick={() => {\n                  viewportRef.current?.captureSnapshot();`,
    `              <button
                type="button"
                onClick={() => {
                  setIsCatalogStudioOpen(true);
                  setOpenTopMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/35 text-xs flex items-center justify-between cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span>📚</span>
                  <span>Catalog Studio (Partes IA)</span>
                </div>
                <span className="text-[9.5px] font-mono text-indigo-300">PNG</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  viewportRef.current?.captureSnapshot();`
  ],
]);

// 5. CatalogStudio.tsx: load existing renders on mount, show OK / Pendiente badges, 1-click Renderizar Pendientes, onClose support
patch('src/components/CatalogStudio.tsx', [
  [
    `export function CatalogStudio() {`,
    `export function CatalogStudio({ onClose }: { onClose?: () => void } = {}) {`
  ],
  [
    `      const data = (await res.json()) as PartsManifest;\n      setManifest(data);\n      setStatuses({});\n      const first = data.parts.find((p) => p.category === 'stem') || data.parts[0];\n      if (first) {\n        setSelectedId(first.id);\n        setCategory(first.category);\n      }\n      appendLog(\`Manifiesto cargado: \${data.parts.length} piezas (\${new Date(data.generatedAt).toLocaleString()}).\`);`,
    `      const [data, rendersData] = await Promise.all([
        res.json() as Promise<PartsManifest>,
        fetch('/api/catalog/renders', { cache: 'no-store' })
          .then((r) => (r.ok ? (r.json() as Promise<{ files?: string[] }>) : { files: [] }))
          .catch(() => ({ files: [] })),
      ]);
      const existingSet = new Set((rendersData.files || []).map((f) => f.toLowerCase()));
      const initialStatuses: Record<string, StatusInfo> = {};
      let alreadyOk = 0;
      for (const p of data.parts) {
        const fname = catalogFilename(p.category, p.id).toLowerCase();
        if (existingSet.has(fname)) {
          initialStatuses[\`\${p.category}:\${p.id}\`] = { status: 'saved' };
          alreadyOk += 1;
        }
      }
      setManifest(data);
      setStatuses(initialStatuses);
      const firstPending = data.parts.find((p) => !initialStatuses[\`\${p.category}:\${p.id}\`]);
      const first = firstPending || data.parts.find((p) => p.category === 'stem') || data.parts[0];
      if (first) {
        setSelectedId(first.id);
        setCategory(first.category);
        if (initialStatuses[\`\${first.category}:\${first.id}\`]?.status === 'saved') {
          setPreview(\`/api/catalog/render/\${catalogFilename(first.category, first.id)}\`);
        } else {
          setPreview(null);
        }
      }
      appendLog(
        \`Manifiesto cargado: \${data.parts.length} piezas · \${alreadyOk} OK ya renderizadas · \${data.parts.length - alreadyOk} pendientes.\`
      );`
  ],
  [
    `  const selectedPart = useMemo(\n    () => parts.find((p) => p.id === selectedId) || null,\n    [parts, selectedId]\n  );`,
    `  const selectedPart = useMemo(
    () => parts.find((p) => p.id === selectedId) || null,
    [parts, selectedId]
  );

  const pendingParts = useMemo(
    () => parts.filter((p) => statuses[\`\${p.category}:\${p.id}\`]?.status !== 'saved'),
    [parts, statuses]
  );
  const savedTotal = parts.length - pendingParts.length;`
  ],
  [
    `              {manifest\n                ? \`\${manifest.parts.length} piezas reales · 4 ángulos por hoja · 1024×1024 · docs/parts-library/renders\`\n                : 'Cargando manifiesto…'}`,
    `              {manifest
                ? \`\${savedTotal}/\${manifest.parts.length} OK · \${pendingParts.length} pendientes · 4 ángulos (1024×1024) · docs/parts-library/renders\`
                : 'Cargando manifiesto…'}`
  ],
  [
    `        <div className="flex items-center gap-2">\n          <button\n            onClick={() => void loadManifest()}\n            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5"\n          >\n            <RefreshCw className="w-3.5 h-3.5" /> Recargar manifiesto\n          </button>\n          <a\n            href="/"\n            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs text-emerald-200"\n          >\n            Volver al estudio\n          </a>\n        </div>`,
    `        <div className="flex items-center gap-2">
          <button
            onClick={() => void runBatch(pendingParts, \`Pendientes (\${pendingParts.length})\`)}
            disabled={batchRunning || pendingParts.length === 0}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20 disabled:opacity-40"
            title="Renderiza y guarda automáticamente solo las piezas que faltan (salta las marcadas con OK)"
          >
            {batchRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>
              {pendingParts.length === 0
                ? '✓ Todas renderizadas (OK)'
                : \`⚡ Renderizar Pendientes (\${pendingParts.length})\`}
            </span>
          </button>
          <button
            onClick={() => void loadManifest()}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Recargar
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs text-emerald-200 cursor-pointer"
            >
              ← Volver al estudio
            </button>
          ) : (
            <a
              href="/"
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs text-emerald-200"
            >
              ← Volver al estudio
            </a>
          )}
        </div>`
  ],
  [
    `              <button\n                onClick={() => void runBatch(filtered, \`\${category} (\${filtered.length})\`)}\n                disabled={batchRunning || filtered.length === 0}\n                className="px-2 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-[10px] text-sky-200 disabled:opacity-40 flex items-center gap-1"\n              >\n                {batchRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}\n                Guardar categoría\n              </button>`,
    `              <button
                onClick={() => {
                  const catPending = filtered.filter((p) => statuses[\`\${p.category}:\${p.id}\`]?.status !== 'saved');
                  void runBatch(catPending.length > 0 ? catPending : filtered, \`\${category} (\${catPending.length || filtered.length})\`);
                }}
                disabled={batchRunning || filtered.length === 0}
                className="px-2 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-[10px] text-sky-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                {batchRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                Pend. categoría
              </button>`
  ],
  [
    `                  onClick={() => {\n                    setSelectedId(part.id);\n                    setPreview(null);\n                  }}`,
    `                  onClick={() => {
                    setSelectedId(part.id);
                    if (st === 'saved') {
                      setPreview(\`/api/catalog/render/\${catalogFilename(part.category, part.id)}?t=\${Date.now()}\`);
                    } else {
                      setPreview(null);
                    }
                  }}`
  ],
  [
    `                    {st === 'saved' ? (\n                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />\n                    ) : st === 'error' ? (\n                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />\n                    ) : st === 'rendering' || st === 'saving' ? (\n                      <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />\n                    ) : null}`,
    `                    {st === 'saved' ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-bold text-emerald-300 shrink-0">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        OK
                      </span>
                    ) : st === 'error' ? (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : st === 'rendering' || st === 'saving' ? (
                      <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[9px] font-medium text-amber-300 shrink-0">
                        Pendiente
                      </span>
                    )}`
  ],
]);

// 6. sculptTreeBuilder.ts: fix welded root origin, buttress valleys, branch collar & non-crushing Skin Welding
patch('src/engine/sculptTreeBuilder.ts', [
  [
    `  const maxT = 0.42; // Transición larga y gradual hacia arriba (elimina el escalón horizontal)`,
    `  const maxT = 0.38; // Transición orgánica gradual hacia arriba (elimina el escalón horizontal)`
  ],
  [
    `  const cappedFlute = Math.min(1.65, totalFlute);\n  const shapedFlute = cappedFlute * 0.65 - 0.10;`,
    `  const cappedFlute = Math.min(1.65, totalFlute);\n  const shapedFlute = cappedFlute * 0.56 - 0.15;`
  ],
  [
    `    // P0: sobre la SUPERFICIE del tronco en el punto de inserción (como el arranque de una rama)\n    const p0 = new THREE.Vector3(\n      baseOrigin.x + dirX * emergeR,\n      baseOrigin.y + attachY,\n      baseOrigin.z + dirZ * emergeR\n    );\n\n    // P1: justo fuera de la corteza, empezando a separarse del tronco (cuello visible)\n    const p1 = new THREE.Vector3(\n      baseOrigin.x + dirX * (emergeR * 1.18),\n      baseOrigin.y + attachY * 0.88,\n      baseOrigin.z + dirZ * (emergeR * 1.18)\n    );\n\n    // P2: rodilla exterior que cae al suelo (el "hombro" de la raíz, como el codo de una rama)\n    const d2 = emergeR + baseRadius * 0.75;\n    const p2 = new THREE.Vector3(\n      baseOrigin.x + dirX * d2 + perpX * (gnarlWave * 0.35),\n      baseOrigin.y + Math.max(0.08, attachY * 0.45),\n      baseOrigin.z + dirZ * d2 + perpZ * (gnarlWave * 0.35)\n    );`,
    `    // P0: anclado DENTRO del fuste para evitar cualquier grieta o desprendimiento en la unión\n    const p0 = new THREE.Vector3(\n      baseOrigin.x + dirX * (baseRadius * 0.36),\n      baseOrigin.y + attachY * 1.08,\n      baseOrigin.z + dirZ * (baseRadius * 0.36)\n    );\n\n    // P1: emerge suavemente a través de la cresta del contrafuerte formando el cuello de raíz\n    const p1 = new THREE.Vector3(\n      baseOrigin.x + dirX * (emergeR * 0.96),\n      baseOrigin.y + attachY * 0.72,\n      baseOrigin.z + dirZ * (emergeR * 0.96)\n    );\n\n    // P2: rodilla exterior que cae al suelo (el "hombro" de la raíz)\n    const d2 = emergeR + baseRadius * 0.56;\n    const p2 = new THREE.Vector3(\n      baseOrigin.x + dirX * d2 + perpX * (gnarlWave * 0.28),\n      baseOrigin.y + Math.max(0.06, attachY * 0.30),\n      baseOrigin.z + dirZ * d2 + perpZ * (gnarlWave * 0.28)\n    );`
  ],
  [
    `      parentWeld: {\n        center: new THREE.Vector3(baseOrigin.x, baseOrigin.y + attachY, baseOrigin.z),\n        radius: emergeR,\n        axis: new THREE.Vector3(0, 1, 0),\n      },`,
    `      parentWeld: {\n        center: new THREE.Vector3(baseOrigin.x, baseOrigin.y + attachY * 0.88, baseOrigin.z),\n        radius: emergeR * 1.04,\n        axis: new THREE.Vector3(0, 1, 0),\n      },`
  ],
  [
    `          // 1. Base más ancha en toda la unión + membrana extra en la parte superior (rellena el corte en V)\n          const upperWebBoost = Math.max(0, axilDot) * uCollar * 0.52;\n          const lowerShoulderBoost = Math.max(0, -axilDot) * uCollar * 0.22;\n          r *= collar.radialMult + collar.axialEllipseBoost + upperWebBoost + lowerShoulderBoost;\n\n          // 2. Deslizar suavemente la membrana superior hacia arriba por el tronco padre\n          if (uCollar > 0 && axilDot > 0) {\n            const webClimb = Math.pow(axilDot, 1.5) * uCollar * Math.min(pRad * 0.55, baseR * 0.85);\n            axilLiftX = pAxis.x * webClimb;\n            axilLiftY = pAxis.y * webClimb;\n            axilLiftZ = pAxis.z * webClimb;\n          }`,
    `          // 1. Base más ancha en toda la unión + membrana cóncava suave en la axila superior\n          const upperWebBoost = Math.max(0, axilDot) * uCollar * 0.34;\n          const lowerShoulderBoost = Math.max(0, -axilDot) * uCollar * 0.18;\n          r *= collar.radialMult + collar.axialEllipseBoost + upperWebBoost + lowerShoulderBoost;\n\n          // 2. Deslizar suavemente la membrana superior hacia arriba por el tronco padre sin aleta brusca\n          if (uCollar > 0 && axilDot > 0) {\n            const webClimb = Math.pow(axilDot, 1.6) * uCollar * Math.min(pRad * 0.36, baseR * 0.58);\n            axilLiftX = pAxis.x * webClimb;\n            axilLiftY = pAxis.y * webClimb;\n            axilLiftZ = pAxis.z * webClimb;\n          }`
  ],
  [
    `        const targetSkinR = parentWeld.radius * (opts.isLeaderContinuation ? 1.0 : opts.isTipFork ? 0.97 : 0.92);`,
    `        const targetSkinR = parentWeld.radius * (opts.isLeaderContinuation ? 1.0 : opts.isTipFork ? 0.98 : opts.isRoot ? 1.02 : 0.98);`
  ],
  [
    `            if (radDist > targetSkinR) {\n              weldedDist = THREE.MathUtils.lerp(radDist, targetSkinR, weldWeight);\n            }`,
    `            if (radDist > targetSkinR) {\n              // Suavizado progresivo sin aplastar ni estrangular el collar en t = 0.22\n              weldedDist = THREE.MathUtils.lerp(radDist, targetSkinR, weldWeight * 0.62);\n            }`
  ],
]);
