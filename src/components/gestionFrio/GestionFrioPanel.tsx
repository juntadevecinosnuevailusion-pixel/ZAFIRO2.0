import React, { useState, useEffect } from 'react';
import {
  ThermometerSnowflake,
  Wind,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowRight,
  TrendingDown,
  Warehouse,
  Flame,
  ShieldCheck,
  RefreshCw,
  Search,
  ChevronRight,
  Sparkles,
  Clock,
  Package
} from 'lucide-react';
import { ProductivePallet, GestionFrioSummary, PrecoolTunnelSession } from '../../types/GestionFrio';
import { productivePalletRepository, precoolRepository, palletValidationRepository } from '../../repositories';

interface GestionFrioPanelProps {
  clientId?: string;
  plantId?: string;
  seasonId?: string;
  onNavigateSubTab: (tab: 'validacion' | 'objetados' | 'precool' | 'existencia' | 'historial') => void;
  onSelectFolio?: (folio: string) => void;
}

export const GestionFrioPanel: React.FC<GestionFrioPanelProps> = ({
  clientId,
  plantId,
  seasonId,
  onNavigateSubTab,
  onSelectFolio
}) => {
  const [summary, setSummary] = useState<GestionFrioSummary | null>(null);
  const [recentPallets, setRecentPallets] = useState<ProductivePallet[]>([]);
  const [activeTunnels, setActiveTunnels] = useState<PrecoolTunnelSession[]>([]);
  const [blockedCount, setBlockedCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const sum = await productivePalletRepository.getSummary(plantId, clientId);
      const pallets = await productivePalletRepository.getAll({ plantId, clientId, seasonId });
      const tunnels = await precoolRepository.getActiveSessions(plantId);

      const blocked = pallets.filter(p =>
        p.status === 'BLOQUEADO' ||
        p.esObservado === true ||
        p.estadoValidacion === 'RECHAZADO' ||
        p.estadoValidacion === 'CONDICIONAL'
      );

      setSummary(sum);
      setRecentPallets(pallets.slice(0, 8));
      setActiveTunnels(tunnels);
      setBlockedCount(blocked.length);
    } catch (e) {
      console.error('Error loading Gestion de Frio panel data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [clientId, plantId, seasonId]);

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      {/* Top Banner / Headline */}
      <div className="bg-[#102B46] border border-[#0B1E32] rounded-2xl p-5 sm:p-6 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-[#16B8B0]/20 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#0B1E32] border border-[#16B8B0]/50 text-[#16B8B0] text-xs font-mono font-bold">
              <ThermometerSnowflake className="w-3.5 h-3.5 text-[#16B8B0]" />
              <span>ZAFIRO GESTIÓN DE FRÍO • FRIGORÍFICO CENTRAL</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Control Operacional de Frío & Trazabilidad
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl font-medium">
              Monitoreo integral de recepción, túneles de pre-frío forzado, validación de fruta y conservación en cámaras frigoríficas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="px-3.5 py-2.5 rounded-xl bg-[#1765D1] hover:bg-[#1252B5] text-xs font-bold text-white transition flex items-center gap-1.5 cursor-pointer shadow-xs min-h-[40px]"
            >
              <RefreshCw className="w-3.5 h-3.5 text-white" />
              <span>Actualizar</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSubTab('objetados')}
              className="px-3.5 py-2.5 rounded-xl bg-[#C94343] hover:bg-[#A83232] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs min-h-[40px]"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-white" />
              <span>Pallets Objetados ({blockedCount})</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSubTab('validacion')}
              className="px-4 py-2.5 rounded-xl bg-[#16B8B0] hover:bg-[#0E9F98] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs min-h-[40px]"
            >
              <ShieldCheck className="w-4 h-4 text-white" />
              <span>Validar Pallets</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid (5-column responsive) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* KPI 1: Total Pallets en Frigorífico */}
        <div
          onClick={() => onNavigateSubTab('existencia')}
          className="bg-white p-4 rounded-2xl border border-[#CBD5E1] shadow-xs hover:border-[#1765D1] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-[#526577] mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">En Frigorífico</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#1765D1] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Warehouse className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#102B46] font-mono">
            {summary?.totalPalletsEnPlanta ?? '...'}
          </div>
          <div className="mt-1 flex items-center text-[11px] text-[#526577] font-medium">
            <span>{summary?.palletsEnCamara ?? 0} en cámaras de guarda</span>
          </div>
        </div>

        {/* KPI 2: En Pre-Frío Activo */}
        <div
          onClick={() => onNavigateSubTab('precool')}
          className="bg-white p-4 rounded-2xl border border-[#CBD5E1] shadow-xs hover:border-[#16B8B0] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-[#526577] mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">Túneles Pre-Frío</span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-[#16B8B0] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Wind className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#16B8B0] font-mono">
            {summary?.palletsEnPrefrio ?? 0} <span className="text-sm font-medium text-[#526577]">pallets</span>
          </div>
          <div className="mt-1 flex items-center text-[11px] text-[#16B8B0] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16B8B0] animate-pulse mr-1" />
            <span>{summary?.tunelesActivos ?? 0} túnel(es) en operación</span>
          </div>
        </div>

        {/* KPI 3: Pendientes de Validación */}
        <div
          onClick={() => onNavigateSubTab('validacion')}
          className="bg-white p-4 rounded-2xl border border-[#CBD5E1] shadow-xs hover:border-[#D88722] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-[#526577] mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">Control Calidad</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-[#D88722] flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#D88722] font-mono">
            {summary?.palletsPendientesValidacion ?? 0}
          </div>
          <div className="mt-1 flex items-center text-[11px] text-[#D88722] font-semibold">
            <span>Muestreo físico en andén</span>
          </div>
        </div>

        {/* KPI 4: Pallets Objetados / Bloqueados */}
        <div
          onClick={() => onNavigateSubTab('objetados')}
          className="bg-white p-4 rounded-2xl border border-rose-300 shadow-xs hover:border-[#C94343] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-[#526577] mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-[#C94343]">Objetados</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-[#C94343] flex items-center justify-center group-hover:scale-110 transition-transform">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#C94343] font-mono">
            {blockedCount}
          </div>
          <div className="mt-1 flex items-center text-[11px] text-[#C94343] font-semibold">
            <span>Retenidos / Reinspección</span>
          </div>
        </div>

        {/* KPI 5: Validados Listos para Despacho */}
        <div
          onClick={() => onNavigateSubTab('existencia')}
          className="bg-white p-4 rounded-2xl border border-[#CBD5E1] shadow-xs hover:border-[#218653] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-[#526577] mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono">Listos Despacho</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#218653] flex items-center justify-center group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#218653] font-mono">
            {summary?.palletsValidadosDisponibles ?? 0}
          </div>
          <div className="mt-1 flex items-center text-[11px] text-[#218653] font-semibold">
            <span>Temp ≤ 1.5°C & Aprobados</span>
          </div>
        </div>
      </div>


      {/* Two Column Operational Snapshot: Active Precool Tunnels & Recent Pallets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left (1 Col): Túneles de Pre-Frío en Proceso */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-100 text-cyan-800 flex items-center justify-center">
                <Wind className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Túneles de Pre-Frío
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSubTab('precool')}
              className="text-xs font-bold text-cyan-700 hover:text-cyan-800 flex items-center gap-1 cursor-pointer"
            >
              <span>Ver todos</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {activeTunnels.map(tun => (
              <div
                key={tun.id}
                className="p-3.5 rounded-xl border border-cyan-100 bg-cyan-50/50 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">{tun.tunelNombre}</span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-600 text-white font-mono animate-pulse">
                    EN PROCESO
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-[10px] text-slate-500 block">Temp. Actual</span>
                    <strong className="text-cyan-700 text-sm">{tun.temperaturaActualPromedio.toFixed(1)} °C</strong>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200/80">
                    <span className="text-[10px] text-slate-500 block">SetPoint</span>
                    <strong className="text-slate-800 text-sm">{tun.temperaturaObjetivo.toFixed(1)} °C</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                  <span>Carga: {tun.cantidadPallets} pallets</span>
                  <span className="text-slate-500">{tun.operadorResponsable}</span>
                </div>
              </div>
            ))}

            {activeTunnels.length === 0 && (
              <div className="text-center py-8 text-slate-400 text-xs italic">
                No hay sesiones de túnel en proceso actualmente.
              </div>
            )}
          </div>
        </div>

        {/* Right (2 Cols): Pallets Productivos Recientes en Frío */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Pallets en Frigorífico (Últimos Movimientos)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSubTab('existencia')}
              className="text-xs font-bold text-blue-700 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
            >
              <span>Ver inventario completo</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-mono">
                <tr>
                  <th className="p-2.5">Folio</th>
                  <th className="p-2.5">Variedad / Calibre</th>
                  <th className="p-2.5">Exportadora</th>
                  <th className="p-2.5 text-center">Cajas</th>
                  <th className="p-2.5 text-center">Temp.</th>
                  <th className="p-2.5">Ubicación</th>
                  <th className="p-2.5 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentPallets.map(p => (
                  <tr
                    key={p.id}
                    onClick={() => onSelectFolio && onSelectFolio(p.folio)}
                    className="hover:bg-blue-50/50 cursor-pointer transition"
                  >
                    <td className="p-2.5 font-mono font-bold text-blue-900">{p.folio}</td>
                    <td className="p-2.5">
                      <span className="font-semibold text-slate-900">{p.varietyName}</span>
                      <span className="text-[10px] text-slate-500 block font-mono">{p.calibre} • {p.categoria}</span>
                    </td>
                    <td className="p-2.5 font-medium text-slate-800">
                      {p.exporterId || 'Blossom'}
                    </td>
                    <td className="p-2.5 text-center font-mono font-bold">{p.cajas}</td>
                    <td className="p-2.5 text-center font-mono">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          p.temperaturaActual <= 1.5
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.temperaturaActual <= 3.0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {p.temperaturaActual.toFixed(1)}°C
                      </span>
                    </td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-600">
                      {p.camaraNombre || p.posicionCamara || 'Andén'}
                    </td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                          p.status === 'VALIDADO'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : p.status === 'EN_PREFRIO'
                            ? 'bg-cyan-100 text-cyan-800 border border-cyan-300'
                            : p.status === 'RESERVADO_DESPACHO'
                            ? 'bg-blue-100 text-blue-800 border border-blue-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
