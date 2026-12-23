/**
 * ZAFIRO 2.0 — SIDEBAR DE NAVEGACIÓN REORGANIZADO
 * Las 4 secciones exactas: OPERACIÓN, DESPACHOS, CONTROL, ADMINISTRACIÓN.
 */

import React from 'react';
import {
  LayoutDashboard,
  Calendar,
  Layers,
  FileText,
  FolderArchive,
  AlertOctagon,
  Sliders,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  MapPin,
  Warehouse,
  QrCode,
  Box,
  BarChart3
} from 'lucide-react';
import { Dispatch, AlertItem, UserAccount, UserRole } from '../../types';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  activeMacroArea?: 'gestion-frio' | 'despacho';
  onChangeMacroArea?: (area: 'gestion-frio' | 'despacho') => void;
  dispatches: Dispatch[];
  alerts: AlertItem[];
  userRole: UserRole;
  currentUser?: UserAccount | null;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activePlantName?: string;
  activePlantCode?: string;
  onOpenOcrFolio?: () => void;
  onOpenOcrInstructivo?: () => void;
  onOpenAdminOcrDiagnostic?: () => void;
}

interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  badge?: string | number;
  badgeColor?: string;
  accentColor?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  activeMacroArea = 'despacho',
  onChangeMacroArea,
  dispatches,
  alerts,
  userRole,
  currentUser,
  isCollapsed,
  onToggleCollapse,
  activePlantName,
  activePlantCode
}) => {
  const activeAlertsCount = alerts.filter(
    a => a.status === 'Pendiente' || a.status === 'En revisión'
  ).length;

  const navSections: NavSection[] = [
    {
      id: 'operacion',
      label: 'OPERACIÓN',
      items: [
        {
          id: 'function-selector',
          label: 'Inicio (3 Funciones)',
          icon: ShieldCheck,
          description: 'Selector principal',
          accentColor: '#1765D1'
        },
        {
          id: 'patio-reception',
          label: 'Patio – Recepción',
          icon: Warehouse,
          description: 'Recepción de contenedores',
          accentColor: '#1765D1'
        },
        {
          id: 'anden-validation',
          label: 'Andén – Validación',
          icon: QrCode,
          description: 'Lectura OCR & temperatura',
          accentColor: '#16B8B0'
        },
        {
          id: 'carga-consolidacion',
          label: 'Carga & Consolidación',
          icon: Box,
          description: 'Estiba 3D y posiciones',
          accentColor: '#7255D9'
        }
      ]
    },
    {
      id: 'despachos-section',
      label: 'DESPACHOS',
      items: [
        {
          id: 'despachos',
          label: 'Despachos (Lista/Cal)',
          icon: Layers,
          description: 'Lista y calendario de planta',
          badge: dispatches.length > 0 ? `${dispatches.length}` : undefined,
          badgeColor: 'bg-[#1B3B5C] text-slate-200 border border-[#2A527A]',
          accentColor: '#1765D1'
        },
        {
          id: 'instructivos',
          label: 'Instructivos de Carga',
          icon: FileText,
          description: 'Órdenes y escaneo OCR',
          accentColor: '#1765D1'
        }
      ]
    },
    {
      id: 'control-section',
      label: 'CONTROL',
      items: [
        {
          id: 'alertas',
          label: 'Alertas & Excepciones',
          icon: AlertOctagon,
          description: 'Discrepancias activas',
          badge: activeAlertsCount > 0 ? activeAlertsCount : undefined,
          badgeColor: 'bg-[#C94343] text-white font-bold',
          accentColor: '#C94343'
        },
        {
          id: 'documentos-reportes',
          label: 'Expedientes & Reportes',
          icon: FolderArchive,
          description: 'Guías y reportes de cierre',
          accentColor: '#1765D1'
        }
      ]
    },
    {
      id: 'administracion',
      label: 'ADMINISTRACIÓN',
      items: [
        {
          id: 'configuracion',
          label: 'Tablas Maestras',
          icon: Sliders,
          description: 'Empresas, plantas y códigos',
          accentColor: '#1765D1'
        }
      ]
    }
  ];

  const handleSelectTab = (tabId: string) => {
    setCurrentTab(tabId);
    if (onChangeMacroArea) {
      onChangeMacroArea('despacho');
    }
  };

  return (
    <aside
      className={`hidden lg:flex bg-white border-r border-[#DCE4ED] text-[#172B3A] transition-all duration-300 ease-in-out shrink-0 flex-col justify-between select-none print:hidden z-30 shadow-xs ${
        isCollapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-4 scrollbar-thin">
        {/* Sidebar Header with Toggle */}
        <div className="flex items-center justify-between px-2 pt-1 pb-2 border-b border-[#DCE4ED]">
          {!isCollapsed && (
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16B8B0] animate-pulse shrink-0" />
              <div className="truncate">
                <span className="text-xs font-black tracking-wide text-[#172B3A] uppercase block truncate">
                  ZAFIRO DESPACHO
                </span>
                <span className="text-[10px] text-[#526577] font-mono block truncate">
                  ERP Logística & Planta
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg bg-[#F3F6FA] hover:bg-slate-100 text-[#526577] hover:text-[#172B3A] transition ml-auto cursor-pointer border border-[#DCE4ED]"
            title={isCollapsed ? 'Expandir menú lateral' : 'Colapsar menú lateral'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* 4 Exact Sections */}
        {navSections.map(section => {
          return (
            <div key={section.id} className="space-y-1">
              {!isCollapsed && (
                <div className="px-3 pt-2 pb-1">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#526577] block">
                    {section.label}
                  </span>
                </div>
              )}

              {section.items.map(item => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                const isTurquesa = item.accentColor === '#16B8B0';
                const activeStyle = isTurquesa
                  ? 'bg-[#E6F8F7] text-[#087F70] border-l-4 border-[#16B8B0] font-bold shadow-2xs'
                  : 'bg-[#EBF3FC] text-[#1765D1] border-l-4 border-[#1765D1] font-bold shadow-2xs';

                return (
                  <button
                    key={item.id}
                    id={`sidebar-nav-${item.id}`}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all group relative cursor-pointer min-h-[40px] ${
                      isActive
                        ? activeStyle
                        : 'text-[#172B3A] hover:text-[#1765D1] hover:bg-[#F3F6FA]'
                    }`}
                  >
                    <div
                      className={`shrink-0 flex items-center justify-center w-7 h-7 rounded-lg transition ${
                        isActive
                          ? isTurquesa ? 'bg-[#16B8B0] text-white shadow-2xs' : 'bg-[#1765D1] text-white shadow-2xs'
                          : 'text-[#1765D1] group-hover:bg-[#EBF3FC]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    {!isCollapsed && (
                      <div className="flex-1 text-left truncate">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate">{item.label}</span>
                          {item.badge !== undefined && (
                            <span
                              className={`ml-1 px-1.5 py-0.5 text-[10px] font-mono font-black rounded-full shrink-0 ${item.badgeColor}`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.description && !isActive && (
                          <p className="text-[10px] text-[#526577] font-normal truncate leading-tight">
                            {item.description}
                          </p>
                        )}
                      </div>
                    )}

                    {isCollapsed && item.badge !== undefined && (
                      <span
                        className={`absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                          item.id === 'alertas' ? 'bg-[#C94343]' : 'bg-[#218653]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-[#DCE4ED] bg-[#F8FAFC]">
        {!isCollapsed ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#218653] shrink-0" />
              <div className="truncate">
                <p className="text-xs font-bold text-[#172B3A] truncate">
                  {activePlantName || 'Planta Curicó'}
                </p>
                <p className="text-[10px] text-[#526577] font-mono">
                  {activePlantCode ? `Planta: ${activePlantCode}` : 'Planta Activa'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-1 text-[10px] text-[#526577] font-mono border-t border-[#DCE4ED]">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#218653] animate-pulse" />
                <span className="font-semibold text-[#172B3A]">ZAFIRO 2026</span>
              </div>
              <span className="text-[#526577]">v2.6</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-1" title={activePlantName}>
            <MapPin className="w-4 h-4 text-[#218653]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#218653] mt-1" />
          </div>
        )}
      </div>
    </aside>
  );
};
