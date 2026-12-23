import React, { useState } from 'react';
import {
  FolderArchive,
  FileText,
  FileCheck,
  Image as ImageIcon,
  History,
  Send,
  Download,
  Calendar,
  Shield,
  ArrowLeft,
  Folder
} from 'lucide-react';
import { Dispatch } from '../../types';
import { getStandardFilesForDispatch, downloadFolderAsZip } from '../../utils/folderManager';

interface Step12ArchivoProps {
  dispatch: Dispatch;
  onPrev: () => void;
  userRole: string;
}

export const Step12Archivo: React.FC<Step12ArchivoProps> = ({
  dispatch,
  onPrev,
  userRole
}) => {
  const [downloadingZip, setDownloadingZip] = useState(false);
  const auditLogs = dispatch.auditLogs || [];
  const notifications = dispatch.notificationsSent || [];

  const isExportadora = userRole === 'CLIENTE';
  const canOperate = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  const handleDownloadZip = async () => {
    setDownloadingZip(true);
    try {
      const files = getStandardFilesForDispatch(dispatch);
      const folderName = `${dispatch.exportadora}_${dispatch.correlativo || dispatch.numeroInstructivo}`;
      await downloadFolderAsZip(
        folderName,
        files,
        `${dispatch.exportadora}/${dispatch.correlativo || 'INSTRUCTIVO_' + dispatch.numeroInstructivo}`
      );
    } catch (e) {
      console.error('Error downloading zip', e);
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Role Notice */}
      {isExportadora && (
        <div className="p-3.5 bg-blue-950/40 border border-blue-800/60 rounded-2xl flex items-center justify-between text-xs text-blue-300">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-[#00A6FF] shrink-0" />
            <span>
              <strong>Vista de Consulta (Exportadora):</strong> Expediente en modo lectura y seguimiento de flujo. Las operaciones en terreno son gestionadas exclusivamente por el equipo prestador.
            </span>
          </div>
          <span className="px-2 py-0.5 bg-[#004DB3]/30 text-[#00A6FF] font-mono text-[10px] rounded border border-[#004DB3]/50 shrink-0">
            SOLO LECTURA
          </span>
        </div>
      )}

      {/* Title */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
              EXPEDIENTE DIGITAL (SECCIÓN 36)
            </span>
            <h2 className="text-lg font-bold text-white">Archivo Documental & Trazabilidad Histórica</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Bóveda digital de la carpeta <strong className="text-cyan-400 font-mono">{dispatch.exportadora} / {dispatch.correlativo || `Instructivo ${dispatch.numeroInstructivo} (Sin N° Despacho oficial aún)`}</strong>.
          </p>
        </div>

        <button
          type="button"
          disabled={downloadingZip}
          onClick={handleDownloadZip}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition shadow-lg shadow-emerald-950/40 disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          <span>{downloadingZip ? 'Comprimiendo Carpeta...' : 'Descargar Carpeta (.ZIP)'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* 1. Documentos Formales */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Documentos Base
            </h3>
          </div>

          <div className="space-y-2.5">
            {/* Instructivo */}
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-white block">Instructivo Oficial</span>
                <span className="text-[10px] text-slate-400">
                  {dispatch.documentoInstructivo?.nombre || 'Instructivo-D0007.pdf'}
                </span>
              </div>
              <span className="px-2 py-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-mono font-bold rounded">
                PDF
              </span>
            </div>

            {/* Packing List */}
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-white block">Packing List Oficial</span>
                <span className="text-[10px] text-slate-400">
                  {dispatch.packingListComparison?.packingListFileName || 'PackingList-Export.xlsx'}
                </span>
              </div>
              <span className="px-2 py-1 bg-cyan-500/10 text-cyan-400 text-[10px] font-mono font-bold rounded">
                EXCEL / OCR
              </span>
            </div>

            {/* Reporte PDF */}
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-white block">Certificado Reporte PDF</span>
                <span className="text-[10px] text-slate-400">
                  {dispatch.correlativo}-ReporteOficial.pdf
                </span>
              </div>
              <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold rounded border border-emerald-500/30">
                GENERADO
              </span>
            </div>
          </div>
        </div>

        {/* 2. Galería de Fotos del Despacho */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <ImageIcon className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Archivo Fotográfico
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {dispatch.termografo1?.fotoUrl && (
              <div className="group relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 h-20">
                <img src={dispatch.termografo1.fotoUrl} alt="TG 1" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center py-0.5 font-mono">
                  TG 1
                </span>
              </div>
            )}
            {dispatch.termografo2?.fotoUrl && (
              <div className="group relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 h-20">
                <img src={dispatch.termografo2.fotoUrl} alt="TG 2" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center py-0.5 font-mono">
                  TG 2
                </span>
              </div>
            )}
            {(dispatch.cierrePuertas?.fotoSelloSeguridadUrl || dispatch.cierrePuertas?.fotoSelloSAGUrl) && (
              <div className="group relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 h-20">
                <img src={dispatch.cierrePuertas?.fotoSelloSeguridadUrl || dispatch.cierrePuertas?.fotoSelloSAGUrl} alt="Sello Seguridad" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center py-0.5 font-mono">
                  SELLO SEGURIDAD
                </span>
              </div>
            )}
            {dispatch.cierrePuertas?.fotoGuiaDespachoUrl && (
              <div className="group relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 h-20">
                <img src={dispatch.cierrePuertas.fotoGuiaDespachoUrl} alt="Guía SII" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center py-0.5 font-mono">
                  GUÍA SII
                </span>
              </div>
            )}
            {dispatch.fotoEstibaUrl && (
              <div className="group relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 h-20">
                <img src={dispatch.fotoEstibaUrl} alt="Estiba" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center py-0.5 font-mono">
                  ESTIBA
                </span>
              </div>
            )}
            {dispatch.fotoEtiquetaUrl && (
              <div className="group relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 h-20">
                <img src={dispatch.fotoEtiquetaUrl} alt="Etiqueta" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center py-0.5 font-mono">
                  ETIQUETA
                </span>
              </div>
            )}
            {dispatch.revisionContenedor?.fotoTraseraCtnUrl && (
              <div className="group relative rounded-lg overflow-hidden border border-slate-800 bg-slate-950 h-20">
                <img src={dispatch.revisionContenedor.fotoTraseraCtnUrl} alt="CTN Trasera" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-white text-center py-0.5 font-mono">
                  CTN TRASERA
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 3. Notificaciones Enviadas */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
            <Send className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Notificaciones
            </h3>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {notifications.map((n, i) => (
              <div key={i} className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-[11px]">{n.destinatario}</span>
                  <span className="text-[10px] text-emerald-400 font-mono font-semibold">{n.estado}</span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">{n.fechaHora}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Trail Table (Section 36 & Section 25) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
          <History className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Registro de Auditoría (Trazabilidad Absoluta de Eventos)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
              <tr>
                <th className="px-3 py-2.5">Fecha y Hora</th>
                <th className="px-3 py-2.5">Usuario / Rol</th>
                <th className="px-3 py-2.5">Acción</th>
                <th className="px-3 py-2.5">Detalle / Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {auditLogs.map(log => (
                <tr key={log.id} className="hover:bg-slate-800/40">
                  <td className="px-3 py-2 font-mono text-slate-400 text-[11px]">
                    {log.timestamp}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-semibold text-white block">{log.user}</span>
                    <span className="text-[10px] text-slate-500">{log.role}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-bold">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-300 font-mono text-[11px]">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Envío al Cliente</span>
        </button>

        <span className="text-xs text-slate-500 font-mono">
          Expediente digital custodiado por ZAFIRO Despacho
        </span>
      </div>
    </div>
  );
};
