import React, { useState, useEffect } from 'react';
import {
  X,
  History,
  Clock,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  ShieldCheck,
  Calendar,
  Building,
  Truck,
  Box,
  FileSpreadsheet,
  Camera,
  UserCheck,
  Lock,
  Thermometer
} from 'lucide-react';
import { RequestedPallet, FolioTraceabilityRecord, Dispatch } from '../../types';
import { folioValidationService } from '../../services/folioValidationService';

interface FolioDetailModalProps {
  pallet: RequestedPallet | null;
  isOpen: boolean;
  onClose: () => void;
  allDispatches?: Dispatch[];
  dispatch?: Dispatch;
}

export const FolioDetailModal: React.FC<FolioDetailModalProps> = ({
  pallet,
  isOpen,
  onClose,
  allDispatches = []
}) => {
  const [traceability, setTraceability] = useState<FolioTraceabilityRecord | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && pallet?.folio) {
      setLoading(true);
      folioValidationService
        .getCompleteFolioTraceability(pallet.folio, allDispatches, pallet?.clientId)
        .then(res => setTraceability(res))
        .catch(err => console.error('Error fetching folio traceability:', err))
        .finally(() => setLoading(false));
    } else {
      setTraceability(null);
    }
  }, [isOpen, pallet, allDispatches]);

  if (!isOpen || !pallet) return null;

  const matched = pallet.matchedPreviousDispatch;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] border border-[#A8B5C4] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#004DB3] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Box className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold font-mono tracking-tight">
                  Folio {pallet.folio}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    pallet.status === 'NUEVO'
                      ? 'bg-emerald-400/30 text-white'
                      : pallet.status === 'YA_DESPACHADO'
                        ? 'bg-rose-500 text-white'
                        : pallet.status === 'EN_PROCESO'
                          ? 'bg-blue-400/30 text-white'
                          : 'bg-amber-400/30 text-white'
                  }`}
                >
                  {traceability?.badgeLabel || pallet.status}
                </span>
              </div>
              <p className="text-xs text-blue-100">
                Auditoría histórica y trazabilidad operacional completa en ZAFIRO
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Pallet Basic Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs font-mono">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Especie</span>
              <span className="font-bold text-slate-900 font-sans">{pallet.speciesName || 'CEREZAS'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Variedad</span>
              <span className="font-bold text-slate-900 font-sans">{pallet.varietyName || 'LAPINS'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Calibre</span>
              <span className="font-bold text-slate-900">{pallet.caliber || '2JD'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Cajas</span>
              <span className="font-bold text-slate-900">{pallet.boxes || 160}</span>
            </div>
          </div>

          {/* Validation Notice Banner */}
          {pallet.status === 'YA_DESPACHADO' || matched ? (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                <span>FOLIO YA DESPACHADO PREVIAMENTE POR ZAFIRO</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-700 bg-white/90 p-3 rounded-xl border border-rose-100 font-mono">
                <div>
                  <span className="text-[10px] text-slate-400 block">Despacho</span>
                  <span className="font-bold text-blue-900">
                    {matched?.correlativo || traceability?.despacho.despachoCorrelativo || 'Registrado'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Fecha</span>
                  <span>{matched?.date || traceability?.despacho.fecha || 'Histórico'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Estado</span>
                  <span className="font-bold">{matched?.status || 'CERRADO'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Exportadora</span>
                  <span>{matched?.exporterName || traceability?.despacho.exportadora || 'Registrada'}</span>
                </div>
              </div>
              <p className="text-[11px] text-rose-800">
                Este folio ya figura en un despacho completado de ZAFIRO. No se permite re-despachar a menos que la política del despacho lo autorice expresamente.
              </p>
            </div>
          ) : pallet.status === 'NUEVO' ? (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-900">
                <strong className="block font-bold">Folio Nuevo para ZAFIRO</strong>
                <span className="text-[11px] text-emerald-800">
                  No registra antecedentes en despachos anteriores ni en solicitudes activas en el sistema.
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900">
                <strong className="block font-bold">{traceability?.badgeLabel || pallet.status}</strong>
                <span className="text-[11px] text-amber-800">
                  {pallet.validationNotes || (traceability as any)?.message || 'Registra antecedentes en el historial operacional.'}
                </span>
              </div>
            </div>
          )}

          {/* 7 PREGUNTAS DE AUDITORÍA OPERACIONAL */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase font-mono tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#004DB3]" />
              <span>Trazabilidad Operacional Integral (7 Puntos de Control)</span>
            </h3>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500 font-mono">
                Reconstruyendo ciclo de vida del folio...
              </div>
            ) : traceability ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. ¿Cuándo fue informado? */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                      1. ¿Cuándo fue informado?
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold font-mono">
                      {traceability.informado.origen || pallet.origin}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5 font-mono">
                    <p>Fecha: {traceability.informado.fecha || pallet.createdAt?.slice(0, 10) || 'Hoy'}</p>
                    <p className="font-sans">Cajas: {traceability.informado.cajas || pallet.boxes} cajas</p>
                  </div>
                </div>

                {/* 2. ¿En qué solicitud? */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                      2. ¿En qué solicitud?
                    </span>
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-full text-[10px] font-bold font-mono">
                      {traceability.solicitud.solicitudCorrelativo || 'Actual'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5 font-mono">
                    <p>Solicitud: {traceability.solicitud.solicitudCorrelativo || 'Solicitud en curso'}</p>
                    <p>Estado: {traceability.solicitud.estado || 'En edición'}</p>
                  </div>
                </div>

                {/* 3. ¿Cuándo fue escaneado? */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-cyan-600" />
                      3. ¿Cuándo fue escaneado?
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                        traceability.escaneado.escaneado || pallet.physicallyScanned
                          ? 'bg-cyan-100 text-cyan-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {traceability.escaneado.escaneado || pallet.physicallyScanned ? 'ESCANEADO' : 'PENDIENTE'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5 font-mono">
                    {traceability.escaneado.escaneado || pallet.physicallyScanned ? (
                      <p>Fecha: {traceability.escaneado.fecha || pallet.scannedAt || 'En andén'}</p>
                    ) : (
                      <p className="font-sans text-[11px] text-slate-500">Pendiente de lectura física en andén de carga</p>
                    )}
                  </div>
                </div>

                {/* 4. ¿En qué despacho? */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-emerald-600" />
                      4. ¿En qué despacho?
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold font-mono">
                      {traceability.despacho.despachoCorrelativo || 'Asignado'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5 font-mono">
                    <p>Despacho: {traceability.despacho.despachoCorrelativo || 'Despacho actual'}</p>
                    {traceability.despacho.contenedor && (
                      <p>Contenedor: {traceability.despacho.contenedor}</p>
                    )}
                  </div>
                </div>

                {/* 5. ¿Si fue cargado? */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Box className="w-3.5 h-3.5 text-amber-600" />
                      5. ¿Si fue cargado?
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                        traceability.cargado.cargado || pallet.slotNumber !== undefined
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {traceability.cargado.cargado || pallet.slotNumber !== undefined ? 'CARGADO' : 'PENDIENTE'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5 font-mono">
                    {traceability.cargado.cargado || pallet.slotNumber !== undefined ? (
                      <p>
                        Posición estiba: {traceability.cargado.posicion ?? pallet.slotNumber} (
                        {traceability.cargado.lado || 'Centro'})
                      </p>
                    ) : (
                      <p className="font-sans text-[11px] text-slate-500">Pendiente de posicionamiento en contenedor</p>
                    )}
                  </div>
                </div>

                {/* 6. ¿Si fue validado? */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-violet-600" />
                      6. ¿Si fue validado?
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                        traceability.validado.validado
                          ? 'bg-violet-100 text-violet-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {traceability.validado.validado ? 'VALIDADO' : 'PENDIENTE'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <p className="text-[11px]">
                      {traceability.validado.validado ? 'Validación conforme' : 'En proceso de verificación operativa'}
                    </p>
                  </div>
                </div>

                {/* 7. ¿Si fue despachado? */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-rose-600" />
                      7. ¿Si fue despachado?
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                        traceability.despachado.despachado
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {traceability.despachado.despachado ? 'DESPACHADO' : 'NO DESPACHADO'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    {traceability.despachado.despachado ? (
                      <p className="font-mono text-[11px]">
                        Despachado en {traceability.despacho.despachoCorrelativo} | Fecha: {traceability.despachado.fecha} | Sello Seguridad: {(traceability.despachado as any).selloSeguridad || traceability.despachado.selloSAG || 'N/A'}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        El pallet no registra cierre de despacho formal en el historial de ZAFIRO.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Audit Timeline */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <History className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-xs font-bold text-slate-900 uppercase font-mono">
                Bitácora de Eventos Registrados ({traceability?.auditEvents.length || 0})
              </h3>
            </div>

            {loading ? (
              <div className="text-center py-4 text-xs text-slate-500 font-mono">
                Consultando historial...
              </div>
            ) : !traceability || traceability.auditEvents.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center text-xs text-slate-500 font-mono">
                Evento inicial: Registrado en la solicitud actual como {pallet.origin} ({pallet.createdAt ? new Date(pallet.createdAt).toLocaleString('es-CL') : 'Hoy'}).
              </div>
            ) : (
              <div className="space-y-2 max-h-[180px] overflow-y-auto">
                {traceability.auditEvents.map((h, i) => (
                  <div
                    key={h.id || i}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#004DB3] block">
                        {h.eventType}
                      </span>
                      <p className="text-[11px] text-slate-600">{h.details || 'Evento operacional registrado'}</p>
                      {h.dispatchCorrelativo && (
                        <span className="text-[10px] font-mono text-slate-500">
                          Despacho: {h.dispatchCorrelativo}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {new Date(h.timestamp).toLocaleString('es-CL')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
