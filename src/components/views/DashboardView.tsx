import React, { useState } from 'react';
import {
  Truck,
  Box,
  Layers,
  AlertTriangle,
  Calendar,
  AlertOctagon,
  ArrowRight,
  Plus,
  CheckCircle2,
  Clock,
  Building2,
  Filter,
  Eye,
  Camera,
  FileSpreadsheet,
  X,
  History,
  MoreVertical,
  ChevronRight,
  Shield
} from 'lucide-react';
import { Dispatch, AlertItem, UserRole } from '../../types';
import { formatExporterName } from '../../utils/formatters';

interface DashboardViewProps {
  dispatches: Dispatch[];
  alerts: AlertItem[];
  userRole: UserRole;
  onSelectDispatch: (id: string, initialStep?: string) => void;
  onNewDispatch: () => void;
  onNavigateToTab: (tab: string) => void;
  onOpenFolioAudit?: (folio?: string) => void;
  onOpenOcrFolio?: () => void;
  onOpenOcrInstructivo?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  dispatches,
  alerts,
  userRole,
  onSelectDispatch,
  onNewDispatch,
  onNavigateToTab,
  onOpenFolioAudit,
  onOpenOcrFolio,
  onOpenOcrInstructivo
}) => {
  const [selectedExportadoraFilter, setSelectedExportadoraFilter] = useState<string>('TODAS');
  const [activeKpiFilter, setActiveKpiFilter] = useState<'ALL' | 'REALIZADOS' | 'ERRORES' | 'ALERTAS' | 'PROGRAMADOS'>('ALL');
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

  // Filter exportadoras list
  const exportadorasList = Array.from(new Set<string>(dispatches.map(d => d.exportadora)));

  const baseDispatches = selectedExportadoraFilter === 'TODAS'
    ? dispatches
    : dispatches.filter(d => d.exportadora === selectedExportadoraFilter);

  // Computed Section 39 operational metrics
  const totalDespachosRealizados = baseDispatches.filter(d => d.status === 'Cerrado' || d.status === 'Validado').length;
  const totalPalletsDespachados = baseDispatches
    .filter(d => d.status === 'Cerrado' || d.status === 'Validado')
    .reduce((sum, d) => sum + (d.pallets?.filter(p => p.folio).length || d.palletsCount || 20), 0);
  const totalCajasDespachadas = baseDispatches
    .filter(d => d.status === 'Cerrado' || d.status === 'Validado')
    .reduce((sum, d) => sum + (d.totalBoxes || 3200), 0);
  const despachosConError = baseDispatches.filter(d => d.status === 'Con alerta').length;
  const activeAlerts = alerts.filter(a => a.status === 'Pendiente' || a.status === 'En revisión');
  const programadosParaHoy = baseDispatches.filter(d => d.status === 'Programado' || d.status === 'En proceso');

  // Prepare data for Recharts loading efficiency widget (Processed boxes vs Target boxes)
  const chartData = baseDispatches.slice(0, 10).map(d => {
    const procesadas = d.totalBoxes || 0;
    const objetivo = d.packingListComparison?.totalBoxesInstructivo || (d.palletsCount ? d.palletsCount * 160 : 3200);
    return {
      correlativo: d.correlativo || 'N/A',
      exportadora: formatExporterName(d.exportadora),
      procesadas,
      objetivo,
    };
  });

  const totalCajasObjetivoCalc = chartData.reduce((sum, item) => sum + item.objetivo, 0);
  const totalCajasProcesadasCalc = chartData.reduce((sum, item) => sum + item.procesadas, 0);
  const promedioEficiencia = totalCajasObjetivoCalc > 0
    ? Math.round((totalCajasProcesadasCalc / totalCajasObjetivoCalc) * 100)
    : 100;

  // Table filtering according to KPI 1-click filter
  const filteredDispatches = baseDispatches.filter(d => {
    if (activeKpiFilter === 'REALIZADOS') {
      return d.status === 'Cerrado' || d.status === 'Validado';
    }
    if (activeKpiFilter === 'ERRORES') {
      return d.status === 'Con alerta';
    }
    if (activeKpiFilter === 'ALERTAS') {
      // Dispatches with alerts
      const dispatchAlerts = alerts.filter(a => a.dispatchId === d.id && (a.status === 'Pendiente' || a.status === 'En revisión'));
      return d.status === 'Con alerta' || dispatchAlerts.length > 0;
    }
    if (activeKpiFilter === 'PROGRAMADOS') {
      return d.status === 'Programado' || d.status === 'En proceso';
    }
    return true;
  });

  const toggleKpiFilter = (filter: 'REALIZADOS' | 'ERRORES' | 'ALERTAS' | 'PROGRAMADOS') => {
    setActiveKpiFilter(prev => (prev === filter ? 'ALL' : filter));
  };

  return (
    <div className="space-y-5 view-container">
      {/* Top Banner: Client Filter & Action */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-[#004DB3] tracking-tight">Dashboard Operacional de Despachos</h2>
          <p className="text-xs text-slate-600 mt-0.5 font-medium">
            ZAFIRO Logistic & Cargo • Logística en terreno y trazabilidad en tiempo real
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Selector de Cliente / Exportadora (Section 39) */}
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-[#A8B5C4]">
            <Building2 className="w-4 h-4 text-[#004DB3]" />
            <span className="text-xs text-slate-600 font-semibold hidden sm:inline">Exportadora:</span>
            <select
              id="dashboard-exportadora-filter"
              value={selectedExportadoraFilter}
              onChange={e => setSelectedExportadoraFilter(e.target.value)}
              className="bg-transparent text-slate-900 text-xs font-bold focus:outline-none cursor-pointer max-w-[150px] truncate"
            >
              <option value="TODAS" className="bg-white text-slate-900">Todas las Exportadoras</option>
              {exportadorasList.map(exp => (
                <option key={exp} value={exp} className="bg-white text-slate-900">{formatExporterName(exp)}</option>
              ))}
            </select>
          </div>

          {onOpenOcrFolio && (
            <button
              id="btn-dashboard-ocr-folio"
              onClick={onOpenOcrFolio}
              className="px-3.5 py-2 bg-[#6DB300] hover:bg-[#5ea000] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span className="hidden md:inline">Escanear</span> Folio (OCR)
            </button>
          )}

          {onOpenOcrInstructivo && (
            <button
              id="btn-dashboard-ocr-instructivo"
              onClick={onOpenOcrInstructivo}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 text-[#004DB3] border border-[#004DB3]/30 text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#004DB3]" />
              <span className="hidden md:inline">Escanear</span> Instructivo (OCR)
            </button>
          )}

          <button
            id="btn-dashboard-new-dispatch"
            onClick={onNewDispatch}
            className="px-3.5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nuevo Despacho</span>
          </button>
        </div>
      </div>

      {/* MOBILE-FIRST VERTICAL METRICS (< md) */}
      <div className="md:hidden space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          {/* 1. DESPACHOS */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 shadow-xs">
            <span className="text-[10px] font-mono font-bold tracking-wider text-[#64748B] uppercase block">
              DESPACHOS
            </span>
            <p className="text-xl font-mono font-black text-[#1F2937] mt-0.5">
              {baseDispatches.length}
            </p>
            <span className="text-[10px] text-[#004DB3] font-bold block mt-0.5">
              {totalDespachosRealizados} cerrados
            </span>
          </div>

          {/* 2. PALLETS */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 shadow-xs">
            <span className="text-[10px] font-mono font-bold tracking-wider text-[#64748B] uppercase block">
              PALLETS
            </span>
            <p className="text-xl font-mono font-black text-[#1F2937] mt-0.5">
              {totalPalletsDespachados}
            </p>
            <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">
              Unidades fruta
            </span>
          </div>

          {/* 3. CAJAS */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-3 shadow-xs">
            <span className="text-[10px] font-mono font-bold tracking-wider text-[#64748B] uppercase block">
              CAJAS
            </span>
            <p className="text-xl font-mono font-black text-[#1F2937] mt-0.5 truncate">
              {totalCajasDespachadas > 1000 ? `${(totalCajasDespachadas / 1000).toFixed(1)}k` : totalCajasDespachadas}
            </p>
            <span className="text-[10px] text-blue-600 font-bold block mt-0.5 truncate">
              Embalajes
            </span>
          </div>
        </div>

        {/* Alertas Activas en Móvil */}
        {activeAlerts.length > 0 && (
          <div
            onClick={() => onNavigateToTab('alertas')}
            className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between cursor-pointer shadow-xs active:bg-rose-100 transition"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-rose-900 truncate">
                  ⚠ {activeAlerts.length} {activeAlerts.length === 1 ? 'ALERTA ACTIVA' : 'ALERTAS ACTIVAS'}
                </p>
                <p className="text-[11px] text-rose-700 truncate">
                  {activeAlerts[0]?.title || 'Requiere inspección en andén'}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#004DB3] shrink-0 ml-2">Ver →</span>
          </div>
        )}
      </div>

      {/* DESKTOP 6 Essential Operational Cards (Interactive 1-Click Filters) */}
      <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* 1. Despachos Realizados */}
        <div
          onClick={() => toggleKpiFilter('REALIZADOS')}
          className={`bg-white border rounded-2xl p-3.5 shadow-xs space-y-1 cursor-pointer transition select-none ${
            activeKpiFilter === 'REALIZADOS'
              ? 'border-emerald-500 ring-2 ring-emerald-400/30 bg-emerald-50/30'
              : 'border-[#E2E8F0] hover:border-emerald-400'
          }`}
          title="Clic para filtrar despachos cerrados y validados"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider truncate">Realizados</span>
            <div className="w-6 h-6 rounded-lg bg-[#6DB300]/15 text-[#3d6600] flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#6DB300]" />
            </div>
          </div>
          <p className="text-2xl font-mono font-black text-slate-900">{totalDespachosRealizados}</p>
          <span className="text-[10px] text-[#3d6600] font-bold block">
            {activeKpiFilter === 'REALIZADOS' ? '● Filtro activo' : 'Cerrados / Validados'}
          </span>
        </div>

        {/* 2. Total Pallets Despachados */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-3.5 shadow-xs space-y-1 select-none">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider truncate">Plts Despachados</span>
            <div className="w-6 h-6 rounded-lg bg-blue-50 text-[#004DB3] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-mono font-black text-slate-900">{totalPalletsDespachados}</p>
          <span className="text-[10px] text-[#004DB3] font-semibold block">Unidades fruta</span>
        </div>

        {/* 3. Total Cajas Despachadas */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-3.5 shadow-xs space-y-1 select-none">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider truncate">Cajas Despachadas</span>
            <div className="w-6 h-6 rounded-lg bg-[#00A6FF]/15 text-[#006099] flex items-center justify-center">
              <Box className="w-3.5 h-3.5 text-[#00A6FF]" />
            </div>
          </div>
          <p className="text-2xl font-mono font-black text-slate-900">{totalCajasDespachadas.toLocaleString('es-CL')}</p>
          <span className="text-[10px] text-[#006099] font-semibold block">Embalajes</span>
        </div>

        {/* 4. Despachos con Error (1-Click Filter) */}
        <div
          onClick={() => toggleKpiFilter('ERRORES')}
          className={`bg-white border rounded-2xl p-3.5 shadow-xs space-y-1 cursor-pointer transition select-none ${
            activeKpiFilter === 'ERRORES'
              ? 'border-rose-500 ring-2 ring-rose-400/30 bg-rose-50/40'
              : 'border-[#E2E8F0] hover:border-rose-400'
          }`}
          title="Clic para filtrar solo los despachos con error o discrepancia"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider truncate">C/ Error</span>
            <div className="w-6 h-6 rounded-lg bg-[#C80D26]/15 text-[#C80D26] flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-mono font-black text-[#C80D26]">{despachosConError}</p>
          <span className="text-[10px] text-[#C80D26] font-bold block">
            {activeKpiFilter === 'ERRORES' ? '● Filtro activo' : 'Requieren revisión'}
          </span>
        </div>

        {/* 5. Alertas Pendientes (1-Click Filter) */}
        <div
          onClick={() => toggleKpiFilter('ALERTAS')}
          className={`bg-white border rounded-2xl p-3.5 shadow-xs space-y-1 cursor-pointer transition select-none ${
            activeKpiFilter === 'ALERTAS'
              ? 'border-amber-500 ring-2 ring-amber-400/30 bg-amber-50/40'
              : 'border-[#E2E8F0] hover:border-amber-400'
          }`}
          title="Clic para ver despachos con alertas activas"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider truncate">Alertas Activas</span>
            <div className="w-6 h-6 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <AlertOctagon className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-mono font-black text-amber-600">{activeAlerts.length}</p>
          <span className="text-[10px] text-amber-600 font-bold block">
            {activeKpiFilter === 'ALERTAS' ? '● Filtro activo' : 'Discrepancias'}
          </span>
        </div>

        {/* 6. Programados para Hoy (1-Click Filter) */}
        <div
          onClick={() => toggleKpiFilter('PROGRAMADOS')}
          className={`bg-white border rounded-2xl p-3.5 shadow-xs space-y-1 cursor-pointer transition select-none ${
            activeKpiFilter === 'PROGRAMADOS'
              ? 'border-blue-500 ring-2 ring-blue-400/30 bg-blue-50/40'
              : 'border-[#E2E8F0] hover:border-blue-400'
          }`}
          title="Clic para ver faenas en curso o programadas"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider truncate">Programados</span>
            <div className="w-6 h-6 rounded-lg bg-blue-50 text-[#004DB3] flex items-center justify-center">
              <Calendar className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-mono font-black text-slate-900">{programadosParaHoy.length}</p>
          <span className="text-[10px] text-[#004DB3] font-bold block">
            {activeKpiFilter === 'PROGRAMADOS' ? '● Filtro activo' : 'Faenas en andén'}
          </span>
        </div>
      </div>



      {/* Main Operational Section: Active & Recent Dispatches */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-xs">
        {/* Section Header & Active Filter Alert Banner */}
        <div className="p-3.5 sm:p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5 bg-white">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-[#004DB3] uppercase tracking-wider">
                Control de Despachos en Operación
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[#1F2937] text-[11px] font-mono font-bold">
                {filteredDispatches.length} de {baseDispatches.length}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-[#64748B] font-medium mt-0.5">
              Acceso operacional a andén, estiba, control de folios y cierre documental.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {activeKpiFilter !== 'ALL' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-[#004DB3] rounded-lg border border-blue-200 text-xs font-bold">
                <span>Filtro: {activeKpiFilter}</span>
                <button
                  onClick={() => setActiveKpiFilter('ALL')}
                  className="p-0.5 hover:bg-blue-100 rounded text-blue-700"
                  title="Quitar filtro de KPI"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              onClick={() => onNavigateToTab('despachos')}
              className="text-xs text-[#004DB3] hover:underline font-bold flex items-center gap-1 cursor-pointer min-h-[40px] px-1"
            >
              <span>Ver listado</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 1. MOBILE CARDS VIEW (< md): Vertical, Compact, Ergonomic, Single-Hand Friendly */}
        <div className="md:hidden divide-y divide-[#E2E8F0] p-2 space-y-2.5">
          {filteredDispatches.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <p className="font-semibold text-xs">No hay despachos con el filtro seleccionado.</p>
              <button
                onClick={() => setActiveKpiFilter('ALL')}
                className="mt-2 text-xs font-bold text-[#004DB3] underline min-h-[40px]"
              >
                Restablecer filtro
              </button>
            </div>
          ) : (
            filteredDispatches.map(d => {
              const dispatchAlerts = alerts.filter(
                a => a.dispatchId === d.id && (a.status === 'Pendiente' || a.status === 'En revisión')
              );
              const hasAlerts = d.status === 'Con alerta' || dispatchAlerts.length > 0;
              const isMenuOpen = openActionMenuId === d.id;

              return (
                <div
                  key={d.id}
                  className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 shadow-2xs space-y-3"
                >
                  {/* Card Header: Correlativo + Estado Semáforo */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        onClick={() => onSelectDispatch(d.id)}
                        className="text-lg font-mono font-black text-[#004DB3] hover:underline cursor-pointer block leading-none"
                      >
                        {d.correlativo || 'SIN CORRELATIVO'}
                      </span>
                      <p className="text-xs font-semibold text-[#1F2937] mt-1 truncate max-w-[200px]">
                        {formatExporterName(d.exportadora)}
                      </p>
                    </div>

                    <div>
                      {d.status === 'Cerrado' || d.status === 'Validado' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          <span>{d.status.toUpperCase()}</span>
                        </span>
                      ) : d.status === 'En proceso' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                          <span>EN PROCESO</span>
                        </span>
                      ) : hasAlerts ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                          <span>ALERTA</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                          <span>PROGRAMADO</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Operational Details Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs bg-[#F5F7FA] p-2.5 rounded-lg border border-[#E2E8F0]">
                    <div>
                      <span className="text-[10px] font-mono text-[#64748B] block">Instructivo</span>
                      <span className="font-mono font-bold text-[#1F2937] truncate block">
                        {d.numeroInstructivo}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono text-[#64748B] block">Contenedor</span>
                      <span className="font-mono font-bold text-[#1F2937] truncate block">
                        {d.numeroContenedor || 'Pendiente'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono text-[#64748B] block">Carga</span>
                      <span className="font-bold text-[#1F2937]">
                        {d.palletsCount} plts · {d.totalBoxes} cjs
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono text-[#64748B] block">Transporte</span>
                      <span className="text-[#1F2937] font-medium truncate block">
                        {d.empresaTransporte || d.patenteCamion || '-'}
                      </span>
                    </div>
                  </div>

                  {/* Actions: Primary [Ver Despacho] + Secondary [⋯] */}
                  <div className="flex items-center gap-2 pt-1 relative">
                    <button
                      type="button"
                      onClick={() => onSelectDispatch(d.id)}
                      className="flex-1 min-h-[42px] px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-sm font-bold rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <span>Ver despacho</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setOpenActionMenuId(isMenuOpen ? null : d.id)}
                      className="w-11 h-[42px] rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#64748B] flex items-center justify-center transition cursor-pointer shrink-0"
                      title="Más acciones del despacho"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {/* Contextual dropdown menu for secondary actions */}
                    {isMenuOpen && (
                      <div className="absolute right-0 bottom-12 z-20 w-48 bg-white border border-[#E2E8F0] rounded-xl shadow-xl py-1 text-xs divide-y divide-[#E2E8F0] animate-in fade-in zoom-in-95">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionMenuId(null);
                            onSelectDispatch(d.id, '03-carga');
                          }}
                          className="w-full text-left px-3 py-2.5 text-[#1F2937] hover:bg-slate-50 flex items-center gap-2"
                        >
                          <Camera className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Escanear / Carga</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionMenuId(null);
                            onSelectDispatch(d.id, '07-ubicacion');
                          }}
                          className="w-full text-left px-3 py-2.5 text-[#1F2937] hover:bg-slate-50 flex items-center gap-2"
                        >
                          <Layers className="w-3.5 h-3.5 text-[#004DB3]" />
                          <span>Plano de Estiba</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionMenuId(null);
                            onSelectDispatch(d.id, '08-reporte-final');
                          }}
                          className="w-full text-left px-3 py-2.5 text-[#1F2937] hover:bg-slate-50 flex items-center gap-2"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                          <span>Reporte PDF</span>
                        </button>
                        {hasAlerts && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenActionMenuId(null);
                              onSelectDispatch(d.id, '07-validacion-documental');
                            }}
                            className="w-full text-left px-3 py-2.5 text-rose-700 bg-rose-50/50 hover:bg-rose-100 flex items-center gap-2 font-bold"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                            <span>Ver Alertas</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 2. DESKTOP TABLE VIEW (>= md): Traditional Wide Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-700 uppercase font-mono tracking-wider border-b border-[#E2E8F0]">
              <tr>
                <th className="px-4 py-3">N° Despacho</th>
                <th className="px-4 py-3">Instructivo</th>
                <th className="px-4 py-3">Exportadora</th>
                <th className="px-4 py-3">Contenedor</th>
                <th className="px-4 py-3">Transporte</th>
                <th className="px-4 py-3 text-center">Pallets / Cajas</th>
                <th className="px-4 py-3 text-center">Estado (Semáforo)</th>
                <th className="px-4 py-3 text-right">Acciones Rápidas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredDispatches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-500">
                    <p className="font-semibold text-xs">No hay despachos con el filtro seleccionado ({activeKpiFilter}).</p>
                    <button
                      onClick={() => setActiveKpiFilter('ALL')}
                      className="mt-2 text-xs font-bold text-[#004DB3] underline cursor-pointer"
                    >
                      Restablecer filtro
                    </button>
                  </td>
                </tr>
              ) : (
                filteredDispatches.map(d => {
                  const dispatchAlerts = alerts.filter(
                    a => a.dispatchId === d.id && (a.status === 'Pendiente' || a.status === 'En revisión')
                  );
                  const hasAlerts = d.status === 'Con alerta' || dispatchAlerts.length > 0;

                  return (
                    <tr
                      key={d.id}
                      className="hover:bg-slate-50/80 transition group"
                    >
                      {/* Despacho Correlativo */}
                      <td className="px-4 py-3 font-mono font-bold text-[#004DB3] text-sm whitespace-nowrap">
                        <span
                          className="hover:underline cursor-pointer"
                          onClick={() => onSelectDispatch(d.id)}
                        >
                          {d.correlativo || 'SIN CORRELATIVO'}
                        </span>
                      </td>

                      {/* Instructivo */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-900 block">{d.numeroInstructivo}</span>
                        <span className="text-[10px] text-slate-500 font-sans">{d.tipoDespacho}</span>
                      </td>

                      {/* Exportadora */}
                      <td className="px-4 py-3 text-slate-800 font-medium">
                        {formatExporterName(d.exportadora)}
                      </td>

                      {/* Contenedor */}
                      <td className="px-4 py-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {d.numeroContenedor ? (
                          <span className="text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                            {d.numeroContenedor}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Sin CTN</span>
                        )}
                      </td>

                      {/* Transporte */}
                      <td className="px-4 py-3 text-slate-700">
                        <span className="block font-medium text-slate-900">{d.empresaTransporte || '-'}</span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {d.patenteCamion || ''} {d.nombreConductor ? `(${d.nombreConductor})` : ''}
                        </span>
                      </td>

                      {/* Pallets / Cajas */}
                      <td className="px-4 py-3 text-center font-mono whitespace-nowrap">
                        <span className="font-bold text-slate-900">{d.palletsCount} plts</span>
                        <span className="text-[10px] text-slate-500 block">{d.totalBoxes} cjs</span>
                      </td>

                      {/* HIGH-CONTRAST SEMAPHORE STATUS */}
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {d.status === 'Cerrado' || d.status === 'Validado' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-900 border border-emerald-400 shadow-xs">
                            <span className="w-2 h-2 rounded-full bg-emerald-600" />
                            <span>{d.status.toUpperCase()}</span>
                          </span>
                        ) : d.status === 'En proceso' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 border border-amber-400 shadow-xs">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                            <span>CARGANDO</span>
                          </span>
                        ) : d.status === 'Con alerta' || hasAlerts ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-rose-100 text-rose-900 border border-rose-500 shadow-xs">
                            <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                            <span>ALERTA / ERROR</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                            <span className="w-2 h-2 rounded-full bg-blue-500" />
                            <span>PROGRAMADO</span>
                          </span>
                        )}
                      </td>

                      {/* QUICK ACTION ICON BUTTONS */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* 1. Ver Flujo / Detalle */}
                          <button
                            type="button"
                            onClick={() => onSelectDispatch(d.id)}
                            className="p-1.5 text-[#004DB3] hover:bg-blue-50 rounded-lg transition border border-transparent hover:border-blue-200 cursor-pointer"
                            title="Abrir Flujo Operacional de 11 Etapas"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* 2. Auditar / Escanear Folios */}
                          <button
                            type="button"
                            onClick={() => onSelectDispatch(d.id, '03-carga')}
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition border border-transparent hover:border-emerald-200 cursor-pointer"
                            title="Registrar / Escanear Folios en Andén"
                          >
                            <Camera className="w-4 h-4" />
                          </button>

                          {/* 3. Ver Errores si existen */}
                          {hasAlerts && (
                            <button
                              type="button"
                              onClick={() => onSelectDispatch(d.id, '07-validacion-documental')}
                              className="p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition border border-rose-200 cursor-pointer"
                              title="Ver Alertas y Discrepancias del Despacho"
                            >
                              <AlertTriangle className="w-4 h-4" />
                            </button>
                          )}

                          {/* 4. Reporte Rápido */}
                          <button
                            type="button"
                            onClick={() => onSelectDispatch(d.id, '08-reporte-final')}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition border border-transparent hover:border-slate-200 cursor-pointer hidden sm:inline-flex"
                            title="Ver Reporte Oficial de Cierre"
                          >
                            <FileSpreadsheet className="w-4 h-4" />
                          </button>

                          {/* Primary Abrir Button */}
                          <button
                            id={`btn-open-dispatch-${d.correlativo || d.id}`}
                            type="button"
                            onClick={() => onSelectDispatch(d.id)}
                            className="px-2.5 py-1 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-lg text-xs font-bold transition shadow-2xs ml-1 cursor-pointer"
                          >
                            Abrir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
