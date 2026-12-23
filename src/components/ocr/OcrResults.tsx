/**
 * ZAFIRO GESTIÓN DE FRÍO - OCR RESULTS COMPONENT
 * Visualización de texto reconocido, puntuaciones de confianza y resolución de ambigüedades
 */

import React, { useState } from 'react';
import {
  Check,
  AlertTriangle,
  HelpCircle,
  FileText,
  Clock,
  Cpu,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { OcrRecognizedLine, FolioCandidateItem } from '../../services/ocr/ocrTypes';

interface OcrResultsProps {
  lines: OcrRecognizedLine[];
  candidates?: FolioCandidateItem[];
  selectedCandidate?: string;
  onSelectCandidate?: (candidate: string) => void;
  metrics?: {
    totalMs: number;
    detMs: number;
    recMs: number;
  };
  engineInfo?: {
    modelDet: string;
    modelRec: string;
    backend: string;
    sdkVersion: string;
  };
}

export const OcrResults: React.FC<OcrResultsProps> = ({
  lines,
  candidates = [],
  selectedCandidate,
  onSelectCandidate,
  metrics,
  engineInfo
}) => {
  const [showRawLines, setShowRawLines] = useState(false);

  return (
    <div className="space-y-4">
      {/* Ambiguity Resolution Panel if multiple candidates or ambiguous characters */}
      {candidates.length > 1 && (
        <div className="bg-amber-50/80 border border-amber-300 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Se detectaron números posibles en la etiqueta. Seleccione el número de FOLIO correcto:</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {candidates.map((c, idx) => {
              const isSelected = selectedCandidate === c.folio;
              return (
                <button
                  key={c.id || idx}
                  type="button"
                  onClick={() => onSelectCandidate?.(c.folio)}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'bg-white border-[#004DB3] shadow-sm ring-2 ring-[#004DB3]/20'
                      : 'bg-white/80 border-amber-200 hover:border-amber-400'
                  }`}
                >
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 block">
                      {c.folio}
                    </span>
                    <span className="text-[10px] text-slate-500 block truncate max-w-[180px]">
                      {c.sourceLine || 'Detectado en etiqueta'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                        c.confidence === 'ALTA'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.confidence === 'MEDIA'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {c.confidence} ({(c.rawScore * 100).toFixed(0)}%)
                    </span>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-[#004DB3] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Ambiguity alternatives notice */}
          {candidates.some((c) => c.ambiguities && c.ambiguities.alternatives && c.ambiguities.alternatives.length > 0) && (
            <p className="text-[11px] text-amber-700 italic">
              * Nota: Caracteres similares (0/O, 1/I, 5/S, 8/B) preservados exactamente como fueron impresos en la etiqueta sin alteración automática.
            </p>
          )}
        </div>
      )}

      {/* Engine Technical Details & Metrics Bar */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-600">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#004DB3]" />
          <span>PaddleOCR.js ({engineInfo?.modelDet || 'PP-OCRv5'} + {engineInfo?.modelRec || 'Mobile'})</span>
        </div>

        <div className="flex items-center gap-3">
          {metrics && (
            <div className="flex items-center gap-1 text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              <span>{metrics.totalMs} ms</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowRawLines(!showRawLines)}
            className="text-xs font-sans font-semibold text-[#004DB3] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{lines.length} líneas OCR</span>
            {showRawLines ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible raw recognized text lines */}
      {showRawLines && (
        <div className="max-h-48 overflow-y-auto space-y-1.5 p-3 bg-slate-900 rounded-2xl text-xs font-mono text-slate-200 border border-slate-800">
          {lines.map((l, i) => (
            <div key={l.id || i} className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-1">
              <span className="truncate">{l.text}</span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                  l.confidenceLevel === 'ALTA'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    : l.confidenceLevel === 'MEDIA'
                    ? 'bg-amber-950 text-amber-300 border border-amber-800'
                    : 'bg-rose-950 text-rose-300 border border-rose-800'
                }`}
              >
                {(l.score * 100).toFixed(0)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
