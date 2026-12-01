import {
  PhotoSculptBlueprint,
} from '../../types/botany';

import {
  ImageVisionFeatures,
  PreparedPlantImage,
} from './aiTypes';

import {
  detectBotanicalKingdomFromPhoto,
} from './kingdomDetection';

import {
  extractPhotoSculptBlueprint,
} from './photoSculpt';

import {
  extractVisionFeaturesFromCanvas,
} from './visionFeatures';

export async function preparePlantImageForAI(file: File): Promise<PreparedPlantImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WEBP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo decodificar la imagen seleccionada.'));
    image.src = rawDataUrl;
  });

  const maxDimension = 1024;
  let targetW = img.naturalWidth || img.width || 1024;
  let targetH = img.naturalHeight || img.height || 1024;

  if (targetW > maxDimension || targetH > maxDimension) {
    const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
    targetW = Math.max(64, Math.round(targetW * ratio));
    targetH = Math.max(64, Math.round(targetH * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo preparar el lienzo de análisis de imagen.');
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  const rawVisionFeatures = extractVisionFeaturesFromCanvas(ctx, targetW, targetH);
  const rawPhotoSculpt = extractPhotoSculptBlueprint(ctx, targetW, targetH, rawVisionFeatures) as PhotoSculptBlueprint & {
    __debugMaskDataUrl?: string;
    __debugColorGridDataUrl?: string;
    __foregroundCoveragePct?: number;
    __cleanPalette?: Partial<ImageVisionFeatures>;
  };
  const {
    __debugMaskDataUrl: debugMaskDataUrl,
    __debugColorGridDataUrl: debugColorGridDataUrl,
    __foregroundCoveragePct: foregroundCoveragePct,
    __cleanPalette: cleanPalette,
    ...photoSculptData
  } = rawPhotoSculpt;

  const visionFeatures: ImageVisionFeatures = {
    ...rawVisionFeatures,
    ...(cleanPalette || {}),
  };

  // Keep local Flood-Fill scan at full 1024px HD, while sending a fast 512px JPEG to the VLM (just like before when Cloud & Ollama responded in 4s without timeouts!)
  const sendMaxDim = 512;
  let sendW = targetW;
  let sendH = targetH;
  if (sendW > sendMaxDim || sendH > sendMaxDim) {
    const sRatio = Math.min(sendMaxDim / sendW, sendMaxDim / sendH);
    sendW = Math.max(64, Math.round(sendW * sRatio));
    sendH = Math.max(64, Math.round(sendH * sRatio));
  }
  const sendCanvas = document.createElement('canvas');
  sendCanvas.width = sendW;
  sendCanvas.height = sendH;
  const sendCtx = sendCanvas.getContext('2d')!;
  sendCtx.fillStyle = '#0f172a';
  sendCtx.fillRect(0, 0, sendW, sendH);
  sendCtx.drawImage(img, 0, 0, sendW, sendH);

  const outputMime: 'image/jpeg' = 'image/jpeg';
  const compressedDataUrl = sendCanvas.toDataURL(outputMime, 0.82);
  const base64Payload = compressedDataUrl.split(',')[1] || '';

  const stage1 = detectBotanicalKingdomFromPhoto(visionFeatures, photoSculptData, file.name);

  return {
    previewDataUrl: rawDataUrl,
    imageBase64: base64Payload,
    mimeType: outputMime,
    fileName: file.name.replace(/\.[^.]+$/, ''),
    visionFeatures,
    photoSculptData,
    debugMaskDataUrl,
    debugColorGridDataUrl,
    scanResolution: `${targetW}×${targetH}`,
    foregroundCoveragePct,
    detectedKingdom: stage1.kingdom,
    detectedSubfamily: stage1.subfamily,
    detectedConfidencePct: stage1.confidencePct,
    detectedKingdomReason: stage1.reason,
  };
}
