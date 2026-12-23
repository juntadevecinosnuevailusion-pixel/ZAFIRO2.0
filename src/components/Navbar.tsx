import React, { useState, useEffect } from 'react';
import {
  Layers,
  FileText,
  AlertOctagon,
  Calendar,
  Settings,
  UserCheck,
  Building2,
  FolderArchive,
  Truck,
  LayoutDashboard,
  ShieldCheck,
  LogOut,
  Sliders,
  Search,
  Tablet,
  Command,
  Camera,
  Sparkles,
  Cpu,
  ThermometerSnowflake,
  Bell
} from 'lucide-react';
import { Dispatch, AlertItem, UserAccount, BrandingSettings, UserRole } from '../types';
import { getBrandingSettings } from '../utils/brandingConfig';
import { ZAFIRO_LOGO } from '../assets/logo';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  activeMacroArea?: 'gestion-frio' | 'despacho';
  onChangeMacroArea?: (area: 'gestion-frio' | 'despacho') => void;
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  dispatches: Dispatch[];
  selectedDispatchId: string;
  onSelectDispatch: (id: string) => void;
  onNewDispatch: () => void;
  onOpenSettings: () => void;
  alerts: AlertItem[];
  currentUser?: UserAccount | null;
  onOpenProfile?: () => void;
  onLogout?: () => void;
  onOpenSpotlight: () => void;
  onToggleTerrenoMode?: () => void;
  onOpenOcrFolio?: () => void;
  onOpenOcrInstructivo?: () => void;
  onOpenAdminOcrDiagnostic?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  activeMacroArea = 'gestion-frio',
  onChangeMacroArea,
  userRole,
  setUserRole,
  dispatches,
  selectedDispatchId,
  onSelectDispatch,
  onNewDispatch,
  onOpenSettings,
  alerts,
  currentUser,
  onOpenProfile,
  onLogout,
  onOpenSpotlight,
  onToggleTerrenoMode,
  onOpenOcrFolio,
  onOpenOcrInstructivo,
  onOpenAdminOcrDiagnostic
}) => {
  const [branding, setBranding] = useState<BrandingSettings>(() => getBrandingSettings());
  const [imgError, setImgError] = useState(false);
  const activeAlertsCount = alerts.filter(
    a => a.status === 'Pendiente' || a.status === 'En revisión'
  ).length;

  useEffect(() => {
    const handleBrandingChange = (e: Event) => {
      const customEvent = e as CustomEvent<BrandingSettings>;
      if (customEvent.detail) {
        setBranding(customEvent.detail);
      } else {
        setBranding(getBrandingSettings());
      }
    };
    window.addEventListener('zafiro_branding_changed', handleBrandingChange);
    return () => {
      window.removeEventListener('zafiro_branding_changed', handleBrandingChange);
    };
  }, []);

  return (
    <header className="header-zafiro bg-white border-b border-[#DCE4ED] sticky top-0 z-40 shadow-xs print:hidden text-[#172B3A]">
      {/* Responsive Header: Mobile compact row (< md) and Desktop row (>= md) */}
      <div className="w-full px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand & Current Section Name */}
        <div className="flex items-center space-x-2.5 sm:space-x-3 shrink-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white border border-[#DCE4ED] p-0.5 sm:p-1 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
            {imgError ? (
              <Truck className="w-5 h-5 text-[#1765D1]" />
            ) : (
              <img
                src={branding.loginImageUrl || ZAFIRO_LOGO}
                alt="ZAFIRO Logistic & Cargo"
                onError={() => setImgError(true)}
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-1.5">
              <span className="font-black text-[#172B3A] text-sm sm:text-base tracking-tight leading-tight">
                ZAFIRO
              </span>
              <span className="text-[#526577] text-xs md:hidden">·</span>
              <span className="text-[#1765D1] text-xs font-bold md:hidden truncate max-w-[120px]">
                {currentTab === 'dashboard'
                  ? 'Inicio'
                  : currentTab === 'terreno'
                  ? 'Andén'
                  : currentTab === 'despachos'
                  ? 'Despachos'
                  : currentTab === 'instructivos'
                  ? 'Instructivos'
                  : currentTab === 'alertas'
                  ? 'Alertas'
                  : currentTab === 'flujo-despacho'
                  ? 'Despacho'
                  : 'Logística'}
              </span>
            </div>
            <p className="text-[11px] text-[#526577] font-medium leading-tight hidden md:block">
              ZAFIRO DESPACHO · Control de Carga y Andén
            </p>
          </div>
        </div>

        {/* Center: Universal Spotlight Search Button (Cmd+K) - Desktop only */}
        <div className="flex-1 max-w-sm mx-2 hidden xl:block">
          <button
            type="button"
            onClick={onOpenSpotlight}
            className="w-full flex items-center justify-between bg-[#F3F6FA] hover:bg-[#EBF3FC] px-3 py-1.5 rounded-xl border border-[#DCE4ED] text-xs text-[#526577] hover:text-[#172B3A] transition shadow-2xs cursor-pointer group"
            title="Buscador Universal de Contenedor, Patente, Despacho o Folio (Ctrl+K)"
          >
            <div className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-[#1765D1] group-hover:scale-110 transition" />
              <span className="truncate">
                Buscar por Contenedor, Patente, N° Despacho o Folio...
              </span>
            </div>
            <kbd className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded text-[#526577] shrink-0 ml-2 border border-[#DCE4ED]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Mobile search trigger */}
          <button
            type="button"
            onClick={onOpenSpotlight}
            className="md:hidden p-2 rounded-lg bg-[#F3F6FA] hover:bg-[#EBF3FC] text-[#526577] hover:text-[#172B3A] border border-[#DCE4ED] transition cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
            title="Búsqueda Universal"
            aria-label="Buscar"
          >
            <Search className="w-4 h-4 text-[#1765D1]" />
          </button>

          {/* Quick Active Dispatch Selector - Desktop */}
          <div className="hidden lg:flex items-center gap-1.5 bg-[#F3F6FA] px-2.5 py-1.5 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]">
            <Truck className="w-3.5 h-3.5 text-[#1765D1]" />
            <select
              id="select-active-dispatch"
              value={selectedDispatchId}
              onChange={e => onSelectDispatch(e.target.value)}
              className="bg-transparent text-[#172B3A] font-bold font-mono focus:outline-none cursor-pointer max-w-[180px] truncate"
            >
              {dispatches.map(d => (
                <option key={d.id} value={d.id} className="bg-white text-[#172B3A] font-sans">
                  {d.correlativo || 'PENDIENTE'} - {d.numeroInstructivo} ({d.numeroContenedor || 'Sin CTN'})
                </option>
              ))}
            </select>
          </div>
          {/* Quick OCR Actions Hub: 1. Escanear Folio & 2. Escanear Instructivo */}
          <div className="flex items-center gap-1.5">
            {onOpenOcrFolio && (
              <button
                id="btn-navbar-scan-folio"
                type="button"
                onClick={onOpenOcrFolio}
                className="px-2.5 sm:px-3 py-1.5 bg-[#16B8B0] hover:bg-[#11958E] text-white border border-[#11958E] text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs min-h-[44px] sm:min-h-0"
                title="Escanear Folio con Cámara / OCR"
              >
                <Camera className="w-3.5 h-3.5 text-white" />
                <span className="hidden sm:inline">Escanear Folio</span>
                <span className="sm:hidden">Folio</span>
              </button>
            )}

            {onOpenOcrInstructivo && (
              <button
                id="btn-navbar-scan-instructivo"
                type="button"
                onClick={onOpenOcrInstructivo}
                className="px-2.5 sm:px-3 py-1.5 bg-[#1765D1] hover:bg-[#124EA6] text-white border border-[#124EA6] text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs min-h-[44px] sm:min-h-0"
                title="Escanear Instructivo con Cámara / OCR"
              >
                <FileText className="w-3.5 h-3.5 text-white" />
                <span className="hidden sm:inline">Escanear Instructivo</span>
                <span className="sm:hidden">Instructivo</span>
              </button>
            )}
          </div>

          {/* "+ Nuevo Despacho" button (ergonomic 44px touch target on mobile) */}
          <button
            id="btn-create-new-dispatch"
            onClick={onNewDispatch}
            className="px-3 py-2 sm:py-1.5 bg-[#218653] hover:bg-[#1A6C42] text-white text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1 shadow-xs cursor-pointer min-h-[44px] sm:min-h-0 border border-[#1A6C42]"
          >
            <span>+ Nuevo</span>
          </button>

          {/* Quick "Modo Terreno" Direct Toggle Button */}
          <button
            id="btn-navbar-terreno-toggle"
            type="button"
            onClick={onToggleTerrenoMode || (() => setCurrentTab('terreno'))}
            className={`hidden sm:flex px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition items-center gap-1.5 border cursor-pointer shadow-xs ${
              currentTab === 'terreno'
                ? 'bg-[#218653] text-white border-[#1B6A3E] font-black'
                : 'bg-[#F3F6FA] text-[#218653] border border-[#218653]/30 hover:bg-emerald-50'
            }`}
            title="Modo Terreno Andén (interfaz de alto contraste táctil para tablet)"
          >
            <Tablet className="w-3.5 h-3.5" />
            <span>Modo Terreno</span>
          </button>

          {/* User Role Switcher - Desktop only (Terreno / Admin) */}
          <div className="hidden md:flex bg-[#F3F6FA] p-1 rounded-xl border border-[#DCE4ED] items-center text-xs gap-1">
            <button
              id="role-btn-prestador"
              onClick={() => setUserRole('PRESTADOR')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition cursor-pointer ${
                userRole === 'PRESTADOR'
                  ? 'bg-[#218653] text-white shadow-xs'
                  : 'text-[#526577] hover:text-[#172B3A] hover:bg-white'
              }`}
              title="Modo Operador de Terreno / Andén"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Operador Terreno</span>
            </button>
            <button
              id="role-btn-admin"
              onClick={() => setUserRole('ADMIN')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition cursor-pointer ${
                userRole === 'ADMIN'
                  ? 'bg-[#1765D1] text-white shadow-xs'
                  : 'text-[#526577] hover:text-[#172B3A] hover:bg-white'
              }`}
              title="Vista Administrador"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Admin</span>
            </button>
          </div>

          {/* Botón de Diagnóstico Técnico PaddleOCR - Exclusivo para Administrador */}
          {userRole === 'ADMIN' && onOpenAdminOcrDiagnostic && (
            <button
              id="btn-navbar-admin-ocr-diag"
              type="button"
              onClick={onOpenAdminOcrDiagnostic}
              className="px-2.5 py-1.5 bg-[#7255D9]/10 hover:bg-[#7255D9]/20 text-[#7255D9] border border-[#7255D9]/30 text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Pantalla de Diagnóstico Funcional PaddleOCR.js (Exclusivo Administrador)"
            >
              <Cpu className="w-3.5 h-3.5 text-[#7255D9]" />
              <span className="hidden lg:inline">Diagnóstico OCR</span>
              <span className="lg:hidden">OCR Diag</span>
            </button>
          )}

          {/* Notificaciones de Alertas Operacionales */}
          <button
            id="btn-navbar-notifications"
            type="button"
            onClick={() => setCurrentTab('alertas')}
            className="relative p-2 rounded-xl bg-[#F3F6FA] hover:bg-slate-100 border border-[#DCE4ED] text-[#526577] hover:text-[#172B3A] transition cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center shadow-2xs"
            title={`${activeAlertsCount} Alertas Operacionales Activas`}
            aria-label="Notificaciones"
          >
            <Bell className="w-4 h-4 text-[#526577]" />
            {activeAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C94343] text-white text-[10px] font-mono font-black flex items-center justify-center border-2 border-white animate-pulse">
                {activeAlertsCount}
              </span>
            )}
          </button>

          {/* Master Tables Config Button (Packaging codes, contacts) - Desktop only */}
          <button
            id="btn-open-settings"
            onClick={onOpenSettings}
            className="hidden md:flex p-2 rounded-xl text-[#526577] hover:text-[#172B3A] bg-[#F3F6FA] hover:bg-slate-100 border border-[#DCE4ED] transition cursor-pointer shadow-2xs"
            title="Tablas Maestras (Códigos Embalaje, Contactos)"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Logged in User Profile & Logout */}
          {currentUser && (
            <div className="flex items-center gap-1 pl-1 sm:pl-2 border-l border-[#DCE4ED]">
              <button
                id="btn-navbar-profile"
                onClick={onOpenProfile}
                className="flex items-center gap-1.5 p-1 rounded-lg sm:rounded-xl bg-[#F3F6FA] hover:bg-slate-100 border border-[#DCE4ED] transition text-left cursor-pointer min-h-[40px] min-w-[40px] justify-center shadow-2xs"
                title={`Perfil de ${currentUser.nombreCompleto}`}
              >
                <div className="w-7 h-7 rounded-lg bg-[#1765D1] text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                  {currentUser.nombreCompleto.charAt(0).toUpperCase()}
                </div>
              </button>

              <button
                id="btn-navbar-logout"
                onClick={onLogout}
                className="hidden sm:flex p-1.5 rounded-xl text-[#526577] hover:text-[#C94343] bg-[#F3F6FA] hover:bg-rose-50 border border-[#DCE4ED] hover:border-rose-300 transition cursor-pointer shadow-2xs"
                title="Cerrar Sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
