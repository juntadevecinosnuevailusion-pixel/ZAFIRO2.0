import React from 'react';
import {
  Thermometer,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Package,
  ChevronRight
} from 'lucide-react';
import { ContainerPreparationSummary } from '../../types/ContainerPreparation';

interface ContainerPreparationSummaryBarProps {
  summary: ContainerPreparationSummary;
  onOpenDetails?: () => void;
  onConfigure?: () => void;
  className?: string;
}

export const ContainerPreparationSummaryBar: React.FC<ContainerPreparationSummaryBarProps> = ({
  summary,
  onOpenDetails,
  className = ''
}) => {
  const { pallets, floorCardboard, thermographs, isReadyForDispatch, missingMandatoryElements } = summary;

  return (
    <div
      id="container-preparation-summary-bar"
      className={`bg-white border border-[#DCE4ED] rounded-2xl p-4 shadow-xs space-y-3 font-mono ${className}`}
    >
      {/* Top row: Title & General Status Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4ED] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#EBF3FC] text-[#1765D1] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#1765D1]" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-[#172B3A]">
              Resumen de Preparación del Contenedor
            </h4>
            <p className="text-[11px] text-[#526577] font-sans">
              Control de elementos físicos previos al despacho
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isReadyForDispatch ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#EBF8F2] text-[#218653] border border-[#218653]/30 text-xs font-bold shadow-2xs">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#218653]" />
              <span>PREPARACIÓN COMPLETA (OK)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFF7ED] text-[#D88722] border border-[#D88722]/30 text-xs font-bold shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-[#D88722] animate-pulse" />
              <span>PREPARACIÓN EN CURSO ({missingMandatoryElements.length} pend.)</span>
            </span>
          )}

          {onOpenDetails && (
            <button
              type="button"
              onClick={onOpenDetails}
              className="px-3 py-1 text-xs font-bold text-[#1765D1] hover:bg-[#EBF3FC] rounded-lg transition cursor-pointer flex items-center gap-1"
            >
              <span>Verificar</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grid with the 3 Preparation Dimensions (Pallets, Cartón de Piso, Termógrafos) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        {/* 1. Pallets */}
        <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#DCE4ED] space-y-1.5">
          <div className="flex items-center justify-between text-[#526577] text-[10px] uppercase font-bold flex-wrap gap-1">
            <span className="flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#1765D1]" />
              <span>Pallets Fruta</span>
            </span>
            <span className="font-mono text-[#172B3A]">{pallets.placed}/{pallets.planned}</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="text-base font-black text-[#172B3A]">
              {pallets.installed} <span className="text-[10px] text-[#526577] font-normal">validados</span>
            </span>
            {pallets.pending > 0 ? (
              <span className="text-[10px] text-[#D88722] font-bold bg-[#FFF7ED] px-2 py-0.5 rounded border border-[#D88722]/30">
                {pallets.pending} pend.
              </span>
            ) : (
              <span className="text-[10px] text-[#218653] font-bold bg-[#EBF8F2] px-2 py-0.5 rounded border border-[#218653]/30">
                100% OK
              </span>
            )}
          </div>
        </div>

        {/* 2. Cartón de Piso */}
        <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#DCE4ED] space-y-1.5">
          <div className="flex items-center justify-between text-[#526577] text-[10px] uppercase font-bold flex-wrap gap-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-[#D88722] border border-[#D88722]" />
              <span>Cartón de Piso</span>
            </span>
            <span className="font-mono text-[#172B3A]">{floorCardboard.coveragePercent}% cob.</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <span className="text-sm font-black text-[#172B3A]">
              {floorCardboard.required ? (floorCardboard.status === 'INSTALADO' ? 'Instalado' : 'Pendiente') : 'No requerido'}
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                floorCardboard.status === 'INSTALADO'
                  ? 'bg-[#EBF8F2] text-[#218653] border-[#218653]/30'
                  : floorCardboard.required
                    ? 'bg-[#FFF7ED] text-[#D88722] border-[#D88722]/30'
                    : 'bg-[#F3F6FA] text-[#526577] border-[#DCE4ED]'
              }`}
            >
              {floorCardboard.status}
            </span>
          </div>
        </div>

        {/* 3. Termógrafos */}
        <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#DCE4ED] space-y-1.5">
          <div className="flex items-center justify-between text-[#526577] text-[10px] uppercase font-bold flex-wrap gap-1">
            <span className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#19A9D5]" />
              <span>Termógrafos</span>
            </span>
            <span className="font-mono text-[#172B3A]">ST + Conv.</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1 text-[11px]">
            <span className="font-bold text-[#172B3A]">
              ST: {thermographs.sensitechInstalled > 0 ? '✓' : '⏳'} | CV: {thermographs.convencionalInstalled > 0 ? '✓' : '⏳'}
            </span>
            {thermographs.sensitechInstalled > 0 && thermographs.convencionalInstalled > 0 ? (
              <span className="text-[10px] text-[#218653] font-bold bg-[#EBF8F2] px-2 py-0.5 rounded border border-[#218653]/30">
                2/2 OK
              </span>
            ) : (
              <span className="text-[10px] text-[#D88722] font-bold bg-[#FFF7ED] px-2 py-0.5 rounded border border-[#D88722]/30">
                Incompleto
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Missing Mandatory Elements Alert */}
      {missingMandatoryElements.length > 0 && (
        <div className="p-3 rounded-xl bg-[#FFF7ED] border border-[#D88722]/30 text-[#172B3A] text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#D88722] shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1 font-sans">
            <span className="font-bold text-xs block uppercase font-mono text-[#D88722]">
              Elementos obligatorios de preparación pendientes:
            </span>
            <ul className="list-disc list-inside text-[11px] text-[#526577] font-mono space-y-0.5">
              {missingMandatoryElements.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
