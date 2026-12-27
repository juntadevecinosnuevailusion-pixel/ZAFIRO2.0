import React from 'react';
import {
  LayoutDashboard,
  Calendar,
  Layers,
  FileText,
  FolderArchive,
  AlertOctagon,
  Tablet,
  Sliders,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Building2,
  MapPin,
  Truck,
  Camera,
  Sparkles
} from 'lucide-react';
import { Dispatch, AlertItem, UserAccount } from '../../types';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  dispatches: Dispatch[];
  alerts: AlertItem[];
  userRole: 'CLIENTE' | 'PRESTADOR' | 'ADMIN';
  currentUser?: UserAccount | null;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activePlantName?: string;
  activePlantCode?: string;
  onOpenOcrFolio?: () => void;
  onOpenOcrInstructivo?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  dispatches,
  alerts,
  userRole,
  currentUser,
  isCollapsed,
  onToggleCollapse,
  activePlantName,
  activePlantCode,
  onOpenOcrFolio,
  onOpenOcrInstructivo
}) => {
  const activeAlertsCount = alerts.filter(
    a => a.status === 'Pendiente' || a.status === 'En revisión'
  ).length;

  const inProcessCount = dispatches.filter(d => d.status === 'En proceso').length;

  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      description: 'Métricas y faenas'
    },
    {
      id: 'terreno',
      label: 'Modo Terreno Andén',
      icon: Tablet,
      description: 'Operación táctil en andén',
      highlight: true,
      badge: inProcessCount > 0 ? `${inProcessCount} activo${inProcessCount > 1 ? 's' : ''}` : undefined,
      badgeColor: 'bg-emerald-600 text-white'
    },
    {
      id: 'despachos',
      label: 'Control Despachos',
      icon: Layers,
      description: 'Gestión de cargas',
      badge: dispatches.length > 0 ? `${dispatches.length}` : undefined,
      badgeColor: 'bg-slate-200 text-slate-700'
    },
    {
      id: 'calendario',
      label: userRole === 'PRESTADOR' ? 'Calendario Semanal' : 'Semana Juliana',
      icon: Calendar,
      description: 'Planificación temporal'
    },
    {
      id: 'instructivos',
      label: 'Instructivos',
      icon: FileText,
      description: 'Órdenes de embarque'
    },
    {
      id: 'reportes',
      label: 'Reportes Operacionales',
      icon: FileText,
      description: 'Informes de cierre'
    },
    {
      id: 'documentos',
      label: 'Expedientes & Carpetas',
      icon: FolderArchive,
      description: 'Documentación SAG y naviera'
    },
    {
      id: 'alertas',
      label: 'Errores y Alertas',
      icon: AlertOctagon,
      description: 'Discrepancias activas',
      badge: activeAlertsCount > 0 ? activeAlertsCount : undefined,
      badgeColor: 'bg-[#C80D26] text-white'
    }
  ];

  return (
    <aside
      className={`hidden lg:flex bg-slate-900 border-r border-slate-800 text-slate-200 transition-all duration-300 ease-in-out shrink-0 flex-col justify-between select-none print:hidden z-30 ${
        isCollapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Navigation List */}
      <div className="p-3 space-y-4">
        {/* Sidebar Header with Toggle */}
        <div className="flex items-center justify-between px-2 pt-2 pb-1 border-b border-slate-800">
          {!isCollapsed && (
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 font-mono">
                Menú Operacional
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition ml-auto cursor-pointer"
            title={isCollapsed ? 'Expandir menú lateral' : 'Colapsar menú lateral'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Menu Items */}
        <nav className="space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <button
                key={item.id}
                id={`sidebar-nav-${item.id}`}
                type="button"
                onClick={() => setCurrentTab(item.id)}
                title={isCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all group relative cursor-pointer ${
                  isActive
                    ? 'bg-[#004DB3] text-white shadow-md font-bold'
                    : item.highlight
                    ? 'bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60 border border-emerald-500/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <div
                  className={`shrink-0 flex items-center justify-center w-8 h-8 rounded-lg transition ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : item.highlight
                      ? 'bg-emerald-500/20 text-emerald-300 group-hover:bg-emerald-500/30'
                      : 'text-slate-400 group-hover:text-white group-hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>

                {!isCollapsed && (
                  <div className="flex-1 text-left truncate">
                    <div className="flex items-center justify-between">
                      <span className="truncate">{item.label}</span>
                      {item.badge !== undefined && (
                        <span
                          className={`ml-2 px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full shrink-0 ${item.badgeColor}`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.description && !isActive && (
                      <p className="text-[10px] text-slate-400 font-normal truncate">
                        {item.description}
                      </p>
                    )}
                  </div>
                )}

                {/* Floating badge tooltip when collapsed */}
                {isCollapsed && item.badge !== undefined && (
                  <span
                    className={`absolute top-1 right-1 w-2.5 h-2.5 rounded-full ring-2 ring-slate-900 ${
                      item.id === 'alertas' ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                )}
              </button>
            );
          })}

          {/* Quick OCR Functions (1. Escanear Folio & 2. Escanear Instructivo) */}
          <div className="pt-2 mt-2 border-t border-slate-800 space-y-1">
            {!isCollapsed && (
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 px-3 block">
                OCR en Terreno
              </span>
            )}
            {onOpenOcrFolio && (
              <button
                id="sidebar-btn-ocr-folio"
                type="button"
                onClick={onOpenOcrFolio}
                title={isCollapsed ? 'Escanear Folio' : undefined}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-blue-200 hover:text-white bg-blue-950/40 hover:bg-blue-900/60 border border-blue-500/30 transition group cursor-pointer"
              >
                <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded-lg bg-blue-500/20 text-[#00A6FF]">
                  <Camera className="w-4 h-4" />
                </div>
                {!isCollapsed && (
                  <div className="flex-1 text-left truncate">
                    <span className="font-bold text-white block truncate">Escanear Folio</span>
                    <span className="text-[10px] text-blue-300 font-normal block truncate">Cámara & tarjas</span>
                  </div>
                )}
              </button>
            )}

            {onOpenOcrInstructivo && (
              <button
                id="sidebar-btn-ocr-instructivo"
                type="button"
                onClick={onOpenOcrInstructivo}
                title={isCollapsed ? 'Escanear Instructivo' : undefined}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-200 hover:text-white bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/30 transition group cursor-pointer"
              >
                <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400">
                  <FileText className="w-4 h-4" />
                </div>
                {!isCollapsed && (
                  <div className="flex-1 text-left truncate">
                    <span className="font-bold text-white block truncate">Escanear Instructivo</span>
                    <span className="text-[10px] text-emerald-300 font-normal block truncate">Documento & OCR</span>
                  </div>
                )}
              </button>
            )}
          </div>

          {/* Admin Panel Item (visible to Admin) */}
          {userRole === 'ADMIN' && (
            <div className="pt-2 mt-2 border-t border-slate-800">
              <button
                id="sidebar-nav-configuracion"
                type="button"
                onClick={() => setCurrentTab('configuracion')}
                title={isCollapsed ? 'Panel de Administración' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all group cursor-pointer ${
                  currentTab === 'configuracion'
                    ? 'bg-purple-600 text-white shadow-md font-bold'
                    : 'text-purple-300 hover:text-white hover:bg-purple-950/40 border border-purple-500/30'
                }`}
              >
                <div
                  className={`shrink-0 flex items-center justify-center w-8 h-8 rounded-lg ${
                    currentTab === 'configuracion' ? 'bg-white/20' : 'bg-purple-500/20'
                  }`}
                >
                  <Sliders className="w-4 h-4 text-purple-300" />
                </div>
                {!isCollapsed && (
                  <div className="flex-1 text-left truncate">
                    <span className="truncate">Panel Admin</span>
                    <p className="text-[10px] text-purple-400 font-normal truncate">
                      Usuarios y portadas
                    </p>
                  </div>
                )}
              </button>
            </div>
          )}
        </nav>
      </div>

      {/* Sidebar Footer: Plant & Status indicator */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/50">
        {!isCollapsed ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <div className="truncate">
                <p className="text-xs font-bold text-white truncate">
                  {activePlantName || 'Planta Curicó'}
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  {activePlantCode ? `SAG: ${activePlantCode}` : 'CSG Activo'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 pt-1 text-[10px] text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>ZAFIRO 2.0 · Offline Ready</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-1" title={activePlantName}>
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1" />
          </div>
        )}
      </div>
    </aside>
  );
};
