import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Truck,
  ChevronLeft,
  ChevronRight,
  Plus,
  Box,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Filter,
  Grid,
  CalendarDays,
  Ship,
  Building2,
  ArrowRight,
  Info,
  X,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { Dispatch, UserRole } from '../../types';
import {
  getJulianWeek,
  getJulianDay,
  buildJulianWeekSummary,
  getDatesOfJulianWeek,
  parseLocalDate,
  formatLocalDateToISO,
  getSeasonPhase
} from '../../utils/julianCalendar';

interface CalendarioViewProps {
  dispatches: Dispatch[];
  onSelectDispatch: (id: string) => void;
  onNewDispatch: () => void;
  userRole?: UserRole | string;
}

export const CalendarioView: React.FC<CalendarioViewProps> = ({
  dispatches,
  onSelectDispatch,
  onNewDispatch,
  userRole = 'PRESTADOR'
}) => {
  // Role differentiation:
  // - Terreno (PRESTADOR): Simple 7-day weekly calendar (Mon-Sun), focused on current date, weekdays and daily totals, no Julian codes, no comex milestones, no annual matrix.
  // - Exportadora (CLIENTE) / Admin (ADMIN): Complete Julian Weeks calendar with DJ selectors, 1..52 annual matrix and foreign trade milestones.
  const isTerreno = userRole === 'PRESTADOR' || userRole === 'Terreno' || userRole === 'TERRENO';

  // Current reference year and date in the system (2026-09-12)
  const TODAY_STR = '2026-09-12';
  const CURRENT_YEAR = 2026;
  const CURRENT_JULIAN_WEEK = getJulianWeek(TODAY_STR); // 37
  const CURRENT_JULIAN_DAY = getJulianDay(TODAY_STR); // 255

  // State: selected Julian week (1..52), selected day (YYYY-MM-DD or 'ALL'), and view mode
  const [activeWeek, setActiveWeek] = useState<number>(CURRENT_JULIAN_WEEK);
  const [selectedDayStr, setSelectedDayStr] = useState<string>(TODAY_STR);
  const [viewMode, setViewMode] = useState<'SEMANA' | 'MATRIZ_ANUAL'>('SEMANA');
  const [exportadoraFilter, setExportadoraFilter] = useState<string>('TODAS');
  const [statusFilter, setStatusFilter] = useState<string>('TODOS');
  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);

  // New dispatch quick-schedule form state
  const [newInstructivo, setNewInstructivo] = useState('');
  const [newExportadora, setNewExportadora] = useState('Exportadora San Francisco S.A.');
  const [newContenedor, setNewContenedor] = useState('');
  const [newTransporte, setNewTransporte] = useState('TRANSPORTES TRANSFRUTA LTDA.');
  const [newNave, setNewNave] = useState('MAERSK CHERRY EXPRESS');
  const [newPallets, setNewPallets] = useState('20');
  const [newBoxes, setNewBoxes] = useState('3200');
  const [newTime, setNewTime] = useState('11:00');
  const [scheduledTargetDate, setScheduledTargetDate] = useState<string>(TODAY_STR);

  // Build Julian Week info for the active week
  const weekSummary = useMemo(() => {
    return buildJulianWeekSummary(CURRENT_YEAR, activeWeek, TODAY_STR);
  }, [CURRENT_YEAR, activeWeek, TODAY_STR]);

  // Helper to extract dispatch date
  const getDispatchDateStr = (d: Dispatch): string => {
    return d.scheduledDate || d.fechaProgramada || '2026-09-12';
  };

  // Helper for friendly date in Spanish
  const formatFriendlyDate = (dateStr: string): string => {
    if (dateStr === TODAY_STR) return 'Hoy (Sábado 12 de Septiembre)';
    try {
      const d = parseLocalDate(dateStr);
      const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
      const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      return `${days[d.getDay()]} ${d.getDate()} de ${months[d.getMonth()]}`;
    } catch {
      return dateStr;
    }
  };

  // Helper to get Julian week and day of a dispatch
  const getDispatchJulianInfo = (d: Dispatch) => {
    const dateStr = getDispatchDateStr(d);
    const jWeek = getJulianWeek(dateStr);
    const jDay = getJulianDay(dateStr);
    return {
      week: jWeek,
      day: jDay,
      weekBadge: `SJ-${String(jWeek).padStart(2, '0')}`,
      dayBadge: `DJ-${String(jDay).padStart(3, '0')}`
    };
  };

  // Filtered dispatches for the active week
  const weekDispatches = useMemo(() => {
    return dispatches.filter(d => {
      const dateStr = getDispatchDateStr(d);
      const w = getJulianWeek(dateStr);
      if (w !== activeWeek) return false;
      if (exportadoraFilter !== 'TODAS' && d.exportadora !== exportadoraFilter) return false;
      if (statusFilter !== 'TODOS' && d.status !== statusFilter) return false;
      return true;
    });
  }, [dispatches, activeWeek, exportadoraFilter, statusFilter]);

  // Dispatches for selected day (or all week if selectedDayStr is 'ALL')
  const displayedDispatches = useMemo(() => {
    if (selectedDayStr === 'ALL') return weekDispatches;
    return weekDispatches.filter(d => getDispatchDateStr(d) === selectedDayStr);
  }, [weekDispatches, selectedDayStr]);

  // Exportadoras list for filters
  const exportadoras = useMemo(() => {
    return Array.from(new Set(dispatches.map(d => d.exportadora)));
  }, [dispatches]);

  // Weekly metrics
  const totalWeekDispatches = weekDispatches.length;
  const totalWeekPallets = weekDispatches.reduce((acc, d) => acc + (d.palletsCount || 20), 0);
  const totalWeekBoxes = weekDispatches.reduce((acc, d) => acc + (d.totalBoxes || 3200), 0);
  const closedWeekDispatches = weekDispatches.filter(d => d.status === 'Cerrado' || d.status === 'Validado').length;

  // Dispatches for today (for Terreno focused view)
  const todayDispatches = useMemo(() => {
    return dispatches.filter(d => getDispatchDateStr(d) === TODAY_STR);
  }, [dispatches, TODAY_STR]);

  const todayPallets = useMemo(() => {
    return todayDispatches.reduce((acc, d) => acc + (d.palletsCount || 20), 0);
  }, [todayDispatches]);

  // Effective view mode: Terreno cannot switch to annual matrix
  const effectiveViewMode = isTerreno ? 'SEMANA' : viewMode;

  // Yearly weeks list (1..52) for matrix and selector (used by Exportadora / Admin)
  const allWeeksOfYear = useMemo(() => {
    return Array.from({ length: 52 }, (_, i) => {
      const wk = i + 1;
      const dates = getDatesOfJulianWeek(CURRENT_YEAR, wk);
      const startIso = formatLocalDateToISO(dates[0]);
      const endIso = formatLocalDateToISO(dates[6]);
      const startDay = getJulianDay(dates[0]);
      const endDay = getJulianDay(dates[6]);
      const dispatchesInWeek = dispatches.filter(d => getJulianWeek(getDispatchDateStr(d)) === wk);
      return {
        week: wk,
        badge: `SJ-${String(wk).padStart(2, '0')}`,
        startDate: startIso,
        endDate: endIso,
        startDay,
        endDay,
        dispatchesCount: dispatchesInWeek.length,
        isCurrent: wk === CURRENT_JULIAN_WEEK,
        seasonLabel: getSeasonPhase(wk)
      };
    });
  }, [CURRENT_YEAR, CURRENT_JULIAN_WEEK, dispatches]);

  // Handle fast navigation
  const handlePrevWeek = () => {
    if (activeWeek > 1) {
      setActiveWeek(activeWeek - 1);
      setSelectedDayStr('ALL');
    }
  };

  const handleNextWeek = () => {
    if (activeWeek < 52) {
      setActiveWeek(activeWeek + 1);
      setSelectedDayStr('ALL');
    }
  };

  const handleGoToCurrentWeek = () => {
    setActiveWeek(CURRENT_JULIAN_WEEK);
    setSelectedDayStr(TODAY_STR);
  };

  return (
    <div className="space-y-6 view-container">
      {/* Top Header: Navigation and Controls */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm relative overflow-hidden">
        {/* Glow accent */}
        <div className="absolute top-0 right-0 w-96 h-48 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#004DB3] border border-blue-200 flex items-center justify-center font-bold shadow-xs">
                {isTerreno ? (
                  <CalendarIcon className="w-6 h-6 text-[#004DB3]" />
                ) : (
                  <CalendarDays className="w-6 h-6 text-[#004DB3]" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {isTerreno ? 'Calendario Semanal de Faenas' : 'Calendario de Semanas Julianas'}
                  </h1>
                  {isTerreno ? (
                    <span className="px-2.5 py-0.5 text-xs font-bold rounded-lg bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/30 flex items-center gap-1">
                      <UserCheck className="w-3 h-3" />
                      Vista Terreno
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 text-xs font-mono font-black uppercase rounded-lg bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/30">
                      {weekSummary.weekBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 flex items-center gap-2 mt-0.5 font-medium">
                  <span>
                    Semana: <strong className="text-slate-800">{weekSummary.startDateStr}</strong> al <strong className="text-slate-800">{weekSummary.endDateStr}</strong>
                  </span>
                  {!isTerreno ? (
                    <>
                      <span className="text-slate-400">•</span>
                      <span className="font-mono text-[#004DB3] font-bold">
                        Días Julianos: DJ-{String(weekSummary.startJulianDay).padStart(3, '0')} al DJ-{String(weekSummary.endJulianDay).padStart(3, '0')}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-700 font-medium">
                        Fecha actual: <strong className="text-[#004DB3] font-bold">Sábado 12 de Septiembre, 2026</strong>
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Hitos de Comercio Exterior / SAG: ONLY for Exportadora or Admin */}
            {!isTerreno && (
              <div className="pt-1">
                <div className="inline-flex flex-wrap items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-[#004DB3] border border-[#004DB3] shadow-sm text-white">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                    Fase de Temporada:
                  </span>
                  <span className="text-xs sm:text-sm font-black text-white">
                    {weekSummary.seasonLabel}
                  </span>
                  <span className="hidden md:inline text-blue-100 text-xs font-medium">
                    • Estándar SAG y Comercio Exterior
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* View Mode Toggle: ONLY for Exportadora or Admin (Hidden for Terreno) */}
            {!isTerreno && (
              <div className="p-1 bg-slate-100 rounded-xl border border-[#A8B5C4] flex items-center text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setViewMode('SEMANA')}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                    viewMode === 'SEMANA'
                      ? 'bg-[#004DB3] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarIcon className="w-3.5 h-3.5" />
                  <span>Parrilla Semanal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('MATRIZ_ANUAL')}
                  className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                    viewMode === 'MATRIZ_ANUAL'
                      ? 'bg-[#004DB3] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>Matriz Anual (1..52)</span>
                </button>
              </div>
            )}

            {/* Quick new dispatch button */}
            <button
              type="button"
              onClick={onNewDispatch}
              className="px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Programar Faena</span>
            </button>
          </div>
        </div>

        {/* Navigator Bar */}
        <div className="mt-6 pt-5 border-t border-[#A8B5C4] flex flex-wrap items-center justify-between gap-3">
          {/* Week Prev / Current / Next Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevWeek}
              disabled={activeWeek <= 1}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 hover:text-slate-900 rounded-xl border border-[#A8B5C4] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{isTerreno ? 'Semana Anterior' : `Sem. Juliana ${activeWeek > 1 ? activeWeek - 1 : 1}`}</span>
            </button>

            <button
              type="button"
              onClick={handleGoToCurrentWeek}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeWeek === CURRENT_JULIAN_WEEK
                  ? 'bg-[#00A6FF]/15 text-[#004DB3] border-[#00A6FF]/40 shadow-xs'
                  : 'bg-slate-50 text-slate-700 hover:text-slate-900 border-[#A8B5C4]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#004DB3]" />
              <span>{isTerreno ? 'Semana Actual (Hoy)' : `Semana Actual (SJ-${CURRENT_JULIAN_WEEK})`}</span>
            </button>

            <button
              type="button"
              onClick={handleNextWeek}
              disabled={activeWeek >= 52}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 hover:text-slate-900 rounded-xl border border-[#A8B5C4] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>{isTerreno ? 'Semana Siguiente' : `Sem. Juliana ${activeWeek < 52 ? activeWeek + 1 : 52}`}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Controls: For Exportadora/Admin show Julian week dropdown & Milestones. For Terreno show clean 7-day badge */}
          {!isTerreno ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs">
                <span className="text-slate-600 font-semibold">Ir a Semana Juliana:</span>
                <select
                  value={activeWeek}
                  onChange={e => {
                    setActiveWeek(Number(e.target.value));
                    setSelectedDayStr('ALL');
                  }}
                  className="bg-transparent text-slate-900 font-mono font-bold focus:outline-none cursor-pointer"
                >
                  {allWeeksOfYear.map(w => (
                    <option key={w.week} value={w.week} className="bg-white text-slate-900 font-sans">
                      {w.badge} ({w.startDate.slice(5)} al {w.endDate.slice(5)}) • {w.dispatchesCount} Faenas
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick jump to Key Cherry Express Weeks */}
              <div className="hidden xl:flex items-center gap-1 text-[11px]">
                <span className="text-slate-500 text-[10px] uppercase font-bold mr-1">Hitos:</span>
                <button
                  type="button"
                  onClick={() => { setActiveWeek(45); setSelectedDayStr('ALL'); }}
                  className={`px-2 py-1 rounded border text-[10px] font-mono font-semibold transition cursor-pointer ${
                    activeWeek === 45 ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  SJ-45 (Inicio Cherry)
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveWeek(48); setSelectedDayStr('ALL'); }}
                  className={`px-2 py-1 rounded border text-[10px] font-mono font-semibold transition cursor-pointer ${
                    activeWeek === 48 ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  SJ-48 (Peak Express)
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 font-medium">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>7 Días Operativos • Lunes a Domingo</span>
            </div>
          )}
        </div>
      </div>

      {/* VIEW MODE 1: WEEKLY CALENDAR (Standard for Terreno, and default for Exportadora/Admin) */}
      {effectiveViewMode === 'SEMANA' && (
        <>
          {/* Executive Week Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Despachos Semana */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between text-slate-600 mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {isTerreno ? 'Faenas de la Semana' : 'Despachos Semana'}
                </span>
                <Truck className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 font-mono">{totalWeekDispatches}</p>
              <p className="text-[11px] text-slate-600 mt-1 font-medium">
                {closedWeekDispatches} completadas • {totalWeekDispatches - closedWeekDispatches} pendientes
              </p>
            </div>

            {/* Card 2: Faenas Hoy (Terreno) vs Pallets Proyectados (Comex) */}
            {isTerreno ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-600 mb-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Faenas Programadas Hoy
                  </span>
                  <CalendarIcon className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-emerald-600 font-mono">{todayDispatches.length}</p>
                <p className="text-[11px] text-slate-600 mt-1 font-medium">
                  {todayPallets} pallets programados para hoy
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-600 mb-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Pallets Proyectados</span>
                  <Layers className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-slate-900 font-mono">{totalWeekPallets}</p>
                <p className="text-[11px] text-slate-600 mt-1 font-medium">
                  Capacidad promedio 20-21 pallets/camión
                </p>
              </div>
            )}

            {/* Card 3: Pallets / Cajas */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between text-slate-600 mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {isTerreno ? 'Pallets Totales Semana' : 'Cajas Programadas'}
                </span>
                {isTerreno ? (
                  <Layers className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Box className="w-4 h-4 text-emerald-600" />
                )}
              </div>
              <p className="text-2xl font-black text-slate-900 font-mono">
                {isTerreno ? totalWeekPallets : totalWeekBoxes.toLocaleString('es-CL')}
              </p>
              <p className="text-[11px] text-slate-600 mt-1 font-medium">
                {isTerreno
                  ? `${totalWeekBoxes.toLocaleString('es-CL')} cajas estimadas`
                  : 'Formato exportación retail'}
              </p>
            </div>

            {/* Card 4: Fecha Actual (Terreno) vs Día Juliano Actual DJ-xxx (Exportadora/Admin) */}
            {isTerreno ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-600 mb-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Fecha Actual</span>
                  <Clock className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-slate-900 font-sans tracking-tight">Sábado 12</p>
                <p className="text-[11px] text-emerald-700 mt-1 font-bold">
                  Septiembre 2026 • Turno en Curso
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-600 mb-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Día Juliano Actual</span>
                  <Clock className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-emerald-600 font-mono">DJ-{CURRENT_JULIAN_DAY}</p>
                <p className="text-[11px] text-slate-600 mt-1 font-medium">
                  {TODAY_STR} • Semana {CURRENT_JULIAN_WEEK}
                </p>
              </div>
            )}
          </div>

          {/* Week Day Grid (7 Days: Monday to Sunday) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {isTerreno
                    ? `Parrilla Semanal • 7 Días (${weekSummary.startDateStr} al ${weekSummary.endDateStr})`
                    : `Parrilla de Días Julianos • ${weekSummary.weekBadge} (${weekSummary.startDateStr} al ${weekSummary.endDateStr})`
                  }
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDayStr('ALL')}
                  className={`text-xs px-2.5 py-1 rounded-lg border font-bold transition cursor-pointer ${
                    selectedDayStr === 'ALL'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300 shadow-xs'
                  }`}
                >
                  Ver Toda la Semana ({weekDispatches.length})
                </button>
              </div>
            </div>

            {/* 7 Columns Grid (Lunes a Domingo) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {weekSummary.days.map(d => {
                const isSelected = selectedDayStr === d.dateStr;
                const dayDispatches = dispatches.filter(disp => getDispatchDateStr(disp) === d.dateStr);
                const dayPallets = dayDispatches.reduce((acc, curr) => acc + (curr.palletsCount || 20), 0);

                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => setSelectedDayStr(d.dateStr)}
                    className={`p-4 rounded-2xl border text-left transition relative flex flex-col justify-between min-h-[185px] h-full cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/60 border-emerald-500 ring-2 ring-emerald-500/30 shadow-md'
                        : d.isToday
                        ? 'bg-white border-emerald-500 shadow-xs ring-1 ring-emerald-500/30'
                        : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
                    }`}
                  >
                    {/* Header: Day Name + Today Indicator */}
                    <div>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold uppercase tracking-tight ${
                          d.isToday ? 'text-emerald-700 font-extrabold' : 'text-slate-600'
                        }`}>
                          {d.dayName}
                        </span>
                        {d.isToday && (
                          <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-300">
                            HOY
                          </span>
                        )}
                      </div>

                      {/* Day Number and (for Exportadora/Admin) Julian Day Badge */}
                      <div className="mt-2 flex items-baseline justify-between">
                        <p className="text-2xl font-mono font-black text-slate-900">{d.dayNumber}</p>
                        {!isTerreno ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-emerald-700 border border-slate-200">
                            {d.julianDayBadge}
                          </span>
                        ) : d.isToday ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            Hoy
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Operational Summary - Total de faenas del día */}
                    <div className="mt-auto pt-3 border-t border-slate-100 space-y-1.5 text-xs w-full">
                      <div className="flex items-center justify-between text-slate-700">
                        <span className="text-[11px] font-bold text-slate-600">
                          {isTerreno ? 'Total Faenas:' : 'Faenas:'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-lg font-mono font-bold text-[11px] ${
                          dayDispatches.length > 0
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : 'text-slate-500 bg-slate-100 border border-slate-200'
                        }`}>
                          {dayDispatches.length} {isTerreno ? (dayDispatches.length === 1 ? 'faena' : 'faenas') : ''}
                        </span>
                      </div>

                      {dayDispatches.length > 0 ? (
                        <>
                          <div className="flex items-center justify-between text-[11px] text-slate-600">
                            <span className="font-medium">Pallets:</span>
                            <span className="font-mono font-bold text-slate-900">{dayPallets}</span>
                          </div>

                          {/* Mini container badges if present */}
                          <div className="pt-0.5 flex flex-wrap gap-1">
                            {dayDispatches.slice(0, 2).map(disp => (
                              <span
                                key={disp.id}
                                className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 truncate max-w-full block"
                                title={disp.numeroContenedor || disp.correlativo}
                              >
                                {disp.correlativo}
                              </span>
                            ))}
                            {dayDispatches.length > 2 && (
                              <span className="text-[9px] font-mono text-slate-500 font-semibold">
                                +{dayDispatches.length - 2}
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="text-[10px] text-slate-400 font-medium italic">
                          Sin faenas prog.
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Operational Dispatches Detail List */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-5">
            {/* Header & Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#A8B5C4] pb-4">
              <div>
                <h3 className="text-base font-bold text-[#004DB3] tracking-tight flex items-center gap-2">
                  <span>
                    {isTerreno ? (
                      selectedDayStr === 'ALL'
                        ? `Todas las Faenas de la Semana (${weekSummary.startDateStr} al ${weekSummary.endDateStr})`
                        : `Faenas programadas para el ${formatFriendlyDate(selectedDayStr)}`
                    ) : (
                      selectedDayStr === 'ALL'
                        ? `Todos los Despachos de la Semana Juliana ${activeWeek} (${weekSummary.startDateStr} al ${weekSummary.endDateStr})`
                        : `Despachos para el ${selectedDayStr} • Día Juliano DJ-${String(getJulianDay(selectedDayStr)).padStart(3, '0')}`
                    )}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-[#00A6FF]/15 text-[#004DB3] border border-[#00A6FF]/30 font-bold">
                    {displayedDispatches.length} Faenas
                  </span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 font-medium">
                  Planificación de consolidación en patio y andén, recepción de pallets y cierre de contenedores.
                </p>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Exportadora Filter */}
                <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-[#A8B5C4] text-xs">
                  <Building2 className="w-3.5 h-3.5 text-[#004DB3]" />
                  <select
                    value={exportadoraFilter}
                    onChange={e => setExportadoraFilter(e.target.value)}
                    className="bg-transparent text-slate-900 text-xs font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="TODAS" className="bg-white text-slate-900">Todas las Exportadoras</option>
                    {exportadoras.map(exp => (
                      <option key={exp} value={exp} className="bg-white text-slate-900">{exp}</option>
                    ))}
                  </select>
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-[#A8B5C4] text-xs">
                  <Filter className="w-3.5 h-3.5 text-[#004DB3]" />
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                    className="bg-transparent text-slate-900 text-xs font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="TODOS" className="bg-white text-slate-900">Todos los Estados</option>
                    <option value="Programado" className="bg-white text-slate-900">Programado</option>
                    <option value="En proceso" className="bg-white text-slate-900">En proceso</option>
                    <option value="Cerrado" className="bg-white text-slate-900">Cerrado</option>
                    <option value="Validado" className="bg-white text-slate-900">Validado</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Dispatches Cards Grid */}
            {displayedDispatches.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {displayedDispatches.map(d => {
                  const jInfo = getDispatchJulianInfo(d);
                  const isClosed = d.status === 'Cerrado' || d.status === 'Validado';

                  return (
                    <div
                      key={d.id}
                      onClick={() => onSelectDispatch(d.id)}
                      className="bg-white border border-[#A8B5C4] hover:border-[#004DB3] p-5 rounded-2xl transition cursor-pointer space-y-4 group shadow-xs"
                    >
                      {/* Top Bar: Correlativo, Badge & Status */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded bg-[#004DB3]/10 text-[#004DB3] text-xs font-mono font-bold border border-[#004DB3]/30">
                              {d.correlativo}
                            </span>
                            {!isTerreno ? (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-[#004DB3] text-xs font-mono font-bold border border-slate-300">
                                {jInfo.weekBadge} • {jInfo.dayBadge}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-300">
                                {formatFriendlyDate(getDispatchDateStr(d))}
                              </span>
                            )}
                            <span className="text-xs text-slate-600 font-mono flex items-center gap-1 font-semibold">
                              <Clock className="w-3 h-3 text-slate-500" />
                              {d.scheduledTime || '14:30'} hrs
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#004DB3] transition">
                            {d.registrationName}
                          </h4>
                        </div>

                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase border shrink-0 ${
                          d.status === 'Cerrado' || d.status === 'Validado'
                            ? 'bg-[#6DB300]/15 text-[#3d6600] border-[#6DB300]/40'
                            : d.status === 'En proceso'
                            ? 'bg-[#00A6FF]/15 text-[#006099] border-[#00A6FF]/40'
                            : 'bg-slate-100 text-slate-700 border-[#A8B5C4]'
                        }`}>
                          {d.status}
                        </span>
                      </div>

                      {/* Details Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-[#A8B5C4] text-xs">
                        <div>
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">Exportadora</span>
                          <span className="font-semibold text-slate-800 truncate block">{d.exportadora}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">Contenedor</span>
                          <span className="font-mono font-bold text-[#004DB3] block">{d.numeroContenedor || 'Pendiente'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">Pallets / Cajas</span>
                          <span className="font-mono font-bold text-slate-800 block">
                            {d.palletsCount} Pallets • {d.totalBoxes} Cajas
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">Transporte</span>
                          <span className="text-slate-700 truncate block font-medium">{d.empresaTransporte || 'Pendiente'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">Patente Camión</span>
                          <span className="font-mono text-slate-700 block font-semibold">{d.patenteCamion || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">Nave / Puerto</span>
                          <span className="text-slate-700 truncate block font-medium">{d.nave} ({d.puertoArribo || 'Zarpe'})</span>
                        </div>
                      </div>

                      {/* Footer CTA */}
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-[#A8B5C4]">
                        <span className="text-slate-600 font-mono text-[11px] font-semibold">
                          Fecha: {getDispatchDateStr(d)}
                        </span>
                        <div className="flex items-center gap-1.5 text-[#004DB3] font-bold group-hover:translate-x-1 transition">
                          <span>{isClosed ? 'Ver Certificado y Trazabilidad' : 'Abrir Faena de Despacho'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-[#A8B5C4] space-y-3">
                <CalendarDays className="w-10 h-10 text-slate-400 mx-auto" />
                <h4 className="text-sm font-bold text-slate-800">
                  No hay faenas registradas para esta selección
                </h4>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {isTerreno
                    ? (selectedDayStr === 'ALL'
                      ? `No existen faenas cargadas para la semana actual. Puede programar una nueva faena con el botón superior.`
                      : `No hay faenas programadas para ${formatFriendlyDate(selectedDayStr)}. Seleccione otro día de la semana o vea la semana completa.`
                    )
                    : (selectedDayStr === 'ALL'
                      ? `No existen despachos cargados para la Semana Juliana ${activeWeek}. Puede programar una nueva faena con el botón superior.`
                      : `No hay despachos para la fecha seleccionada (${selectedDayStr}). Seleccione otro día o vea toda la semana.`
                    )
                  }
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onNewDispatch}
                    className="px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl inline-flex items-center gap-2 transition cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isTerreno ? 'Programar Nueva Faena' : `Programar Despacho en SJ-${activeWeek}`}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* VIEW MODE 2: FULL YEAR MATRIX OF JULIAN WEEKS (SJ-01 to SJ-52) - EXCLUSIVELY for Exportadora or Admin */}
      {!isTerreno && effectiveViewMode === 'MATRIZ_ANUAL' && (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#A8B5C4] pb-4">
            <div>
              <h3 className="text-lg font-bold text-[#004DB3] tracking-tight flex items-center gap-2">
                <Grid className="w-5 h-5 text-[#004DB3]" />
                <span>Matriz Anual de Semanas Julianas • Temporada {CURRENT_YEAR}</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Vista de pájaro de las 52 Semanas Julianas del año. Haga clic en cualquier semana para abrir su programación detallada.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setViewMode('SEMANA')}
              className="px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-[#A8B5C4] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Volver a Parrilla Semanal</span>
            </button>
          </div>

          {/* Matrix Grid: 52 weeks */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {allWeeksOfYear.map(w => {
              const isActive = w.week === activeWeek;
              const hasDispatches = w.dispatchesCount > 0;
              const isCherryPeak = w.week >= 46 && w.week <= 50;

              return (
                <button
                  key={w.week}
                  type="button"
                  onClick={() => {
                    setActiveWeek(w.week);
                    setSelectedDayStr('ALL');
                    setViewMode('SEMANA');
                  }}
                  className={`p-3 rounded-xl border text-left transition relative flex flex-col justify-between cursor-pointer ${
                    isActive
                      ? 'bg-[#004DB3] border-[#004DB3] text-white shadow-sm'
                      : w.isCurrent
                      ? 'bg-blue-50 border-[#004DB3]'
                      : hasDispatches
                      ? 'bg-slate-50 border-[#A8B5C4] hover:border-[#004DB3]'
                      : 'bg-white border-slate-200 hover:border-[#A8B5C4]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-mono font-black ${isActive ? 'text-white' : 'text-slate-900'}`}>{w.badge}</span>
                      {w.isCurrent && (
                        <span className="w-2 h-2 rounded-full bg-[#00A6FF]" title="Semana Actual" />
                      )}
                      {isCherryPeak && !w.isCurrent && (
                        <span className="text-[8px] font-bold px-1 rounded bg-[#C80D26]/15 text-[#C80D26]">
                          PEAK
                        </span>
                      )}
                    </div>

                    <p className={`text-[10px] font-mono leading-tight ${isActive ? 'text-blue-100' : 'text-slate-600'}`}>
                      {w.startDate.slice(5)} al {w.endDate.slice(5)}
                    </p>
                    <p className={`text-[9px] font-mono mt-0.5 font-bold ${isActive ? 'text-blue-200' : 'text-[#004DB3]'}`}>
                      DJ-{String(w.startDay).padStart(3, '0')} a {String(w.endDay).padStart(3, '0')}
                    </p>
                  </div>

                  <div className={`mt-3 pt-2 border-t flex items-center justify-between text-[11px] ${isActive ? 'border-blue-400/40 text-blue-100' : 'border-slate-200 text-slate-600'}`}>
                    <span className="text-[10px] font-semibold">Faenas:</span>
                    <span className={`px-1.5 py-0.5 rounded font-mono font-bold text-[10px] ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : hasDispatches
                        ? 'bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/20'
                        : 'text-slate-400'
                    }`}>
                      {w.dispatchesCount}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
