// ============================================================================
// ZAFIRO LOGISTIC & CARGO - ACCORDION CONTEXT SELECTOR & SCOPE FILTER (FASE 3 & 4.1)
// Multi-Client / Multi-Exporter / Multi-Plant / Multi-Season / Multi-Species
// Collapsible Accordion mode for optimized screen vertical real estate
// ============================================================================

import React, { useState } from 'react';
import {
  Building2,
  Layers,
  MapPin,
  Sliders,
  ShieldCheck,
  Calendar,
  Sparkles,
  Sprout,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Check
} from 'lucide-react';
import { Client, Exporter, Plant, UserAccount, SeasonCycle, Species } from '../../types';

interface OrganizationSelectorProps {
  currentUser: UserAccount | null;
  clients: Client[];
  exporters: Exporter[];
  plants: Plant[];
  seasons?: SeasonCycle[];
  speciesList?: Species[];
  selectedClientId: string; // 'ALL' or specific id
  selectedExporterId: string; // 'ALL' or specific id
  selectedPlantId: string; // 'ALL' or specific id
  selectedSeasonId?: string; // 'ALL' or specific id
  selectedSpeciesId?: string; // 'ALL' or specific id
  onSelectClient: (clientId: string) => void;
  onSelectExporter: (exporterId: string) => void;
  onSelectPlant: (plantId: string) => void;
  onSelectSeason?: (seasonId: string) => void;
  onSelectSpecies?: (speciesId: string) => void;
  compact?: boolean;
}

export const OrganizationSelector: React.FC<OrganizationSelectorProps> = ({
  currentUser,
  clients,
  exporters,
  plants,
  seasons = [],
  speciesList = [],
  selectedClientId,
  selectedExporterId,
  selectedPlantId,
  selectedSeasonId = 'ALL',
  selectedSpeciesId = 'ALL',
  onSelectClient,
  onSelectExporter,
  onSelectPlant,
  onSelectSeason,
  onSelectSpecies
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const isAdmin = currentUser?.role === 'ADMIN';
  const isCliente = currentUser?.role === 'CLIENTE';
  const isPrestador = currentUser?.role === 'PRESTADOR';

  // Available clients based on role
  const availableClients = clients.filter(c => {
    if (!c) return false;
    if (isAdmin) return true;
    if (isCliente) return !currentUser?.clientId || c.id === currentUser?.clientId;
    return true;
  });

  // Filter exporters according to selected client and user permissions
  const availableExporters = exporters.filter(e => {
    if (!e) return false;
    if (selectedClientId !== 'ALL' && e?.clientId && e.clientId !== selectedClientId) return false;
    if (isCliente && currentUser?.exporterId) return e.id === currentUser.exporterId;
    return true;
  });

  // Filter plants according to selected exporter / client and user permissions
  const availablePlants = plants.filter(p => {
    if (!p) return false;
    if (selectedClientId !== 'ALL' && p?.clientId && p.clientId !== selectedClientId) return false;
    if (selectedExporterId !== 'ALL' && p.exporterId !== selectedExporterId) return false;
    if (currentUser?.authorizedPlantIds && currentUser.authorizedPlantIds.length > 0) {
      return currentUser.authorizedPlantIds.includes(p.id);
    }
    if (isCliente && currentUser?.plantId) return p.id === currentUser.plantId;
    return true;
  });

  const activePlantObj = plants.find(p => p.id === selectedPlantId);
  const activeExporterObj = exporters.find(e => e.id === selectedExporterId);
  const activeClientObj = clients.find(c => c.id === selectedClientId);
  const activeSeasonObj = seasons.find(s => s.id === selectedSeasonId);
  const activeSpeciesObj = speciesList.find(s => s.id === selectedSpeciesId);

  const hasSpecificFilter =
    selectedClientId !== 'ALL' ||
    selectedExporterId !== 'ALL' ||
    selectedPlantId !== 'ALL' ||
    selectedSeasonId !== 'ALL' ||
    selectedSpeciesId !== 'ALL';

  return (
    <div
      id="organization-selector-bar"
      className="bg-[#002454] border-b border-[#003882] px-3 sm:px-4 py-1.5 text-white text-xs print:hidden shadow-xs transition-all"
    >
      <div className="max-w-7xl mx-auto">
        {/* COMPACT ACCORDION BAR (Height ~32px) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Collapsed Summary Pills */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="flex items-center gap-1.5 text-[11px] font-bold text-blue-200 hover:text-white bg-[#001738] hover:bg-[#001c44] px-2.5 py-1 rounded-lg border border-blue-800/60 transition cursor-pointer"
              title={isExpanded ? 'Ocultar panel de contexto' : 'Expandir panel de contexto operativo'}
            >
              <Sliders className="w-3.5 h-3.5 text-[#00A6FF]" />
              <span>Contexto Operativo</span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-blue-300" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-blue-300" />
              )}
            </button>

            {/* Active Summary Pills (visible even when collapsed) */}
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="bg-[#001a40] px-2 py-0.5 rounded border border-blue-900/60 text-blue-100 font-medium">
                <strong className="text-blue-300 font-semibold">Cliente:</strong>{' '}
                {selectedClientId === 'ALL' ? 'Todos' : activeClientObj?.name || 'Cliente'}
              </span>

              <span className="bg-[#001a40] px-2 py-0.5 rounded border border-blue-900/60 text-blue-100 font-medium hidden md:inline">
                <strong className="text-blue-300 font-semibold">Planta:</strong>{' '}
                {selectedPlantId === 'ALL' ? 'Todas' : activePlantObj?.name || 'Planta'}
              </span>

              {activeSeasonObj && (
                <span className="bg-[#001a40] px-2 py-0.5 rounded border border-amber-500/30 text-amber-200 font-medium hidden sm:inline">
                  <strong className="text-amber-400 font-semibold">Temp:</strong>{' '}
                  {selectedSeasonId === 'ALL' ? 'Todas' : activeSeasonObj.seasonCode}
                </span>
              )}

              {activeSpeciesObj && (
                <span className="bg-[#001a40] px-2 py-0.5 rounded border border-emerald-500/30 text-emerald-200 font-medium hidden lg:inline">
                  <strong className="text-emerald-400 font-semibold">Esp:</strong>{' '}
                  {selectedSpeciesId === 'ALL' ? 'Todas' : activeSpeciesObj.name}
                </span>
              )}
            </div>
          </div>

          {/* Right: Status Badges and Quick Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {activePlantObj && activePlantObj.id !== 'ALL' && activePlantObj.code && (
              <span
                id="badge-plant-csg"
                className="px-2 py-0.5 rounded bg-[#00A6FF]/20 border border-[#00A6FF]/40 text-[#00A6FF] font-mono font-bold text-[10px]"
                title="Código SAG de Planta / CSG"
              >
                SAG: {activePlantObj.code}
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-[11px] font-semibold text-blue-300 hover:text-white underline decoration-blue-400/50 cursor-pointer ml-1"
            >
              {isExpanded ? 'Contraer' : 'Cambiar filtros'}
            </button>
          </div>
        </div>

        {/* EXPANDED ACCORDION PANEL: Dropdown Selectors */}
        {isExpanded && (
          <div className="mt-3 pt-3 border-t border-blue-900/80 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {/* 1. Cliente Selector */}
              <div className="flex flex-col gap-1 bg-[#001c44] p-2 rounded-xl border border-blue-900/60 shadow-xs">
                <label className="text-blue-300 font-bold text-[10px] uppercase flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-[#00A6FF]" />
                  <span>Cliente</span>
                </label>
                {isAdmin ? (
                  <select
                    id="select-org-client"
                    value={selectedClientId}
                    onChange={e => onSelectClient(e.target.value)}
                    className="bg-[#001433] text-white font-bold text-xs p-1.5 rounded-lg border border-blue-800/80 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">Todos los Clientes</option>
                    {availableClients.map(c => (
                      <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-bold text-white text-xs p-1 truncate">
                    {activeClientObj?.name || currentUser?.empresa || 'Frutas del Valle'}
                  </span>
                )}
              </div>

              {/* 2. Exportadora Selector */}
              <div className="flex flex-col gap-1 bg-[#001c44] p-2 rounded-xl border border-blue-900/60 shadow-xs">
                <label className="text-blue-300 font-bold text-[10px] uppercase flex items-center gap-1">
                  <Layers className="w-3 h-3 text-[#00A6FF]" />
                  <span>Exportadora</span>
                </label>
                {isAdmin || (!currentUser?.exporterId && availableExporters.length > 1) ? (
                  <select
                    id="select-org-exporter"
                    value={selectedExporterId}
                    onChange={e => onSelectExporter(e.target.value)}
                    className="bg-[#001433] text-white font-bold text-xs p-1.5 rounded-lg border border-blue-800/80 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">Todas las Exportadoras</option>
                    {availableExporters.map(e => (
                      <option key={e.id} value={e.id} className="bg-slate-900 text-white">
                        {e.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-bold text-white text-xs p-1 truncate">
                    {activeExporterObj?.name || 'San Francisco S.A.'}
                  </span>
                )}
              </div>

              {/* 3. Planta Selector */}
              <div className="flex flex-col gap-1 bg-[#001c44] p-2 rounded-xl border border-blue-900/60 shadow-xs">
                <label className="text-emerald-300 font-bold text-[10px] uppercase flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#6DB300]" />
                  <span>Planta</span>
                </label>
                {isAdmin || availablePlants.length > 1 ? (
                  <select
                    id="select-org-plant"
                    value={selectedPlantId}
                    onChange={e => onSelectPlant(e.target.value)}
                    className="bg-[#001433] text-white font-bold text-xs p-1.5 rounded-lg border border-blue-800/80 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">Todas las Plantas</option>
                    {availablePlants.map(p => (
                      <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                        {p.name} {p.code ? `(${p.code})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-bold text-white text-xs p-1 truncate">
                    {activePlantObj?.name || 'Planta Curicó'}
                  </span>
                )}
              </div>

              {/* 4. Temporada Selector */}
              {seasons.length > 0 && onSelectSeason && (
                <div className="flex flex-col gap-1 bg-[#001c44] p-2 rounded-xl border border-amber-500/30 shadow-xs">
                  <label className="text-amber-300 font-bold text-[10px] uppercase flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-amber-400" />
                    <span>Temporada</span>
                  </label>
                  <select
                    id="select-org-season"
                    value={selectedSeasonId}
                    onChange={e => onSelectSeason(e.target.value)}
                    className="bg-[#001433] text-amber-200 font-bold text-xs p-1.5 rounded-lg border border-amber-500/40 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">Todas las Temporadas</option>
                    {seasons.map(s => (
                      <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                        {s.seasonCode} {s.status === 'ACTIVA' ? '● Activa' : `(${s.status})`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 5. Especie Selector */}
              {speciesList.length > 0 && onSelectSpecies && (
                <div className="flex flex-col gap-1 bg-[#001c44] p-2 rounded-xl border border-emerald-500/30 shadow-xs">
                  <label className="text-emerald-300 font-bold text-[10px] uppercase flex items-center gap-1">
                    <Sprout className="w-3 h-3 text-emerald-400" />
                    <span>Especie</span>
                  </label>
                  <select
                    id="select-org-species"
                    value={selectedSpeciesId}
                    onChange={e => onSelectSpecies(e.target.value)}
                    className="bg-[#001433] text-emerald-200 font-bold text-xs p-1.5 rounded-lg border border-emerald-500/40 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">Todas las Especies</option>
                    {speciesList.map(sp => (
                      <option key={sp.id} value={sp.id} className="bg-slate-900 text-white">
                        {sp.name} ({sp.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="px-3 py-1 bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-xs rounded-lg transition flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Aplicar y Contraer</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
