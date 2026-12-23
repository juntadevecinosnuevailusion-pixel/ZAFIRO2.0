import React, { useState, useMemo, useEffect } from 'react';
import {
  Keyboard,
  X,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Plus,
  Trash2,
  FileText,
  Sparkles,
  ShieldCheck,
  Check
} from 'lucide-react';
import { RequestedPallet, Dispatch, FolioValidationItemResult } from '../../types';
import { folioValidationService } from '../../services/folioValidationService';

interface FolioManualEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmFolios: (pallets: Array<Partial<RequestedPallet>>) => void;
  clientId: string;
  exporterId: string;
  plantId: string;
  allDispatches?: Dispatch[];
}

export const FolioManualEntryModal: React.FC<FolioManualEntryModalProps> = ({
  isOpen,
  onClose,
  onConfirmFolios,
  clientId,
  exporterId,
  plantId,
  allDispatches = []
}) => {
  const [entryMode, setEntryMode] = useState<'BATCH' | 'ROW'>('BATCH');
  const [batchText, setBatchText] = useState('');
  const [defaultEspecie, setDefaultEspecie] = useState('CEREZAS');
  const [defaultVariedad, setDefaultVariedad] = useState('LAPINS');
  const [defaultCalibre, setDefaultCalibre] = useState('2JD');
  const [defaultCajas, setDefaultCajas] = useState(160);

  // For individual row entry
  const [singleFolio, setSingleFolio] = useState('');
  const [singleEspecie, setSingleEspecie] = useState('CEREZAS');
  const [singleVariedad, setSingleVariedad] = useState('LAPINS');
  const [singleCalibre, setSingleCalibre] = useState('2JD');
  const [singleCajas, setSingleCajas] = useState(160);
  const [addedList, setAddedList] = useState<Array<Partial<RequestedPallet>>>([]);
  const [validationMap, setValidationMap] = useState<Record<string, FolioValidationItemResult>>({});
  const [cleaningAuditNotice, setCleaningAuditNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  // Parse batch text
  const parsedBatchFolios = useMemo(() => {
    if (!batchText.trim()) return { total: 0, rawTokens: [], unique: [], duplicates: [] };
    const tokens = batchText
      .split(/[\r\n,;\t ]+/)
      .map(t => t.trim().toUpperCase())
      .filter(t => t.length > 0);

    const seen = new Set<string>();
    const duplicates: string[] = [];
    const unique: string[] = [];

    tokens.forEach(t => {
      if (seen.has(t)) {
        if (!duplicates.includes(t)) duplicates.push(t);
      } else {
        seen.add(t);
        unique.push(t);
      }
    });

    return {
      total: tokens.length,
      rawTokens: tokens,
      unique,
      duplicates
    };
  }, [batchText]);

  // Real-time validate folios whenever parsed or added
  useEffect(() => {
    const foliosToValidate = entryMode === 'BATCH'
      ? parsedBatchFolios.unique
      : addedList.map(p => p.folio || '').filter(Boolean);

    if (foliosToValidate.length === 0) {
      setValidationMap({});
      return;
    }

    const runValidation = async () => {
      const summary = await folioValidationService.validateBatch(
        foliosToValidate.map(f => ({ folio: f })),
        { clientId, exporterId, plantId, allDispatches }
      );

      const map: Record<string, FolioValidationItemResult> = {};
      summary.items.forEach(item => {
        map[item.folio] = item;
      });
      setValidationMap(map);
    };

    runValidation();
  }, [batchText, addedList, entryMode, clientId, allDispatches]);

  const handleCleanDuplicatesAndAudit = () => {
    if (entryMode === 'BATCH') {
      const { cleanedList, removedCount } = folioValidationService.cleanupDuplicatesAndAudit(
        parsedBatchFolios.rawTokens,
        {
          clientId,
          reason: 'Depuración auditada de folios duplicados en digitación masiva'
        }
      );
      setBatchText(cleanedList.join('\n'));
      setCleaningAuditNotice(`Se eliminaron ${removedCount} duplicados y se registró el evento de auditoría en ZAFIRO.`);
    } else {
      const folios = addedList.map(p => p.folio || '').filter(Boolean);
      const { cleanedList, removedCount } = folioValidationService.cleanupDuplicatesAndAudit(
        folios,
        {
          clientId,
          reason: 'Depuración auditada de folios duplicados en digitación fila a fila'
        }
      );
      const seen = new Set<string>();
      const deduplicatedPallets: Array<Partial<RequestedPallet>> = [];
      addedList.forEach(p => {
        if (p.folio && !seen.has(p.folio) && cleanedList.includes(p.folio)) {
          seen.add(p.folio);
          deduplicatedPallets.push(p);
        }
      });
      setAddedList(deduplicatedPallets);
      setCleaningAuditNotice(`Se eliminaron ${removedCount} duplicados y se registró el evento de auditoría.`);
    }

    setTimeout(() => setCleaningAuditNotice(null), 4000);
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = singleFolio.trim().toUpperCase();
    if (!clean) return;

    if (addedList.some(p => p.folio === clean)) {
      alert(`El folio ${clean} ya está en la lista actual.`);
      return;
    }

    setAddedList(prev => [
      ...prev,
      {
        id: crypto.randomUUID(),
        folio: clean,
        speciesName: singleEspecie.toUpperCase(),
        varietyName: singleVariedad.toUpperCase(),
        caliber: singleCalibre.toUpperCase(),
        boxes: singleCajas,
        origin: 'MANUAL',
        clientId,
        exporterId,
        plantId
      }
    ]);

    setSingleFolio('');
  };

  const handleConfirm = () => {
    if (entryMode === 'BATCH') {
      if (!parsedBatchFolios.unique || parsedBatchFolios.unique.length === 0) {
        alert('Ingrese al menos un número de folio.');
        return;
      }

      const items: Array<Partial<RequestedPallet>> = parsedBatchFolios.unique.map(f => ({
        id: crypto.randomUUID(),
        folio: f,
        speciesName: defaultEspecie.toUpperCase(),
        varietyName: defaultVariedad.toUpperCase(),
        caliber: defaultCalibre.toUpperCase(),
        boxes: defaultCajas,
        origin: 'MANUAL',
        clientId,
        exporterId,
        plantId
      }));

      onConfirmFolios(items);
    } else {
      if (addedList.length === 0) {
        alert('Agregue al menos un folio a la lista.');
        return;
      }
      onConfirmFolios(addedList);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] border border-[#A8B5C4] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#004DB3] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Keyboard className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Digitar Folios Informados por Cliente
              </h2>
              <p className="text-xs text-blue-100">
                Pegue un listado de folios desde correo, WhatsApp o ERP, o digítelos uno a uno
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="px-6 pt-4 flex gap-2 border-b border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setEntryMode('BATCH')}
            className={`pb-3 px-3 text-xs font-bold font-mono transition border-b-2 flex items-center gap-2 ${
              entryMode === 'BATCH'
                ? 'border-[#004DB3] text-[#004DB3]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Pegar Listado Masivo</span>
          </button>

          <button
            type="button"
            onClick={() => setEntryMode('ROW')}
            className={`pb-3 px-3 text-xs font-bold font-mono transition border-b-2 flex items-center gap-2 ${
              entryMode === 'ROW'
                ? 'border-[#004DB3] text-[#004DB3]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Uno a Uno</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {entryMode === 'BATCH' ? (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1">
                  Pegue aquí los folios a despachar:
                </label>
                <textarea
                  rows={6}
                  value={batchText}
                  onChange={e => setBatchText(e.target.value)}
                  placeholder="Pegue aquí folios separados por salto de línea, coma o espacio:&#10;789001&#10;789002&#10;789003"
                  className="w-full p-3 border border-slate-300 rounded-2xl font-mono text-xs focus:border-[#004DB3] focus:outline-none bg-slate-50"
                />
              </div>

              {/* Parsing Feedback & Duplicate Cleanup */}
              {parsedBatchFolios.total > 0 && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-blue-50/80 border border-blue-200 rounded-2xl text-xs space-y-2">
                    <div className="flex items-center justify-between font-bold text-blue-950">
                      <span>Total detectados en texto: {parsedBatchFolios.total}</span>
                      <span className="text-[#004DB3] font-mono">
                        Únicos a procesar: {parsedBatchFolios.unique.length}
                      </span>
                    </div>

                    {parsedBatchFolios.duplicates.length > 0 && (
                      <div className="pt-2 border-t border-blue-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-amber-800 font-medium">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>
                            {parsedBatchFolios.duplicates.length} folios repetidos detectados: ({parsedBatchFolios.duplicates.slice(0, 3).join(', ')}{parsedBatchFolios.duplicates.length > 3 ? '...' : ''})
                          </span>
                        </div>
                        <button
                          type="button"
                          id="btn-clean-duplicates-batch"
                          onClick={handleCleanDuplicatesAndAudit}
                          className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-[11px] font-bold font-mono flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Depurar Duplicados con Auditoría</span>
                        </button>
                      </div>
                    )}

                    {cleaningAuditNotice && (
                      <div className="p-2 bg-emerald-100 border border-emerald-300 rounded-xl text-[11px] text-emerald-900 font-bold flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-emerald-700" />
                        <span>{cleaningAuditNotice}</span>
                      </div>
                    )}
                  </div>

                  {/* Real-time preview of parsed batch folios */}
                  <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-[160px] overflow-y-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 text-slate-700 font-mono text-[10px] uppercase sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-1.5">#</th>
                          <th className="px-3 py-1.5">Folio</th>
                          <th className="px-3 py-1.5">Estado en ZAFIRO</th>
                          <th className="px-3 py-1.5">Observación</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono">
                        {parsedBatchFolios.unique.slice(0, 20).map((f, idx) => {
                          const val = validationMap[f];
                          return (
                            <tr key={f} className={val?.status === 'YA_DESPACHADO' ? 'bg-rose-50/70' : 'hover:bg-slate-50'}>
                              <td className="px-3 py-1.5 text-slate-400">{idx + 1}</td>
                              <td className="px-3 py-1.5 font-bold text-slate-900">{f}</td>
                              <td className="px-3 py-1.5">
                                {val ? (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-block ${
                                      val.status === 'NUEVO'
                                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                        : val.status === 'YA_DESPACHADO'
                                          ? 'bg-rose-100 text-rose-900 border border-rose-300'
                                          : val.status === 'EN_PROCESO'
                                            ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                                    }`}
                                  >
                                    {val.badgeLabel || val.status}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">Verificando...</span>
                                )}
                              </td>
                              <td className="px-3 py-1.5 text-[11px] font-sans text-slate-600">
                                {val ? val.message : 'Consultando ZAFIRO...'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Default metadata for batch */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <span className="text-[11px] font-mono text-slate-600 font-bold uppercase block">
                  Valores por defecto para el lote:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">Especie</label>
                    <input
                      type="text"
                      value={defaultEspecie}
                      onChange={e => setDefaultEspecie(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">Variedad</label>
                    <input
                      type="text"
                      value={defaultVariedad}
                      onChange={e => setDefaultVariedad(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">Calibre</label>
                    <input
                      type="text"
                      value={defaultCalibre}
                      onChange={e => setDefaultCalibre(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-1">Cajas</label>
                    <input
                      type="number"
                      value={defaultCajas}
                      onChange={e => setDefaultCajas(parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl font-mono text-center"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={handleAddSingle} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <div className="col-span-2">
                    <label className="text-[10px] font-mono text-slate-600 font-bold block mb-1">
                      N° Folio *
                    </label>
                    <input
                      type="text"
                      value={singleFolio}
                      onChange={e => setSingleFolio(e.target.value)}
                      placeholder="Ej: 890123"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl font-mono font-bold uppercase text-blue-900 focus:border-[#004DB3] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-slate-600 block mb-1">Especie</label>
                    <input
                      type="text"
                      value={singleEspecie}
                      onChange={e => setSingleEspecie(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-xl font-semibold uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-slate-600 block mb-1">Variedad</label>
                    <input
                      type="text"
                      value={singleVariedad}
                      onChange={e => setSingleVariedad(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-xl font-semibold uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-slate-600 block mb-1">Cajas</label>
                    <input
                      type="number"
                      value={singleCajas}
                      onChange={e => setSingleCajas(parseInt(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-xl font-mono text-center"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Agregar a la Lista</span>
                  </button>
                </div>
              </form>

              {/* Added list */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-800">
                  Folios en esta lista ({addedList.length})
                </span>
                <div className="border border-slate-200 rounded-2xl overflow-y-auto max-h-[220px]">
                  {addedList.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400 font-mono">
                      No ha agregado folios todavía
                    </div>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 text-slate-700 font-mono text-[10px] uppercase border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Folio</th>
                          <th className="px-3 py-2">Especie / Variedad</th>
                          <th className="px-3 py-2">Cajas</th>
                          <th className="px-3 py-2 text-right">Quitar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {addedList.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-mono text-slate-400">{idx + 1}</td>
                            <td className="px-3 py-2 font-mono font-bold text-slate-900">{item.folio}</td>
                            <td className="px-3 py-2">
                              {item.speciesName} • {item.varietyName}
                            </td>
                            <td className="px-3 py-2 font-mono">{item.boxes}</td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => setAddedList(prev => prev.filter(p => p.id !== item.id))}
                                className="text-rose-600 hover:bg-rose-50 p-1 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            id="btn-confirm-manual-folios"
            onClick={handleConfirm}
            className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              Confirmar e Incorporar{' '}
              {entryMode === 'BATCH'
                ? `${parsedBatchFolios.unique?.length || 0} Folios`
                : `${addedList.length} Folios`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
