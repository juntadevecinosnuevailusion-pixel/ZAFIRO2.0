import React, { useRef } from 'react';
import {
  FileText,
  Printer,
  X,
  CheckCircle2,
  AlertTriangle,
  Wind,
  Download,
  Calendar,
  Clock,
  Layers,
  ThermometerSnowflake,
  ShieldCheck
} from 'lucide-react';
import { PrecoolClosingReportData } from '../../types/GestionFrio';

interface PrecoolClosingReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportData: PrecoolClosingReportData;
}

export const PrecoolClosingReportModal: React.FC<PrecoolClosingReportModalProps> = ({
  isOpen,
  onClose,
  reportData
}) => {
  const printAreaRef = useRef<HTMLDivElement | null>(null);

  if (!isOpen || !reportData) return null;

  const handlePrint = () => {
    window.print();
  };

  const isConforme = reportData.resultadoCiclo === 'CONFORME';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-xs font-sans overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col my-auto max-h-[95vh] animate-fade-in print:m-0 print:p-0 print:max-w-none print:shadow-none print:border-none">
        {/* Modal Top Actions (Hidden in print) */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800 print:hidden">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider font-mono text-slate-100">
                Acta de Término • {reportData.tunelNombre} ({reportData.codigoSesion})
              </h3>
              <p className="text-[10px] text-slate-400">
                Documento oficial de control de faena de pre-frío
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / Descargar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official Document Body */}
        <div
          ref={printAreaRef}
          className="p-6 sm:p-8 overflow-y-auto space-y-6 text-slate-900 bg-white print:p-6 print:m-0 print:text-black"
        >
          {/* Document Header */}
          <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-xs text-cyan-900 bg-cyan-100 px-2 py-0.5 rounded uppercase tracking-wider">
                  ZAFIRO GESTIÓN DE FRÍO
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  Certificado de Proceso Frigorífico
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight mt-1">
                ACTA DE TÉRMINO & PROTOCOLO DE PRE-FRÍO
              </h1>
              <p className="text-xs text-slate-600 font-mono">
                Planta: {reportData.planta} • Temporada: {reportData.temporada} • Empresa: {reportData.empresa}
              </p>
            </div>

            <div className="text-right font-mono text-xs">
              <span className="text-slate-400 block text-[10px]">CÓDIGO DE SESIÓN</span>
              <strong className="text-base font-black text-slate-950">{reportData.codigoSesion}</strong>
              <div className="mt-1">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    isConforme
                      ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                >
                  {reportData.resultadoCiclo}
                </span>
              </div>
            </div>
          </div>

          {/* Key Parameters Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase block">Equipo / Túnel</span>
              <strong className="text-sm text-slate-900 block">{reportData.tunelNombre}</strong>
              <span className="text-slate-500 text-[10px]">Túnel #{reportData.tunelNumero}</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase block">Carga Total</span>
              <strong className="text-sm text-slate-900 block">{reportData.cantidadPalletsProcesados} Pallets</strong>
              <span className="text-slate-500 text-[10px]">{reportData.totalCajas} cajas</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase block">Duración Activa</span>
              <strong className="text-sm text-cyan-900 block">{reportData.duracionEnfriamientoFormateada}</strong>
              <span className="text-slate-500 text-[10px]">Detenido: {reportData.duracionDetenidoFormateada}</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase block">Delta Pulpa</span>
              <strong className="text-sm text-slate-900 block">
                {reportData.temperaturaInicialPromedio.toFixed(1)}°C ➔ {reportData.temperaturaFinalPromedio.toFixed(1)}°C
              </strong>
              <span className="text-slate-500 text-[10px]">SetPoint: {reportData.setpointObjetivo.toFixed(1)}°C</span>
            </div>
          </div>

          {/* Timestamps Detail */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <span className="text-[10px] text-slate-400 block">Apertura:</span>
              <strong className="text-slate-800">{new Date(reportData.fechaApertura).toLocaleString('es-CL')}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Inicio Enfriamiento:</span>
              <strong className="text-slate-800">{new Date(reportData.fechaInicio).toLocaleString('es-CL')}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Término y Cierre:</span>
              <strong className="text-slate-800">{new Date(reportData.fechaTermino).toLocaleString('es-CL')}</strong>
            </div>
          </div>

          {/* Observations Box */}
          <div className="p-3 rounded-xl border border-slate-200 text-xs">
            <span className="text-[10px] font-mono font-bold text-slate-500 uppercase block mb-1">
              Observaciones del Responsable de Frío:
            </span>
            <p className="text-slate-800">{reportData.observaciones}</p>
          </div>

          {/* Pallets Processed Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-mono font-bold text-xs text-slate-800 uppercase tracking-wider">
                Detalle de Pallets Procesados ({reportData.pallets.length})
              </h3>
              <span className="text-[10px] font-mono text-slate-500">
                Trazabilidad 100% individual
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="p-2">#</th>
                    <th className="p-2">Folio</th>
                    <th className="p-2">Variedad</th>
                    <th className="p-2">Calibre</th>
                    <th className="p-2">Productor</th>
                    <th className="p-2">Embalaje</th>
                    <th className="p-2 text-center">Cajas</th>
                    <th className="p-2 text-center">Temp Fin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.pallets.map((p, idx) => (
                    <tr key={p.folio} className="hover:bg-slate-50">
                      <td className="p-2 text-slate-400">{idx + 1}</td>
                      <td className="p-2 font-bold text-slate-900">{p.folio}</td>
                      <td className="p-2">{p.variedad}</td>
                      <td className="p-2">{p.calibre}</td>
                      <td className="p-2 text-slate-600">{p.csgProductor ? (p.csgProductor.startsWith('PRD-') || p.csgProductor.startsWith('Cod:') ? p.csgProductor : `Cod: ${p.csgProductor}`) : '—'}</td>
                      <td className="p-2 text-slate-600 truncate max-w-[120px]">{p.codigoEmbalaje}</td>
                      <td className="p-2 text-center font-bold">{p.cajas}</td>
                      <td className="p-2 text-center font-bold text-cyan-900">
                        {p.temperaturaFinal !== undefined ? `${p.temperaturaFinal.toFixed(1)}°C` : '1.0°C'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Measurements Curve Log */}
          {reportData.mediciones && reportData.mediciones.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono font-bold text-xs text-slate-800 uppercase tracking-wider">
                Registro de Curvas Térmicas Durante el Ciclo
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="p-2">Hora</th>
                      <th className="p-2">Temp Pulpa (°C)</th>
                      <th className="p-2">Temp Pared (°C)</th>
                      <th className="p-2">Delta T (°C)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportData.mediciones.map((m, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-bold">{m.hora}</td>
                        <td className="p-2 text-cyan-900 font-bold">{m.temperaturaPulpaPromedio.toFixed(1)}°C</td>
                        <td className="p-2 text-slate-600">{m.temperaturaPared.toFixed(1)}°C</td>
                        <td className="p-2 text-slate-600">{m.deltaT.toFixed(1)}°C</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Signatures Footer */}
          <div className="grid grid-cols-2 gap-8 pt-8 border-t border-slate-300 font-mono text-xs text-center">
            <div className="space-y-2">
              <div className="h-12 border-b border-slate-400 border-dashed" />
              <strong className="block text-slate-900">{reportData.usuarioResponsable}</strong>
              <span className="text-[10px] text-slate-500 block">Operador / Jefe de Turno Frigorífico</span>
            </div>

            <div className="space-y-2">
              <div className="h-12 border-b border-slate-400 border-dashed" />
              <strong className="block text-slate-900">Supervisor de Calidad & Despacho</strong>
              <span className="text-[10px] text-slate-500 block">Jefe de Frigorífico / Operaciones</span>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-400 font-mono pt-4">
            Generado digitalmente por ZAFIRO Gestión de Frío • {new Date(reportData.generadoEn).toLocaleString('es-CL')} • Identificador inmutable: {reportData.codigoSesion}
          </div>
        </div>
      </div>
    </div>
  );
};
