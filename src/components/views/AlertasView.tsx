import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Info,
  CheckCircle2,
  Clock,
  ArrowRight,
  Filter,
  ShieldAlert
} from 'lucide-react';
import { AlertItem, AlertSeverity, AlertStatus } from '../../types';

interface AlertasViewProps {
  alerts: AlertItem[];
  onUpdateAlertStatus: (alertId: string, status: AlertStatus, resolutionNote?: string) => void;
  onSelectDispatch: (id: string) => void;
}

export const AlertasView: React.FC<AlertasViewProps> = ({
  alerts,
  onUpdateAlertStatus,
  onSelectDispatch
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');

  const filtered = alerts.filter(a => {
    const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
    const matchSeverity = severityFilter === 'ALL' || a.severity === severityFilter;
    return matchStatus && matchSeverity;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-5 h-5 text-[#C80D26]" />
            <h2 className="text-xl font-bold text-[#004DB3] tracking-tight">Módulo de Errores, Alertas y Discrepancias</h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Detección automática de inconsistencias en packing list, folios duplicados, fallas de temperatura o sellos faltantes.
          </p>
        </div>

        {/* Filters */}
        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:items-center gap-2">
          <select
            id="filter-alert-status"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-xl text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none font-medium"
          >
            <option value="ALL">Todos los Estados</option>
            <option value="Pendiente">Pendiente</option>
            <option value="En revisión">En revisión</option>
            <option value="Resuelto">Resuelto</option>
          </select>

          <select
            id="filter-alert-severity"
            value={severityFilter}
            onChange={e => setSeverityFilter(e.target.value)}
            className="h-10 px-3 bg-white border border-[#E2E8F0] rounded-xl text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none font-medium"
          >
            <option value="ALL">Todas las Severidades</option>
            <option value="CRITICAL">Crítica</option>
            <option value="WARNING">Advertencia</option>
            <option value="INFO">Informativa</option>
          </select>
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-3.5">
        {filtered.length > 0 ? (
          filtered.map(alert => {
            const isCritical = alert.severity === 'CRITICAL';
            const isWarning = alert.severity === 'WARNING';

            let cardClasses = 'bg-white border border-[#E2E8F0]';
            let iconColor = 'text-[#004DB3]';
            let badgeBg = 'bg-[#00A6FF]/15 text-[#006099] border border-[#00A6FF]/40';

            if (isCritical) {
              cardClasses = 'bg-red-50/50 border-2 border-[#C80D26]';
              iconColor = 'text-[#C80D26]';
              badgeBg = 'bg-[#C80D26]/15 text-[#C80D26] border border-[#C80D26]/40';
            } else if (isWarning) {
              cardClasses = 'bg-amber-50/50 border-2 border-amber-400';
              iconColor = 'text-amber-600';
              badgeBg = 'bg-amber-100 text-amber-900 border border-amber-300';
            }

            return (
              <div
                key={alert.id}
                className={`${cardClasses} rounded-2xl p-4 sm:p-5 shadow-xs transition space-y-3`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 shrink-0">
                      {isCritical ? (
                        <AlertOctagon className={`w-5 h-5 ${iconColor}`} />
                      ) : isWarning ? (
                        <AlertTriangle className={`w-5 h-5 ${iconColor}`} />
                      ) : (
                        <Info className={`w-5 h-5 ${iconColor}`} />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase ${badgeBg}`}>
                          {alert.severity}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900">{alert.title}</h4>
                      </div>
                      <p className="text-xs text-slate-700 mt-1 font-medium">{alert.description}</p>
                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600 mt-2 font-mono">
                        <span>Despacho: <strong className="text-slate-900">{alert.correlativo}</strong></span>
                        <span>•</span>
                        <span>Inst: <strong className="text-slate-900">{alert.numeroInstructivo}</strong></span>
                        <span>•</span>
                        <span>CTN: <strong className="text-slate-900">{alert.numeroContenedor || 'N/A'}</strong></span>
                        <span>•</span>
                        <span className="text-slate-500">{alert.createdAt}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions & Status Dropdown */}
                  <div className="flex items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E2E8F0] w-full sm:w-auto justify-end">
                    <select
                      value={alert.status}
                      onChange={e => onUpdateAlertStatus(alert.id, e.target.value as AlertStatus)}
                      className={`h-10 px-3 rounded-xl text-xs font-bold border focus:outline-none cursor-pointer ${
                        alert.status === 'Resuelto'
                          ? 'bg-[#6DB300]/15 text-[#3d6600] border-[#6DB300]/50'
                          : alert.status === 'En revisión'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-[#C80D26]/15 text-[#C80D26] border-[#C80D26]/50'
                      }`}
                    >
                      <option value="Pendiente">Pendiente</option>
                      <option value="En revisión">En revisión</option>
                      <option value="Resuelto">Resuelto</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => onSelectDispatch(alert.dispatchId)}
                      className="h-10 px-3.5 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition shadow-xs cursor-pointer"
                    >
                      <span>Ir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {alert.resolutionNotes && (
                  <div className="pt-2 border-t border-[#A8B5C4]/40 text-[11px] text-slate-700">
                    <strong className="text-slate-900">Nota de Resolución:</strong> {alert.resolutionNotes}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="p-10 text-center bg-white rounded-2xl border border-[#A8B5C4] space-y-2 shadow-xs">
            <CheckCircle2 className="w-10 h-10 text-[#6DB300] mx-auto" />
            <h4 className="text-sm font-bold text-slate-900">No hay alertas activas en esta vista</h4>
            <p className="text-xs text-slate-600">Todas las discrepancias han sido resueltas o no hay incidentes reportados.</p>
          </div>
        )}
      </div>
    </div>
  );
};
