/**
 * ZAFIRO 2.0 — VISTA UNIFICADA DE DESPACHOS (LISTA & CALENDARIO)
 * Layout móvil optimizado para terreno: cabecera compacta, botones OCR táctiles grandes,
 * filtros colapsables y eliminación de encabezados redundantes.
 */

import React, { useState } from 'react';
import { Layers, Calendar, Warehouse, Plus, Camera, FileText, Filter } from 'lucide-react';
import { Dispatch, AlertItem, UserRole } from '../../types';
import { DespachosListView } from './DespachosListView';
import { CalendarioPorPlantaView } from './CalendarioPorPlantaView';

interface DespachosTabbedViewProps {
  dispatches: Dispatch[];
  alerts: AlertItem[];
  userRole: UserRole;
  onSelectDispatch: (id: string, step?: string) => void;
  onNewDispatch: () => void;
  onOpenOcrFolio?: () => void;
  onOpenOcrInstructivo?: () => void;
}

export const DespachosTabbedView: React.FC<DespachosTabbedViewProps> = ({
  dispatches,
  alerts,
  userRole,
  onSelectDispatch,
  onNewDispatch,
  onOpenOcrFolio,
  onOpenOcrInstructivo
}) => {
  const [activeTab, setActiveTab] = useState<'lista' | 'calendario'>('lista');

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Compact Unified Header (Eliminates redundant second header) */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-3.5 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#004DB3]/10 text-[#004DB3] flex items-center justify-center border border-[#004DB3]/20 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight">
                Control de Despachos & Andén
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Gestión operativa, faenas, estiba y reportes de planta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {/* Sub-tabs */}
            <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('lista')}
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1 cursor-pointer ${
                  activeTab === 'lista'
                    ? 'bg-white text-[#004DB3] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Warehouse className="w-3.5 h-3.5" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('calendario')}
                className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1 cursor-pointer ${
                  activeTab === 'calendario'
                    ? 'bg-white text-[#004DB3] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Calendario</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onNewDispatch}
              className="h-10 px-3.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>+ Nuevo</span>
            </button>
          </div>
        </div>

        {/* Mobile Dedicated Row: Big Touch OCR Buttons (No Clipped Text) */}
        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 sm:hidden">
          {onOpenOcrFolio && (
            <button
              type="button"
              onClick={onOpenOcrFolio}
              className="min-h-[48px] px-3 py-2 bg-[#16B8B0] hover:bg-[#129c95] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-98 cursor-pointer"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span className="text-center leading-tight">Escanear Folio</span>
            </button>
          )}

          {onOpenOcrInstructivo && (
            <button
              type="button"
              onClick={onOpenOcrInstructivo}
              className="min-h-[48px] px-3 py-2 bg-[#1765D1] hover:bg-[#1252B5] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-98 cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span className="text-center leading-tight">Escanear Instructivo</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'lista' ? (
        <DespachosListView
          dispatches={dispatches}
          onSelectDispatch={onSelectDispatch}
          onNewDispatch={onNewDispatch}
          userRole={userRole}
          hideHeader={true}
        />
      ) : (
        <CalendarioPorPlantaView
          dispatches={dispatches}
          alerts={alerts}
          onSelectDispatch={id => onSelectDispatch(id)}
        />
      )}
    </div>
  );
};
