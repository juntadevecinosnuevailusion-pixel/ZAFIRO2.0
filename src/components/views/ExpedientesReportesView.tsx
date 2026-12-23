/**
 * ZAFIRO 2.0 — VISTA UNIFICADA DE EXPEDIENTES & REPORTES
 * Fusiona Expedientes & Guías y Reportes de Cierre en una sola sección
 * con pestañas internas.
 */

import React, { useState } from 'react';
import { FolderArchive, BarChart3 } from 'lucide-react';
import { Dispatch } from '../../types';
import { DocumentosView } from './DocumentosView';
import { ReportesView } from './ReportesView';

interface ExpedientesReportesViewProps {
  dispatches: Dispatch[];
  onSelectDispatch: (id: string, step?: string) => void;
  onSelectDispatchForReport: (id: string) => void;
}

export const ExpedientesReportesView: React.FC<ExpedientesReportesViewProps> = ({
  dispatches,
  onSelectDispatch,
  onSelectDispatchForReport
}) => {
  const [activeTab, setActiveTab] = useState<'expedientes' | 'reportes'>('expedientes');

  return (
    <div className="space-y-6">
      {/* Header with Sub-tabs */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FolderArchive className="w-5 h-5 text-[#004DB3]" />
            <h2 className="text-xl font-bold text-[#004DB3] tracking-tight">Expedientes & Reportes de Cierre</h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Gestión documental de transporte, guías de despacho y reportes oficiales de cierre operacional.
          </p>
        </div>

        {/* Sub-tabs */}
        <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('expedientes')}
            className={`px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'expedientes'
                ? 'bg-white text-[#004DB3] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>Expedientes & Guías</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reportes')}
            className={`px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'reportes'
                ? 'bg-white text-[#004DB3] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Reportes de Cierre</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'expedientes' ? (
        <DocumentosView
          dispatches={dispatches}
          onSelectDispatch={onSelectDispatch}
        />
      ) : (
        <ReportesView
          dispatches={dispatches}
          onSelectDispatchForReport={onSelectDispatchForReport}
        />
      )}
    </div>
  );
};
