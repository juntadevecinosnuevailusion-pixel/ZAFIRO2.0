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
  ChevronRight
} from 'lucide-react';
import { Dispatch, AlertItem, UserAccount } from '../../types';

interface MobileBottomNavProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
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

  const mainTabs = [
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
      id: 'calendario',
      label: 'Calendario Semanal',
      desc: 'Programación de cargas',
      icon: Calendar
    },
    {
      id: 'documentos',
      label: 'Expedientes y Guías',
      desc: 'Archivo SAG y transporte',
      icon: FolderArchive
    },
    {
      id: 'configuracion',
      label: 'Tablas Maestras y Config',
      desc: 'Embalajes, contactos y empresa',
      icon: Sliders
    }
  ];

  return (
    <>
      {/* Drawer / Sheet modal for "Más" options */}
      {isMoreMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end lg:hidden animate-fade-in"
          onClick={() => setIsMoreMenuOpen(false)}
        >
          <div
            className="bg-white rounded-t-3xl border-t border-[#E2E8F0] p-4 max-h-[80vh] overflow-y-auto space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200"
            onClick={e => e.stopPropagation()}
          >
            {/* Handle & Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#004DB3]/10 text-[#004DB3] flex items-center justify-center font-bold text-sm">
                  Z
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1F2937]">Módulos y Operaciones</h3>
                  <p className="text-[11px] text-[#64748B]">ZAFIRO Logistic & Cargo</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMoreMenuOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* User Profile summary if logged in */}
            {currentUser && (
              <div className="p-3 bg-[#F5F7FA] rounded-2xl border border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#004DB3] text-white flex items-center justify-center font-black text-sm">
                    {currentUser.nombreCompleto.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1F2937] truncate">{currentUser.nombreCompleto}</p>
                    <p className="text-[10px] font-mono text-[#64748B] uppercase">{currentUser.role}</p>
                  </div>
                </div>
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenProfile();
                    }}
                    className="px-2.5 py-1 text-xs font-bold text-[#004DB3] bg-white border border-[#E2E8F0] rounded-lg shadow-2xs hover:bg-blue-50"
                  >
                    Perfil
                  </button>
                )}
              </div>
            )}

            {/* List of more navigation tabs */}
            <div className="space-y-1">
              {moreItems.map(item => {
                const Icon = item.icon;
                const isSelected = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl text-left transition ${
                      isSelected
                        ? 'bg-[#004DB3] text-white font-bold'
                        : 'bg-white hover:bg-slate-50 text-[#1F2937] border border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 text-[#004DB3]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className={`text-xs font-semibold ${isSelected ? 'text-white' : 'text-[#1F2937]'}`}>
                          {item.label}
                        </p>
                        <p className={`text-[10px] ${isSelected ? 'text-blue-100' : 'text-[#64748B]'}`}>
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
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
                  className="py-2.5 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 hover:bg-slate-50"
                >
                  <Sliders className="w-4 h-4 text-slate-500" />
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
                  className="py-2.5 px-3 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 flex items-center justify-center gap-2 hover:bg-rose-100"
                >
                  <LogOut className="w-4 h-4 text-rose-600" />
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
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] shadow-lg lg:hidden select-none safe-area-pb"
      >
        <div className="grid grid-cols-5 h-[58px] max-w-lg mx-auto px-1">
          {mainTabs.map(tab => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                id={`mobile-tab-${tab.id}`}
                onClick={() => setCurrentTab(tab.id)}
                className={`flex flex-col items-center justify-center py-1 transition relative min-w-0 ${
                  isActive ? 'text-[#004DB3] font-bold' : 'text-[#64748B] hover:text-[#1F2937]'
                }`}
              >
                {/* Active indicator bar */}
                {isActive && (
                  <span className="absolute top-0 w-8 h-0.5 bg-[#004DB3] rounded-full" />
                )}

                <div className="relative">
                  <Icon className={`w-5 h-5 ${isActive ? 'text-[#004DB3]' : 'text-[#64748B]'}`} />
                  {tab.badge && (
                    <span
                      className={`absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono font-bold flex items-center justify-center text-white ${
                        tab.badgeAlert ? 'bg-rose-600 animate-pulse' : tab.badgeActive ? 'bg-emerald-600' : 'bg-[#004DB3]'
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
            className={`flex flex-col items-center justify-center py-1 transition relative min-w-0 ${
              isMoreMenuOpen ? 'text-[#004DB3] font-bold' : 'text-[#64748B] hover:text-[#1F2937]'
            }`}
          >
            {isMoreMenuOpen && (
              <span className="absolute top-0 w-8 h-0.5 bg-[#004DB3] rounded-full" />
            )}
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] tracking-tight leading-tight mt-0.5">Más</span>
          </button>
        </div>
      </nav>
    </>
  );
};
