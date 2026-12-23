import React, { useState, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  ArrowRight,
  Filter,
  Check,
  RefreshCw,
  Search,
  HelpCircle
} from 'lucide-react';
import ExcelJS from 'exceljs';
import {
  RequestedPallet,
  Dispatch,
  FolioBatchValidationSummary,
  FolioValidationItemResult
} from '../../types';
import { folioValidationService } from '../../services/folioValidationService';

interface FolioFileImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmImport: (importedPallets: Array<Partial<RequestedPallet>>) => void;
  clientId: string;
  exporterId: string;
  plantId: string;
  allDispatches?: Dispatch[];
}

export const FolioFileImportModal: React.FC<FolioFileImportModalProps> = ({
  isOpen,
  onClose,
  onConfirmImport,
  clientId,
  exporterId,
  plantId,
  allDispatches = []
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [workbook, setWorkbook] = useState<ExcelJS.Workbook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [availableHeaders, setAvailableHeaders] = useState<string[]>([]);

  // Column mapping states
  const [colFolio, setColFolio] = useState<string>('');
  const [colEspecie, setColEspecie] = useState<string>('');
  const [colVariedad, setColVariedad] = useState<string>('');
  const [colCalibre, setColCalibre] = useState<string>('');
  const [colCajas, setColCajas] = useState<string>('');

  // Validation results
  const [isValidating, setIsValidating] = useState(false);
  const [validationSummary, setValidationSummary] = useState<FolioBatchValidationSummary | null>(null);
  const [parsedPallets, setParsedPallets] = useState<Array<Partial<RequestedPallet>>>([]);

  // Filter in preview table
  const [tableFilter, setTableFilter] = useState<'ALL' | 'NUEVO' | 'OBSERVADO' | 'ERROR'>('ALL');
  const [filterSearch, setFilterSearch] = useState('');

  // Options
  const [excludeDuplicates, setExcludeDuplicates] = useState(true);
  const [excludeAlreadyDispatched, setExcludeAlreadyDispatched] = useState(true);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(arrayBuffer);
      setWorkbook(wb);

      const names: string[] = [];
      wb.eachSheet((sheet) => {
        names.push(sheet.name);
      });
      setSheetNames(names);
      if (names.length > 0) {
        selectAndParseSheet(wb, names[0]);
      }
    } catch (err) {
      console.error('Error leyendo archivo Excel:', err);
      alert('Error al leer el archivo. Asegúrese de que sea un archivo Excel (.xlsx) válido.');
    }
  };

  const selectAndParseSheet = (wb: ExcelJS.Workbook, sheetName: string) => {
    setSelectedSheet(sheetName);
    const ws = wb.getWorksheet(sheetName);
    if (!ws) return;

    const json: Record<string, any>[] = [];
    let headers: string[] = [];

    ws.eachRow((row, rowNumber) => {
      const values = (row.values as any[]).slice(1);
      if (rowNumber === 1) {
        headers = values.map(v => String(v || '').trim());
      } else {
        const rowObj: Record<string, any> = {};
        headers.forEach((h, idx) => {
          rowObj[h || `col_${idx + 1}`] = values[idx] !== undefined ? values[idx] : '';
        });
        json.push(rowObj);
      }
    });

    if (json.length === 0) {
      alert('La hoja seleccionada está vacía.');
      return;
    }

    setRawRows(json);
    const detectedHeaders = Object.keys(json[0] || {});
    setAvailableHeaders(detectedHeaders);

    // Auto-detect columns
    const findMatchingHeader = (patterns: string[]) => {
      return detectedHeaders.find(h => {
        const norm = h.toLowerCase().trim();
        return patterns.some(p => norm.includes(p));
      }) || '';
    };

    const detectedFolio = findMatchingHeader(['folio', 'pallet', 'plt', 'nro', 'codigo', 'código', 'id']);
    const detectedEspecie = findMatchingHeader(['especie', 'species', 'fruta']);
    const detectedVariedad = findMatchingHeader(['variedad', 'variety', 'var']);
    const detectedCalibre = findMatchingHeader(['calibre', 'size', 'cal']);
    const detectedCajas = findMatchingHeader(['cajas', 'boxes', 'cantidad', 'cant', 'bxs']);

    setColFolio(detectedFolio || headers[0] || '');
    setColEspecie(detectedEspecie);
    setColVariedad(detectedVariedad);
    setColCalibre(detectedCalibre);
    setColCajas(detectedCajas);

    // Trigger validation with detected columns
    runBatchValidation(json, detectedFolio || headers[0] || '', detectedEspecie, detectedVariedad, detectedCalibre, detectedCajas);
  };

  const runBatchValidation = async (
    rows: any[],
    folioKey: string,
    espKey?: string,
    varKey?: string,
    calKey?: string,
    cajasKey?: string
  ) => {
    if (!folioKey || rows.length === 0) return;

    setIsValidating(true);

    const candidates: Array<Partial<RequestedPallet>> = [];
    const seenFoliosInFile = new Set<string>();

    rows.forEach(r => {
      const rawVal = r[folioKey];
      if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
        const cleanFolio = String(rawVal).trim().toUpperCase();
        candidates.push({
          id: crypto.randomUUID(),
          folio: cleanFolio,
          speciesName: espKey && r[espKey] ? String(r[espKey]).toUpperCase() : 'CEREZAS',
          varietyName: varKey && r[varKey] ? String(r[varKey]).toUpperCase() : 'LAPINS',
          caliber: calKey && r[calKey] ? String(r[calKey]).toUpperCase() : '2JD',
          boxes: cajasKey && !isNaN(parseInt(r[cajasKey])) ? parseInt(r[cajasKey]) : 160,
          origin: 'EXCEL',
          clientId,
          exporterId,
          plantId
        });
      }
    });

    setParsedPallets(candidates);

    // Run batch validation against ZAFIRO database
    const summary = await folioValidationService.validateBatch(
      candidates.map(c => ({ folio: c.folio || '' })),
      {
        clientId,
        exporterId,
        plantId,
        allDispatches
      }
    );

    setValidationSummary(summary);
    setIsValidating(false);
  };

  const handleApplyNewMapping = () => {
    runBatchValidation(rawRows, colFolio, colEspecie, colVariedad, colCalibre, colCajas);
  };

  const handleConfirm = () => {
    if (!validationSummary) return;

    // Filter out based on options
    let toImport = parsedPallets.filter((p, idx) => {
      const result = validationSummary.items[idx];
      if (!result) return false;

      if (excludeDuplicates && result.status === 'DUPLICADO_CARGA_ACTUAL') {
        return false;
      }
      if (excludeAlreadyDispatched && result.status === 'YA_DESPACHADO') {
        return false;
      }
      return true;
    });

    if (toImport.length === 0) {
      alert('No hay folios válidos seleccionados para importar con los filtros actuales.');
      return;
    }

    onConfirmImport(toImport);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] border border-[#A8B5C4] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#004DB3] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Importar Folios desde Archivo Excel o CSV
              </h2>
              <p className="text-xs text-blue-100">
                Carga masiva de la lista de pallets que el cliente o exportadora informa a despachar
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

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* File Picker */}
          {!fileName ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#A8B5C4] hover:border-[#004DB3] rounded-3xl p-10 text-center space-y-3 bg-slate-50 hover:bg-blue-50/40 transition cursor-pointer"
            >
              <div className="w-14 h-14 rounded-2xl bg-[#004DB3]/10 text-[#004DB3] flex items-center justify-center mx-auto">
                <Upload className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  Haga clic para seleccionar o arrastre su archivo Excel o CSV
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Formatos compatibles: .xlsx, .xls, .csv • ZAFIRO detectará automáticamente las columnas
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* File Info & Sheet Switcher */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold font-mono text-xs">
                    XLS
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 font-mono">{fileName}</h4>
                    <p className="text-xs text-slate-500">
                      {rawRows.length} filas detectadas • Hoja actual:{' '}
                      <strong>{selectedSheet}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {sheetNames.length > 1 && (
                    <select
                      value={selectedSheet}
                      onChange={e => workbook && selectAndParseSheet(workbook, e.target.value)}
                      className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800"
                    >
                      {sheetNames.map(s => (
                        <option key={s} value={s}>
                          Hoja: {s}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setFileName(null);
                      setWorkbook(null);
                      setRawRows([]);
                      setValidationSummary(null);
                    }}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Cambiar Archivo</span>
                  </button>
                </div>
              </div>

              {/* Column Mapping Selector */}
              <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-[#004DB3]" />
                    <h4 className="text-xs font-bold text-slate-900 uppercase font-mono">
                      Mapeo de Columnas del Archivo
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Ajuste qué columna contiene el número de folio si es necesario
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] font-mono text-slate-600 font-bold block mb-1">
                      FOLIO (Obligatorio) *
                    </label>
                    <select
                      value={colFolio}
                      onChange={e => setColFolio(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-blue-50 border border-blue-300 text-blue-900 rounded-xl font-bold font-mono focus:outline-none"
                    >
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-slate-600 block mb-1">
                      ESPECIE (Opcional)
                    </label>
                    <select
                      value={colEspecie}
                      onChange={e => setColEspecie(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none"
                    >
                      <option value="">(No mapear)</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-slate-600 block mb-1">
                      VARIEDAD (Opcional)
                    </label>
                    <select
                      value={colVariedad}
                      onChange={e => setColVariedad(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none"
                    >
                      <option value="">(No mapear)</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-slate-600 block mb-1">
                      CALIBRE (Opcional)
                    </label>
                    <select
                      value={colCalibre}
                      onChange={e => setColCalibre(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none"
                    >
                      <option value="">(No mapear)</option>
                      {availableHeaders.map(h => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-slate-600 block mb-1">
                      CAJAS (Opcional)
                    </label>
                    <div className="flex gap-1">
                      <select
                        value={colCajas}
                        onChange={e => setColCajas(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none"
                      >
                        <option value="">(No mapear)</option>
                        {availableHeaders.map(h => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleApplyNewMapping}
                        title="Revalidar con nuevas columnas"
                        className="px-2.5 py-1.5 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl font-bold"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Validation Summary Metrics */}
              {validationSummary && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-center">
                      <span className="text-[10px] font-mono uppercase text-slate-500 block font-bold">
                        Detectados
                      </span>
                      <strong className="text-lg font-black text-slate-900 font-mono">
                        {validationSummary.total}
                      </strong>
                    </div>

                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                      <span className="text-[10px] font-mono uppercase text-emerald-800 block font-bold">
                        Nuevos (OK)
                      </span>
                      <strong className="text-lg font-black text-emerald-900 font-mono">
                        {validationSummary.nuevos}
                      </strong>
                    </div>

                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-center">
                      <span className="text-[10px] font-mono uppercase text-amber-800 block font-bold">
                        Ya Solicitados
                      </span>
                      <strong className="text-lg font-black text-amber-900 font-mono">
                        {validationSummary.yaSolicitados}
                      </strong>
                    </div>

                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-center">
                      <span className="text-[10px] font-mono uppercase text-blue-800 block font-bold">
                        En Proceso
                      </span>
                      <strong className="text-lg font-black text-blue-900 font-mono">
                        {validationSummary.enProceso}
                      </strong>
                    </div>

                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-center">
                      <span className="text-[10px] font-mono uppercase text-rose-800 block font-bold">
                        Ya Despachados
                      </span>
                      <strong className="text-lg font-black text-rose-900 font-mono">
                        {validationSummary.yaDespachados}
                      </strong>
                    </div>

                    <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl text-center">
                      <span className="text-[10px] font-mono uppercase text-purple-800 block font-bold">
                        Duplicados
                      </span>
                      <strong className="text-lg font-black text-purple-900 font-mono">
                        {validationSummary.duplicadosEnCarga}
                      </strong>
                    </div>
                  </div>

                  {/* Warning Alerts */}
                  {(validationSummary.yaDespachados > 0 || validationSummary.duplicadosEnCarga > 0) && (
                    <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-2xl space-y-2 text-xs text-rose-900">
                      <div className="flex items-center gap-2 font-bold">
                        <AlertOctagon className="w-4 h-4 text-rose-600" />
                        <span>Atención: Se detectaron inconsistencias críticas en el archivo</span>
                      </div>
                      <p className="text-[11px] text-rose-800">
                        {validationSummary.yaDespachados > 0 && (
                          <span className="block">
                            • {validationSummary.yaDespachados} folios ya figuran como <strong>DESPACHADOS</strong> en el historial de ZAFIRO.
                          </span>
                        )}
                        {validationSummary.duplicadosEnCarga > 0 && (
                          <span className="block">
                            • {validationSummary.duplicadosEnCarga} folios aparecen <strong>REPETIDOS</strong> dentro del mismo archivo.
                          </span>
                        )}
                      </p>

                      <div className="flex flex-wrap gap-4 pt-1 text-[11px]">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={excludeDuplicates}
                            onChange={e => setExcludeDuplicates(e.target.checked)}
                            className="rounded text-rose-600 focus:ring-0"
                          />
                          <span className="font-semibold">Excluir folios duplicados automáticamente</span>
                        </label>

                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={excludeAlreadyDispatched}
                            onChange={e => setExcludeAlreadyDispatched(e.target.checked)}
                            className="rounded text-rose-600 focus:ring-0"
                          />
                          <span className="font-semibold">Excluir folios ya despachados</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Pre-validation Folio Rows Table */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">
                          Previsualización de Folios ({validationSummary.items.length})
                        </span>
                        <div className="flex bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                          <button
                            type="button"
                            onClick={() => setTableFilter('ALL')}
                            className={`px-2 py-0.5 rounded ${tableFilter === 'ALL' ? 'bg-white shadow-xs text-[#004DB3]' : 'text-slate-600'}`}
                          >
                            Todos ({validationSummary.total})
                          </button>
                          <button
                            type="button"
                            onClick={() => setTableFilter('NUEVO')}
                            className={`px-2 py-0.5 rounded ${tableFilter === 'NUEVO' ? 'bg-white shadow-xs text-emerald-800' : 'text-slate-600'}`}
                          >
                            🟢 Nuevos ({validationSummary.nuevos})
                          </button>
                          <button
                            type="button"
                            onClick={() => setTableFilter('ERROR')}
                            className={`px-2 py-0.5 rounded ${tableFilter === 'ERROR' ? 'bg-white shadow-xs text-rose-800' : 'text-slate-600'}`}
                          >
                            Alertas ({validationSummary.yaDespachados + validationSummary.duplicadosEnCarga})
                          </button>
                        </div>
                      </div>

                      <div className="relative w-48">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
                        <input
                          type="text"
                          value={filterSearch}
                          onChange={e => setFilterSearch(e.target.value)}
                          placeholder="Buscar folio..."
                          className="w-full pl-7 pr-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-[240px] overflow-y-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100 text-slate-700 font-mono text-[10px] uppercase sticky top-0 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">Folio</th>
                            <th className="px-3 py-2">Especie / Variedad</th>
                            <th className="px-3 py-2">Calibre</th>
                            <th className="px-3 py-2">Cajas</th>
                            <th className="px-3 py-2">Estado en ZAFIRO</th>
                            <th className="px-3 py-2">Detalle de Control Operacional</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-mono">
                          {validationSummary.items
                            .map((res, idx) => ({ res, pallet: parsedPallets[idx], idx }))
                            .filter(({ res }) => {
                              if (filterSearch && !res.folio.toLowerCase().includes(filterSearch.toLowerCase())) {
                                return false;
                              }
                              if (tableFilter === 'NUEVO') return res.status === 'NUEVO';
                              if (tableFilter === 'ERROR') {
                                return res.status === 'YA_DESPACHADO' || res.status === 'DUPLICADO_CARGA_ACTUAL';
                              }
                              return true;
                            })
                            .map(({ res, pallet, idx }) => (
                              <tr
                                key={idx}
                                className={
                                  res.status === 'YA_DESPACHADO'
                                    ? 'bg-rose-50/70'
                                    : res.status === 'DUPLICADO_CARGA_ACTUAL'
                                      ? 'bg-purple-50/70'
                                      : res.status === 'YA_SOLICITADO'
                                        ? 'bg-amber-50/60'
                                        : res.status === 'EN_PROCESO'
                                          ? 'bg-blue-50/60'
                                          : 'hover:bg-slate-50'
                                }
                              >
                                <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                                <td className="px-3 py-2 font-bold text-slate-900 text-sm">
                                  {res.folio}
                                </td>
                                <td className="px-3 py-2 font-sans">
                                  {pallet?.speciesName || 'CEREZAS'} • {pallet?.varietyName || 'LAPINS'}
                                </td>
                                <td className="px-3 py-2">{pallet?.caliber || '-'}</td>
                                <td className="px-3 py-2">{pallet?.boxes || 160}</td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold inline-block ${
                                      res.status === 'NUEVO'
                                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                        : res.status === 'YA_DESPACHADO'
                                          ? 'bg-rose-100 text-rose-900 border border-rose-300'
                                          : res.status === 'DUPLICADO_CARGA_ACTUAL'
                                            ? 'bg-purple-100 text-purple-900 border border-purple-300'
                                            : res.status === 'EN_PROCESO'
                                              ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                                    }`}
                                  >
                                    {res.badgeLabel || res.status}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-[11px] font-sans text-slate-700">
                                  <span>{res.message}</span>
                                  {res.details?.existingCorrelativo && (
                                    <div className="font-mono text-[10px] text-[#004DB3] font-bold">
                                      Despacho: {res.details.existingCorrelativo} | Fecha: {res.details.existingDate} | Estado: {res.details.existingStatus}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".xlsx,.xls,.csv"
            className="hidden"
          />
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500 font-mono">
            ZAFIRO Logistic & Cargo • Detalle informado por cliente
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>

            {validationSummary && (
              <button
                type="button"
                id="btn-confirm-import-excel"
                onClick={handleConfirm}
                disabled={isValidating}
                className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-400 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Confirmar e Importar {parsedPallets.length} Folios
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
