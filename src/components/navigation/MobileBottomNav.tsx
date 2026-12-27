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
  LogOut,
  ChevronRight,
  Camera,
  Plus,
  Search,
  User
} from 'lucide-react';
import { Dispatch, AlertItem, UserAccount } from '../../types';
import { SyncStatusIndicator } from '../common/SyncStatusIndicator';

interface MobileBottomNavProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  dispatches: Dispatch[];
  alerts: AlertItem[];
  currentUser?: UserAccount | null;
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  onOpenOcrFolio?: () => void;
  onOpenOcrInstructivo?: () => void;
  onNewDispatch?: () => void;
  onOpenSpotlight?: () => void;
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
  onOpenOcrFolio,
  onOpenOcrInstructivo,
  onNewDispatch,
  onOpenSpotlight,
  onLogout
}) => {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const activeAlertsCount = alerts.filter(
    a => a.status === 'Pendiente' || a.status === 'En revisión'
  ).length;

  const inProcessCount = dispatches.filter(d => d.status === 'En proceso').length;

  const handleSelectTab = (tabId: string) => {
    setCurrentTab(tabId);
    setIsMoreMenuOpen(false);
  };

  const moreItems = [
    {
      id: 'alertas',
      label: 'Alertas y Discrepancias',
      desc: activeAlertsCount > 0 ? `${activeAlertsCount} pendientes de revisión` : 'Sin alertas pendientes',
      icon: AlertOctagon,
      badge: activeAlertsCount > 0 ? String(activeAlertsCount) : undefined,
      alertStyle: activeAlertsCount > 0
    },
    {
      id: 'instructivos',
      label: 'Instructivos de Embarque',
      desc: 'Subida OCR y conciliación',
      icon: FileText
    },
    {
      id: 'documentos',
      label: 'Expediente Digital Único',
      desc: 'Carpetas SAG, fotos y respaldo',
      icon: FolderArchive
    },
    {
      id: 'calendario',
      label: 'Calendario Semanal',
      desc: 'Programación de cargas',
      icon: Calendar
    },
    {
      id: 'configuracion',
      label: 'Configuración y Perfiles OCR',
      desc: 'Embalajes, contactos y perfiles',
      icon: Sliders
    }
  ];

  return (
    <>
      {/* Thumb-Zone Bottom Sheet for "Más" & Secondary Actions (One-hand + Gloves >=52px/56px) */}
      {isMoreMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex flex-col justify-end lg:hidden"
          onClick={() => setIsMoreMenuOpen(false)}
        >
          <div
            className="bg-white rounded-t-3xl border-t-2 border-slate-300 p-4 max-h-[88vh] overflow-y-auto space-y-3 shadow-2xl safe-area-pb"
            onClick={e => e.stopPropagation()}
          >
            {/* Visual Drag Handle */}
            <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mb-1" />

            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div>
                <h3 className="text-base font-black text-slate-950">Acciones y Módulos</h3>
                <p className="text-xs font-medium text-slate-600">Zona táctil de terreno · ZAFIRO 2.0</p>
              </div>
              <SyncStatusIndicator compact />
            </div>

            {/* Critical Field Actions in Thumb Zone (56px height, >=8px gap) */}
            <div className="grid grid-cols-1 gap-2.5">
              {onOpenOcrInstructivo && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMoreMenuOpen(false);
                    onOpenOcrInstructivo();
                  }}
                  className="w-full min-h-[56px] px-4 py-3 rounded-2xl bg-[#004DB3] hover:bg-[#003d8f] text-white font-black text-sm flex items-center justify-between gap-3 shadow-sm cursor-pointer active:scale-[0.99]"
                >
                  <span className="flex items-center gap-3">
                    <FileText className="w-5 h-5 shrink-0" />
                    <span>Escanear Instructivo (OCR / PDF)</span>
                  </span>
                  <ChevronRight className="w-5 h-5 shrink-0" />
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {onNewDispatch && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onNewDispatch();
                    }}
                    className="min-h-[56px] px-3 py-3 rounded-2xl bg-[#6DB300] hover:bg-[#5ea000] text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.99]"
                  >
                    <Plus className="w-5 h-5 shrink-0" />
                    <span>Nuevo Despacho</span>
                  </button>
                )}

                {onOpenSpotlight && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenSpotlight();
                    }}
                    className="min-h-[56px] px-3 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-950 border-2 border-slate-300 font-black text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                  >
                    <Search className="w-5 h-5 text-[#004DB3] shrink-0" />
                    <span>Buscar Folio/CTN</span>
                  </button>
                )}
              </div>
            </div>

            {/* Navigation Modules (>=52px height, >=8px gap) */}
            <div className="space-y-2 pt-1">
              {moreItems.map(item => {
                const Icon = item.icon;
                const isSelected = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full min-h-[54px] flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left transition cursor-pointer border-2 ${
                      isSelected
                        ? 'bg-[#004DB3] text-white border-[#003d8f] font-black'
                        : item.alertStyle
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-950 border-rose-400'
                        : 'bg-white hover:bg-slate-50 text-slate-950 border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : item.alertStyle
                            ? 'bg-rose-600 text-white'
                            : 'bg-blue-50 text-[#004DB3] border border-blue-200'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className={`text-sm font-bold truncate ${isSelected ? 'text-white' : 'text-slate-950'}`}>
                          {item.label}
                        </p>
                        <p className={`text-xs truncate ${isSelected ? 'text-blue-100' : 'text-slate-600'}`}>
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge && (
                        <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-xs font-mono font-black tabular-field">
                          {item.badge}
                        </span>
                      )}
                      <ChevronRight className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-slate-500'}`} />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* User & Session Controls in Bottom Reach (>=52px height, >=8px gap) */}
            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              {currentUser && (
                <div className="p-3 bg-slate-50 rounded-2xl border-2 border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#004DB3] text-white flex items-center justify-center font-black text-base shrink-0">
                      {currentUser.nombreCompleto.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-950 truncate">{currentUser.nombreCompleto}</p>
                      <p className="text-xs font-mono font-bold text-slate-600 uppercase">{currentUser.role}</p>
                    </div>
                  </div>
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        onOpenProfile();
                      }}
                      className="min-h-[52px] px-4 rounded-xl text-sm font-bold text-[#004DB3] bg-white border-2 border-slate-300 hover:bg-blue-50 flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <User className="w-4 h-4" />
                      <span>Perfil</span>
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onOpenSettings();
                    }}
                    className="min-h-[52px] px-3 rounded-2xl border-2 border-slate-300 bg-white text-sm font-bold text-slate-900 flex items-center justify-center gap-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <Sliders className="w-5 h-5 text-slate-700" />
                    <span>Tablas</span>
                  </button>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      onLogout();
                    }}
                    className="min-h-[52px] px-3 rounded-2xl border-2 border-rose-300 bg-rose-50 text-sm font-bold text-rose-900 flex items-center justify-center gap-2 hover:bg-rose-100 cursor-pointer"
                  >
                    <LogOut className="w-5 h-5 text-rose-700" />
                    <span>Salir</span>
                  </button>
                )}
              </div>

              {/* Bottom Thumb Close Button (56px) */}
              <button
                type="button"
                onClick={() => setIsMoreMenuOpen(false)}
                className="w-full min-h-[56px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <X className="w-5 h-5" />
                <span>Cerrar Menú</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Thumb-Zone Bar on Mobile & Tablet (< lg): >=56px targets, >=8px gaps */}
      <nav
        aria-label="Navegación Móvil Principal"
        className="fixed bottom-0 inset-x-0 z-40 bg-white border-t-2 border-slate-300 shadow-[0_-4px_18px_rgba(15,23,42,0.12)] lg:hidden select-none safe-area-pb print:hidden"
      >
        <div className="grid grid-cols-5 items-center gap-2 min-h-[76px] max-w-xl mx-auto px-2 py-1.5">
          {/* 1. Inicio */}
          <button
            type="button"
            id="mobile-tab-dashboard"
            onClick={() => setCurrentTab('dashboard')}
            className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
              currentTab === 'dashboard'
                ? 'bg-blue-50 text-[#004DB3] border-2 border-[#004DB3] font-black'
                : 'text-slate-700 hover:bg-slate-100 border border-transparent font-bold'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[11px] leading-tight">Inicio</span>
          </button>

          {/* 2. Despachos */}
          <button
            type="button"
            id="mobile-tab-despachos"
            onClick={() => setCurrentTab('despachos')}
            className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition relative cursor-pointer ${
              currentTab === 'despachos'
                ? 'bg-blue-50 text-[#004DB3] border-2 border-[#004DB3] font-black'
                : 'text-slate-700 hover:bg-slate-100 border border-transparent font-bold'
            }`}
          >
            <div className="relative">
              <Layers className="w-5 h-5" />
              {dispatches.length > 0 && (
                <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-black tabular-field flex items-center justify-center text-white bg-[#004DB3]">
                  {dispatches.length}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-tight">Cargas</span>
          </button>

          {/* 3. CENTRAL FIXED 1-TAP OCR CAMERA ACTION (>=58px, High-Contrast Gloves Ready) */}
          <button
            type="button"
            id="mobile-tab-ocr-camera"
            onClick={() => (onOpenOcrFolio ? onOpenOcrFolio() : setCurrentTab('terreno'))}
            className="min-h-[60px] -mt-3 rounded-2xl bg-[#6DB300] hover:bg-[#5ea000] active:scale-95 text-white border-2 border-white shadow-lg flex flex-col items-center justify-center gap-0.5 transition cursor-pointer"
            title="Escanear Folio / Instructivo (OCR)"
          >
            <Camera className="w-6 h-6" />
            <span className="text-[10px] font-black tracking-wide uppercase leading-none">ESCANEAR</span>
          </button>

          {/* 4. Andén */}
          <button
            type="button"
            id="mobile-tab-terreno"
            onClick={() => setCurrentTab('terreno')}
            className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition relative cursor-pointer ${
              currentTab === 'terreno'
                ? 'bg-emerald-50 text-emerald-900 border-2 border-emerald-600 font-black'
                : 'text-slate-700 hover:bg-slate-100 border border-transparent font-bold'
            }`}
          >
            <div className="relative">
              <Tablet className="w-5 h-5" />
              {inProcessCount > 0 && (
                <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-black tabular-field flex items-center justify-center text-white bg-emerald-700">
                  {inProcessCount}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-tight">Andén</span>
          </button>

          {/* 5. Más (Thumb Drawer) */}
          <button
            type="button"
            id="mobile-tab-mas"
            onClick={() => setIsMoreMenuOpen(prev => !prev)}
            className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition relative cursor-pointer ${
              isMoreMenuOpen
                ? 'bg-slate-900 text-white border-2 border-slate-900 font-black'
                : 'text-slate-700 hover:bg-slate-100 border border-transparent font-bold'
            }`}
          >
            <div className="relative">
              <MoreHorizontal className="w-5 h-5" />
              {activeAlertsCount > 0 && (
                <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-black tabular-field flex items-center justify-center text-white bg-rose-600">
                  {activeAlertsCount}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-tight">Más</span>
          </button>
        </div>
      </nav>
    </>
  );
};
