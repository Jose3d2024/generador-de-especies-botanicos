import {
  Camera,
  PanelLeftClose,
  PanelLeftOpen,
  Maximize2,
  Save,
  Download,
} from 'lucide-react';
import {
  WORKSPACE_PHASE_ORDER,
  PHASE_META,
} from '../StudioPhaseWindow';
import type { StudioState } from '../../hooks/useStudioState';

export function StudioHeader({ studio }: { studio: StudioState }) {
  const {
    quality,
    historyMeta,
    activePhase,
    sidebarOpen,
    setSidebarOpen,
    selectPhase,
    viewportRef,
    showTempNotice,
    handleUndo,
    handleRedo,
    updateQuality,
    handleSaveNewLocalModel,
  } = studio;
  return (
<header className="shrink-0 bg-[#0d141d] border-b border-slate-800/80 px-2.5 py-1.5 flex items-center justify-between gap-2 z-40">
        {/* Left: Brand + Active Phase Window Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-bold tracking-tight text-xs text-emerald-400 whitespace-nowrap">
            Arborea Pro
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className={`px-2 py-1 rounded text-[10.5px] font-medium flex items-center gap-1 cursor-pointer border whitespace-nowrap transition-colors ${
              sidebarOpen
                ? 'bg-slate-800/90 hover:bg-slate-700 text-emerald-300 border-slate-700/80'
                : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border-emerald-500/45'
            }`}
            title="Mostrar / Ocultar ventana de fase activa (Tecla H)"
          >
            {sidebarOpen ? (
              <>
                <PanelLeftClose className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ocultar</span>
              </>
            ) : (
              <>
                <PanelLeftOpen className="w-3.5 h-3.5" />
                <span>{PHASE_META[activePhase].shortLabel}</span>
              </>
            )}
          </button>
        </div>

        {/* Center: Clean 8-Phase Switcher Bar */}
        <nav
          aria-label="Fases de estudio 3D"
          className="flex items-center gap-0.5 bg-[#080d14] border border-slate-800/90 rounded-lg p-0.5 overflow-x-auto studio-scroll min-w-0"
        >
          {WORKSPACE_PHASE_ORDER.map((p) => {
            const meta = PHASE_META[p];
            const isSelected = activePhase === p && sidebarOpen;
            return (
              <button
                key={p}
                type="button"
                onClick={() => selectPhase(p)}
                title={`${meta.title} — ${meta.subtitle}`}
                className={`px-2 py-1 rounded-md text-[10.5px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : activePhase === p
                    ? 'bg-slate-800/80 text-emerald-300 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70 font-medium'
                }`}
              >
                <span className="text-[11px] leading-none">{meta.icon}</span>
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Undo / Redo · Encuadrar · Guardar · Exportar */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!historyMeta.canUndo}
            title="Deshacer último cambio (Ctrl+Z)"
            className={`px-1.5 py-1 rounded text-[10.5px] font-medium border transition-colors ${
              historyMeta.canUndo
                ? 'bg-[#121c2c] border-slate-700 text-slate-200 hover:border-sky-400/60 hover:text-white cursor-pointer'
                : 'bg-[#0e1522] border-slate-800/70 text-slate-600 cursor-not-allowed'
            }`}
          >
            ↩️
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!historyMeta.canRedo}
            title="Rehacer cambio deshecho (Ctrl+Y / Ctrl+Shift+Z)"
            className={`px-1.5 py-1 rounded text-[10.5px] font-medium border transition-colors ${
              historyMeta.canRedo
                ? 'bg-[#121c2c] border-slate-700 text-slate-200 hover:border-sky-400/60 hover:text-white cursor-pointer'
                : 'bg-[#0e1522] border-slate-800/70 text-slate-600 cursor-not-allowed'
            }`}
          >
            ↪️
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !(quality.shadowsEnabled ?? true);
              updateQuality('shadowsEnabled', next);
              showTempNotice(next ? 'Sombras solares 3D activadas' : 'Sombras solares 3D desactivadas');
            }}
            className={`px-2 py-1 rounded border text-[10.5px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              quality.shadowsEnabled ?? true
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 hover:bg-amber-500/30'
                : 'bg-[#121c2c] border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
            title="Activar / Desactivar sombras proyectadas del Sol en el visor 3D"
          >
            <span>🌓</span>
            <span className="hidden xl:inline">Sombras {quality.shadowsEnabled ?? true ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !quality.showCompassSolar;
              updateQuality('showCompassSolar', next);
              showTempNotice(
                next ? 'Bola y brújula 3D del Sol visibles' : 'Bola 3D del Sol oculta (OFF)'
              );
            }}
            className={`px-2 py-1 rounded border text-[10.5px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              quality.showCompassSolar
                ? 'bg-yellow-500/25 border-yellow-400/60 text-yellow-200 hover:bg-yellow-500/35'
                : 'bg-[#121c2c] border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
            title="Mostrar / Ocultar la bola amarilla del Sol y rosa de los vientos en el visor 3D"
          >
            <span>☀️</span>
            <span className="hidden xl:inline">Sol 3D {quality.showCompassSolar ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => viewportRef.current?.setCameraPreset('overview')}
            className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 text-[10.5px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Encuadrar modelo completo (Tecla F)"
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden xl:inline">Encuadrar</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveNewLocalModel()}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-semibold text-[10.5px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Guardar modelo actual en tu biblioteca local"
          >
            <Save className="w-3 h-3" />
            <span className="hidden lg:inline">Guardar</span>
          </button>

          <details className="relative group">
            <summary className="list-none px-2 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[10.5px] flex items-center gap-1 cursor-pointer whitespace-nowrap">
              <Download className="w-3 h-3" />
              <span>Exportar</span>
              <span className="text-[9px]">▾</span>
            </summary>
            <div className="absolute right-0 mt-1.5 w-48 bg-[#0f1722] border border-slate-700 rounded-lg shadow-2xl p-2 z-50 space-y-1">
              <button
                type="button"
                onClick={() => viewportRef.current?.exportGLB()}
                className="w-full text-left px-2.5 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-xs flex items-center justify-between cursor-pointer"
              >
                <span>Exportar Malla .GLB</span>
                <span className="text-[10px] font-mono">3D</span>
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.exportOBJ()}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 text-xs flex items-center justify-between cursor-pointer"
              >
                <span>Exportar Malla .OBJ</span>
                <span className="text-[10px] font-mono text-slate-400">CAD</span>
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.captureSnapshot()}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-800 text-slate-200 text-xs flex items-center justify-between cursor-pointer"
              >
                <span>Capturar Imagen .PNG</span>
                <Camera className="w-3.5 h-3.5 text-emerald-400" />
              </button>
            </div>
          </details>
        </div>
      </header>
  );
}
