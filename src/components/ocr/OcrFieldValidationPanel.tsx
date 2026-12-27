// ============================================================================
// ZAFIRO 2.0 — PANEL DE VALIDACIÓN OCR (RECONOCIDO / REQUIERE REVISIÓN / NO RECONOCIDO)
// Optimizado para terreno (1 mano, guantes >=52px, luz solar alto contraste):
// - En móvil muestra campos en 1 sola columna grande con tipografía tabular.
// - Destaca ARRIBA los campos REQUIERE_REVISION y NO_RECONOCIDO.
// - Muestra dato reconocido, confianza, imagen original, corrección manual y confirmación obligatoria.
// - Nunca guarda como confirmado un campo sin verificación explícita del operador.
// ============================================================================

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ZoomIn,
  ShieldCheck,
  Edit3,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { OcrFieldValidationStatus, ValidatedOcrField } from '../../services/ocr/ocrTypes';

export interface OcrFieldValidationPanelProps {
  fields: Record<string, ValidatedOcrField<any>>;
  values: Record<string, string | number | undefined>;
  onChangeValue: (fieldKey: string, nextValue: string) => void;
  originalImageUrl?: string | null;
  profileUsed?: string;
  operatorConfirmed: boolean;
  onToggleOperatorConfirmed: (checked: boolean) => void;
  requiredKeys?: string[];
}

const STATUS_BADGE: Record<
  OcrFieldValidationStatus,
  { label: string; className: string; cardClass: string; icon: any }
> = {
  RECONOCIDO: {
    label: 'RECONOCIDO',
    className: 'bg-emerald-100 text-emerald-950 border-emerald-500',
    cardClass: 'bg-white border-emerald-400',
    icon: CheckCircle2
  },
  REQUIERE_REVISION: {
    label: 'REVISAR',
    className: 'bg-amber-100 text-amber-950 border-amber-500',
    cardClass: 'bg-amber-50/70 border-amber-500',
    icon: AlertTriangle
  },
  NO_RECONOCIDO: {
    label: 'NO RECONOCIDO',
    className: 'bg-rose-100 text-rose-950 border-rose-500',
    cardClass: 'bg-rose-50/70 border-rose-500',
    icon: XCircle
  }
};

export const OcrFieldValidationPanel: React.FC<OcrFieldValidationPanelProps> = ({
  fields,
  values,
  onChangeValue,
  originalImageUrl,
  profileUsed,
  operatorConfirmed,
  onToggleOperatorConfirmed,
  requiredKeys = []
}) => {
  const [zoomOpen, setZoomOpen] = useState(false);

  const entriesWithStatus = Object.entries(fields).map(([key, fld]) => {
    const val = values[key] ?? '';
    const isEmpty = String(val).trim() === '' || (typeof val === 'number' && val <= 0);
    const effectiveStatus: OcrFieldValidationStatus = isEmpty
      ? 'NO_RECONOCIDO'
      : fld.status === 'NO_RECONOCIDO'
      ? 'REQUIERE_REVISION'
      : fld.status;

    return { key, fld, val, effectiveStatus };
  });

  // Priorizar arriba ONLY los campos REQUIERE_REVISION o NO_RECONOCIDO
  const attentionEntries = entriesWithStatus.filter(
    e => e.effectiveStatus === 'NO_RECONOCIDO' || e.effectiveStatus === 'REQUIERE_REVISION'
  );
  const recognizedEntries = entriesWithStatus.filter(e => e.effectiveStatus === 'RECONOCIDO');

  const [showRecognized, setShowRecognized] = useState(attentionEntries.length === 0);

  const stats = {
    RECONOCIDO: recognizedEntries.length,
    REQUIERE_REVISION: entriesWithStatus.filter(e => e.effectiveStatus === 'REQUIERE_REVISION').length,
    NO_RECONOCIDO: entriesWithStatus.filter(e => e.effectiveStatus === 'NO_RECONOCIDO').length
  };

  const renderFieldCard = ({
    key,
    fld,
    val,
    effectiveStatus
  }: {
    key: string;
    fld: ValidatedOcrField<any>;
    val: string | number;
    effectiveStatus: OcrFieldValidationStatus;
  }) => {
    const badge = STATUS_BADGE[effectiveStatus];
    const Icon = badge.icon;
    const isReq = requiredKeys.includes(key);

    return (
      <div
        key={key}
        className={`p-3.5 rounded-2xl border-2 space-y-2 shadow-2xs ${badge.cardClass}`}
      >
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-black text-slate-950 truncate">
            {fld.label} {isReq && <span className="text-rose-700">*</span>}
          </label>
          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-black shrink-0 ${badge.className}`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{badge.label}</span>
          </span>
        </div>

        <div className="relative">
          <input
            type="text"
            value={val}
            onChange={e => onChangeValue(key, e.target.value)}
            placeholder="No reconocido — tocar para ingresar"
            className="w-full min-h-[52px] px-3.5 pr-10 py-2 bg-white border-2 border-slate-400 focus:border-[#004DB3] rounded-xl text-base font-mono tabular-field font-black text-slate-950 placeholder-slate-500 focus:outline-none"
          />
          <Edit3 className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <div className="flex items-center justify-between text-xs font-mono font-semibold text-slate-700">
          <span className="tabular-field">
            Confianza: <strong className="text-slate-950">{Math.round((fld.confidence || 0) * 100)}%</strong>
          </span>
          {fld.sourceLine && (
            <span className="truncate max-w-[180px] text-slate-600" title={fld.sourceLine}>
              OCR: "{fld.sourceLine}"
            </span>
          )}
        </div>

        {/* Sugerencias por caracteres ambiguos (0/O, 1/I, 5/S, 8/B) — área táctil >=52px */}
        {fld.alternatives && fld.alternatives.length > 0 && (
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <span className="text-xs text-amber-950 font-black">Alternativas:</span>
            {fld.alternatives.map(alt => (
              <button
                key={alt}
                type="button"
                onClick={() => onChangeValue(key, alt)}
                className="min-h-[52px] px-3.5 py-2 bg-amber-100 hover:bg-amber-200 text-amber-950 border-2 border-amber-500 rounded-xl text-sm font-mono tabular-field font-black cursor-pointer"
              >
                {alt}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* High-Contrast Summary Bar (Icon + Text badges for direct sunlight) */}
      <div className="p-3.5 bg-white border-2 border-slate-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-950 border-2 border-amber-500 font-mono font-black text-xs tabular-field">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{stats.REQUIERE_REVISION} REVISAR</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-950 border-2 border-rose-500 font-mono font-black text-xs tabular-field">
            <XCircle className="w-3.5 h-3.5" />
            <span>{stats.NO_RECONOCIDO} NO RECON.</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-950 border-2 border-emerald-500 font-mono font-black text-xs tabular-field">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{stats.RECONOCIDO} OK</span>
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          {profileUsed && (
            <span className="text-xs font-mono text-slate-700 truncate">
              Perfil: <strong className="text-slate-950">{profileUsed}</strong>
            </span>
          )}
          {originalImageUrl && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="min-h-[52px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-950 rounded-xl text-xs font-black flex items-center gap-2 border-2 border-slate-400 cursor-pointer shrink-0"
            >
              <ZoomIn className="w-4 h-4 text-[#004DB3]" />
              <span>Ver Foto Original</span>
            </button>
          )}
        </div>
      </div>

      {/* Original Image Preview Strip */}
      {originalImageUrl && (
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          className="w-full flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100 border-2 border-slate-300 rounded-2xl text-left cursor-pointer"
        >
          <img
            src={originalImageUrl}
            alt="Imagen original OCR"
            className="w-20 h-16 object-cover rounded-xl border-2 border-slate-400 shrink-0"
          />
          <div className="text-xs text-slate-700 min-w-0">
            <strong className="text-slate-950 font-black block text-sm">
              Fotografía original capturada (tocar para ampliar)
            </strong>
            <span>Contraste los campos pendientes contra la etiqueta o documento original antes de confirmar.</span>
          </div>
        </button>
      )}

      {/* BLOQUE PRIORITARIO ARRIBA: SOLO CAMPOS REQUIERE_REVISION o NO_RECONOCIDO (1 columna grande en móvil) */}
      {attentionEntries.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-100 border-2 border-amber-500 text-amber-950">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-800" />
            <span className="text-sm font-black">
              Requieren Revisión o Ingreso Manual ({attentionEntries.length})
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {attentionEntries.map(renderFieldCard)}
          </div>
        </div>
      )}

      {/* BLOQUE SECUNDARIO: CAMPOS YA RECONOCIDOS (Colapsable en móvil para enfoque 1 mano) */}
      {recognizedEntries.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowRecognized(prev => !prev)}
            className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-500 text-emerald-950 flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-black">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>Campos Reconocidos Automáticamente ({recognizedEntries.length})</span>
            </span>
            <span className="flex items-center gap-1 text-xs font-bold">
              <span>{showRecognized ? 'Ocultar' : 'Revisar'}</span>
              {showRecognized ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </span>
          </button>

          {showRecognized && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {recognizedEntries.map(renderFieldCard)}
            </div>
          )}
        </div>
      )}

      {/* Confirmación Explícita Obligatoria del Operador (Área táctil completa >=56px) */}
      <label
        className={`flex items-start gap-3.5 p-4 min-h-[56px] rounded-2xl border-2 cursor-pointer transition ${
          operatorConfirmed
            ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
            : 'bg-amber-50 border-amber-500 text-amber-950'
        }`}
      >
        <input
          type="checkbox"
          checked={operatorConfirmed}
          onChange={e => onToggleOperatorConfirmed(e.target.checked)}
          className="mt-0.5 w-6 h-6 rounded accent-emerald-700 shrink-0 cursor-pointer"
        />
        <div className="text-sm leading-snug">
          <strong className="font-black flex items-center gap-1.5 text-slate-950">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
            Confirmación Obligatoria del Operador (Validación OCR)
          </strong>
          <span className="text-xs font-medium text-slate-800 block mt-1">
            Confirmo que verifiqué los datos contra la fotografía original y revisé los campos marcados como "REVISAR" o "NO RECONOCIDO".
          </span>
        </div>
      </label>

      {/* Lightbox Zoom */}
      {zoomOpen && originalImageUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/95 flex flex-col items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[90vh] flex flex-col items-center gap-3"
            onClick={e => e.stopPropagation()}
          >
            <img
              src={originalImageUrl}
              alt="Imagen original ampliada"
              className="max-w-full max-h-[75vh] object-contain rounded-2xl border-2 border-slate-700"
            />
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="w-full sm:w-auto min-h-[56px] px-8 py-3 bg-white text-slate-950 rounded-2xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <X className="w-5 h-5" />
              <span>Cerrar Vista Ampliada</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
