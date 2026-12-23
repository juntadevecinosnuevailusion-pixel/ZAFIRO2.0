import React, { useState } from 'react';
import {
  Search,
  Filter,
  Plus,
  ArrowRight,
  Truck,
  Box,
  Calendar,
  Layers,
  ShieldCheck,
  Eye,
  Camera,
  AlertTriangle,
  FileSpreadsheet,
  LayoutGrid,
  List
} from 'lucide-react';
import { Dispatch, DispatchStatus } from '../../types';
import { formatExporterName } from '../../utils/formatters';
import { DispatchCard } from './DispatchCard';
import { RecepcionPorteriaModal } from '../modals/RecepcionPorteriaModal';

interface DespachosListViewProps {
  dispatches: Dispatch[];
  onSelectDispatch: (id: string, initialStep?: string) => void;
  onNewDispatch: () => void;
  onRegisterArrival?: (newDisp: Partial<Dispatch>) => void;
  userRole?: string;
  hideHeader?: boolean;
}

export const DespachosListView: React.FC<DespachosListViewProps> = ({
  dispatches,
  onSelectDispatch,
  onNewDispatch,
  onRegisterArrival,
  hideHeader = false
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [exportadoraFilter, setExportadoraFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [isPorteriaOpen, setIsPorteriaOpen] = useState<boolean>(false);

  const exportadoras = Array.from(new Set<string>(dispatches.map(d => d.exportadora)));

  const activeFiltersCount = (statusFilter !== 'ALL' ? 1 : 0) + (exportadoraFilter !== 'ALL' ? 1 : 0);

  const clearFilters = () => {
    setStatusFilter('ALL');
    setExportadoraFilter('ALL');
    setSearchTerm('');
  };

  const filtered = dispatches.filter(d => {
    const term = searchTerm.toLowerCase().trim();
    const matchTerm =
      !term ||
      d.correlativo.toLowerCase().includes(term) ||
      d.numeroInstructivo.toLowerCase().includes(term) ||
      (d.numeroContenedor && d.numeroContenedor.toLowerCase().includes(term)) ||
      (d.nombreConductor && d.nombreConductor.toLowerCase().includes(term)) ||
      (d.patenteCamion && d.patenteCamion.toLowerCase().includes(term)) ||
      (d.pallets && d.pallets.some(p => p.folio && p.folio.toLowerCase().includes(term)));

    const matchStatus = statusFilter === 'ALL' || d.status === statusFilter;
    const matchExportadora = exportadoraFilter === 'ALL' || d.exportadora === exportadoraFilter;

    return matchTerm && matchStatus && matchExportadora;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      {!hideHeader && (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#004DB3]" />
              <h2 className="text-xl font-bold text-[#004DB3] tracking-tight">
                Módulo de Despachos en Andén
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Gestión de faenas y control de despachos en terreno (instructivos, asignación de carga, estiba y reportes).
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setIsPorteriaOpen(true)}
              className="flex-1 sm:flex-none h-10 px-4 bg-[#6DB300] hover:bg-[#5ea000] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
            >
              <span>🚛 Registrar Llegada (Portería)</span>
            </button>

            <button
              id="btn-list-new-dispatch"
              onClick={onNewDispatch}
              className="flex-1 sm:flex-none h-10 px-4 bg-[#1765D1] hover:bg-[#1252B5] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Nuevo Despacho</span>
            </button>
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="flex-1 min-w-[260px] relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              id="input-search-despachos"
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por correlativo, instructivo, contenedor, folio o chofer..."
              className="w-full pl-10 pr-4 py-2 bg-white border border-[#CBD5E1] rounded-xl text-slate-900 text-xs placeholder-slate-400 focus:border-[#1765D1] focus:outline-none"
            />
          </div>

          {/* Toggle Filters Button */}
          <button
            type="button"
            id="btn-toggle-filters"
            onClick={() => setShowFilters(!showFilters)}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition cursor-pointer ${
              showFilters || activeFiltersCount > 0
                ? 'bg-[#1765D1]/10 text-[#1765D1] border-[#1765D1]/40'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span>FILTRAR</span>
            {activeFiltersCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#1765D1] text-white text-[10px] flex items-center justify-center font-bold">
                {activeFiltersCount}
              </span>
            )}
          </button>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs text-slate-500 hover:text-slate-800 underline cursor-pointer"
            >
              Limpiar filtros
            </button>
          )}

          {/* View Mode Switcher (Cards vs Table) */}
          <div className="flex items-center ml-auto bg-slate-100 p-1 rounded-xl border border-slate-200 gap-1">
            <button
              type="button"
              id="btn-view-cards"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-[#004DB3] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Vista de Tarjetas Compactas"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tarjetas</span>
            </button>
            <button
              type="button"
              id="btn-view-table"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-[#004DB3] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Vista de Tabla Detallada"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tabla</span>
            </button>
          </div>
        </div>

        {/* Collapsible Filter Controls */}
        {showFilters && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-in">
            {/* Status Filter */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Estado del Despacho
              </label>
              <select
                id="filter-status"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-xl text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none cursor-pointer font-medium"
              >
                <option value="ALL">Todos los Estados</option>
                <option value="Programado">Programado</option>
                <option value="En proceso">En proceso</option>
                <option value="Validado">Validado</option>
                <option value="Cerrado">Cerrado</option>
                <option value="Con alerta">Con alerta</option>
              </select>
            </div>

            {/* Exportadora Filter */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                Exportadora
              </label>
              <select
                id="filter-exportadora"
                value={exportadoraFilter}
                onChange={e => setExportadoraFilter(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-xl text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none cursor-pointer font-medium"
              >
                <option value="ALL">Todas las Exportadoras</option>
                {exportadoras.map(exp => (
                  <option key={exp} value={exp}>{formatExporterName(exp)}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Dispatches View Mode Content */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-12 text-center shadow-xs">
          <p className="text-slate-500 text-sm font-medium">No se encontraron despachos con los filtros seleccionados.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Restablecer filtros
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-fade-in">
          {filtered.map(d => (
            <DispatchCard
              key={d.id}
              dispatch={d}
              onSelectDispatch={onSelectDispatch}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl overflow-hidden shadow-xs animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-mono tracking-wider border-b border-[#A8B5C4]">
                <tr>
                  <th className="px-4 py-3">Correlativo</th>
                  <th className="px-4 py-3">Registro Oficial</th>
                  <th className="px-4 py-3">Exportadora</th>
                  <th className="px-4 py-3">Transporte & Conductor</th>
                  <th className="px-4 py-3 text-center">Pallets / Cajas</th>
                  <th className="px-4 py-3">Fecha Prog.</th>
                  <th className="px-4 py-3 text-center">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map(d => {
                  const hasAlert = d.status === 'Con alerta';
                  return (
                    <tr
                      key={d.id}
                      className="hover:bg-slate-50/80 transition group"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-[#004DB3] text-sm whitespace-nowrap">
                        <span
                          className="hover:underline cursor-pointer"
                          onClick={() => onSelectDispatch(d.id)}
                        >
                          {d.correlativo || 'SIN CORRELATIVO'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-900">
                        <span className="font-bold block text-slate-900">{d.registrationName}</span>
                        <span className="text-[10px] text-slate-500 font-sans">{d.tipoDespacho} • Nave: {d.nave || 'Pendiente'}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-800 font-medium">
                        {formatExporterName(d.exportadora)}
                      </td>
                      <td className="px-4 py-3 text-slate-800">
                        <span className="font-semibold block">{d.empresaTransporte || 'Pendiente'}</span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {d.patenteCamion || ''} {d.nombreConductor ? `(${d.nombreConductor})` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono whitespace-nowrap">
                        <span className="font-bold text-slate-900">{d.palletsCount} plts</span>
                        <span className="text-[10px] text-slate-500 block">{d.totalBoxes} cajas</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 font-medium whitespace-nowrap">
                        {d.fechaProgramada}
                      </td>

                      {/* High-Contrast Traffic Light Status */}
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {d.status === 'Cerrado' || d.status === 'Validado' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-900 border border-emerald-400 shadow-2xs">
                            <span className="w-2 h-2 rounded-full bg-emerald-600" />
                            <span>{d.status.toUpperCase()}</span>
                          </span>
                        ) : d.status === 'En proceso' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-400 shadow-2xs">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                            <span>CARGANDO</span>
                          </span>
                        ) : d.status === 'Con alerta' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black bg-rose-100 text-rose-900 border border-rose-500 shadow-2xs">
                            <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                            <span>ALERTA / ERROR</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                            <span className="w-2 h-2 rounded-full bg-blue-500" />
                            <span>PROGRAMADO</span>
                          </span>
                        )}
                      </td>

                      {/* Quick Action Icons */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectDispatch(d.id)}
                            className="p-1.5 text-[#004DB3] hover:bg-blue-50 rounded-lg transition border border-transparent hover:border-blue-200 cursor-pointer"
                            title="Abrir Flujo de 11 Etapas"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectDispatch(d.id, '03-carga')}
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition border border-transparent hover:border-emerald-200 cursor-pointer"
                            title="Registrar / Escanear Folios en Andén"
                          >
                            <Camera className="w-4 h-4" />
                          </button>
                          {hasAlert && (
                            <button
                              type="button"
                              onClick={() => onSelectDispatch(d.id, '07-validacion-documental')}
                              className="p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition border border-rose-200 cursor-pointer"
                              title="Ver Errores y Alertas"
                            >
                              <AlertTriangle className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectDispatch(d.id, '08-reporte-final')}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg transition border border-transparent hover:border-slate-200 cursor-pointer hidden sm:inline-flex"
                            title="Ver Reporte Oficial"
                          >
                            <FileSpreadsheet className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectDispatch(d.id)}
                            className="px-2.5 py-1 bg-[#1765D1] hover:bg-[#1252B5] text-white rounded-lg text-xs font-bold transition shadow-xs ml-1 cursor-pointer"
                          >
                            Gestionar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
