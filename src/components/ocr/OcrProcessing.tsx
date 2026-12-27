/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - OCR PROCESSING COMPONENT
 * Indicador de progreso de descarga del modelo e inferencia local PaddleOCR.js
 */

import React, { useEffect, useState } from 'react';
import { Cpu, RefreshCw, ShieldCheck, DownloadCloud } from 'lucide-react';
import { ocrInitializer, OcrInitProgress } from '../../services/ocr/ocrInitializer';

interface OcrProcessingProps {
  statusMessage?: string;
}

export const OcrProcessing: React.FC<OcrProcessingProps> = ({ statusMessage }) => {
  const [progress, setProgress] = useState<OcrInitProgress>(ocrInitializer.getProgress());

  useEffect(() => {
    const unsubscribe = ocrInitializer.subscribe((p) => setProgress(p));
    return () => unsubscribe();
  }, []);

  const displayMessage = statusMessage || progress.statusMessage || 'Procesando con PaddleOCR.js...';
  const percent = progress.progressPercent || 65;

  return (
    <div className="py-12 px-6 text-center space-y-6 max-w-md mx-auto">
      {/* Animated Icon Indicator */}
      <div className="relative w-20 h-20 mx-auto">
        <div className="w-20 h-20 rounded-3xl bg-blue-50 border-2 border-[#004DB3]/30 flex items-center justify-center animate-pulse">
          {progress.status === 'DOWNLOADING_MODELS' ? (
            <DownloadCloud className="w-10 h-10 text-[#004DB3] animate-bounce" />
          ) : (
            <Cpu className="w-10 h-10 text-[#004DB3]" />
          )}
        </div>
        <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#004DB3] text-white flex items-center justify-center shadow-md">
          <RefreshCw className="w-4 h-4 animate-spin" />
        </div>
      </div>

      {/* Progress Texts */}
      <div className="space-y-2">
        <h4 className="text-base font-bold text-slate-900">
          {progress.status === 'DOWNLOADING_MODELS'
            ? 'Descargando Modelos PaddleOCR'
            : progress.status === 'INITIALIZING'
            ? 'Inicializando Grafos ONNX'
            : 'Reconocimiento Óptico en Navegador'}
        </h4>
        <p className="text-xs text-slate-500 font-mono leading-relaxed">{displayMessage}</p>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden border border-slate-200">
          <div
            className="bg-gradient-to-r from-[#004DB3] to-emerald-500 h-full rounded-full transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
          <span>Inferencia Local WASM</span>
          <span>{percent}%</span>
        </div>
      </div>

      {/* Local execution guarantee pill */}
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-semibold text-emerald-800">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>100% Privado en Cliente · Cero APIs Externas</span>
      </div>
    </div>
  );
};
