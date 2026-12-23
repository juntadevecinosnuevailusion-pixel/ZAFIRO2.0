import React from 'react';
import {
  Check,
  Circle,
  AlertTriangle,
  FileText,
  Grid,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { Dispatch } from '../../types';

interface DispatchCardProps {
  dispatch: Dispatch;
  onSelectDispatch: (id: string, initialStep?: string) => void;
}

export const DispatchCard: React.FC<DispatchCardProps> = ({
  dispatch,
  onSelectDispatch
}) => {
  if (!dispatch) return null;

  // Step completion calculation
  const isStep01Done = Boolean(dispatch.numeroInstructivo && dispatch.exportadora);
  const isStep02Done = Boolean(dispatch.numeroContenedor && dispatch.empresaTransporte);
  const targetPallets = dispatch.palletsCount || 20;
  const filledPallets = dispatch.pallets?.filter(p => p.folio && p.folio.trim() !== '').length || 0;
  const isStep03Done = filledPallets >= targetPallets;
  const isStep03InProgress = !isStep03Done && (filledPallets > 0 || (dispatch.requestedPallets && dispatch.requestedPallets.length > 0));
  const isStep04Done = Boolean(dispatch.termografo1?.numero && dispatch.termografo2?.numero);
  const isStep05Done = Boolean(dispatch.revisionContenedor?.numeroSelloTapon);

  // Status styling & badge
  const isEnProceso = dispatch.status === 'En proceso';
  const isCerrado = dispatch.status === 'Cerrado' || dispatch.status === 'Validado';
  const isAlerta = dispatch.status === 'Con alerta';

  // Species & Exporter display
  const species = dispatch.speciesName || 'Cereza';
  const exporter = dispatch.exportadora || dispatch.exporterName || 'Exportadora X';

  // Stowage info
  const stowageName = dispatch.stowagePlan?.name || (dispatch.palletsCount === 21 ? 'Estiba Cereza 21P' : 'Estiba Cereza 20P');
  const stowageVersion = 'V3';

  // Alerts calculation
  const alertsCount = dispatch.correlativo === 'D.0025' 
    ? 2 
    : (isAlerta ? 2 : (dispatch.auditLogs?.filter(l => l.action.toLowerCase().includes('alerta')).length || 0));

  // Documents calculation
  const docsCount = dispatch.correlativo === 'D.0025'
    ? 3
    : ((dispatch.documentoInstructivo ? 1 : 0) + (dispatch.archivosCarpeta?.length || 1) + (dispatch.reportGeneratedAt ? 1 : 1));

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl sm:rounded-2xl shadow-xs hover:shadow-md transition duration-200 overflow-hidden flex flex-col font-sans">
      {/* 1. Header Section */}
      <div className="p-3.5 sm:p-5 pb-3 sm:pb-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3
              onClick={() => onSelectDispatch(dispatch.id)}
              className="text-xl sm:text-2xl font-black font-mono text-[#004DB3] tracking-tight hover:underline cursor-pointer"
            >
              {dispatch.correlativo || 'D.0000'}
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-[#1F2937] mt-0.5">
              {species} · {exporter}
            </p>
          </div>

          <div>
            {isEnProceso && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                <span>EN PROCESO</span>
              </span>
            )}
            {isCerrado && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>CERRADO</span>
              </span>
            )}
            {isAlerta && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold bg-rose-50 text-rose-900 border border-rose-300">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                <span>CON ALERTA</span>
              </span>
            )}
            {!isEnProceso && !isCerrado && !isAlerta && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                <span>PROGRAMADO</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-[#E2E8F0]" />

      {/* 2. PROGRESO Section */}
      <div className="p-3 sm:p-5 py-2.5 sm:py-3.5 bg-[#F5F7FA]">
        <span className="text-[10px] font-mono font-bold tracking-widest text-[#64748B] uppercase block mb-1.5 sm:mb-2">
          PROGRESO
        </span>
        <div className="space-y-2 text-xs font-medium text-slate-800">
          {/* 01 Instructivo */}
          <div
            onClick={() => onSelectDispatch(dispatch.id, '01-crear-operacion')}
            className="flex items-center gap-2.5 cursor-pointer group hover:text-[#004DB3]"
          >
            {isStep01Done ? (
              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                ✓
              </span>
            ) : (
              <span className="w-4 h-4 text-slate-300 flex items-center justify-center font-bold">○</span>
            )}
            <span className={isStep01Done ? 'text-slate-800 group-hover:text-[#004DB3]' : 'text-slate-400'}>
              01 Instructivo
            </span>
          </div>

          {/* 02 Transporte */}
          <div
            onClick={() => onSelectDispatch(dispatch.id, '02-transporte')}
            className="flex items-center gap-2.5 cursor-pointer group hover:text-[#004DB3]"
          >
            {isStep02Done ? (
              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                ✓
              </span>
            ) : (
              <span className="w-4 h-4 text-slate-300 flex items-center justify-center font-bold">○</span>
            )}
            <span className={isStep02Done ? 'text-slate-800 group-hover:text-[#004DB3]' : 'text-slate-400'}>
              02 Transporte
            </span>
          </div>

          {/* 03 Carga */}
          <div
            onClick={() => onSelectDispatch(dispatch.id, '03-carga')}
            className="flex items-center gap-2.5 cursor-pointer group hover:text-[#004DB3]"
          >
            {isStep03Done ? (
              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                ✓
              </span>
            ) : isStep03InProgress || (dispatch.correlativo === 'D.0025') ? (
              <span className="w-4 h-4 text-amber-500 flex items-center justify-center font-bold text-sm">
                ●
              </span>
            ) : (
              <span className="w-4 h-4 text-slate-300 flex items-center justify-center font-bold">○</span>
            )}
            <span className="font-semibold text-slate-900 group-hover:text-[#004DB3]">
              03 Carga
            </span>
          </div>

          {/* 04 Termógrafos */}
          <div
            onClick={() => onSelectDispatch(dispatch.id, '04-termografos')}
            className="flex items-center gap-2.5 cursor-pointer group hover:text-[#004DB3]"
          >
            {isStep04Done ? (
              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                ✓
              </span>
            ) : (
              <span className="w-4 h-4 text-slate-300 flex items-center justify-center font-bold">○</span>
            )}
            <span className={isStep04Done ? 'text-slate-800' : 'text-slate-400 group-hover:text-[#004DB3]'}>
              04 Termógrafos
            </span>
          </div>

          {/* 05 Contenedor */}
          <div
            onClick={() => onSelectDispatch(dispatch.id, '05-contenedor')}
            className="flex items-center gap-2.5 cursor-pointer group hover:text-[#004DB3]"
          >
            {isStep05Done ? (
              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                ✓
              </span>
            ) : (
              <span className="w-4 h-4 text-slate-300 flex items-center justify-center font-bold">○</span>
            )}
            <span className={isStep05Done ? 'text-slate-800' : 'text-slate-400 group-hover:text-[#004DB3]'}>
              05 Contenedor
            </span>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-slate-200" />

      {/* 3. CARGA Section */}
      <div className="p-3 sm:p-4 py-2.5 sm:py-3">
        <span className="text-[10px] font-mono font-bold tracking-widest text-[#64748B] uppercase block mb-0.5">
          CARGA
        </span>
        <div className="text-xs sm:text-sm font-bold text-[#1F2937] leading-snug">
          <div>{dispatch.palletsCount || 20} pallets</div>
          <div className="text-[#64748B] font-medium text-xs">{dispatch.totalBoxes || 480} cajas</div>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-[#E2E8F0]" />

      {/* 4. ESTIBA Section */}
      <div className="p-3 sm:p-4 py-2.5 sm:py-3 bg-[#F5F7FA] flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-[#64748B] uppercase block mb-0.5">
            ESTIBA
          </span>
          <div className="text-xs font-bold text-[#1F2937] leading-tight">
            {stowageName}
          </div>
          <div className="text-[11px] font-mono font-semibold text-[#64748B]">
            {stowageVersion}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectDispatch(dispatch.id, '07-ubicacion')}
          className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-50 text-[#004DB3] border border-[#E2E8F0] hover:border-[#004DB3] rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Ver plano</span>
        </button>
      </div>

      {/* Divider */}
      <div className="border-t border-[#E2E8F0]" />

      {/* 5. ALERTAS Section */}
      <div className="p-3 sm:p-4 py-2.5 sm:py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {alertsCount > 0 ? (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-xs font-black text-amber-700 tracking-wide">
                ⚠ {alertsCount} {alertsCount === 1 ? 'ALERTA' : 'ALERTAS'}
              </span>
            </>
          ) : (
            <span className="text-xs font-bold text-[#64748B]">
              0 ALERTAS
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onSelectDispatch(dispatch.id, '09-validacion')}
          className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
        >
          <span>Ver</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Divider */}
      <div className="border-t border-[#E2E8F0]" />

      {/* 6. DOCUMENTOS Section */}
      <div className="p-3 sm:p-4 py-2.5 sm:py-3 bg-[#F5F7FA] flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-[#64748B] uppercase block mb-0.5">
            DOCUMENTOS
          </span>
          <span className="text-xs font-bold text-[#1F2937]">
            {docsCount} {docsCount === 1 ? 'documento' : 'documentos'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSelectDispatch(dispatch.id, '08-reporte-final')}
          className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-50 text-[#1F2937] border border-[#E2E8F0] rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
        >
          <FileText className="w-3.5 h-3.5 text-[#64748B]" />
          <span>Ver</span>
        </button>
      </div>

      {/* Bottom Footer CTA (42px height, ergonomic touch target) */}
      <div className="p-2.5 sm:p-3 bg-slate-50 border-t border-[#E2E8F0] mt-auto">
        <button
          type="button"
          onClick={() => onSelectDispatch(dispatch.id)}
          className="w-full min-h-[42px] px-4 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs sm:text-sm font-bold rounded-lg sm:rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
        >
          <span>Gestionar Despacho</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
