import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  X, Upload, RotateCw, Check, Sun, Eye, Layers, SlidersHorizontal, 
  Sparkles, Palette, Download, Wand2, RefreshCw
} from 'lucide-react';
import {
  generateProceduralMapNoise,
  ProceduralBlendMode,
  ProceduralNoiseType,
} from '../utils/proceduralMapNoise';

export type PBRMapType = 'albedo' | 'normal' | 'roughness' | 'displacement' | 'ao';

interface PBRMapEditorModalProps {
  mapType: PBRMapType;
  title: string;
  sourceCanvas: HTMLCanvasElement | null;
  onClose: () => void;
  onApply: (canvas: HTMLCanvasElement, dataUrl: string) => void;
}

export const PBRMapEditorModal: React.FC<PBRMapEditorModalProps> = ({
  mapType,
  title,
  sourceCanvas,
  onClose,
  onApply,
}) => {
  const [tintColor, setTintColor] = useState<string>('#38bdf8');
  const [tintAmount, setTintAmount] = useState<number>(0);
  const [hueShift, setHueShift] = useState<number>(0);
  const [saturation, setSaturation] = useState<number>(1);
  const [brightness, setBrightness] = useState<number>(1);
  const [contrast, setContrast] = useState<number>(1);
  const [invert, setInvert] = useState<boolean>(false);
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [noiseType, setNoiseType] = useState<ProceduralNoiseType>('fbm');
  const [noiseScale, setNoiseScale] = useState(8);
  const [noiseOctaves, setNoiseOctaves] = useState(4);
  const [noisePersistence, setNoisePersistence] = useState(0.5);
  const [noiseLacunarity, setNoiseLacunarity] = useState(2);
  const [noiseAmount, setNoiseAmount] = useState(0.35);
  const [noiseSeed, setNoiseSeed] = useState(1247);
  const [noiseBlendMode, setNoiseBlendMode] = useState<ProceduralBlendMode>('mix');
  const [noiseColor, setNoiseColor] = useState('#8b7662');
  const [uploadedCanvas, setUploadedCanvas] = useState<HTMLCanvasElement | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeSourceCanvas = uploadedCanvas || sourceCanvas;
  const noiseField = useMemo(
    () =>
      noiseEnabled && activeSourceCanvas
        ? generateProceduralMapNoise(activeSourceCanvas.width, activeSourceCanvas.height, {
            type: noiseType,
            scale: noiseScale,
            octaves: noiseOctaves,
            persistence: noisePersistence,
            lacunarity: noiseLacunarity,
            seed: noiseSeed,
          })
        : null,
    [
      activeSourceCanvas?.width,
      activeSourceCanvas?.height,
      noiseEnabled,
      noiseType,
      noiseScale,
      noiseOctaves,
      noisePersistence,
      noiseLacunarity,
      noiseSeed,
    ]
  );

  // Render adjusted canvas in real time
  useEffect(() => {
    if (!activeSourceCanvas || !previewCanvasRef.current) return;
    const dest = previewCanvasRef.current;
    dest.width = activeSourceCanvas.width;
    dest.height = activeSourceCanvas.height;
    const dCtx = dest.getContext('2d');
    if (!dCtx) return;

    dCtx.drawImage(activeSourceCanvas, 0, 0);

    // Apply adjustments directly on pixel data
    const imgData = dCtx.getImageData(0, 0, dest.width, dest.height);
    const data = imgData.data;
    const tintR = parseInt(tintColor.slice(1, 3), 16) || 255;
    const tintG = parseInt(tintColor.slice(3, 5), 16) || 255;
    const tintB = parseInt(tintColor.slice(5, 7), 16) || 255;
    const noiseR = parseInt(noiseColor.slice(1, 3), 16) || 255;
    const noiseG = parseInt(noiseColor.slice(3, 5), 16) || 255;
    const noiseB = parseInt(noiseColor.slice(5, 7), 16) || 255;
    const blendNoise = (base: number, layer: number): number => {
      if (noiseBlendMode === 'add') {
        return Math.min(255, Math.max(0, base + (layer - 127.5) * noiseAmount * 2));
      }
      if (noiseBlendMode === 'multiply') {
        return Math.min(255, Math.max(0, base * (1 + ((layer / 255) - 0.5) * noiseAmount * 2)));
      }
      return base * (1 - noiseAmount) + layer * noiseAmount;
    };

    // Fast inline adjustment
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (invert) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }

      // Brightness & contrast
      if (brightness !== 1) {
        r = Math.min(255, Math.max(0, r * brightness));
        g = Math.min(255, Math.max(0, g * brightness));
        b = Math.min(255, Math.max(0, b * brightness));
      }

      if (contrast !== 1) {
        r = Math.min(255, Math.max(0, (r - 128) * contrast + 128));
        g = Math.min(255, Math.max(0, (g - 128) * contrast + 128));
        b = Math.min(255, Math.max(0, (b - 128) * contrast + 128));
      }

      // Tint color
      if (tintAmount > 0 && mapType === 'albedo') {
        r = Math.round(r * (1 - tintAmount) + tintR * tintAmount);
        g = Math.round(g * (1 - tintAmount) + tintG * tintAmount);
        b = Math.round(b * (1 - tintAmount) + tintB * tintAmount);
      }

      if (noiseField) {
        const pixelIndex = i / 4;
        const noise = noiseField[pixelIndex];
        if (mapType === 'normal') {
          const x = pixelIndex % dest.width;
          const y = Math.floor(pixelIndex / dest.width);
          const left = noiseField[y * dest.width + (x === 0 ? dest.width - 1 : x - 1)];
          const right = noiseField[y * dest.width + (x + 1 === dest.width ? 0 : x + 1)];
          const up = noiseField[(y === 0 ? dest.height - 1 : y - 1) * dest.width + x];
          const down = noiseField[(y + 1 === dest.height ? 0 : y + 1) * dest.width + x];
          let nx = (r / 127.5 - 1) - (right - left) * dest.width * noiseAmount * 0.08;
          let ny = (g / 127.5 - 1) - (down - up) * dest.height * noiseAmount * 0.08;
          let nz = b / 127.5 - 1;
          const length = Math.hypot(nx, ny, nz) || 1;
          nx /= length;
          ny /= length;
          nz /= length;
          r = (nx + 1) * 127.5;
          g = (ny + 1) * 127.5;
          b = (nz + 1) * 127.5;
        } else if (mapType === 'albedo' && noiseBlendMode === 'mix') {
          const colorWeight = noiseAmount * noise;
          r = r * (1 - colorWeight) + noiseR * colorWeight;
          g = g * (1 - colorWeight) + noiseG * colorWeight;
          b = b * (1 - colorWeight) + noiseB * colorWeight;
        } else {
          const layerR = noise * 255;
          const layerG = noise * 255;
          const layerB = noise * 255;
          r = blendNoise(r, layerR);
          g = blendNoise(g, layerG);
          b = blendNoise(b, layerB);
        }
      }

      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }

    dCtx.putImageData(imgData, 0, 0);
  }, [
    activeSourceCanvas,
    tintColor,
    tintAmount,
    noiseColor,
    hueShift,
    saturation,
    brightness,
    contrast,
    invert,
    mapType,
    noiseAmount,
    noiseBlendMode,
    noiseField,
  ]);

  const handleApply = () => {
    if (!previewCanvasRef.current) return;
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = previewCanvasRef.current.width;
    finalCanvas.height = previewCanvasRef.current.height;
    finalCanvas.getContext('2d')?.drawImage(previewCanvasRef.current, 0, 0);
    onApply(finalCanvas, finalCanvas.toDataURL('image/png'));
    onClose();
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) return;
        context.drawImage(img, 0, 0);
        setUploadedCanvas(canvas);
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-[#0c141f] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#101b2a]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                Editor de Mapa PBR: <span className="text-emerald-400 uppercase font-mono text-xs">{title}</span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Ajuste directo de niveles, tinte, contraste e importación de texturas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[75vh] overflow-y-auto custom-scrollbar">
          {/* Canvas Preview */}
          <div className="flex flex-col items-center justify-center bg-[#070c13] border border-slate-800 rounded-xl p-3 min-h-[260px] relative overflow-hidden">
            <canvas
              ref={previewCanvasRef}
              className="max-h-[250px] max-w-full rounded shadow-lg object-contain border border-slate-700/60"
            />
            <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/70 backdrop-blur-sm text-[10px] font-mono text-slate-300 border border-slate-800">
              {activeSourceCanvas ? `${activeSourceCanvas.width} × ${activeSourceCanvas.height} px` : 'Sin textura'}
            </div>
          </div>

          {/* Tools & Sliders */}
          <div className="space-y-3">
            {/* Upload image button */}
            <label className="flex items-center justify-center gap-2 w-full py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Reemplazar por imagen externa...</span>
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>

            <div className="p-2.5 rounded-lg bg-[#111a27] border border-emerald-500/25 space-y-2">
              <label className="flex items-center justify-between text-[11px] font-semibold text-slate-200 cursor-pointer">
                <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-emerald-400" /> Capa de ruido / fractal</span>
                <input
                  type="checkbox"
                  checked={noiseEnabled}
                  onChange={(e) => setNoiseEnabled(e.target.checked)}
                  className="accent-emerald-500 w-4 h-4 cursor-pointer"
                />
              </label>
              {noiseEnabled && (
                <div className="space-y-2 pt-1">
                  <select
                    value={noiseType}
                    onChange={(e) => setNoiseType(e.target.value as ProceduralNoiseType)}
                    className="w-full rounded-md bg-slate-900 border border-slate-700 px-2 py-1.5 text-[11px] text-slate-200"
                  >
                    <option value="fbm">Fractal fBm (orgánico)</option>
                    <option value="turbulence">Turbulencia fractal</option>
                    <option value="ridged">Fractal de crestas</option>
                    <option value="cellular">Worley / celular</option>
                    <option value="marble">Mármol distorsionado</option>
                  </select>
                  {[
                    { label: 'Escala / frecuencia', value: noiseScale, min: 1, max: 64, step: 1, set: setNoiseScale },
                    { label: 'Octavas', value: noiseOctaves, min: 1, max: 8, step: 1, set: setNoiseOctaves },
                    { label: 'Persistencia', value: noisePersistence, min: 0.1, max: 0.9, step: 0.05, set: setNoisePersistence },
                    { label: 'Lacunarity', value: noiseLacunarity, min: 1.2, max: 3.5, step: 0.1, set: setNoiseLacunarity },
                    { label: 'Intensidad', value: noiseAmount, min: 0, max: 1, step: 0.02, set: setNoiseAmount },
                  ].map((control) => (
                    <label key={control.label} className="block space-y-0.5">
                      <span className="flex justify-between text-[10px] text-slate-400">
                        <span>{control.label}</span>
                        <span className="font-mono text-emerald-400">{control.value.toFixed(control.step < 1 ? 2 : 0)}</span>
                      </span>
                      <input
                        type="range"
                        min={control.min}
                        max={control.max}
                        step={control.step}
                        value={control.value}
                        onChange={(e) => control.set(Number(e.target.value))}
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </label>
                  ))}
                  <div className="flex items-center gap-2">
                    <label className="flex-1 text-[10px] text-slate-400">
                      Semilla
                      <input
                        type="number"
                        min={0}
                        max={999999}
                        value={noiseSeed}
                        onChange={(e) => setNoiseSeed(Number(e.target.value) || 0)}
                        className="mt-0.5 w-full rounded-md bg-slate-900 border border-slate-700 px-2 py-1 text-[11px] text-slate-200"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setNoiseSeed(Math.floor(Math.random() * 999999))}
                      className="mt-4 p-1.5 rounded-md border border-slate-700 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/50"
                      title="Generar otra semilla"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    {mapType === 'albedo' && noiseBlendMode === 'mix' && (
                      <label className="mt-4 flex items-center gap-1 text-[10px] text-slate-400">
                        Color
                        <input
                          type="color"
                          value={noiseColor}
                          onChange={(e) => setNoiseColor(e.target.value)}
                          className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    )}
                  </div>
                  {mapType !== 'normal' && (
                    <label className="block text-[10px] text-slate-400">
                      Modo de mezcla
                      <select
                        value={noiseBlendMode}
                        onChange={(e) => setNoiseBlendMode(e.target.value as ProceduralBlendMode)}
                        className="mt-0.5 w-full rounded-md bg-slate-900 border border-slate-700 px-2 py-1.5 text-[11px] text-slate-200"
                      >
                        <option value="mix">Mezclar</option>
                        <option value="add">Aditivo</option>
                        <option value="multiply">Multiplicar</option>
                      </select>
                    </label>
                  )}
                  <p className="text-[9px] leading-snug text-slate-500">
                    El mismo generador funciona en todos los mapas; en Normal convierte el fractal en relieve tangente.
                  </p>
                </div>
              )}
            </div>

            {mapType === 'albedo' && (
              <div className="p-2.5 rounded-lg bg-[#111a27] border border-slate-800 space-y-2">
                <span className="text-[11px] font-semibold text-slate-300 block">Tinte de Color (Albedo Tint)</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={tintColor}
                    onChange={(e) => setTintColor(e.target.value)}
                    className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Intensidad tinte</span>
                      <span>{Math.round(tintAmount * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={tintAmount}
                      onChange={(e) => setTintAmount(Number(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Brightness */}
            <div className="p-2.5 rounded-lg bg-[#111a27] border border-slate-800 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300 font-medium">
                <span>Brillo / Exposición</span>
                <span className="font-mono text-emerald-400">{(brightness * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.05}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Contrast */}
            <div className="p-2.5 rounded-lg bg-[#111a27] border border-slate-800 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300 font-medium">
                <span>Contraste</span>
                <span className="font-mono text-emerald-400">{(contrast * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.05}
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Invert */}
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#111a27] border border-slate-800 text-xs text-slate-300 cursor-pointer hover:border-slate-700">
              <span>Invertir Valores (Invert Map)</span>
              <input
                type="checkbox"
                checked={invert}
                onChange={(e) => setInvert(e.target.checked)}
                className="accent-emerald-500 w-4 h-4 cursor-pointer"
              />
            </label>

            {/* Reset button */}
            <button
              type="button"
              onClick={() => {
                setTintAmount(0);
                setHueShift(0);
                setSaturation(1);
                setBrightness(1);
                setContrast(1);
                setInvert(false);
                setNoiseEnabled(false);
                setNoiseType('fbm');
                setNoiseScale(8);
                setNoiseOctaves(4);
                setNoisePersistence(0.5);
                setNoiseLacunarity(2);
                setNoiseAmount(0.35);
                setNoiseSeed(1247);
                setNoiseBlendMode('mix');
                setNoiseColor('#8b7662');
              }}
              className="w-full py-1.5 text-center text-[11px] text-slate-400 hover:text-slate-200 underline cursor-pointer"
            >
              Restablecer ajustes de este mapa
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-800 bg-[#101b2a]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-semibold cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            <Check className="w-3.5 h-3.5" />
            Aplicar Cambios al Mapa
          </button>
        </div>
      </div>
    </div>
  );
};
