import React, { useState, useEffect, useMemo } from 'react';
import {
  Boxes,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  ShieldAlert,
  Search,
  Trash2,
  Eye,
  Info,
  Unlock,
  Lock,
  Plus,
  History,
  MoreVertical,
  Check,
  Edit2,
  RefreshCw,
  XCircle
} from 'lucide-react';
import {
  RequestedPallet,
  Dispatch,
  ServiceConfiguration,
  FolioBatchValidationSummary,
  FolioBlockingPolicy
} from '../../types';
import { folioValidationService } from '../../services/folioValidationService';
import { UnifiedPalletEntryModal } from './UnifiedPalletEntryModal';
import { FolioDetailModal } from './FolioDetailModal';
import { FolioHistoryQueryModal } from './FolioHistoryQueryModal';

interface DetallePalletsDespacharModuleProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>) => void;
  allDispatches?: Dispatch[];
  config?: ServiceConfiguration | null;
  readOnly?: boolean;
}

export const DetallePalletsDespacharModule: React.FC<DetallePalletsDespacharModuleProps> = ({
  dispatch,
  onUpdateDispatch,
  allDispatches = [],
  config,
  readOnly = false
}) => {
  // Single Entry Modal State
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [selectedPalletForDetail, setSelectedPalletForDetail] = useState<RequestedPallet | null>(null);
  const [isHistoryQueryModalOpen, setIsHistoryQueryModalOpen] = useState(false);
  const [historyQueryInitialFolio, setHistoryQueryInitialFolio] = useState<string | undefined>(undefined);
  const [showSecondaryMenu, setShowSecondaryMenu] = useState(false);
  const [activeRowMenuId, setActiveRowMenuId] = useState<string | null>(null);

  // Table filtering & search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CORRECTOS' | 'OBSERVADOS' | 'ERRORES'>('ALL');

  // Inline editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFolioVal, setEditFolioVal] = useState('');
  const [editBoxesVal, setEditBoxesVal] = useState(160);

  // Carga Libre modal/prompt state
  const [showCargaLibrePrompt, setShowCargaLibrePrompt] = useState(false);
  const [cargaLibreReason, setCargaLibreReason] = useState(dispatch.cargaLibreJustificacion || '');

  const requestedPallets = useMemo(() => dispatch.requestedPallets || [], [dispatch.requestedPallets]);

  // Validation Summary State
  const [validationSummary, setValidationSummary] = useState<FolioBatchValidationSummary | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  // AUTOMATIC VALIDATION: Runs automatically without requiring manual "Validar" buttons
  const runValidation = async (palletsList: RequestedPallet[]) => {
    if (palletsList.length === 0) {
      setValidationSummary(null);
      return;
    }
    setIsValidating(true);
    try {
      const summary = await folioValidationService.validateBatch(
        palletsList.map(p => ({ folio: p.folio })),
        {
          currentDispatchId: dispatch?.id,
          clientId: dispatch?.clientId || 'client-default',
          exporterId: dispatch?.exporterId,
          plantId: dispatch?.plantId,
          allDispatches,
          config
        }
      );

      // Update statuses and matched previous dispatches on pallets
      const updatedPallets = palletsList.map((p, idx) => {
        const itemRes = summary.items[idx];
        if (!itemRes) return p;

        return {
          ...p,
          status: itemRes.status,
          validationNotes: itemRes.message,
          matchedPreviousDispatch: itemRes.details?.existingDispatchId
            ? {
                dispatchId: itemRes.details.existingDispatchId,
                correlativo: itemRes.details.existingCorrelativo || '',
                date: itemRes.details.existingDate || '',
                status: itemRes.details.existingStatus || '',
                exporterName: itemRes.details.exporterName,
                plantName: itemRes.details.plantName
              }
            : undefined
        };
      });

      setValidationSummary(summary);

      // Sync summary with dispatch
      onUpdateDispatch({
        requestedPallets: updatedPallets,
        requestedPalletsSummary: {
          totalSolicitados: updatedPallets.length,
          totalEscaneados: updatedPallets.filter(p => p.physicallyScanned).length,
          totalCargados: updatedPallets.filter(p => p.slotNumber !== undefined).length,
          totalValidados: updatedPallets.filter(p => p.status === 'NUEVO' || p.status === 'CONFIRMADO').length,
          totalDespachados: updatedPallets.filter(p => p.status === 'DESPACHADO').length,
          pendientes: updatedPallets.filter(p => !p.physicallyScanned).length
        }
      });
    } catch (err) {
      console.warn('Error running folio validation:', err);
    } finally {
      setIsValidating(false);
    }
  };

  // Re-run validation automatically when pallets change
  useEffect(() => {
    if (requestedPallets.length > 0 && !validationSummary) {
      runValidation(requestedPallets);
    }
  }, [requestedPallets.length]);

  // Handler for adding new folios from the unified modal
  const handleAddFolios = (newItems: Array<Partial<RequestedPallet>>) => {
    const timestamp = new Date().toISOString();
    const created: RequestedPallet[] = newItems.map(item => ({
      id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `plt-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      dispatchId: dispatch.id,
      dispatchRequestId: dispatch.id,
      folio: folioValidationService.normalizeFolio(item.folio || ''),
      speciesName: item.speciesName || 'CEREZAS',
      varietyName: item.varietyName || 'LAPINS',
      caliber: item.caliber || '2JD',
      boxes: item.boxes || 160,
      codigoEmbalaje: item.codigoEmbalaje || '123',
      nombreEtiqueta: item.nombreEtiqueta,
      clientId: dispatch?.clientId || 'client-default',
      exporterId: dispatch?.exporterId || '',
      plantId: dispatch?.plantId || '',
      origin: item.origin || 'MANUAL',
      status: 'NUEVO',
      reconciliationStatus: 'PENDIENTE',
      createdAt: timestamp,
      updatedAt: timestamp
    }));

    const combined = [...requestedPallets, ...created];
    runValidation(combined);

    // Record audit events
    created.forEach(p => {
      folioValidationService.recordFolioEvent({
        folio: p.folio,
        clientId: p.clientId || dispatch?.clientId || '',
        exporterId: p.exporterId || dispatch?.exporterId || '',
        plantId: p.plantId || dispatch?.plantId || '',
        eventType: 'INFORMADO',
        dispatchId: dispatch?.id || '',
        dispatchCorrelativo: dispatch?.correlativo,
        details: `Folio reservado vía ${p.origin}`
      });
    });
  };

  // Handler for removing a pallet
  const handleRemovePallet = (id: string) => {
    const updated = requestedPallets.filter(p => p.id !== id);
    runValidation(updated);
    setActiveRowMenuId(null);
  };

  // Blocking policy
  const blockingPolicy: FolioBlockingPolicy = dispatch?.folioBlockingPolicy || 'BLOQUEO_ESTRICTO_DESPACHADOS';

  const handleToggleBlockingPolicy = () => {
    const nextPolicy: FolioBlockingPolicy =
      blockingPolicy === 'BLOQUEO_ESTRICTO_DESPACHADOS'
        ? 'ADVERTIR_Y_PERMITIR'
        : 'BLOQUEO_ESTRICTO_DESPACHADOS';
    onUpdateDispatch({ folioBlockingPolicy: nextPolicy });
    setShowSecondaryMenu(false);
  };

  // Depurar duplicados
  const handleDepurarDuplicados = () => {
    const folios = requestedPallets.map(p => p.folio);
    const { cleanedList } = folioValidationService.cleanupDuplicatesAndAudit(
      folios,
      {
        clientId: dispatch?.clientId || 'client-default',
        dispatchId: dispatch?.id || '',
        dispatchCorrelativo: dispatch?.correlativo,
        reason: 'Depuración auditada de folios duplicados en Carga Solicitada'
      }
    );

    const seen = new Set<string>();
    const cleaned: RequestedPallet[] = [];
    requestedPallets.forEach(p => {
      const norm = folioValidationService.normalizeFolio(p.folio);
      if (!seen.has(norm) && cleanedList.includes(norm)) {
        seen.add(norm);
        cleaned.push(p);
      }
    });
    runValidation(cleaned);
    setShowSecondaryMenu(false);
  };

  // Inline editing
  const startInlineEdit = (p: RequestedPallet) => {
    setEditingId(p.id);
    setEditFolioVal(p.folio);
    setEditBoxesVal(p.boxes || 160);
    setActiveRowMenuId(null);
  };

  const saveInlineEdit = (id: string) => {
    const norm = folioValidationService.normalizeFolio(editFolioVal);
    if (!norm) return;

    const updated = requestedPallets.map(p =>
      p.id === id ? { ...p, folio: norm, boxes: editBoxesVal, updatedAt: new Date().toISOString() } : p
    );
    setEditingId(null);
    runValidation(updated);
  };

  // Computed metrics
  const totalBoxes = useMemo(() => {
    return requestedPallets.reduce((sum, p) => sum + (p.boxes || 160), 0);
  }, [requestedPallets]);

  const correctosCount = (validationSummary?.nuevos ?? 0) + requestedPallets.filter(p => p.status === 'NUEVO' || p.status === 'CONFIRMADO').length;
  const observadosCount = (validationSummary?.yaSolicitados ?? 0) + requestedPallets.filter(p => p.status === 'YA_SOLICITADO' || p.status === 'EN_PROCESO').length;
  const yaDespachadosCount = (validationSummary?.yaDespachados ?? 0) + requestedPallets.filter(p => p.status === 'YA_DESPACHADO').length;
  const duplicadosCount = (validationSummary?.duplicadosEnCarga ?? 0) + requestedPallets.filter(p => p.status === 'DUPLICADO_CARGA_ACTUAL').length;
  const hasIssues = yaDespachadosCount > 0 || duplicadosCount > 0 || observadosCount > 0;

  // Filtered list
  const filteredPallets = useMemo(() => {
    return requestedPallets.filter(p => {
      if (searchTerm) {
        const normSearch = searchTerm.toLowerCase();
        const matchesFolio = p.folio.toLowerCase().includes(normSearch);
        const matchesVariety = (p.varietyName || '').toLowerCase().includes(normSearch);
        if (!matchesFolio && !matchesVariety) return false;
      }

      if (statusFilter === 'CORRECTOS') return p.status === 'NUEVO' || p.status === 'CONFIRMADO';
      if (statusFilter === 'OBSERVADOS') return p.status === 'YA_SOLICITADO' || p.status === 'EN_PROCESO';
      if (statusFilter === 'ERRORES') return p.status === 'YA_DESPACHADO' || p.status === 'DUPLICADO_CARGA_ACTUAL';

      return true;
    });
  }, [requestedPallets, searchTerm, statusFilter]);

  return (
    <div className="space-y-6" id="module-detalle-pallets-despachar">
      {/* 1. Header Banner with ONE PRIMARY ACTION */}
      <div className="bg-white rounded-3xl border border-[#A8B5C4] shadow-xs p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#004DB3]/10 text-[#004DB3] flex items-center justify-center">
                <Boxes className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 tracking-tight uppercase">
                    DETALLE DE CARGA SOLICITADA
                  </h2>
                  {dispatch.isCargaLibre ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                      <Unlock className="w-3 h-3" />
                      <span>CARGA LIBRE</span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-blue-100 text-blue-900 border border-blue-200 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>CONTROL INFORMADO</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  Pallets asignados para este despacho por el operador en terreno. ZAFIRO valida los folios de forma automática contra su historial previo.
                </p>
              </div>
            </div>
          </div>

          {/* SINGLE PRIMARY ACTION + SECONDARY DROPDOWN MENU */}
          <div className="flex items-center gap-2">
            {!readOnly && (
              <button
                type="button"
                id="btn-open-unified-pallet-entry"
                onClick={() => setIsEntryModalOpen(true)}
                className="px-5 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>AGREGAR PALLETS</span>
              </button>
            )}

            {/* Secondary Actions Dropdown (⋯) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSecondaryMenu(!showSecondaryMenu)}
                className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer border border-slate-200"
                title="Más opciones de carga"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {showSecondaryMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-30 p-2 text-xs divide-y divide-slate-100">
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryQueryInitialFolio(undefined);
                        setIsHistoryQueryModalOpen(true);
                        setShowSecondaryMenu(false);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 rounded-xl flex items-center gap-2 text-slate-700 cursor-pointer"
                    >
                      <History className="w-4 h-4 text-indigo-600" />
                      <span>Auditoría de Folio</span>
                    </button>
                  </div>

                  {!readOnly && (
                    <div className="py-1 space-y-1">
                      <button
                        type="button"
                        onClick={handleDepurarDuplicados}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 rounded-xl flex items-center gap-2 text-slate-700 cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4 text-purple-600" />
                        <span>Depurar Duplicados</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleBlockingPolicy}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 rounded-xl flex items-center gap-2 text-slate-700 cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                        <span>
                          {blockingPolicy === 'BLOQUEO_ESTRICTO_DESPACHADOS'
                            ? 'Cambiar a Advertir y Permitir'
                            : 'Cambiar a Bloqueo Estricto'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Domain Constraint Notice (No plant inventory) */}
        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="w-4 h-4 text-[#004DB3] shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong>Regla de Trazabilidad ZAFIRO:</strong> Los folios asignados representan la carga para este despacho en andén. ZAFIRO no administra stock de planta; compara exclusivamente contra su propio historial de despachos y solicitudes activas.
          </div>
        </div>
      </div>

      {/* 2. AUTOMATIC VALIDATION SUMMARY (No technical buttons) */}
      <div className="bg-white rounded-3xl border border-[#A8B5C4] shadow-xs p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-4 flex-wrap">
            <div>
              <span className="text-[10px] uppercase font-mono font-bold text-slate-500 block">
                PALLETS RESERVADOS
              </span>
              <div className="text-base font-bold text-slate-900 font-mono">
                Total: <strong>{requestedPallets.length} pallets</strong> • <strong>{totalBoxes.toLocaleString()} cajas</strong>
              </div>
            </div>

            {isValidating && (
              <span className="text-xs text-blue-600 flex items-center gap-1 font-mono">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Validando automáticamente...</span>
              </span>
            )}
          </div>

          {/* Clean Status Pill Badges */}
          <div className="flex items-center gap-2 flex-wrap text-xs font-mono font-bold">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{correctosCount} correctos</span>
            </span>

            {observadosCount > 0 && (
              <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>{observadosCount} observados</span>
              </span>
            )}

            {yaDespachadosCount > 0 && (
              <span className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-900 border border-rose-200 flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                <span>{yaDespachadosCount} ya despachados</span>
              </span>
            )}

            {hasIssues && (
              <button
                type="button"
                id="btn-revisar-observaciones"
                onClick={() => setStatusFilter(statusFilter === 'ERRORES' ? 'ALL' : 'ERRORES')}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer text-xs font-bold"
              >
                {statusFilter === 'ERRORES' ? 'Ver Todos' : 'REVISAR OBSERVACIONES'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. TABLE OF RESERVED PALLETS */}
      <div className="bg-white rounded-3xl border border-[#A8B5C4] shadow-xs overflow-hidden">
        {/* Table Filter Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex bg-white p-1 rounded-xl border border-slate-200 text-xs font-bold font-mono">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({requestedPallets.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('CORRECTOS')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                statusFilter === 'CORRECTOS'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Correctos ({correctosCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ERRORES')}
              className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                statusFilter === 'ERRORES'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Con Observación ({yaDespachadosCount + observadosCount})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar folio..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:border-[#004DB3] focus:outline-hidden"
            />
          </div>
        </div>

        {/* Empty State or Table */}
        {requestedPallets.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Boxes className="w-8 h-8" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="text-sm font-bold text-slate-800 font-mono">
                Sin pallets reservados en este despacho
              </h3>
              <p className="text-xs text-slate-500">
                La exportadora debe presionar "AGREGAR PALLETS" para incorporar la carga solicitada.
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setIsEntryModalOpen(true)}
                className="px-5 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>AGREGAR PALLETS</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-mono text-[11px] uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Folio</th>
                  <th className="px-4 py-3">Especie</th>
                  <th className="px-4 py-3">Variedad</th>
                  <th className="px-4 py-3">Calibre</th>
                  <th className="px-4 py-3">Cajas</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">⋯</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {filteredPallets.map(pallet => {
                  const isEditing = editingId === pallet.id;

                  return (
                    <tr
                      key={pallet.id}
                      className={`hover:bg-slate-50 transition ${
                        pallet.status === 'YA_DESPACHADO'
                          ? 'bg-rose-50/40'
                          : pallet.status === 'DUPLICADO_CARGA_ACTUAL'
                            ? 'bg-purple-50/40'
                            : pallet.status === 'YA_SOLICITADO'
                              ? 'bg-amber-50/40'
                              : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editFolioVal}
                            onChange={e => setEditFolioVal(e.target.value)}
                            className="px-2 py-1 border border-blue-400 rounded font-mono font-bold uppercase text-blue-900 text-xs w-32"
                          />
                        ) : (
                          <strong className="text-slate-900 text-sm font-bold">
                            {pallet.folio}
                          </strong>
                        )}
                      </td>

                      <td className="px-4 py-3 font-sans font-medium text-slate-700">
                        {pallet.speciesName || 'CEREZAS'}
                      </td>

                      <td className="px-4 py-3 font-sans font-medium text-slate-700">
                        {pallet.varietyName || 'LAPINS'}
                      </td>

                      <td className="px-4 py-3 font-bold text-slate-800">
                        {pallet.caliber || '2JD'}
                      </td>

                      <td className="px-4 py-3">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editBoxesVal}
                            onChange={e => setEditBoxesVal(parseInt(e.target.value) || 0)}
                            className="px-2 py-1 border border-blue-400 rounded font-mono text-center text-xs w-16"
                          />
                        ) : (
                          <span className="font-semibold text-slate-800">
                            {pallet.boxes || 160}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold inline-block ${
                            pallet.status === 'NUEVO' || pallet.status === 'CONFIRMADO'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : pallet.status === 'YA_DESPACHADO'
                                ? 'bg-rose-100 text-rose-900 border border-rose-300'
                                : pallet.status === 'DUPLICADO_CARGA_ACTUAL'
                                  ? 'bg-purple-100 text-purple-900 border border-purple-300'
                                  : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {pallet.status === 'NUEVO'
                            ? 'CORRECTO'
                            : pallet.status === 'YA_DESPACHADO'
                              ? 'YA DESPACHADO'
                              : pallet.status}
                        </span>
                        {pallet.matchedPreviousDispatch && (
                          <div className="text-[10px] font-mono text-rose-700 font-bold">
                            Previo: {pallet.matchedPreviousDispatch.correlativo}
                          </div>
                        )}
                      </td>

                      {/* Clean ⋯ Menu per Row */}
                      <td className="px-4 py-3 text-right relative">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => saveInlineEdit(pallet.id)}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold"
                            >
                              Guardar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-[11px] font-bold"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="relative inline-block text-left">
                            <button
                              type="button"
                              onClick={() => setActiveRowMenuId(activeRowMenuId === pallet.id ? null : pallet.id)}
                              className="p-1.5 hover:bg-slate-200 text-slate-500 hover:text-slate-800 rounded-lg transition cursor-pointer"
                              title="Acciones para este pallet"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {activeRowMenuId === pallet.id && (
                              <div className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-xl z-20 p-1 divide-y divide-slate-100 text-xs font-sans">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPalletForDetail(pallet);
                                    setActiveRowMenuId(null);
                                  }}
                                  className="w-full px-3 py-1.5 text-left hover:bg-slate-50 rounded-lg flex items-center gap-2 text-slate-700"
                                >
                                  <Eye className="w-3.5 h-3.5 text-blue-600" />
                                  <span>Ver Detalle</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setHistoryQueryInitialFolio(pallet.folio);
                                    setIsHistoryQueryModalOpen(true);
                                    setActiveRowMenuId(null);
                                  }}
                                  className="w-full px-3 py-1.5 text-left hover:bg-slate-50 rounded-lg flex items-center gap-2 text-slate-700"
                                >
                                  <History className="w-3.5 h-3.5 text-indigo-600" />
                                  <span>Auditoría de Folio</span>
                                </button>

                                {!readOnly && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startInlineEdit(pallet)}
                                      className="w-full px-3 py-1.5 text-left hover:bg-slate-50 rounded-lg flex items-center gap-2 text-slate-700"
                                    >
                                      <Edit2 className="w-3.5 h-3.5 text-slate-600" />
                                      <span>Editar Datos</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleRemovePallet(pallet.id)}
                                      className="w-full px-3 py-1.5 text-left hover:bg-rose-50 rounded-lg flex items-center gap-2 text-rose-700"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                      <span>Eliminar de Reserva</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Unified Entry Modal */}
      <UnifiedPalletEntryModal
        isOpen={isEntryModalOpen}
        onClose={() => setIsEntryModalOpen(false)}
        onConfirmAdd={handleAddFolios}
        dispatch={dispatch}
      />

      {/* Folio Detail Modal */}
      {selectedPalletForDetail && (
        <FolioDetailModal
          isOpen={Boolean(selectedPalletForDetail)}
          onClose={() => setSelectedPalletForDetail(null)}
          pallet={selectedPalletForDetail}
          dispatch={dispatch}
        />
      )}

      {/* History 7-Point Query Modal */}
      {isHistoryQueryModalOpen && (
        <FolioHistoryQueryModal
          isOpen={isHistoryQueryModalOpen}
          onClose={() => setIsHistoryQueryModalOpen(false)}
          clientId={dispatch?.clientId || 'client-default'}
          initialFolio={historyQueryInitialFolio}
        />
      )}
    </div>
  );
};
