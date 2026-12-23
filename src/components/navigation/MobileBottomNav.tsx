import React, { useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  Tablet,
  AlertOctagon,
  MoreHorizontal,
  FileText,
  Calendar,
  FolderArchive,
  Sliders,
  X,
  User,
  LogOut,
  ChevronRight,
  ThermometerSnowflake,
  Wind,
  CheckCircle2,
  GitBranch,
  Warehouse,
  History,
  Truck
} from 'lucide-react';
import { Dispatch, AlertItem, UserAccount } from '../../types';

interface MobileBottomNavProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  activeMacroArea?: 'gestion-frio' | 'despacho';
  onChangeMacroArea?: (area: 'gestion-frio' | 'despacho') => void;
  dispatches: Dispatch[];
  alerts: AlertItem[];
  currentUser?: UserAccount | null;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  onLogout?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentTab,
  setCurrentTab,
  activeMacroArea = 'gestion-frio',
  onChangeMacroArea,
  dispatches,
  alerts,
  currentUser,
  onOpenProfile,
  onOpenSettings,
  onLogout
}) => {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const activeAlertsCount = alerts.filter(
    a => a.status === 'Pendiente' || a.status === 'En revisión'
  ).length;

  const inProcessCount = dispatches.filter(d => d.status === 'En proceso').length;

  interface MobileTabItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    badgeActive?: boolean;
    badgeAlert?: boolean;
  }

  const despachoMainTabs: MobileTabItem[] = [
    {
      id: 'dashboard',
      label: 'Inicio',
      icon: LayoutDashboard
    },
    {
      id: 'despachos',
      label: 'Despachos',
      icon: Layers,
      badge: dispatches.length > 0 ? String(dispatches.length) : undefined
    },
    {
      id: 'terreno',
      label: 'Andén',
      icon: Tablet,
      badge: inProcessCount > 0 ? String(inProcessCount) : undefined,
      badgeActive: true
    },
    {
      id: 'alertas',
      label: 'Alertas',
      icon: AlertOctagon,
      badge: activeAlertsCount > 0 ? String(activeAlertsCount) : undefined,
      badgeAlert: true
    }
  ];

  const mainTabs = despachoMainTabs;

  const handleSelectTab = (tabId: string) => {
    setCurrentTab(tabId);
    setIsMoreMenuOpen(false);
  };

  const moreItems = [
    {
      id: 'instructivos',
      label: 'Instructivos de Embarque',
      desc: 'Subida OCR y conciliación',
      icon: FileText
    },
    {
      id: 'documentos',
      label: 'Expedientes y Guías',
      desc: 'Guías y transporte',
      icon: FolderArchive
    },
    {
      id: 'configuracion',
      label: 'Tablas Maestras y Config',
      desc: 'Embalajes, contactos y empresa',
      icon: Sliders
    }
  ];

  const activeColor = '#1765D1';
  const activeBgClass = 'bg-[#1765D1]';
  const activeTextClass = 'text-[#1765D1]';

  return (
    <>
      {/* Drawer / Sheet modal for "Más" options */}
      {isMoreMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end lg:hidden animate-fade-in"
          onClick={() => setIsMoreMenuOpen(false)}
        >
          <div
            className="bg-white rounded-t-3xl border-t border-[#E2E8F0] p-4 max-h-[82vh] overflow-y-auto space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200"
            onClick={e => e.stopPropagation()}
          >
            {/* Handle & Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#102B46] text-white flex items-center justify-center font-black text-sm shadow-xs">
                  Z
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#172B3A]">Módulos Operacionales</h3>
                  <p className="text-[11px] text-[#526577] font-medium">ZAFIRO Industrial ERP</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMoreMenuOpen(false)}
                className="w-9 h-9 rounded-full bg-[#F2F5F9] border border-[#CBD5E1] flex items-center justify-center text-[#172B3A] hover:bg-[#E2E8F0] transition cursor-pointer"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* User Profile summary if logged in */}
            {currentUser && (
              <div className="p-3 bg-[#F2F5F9] rounded-2xl border border-[#CBD5E1] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#102B46] text-white flex items-center justify-center font-black text-sm shadow-xs">
                    {currentUser.nombreCompleto.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#172B3A] truncate">{currentUser.nombreCompleto}</p>
                    <p className="text-[10px] font-mono font-bold text-[#526577] uppercase">{currentUser.role}</p>
                  </div>
                </div>
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenProfile();
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-[#1765D1] bg-white border border-[#CBD5E1] rounded-lg shadow-2xs hover:bg-[#F2F5F9] cursor-pointer"
                  >
                    Perfil
                  </button>
                )}
              </div>
            )}

            {/* Quick Macro-Area Switcher inside Drawer */}
            <div className="p-3.5 bg-[#F2F5F9] rounded-2xl border border-[#CBD5E1] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl text-white shadow-xs ${activeMacroArea === 'gestion-frio' ? 'bg-[#16B8B0]' : 'bg-[#1765D1]'}`}>
                  {activeMacroArea === 'gestion-frio' ? (
                    <ThermometerSnowflake className="w-4 h-4" />
                  ) : (
                    <Truck className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-black text-[#172B3A]">
                    {activeMacroArea === 'gestion-frio' ? 'Gestión de Frío' : 'Despacho'}
                  </p>
                  <p className="text-[10px] text-[#526577] font-medium">
                    {activeMacroArea === 'gestion-frio' ? 'Cámaras, pre-frío y stock' : 'Contenedores y 12 etapas'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextArea = activeMacroArea === 'gestion-frio' ? 'despacho' : 'gestion-frio';
                  onChangeMacroArea?.(nextArea);
                  setCurrentTab(nextArea === 'gestion-frio' ? 'gf-panel' : 'dashboard');
                  setIsMoreMenuOpen(false);
                }}
                className={`px-3 py-2 text-xs font-bold text-white rounded-xl shadow-xs transition cursor-pointer min-h-[38px] ${
                  activeMacroArea === 'gestion-frio'
                    ? 'bg-[#1765D1] hover:bg-[#124EA6]'
                    : 'bg-[#16B8B0] hover:bg-[#11958E]'
                }`}
              >
                {activeMacroArea === 'gestion-frio' ? 'Ir a Despacho' : 'Ir a Frío'}
              </button>
            </div>

            {/* List of more navigation tabs */}
            <div className="space-y-1.5">
              {moreItems.map(item => {
                const Icon = item.icon;
                const isSelected = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl text-left transition min-h-[48px] cursor-pointer ${
                      isSelected
                        ? `${activeBgClass} text-white font-bold shadow-xs`
                        : 'bg-white hover:bg-[#F3F6F9] text-[#172B3A] border border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : activeMacroArea === 'gestion-frio'
                            ? 'bg-teal-50 text-[#16B8B0]'
                            : 'bg-blue-50 text-[#1765D1]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-[#172B3A]'}`}>
                          {item.label}
                        </p>
                        <p className={`text-[10px] ${isSelected ? 'text-white/80' : 'text-[#526577]'}`}>
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-[#526577]'}`} />
                  </button>
                );
              })}
            </div>

            {/* Quick Master Settings & Logout */}
            <div className="pt-2 border-t border-[#E2E8F0] grid grid-cols-2 gap-2">
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#172B3A] flex items-center justify-center gap-2 hover:bg-[#F3F6F9] min-h-[44px] cursor-pointer"
                >
                  <Sliders className="w-4 h-4 text-[#526577]" />
                  <span>Ajustes</span>
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreMenuOpen(false);
                    onLogout();
                  }}
                  className="py-2.5 px-3 rounded-xl border border-[#C94343]/30 bg-rose-50 text-xs font-bold text-[#C94343] flex items-center justify-center gap-2 hover:bg-rose-100 min-h-[44px] cursor-pointer"
                >
                  <LogOut className="w-4 h-4 text-[#C94343]" />
                  <span>Salir</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Bar on Mobile */}
      <nav
        aria-label="Navegación Móvil Principal"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#CBD5E1] shadow-lg lg:hidden select-none safe-area-pb"
      >
        <div className="grid grid-cols-5 h-[60px] max-w-lg mx-auto px-1">
          {mainTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                id={`mobile-tab-${tab.id}`}
                onClick={() => setCurrentTab(tab.id)}
                className={`flex flex-col items-center justify-center py-1 transition relative min-w-0 min-h-[48px] cursor-pointer ${
                  isActive ? `${activeTextClass} font-black` : 'text-[#526577] hover:text-[#172B3A]'
                }`}
              >
                {/* Active indicator bar */}
                {isActive && (
                  <span
                    className="absolute top-0 w-8 h-1 rounded-full"
                    style={{ backgroundColor: activeColor }}
                  />
                )}

                <div className="relative" style={{ color: isActive ? activeColor : undefined }}>
                  <Icon
                    className="w-5 h-5"
                  />
                  {tab.badge && (
                    <span
                      className={`absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono font-black flex items-center justify-center text-white ${
                        tab.badgeAlert
                          ? 'bg-[#C94343] animate-pulse'
                          : tab.badgeActive
                          ? 'bg-[#218653]'
                          : activeBgClass
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] tracking-tight leading-tight mt-0.5 truncate max-w-full px-0.5">
                  {tab.label}
                </span>
              </button>
            );
          })}

          {/* 5th button: Más / Menu */}
          <button
            type="button"
            id="mobile-tab-mas"
            onClick={() => setIsMoreMenuOpen(prev => !prev)}
            className={`flex flex-col items-center justify-center py-1 transition relative min-w-0 min-h-[48px] cursor-pointer ${
              isMoreMenuOpen ? `${activeTextClass} font-black` : 'text-[#526577] hover:text-[#172B3A]'
            }`}
          >
            {isMoreMenuOpen && (
              <span
                className="absolute top-0 w-8 h-1 rounded-full"
                style={{ backgroundColor: activeColor }}
              />
            )}
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] tracking-tight leading-tight mt-0.5">Más</span>
          </button>
        </div>
      </nav>
    </>
  );
};
