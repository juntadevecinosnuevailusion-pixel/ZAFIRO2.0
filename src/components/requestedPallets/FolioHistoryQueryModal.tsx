import React, { useState, useEffect } from 'react';
import {
  Search,
  X,
  History,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  Truck,
  Box,
  ShieldCheck,
  FileSpreadsheet,
  Camera,
  Keyboard,
  Thermometer,
  Lock,
  Calendar,
  Building,
  UserCheck,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { Dispatch, FolioTraceabilityRecord } from '../../types';
import { folioValidationService } from '../../services/folioValidationService';

interface FolioHistoryQueryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFolio?: string;
  allDispatches?: Dispatch[];
  clientId?: string;
}

export const FolioHistoryQueryModal: React.FC<FolioHistoryQueryModalProps> = ({
  isOpen,
  onClose,
  initialFolio = '',
  allDispatches = [],
  clientId
}) => {
  const [searchFolio, setSearchFolio] = useState(initialFolio);
  const [loading, setLoading] = useState(false);
  const [record, setRecord] = useState<FolioTraceabilityRecord | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (isOpen && initialFolio) {
      setSearchFolio(initialFolio);
      handleSearch(initialFolio);
    } else if (isOpen && !record && !hasSearched) {
      // If no initial folio, leave empty for operator input
    }
  }, [isOpen, initialFolio]);

  if (!isOpen) return null;

  const handleSearch = async (folioToQuery?: string) => {
    const target = (folioToQuery !== undefined ? folioToQuery : searchFolio).trim();
    if (!target) return;

    setLoading(true);
    setHasSearched(true);
    try {
      const res = await folioValidationService.getCompleteFolioTraceability(
        target,
        allDispatches,
        clientId
      );
      setRecord(res);
    } catch (err) {
      console.error('Error fetching folio traceability:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearch();
    }
  };

  // Sample quick folios from dispatches for instant testing
  const sampleFolios: string[] = [];
  allDispatches.forEach(d => {
    (d.requestedPallets || []).forEach(rp => {
      if (rp.folio && !sampleFolios.includes(rp.folio) && sampleFolios.length < 5) {
        sampleFolios.push(rp.folio);
      }
    });
    (d.pallets || []).forEach(p => {
      if (p.folio && !sampleFolios.includes(p.folio) && sampleFolios.length < 5) {
        sampleFolios.push(p.folio);
      }
    });
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] border border-[#A8B5C4] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#004DB3] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <History className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">
                  Consulta de Historial y Trazabilidad de Folio
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/20 text-white">
                  ZAFIRO Core
                </span>
              </div>
              <p className="text-xs text-blue-100">
                Auditoría histórica exclusiva dentro de los registros operacionales de ZAFIRO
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

        {/* Search Bar */}
        <div className="p-5 bg-slate-50 border-b border-slate-200">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchFolio}
                onChange={e => setSearchFolio(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ingrese número de folio a consultar (ej: 45821, 789001)..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-2xl font-mono text-sm text-slate-900 focus:border-[#004DB3] focus:outline-none shadow-xs uppercase font-bold"
                autoFocus
              />
            </div>
            <button
              type="button"
              id="btn-search-folio-history"
              onClick={() => handleSearch()}
              disabled={loading || !searchFolio.trim()}
              className="px-5 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] disabled:opacity-50 text-white text-xs font-bold rounded-2xl flex items-center gap-2 shadow-xs transition cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" />
              <span>Consultar</span>
            </button>
          </div>

          {/* Quick chips if available */}
          {sampleFolios.length > 0 && (
            <div className="flex items-center gap-2 mt-3 pt-2 border-t border-slate-200 text-xs text-slate-500">
              <span className="text-[11px] font-mono">Folios de referencia:</span>
              <div className="flex flex-wrap gap-1.5">
                {sampleFolios.map(sf => (
                  <button
                    key={sf}
                    type="button"
                    onClick={() => {
                      setSearchFolio(sf);
                      handleSearch(sf);
                    }}
                    className="px-2 py-0.5 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 border border-slate-200 rounded-lg text-[11px] font-mono font-bold text-slate-700 transition"
                  >
                    {sf}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-10 h-10 border-3 border-[#004DB3] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-mono text-slate-600">
                Buscando antecedentes y trazabilidad del folio en ZAFIRO...
              </p>
            </div>
          ) : !hasSearched ? (
            <div className="py-14 text-center space-y-3 max-w-md mx-auto text-slate-500">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#004DB3] flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                Consulte cualquier folio en la base histórica de ZAFIRO
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Permite verificar de forma transparente e inmutable cuándo fue informado, en qué solicitud, cuándo fue escaneado, en qué despacho, si fue cargado, si fue validado y si fue despachado.
              </p>
            </div>
          ) : record ? (
            <div className="space-y-6">
              {/* Summary Status Banner */}
              <div
                className={`p-4 rounded-2xl border flex items-start justify-between gap-4 ${
                  record.statusActual === 'NUEVO'
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                    : record.statusActual === 'YA_DESPACHADO'
                      ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                      : record.statusActual === 'EN_PROCESO'
                        ? 'bg-blue-50/80 border-blue-200 text-blue-950'
                        : 'bg-amber-50/80 border-amber-200 text-amber-950'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-mono font-bold tracking-tight">
                      Folio {record.folio}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider ${
                        record.statusActual === 'NUEVO'
                          ? 'bg-emerald-600 text-white'
                          : record.statusActual === 'YA_DESPACHADO'
                            ? 'bg-rose-600 text-white'
                            : record.statusActual === 'EN_PROCESO'
                              ? 'bg-blue-600 text-white'
                              : 'bg-amber-600 text-white'
                      }`}
                    >
                      {record.badgeLabel}
                    </span>
                  </div>
                  <p className="text-xs font-medium opacity-90">
                    {record.categoryName}
                  </p>
                </div>

                <div className="text-right text-[11px] font-mono opacity-80 shrink-0">
                  <span>Auditoría ZAFIRO</span>
                  <div className="font-bold">
                    {record.auditEvents.length} eventos registrados
                  </div>
                </div>
              </div>

              {/* Principo de Dominio Badge */}
              <div className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-[11px] text-slate-600 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#004DB3] shrink-0" />
                <span>
                  <strong>Principio Operacional:</strong> ZAFIRO valida exclusivamente contra su propio historial. No consulta ni simula existencias físicas en planta.
                </span>
              </div>

              {/* 7 PREGUNTAS CLAVE DE AUDITORÍA EXIGIDAS */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase font-mono tracking-wider flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#004DB3]" />
                  <span>Estado de Trazabilidad Operacional (7 Puntos de Control)</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* 1. ¿Cuándo fue informado? */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                        1. ¿Cuándo fue informado?
                      </span>
                      {record.informado.informado ? (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold font-mono">
                          REGISTRADO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold font-mono">
                          NO REGISTRADO
                        </span>
                      )}
                    </div>
                    {record.informado.informado ? (
                      <div className="text-xs text-slate-600 space-y-0.5">
                        <p><strong>Fecha:</strong> {record.informado.fecha}</p>
                        <p><strong>Canal de ingreso:</strong> {record.informado.origen || 'INFORMADO POR CLIENTE'}</p>
                        {record.informado.variedad && (
                          <p><strong>Variedad / Calibre:</strong> {record.informado.variedad} ({record.informado.calibre || 'S/C'})</p>
                        )}
                        {record.informado.cajas && (
                          <p><strong>Cajas declaradas:</strong> {record.informado.cajas} cajas</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        El folio nunca ha sido informado previamente en ninguna solicitud de ZAFIRO.
                      </p>
                    )}
                  </div>

                  {/* 2. ¿En qué solicitud? */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-indigo-600" />
                        2. ¿En qué solicitud?
                      </span>
                      {record.solicitud.encontrado ? (
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-full text-[10px] font-bold font-mono">
                          {record.solicitud.solicitudCorrelativo}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold font-mono">
                          NINGUNA
                        </span>
                      )}
                    </div>
                    {record.solicitud.encontrado ? (
                      <div className="text-xs text-slate-600 space-y-0.5">
                        <p><strong>Solicitud:</strong> {record.solicitud.solicitudCorrelativo}</p>
                        <p><strong>Fecha programada:</strong> {record.solicitud.fecha || 'Pendiente'}</p>
                        <p><strong>Estado solicitud:</strong> {record.solicitud.estado}</p>
                        {record.solicitud.cliente && (
                          <p><strong>Cliente:</strong> {record.solicitud.cliente}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        No forma parte de solicitudes históricas en el sistema.
                      </p>
                    )}
                  </div>

                  {/* 3. ¿Cuándo fue escaneado? */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-cyan-600" />
                        3. ¿Cuándo fue escaneado?
                      </span>
                      {record.escaneado.escaneado ? (
                        <span className="px-2 py-0.5 bg-cyan-100 text-cyan-800 rounded-full text-[10px] font-bold font-mono">
                          ESCANEADO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold font-mono">
                          NO ESCANEADO
                        </span>
                      )}
                    </div>
                    {record.escaneado.escaneado ? (
                      <div className="text-xs text-slate-600 space-y-0.5">
                        <p><strong>Fecha / Hora:</strong> {record.escaneado.fecha} {record.escaneado.hora || ''}</p>
                        <p><strong>Lectura:</strong> Cámara OCR / Escáner de andén</p>
                        {record.escaneado.fotoUrl && (
                          <span className="text-[10px] text-blue-700 font-bold block">
                            ✓ Evidencia fotográfica asociada disponible
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        No registra captura física ni escaneo de código en andén todavía.
                      </p>
                    )}
                  </div>

                  {/* 4. ¿En qué despacho? */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-emerald-600" />
                        4. ¿En qué despacho?
                      </span>
                      {record.despacho.encontrado ? (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold font-mono">
                          {record.despacho.despachoCorrelativo}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold font-mono">
                          NINGUNO
                        </span>
                      )}
                    </div>
                    {record.despacho.encontrado ? (
                      <div className="text-xs text-slate-600 space-y-0.5">
                        <p><strong>Despacho:</strong> {record.despacho.despachoCorrelativo}</p>
                        <p><strong>Exportadora:</strong> {record.despacho.exportadora || 'S/I'}</p>
                        <p><strong>Planta:</strong> {record.despacho.planta || 'S/I'}</p>
                        {record.despacho.contenedor && (
                          <p><strong>Contenedor:</strong> {record.despacho.contenedor}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        No registra vinculación a ningún despacho ejecutado o activo.
                      </p>
                    )}
                  </div>

                  {/* 5. ¿Si fue cargado? */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Box className="w-4 h-4 text-amber-600" />
                        5. ¿Si fue cargado en contenedor?
                      </span>
                      {record.cargado.cargado ? (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[10px] font-bold font-mono">
                          CARGADO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold font-mono">
                          NO CARGADO
                        </span>
                      )}
                    </div>
                    {record.cargado.cargado ? (
                      <div className="text-xs text-slate-600 space-y-0.5">
                        <p>
                          <strong>Posición en estiba:</strong> Posición {record.cargado.posicion || 'S/P'}{' '}
                          ({record.cargado.lado || 'Centro'} - {record.cargado.orientacion || 'PUNTA'})
                        </p>
                        {record.cargado.temperatura !== undefined && (
                          <p><strong>Temperatura medida:</strong> {record.cargado.temperatura} °C</p>
                        )}
                        {record.cargado.termografo && (
                          <p><strong>Termógrafo asignado:</strong> {record.cargado.termografo}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        No registra asignación en plano de estiba físico en contenedor.
                      </p>
                    )}
                  </div>

                  {/* 6. ¿Si fue validado? */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-violet-600" />
                        6. ¿Si fue validado?
                      </span>
                      {record.validado.validado ? (
                        <span className="px-2 py-0.5 bg-violet-100 text-violet-800 rounded-full text-[10px] font-bold font-mono">
                          VALIDADO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold font-mono">
                          NO VALIDADO
                        </span>
                      )}
                    </div>
                    {record.validado.validado ? (
                      <div className="text-xs text-slate-600 space-y-0.5">
                        <p><strong>Estado:</strong> Validado conforme por control de calidad</p>
                        <p><strong>Fecha validación:</strong> {record.validado.fecha}</p>
                        {record.validado.observaciones && (
                          <p><strong>Notas:</strong> {record.validado.observaciones}</p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Aún no cuenta con cierre de validación operativa.
                      </p>
                    )}
                  </div>

                  {/* 7. ¿Si fue despachado? */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-rose-600" />
                        7. ¿Si fue despachado? (Cierre de Despacho)
                      </span>
                      {record.despachado.despachado ? (
                        <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded-full text-[10px] font-bold font-mono">
                          DESPACHADO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold font-mono">
                          NO DESPACHADO
                        </span>
                      )}
                    </div>
                    {record.despachado.despachado ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-700 bg-white p-2.5 rounded-xl border border-rose-100 font-mono">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Fecha Cierre</span>
                          <span className="font-bold">{record.despachado.fecha}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Sello Seguridad</span>
                          <span className="font-bold text-blue-900">{((record.despachado as any).selloSeguridad || record.despachado.selloSAG) || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Sello Naviera</span>
                          <span className="font-bold text-blue-900">{record.despachado.selloNaviera || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Hora Salida</span>
                          <span>{record.despachado.horaTermino || 'Cerrado'}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        El folio no registra despacho cerrado en ZAFIRO.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Audit Timeline */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase font-mono flex items-center gap-2">
                    <History className="w-4 h-4 text-[#004DB3]" />
                    <span>Línea de Vida y Bitácora de Eventos ({record.auditEvents.length})</span>
                  </h4>
                  <span className="text-[11px] font-mono text-slate-400">
                    Inmutable y auditable
                  </span>
                </div>

                {record.auditEvents.length === 0 ? (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center text-xs text-slate-500 font-mono">
                    Sin eventos auditados registrados en el historial para el folio {record.folio}.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {record.auditEvents.map((evt, idx) => (
                      <div
                        key={evt.id || idx}
                        className="p-3 bg-slate-50 hover:bg-blue-50/50 border border-slate-200 rounded-xl text-xs flex items-start justify-between gap-3 transition"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 bg-[#004DB3] text-white rounded text-[10px] font-mono font-bold">
                              {evt.eventType}
                            </span>
                            {evt.dispatchCorrelativo && (
                              <span className="text-xs font-mono font-bold text-blue-900">
                                {evt.dispatchCorrelativo}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600">
                            {evt.details || 'Evento operacional registrado en ZAFIRO'}
                          </p>
                          {evt.user && (
                            <span className="text-[10px] text-slate-400 block font-mono">
                              Usuario: {evt.user}
                            </span>
                          )}
                        </div>

                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {new Date(evt.timestamp).toLocaleString('es-CL')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-[11px] text-slate-500 font-mono">
            ZAFIRO Logistic & Cargo • Trazabilidad Fruta Fresca
          </div>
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
