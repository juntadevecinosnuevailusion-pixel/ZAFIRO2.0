import React, { useState } from 'react';
import {
  Dispatch,
  DispatchStatus,
  PalletRecord,
  StowagePlan as IStowagePlan
} from '../../types';
import { stowageService } from '../../services/stowageService';
import { StowagePlanRenderer } from '../stowage/StowagePlanRenderer';
import {
  FileText,
  Truck,
  Box,
  Thermometer,
  ShieldCheck,
  Calendar,
  Layers,
  ArrowRight,
  Maximize2,
  X,
  AlertTriangle,
  CheckCircle2,
  Radio,
  DoorClosed,
  Clock,
  Printer,
  FileSpreadsheet,
  Check
} from 'lucide-react';

interface DispatchDetailViewProps {
  dispatch: Dispatch;
  onUpdateDispatch?: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onOpenFlowStep?: (stepId: any) => void;
  onClose?: () => void;
  canEdit?: boolean;
}

export const DispatchDetailView: React.FC<DispatchDetailViewProps> = ({
  dispatch,
  onUpdateDispatch,
  onOpenFlowStep,
  onClose,
  canEdit = true
}) => {
  const [isFullStowageModalOpen, setIsFullStowageModalOpen] = useState(false);

  const plan = dispatch.stowagePlan;
  const stats = plan ? stowageService.getStowageStats(plan, dispatch) : null;
  const validation = plan ? stowageService.validateStowagePlan(plan, dispatch) : null;

  const occupiedPositions = plan ? plan.positions.filter(p => p.palletId || p.palletFolio) : [];
  const loadedCount = plan ? plan.positions.filter(p => p.status === 'CARGADA' || p.status === 'VALIDADA').length : 0;
  const validatedCount = plan ? plan.positions.filter(p => p.status === 'VALIDADA').length : 0;

  return (
    <div className="space-y-6">
      {/* Header Ficha Única */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#004DB3] flex items-center justify-center text-white font-black text-base sm:text-lg shrink-0">
            {dispatch.correlativo}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Ficha Única del Despacho
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 text-xs font-mono font-black uppercase ${
                  dispatch.status === 'Validado' || dispatch.status === 'Cerrado'
                    ? 'bg-emerald-100 text-emerald-950 border-emerald-600'
                    : dispatch.status === 'En proceso'
                      ? 'bg-amber-100 text-amber-950 border-amber-500'
                      : 'bg-blue-100 text-blue-950 border-blue-500'
                }`}
              >
                {dispatch.status === 'Validado' || dispatch.status === 'Cerrado' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-amber-800" />
                )}
                <span>{dispatch.status}</span>
              </span>
            </div>
            <p className="text-xs text-slate-700 font-mono tabular-field mt-0.5">
              {dispatch.registrationName} • Exportadora: <strong className="text-slate-950">{dispatch.exportadora}</strong> • Planta:{' '}
              <strong className="text-slate-950">{dispatch.plantName || 'Principal'}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E2E8F0]">
          {onOpenFlowStep && (
            <button
              type="button"
              onClick={() => onOpenFlowStep('05-carga-estiba')}
              className="flex-1 sm:flex-initial min-h-[52px] sm:min-h-[44px] px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white text-sm sm:text-xs font-black rounded-xl flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
            >
              <span>Continuar en andén</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[52px] min-w-[52px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl transition cursor-pointer shrink-0"
              aria-label="Cerrar expediente"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Grid: Overview + Stowage Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: General Info (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Instructivo & Transporte Card */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <FileText className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-sm font-bold text-slate-900 uppercase font-mono">
                Datos del Despacho & Contenedor
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-mono">Instructivo</span>
                <strong className="text-slate-900 font-mono">{dispatch.numeroInstructivo}</strong>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-mono">Tipo Despacho</span>
                <strong className="text-slate-900">{dispatch.tipoDespacho}</strong>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-mono">Contenedor</span>
                <strong className="text-slate-900 font-mono font-bold text-blue-900">
                  {dispatch.numeroContenedor || 'S/N'}
                </strong>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-mono">Nave / Naviera</span>
                <strong className="text-slate-900">{dispatch.nave} ({dispatch.naviera})</strong>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-mono">Chofer / Camión</span>
                <span className="text-slate-800">
                  {dispatch.nombreConductor || 'Pendiente'} ({dispatch.patenteCamion || 'S/P'})
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-mono">Total Pallets / Cajas</span>
                <strong className="text-slate-900 font-mono">
                  {dispatch.palletsCount} pal. / {dispatch.totalBoxes} cj.
                </strong>
              </div>
            </div>
          </div>

          {/* Sellos y Cierre del Contenedor */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <DoorClosed className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-sm font-bold text-slate-900 uppercase font-mono">
                Cierre, Sellos & Guía de Despacho
              </h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 block">Sello Tapón (Recepción Patio)</span>
                    <strong className="text-slate-900 font-mono">
                      {dispatch.revisionContenedor?.numeroSelloTapon || 'PENDIENTE'}
                    </strong>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 text-[10px] font-bold font-mono">
                  PATIO
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  <DoorClosed className="w-4 h-4 text-slate-700" />
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 block">Sello SAG / Sello Naviera</span>
                    <strong className="text-slate-900 font-mono">
                      SAG: {dispatch.cierrePuertas?.selloSAG || 'S/S'} • NAV: {dispatch.cierrePuertas?.selloNaviera || 'S/S'}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-700" />
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 block">Guía de Despacho SII</span>
                    <strong className="text-slate-900 font-mono">
                      {dispatch.cierrePuertas?.guiaDespacho || dispatch.guiaSII || dispatch.guiaDespacho || 'PENDIENTE'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Detalle de Pallets a Despachar (Informado por Cliente) */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#004DB3]" />
                <h3 className="text-sm font-bold text-slate-900 uppercase font-mono">
                  Pallets Informados por Cliente
                </h3>
              </div>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                (dispatch.requestedPallets || []).length > 0
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {(dispatch.requestedPallets || []).length > 0 ? `${dispatch.requestedPallets!.length} Informados` : 'Carga Libre'}
              </span>
            </div>

            {(dispatch.requestedPallets || []).length > 0 ? (
              <div className="space-y-2">
                <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                  {dispatch.requestedPallets!.map((rp, idx) => {
                    const isLoaded = (dispatch.pallets || []).some(p => p.folio && p.folio.trim().toUpperCase() === rp.folio.trim().toUpperCase());
                    return (
                      <div
                        key={rp.id || idx}
                        className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">{rp.folio}</span>
                          <span className="text-slate-500 text-[11px]">{rp.varietyName || 'Cerezas'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-600 font-mono text-[11px]">{rp.boxes || 160} cj</span>
                          {isLoaded ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                              <Check className="w-3 h-3" /> CARGADO
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-200 px-1.5 py-0.5 rounded">
                              PENDIENTE
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">
                {dispatch.isCargaLibre
                  ? 'Despacho registrado bajo modalidad Carga Libre (sin detalle previo informado por cliente).'
                  : 'No se ingresaron folios previos informados.'}
              </p>
            )}
          </div>
        </div>

        {/* Right Column: MODULE “PLANO DE ESTIBA” (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-5">
            {/* Module Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#004DB3]" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 tracking-tight">
                    MÓDULO: PLANO DE ESTIBA
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    Distribución física en contenedor reefer • {plan?.containerNumber || dispatch.numeroContenedor || 'S/N'}
                  </p>
                </div>
              </div>

              {plan && (
                <button
                  type="button"
                  id="btn-ver-plano-completo"
                  onClick={() => setIsFullStowageModalOpen(true)}
                  className="px-3.5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>VER PLANO COMPLETO</span>
                </button>
              )}
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                <span className="text-[10px] font-mono uppercase text-slate-500 block font-bold">
                  Posiciones
                </span>
                <strong className="text-base font-black text-slate-900 font-mono">
                  {plan ? plan.positions.length : '-'}
                </strong>
                <span className="text-[9px] text-slate-400 block font-mono">100% físicas</span>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-center">
                <span className="text-[10px] font-mono uppercase text-blue-700 block font-bold">
                  Ocupadas
                </span>
                <strong className="text-base font-black text-blue-900 font-mono">
                  {occupiedPositions.length}
                </strong>
                <span className="text-[9px] text-blue-600 block font-mono">
                  {stats ? `${stats.percentage}%` : '0%'}
                </span>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                <span className="text-[10px] font-mono uppercase text-emerald-700 block font-bold">
                  Cargadas / OK
                </span>
                <strong className="text-base font-black text-emerald-900 font-mono">
                  {loadedCount}
                </strong>
                <span className="text-[9px] text-emerald-600 block font-mono">Físicas</span>
              </div>

              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-center">
                <span className="text-[10px] font-mono uppercase text-indigo-700 block font-bold">
                  Validadas
                </span>
                <strong className="text-base font-black text-indigo-900 font-mono">
                  {validatedCount}
                </strong>
                <span className="text-[9px] text-indigo-600 block font-mono">SAG / Calidad</span>
              </div>
            </div>

            {/* Quick Status Bar */}
            {plan && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                    <span className="text-slate-700">Punta: <strong>{stats?.punta || 0}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span className="text-slate-700">Espejo: <strong>{stats?.espejo || 0}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="text-slate-700">
                      Cartón Piso:{' '}
                      <strong>{plan.cartonPisoPresente ? 'Presente (OK)' : 'Ausente'}</strong>
                    </span>
                  </div>
                </div>

                <span
                  className={`px-2 py-0.5 rounded font-mono font-bold uppercase text-[10px] ${
                    plan.status === 'VALIDADO'
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-blue-100 text-blue-900'
                  }`}
                >
                  Estado: {plan.status}
                </span>
              </div>
            )}

            {/* Interactive Preview / Mini-Viewer via StowagePlanRenderer */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-inner">
              <StowagePlanRenderer
                plan={dispatch.stowagePlan}
                dispatch={dispatch}
                viewMode="ficha"
                interactive={false}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Full Stowage Modal (when "VER PLANO COMPLETO" is clicked) */}
      {isFullStowageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-5xl w-full max-h-[92dvh] border border-[#E2E8F0] shadow-2xl overflow-hidden flex flex-col">
            {/* Modal Top Bar */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#004DB3] flex items-center justify-center font-black text-white text-xs sm:text-sm font-mono shrink-0">
                  40 HR
                </div>
                <div>
                  <h2 className="text-xs sm:text-base font-bold leading-tight">
                    Plano de Estiba Completo • {dispatch.correlativo}
                  </h2>
                  <p className="text-[11px] text-slate-400 font-mono truncate max-w-[200px] sm:max-w-none">
                    {dispatch.palletsCount} Pallets • {dispatch.exportadora}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsFullStowageModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Unified StowagePlanRenderer Component */}
            <div className="p-3 sm:p-6 overflow-y-auto flex-1 bg-slate-50 space-y-4 sm:space-y-6">
              <StowagePlanRenderer
                plan={dispatch.stowagePlan}
                dispatch={dispatch}
                viewMode="completo"
                interactive={canEdit}
              />
            </div>

            {/* Modal Footer */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 bg-white border-t border-slate-200 flex justify-between items-center text-xs shrink-0">
              <span className="text-slate-500 font-mono text-[11px] hidden sm:inline">
                ZAFIRO Logistic & Cargo • Plano de Estiba Reefer
              </span>
              <button
                type="button"
                onClick={() => setIsFullStowageModalOpen(false)}
                className="w-full sm:w-auto h-10 px-5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition cursor-pointer flex items-center justify-center"
              >
                Cerrar Plano
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
