import React, { useState } from 'react';
import { FileText, Printer, Download, Search, CheckCircle2, Shield, Eye } from 'lucide-react';
import { Dispatch } from '../../types';

interface ReportesViewProps {
  dispatches: Dispatch[];
  onSelectDispatchForReport: (id: string) => void;
}

export const ReportesView: React.FC<ReportesViewProps> = ({
  dispatches,
  onSelectDispatchForReport
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filtered = dispatches.filter(d => {
    const term = searchTerm.toLowerCase().trim();
    return (
      !term ||
      d.correlativo.toLowerCase().includes(term) ||
      d.numeroInstructivo.toLowerCase().includes(term) ||
      (d.numeroContenedor && d.numeroContenedor.toLowerCase().includes(term)) ||
      d.exportadora.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#004DB3]" />
            <h2 className="text-xl font-bold text-[#004DB3] tracking-tight">Repositorio de Reportes PDF Oficiales</h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Certificados de despacho con trazabilidad de pallets, registro térmico, sellos y firmas de conformidad.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por despacho, contenedor o instructivo..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-[#A8B5C4] rounded-xl text-slate-900 text-xs placeholder-slate-400 focus:border-[#004DB3] focus:outline-none"
          />
        </div>
      </div>

      {/* Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {(filtered || []).map(d => (
          <div
            key={d.id}
            className="bg-white border border-[#CBD5E1] hover:border-[#1765D1] p-5 rounded-2xl transition space-y-4 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <span className="px-2.5 py-0.5 rounded bg-[#1765D1]/10 text-[#1765D1] font-mono text-xs font-black border border-[#1765D1]/30">
                    {d.correlativo}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-2 font-mono">
                    {d.registrationName}
                  </h3>
                  <p className="text-xs text-slate-600 font-medium">{d.exportadora}</p>
                </div>

                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1765D1]">
                  <FileText className="w-5 h-5" />
                </div>
              </div>

              <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-[#CBD5E1]/60 space-y-1.5 text-xs text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Contenedor:</span>
                  <span className="font-mono font-bold text-slate-900">{d.numeroContenedor || 'En proceso'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Carga:</span>
                  <span className="text-slate-900 font-mono font-semibold">{d.palletsCount} Pallets • {d.totalBoxes} Cajas</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Sello Seguridad:</span>
                  <span className="font-mono text-[#218653] font-bold">{d.cierrePuertas?.selloSeguridad || d.cierrePuertas?.selloSAG || 'Registrado'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Generado el:</span>
                  <span className="text-slate-600 font-mono font-medium">{d.reportGeneratedAt || d.fechaProgramada}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#CBD5E1]/50 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectDispatchForReport(d.id)}
                className="flex-1 py-2 px-3 bg-[#1765D1] hover:bg-[#1252B5] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Ver y Descargar Reporte</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
