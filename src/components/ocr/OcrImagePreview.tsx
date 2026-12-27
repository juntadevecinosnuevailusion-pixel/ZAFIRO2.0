/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - OCR IMAGE PREVIEW & REGION SELECTION
 * Vista previa de fotografía capturada, recorte interactivo y pre-procesamiento
 */

import React, { useState, useRef } from 'react';
import {
  RotateCcw,
  Sparkles,
  Crop,
  Check,
  Sliders,
  Maximize2
} from 'lucide-react';
import { ImagePreprocessingOptions, BoundingBox } from '../../services/ocr/ocrTypes';

interface OcrImagePreviewProps {
  imageDataUrl: string;
  onConfirmProcess: (options: ImagePreprocessingOptions) => void;
  onRetake: () => void;
  isProcessing?: boolean;
}

export const OcrImagePreview: React.FC<OcrImagePreviewProps> = ({
  imageDataUrl,
  onConfirmProcess,
  onRetake,
  isProcessing = false
}) => {
  const [grayscale, setGrayscale] = useState(true);
  const [sharpen, setSharpen] = useState(true);
  const [contrastBoost, setContrastBoost] = useState(true);
  const [isCropping, setIsCropping] = useState(false);
  const [cropBox, setCropBox] = useState<BoundingBox | undefined>(undefined);

  // Simple percentage crop presets for packing operators
  const applyCropPreset = (type: 'TOP' | 'MIDDLE' | 'BOTTOM' | 'FULL') => {
    if (type === 'FULL') {
      setCropBox(undefined);
      setIsCropping(false);
      return;
    }
    // Estimated ROI percentages
    const img = new Image();
    img.src = imageDataUrl;
    const w = img.naturalWidth || 1280;
    const h = img.naturalHeight || 720;

    if (type === 'TOP') {
      setCropBox({ x: 0, y: 0, width: w, height: Math.round(h * 0.5) });
    } else if (type === 'MIDDLE') {
      setCropBox({ x: 0, y: Math.round(h * 0.25), width: w, height: Math.round(h * 0.5) });
    } else if (type === 'BOTTOM') {
      setCropBox({ x: 0, y: Math.round(h * 0.5), width: w, height: Math.round(h * 0.5) });
    }
    setIsCropping(true);
  };

  const handleStartProcess = () => {
    onConfirmProcess({
      grayscale,
      sharpen,
      contrast: contrastBoost ? 1.3 : 1.0,
      cropBox
    });
  };

  return (
    <div className="space-y-4">
      {/* Image Preview Box */}
      <div className="relative aspect-4/3 sm:aspect-16/10 bg-slate-950 rounded-2xl overflow-hidden border border-slate-700 flex items-center justify-center">
        <img
          src={imageDataUrl}
          alt="Captura para OCR"
          className={`w-full h-full object-contain ${grayscale ? 'filter grayscale' : ''} ${
            contrastBoost ? 'contrast-125' : ''
          }`}
        />

        {/* Badge of applied filters */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-mono font-bold bg-slate-900/80 text-white px-2 py-0.5 rounded backdrop-blur-xs border border-white/10">
            FOTO LISTA
          </span>
          {cropBox && (
            <span className="text-[10px] font-mono font-bold bg-amber-400 text-slate-950 px-2 py-0.5 rounded">
              ZONA RECORTADA
            </span>
          )}
        </div>
      </div>

      {/* Enhancement Controls Bar */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700 font-semibold">
          <Sliders className="w-4 h-4 text-[#004DB3]" />
          <span>Filtros de Mejora:</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setGrayscale(!grayscale)}
            className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer text-xs ${
              grayscale
                ? 'bg-[#004DB3] text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
            }`}
          >
            Escala de Grises
          </button>

          <button
            type="button"
            onClick={() => setContrastBoost(!contrastBoost)}
            className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer text-xs ${
              contrastBoost
                ? 'bg-[#004DB3] text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
            }`}
          >
            Realce Contraste
          </button>

          <button
            type="button"
            onClick={() => setSharpen(!sharpen)}
            className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer text-xs ${
              sharpen
                ? 'bg-[#004DB3] text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
            }`}
          >
            Filtro Enfoque
          </button>
        </div>

        {/* Quick Crop Presets */}
        <div className="flex items-center gap-1.5 pt-1 sm:pt-0 w-full sm:w-auto border-t sm:border-t-0 border-slate-200">
          <span className="text-[11px] text-slate-500 font-medium">Recorte:</span>
          <button
            type="button"
            onClick={() => applyCropPreset('FULL')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
              !cropBox ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
            }`}
          >
            Completa
          </button>
          <button
            type="button"
            onClick={() => applyCropPreset('TOP')}
            className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-200 hover:bg-slate-300 text-slate-700 transition cursor-pointer"
          >
            Superior
          </button>
          <button
            type="button"
            onClick={() => applyCropPreset('MIDDLE')}
            className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-200 hover:bg-slate-300 text-slate-700 transition cursor-pointer"
          >
            Centro
          </button>
        </div>
      </div>

      {/* Main Buttons */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onRetake}
          disabled={isProcessing}
          className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Volver a Fotografiar</span>
        </button>

        <button
          type="button"
          onClick={handleStartProcess}
          disabled={isProcessing}
          className="px-6 py-3 bg-[#004DB3] hover:bg-[#003d8f] disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-900/20 flex items-center gap-2 cursor-pointer transition transform active:scale-98"
        >
          <Sparkles className="w-4 h-4 text-blue-200" />
          <span>Reconocer Texto con PaddleOCR</span>
        </button>
      </div>
    </div>
  );
};
