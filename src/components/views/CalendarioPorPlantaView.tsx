import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Warehouse,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Filter,
  Sliders,
  Layers,
  Box,
  Share2
} from 'lucide-react';
import { Dispatch, AlertItem } from '../../types';
import { formatExporterName } from '../../utils/formatters';
import { CompartirPlantModal } from '../modals/CompartirPlantModal';

interface CalendarioPorPlantaViewProps {
  dispatches: Dispatch[];
  alerts: AlertItem[];
  onSelectDispatch: (id: string, initialStep?: string) => void;
}

export const CalendarioPorPlantaView: React.FC<CalendarioPorPlantaViewProps> = ({
  dispatches,
  alerts,
  onSelectDispatch
}) => {
  const [viewMode, setViewMode] = useState<'semanal' | 'mensual'>('semanal');
  const [dateCriterion, setDateCriterion] = useState<'stacking' | 'anden'>('anden');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);

  // Navigation handlers
  const handlePrev = () => {
    const next = new Date(currentDate);
    if (viewMode === 'semanal') {
      next.setDate(next.getDate() - 7);
    } else {
      next.setMonth(next.getMonth() - 1);
    }
    setCurrentDate(next);
  };

  const handleNext = () => {
    const next = new Date(currentDate);
    if (viewMode === 'semanal') {
      next.setDate(next.getDate() + 7);
    } else {
      next.setMonth(next.getMonth() + 1);
    }
    setCurrentDate(next);
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Generate days array for the current view
  const daysList = useMemo(() => {
    const list: Date[] = [];
    if (viewMode === 'semanal') {
      // Start of week (Monday)
      const start = new Date(currentDate);
      const day = start.getDay();
      const diff = start.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
      start.setDate(diff);
      start.setHours(0, 0, 0, 0);

      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        list.push(d);
      }
    } else {
      // Days of the month
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      for (let i = 1; i <= daysInMonth; i++) {
        list.push(new Date(year, month, i));
      }
    }
    return list;
  }, [currentDate, viewMode]);

  // Extract unique plants
  const plantsList = useMemo(() => {
    const map = new Map<string, { plantName: string; plantCode: string }>();
    dispatches.forEach(d => {
      const code = d.plantCode || d.plantName || 'PLT-1102';
      const name = d.plantName || 'PLANTA FRIGORÍFICA CENTRAL';
      if (!map.has(code)) {
        map.set(code, { plantName: name, plantCode: code });
      }
    });
    if (map.size === 0) {
      map.set('PLT-1102', { plantName: 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA', plantCode: 'PLT-1102' });
    }
    return Array.from(map.values());
  }, [dispatches]);

  // Helper to match dispatch date
  const getDispatchDateString = (d: Dispatch) => {
    if (dateCriterion === 'stacking') {
      return d.scheduledDate || d.fechaProgramada || '';
    } else {
      // Anden date or scheduled date
      return d.scheduledDate || d.fechaProgramada || '';
    }
  };

  // Color mapping by status
  const getDispatchBadgeStyle = (status: string, hasAlert: boolean) => {
    if (hasAlert || status === 'Con alerta') {
      return 'bg-rose-100 text-rose-900 border-rose-400 hover:bg-rose-200';
    }
    switch (status) {
      case 'Programado':
        return 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200';
      case 'En validación':
      case 'Borrador':
        return 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200';
      case 'En proceso':
      case 'En carga':
        return 'bg-blue-100 text-[#004DB3] border-blue-300 hover:bg-blue-200';
      case 'Cerrado':
      case 'Validado':
      case 'Despachado':
        return 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200';
    }
  };

  return (
    <div className="space-y-6 view-container pb-12">
      {/* Top Banner */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-[#004DB3]" />
            <h2 className="text-xl font-black text-[#004DB3] tracking-tight">Calendario Operacional por Planta</h2>
          </div>
          <p className="text-xs text-slate-600 mt-0.5 font-medium">
            Planificación matricial de embarques por planta y fecha operacional.
          </p>
        </div>

        {/* Date Criterion & Share button */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className="px-4 py-2 bg-[#6DB300] hover:bg-[#5ea000] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Compartir con Planta</span>
          </button>

          <div className="flex items-center gap-3 bg-slate-50 px-3 py-2 rounded-xl border border-[#A8B5C4]">
            <Sliders className="w-4 h-4 text-[#004DB3]" />
            <span className="text-xs font-semibold text-slate-700">Criterio:</span>
            <select
              value={dateCriterion}
              onChange={e => setDateCriterion(e.target.value as 'stacking' | 'anden')}
              className="bg-white border border-[#A8B5C4] rounded-lg px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#004DB3] cursor-pointer"
            >
              <option value="stacking">Stacking Límite</option>
              <option value="anden">Carga en Andén</option>
            </select>
          </div>
        </div>
      </div>

      {/* Navigation & View Mode Bar */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer border border-[#A8B5C4]"
            title="Anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToday}
            className="px-3 py-2 rounded-xl bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer border border-[#A8B5C4]"
            title="Siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <span className="text-sm font-mono font-black text-slate-900 ml-3">
            {viewMode === 'semanal'
              ? `Semana del ${daysList[0]?.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' })} al ${daysList[daysList.length - 1]?.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' })}`
              : currentDate.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' }).toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center border border-[#A8B5C4]">
            <button
              type="button"
              onClick={() => setViewMode('semanal')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'semanal' ? 'bg-white text-[#004DB3] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semanal
            </button>
            <button
              type="button"
              onClick={() => setViewMode('mensual')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'mensual' ? 'bg-white text-[#004DB3] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mensual
            </button>
          </div>
        </div>
      </div>

      {/* Matrix Grid: Plant Rows x Day Columns */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-[#A8B5C4] text-slate-700 font-mono">
                <th className="p-3 text-left w-56 border-r border-[#A8B5C4] uppercase tracking-wider">
                  Planta Frigorífica
                </th>
                {daysList.map((day, idx) => {
                  const isToday = day.toDateString() === new Date().toDateString();
                  return (
                    <th
                      key={idx}
                      className={`p-3 text-center border-r border-[#A8B5C4] min-w-[140px] ${
                        isToday ? 'bg-blue-50 text-[#004DB3] font-black' : ''
                      }`}
                    >
                      <span className="block uppercase text-[10px] text-slate-500">
                        {day.toLocaleDateString('es-CL', { weekday: 'short' })}
                      </span>
                      <span className="text-sm font-bold">
                        {day.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' })}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A8B5C4]">
              {plantsList.map(plant => {
                return (
                  <tr key={plant.plantCode} className="hover:bg-slate-50/50 transition">
                    {/* Plant Name Cell */}
                    <td className="p-3 border-r border-[#A8B5C4] bg-slate-50/80 font-sans font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Warehouse className="w-4 h-4 text-[#004DB3] shrink-0" />
                        <div>
                          <p className="text-xs text-slate-900">{plant.plantName}</p>
                          <span className="text-[10px] font-mono font-normal text-slate-500">{plant.plantCode}</span>
                        </div>
                      </div>
                    </td>

                    {/* Day Cells */}
                    {daysList.map((day, dIdx) => {
                      const dayStr = day.toISOString().split('T')[0];
                      const dayDispatches = dispatches.filter(d => {
                        const matchesPlant = (d.plantCode === plant.plantCode || d.plantName === plant.plantName);
                        const dDate = getDispatchDateString(d);
                        return matchesPlant && dDate === dayStr;
                      });

                      const isToday = day.toDateString() === new Date().toDateString();

                      return (
                        <td
                          key={dIdx}
                          className={`p-2.5 border-r border-[#A8B5C4] align-top space-y-2 ${
                            isToday ? 'bg-blue-50/20' : ''
                          }`}
                        >
                          {dayDispatches.length === 0 ? (
                            <div className="h-16 flex items-center justify-center text-slate-300 font-mono text-[10px]">
                              Sin faena
                            </div>
                          ) : (
                            dayDispatches.map(d => {
                              const hasAlert = d.status === 'Con alerta' || alerts.some(a => a.dispatchId === d.id && a.status === 'Pendiente');
                              const badgeStyle = getDispatchBadgeStyle(d.status, hasAlert);

                              return (
                                <div
                                  key={d.id}
                                  onClick={() => onSelectDispatch(d.id)}
                                  className={`p-2 rounded-xl border shadow-2xs cursor-pointer transition transform hover:scale-[1.02] space-y-1 ${badgeStyle}`}
                                  title={`Abrir despacho ${d.correlativo} - ${d.exportadora}`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-mono font-black text-xs">
                                      {d.correlativo}
                                    </span>
                                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/60 font-bold">
                                      {d.palletsCount} plts
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-medium truncate">
                                    {formatExporterName(d.exportadora)}
                                  </p>
                                  <div className="flex items-center justify-between text-[10px] font-mono pt-0.5 border-t border-current/10">
                                    <span className="truncate max-w-[80px]">{d.numeroContenedor || 'Sin CTN'}</span>
                                    <span className="font-bold">{d.status}</span>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
            {/* Totals Footer Row */}
            <tfoot>
              <tr className="bg-slate-100 border-t border-[#A8B5C4] font-mono text-xs font-bold text-slate-800">
                <td className="p-3 border-r border-[#A8B5C4] uppercase text-right">
                  Totales por Día:
                </td>
                {daysList.map((day, idx) => {
                  const dayStr = day.toISOString().split('T')[0];
                  const dayDispatches = dispatches.filter(d => getDispatchDateString(d) === dayStr);
                  const totalBoxes = dayDispatches.reduce((sum, d) => sum + (d.totalBoxes || 0), 0);
                  const totalPallets = dayDispatches.reduce((sum, d) => sum + (d.palletsCount || 0), 0);

                  return (
                    <td key={idx} className="p-3 text-center border-r border-[#A8B5C4]">
                      {dayDispatches.length > 0 ? (
                        <div>
                          <span className="text-[#004DB3] block">{dayDispatches.length} despachos</span>
                          <span className="text-[10px] text-slate-600 block">{totalPallets} plts · {totalBoxes.toLocaleString()} cjs</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 font-normal">-</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <CompartirPlantModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        dispatches={dispatches}
      />
    </div>
  );
};
