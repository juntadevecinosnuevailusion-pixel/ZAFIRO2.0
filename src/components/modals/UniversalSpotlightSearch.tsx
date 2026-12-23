import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Truck,
  Box,
  FileText,
  History,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Command,
  CornerDownLeft
} from 'lucide-react';
import { Dispatch } from '../../types';
import { formatExporterName } from '../../utils/formatters';

interface UniversalSpotlightSearchProps {
  isOpen: boolean;
  onClose: () => void;
  dispatches: Dispatch[];
  onSelectDispatch: (dispatchId: string, initialStep?: string) => void;
  onOpenFolioAudit: (folio: string) => void;
}

export const UniversalSpotlightSearch: React.FC<UniversalSpotlightSearchProps> = ({
  isOpen,
  onClose,
  dispatches,
  onSelectDispatch,
  onOpenFolioAudit
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  // Keyboard shortcut listener (Escape to close)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cleanQuery = query.trim().toLowerCase();

  // Search matches
  const matchedDispatches = cleanQuery
    ? dispatches.filter(d => {
        return (
          d.correlativo.toLowerCase().includes(cleanQuery) ||
          d.numeroInstructivo.toLowerCase().includes(cleanQuery) ||
          (d.numeroContenedor && d.numeroContenedor.toLowerCase().includes(cleanQuery)) ||
          (d.patenteCamion && d.patenteCamion.toLowerCase().includes(cleanQuery)) ||
          (d.empresaTransporte && d.empresaTransporte.toLowerCase().includes(cleanQuery)) ||
          (d.nombreConductor && d.nombreConductor.toLowerCase().includes(cleanQuery)) ||
          (d.plantName && d.plantName.toLowerCase().includes(cleanQuery)) ||
          (d.plantCode && d.plantCode.toLowerCase().includes(cleanQuery))
        );
      }).slice(0, 5)
    : [];

  // Match Pallet folios inside dispatches
  const matchedFolios: Array<{
    folio: string;
    dispatch: Dispatch;
    especie?: string;
    variedad?: string;
    slotNumber?: number;
  }> = [];

  if (cleanQuery) {
    dispatches.forEach(d => {
      d.pallets?.forEach(p => {
        if (p.folio && p.folio.toLowerCase().includes(cleanQuery)) {
          if (!matchedFolios.some(m => m.folio.toLowerCase() === p.folio.toLowerCase())) {
            matchedFolios.push({
              folio: p.folio,
              dispatch: d,
              especie: p.especie,
              variedad: p.variedad,
              slotNumber: p.slotNumber
            });
          }
        }
      });
    });
  }

  const isPureFolioCandidate = cleanQuery.length >= 3 && /^[a-zA-Z0-9_-]+$/.test(cleanQuery);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="p-4 border-b border-slate-200 flex items-center gap-3 bg-slate-50/70">
          <Search className="w-5 h-5 text-[#004DB3] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar por N° Despacho, Contenedor, Patente, Instructivo o Folio de Pallet..."
            className="flex-1 bg-transparent text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 text-[11px] text-slate-400 font-mono">
            <span className="px-1.5 py-0.5 bg-slate-200 text-slate-600 rounded">ESC</span>
            <span>para cerrar</span>
          </div>
        </div>

        {/* Results Body */}
        <div className="overflow-y-auto p-4 space-y-4 divide-y divide-slate-100">
          {/* Direct Folio 7-Point Audit Prompt */}
          {isPureFolioCandidate && (
            <div
              onClick={() => {
                onOpenFolioAudit(query.trim());
                onClose();
              }}
              className="p-3 bg-indigo-50/80 hover:bg-indigo-100/90 border border-indigo-200 rounded-xl flex items-center justify-between cursor-pointer transition group shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-indigo-900 uppercase">
                      Auditoría Inmediata de Folio (7 Puntos)
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black bg-indigo-200 text-indigo-900">
                      {query.trim().toUpperCase()}
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-700">
                    Consultar trazabilidad de recepción, solicitud, andén, chofer, contenedor, temperatura y sellos.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 group-hover:translate-x-1 transition">
                <span>Auditar</span>
                <CornerDownLeft className="w-4 h-4" />
              </div>
            </div>
          )}

          {/* Section: Matched Dispatches */}
          {matchedDispatches.length > 0 && (
            <div className="pt-3 first:pt-0 space-y-2">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 uppercase font-mono">
                <Truck className="w-3.5 h-3.5 text-[#004DB3]" />
                <span>Despachos Encontrados ({matchedDispatches.length})</span>
              </div>
              <div className="space-y-1.5">
                {matchedDispatches.map(d => (
                  <div
                    key={d.id}
                    onClick={() => {
                      onSelectDispatch(d.id);
                      onClose();
                    }}
                    className="p-3 rounded-xl border border-slate-200 hover:border-[#004DB3] hover:bg-blue-50/40 cursor-pointer transition flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#004DB3] flex items-center justify-center font-mono font-black text-xs">
                        {d.correlativo ? d.correlativo.split('-').pop() : 'NEW'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-[#004DB3] text-xs">
                            {d.correlativo || 'DESPACHO PENDIENTE'}
                          </span>
                          <span className="font-mono text-xs text-slate-700 font-bold">
                            [{d.numeroInstructivo}]
                          </span>
                          <span
                            className={`px-2 py-0.2 rounded-full text-[10px] font-bold ${
                              d.status === 'Cerrado' || d.status === 'Validado'
                                ? 'bg-emerald-100 text-emerald-800'
                                : d.status === 'En proceso'
                                ? 'bg-blue-100 text-blue-800'
                                : d.status === 'Con alerta'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {d.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {formatExporterName(d.exportadora)} • CTN:{' '}
                          <span className="font-mono font-bold text-slate-900">
                            {d.numeroContenedor || 'Sin CTN'}
                          </span>{' '}
                          • Patente: <span className="font-mono">{d.patenteCamion || 'Pendiente'}</span>
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#004DB3] group-hover:translate-x-1 transition shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: Matched Pallets Folios */}
          {matchedFolios.length > 0 && (
            <div className="pt-3 space-y-2">
              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 uppercase font-mono">
                <Box className="w-3.5 h-3.5 text-emerald-600" />
                <span>Folios de Pallet Encontrados ({matchedFolios.length})</span>
              </div>
              <div className="space-y-1.5">
                {matchedFolios.slice(0, 6).map((item, idx) => (
                  <div
                    key={`${item.folio}-${idx}`}
                    onClick={() => {
                      onOpenFolioAudit(item.folio);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 cursor-pointer transition flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-mono font-bold text-xs">
                        #{item.slotNumber || idx + 1}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-slate-900 text-xs tracking-wider">
                            FOLIO {item.folio}
                          </span>
                          {item.especie && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                              {item.especie} {item.variedad ? `(${item.variedad})` : ''}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Asignado a Despacho:{' '}
                          <span className="font-mono font-bold text-blue-900">
                            {item.dispatch.correlativo || item.dispatch.numeroInstructivo}
                          </span>{' '}
                          ({item.dispatch.status})
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 group-hover:translate-x-1 transition">
                      <span>Ver Trazabilidad</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty state when query produces no matches */}
          {cleanQuery && matchedDispatches.length === 0 && matchedFolios.length === 0 && (
            <div className="py-8 text-center space-y-2">
              <Search className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs text-slate-600 font-medium">
                No se encontraron despachos o folios coincidentes con &quot;{query}&quot;.
              </p>
              <p className="text-[11px] text-slate-400">
                Puedes probar buscando por número de contenedor, patente del camión o consultar la auditoría histórica del folio.
              </p>
            </div>
          )}

          {/* Initial Helper / Hints */}
          {!cleanQuery && (
            <div className="py-6 text-center space-y-3">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 text-[#004DB3] mb-1">
                <Command className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">
                Buscador Universal de ZAFIRO Logistic & Cargo
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Escribe un <strong>N° de Contenedor</strong> (ej. HLXU), <strong>Patente</strong> (ej. ABCD-12),{' '}
                <strong>N° Despacho</strong> o un <strong>Folio de Pallet</strong> para acceder de inmediato.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {dispatches.slice(0, 3).map(d => (
                  <button
                    key={d.id}
                    onClick={() => {
                      onSelectDispatch(d.id);
                      onClose();
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-mono font-bold rounded-lg transition"
                  >
                    {d.correlativo || d.numeroInstructivo}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
