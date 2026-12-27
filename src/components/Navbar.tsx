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
  Cpu
} from 'lucide-react';
import { Dispatch, AlertItem, UserAccount, BrandingSettings } from '../types';
import { getBrandingSettings } from '../utils/brandingConfig';
import { ZAFIRO_LOGO } from '../assets/logo';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  userRole: 'CLIENTE' | 'PRESTADOR' | 'ADMIN';
  setUserRole: (role: 'CLIENTE' | 'PRESTADOR' | 'ADMIN') => void;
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
    <header className="header-zafiro bg-[#004DB3] border-b border-[#003d8f] sticky top-0 z-40 shadow-md print:hidden text-white">
      {/* Responsive Header: Mobile compact row (< md) and Desktop row (>= md) */}
      <div className="w-full px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand & Current Section Name */}
        <div className="flex items-center space-x-2.5 sm:space-x-3 shrink-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white border border-[#A8B5C4]/60 p-0.5 sm:p-1 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
            {imgError ? (
              <Truck className="w-5 h-5 text-[#004DB3]" />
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
              <span className="font-black text-white text-sm sm:text-base tracking-tight leading-tight">
                ZAFIRO
              </span>
              <span className="text-blue-200 text-xs md:hidden">·</span>
              <span className="text-white text-xs font-bold md:hidden truncate max-w-[120px]">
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
            <p className="text-[11px] text-blue-100 font-medium leading-tight hidden md:block">
              Logistic & Cargo · Trazabilidad en terreno
            </p>
          </div>
        </div>

        {/* Center: Universal Spotlight Search Button (Cmd+K) - Desktop only */}
        <div className="flex-1 max-w-md mx-2 hidden md:block">
          <button
            type="button"
            onClick={onOpenSpotlight}
            className="w-full flex items-center justify-between bg-[#003882] hover:bg-[#002f6c] px-3 py-1.5 rounded-xl border border-blue-400/30 text-xs text-blue-100 transition shadow-2xs cursor-pointer group"
            title="Buscador Universal de Contenedor, Patente, Despacho o Folio (Ctrl+K)"
          >
            <div className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-[#00A6FF] group-hover:scale-110 transition" />
              <span className="text-blue-200 truncate">
                Buscar por Contenedor, Patente, N° Despacho o Folio...
              </span>
            </div>
            <kbd className="font-mono text-[10px] bg-[#002454] px-1.5 py-0.5 rounded text-blue-300 shrink-0 ml-2">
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
            className="md:hidden p-2 rounded-lg bg-[#003882] hover:bg-[#002f6c] text-blue-100 border border-blue-400/30 transition cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
            title="Búsqueda Universal"
            aria-label="Buscar"
          >
            <Search className="w-4 h-4 text-[#00A6FF]" />
          </button>

          {/* Quick Active Dispatch Selector - Desktop */}
          <div className="hidden lg:flex items-center gap-1.5 bg-[#003882] px-2.5 py-1.5 rounded-xl border border-[#A8B5C4]/40 text-xs text-white">
            <Truck className="w-3.5 h-3.5 text-[#00A6FF]" />
            <select
              id="select-active-dispatch"
              value={selectedDispatchId}
              onChange={e => onSelectDispatch(e.target.value)}
              className="bg-transparent text-white font-bold font-mono focus:outline-none cursor-pointer max-w-[180px] truncate"
            >
              {dispatches.map(d => (
                <option key={d.id} value={d.id} className="bg-slate-900 text-white font-sans">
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
                className="px-2.5 sm:px-3 py-1.5 bg-[#002f6c] hover:bg-[#002454] text-white border border-[#00A6FF]/50 text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Escanear Folio con Cámara / OCR"
              >
                <Camera className="w-3.5 h-3.5 text-[#00A6FF]" />
                <span className="hidden sm:inline">Escanear Folio</span>
                <span className="sm:hidden">Folio</span>
              </button>
            )}

            {onOpenOcrInstructivo && (
              <button
                id="btn-navbar-scan-instructivo"
                type="button"
                onClick={onOpenOcrInstructivo}
                className="px-2.5 sm:px-3 py-1.5 bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border border-emerald-500/50 text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Escanear Instructivo con Cámara / OCR"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Escanear Instructivo</span>
                <span className="sm:hidden">Instructivo</span>
              </button>
            )}
          </div>

          {/* "+ Nuevo Despacho" button (ergonomic 40-44px touch target on mobile) */}
          <button
            id="btn-create-new-dispatch"
            onClick={onNewDispatch}
            className="px-3 py-2 sm:py-1.5 bg-[#6DB300] hover:bg-[#5ea000] text-white text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1 shadow-xs cursor-pointer min-h-[40px] sm:min-h-0"
          >
            <span>+ Nuevo</span>
          </button>

          {/* Quick "Modo Terreno" Direct Toggle Button - Hidden on mobile because it is on bottom bar */}
          <button
            id="btn-navbar-terreno-toggle"
            type="button"
            onClick={onToggleTerrenoMode || (() => setCurrentTab('terreno'))}
            className={`hidden sm:flex px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition items-center gap-1.5 border cursor-pointer shadow-xs ${
              currentTab === 'terreno'
                ? 'bg-emerald-400 text-slate-950 border-emerald-300 font-black'
                : 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50 hover:bg-emerald-900'
            }`}
            title="Modo Terreno Andén (interfaz de alto contraste táctil para tablet)"
          >
            <Tablet className="w-3.5 h-3.5" />
            <span>Modo Terreno</span>
          </button>

          {/* User Role Switcher - Desktop only (Terreno / Admin) */}
          <div className="hidden md:flex bg-[#003882] p-1 rounded-xl border border-[#A8B5C4]/40 items-center text-xs">
            <button
              id="role-btn-prestador"
              onClick={() => setUserRole('PRESTADOR')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition ${
                userRole === 'PRESTADOR'
                  ? 'bg-[#6DB300] text-white shadow-xs font-bold'
                  : 'text-blue-100 hover:text-white hover:bg-white/10'
              }`}
              title="Modo Operador de Terreno / Andén"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Operador Terreno</span>
            </button>
            <button
              id="role-btn-admin"
              onClick={() => setUserRole('ADMIN')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition ${
                userRole === 'ADMIN'
                  ? 'bg-purple-600 text-white shadow-xs font-bold'
                  : 'text-blue-100 hover:text-white hover:bg-white/10'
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
              className="px-2.5 py-1.5 bg-purple-900/90 hover:bg-purple-800 text-purple-200 border border-purple-400/50 text-xs font-bold rounded-lg sm:rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Pantalla de Diagnóstico Funcional PaddleOCR.js (Exclusivo Administrador)"
            >
              <Cpu className="w-3.5 h-3.5 text-purple-300" />
              <span className="hidden lg:inline">Diagnóstico OCR</span>
              <span className="lg:hidden">OCR Diag</span>
            </button>
          )}

          {/* Master Tables Config Button (Packaging codes, contacts) - Desktop only */}
          <button
            id="btn-open-settings"
            onClick={onOpenSettings}
            className="hidden md:flex p-2 rounded-xl text-blue-100 hover:text-white bg-white/10 hover:bg-white/20 border border-[#A8B5C4]/40 transition cursor-pointer"
            title="Tablas Maestras (Códigos Embalaje, Contactos)"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Logged in User Profile & Logout */}
          {currentUser && (
            <div className="flex items-center gap-1 pl-1 sm:pl-2 border-l border-[#A8B5C4]/40">
              <button
                id="btn-navbar-profile"
                onClick={onOpenProfile}
                className="flex items-center gap-1.5 p-1 rounded-lg sm:rounded-xl bg-white/10 hover:bg-white/20 border border-[#A8B5C4]/40 transition text-left cursor-pointer min-h-[40px] min-w-[40px] justify-center"
                title={`Perfil de ${currentUser.nombreCompleto}`}
              >
                <div className="w-7 h-7 rounded-lg bg-[#00A6FF] text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                  {currentUser.nombreCompleto.charAt(0).toUpperCase()}
                </div>
              </button>

              <button
                id="btn-navbar-logout"
                onClick={onLogout}
                className="hidden sm:flex p-1.5 rounded-xl text-blue-200 hover:text-white hover:bg-[#C80D26] border border-[#A8B5C4]/40 hover:border-[#C80D26] transition cursor-pointer"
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
