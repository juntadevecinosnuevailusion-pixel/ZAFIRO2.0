import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Grid,
  ChevronRight,
  CalendarClock,
  Truck,
  Box,
  ArrowRight
} from 'lucide-react';
import { Dispatch } from '../../types';
import { OPERATION_STAGES, evaluateAllStages } from '../../services/workflowStageService';

interface DispatchCardProps {
  dispatch: Dispatch;
  onSelectDispatch: (id: string, initialStep?: string) => void;
}

export const DispatchCard: React.FC<DispatchCardProps> = ({
  dispatch,
  onSelectDispatch
}) => {
  if (!dispatch) return null;

  const evaluations = evaluateAllStages(dispatch);
  const completedStages = OPERATION_STAGES.filter(
    s => evaluations[s.id].status === 'COMPLETADA' || evaluations[s.id].status === 'EXCEPCION_AUTORIZADA'
  ).length;

  const isEnProceso = dispatch.status === 'En proceso';
  const isCerrado = dispatch.status === 'Cerrado' || dispatch.status === 'Validado';
  const isAlerta = dispatch.status === 'Con alerta';

  const species = dispatch.speciesName || 'Consolidación';
  const exporter = dispatch.exportadora || dispatch.exporterName || 'Exportadora';
  const plant = dispatch.plantName || 'Planta Principal';
  const container = dispatch.numeroContenedor || 'Sin contenedor';

  const loadedPalletsCount =
    dispatch.pallets?.filter(p => p && p.folio && p.folio.trim() !== '').length || 0;
  const targetPallets = dispatch.palletsCount || 20;
  const totalBoxes = dispatch.totalBoxes || 0;

  const stowageName =
    dispatch.stowagePlan?.name || (targetPallets === 21 ? 'Estiba 21P' : 'Estiba 20P');
  const stowageVersion = 'V3';

  const alertsCount = isAlerta
    ? Math.max(1, dispatch.auditLogs?.filter(l => l.action.toLowerCase().includes('alerta')).length || 1)
    : dispatch.auditLogs?.filter(l => l.action.toLowerCase().includes('alerta')).length || 0;

  const docsCount =
    (dispatch.documentoInstructivo ? 1 : 0) +
    (dispatch.archivosCarpeta?.length || 1) +
    (dispatch.reportGeneratedAt ? 1 : 0);

  // Badge de estado legible SIEMPRE por Texto + Ícono (alto contraste solar)
  const renderStatusBadge = () => {
    if (isAlerta) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-rose-100 text-rose-950 border-2 border-rose-500 shrink-0">
          <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>CON ALERTA</span>
        </span>
      );
    }
    if (isCerrado) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-100 text-emerald-950 border-2 border-emerald-600 shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>CERRADO</span>
        </span>
      );
    }
    if (isEnProceso) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-amber-100 text-amber-950 border-2 border-amber-500 shrink-0">
          <Clock className="w-4 h-4 text-amber-800 shrink-0" />
          <span>EN PROCESO</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black bg-blue-100 text-blue-950 border-2 border-blue-500 shrink-0">
        <CalendarClock className="w-4 h-4 text-[#004DB3] shrink-0" />
        <span>PROGRAMADO</span>
      </span>
    );
  };

  // Acción primaria móvil simplificada ("Continuar en andén" / "Ver expediente")
  const primaryMobileLabel = isCerrado ? 'Ver expediente' : 'Continuar en andén';
  const primaryMobileTarget = isCerrado
    ? '08-reporte-final'
    : dispatch.currentStage || '04-recepcion-pallets';

  return (
    <div className="bg-white border-2 border-slate-300 rounded-2xl shadow-xs hover:shadow-md transition duration-200 overflow-hidden flex flex-col font-sans">
      {/* ====================================================================
          VISTA MÓVIL SIMPLIFICADA DE TERRENO (< md)
          Solo esencial: Expediente/ID, Cliente-Planta, Contenedor, Pallets/Cajas, Estado
          + UN ÚNICO BOTÓN PRIMARIO GRANDE (>=56px)
         ==================================================================== */}
      <div className="md:hidden p-4 space-y-3.5">
        {/* Fila 1: Expediente / ID + Estado (Ícono + Texto) */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600 block">
              Expediente
            </span>
            <h3 className="text-2xl font-black font-mono tabular-field text-[#004DB3] tracking-tight leading-none mt-0.5">
              {dispatch.correlativo || 'D.0000'}
            </h3>
          </div>
          {renderStatusBadge()}
        </div>

        {/* Fila 2: Cliente / Exportadora — Planta */}
        <div className="text-sm font-bold text-slate-950 leading-snug">
          <span className="block truncate">{exporter}</span>
          <span className="text-xs font-semibold text-slate-700 block truncate">
            {plant} · {species}
          </span>
        </div>

        {/* Fila 3: Contenedor + Pallets / Cajas (Alto Contraste + Tabular Nums) */}
        <div className="grid grid-cols-2 gap-2.5 bg-slate-50 border-2 border-slate-200 rounded-xl p-3">
          <div className="min-w-0">
            <span className="text-[11px] font-mono font-bold text-slate-600 uppercase flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-[#004DB3] shrink-0" />
              <span>Contenedor</span>
            </span>
            <strong className="text-base font-mono tabular-field font-black text-slate-950 block truncate mt-0.5">
              {container}
            </strong>
          </div>

          <div className="min-w-0 border-l-2 border-slate-200 pl-2.5">
            <span className="text-[11px] font-mono font-bold text-slate-600 uppercase flex items-center gap-1">
              <Box className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Pallets / Cajas</span>
            </span>
            <strong className="text-base font-mono tabular-field font-black text-slate-950 block mt-0.5">
              {loadedPalletsCount}/{targetPallets}P · {totalBoxes} cj
            </strong>
          </div>
        </div>

        {/* Único Botón Grande de Acción Primaria (>=56px, apto para guantes) */}
        <button
          type="button"
          onClick={() => onSelectDispatch(dispatch.id, primaryMobileTarget)}
          className={`w-full min-h-[56px] px-4 py-3 rounded-2xl text-base font-black flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition cursor-pointer ${
            isCerrado
              ? 'bg-slate-900 hover:bg-slate-800 text-white'
              : 'bg-[#004DB3] hover:bg-[#003d8f] text-white'
          }`}
        >
          <span>{primaryMobileLabel}</span>
          <ArrowRight className="w-5 h-5 shrink-0" />
        </button>
      </div>

      {/* ====================================================================
          VISTA TABLET Y ESCRITORIO (>= md) — Escalado limpio reutilizando datos
         ==================================================================== */}
      <div className="hidden md:flex flex-col flex-1">
        {/* 1. Header Section */}
        <div className="p-5 pb-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3
                onClick={() => onSelectDispatch(dispatch.id)}
                className="text-2xl font-black font-mono tabular-field text-[#004DB3] tracking-tight hover:underline cursor-pointer"
              >
                {dispatch.correlativo || 'D.0000'}
              </h3>
              <p className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                {species} · {exporter}
              </p>
              <p className="text-xs font-mono tabular-field text-slate-600 mt-0.5 truncate">
                {plant} · CTN: <strong className="text-slate-950">{container}</strong>
              </p>
            </div>
            {renderStatusBadge()}
          </div>
        </div>

        <div className="border-t border-slate-200" />

        {/* 2. PROGRESO 8 ETAPAS */}
        <div className="p-5 py-3.5 bg-slate-50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono font-bold tracking-wider text-slate-600 uppercase">
              Progreso Operacional
            </span>
            <span className="text-xs font-mono tabular-field font-black text-[#004DB3]">
              {completedStages} / 8 etapas
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold text-slate-800">
            {OPERATION_STAGES.map(stage => {
              const ev = evaluations[stage.id];
              const isDone = ev.status === 'COMPLETADA';
              const isExc = ev.status === 'EXCEPCION_AUTORIZADA';
              const isProg = ev.status === 'EN_PROGRESO';
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => onSelectDispatch(dispatch.id, stage.id)}
                  className="flex items-center gap-1.5 cursor-pointer hover:text-[#004DB3] text-left truncate py-0.5"
                >
                  {isDone ? (
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px] font-black shrink-0">
                      ✓
                    </span>
                  ) : isExc ? (
                    <span className="w-4 h-4 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center text-[10px] font-black shrink-0">
                      !
                    </span>
                  ) : isProg ? (
                    <span className="w-4 h-4 text-amber-600 flex items-center justify-center font-black text-xs shrink-0">
                      ●
                    </span>
                  ) : (
                    <span className="w-4 h-4 text-slate-400 flex items-center justify-center font-bold shrink-0">
                      ○
                    </span>
                  )}
                  <span className={`truncate ${isDone ? 'text-slate-900' : isProg ? 'font-black text-slate-950' : 'text-slate-500'}`}>
                    {stage.code} {stage.shortTitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-200" />

        {/* 3. CARGA & ESTIBA */}
        <div className="p-4 py-3 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono font-bold tracking-wider text-slate-600 uppercase block">
              Carga · {stowageName} ({stowageVersion})
            </span>
            <div className="text-sm font-mono tabular-field font-black text-slate-950 mt-0.5">
              {loadedPalletsCount}/{targetPallets} pallets · {totalBoxes} cajas
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectDispatch(dispatch.id, '05-carga-estiba')}
            className="min-h-[44px] px-3.5 py-2 bg-white hover:bg-blue-50 text-[#004DB3] border-2 border-slate-300 hover:border-[#004DB3] rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Grid className="w-4 h-4" />
            <span>Plano</span>
          </button>
        </div>

        <div className="border-t border-slate-200" />

        {/* 4. ALERTAS & DOCUMENTOS */}
        <div className="p-4 py-3 bg-slate-50 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectDispatch(dispatch.id, '07-validacion-documental')}
            className={`min-h-[44px] px-3 py-1.5 rounded-xl border-2 text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              alertsCount > 0
                ? 'bg-amber-50 border-amber-400 text-amber-950'
                : 'bg-white border-slate-300 text-slate-700'
            }`}
          >
            <AlertTriangle className={`w-4 h-4 ${alertsCount > 0 ? 'text-amber-700' : 'text-slate-500'}`} />
            <span className="tabular-field">{alertsCount} alertas</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectDispatch(dispatch.id, '08-reporte-final')}
            className="min-h-[44px] px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-900 border-2 border-slate-300 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#004DB3]" />
            <span className="tabular-field">{docsCount} docs</span>
          </button>
        </div>

        {/* Bottom Footer CTA */}
        <div className="p-3 bg-white border-t border-slate-200 mt-auto">
          <button
            type="button"
            onClick={() => onSelectDispatch(dispatch.id, primaryMobileTarget)}
            className="w-full min-h-[52px] px-4 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-sm font-black rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <span>{primaryMobileLabel}</span>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
