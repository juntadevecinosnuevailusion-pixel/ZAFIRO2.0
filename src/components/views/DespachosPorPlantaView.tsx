import React, { useState, useMemo } from 'react';
import {
  Warehouse,
  Filter,
  Download,
  Calendar,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronRight,
  Building2,
  Box,
  Truck,
  ArrowRight
} from 'lucide-react';
import { Dispatch, AlertItem } from '../../types';
import { formatExporterName } from '../../utils/formatters';
import * as XLSX from 'xlsx';

interface DespachosPorPlantaViewProps {
  dispatches: Dispatch[];
  alerts: AlertItem[];
  onSelectDispatch: (id: string, initialStep?: string) => void;
}

export const DespachosPorPlantaView: React.FC<DespachosPorPlantaViewProps> = ({
  dispatches,
  alerts,
  onSelectDispatch
}) => {
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>('TODOS');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('PENDIENTES'); // 'TODOS' | 'PENDIENTES' | 'PROGRAMADO' | 'EN_VALIDACION' | 'EN_CARGA'
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('TODOS'); // 'TODOS' | 'HOY' | 'PROXIMOS_7' | 'ESTE_MES'

  // Extract unique clients
  const clientsList = useMemo(() => {
    return Array.from(new Set(dispatches.map(d => d.exportadora || d.clientName || 'Exportadora General'))).sort();
  }, [dispatches]);

  // Filter dispatches
  const filteredDispatches = useMemo(() => {
    return dispatches.filter(d => {
      // Client filter
      const clientName = d.exportadora || d.clientName || 'Exportadora General';
      if (selectedClientFilter !== 'TODOS' && clientName !== selectedClientFilter) {
        return false;
      }

      // Status filter
      if (selectedStatusFilter === 'PENDIENTES') {
        if (d.status === 'Cerrado' || d.status === 'Validado') return false;
      } else if (selectedStatusFilter === 'PROGRAMADO') {
        if (d.status !== 'Programado') return false;
      } else if (selectedStatusFilter === 'EN_VALIDACION') {
        if (d.status !== 'En validación' && d.status !== 'Borrador') return false;
      } else if (selectedStatusFilter === 'EN_CARGA') {
        if (d.status !== 'En proceso' && d.status !== 'En carga' && d.status !== 'Con alerta') return false;
      }

      // Date filter (approximate based on scheduledDate or fechaProgramada)
      const dateStr = d.scheduledDate || d.fechaProgramada || '';
      if (selectedDateFilter !== 'TODOS' && dateStr) {
        const dispatchDate = new Date(dateStr);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (selectedDateFilter === 'HOY') {
          if (dispatchDate.toDateString() !== today.toDateString()) return false;
        } else if (selectedDateFilter === 'PROXIMOS_7') {
          const diffTime = dispatchDate.getTime() - today.getTime();
          const diffDays = diffTime / (1000 * 3600 * 24);
          if (diffDays < 0 || diffDays > 7) return false;
        } else if (selectedDateFilter === 'ESTE_MES') {
          if (
            dispatchDate.getMonth() !== today.getMonth() ||
            dispatchDate.getFullYear() !== today.getFullYear()
          )
            return false;
        }
      }

      return true;
    });
  }, [dispatches, selectedClientFilter, selectedStatusFilter, selectedDateFilter]);

  // Group by Plant
  const plantsMap = useMemo(() => {
    const map = new Map<string, { plantName: string; plantCode: string; dispatches: Dispatch[] }>();

    filteredDispatches.forEach(d => {
      const plantKey = d.plantCode || d.plantName || 'PLT-PRINCIPAL';
      const plantName = d.plantName || 'PLANTA FRIGORÍFICA CENTRAL';
      const plantCode = d.plantCode || 'PLT-1102';

      if (!map.has(plantKey)) {
        map.set(plantKey, { plantName, plantCode, dispatches: [] });
      }
      map.get(plantKey)!.dispatches.push(d);
    });

    // Also include plants from all dispatches if no filter or ensure empty plants are visible if needed
    return map;
  }, [filteredDispatches]);

  // Export to Excel (xlsx)
  const handleExportExcel = () => {
    const dataToExport = filteredDispatches.map(d => ({
      'Correlativo': d.correlativo || '',
      'Planta': d.plantName || '',
      'Código Planta': d.plantCode || '',
      'Exportadora/Cliente': d.exportadora || '',
      'Instructivo': d.numeroInstructivo || '',
      'Contenedor': d.numeroContenedor || 'Pendiente',
      'Estado': d.status || '',
      'Pallets': d.palletsCount || 0,
      'Cajas': d.totalBoxes || 0,
      'Fecha Stacking / Programada': d.scheduledDate || d.fechaProgramada || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Despachos por Planta');
    XLSX.writeFile(workbook, `Zafiro_Despachos_Por_Planta_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Helper for stage progress (x / 12)
  const getDispatchStageProgress = (status: string) => {
    switch (status) {
      case 'Borrador': return { step: 1, label: '01 Instructivo' };
      case 'En validación': return { step: 3, label: '03 Carga' };
      case 'Programado': return { step: 2, label: '02 Transporte' };
      case 'En proceso': return { step: 6, label: '06 Inicio Faena' };
      case 'Con alerta': return { step: 9, label: '09 Validación' };
      case 'Cerrado': return { step: 8, label: '08 Cierre' };
      case 'Validado': return { step: 10, label: '10 Reporte' };
      case 'Despachado': return { step: 11, label: '11 Envío' };
      default: return { step: 1, label: '01 Instructivo' };
    }
  };

  return (
    <div className="space-y-6 view-container pb-12">
      {/* Top Banner */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Warehouse className="w-5 h-5 text-[#004DB3]" />
            <h2 className="text-xl font-black text-[#004DB3] tracking-tight">Despachos Pendientes por Planta</h2>
          </div>
          <p className="text-xs text-slate-600 mt-0.5 font-medium">
            Departamento de Despacho • Monitoreo en tiempo real de llegadas, stacking y estado de contenedores en plantas frigoríficas.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 bg-[#6DB300] hover:bg-[#5ea000] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Planilla (Excel)</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Client Filter */}
        <div>
          <label className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block mb-1">
            Cliente / Exportadora
          </label>
          <select
            value={selectedClientFilter}
            onChange={e => setSelectedClientFilter(e.target.value)}
            className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
          >
            <option value="TODOS">Todos los Clientes</option>
            {clientsList.map(c => (
              <option key={c} value={c}>{formatExporterName(c)}</option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div>
          <label className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block mb-1">
            Estado Operacional
          </label>
          <select
            value={selectedStatusFilter}
            onChange={e => setSelectedStatusFilter(e.target.value)}
            className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
          >
            <option value="TODOS">Todos los Estados</option>
            <option value="PENDIENTES">Pendientes (En curso / Activos)</option>
            <option value="PROGRAMADO">Programados</option>
            <option value="EN_VALIDACION">En Validación / Borrador</option>
            <option value="EN_CARGA">En Carga / Con Alerta</option>
          </select>
        </div>

        {/* Date Filter */}
        <div>
          <label className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block mb-1">
            Rango de Fecha Stacking
          </label>
          <select
            value={selectedDateFilter}
            onChange={e => setSelectedDateFilter(e.target.value)}
            className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
          >
            <option value="TODOS">Todas las Fechas</option>
            <option value="HOY">Programados para Hoy</option>
            <option value="PROXIMOS_7">Próximos 7 Días</option>
            <option value="ESTE_MES">Este Mes</option>
          </select>
        </div>
      </div>

      {/* Plant Cards Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from(plantsMap.entries()).map(([plantKey, data]) => {
          const totalPendientes = data.dispatches.length;
          const conAlertas = data.dispatches.filter(d => d.status === 'Con alerta' || alerts.some(a => a.dispatchId === d.id && a.status === 'Pendiente')).length;
          const enProceso = data.dispatches.filter(d => d.status === 'En proceso' || d.status === 'En carga').length;
          const programados = data.dispatches.filter(d => d.status === 'Programado').length;
          const proximosStacking = data.dispatches[0]?.scheduledDate || 'Por definir';

          return (
            <div key={plantKey} className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 bg-blue-50 text-[#004DB3] font-mono text-[10px] font-bold rounded border border-blue-200">
                      {data.plantCode}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1 font-sans">{data.plantName}</h3>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-[#004DB3]">
                    <Warehouse className="w-4 h-4" />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center bg-slate-50 p-2.5 rounded-xl border border-[#A8B5C4]/60">
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 block">Pendientes</span>
                    <span className="text-base font-mono font-black text-[#004DB3]">{totalPendientes}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 block">En Carga</span>
                    <span className="text-base font-mono font-black text-amber-600">{enProceso}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-slate-500 block">Con Alerta</span>
                    <span className="text-base font-mono font-black text-rose-600">{conAlertas}</span>
                  </div>
                </div>

                {/* Stacked bar status */}
                <div className="mt-3 space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-slate-600">
                    <span>Progreso Estado Carga</span>
                    <span>Proóx. Stacking: {proximosStacking}</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                    <div
                      className="bg-blue-500 h-full"
                      style={{ width: `${totalPendientes > 0 ? (programados / totalPendientes) * 100 : 0}%` }}
                      title="Programados"
                    />
                    <div
                      className="bg-amber-500 h-full"
                      style={{ width: `${totalPendientes > 0 ? (enProceso / totalPendientes) * 100 : 0}%` }}
                      title="En Carga"
                    />
                    <div
                      className="bg-rose-500 h-full"
                      style={{ width: `${totalPendientes > 0 ? (conAlertas / totalPendientes) * 100 : 0}%` }}
                      title="Con Alerta"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#A8B5C4]/50 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">{totalPendientes} contenedores en planta</span>
                <span className="font-bold text-[#004DB3]">Ver detalle ↓</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed Tables Grouped by Plant */}
      <div className="space-y-6">
        {Array.from(plantsMap.entries()).map(([plantKey, data]) => {
          // Sort dispatches by urgency (scheduledDate ascending)
          const sortedDispatches = [...data.dispatches].sort((a, b) => {
            const dateA = a.scheduledDate || a.fechaProgramada || '2099-12-31';
            const dateB = b.scheduledDate || b.fechaProgramada || '2099-12-31';
            return dateA.localeCompare(dateB);
          });

          if (sortedDispatches.length === 0) return null;

          return (
            <div key={plantKey} className="bg-white border border-[#A8B5C4] rounded-2xl overflow-hidden shadow-xs">
              <div className="p-4 bg-slate-50 border-b border-[#A8B5C4] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Warehouse className="w-4 h-4 text-[#004DB3]" />
                  <h3 className="text-sm font-bold text-[#004DB3] uppercase tracking-wider">
                    {data.plantName} ({data.plantCode})
                  </h3>
                  <span className="px-2 py-0.5 bg-blue-100 text-[#004DB3] text-[11px] font-mono font-bold rounded-full">
                    {sortedDispatches.length} embarques
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-mono tracking-wider border-b border-[#A8B5C4]">
                    <tr>
                      <th className="px-4 py-3">N° Despacho</th>
                      <th className="px-4 py-3">Cliente / Exportadora</th>
                      <th className="px-4 py-3">Contenedor</th>
                      <th className="px-4 py-3">Etapa (Progreso)</th>
                      <th className="px-4 py-3 text-center">Estado</th>
                      <th className="px-4 py-3 text-center">Pallets / Cajas</th>
                      <th className="px-4 py-3">Stacking Límite</th>
                      <th className="px-4 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A8B5C4]/60">
                    {sortedDispatches.map(d => {
                      const stage = getDispatchStageProgress(d.status);
                      const hasAlert = d.status === 'Con alerta' || alerts.some(a => a.dispatchId === d.id && a.status === 'Pendiente');

                      return (
                        <tr key={d.id} className="hover:bg-slate-50 transition">
                          <td className="px-4 py-3 font-mono font-bold text-[#004DB3]">
                            <span
                              onClick={() => onSelectDispatch(d.id)}
                              className="hover:underline cursor-pointer"
                            >
                              {d.correlativo}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-800 font-medium">
                            {formatExporterName(d.exportadora)}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-slate-800">
                            {d.numeroContenedor || <span className="text-slate-400 italic">Pendiente CTN</span>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1 w-36">
                              <div className="flex justify-between text-[10px] font-mono text-slate-600">
                                <span>{stage.label}</span>
                                <span className="font-bold">{stage.step}/12</span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="bg-[#004DB3] h-full rounded-full"
                                  style={{ width: `${(stage.step / 12) * 100}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {d.status === 'Cerrado' || d.status === 'Validado' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                <span>{d.status.toUpperCase()}</span>
                              </span>
                            ) : d.status === 'En proceso' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                <span>EN CARGA</span>
                              </span>
                            ) : hasAlert ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                                <span>ALERTA</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                                <span>{d.status.toUpperCase()}</span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center font-mono">
                            <span className="font-bold text-slate-900">{d.palletsCount} plts</span>
                            <span className="text-[10px] text-slate-500 block">{d.totalBoxes} cjs</span>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700">
                            {d.scheduledDate || d.fechaProgramada || 'Sin fecha'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => onSelectDispatch(d.id)}
                              className="px-3 py-1 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                            >
                              Gestionar →
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
