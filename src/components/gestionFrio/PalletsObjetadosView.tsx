import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  RotateCcw,
  CheckCircle2,
  Wrench,
  Search,
  Filter,
  Eye,
  FileText,
  Clock,
  ArrowRight,
  ShieldCheck,
  Building2,
  X,
  History,
  Camera,
  Check,
  AlertOctagon
} from 'lucide-react';
import { ProductivePallet, PalletValidation } from '../../types/GestionFrio';
import { productivePalletRepository, palletValidationRepository, palletEventRepository } from '../../repositories';

interface PalletsObjetadosViewProps {
  clientId?: string;
  plantId?: string;
  seasonId?: string;
  onNavigateValidacion: (folio: string) => void;
  onNavigateHistorial?: (folio: string) => void;
}

export const PalletsObjetadosView: React.FC<PalletsObjetadosViewProps> = ({
  clientId,
  plantId,
  seasonId,
  onNavigateValidacion,
  onNavigateHistorial
}) => {
  const [objetados, setObjetados] = useState<ProductivePallet[]>([]);
  const [validations, setValidations] = useState<PalletValidation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterReason, setFilterReason] = useState<string>('ALL');
  const [filterState, setFilterState] = useState<string>('ALL');

  // Corrective action modal
  const [selectedPalletForCorrection, setSelectedPalletForCorrection] = useState<ProductivePallet | null>(null);
  const [correctiveActionType, setCorrectiveActionType] = useState('REZUNCHE');
  const [correctionDetails, setCorrectionDetails] = useState('');
  const [correctionTechnician, setCorrectionTechnician] = useState('Técnico Control de Calidad');

  // Supervisor release modal
  const [selectedPalletForRelease, setSelectedPalletForRelease] = useState<ProductivePallet | null>(null);
  const [supervisorName, setSupervisorName] = useState('Supervisor General Frigorífico');
  const [releaseJustification, setReleaseJustification] = useState('');

  // Detailed History Modal ("Ver historial")
  const [selectedPalletForDetail, setSelectedPalletForDetail] = useState<ProductivePallet | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const all = await productivePalletRepository.getAll({ clientId, plantId, seasonId });
      const vals = await palletValidationRepository.getAll({ clientId, plantId });
      // Filter blocked, rejected, observed, or conditional pallets
      const blocked = all.filter(p =>
        p.status === 'BLOQUEADO' ||
        p.esObservado === true ||
        p.estadoValidacion === 'RECHAZADO' ||
        p.estadoValidacion === 'CONDICIONAL'
      );
      setObjetados(blocked);
      setValidations(vals);
    } catch (e) {
      console.error('Error cargando pallets objetados:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [clientId, plantId, seasonId]);

  // Metrics calculations
  const metrics = useMemo(() => {
    const total = objetados.length;
    const pendientes = objetados.filter(p => p.estadoValidacion === 'PENDIENTE' || !p.estadoValidacion || p.status === 'BLOQUEADO').length;
    const corregidosLiberados = objetados.filter(p => p.status === 'VALIDADO' || p.estadoValidacion === 'APROBADO').length;
    const noConformes = objetados.filter(p => p.estadoValidacion === 'RECHAZADO').length;
    return { total, pendientes, corregidosLiberados, noConformes };
  }, [objetados]);

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPalletForCorrection) return;

    try {
      const detailsText = `Acción Correctiva [${correctiveActionType}]: ${correctionDetails}`;
      await productivePalletRepository.updateByFolio(selectedPalletForCorrection.folio, {
        observaciones: detailsText,
        esObservado: true
      });

      await palletEventRepository.create({
        id: `evt-${Date.now()}-${selectedPalletForCorrection.folio}`,
        folio: selectedPalletForCorrection.folio,
        palletId: selectedPalletForCorrection.id,
        clientId: selectedPalletForCorrection.clientId,
        plantId: selectedPalletForCorrection.plantId,
        tipoEvento: 'AUDITORIA',
        detalles: `Registro de corrección física en packing: ${detailsText}`,
        usuario: correctionTechnician,
        timestamp: new Date().toISOString()
      });

      setSelectedPalletForCorrection(null);
      setCorrectionDetails('');
      await loadData();
    } catch (err) {
      console.error('Error registrando corrección:', err);
    }
  };

  const handleSupervisorRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPalletForRelease) return;

    try {
      await productivePalletRepository.updateByFolio(selectedPalletForRelease.folio, {
        status: 'VALIDADO',
        esObservado: false,
        estadoValidacion: 'APROBADO',
        motivoObservacionActual: undefined,
        observaciones: `Levantamiento de objeción autorizado por: ${supervisorName}. Justificación: ${releaseJustification}`
      });

      await palletEventRepository.create({
        id: `evt-${Date.now()}-${selectedPalletForRelease.folio}`,
        folio: selectedPalletForRelease.folio,
        palletId: selectedPalletForRelease.id,
        clientId: selectedPalletForRelease.clientId,
        plantId: selectedPalletForRelease.plantId,
        tipoEvento: 'DESBLOQUEO',
        detalles: `Objeción levantada por supervisor ${supervisorName}. Dictamen: ${releaseJustification}`,
        usuario: supervisorName,
        timestamp: new Date().toISOString()
      });

      setSelectedPalletForRelease(null);
      setReleaseJustification('');
      await loadData();
    } catch (err) {
      console.error('Error en levantamiento de objeción:', err);
    }
  };

  const filtered = objetados.filter(p => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchFolio = p.folio.toLowerCase().includes(term);
      const matchVar = p.varietyName.toLowerCase().includes(term);
      const matchProd = p.producerName.toLowerCase().includes(term);
      if (!matchFolio && !matchVar && !matchProd) return false;
    }
    if (filterReason !== 'ALL') {
      const reasonText = (p.motivoObservacionActual || p.observaciones || '').toLowerCase();
      if (!reasonText.includes(filterReason.toLowerCase())) return false;
    }
    if (filterState !== 'ALL') {
      if (filterState === 'RECHAZADO' && p.estadoValidacion !== 'RECHAZADO') return false;
      if (filterState === 'CONDICIONAL' && p.estadoValidacion !== 'CONDICIONAL') return false;
      if (filterState === 'BLOQUEADO' && p.status !== 'BLOQUEADO') return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-in font-sans pb-12">
      {/* Top Header / Title Banner */}
      <div className="bg-[#102B46] border border-[#0B1E32] rounded-2xl p-5 sm:p-6 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-[#C94343]/20 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#0B1E32] border border-[#C94343]/50 text-rose-400 text-xs font-mono font-bold">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>ZAFIRO • TRAZABILIDAD OPERACIONAL • OBJETADOS</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Seguimiento de Pallets Objetados & Retenidos
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl font-medium">
              Consulta y seguimiento en tiempo real de observaciones detectadas durante la validación física en andén y frigorífico.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
              <span>Actualizar Lista</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Objetados Registrados */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">Objetados Registrados</span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
            {metrics.total}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-medium">
            Total histórico activo en planta
          </div>
        </div>

        {/* Metric 2: Pendientes de Corrección */}
        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
          <div className="flex items-center justify-between text-amber-700 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">Pendientes de Corrección</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 font-mono">
            {metrics.pendientes}
          </div>
          <div className="mt-1 text-[11px] text-amber-700 font-semibold">
            Requieren acción en andén
          </div>
        </div>

        {/* Metric 3: Corregidos y Liberados */}
        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between text-emerald-700 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">Corregidos y Liberados</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 font-mono">
            {metrics.corregidosLiberados}
          </div>
          <div className="mt-1 text-[11px] text-emerald-700 font-semibold">
            Habilitados para despacho
          </div>
        </div>

        {/* Metric 4: No Conformes */}
        <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs">
          <div className="flex items-center justify-between text-rose-700 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">No Conformes</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 font-mono">
            {metrics.noConformes}
          </div>
          <div className="mt-1 text-[11px] text-rose-700 font-semibold">
            Rechazados por control de calidad
          </div>
        </div>
      </div>

      {/* Filters Section */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-[#1765D1]" />
          <span>Filtros de Búsqueda y Seguimiento</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {/* Buscar por folio */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por folio..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1765D1]"
            />
          </div>

          {/* Motivo de objeción */}
          <div>
            <select
              value={filterReason}
              onChange={e => setFilterReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1765D1]"
            >
              <option value="ALL">Todos los Motivos</option>
              <option value="zunchado">Zunchado deficiente</option>
              <option value="etiqueta">Reetiquetado</option>
              <option value="cajas">Cajas dañadas</option>
              <option value="ventana">Diferencia de ventana</option>
            </select>
          </div>

          {/* Estado */}
          <div>
            <select
              value={filterState}
              onChange={e => setFilterState(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#1765D1]"
            >
              <option value="ALL">Todos los Estados</option>
              <option value="RECHAZADO">No conforme</option>
              <option value="CONDICIONAL">En corrección</option>
              <option value="BLOQUEADO">Pendiente</option>
            </select>
          </div>
        </div>
      </div>

      {/* Pallets List Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
            Registros de Pallets Objetados ({filtered.length})
          </h3>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setFilterReason('ALL');
              setFilterState('ALL');
            }}
            className="text-xs font-bold text-[#1765D1] hover:underline cursor-pointer"
          >
            Limpiar filtros
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs italic">
            No se encontraron registros de pallets objetados con los filtros seleccionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Folio</th>
                  <th className="p-3">Estado Actual</th>
                  <th className="p-3">Cliente / Exportadora</th>
                  <th className="p-3">Motivo de Objeción</th>
                  <th className="p-3 text-right">Acciones & Historial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(p => {
                  const isNoConforme = p.estadoValidacion === 'RECHAZADO';
                  const isCorregido = p.status === 'VALIDADO';
                  const badgeClass = isNoConforme
                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                    : isCorregido
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-100 text-amber-800 border border-amber-300';
                  const statusLabel = isNoConforme ? 'No conforme' : isCorregido ? 'Corregido y liberado' : 'Pendiente';

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition">
                      <td className="p-3 font-mono font-bold text-slate-900 text-sm">
                        Folio {p.folio}
                      </td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold font-mono ${badgeClass}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="p-3 font-medium text-slate-800">
                        {p.exporterId || 'Blossom'}
                      </td>
                      <td className="p-3 font-semibold text-rose-900">
                        {p.motivoObservacionActual || p.observaciones || 'Zunchado deficiente'}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPalletForDetail(p)}
                            className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1765D1] font-bold text-xs transition flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ver historial</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL: HISTORIAL INDIVIDUAL DEL FOLIO (Especificación exacta de la pantalla 3) */}
      {/* ========================================================================= */}
      {selectedPalletForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in font-sans">
            <div className="bg-[#102B46] text-white p-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-[#16B8B0]" />
                <h3 className="text-sm font-black uppercase tracking-wider font-mono">
                  Historial del Pallet • Folio {selectedPalletForDetail.folio}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPalletForDetail(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left">
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100 w-1/3">Folio</td>
                      <td className="p-3 font-mono font-bold text-slate-900">{selectedPalletForDetail.folio}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100">Motivo</td>
                      <td className="p-3 font-semibold text-rose-700">{selectedPalletForDetail.motivoObservacionActual || selectedPalletForDetail.observaciones || 'Zunchado deficiente'}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100">Fecha y hora</td>
                      <td className="p-3 text-slate-800 font-mono">{new Date(selectedPalletForDetail.updatedAt || selectedPalletForDetail.createdAt || Date.now()).toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100">Responsable</td>
                      <td className="p-3 text-slate-800">Inspector Control Calidad / Andén</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100">Evidencia</td>
                      <td className="p-3 text-slate-800">
                        <div className="flex items-center gap-1.5 text-blue-600 font-semibold">
                          <Camera className="w-4 h-4" />
                          <span>Fotografía del problema adjunta (Respaldo físico)</span>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100">Corrección</td>
                      <td className="p-3 text-slate-800">
                        {selectedPalletForDetail.observaciones?.includes('Acción Correctiva') ? selectedPalletForDetail.observaciones : 'Pendiente de rezunche / acondicionamiento físico'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100">Reinspección</td>
                      <td className="p-3 text-slate-800">
                        {selectedPalletForDetail.status === 'VALIDADO' ? 'Aprobada tras reinspección en andén' : 'Pendiente de reinspección final'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600 bg-slate-100">Estado actual</td>
                      <td className="p-3 font-bold font-mono">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] ${selectedPalletForDetail.status === 'VALIDADO' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {selectedPalletForDetail.status === 'VALIDADO' ? 'Liberado / Aprobado' : 'Pendiente de corrección'}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    const folio = selectedPalletForDetail.folio;
                    setSelectedPalletForDetail(null);
                    onNavigateValidacion(folio);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1765D1] hover:bg-[#1252B5] text-white font-bold transition cursor-pointer shadow-xs"
                >
                  Ir a Reinspección / Corregir
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPalletForDetail(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-white font-bold transition cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function RefreshCwIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}
