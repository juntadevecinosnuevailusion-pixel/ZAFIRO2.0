/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - OCR CONFIRMATION COMPONENT
 * Resumen de auditoría, trazabilidad y confirmación antes del registro operacional
 */

import React from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  RotateCcw,
  AlertTriangle,
  Layers,
  Thermometer,
  Hash
} from 'lucide-react';
import { EditableFolioFields } from './OcrFieldEditor';
import { paddleOcrService } from '../../services/ocr/paddleOcrService';

interface OcrConfirmationProps {
  fields: EditableFolioFields;
  originalFolioDetected: string;
  onConfirm: () => void;
  onBackToEdit: () => void;
  onCancel: () => void;
  currentUser?: string;
  dispatchId?: string;
  imageThumbnailUrl?: string;
}

export const OcrConfirmation: React.FC<OcrConfirmationProps> = ({
  fields,
  originalFolioDetected,
  onConfirm,
  onBackToEdit,
  onCancel,
  currentUser = 'Operador en Terreno',
  dispatchId,
  imageThumbnailUrl
}) => {
  const isCorrected = fields.folio.trim() !== originalFolioDetected.trim();

  const handleFinalConfirm = () => {
    // Audit trace log
    paddleOcrService.logAudit({
      usuario: currentUser,
      modulo: 'FOLIO',
      tipoDocumento: 'Etiqueta Pallet / Tarja',
      textoOriginal: `Folio original detectado: "${originalFolioDetected}"`,
      datosExtraidos: { folio: originalFolioDetected },
      datosCorregidos: { ...fields },
      estadoConfirmacion: isCorrected ? 'CORREGIDO' : 'CONFIRMADO',
      registroAsociadoId: dispatchId
    });

    onConfirm();
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Confirmation Card */}
      <div className="p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl flex items-start gap-3">
        <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-bold text-emerald-950">Validación de Registro Operacional</h4>
          <p className="text-xs text-emerald-800 mt-0.5">
            Revise el resumen final. Al confirmar, el pallet será asignado en la posición del contenedor y conciliado en la base de datos de ZAFIRO.
          </p>
        </div>
      </div>

      {/* Summary Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#004DB3] text-white flex items-center justify-center font-bold text-xs">
              #{fields.slotNumber}
            </span>
            <div>
              <span className="text-[10px] text-slate-500 font-mono font-bold block uppercase">
                Posición Contenedor
              </span>
              <span className="text-xs font-bold text-slate-800">Slot #{fields.slotNumber}</span>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-slate-500 font-mono font-bold block uppercase">
              Número de Folio
            </span>
            <span className="text-base font-mono font-black text-[#004DB3]">{fields.folio}</span>
          </div>
        </div>

        <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-[10px] text-slate-400 block font-semibold uppercase">Especie / Variedad</span>
            <span className="font-bold text-slate-800">{fields.especie} · {fields.variedad}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-semibold uppercase">Calibre / Color</span>
            <span className="font-bold text-slate-800">{fields.calibre} · {fields.color}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-semibold uppercase">Cajas / Formato</span>
            <span className="font-bold text-slate-800">{fields.cajas} cjs ({fields.nombreEtiqueta})</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block font-semibold uppercase">Temperatura</span>
            <span className="font-bold text-cyan-700">{fields.temperatura}°C</span>
          </div>
        </div>

        {/* Change alert if manual correction occurred */}
        {isCorrected && (
          <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 flex items-center gap-2 text-[11px] text-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Folio Modificado por Operador:</strong> Original OCR era &ldquo;{originalFolioDetected}&rdquo; &rarr; Corregido a &ldquo;{fields.folio}&rdquo;. Modificación auditada.
            </span>
          </div>
        )}
      </div>

      {/* Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={onBackToEdit}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
        >
          &larr; Volver a Modificar Campos
        </button>

        <div className="w-full sm:w-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="w-1/2 sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            id="btn-confirm-final-paddleocr"
            onClick={handleFinalConfirm}
            className="w-1/2 sm:w-auto px-6 py-2.5 rounded-xl bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-900/20 transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>Confirmar y Guardar Pallet</span>
          </button>
        </div>
      </div>
    </div>
  );
};
