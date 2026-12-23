/**
 * ZAFIRO 2.0 — MÓDULO DE INSTRUCTIVOS DE CARGA CON OCR INTEGRADO
 */

import React from 'react';
import { FileText, Plus, Camera, ArrowRight } from 'lucide-react';
import { Dispatch } from '../../types';

interface InstructivosViewProps {
  dispatches: Dispatch[];
  onSelectDispatch: (id: string) => void;
  onNewDispatch: () => void;
  onScanInstructivo?: () => void;
}

export const InstructivosView: React.FC<InstructivosViewProps> = ({
  dispatches,
  onSelectDispatch,
  onNewDispatch,
  onScanInstructivo
}) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#004DB3]" />
            <h2 className="text-xl font-bold text-[#004DB3] tracking-tight">Módulo de Instructivos de Despacho</h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Recepción, digitalización OCR y registro de instructivos de despacho en terreno por el operador de andén.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {onScanInstructivo && (
            <button
              id="btn-scan-instructivo-ocr"
              onClick={onScanInstructivo}
              className="flex-1 sm:flex-initial h-10 px-4 bg-[#16B8B0] hover:bg-[#129c95] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Escanear Instructivo (OCR)</span>
            </button>
          )}
          <button
            id="btn-new-instructivo"
            onClick={onNewDispatch}
            className="flex-1 sm:flex-initial h-10 px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear / Cargar Instructivo</span>
          </button>
        </div>
      </div>

      {/* Grid of Instructivos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {(dispatches || []).map(d => (
          <div
            key={d.id}
            onClick={() => onSelectDispatch(d.id)}
            className="bg-white border border-[#A8B5C4] hover:border-[#004DB3] p-5 rounded-2xl transition cursor-pointer space-y-4 group shadow-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-md bg-[#004DB3]/10 text-[#004DB3] font-mono text-xs font-black border border-[#004DB3]/30">
                  {d.tipoDespacho}
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1.5 group-hover:text-[#004DB3] transition font-mono">
                  {d.numeroInstructivo}
                </h3>
                <p className="text-xs text-slate-600 font-semibold">{d.exportadora}</p>
              </div>

              <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-[#A8B5C4]">
                {d.correlativo}
              </span>
            </div>

            <div className="space-y-2 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-[#A8B5C4]/60">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Nave / Naviera:</span>
                <span className="font-semibold text-slate-900">{d.nave || 'Por definir'} ({d.naviera || '-'})</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Ruta Marítima:</span>
                <span className="text-slate-800">{d.puertoZarpe} ➔ {d.puertoArribo || 'Destino'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Contenedor Asignado:</span>
                <span className="font-mono font-bold text-[#004DB3]">{d.numeroContenedor || 'Pendiente'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Documento Adjunto:</span>
                <span className="text-slate-700 font-mono text-[11px] truncate max-w-[160px]">
                  {d.documentoInstructivo?.nombre || 'InstructivoDigital.pdf'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="text-slate-500 font-mono font-medium">{d.fechaProgramada}</span>
              <span className="text-[#004DB3] font-bold group-hover:underline flex items-center gap-1">
                <span>Gestionar en Flujo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
