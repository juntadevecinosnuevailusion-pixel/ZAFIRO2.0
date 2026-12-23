import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ThermometerSnowflake,
  Wind,
  ShieldCheck,
  Truck,
  PlusCircle,
  FileText,
  User,
  MapPin,
  RefreshCw,
  PackageCheck,
  Lock,
  Unlock,
  GitBranch,
  X
} from 'lucide-react';
import { ProductivePallet, PalletColdEvent, PalletColdEventType } from '../../types/GestionFrio';
import { productivePalletRepository, palletEventRepository } from '../../repositories';

interface HistorialProcesosViewProps {
  initialFolio?: string;
  clientId?: string;
  plantId?: string;
  seasonId?: string;
  onNavigateDespacho?: (dispatchId: string) => void;
}

export const HistorialProcesosView: React.FC<HistorialProcesosViewProps> = ({
  initialFolio = '',
  clientId,
  plantId,
  seasonId,
  onNavigateDespacho
}) => {
  const [searchFolio, setSearchFolio] = useState(initialFolio);
  const [activePallet, setActivePallet] = useState<ProductivePallet | null>(null);
  const [palletEvents, setPalletEvents] = useState<PalletColdEvent[]>([]);
  const [allRecentEvents, setAllRecentEvents] = useState<PalletColdEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Event Modal
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);
  const [newEventTipo, setNewEventTipo] = useState<PalletColdEventType>('AUDITORIA');
  const [newEventDetalles, setNewEventDetalles] = useState('');
  const [newEventUsuario, setNewEventUsuario] = useState('Auditor Frío');
  const [savingEvent, setSavingEvent] = useState(false);

  const loadRecentEvents = async () => {
    try {
      const events = await palletEventRepository.getAll({ plantId, clientId });
      setAllRecentEvents(events.slice(0, 20));
    } catch (e) {
      console.error('Error cargando eventos recientes:', e);
    }
  };

  useEffect(() => {
    loadRecentEvents();
  }, [plantId, clientId]);

  useEffect(() => {
    if (initialFolio) {
      setSearchFolio(initialFolio);
      handleSearch(initialFolio);
    }
  }, [initialFolio]);

  const handleSearch = async (folioToSearch?: string) => {
    const query = (folioToSearch !== undefined ? folioToSearch : searchFolio).trim();
    if (!query) {
      setActivePallet(null);
      setPalletEvents([]);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const pallet = await productivePalletRepository.getByFolio(query);
      if (!pallet) {
        setActivePallet(null);
        setPalletEvents([]);
        setErrorMsg(`No se encontró ningún pallet con el Folio "${query}". Verifique el número.`);
      } else {
        setActivePallet(pallet);
        const events = await palletEventRepository.getByFolio(query);
        setPalletEvents(events);
      }
    } catch (e) {
      console.error('Error buscando historial de folio:', e);
      setErrorMsg('Error al consultar el historial de este folio.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEvent = async () => {
    if (!activePallet || !newEventDetalles.trim()) return;
    setSavingEvent(true);
    try {
      const evt: PalletColdEvent = {
        id: `EVT-${Date.now()}`,
        folio: activePallet.folio,
        palletId: activePallet.id,
        clientId: activePallet.clientId,
        plantId: activePallet.plantId,
        tipoEvento: newEventTipo,
        detalles: newEventDetalles.trim(),
        usuario: newEventUsuario.trim() || 'Auditor Frío',
        timestamp: new Date().toISOString()
      };
      await palletEventRepository.create(evt);
      setIsAddEventOpen(false);
      setNewEventDetalles('');
      await handleSearch(activePallet.folio);
      await loadRecentEvents();
    } catch (e) {
      console.error('Error guardando evento:', e);
    } finally {
      setSavingEvent(false);
    }
  };

  const getEventIcon = (tipo: PalletColdEventType) => {
    switch (tipo) {
      case 'RECEPCION':
        return <PackageCheck className="w-4 h-4 text-blue-600" />;
      case 'INGRESO_PREFRIO':
      case 'SALIDA_PREFRIO':
        return <Wind className="w-4 h-4 text-cyan-600" />;
      case 'TRASLADO_CAMARA':
        return <ThermometerSnowflake className="w-4 h-4 text-teal-600" />;
      case 'VALIDACION_CALIDAD':
        return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
      case 'REPALETIZAJE':
        return <GitBranch className="w-4 h-4 text-purple-600" />;
      case 'RESERVA_DESPACHO':
      case 'DESPACHO_CONFIRMADO':
        return <Truck className="w-4 h-4 text-indigo-600" />;
      case 'BLOQUEO_OPERACIONAL':
      case 'BLOQUEO_SAG':
        return <Lock className="w-4 h-4 text-rose-600" />;
      case 'DESBLOQUEO':
        return <Unlock className="w-4 h-4 text-emerald-600" />;
      default:
        return <History className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-xs">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                Historial y Trazabilidad de Folios
                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold font-mono">
                  Línea de Tiempo
                </span>
              </h1>
              <p className="text-xs text-slate-500">
                Auditoría completa de eventos: recepción, túnel pre-frío, cámara, validación, repaletizaje y despacho
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (activePallet) handleSearch(activePallet.folio);
              loadRecentEvents();
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* Folio Search Form */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <form
          onSubmit={e => {
            e.preventDefault();
            handleSearch();
          }}
          className="flex flex-col sm:flex-row items-center gap-2"
        >
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Ingrese Folio exacto (ej: 004523, 60047, 071004, 008129)..."
              value={searchFolio}
              onChange={e => setSearchFolio(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 font-mono text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs tracking-wide transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Consultar Trazabilidad</span>
          </button>
        </form>

        {errorMsg && (
          <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Main Pallet Profile & Timeline */}
      {activePallet && (
        <div className="space-y-4 animate-in fade-in">
          {/* Pallet Summary Banner */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex flex-col items-center justify-center font-mono">
                  <span className="text-[10px] uppercase font-bold text-slate-500">Folio</span>
                  <span className="text-sm font-black">{activePallet.folio}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-black text-slate-900">
                      {activePallet.varietyName} · {activePallet.cajas} cajas ({activePallet.kilosNeto.toFixed(1)} kg)
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 font-mono">
                      {activePallet.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Productor: <strong className="text-slate-700">{activePallet.producerName}</strong>{activePallet.producerCode ? ` (Cod: ${activePallet.producerCode})` : ''} · Lote: <strong className="text-slate-700">{activePallet.lote}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddEventOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Registrar Evento / Auditoría</span>
                </button>
              </div>
            </div>

            {/* Key Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Temperatura Pulpa</span>
                <span className="text-sm font-mono font-black text-cyan-800">
                  {activePallet.temperaturaActual.toFixed(1)} °C
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Ubicación Cámara</span>
                <span className="text-xs font-bold text-slate-800 block truncate">
                  {activePallet.camaraNombre || 'Sin asignar'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {activePallet.posicionCamara ? `Pos: ${activePallet.posicionCamara}` : 'Libre'}
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Validación Calidad</span>
                <span className={`text-xs font-bold block ${
                  activePallet.estadoValidacion === 'APROBADO' ? 'text-emerald-700' : 'text-slate-700'
                }`}>
                  {activePallet.estadoValidacion || 'PENDIENTE'}
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Recepción</span>
                <span className="text-xs font-mono text-slate-700 block">
                  {new Date(activePallet.fechaRecepcion).toLocaleDateString('es-CL')}
                </span>
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              Línea de Tiempo Operacional ({palletEvents.length} eventos registrados)
            </h3>

            {palletEvents.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                No hay eventos registrados para este folio. Puede registrar el primer evento de auditoría arriba.
              </div>
            ) : (
              <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {palletEvents.map((evt, idx) => (
                  <div key={evt.id || idx} className="relative group">
                    <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-white border-2 border-indigo-500 flex items-center justify-center shadow-xs">
                      <div className="w-2 h-2 rounded-full bg-indigo-600" />
                    </div>

                    <div className="bg-slate-50 hover:bg-indigo-50/40 p-3.5 rounded-xl border border-slate-200 transition">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                        <div className="flex items-center gap-2">
                          {getEventIcon(evt.tipoEvento)}
                          <span className="text-xs font-black text-slate-900 font-mono">
                            {evt.tipoEvento}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {new Date(evt.timestamp).toLocaleString('es-CL')}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">
                        {evt.detalles}
                      </p>

                      <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>Responsable: <strong>{evt.usuario}</strong></span>
                        </span>
                        {evt.referenciaId && (
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            Ref: {evt.referenciaId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Global Events in Plant */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600" />
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Últimos Eventos de la Planta ({allRecentEvents.length})
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">Trazabilidad global</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-100/80 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Folio</th>
                <th className="px-3 py-2.5">Tipo Evento</th>
                <th className="px-3 py-2.5">Detalles</th>
                <th className="px-3 py-2.5">Responsable</th>
                <th className="px-3 py-2.5 text-right">Fecha / Hora</th>
                <th className="px-3 py-2.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allRecentEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No se registran eventos recientes.
                  </td>
                </tr>
              ) : (
                allRecentEvents.map(evt => (
                  <tr key={evt.id} className="hover:bg-slate-50 transition">
                    <td className="px-3 py-2 font-mono font-black text-slate-900">
                      <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[#004DB3]">
                        {evt.folio}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono font-bold text-slate-800">
                      <div className="flex items-center gap-1.5">
                        {getEventIcon(evt.tipoEvento)}
                        <span>{evt.tipoEvento}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-slate-700 max-w-xs truncate">
                      {evt.detalles}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {evt.usuario}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-500 text-[11px]">
                      {new Date(evt.timestamp).toLocaleString('es-CL')}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchFolio(evt.folio);
                          handleSearch(evt.folio);
                        }}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                      >
                        Ver Línea
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Registrar Nuevo Evento */}
      {isAddEventOpen && activePallet && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-xl space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-indigo-600" />
                <h3 className="text-sm font-black text-slate-900">
                  Registrar Evento en Folio {activePallet.folio}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddEventOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Tipo de Evento Operacional
                </label>
                <select
                  value={newEventTipo}
                  onChange={e => setNewEventTipo(e.target.value as PalletColdEventType)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="AUDITORIA">Auditoría / Nota Operacional</option>
                  <option value="TRASLADO_CAMARA">Traslado / Movimiento de Cámara</option>
                  <option value="VALIDACION_CALIDAD">Inspección de Calidad</option>
                  <option value="BLOQUEO_OPERACIONAL">Bloqueo Operacional / Cuarentena</option>
                  <option value="DESBLOQUEO">Desbloqueo Operacional</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Detalles / Observaciones del Evento
                </label>
                <textarea
                  rows={3}
                  value={newEventDetalles}
                  onChange={e => setNewEventDetalles(e.target.value)}
                  placeholder="Describa el motivo, medición o movimiento realizado..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Usuario Responsable
                </label>
                <input
                  type="text"
                  value={newEventUsuario}
                  onChange={e => setNewEventUsuario(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsAddEventOpen(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEvent}
                disabled={savingEvent || !newEventDetalles.trim()}
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                {savingEvent ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Guardar Evento</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
