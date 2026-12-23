/**
 * ZAFIRO 2.0 — MÓDULO DE CARGA Y ESTIBA – CONSOLIDACIÓN
 */

import React from 'react';
import {
  Box,
  ArrowLeft
} from 'lucide-react';
import { UserAccount, Plant, Dispatch } from '../../types';
import { DespachoConsolidacion } from '../DespachoConsolidacion';

interface CargaConsolidacionModuleProps {
  currentUser?: UserAccount | null;
  activePlant?: Plant;
  dispatches: Dispatch[];
  selectedDispatchId: string;
  onSelectDispatch: (id: string) => void;
  onBackToSelector: () => void;
}

export const CargaConsolidacionModule: React.FC<CargaConsolidacionModuleProps> = ({
  currentUser,
  activePlant,
  dispatches,
  selectedDispatchId,
  onSelectDispatch,
  onBackToSelector
}) => {
  const activeDispatch = dispatches.find(d => d.id === selectedDispatchId) || dispatches[0];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 animate-fadeIn">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToSelector}
            className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
            title="Volver al Selector"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                Función 03
              </span>
              <h1 className="text-lg font-black text-slate-900">Carga & Estiba – Consolidación</h1>
            </div>
            <p className="text-xs text-slate-500">
              Asignación física PUNTA / ESPEJO, orden de carga y registro de termógrafos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedDispatchId}
            onChange={e => onSelectDispatch(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-purple-600"
          >
            {dispatches.map(d => (
              <option key={d.id} value={d.id}>
                Despacho / Contenedor: {d.correlativo || d.id} ({d.numeroContenedor || 'S/C'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Embedded DespachoConsolidacion */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden p-6">
        {activeDispatch ? (
          <DespachoConsolidacion
            onScanOcrRequest={async () => null}
          />
        ) : (
          <div className="p-12 text-center space-y-3">
            <Box className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No hay despachos seleccionados para consolidación</p>
          </div>
        )}
      </div>
    </div>
  );
};
