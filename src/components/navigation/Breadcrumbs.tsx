import React from 'react';
import {
  ChevronRight,
  Home,
  ThermometerSnowflake,
  Truck,
  LayoutDashboard,
  Calendar,
  Layers,
  FileText,
  AlertOctagon,
  Tablet,
  Sliders,
  CheckCircle2,
  Wind,
  Warehouse,
  History,
  GitBranch,
  MapPin,
  FolderArchive
} from 'lucide-react';

export interface BreadcrumbsProps {
  currentTab: string;
  onNavigateTab: (tab: string) => void;
  activeMacroArea?: 'gestion-frio' | 'despacho';
  selectedDispatchCorrelativo?: string;
  selectedFolio?: string;
  activePlantName?: string;
  activeSeasonCode?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({
  currentTab,
  onNavigateTab,
  activeMacroArea = 'gestion-frio',
  selectedDispatchCorrelativo,
  selectedFolio,
  activePlantName,
  activeSeasonCode
}) => {
  // Mapping tabs to category, section title and icon
  const tabMetadata: Record<
    string,
    { category: string; title: string; categoryTab: string; icon: React.ReactNode }
  > = {
    // Centro Operacional
    dashboard: {
      category: 'Centro Operacional',
      title: 'Dashboard General',
      categoryTab: 'dashboard',
      icon: <LayoutDashboard className="w-3.5 h-3.5 text-[#1765D1]" />
    },
    terreno: {
      category: 'Centro Operacional',
      title: 'Modo Terreno Andén',
      categoryTab: 'terreno',
      icon: <Tablet className="w-3.5 h-3.5 text-[#218653]" />
    },

    alertas: {
      category: 'Centro Operacional',
      title: 'Alertas y Excepciones',
      categoryTab: 'alertas',
      icon: <AlertOctagon className="w-3.5 h-3.5 text-[#C94343]" />
    },

    // Gestión de Frío
    'gf-panel': {
      category: 'Gestión de Frío',
      title: 'Dashboard de Frigorífico',
      categoryTab: 'gf-panel',
      icon: <ThermometerSnowflake className="w-3.5 h-3.5 text-[#16B8B0]" />
    },
    'gf-validacion': {
      category: 'Gestión de Frío',
      title: 'Validación Operacional de Pallets',
      categoryTab: 'gf-validacion',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#218653]" />
    },
    'gf-objetados': {
      category: 'Gestión de Frío',
      title: 'Pallets Objetados & Retenidos',
      categoryTab: 'gf-objetados',
      icon: <AlertOctagon className="w-3.5 h-3.5 text-[#C94343]" />
    },

    'gf-precool': {
      category: 'Gestión de Frío',
      title: 'Pre-frío & Túneles Térmicos',
      categoryTab: 'gf-precool',
      icon: <Wind className="w-3.5 h-3.5 text-[#16B8B0]" />
    },

    'gf-historial': {
      category: 'Gestión de Frío',
      title: 'Trazabilidad & Historial de Folio',
      categoryTab: 'gf-historial',
      icon: <History className="w-3.5 h-3.5 text-[#7255D9]" />
    },

    // Despacho
    despachos: {
      category: 'Despacho',
      title: 'Control de Despachos',
      categoryTab: 'despachos',
      icon: <Layers className="w-3.5 h-3.5 text-[#1765D1]" />
    },
    'flujo-despacho': {
      category: 'Despacho',
      title: 'Proceso de Embarque (12 Etapas)',
      categoryTab: 'despachos',
      icon: <Truck className="w-3.5 h-3.5 text-[#1765D1]" />
    },
    instructivos: {
      category: 'Despacho',
      title: 'Instructivos de Embarque',
      categoryTab: 'instructivos',
      icon: <FileText className="w-3.5 h-3.5 text-[#1765D1]" />
    },
    documentos: {
      category: 'Despacho',
      title: 'Expedientes & Documentos de Despacho',
      categoryTab: 'documentos',
      icon: <FolderArchive className="w-3.5 h-3.5 text-[#1765D1]" />
    },

    // Reportes
    reportes: {
      category: 'Reportes',
      title: 'Reportes Operacionales & Cierre',
      categoryTab: 'reportes',
      icon: <FileText className="w-3.5 h-3.5 text-[#7255D9]" />
    },

    // Administración
    configuracion: {
      category: 'Administración',
      title: 'Tablas Maestras & Configuración',
      categoryTab: 'configuracion',
      icon: <Sliders className="w-3.5 h-3.5 text-[#1765D1]" />
    }
  };

  const meta = tabMetadata[currentTab] || {
    category: activeMacroArea === 'gestion-frio' ? 'Gestión de Frío' : 'Despacho',
    title: 'Operación',
    categoryTab: activeMacroArea === 'gestion-frio' ? 'gf-panel' : 'dashboard',
    icon: <Home className="w-3.5 h-3.5 text-slate-500" />
  };

  return (
    <nav
      aria-label="Migas de Pan"
      className="hidden sm:flex bg-white border-b border-[#CBD5E1] px-4 sm:px-6 py-2 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs select-none print:hidden"
    >
      {/* Breadcrumb Trail */}
      <ol className="flex items-center gap-1.5 min-w-0">
        <li>
          <button
            type="button"
            onClick={() => onNavigateTab(activeMacroArea === 'gestion-frio' ? 'gf-panel' : 'dashboard')}
            className="flex items-center gap-1 text-[#526577] hover:text-[#1765D1] transition font-semibold cursor-pointer"
            title="Inicio ZAFIRO"
          >
            <Home className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden sm:inline font-bold">ZAFIRO</span>
          </button>
        </li>

        <li aria-hidden="true" className="text-slate-300">
          <ChevronRight className="w-3.5 h-3.5" />
        </li>

        {/* Macro Category */}
        <li>
          <button
            type="button"
            onClick={() => onNavigateTab(meta.categoryTab)}
            className="font-bold text-[#526577] hover:text-[#1765D1] transition truncate max-w-[130px] sm:max-w-none cursor-pointer"
          >
            {meta.category}
          </button>
        </li>

        <li aria-hidden="true" className="text-slate-300">
          <ChevronRight className="w-3.5 h-3.5" />
        </li>

        {/* Current View Section */}
        <li className="flex items-center gap-1.5 font-black text-[#172B3A] min-w-0 truncate">
          <span className="shrink-0">{meta.icon}</span>
          <span className="truncate">{meta.title}</span>
        </li>

        {/* Optional Context Detail (Folio or Dispatch ID) */}
        {selectedFolio && currentTab === 'gf-historial' && (
          <>
            <li aria-hidden="true" className="text-slate-300">
              <ChevronRight className="w-3.5 h-3.5" />
            </li>
            <li className="font-mono font-black text-[#16B8B0] bg-[#16B8B0]/10 px-2 py-0.5 rounded border border-[#16B8B0]/30">
              Folio #{selectedFolio}
            </li>
          </>
        )}

        {selectedDispatchCorrelativo && currentTab === 'flujo-despacho' && (
          <>
            <li aria-hidden="true" className="text-slate-300">
              <ChevronRight className="w-3.5 h-3.5" />
            </li>
            <li className="font-mono font-black text-[#1765D1] bg-[#1765D1]/10 px-2 py-0.5 rounded border border-[#1765D1]/30">
              {selectedDispatchCorrelativo}
            </li>
          </>
        )}
      </ol>

      {/* Right Quick Metadata Indicators */}
      <div className="hidden md:flex items-center gap-2 text-[11px] font-mono text-[#526577]">
        {activePlantName && (
          <span className="flex items-center gap-1 bg-[#F2F5F9] px-2 py-0.5 rounded border border-[#CBD5E1]">
            <MapPin className="w-3 h-3 text-[#218653]" />
            <strong className="text-[#172B3A]">{activePlantName}</strong>
          </span>
        )}

        {activeSeasonCode && (
          <span className="bg-[#F2F5F9] px-2 py-0.5 rounded border border-[#D88722]/40 text-[#D88722] font-bold">
            Temp: {activeSeasonCode}
          </span>
        )}

        <span className="flex items-center gap-1 bg-emerald-50 text-[#218653] font-bold px-2 py-0.5 rounded border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-[#218653] animate-pulse" />
          <span>En Línea</span>
        </span>
      </div>
    </nav>
  );
};
