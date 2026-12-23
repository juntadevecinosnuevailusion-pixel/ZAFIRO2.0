import React, { useState, useRef } from 'react';
import {
  FileSpreadsheet,
  Camera,
  ClipboardList,
  Keyboard,
  Hash,
  X,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Plus,
  Trash2,
  Sparkles,
  Info
} from 'lucide-react';
import ExcelJS from 'exceljs';
import { RequestedPallet, Dispatch } from '../../types';
import { folioValidationService } from '../../services/folioValidationService';
import { ocrScanFolio } from '../../services/api';

export type PalletEntryMethod = 'excel' | 'camara' | 'pegar' | 'manual' | 'cantidad';

interface UnifiedPalletEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmAdd: (pallets: Array<Partial<RequestedPallet>>) => void;
  dispatch: Dispatch;
}

export const UnifiedPalletEntryModal: React.FC<UnifiedPalletEntryModalProps> = ({
  isOpen,
  onClose,
  onConfirmAdd,
  dispatch
}) => {
  const [activeMethod, setActiveMethod] = useState<PalletEntryMethod>('excel');

  // Common defaults
  const [defaultSpecies, setDefaultSpecies] = useState('CEREZAS');
  const [defaultVariety, setDefaultVariety] = useState('LAPINS');
  const [defaultCaliber, setDefaultCaliber] = useState('2JD');
  const [defaultBoxes, setDefaultBoxes] = useState(160);

  // METHOD 1: EXCEL / CSV
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [excelRows, setExcelRows] = useState<Array<Partial<RequestedPallet>>>([]);
  const [excelError, setExcelError] = useState<string | null>(null);

  // METHOD 2: CÁMARA / OCR
  const [cameraFolioInput, setCameraFolioInput] = useState('');
  const [cameraScannedList, setCameraScannedList] = useState<Array<Partial<RequestedPallet>>>([]);
  const [isSimulatingCamera, setIsSimulatingCamera] = useState(false);

  // METHOD 3: PEGAR LISTA
  const [pastedText, setPastedText] = useState('');

  // METHOD 4: MANUAL
  const [manualFolio, setManualFolio] = useState('');
  const [manualBoxes, setManualBoxes] = useState(160);
  const [manualVariety, setManualVariety] = useState('LAPINS');
  const [manualCaliber, setManualCaliber] = useState('2JD');
  const [manualList, setManualList] = useState<Array<Partial<RequestedPallet>>>([]);

  // METHOD 5: RESERVAR POR CANTIDAD
  const [quantityToReserve, setQuantityToReserve] = useState<number>(20);
  const [prefixFolio, setPrefixFolio] = useState(`RES-${dispatch.correlativo || '01'}-`);

  if (!isOpen) return null;

  // Handler for Excel file change
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setExcelError(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(arrayBuffer);
      const ws = wb.worksheets[0];

      if (!ws) {
        setExcelError('El archivo no contiene hojas de cálculo.');
        return;
      }

      const data: Record<string, any>[] = [];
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
          data.push(rowObj);
        }
      });

      if (!data || data.length === 0) {
        setExcelError('El archivo no contiene filas o está vacío.');
        return;
      }

      // Auto-detect columns
      const firstRow = data[0];
      const keys = Object.keys(firstRow);
      const folioKey = keys.find(k => /folio|pallet|código|codigo/i.test(k)) || keys[0];
      const varietyKey = keys.find(k => /variedad|variety/i.test(k));
      const caliberKey = keys.find(k => /calibre|cal/i.test(k));
      const boxesKey = keys.find(k => /caja|boxes|cant/i.test(k));

      const parsed: Array<Partial<RequestedPallet>> = data
        .map((row) => {
          const rawFolio = String(row[folioKey] || '').trim();
          if (!rawFolio) return null;
          const normFolio = folioValidationService.normalizeFolio(rawFolio);
          return {
            folio: normFolio,
            speciesName: defaultSpecies,
            varietyName: varietyKey ? String(row[varietyKey]).trim() : defaultVariety,
            caliber: caliberKey ? String(row[caliberKey]).trim() : defaultCaliber,
            boxes: boxesKey && Number(row[boxesKey]) > 0 ? Number(row[boxesKey]) : defaultBoxes,
            origin: 'EXCEL'
          };
        })
        .filter(Boolean) as Array<Partial<RequestedPallet>>;

      if (parsed.length === 0) {
        setExcelError('No se encontraron folios válidos en el archivo.');
      } else {
        setExcelRows(parsed);
      }
    } catch (err: any) {
      setExcelError('Error al leer el archivo Excel: ' + (err.message || 'Formato no soportado'));
    }
  };

  // Submit parsed items
  const handleConfirm = () => {
    let toAdd: Array<Partial<RequestedPallet>> = [];

    if (activeMethod === 'excel') {
      toAdd = excelRows;
    } else if (activeMethod === 'camara') {
      toAdd = cameraScannedList;
    } else if (activeMethod === 'pegar') {
      const lines = pastedText
        .split(/[\n,;]+/)
        .map(l => l.trim())
        .filter(l => l.length > 0);

      toAdd = lines.map(line => ({
        folio: folioValidationService.normalizeFolio(line),
        speciesName: defaultSpecies,
        varietyName: defaultVariety,
        caliber: defaultCaliber,
        boxes: defaultBoxes,
        origin: 'MANUAL'
      }));
    } else if (activeMethod === 'manual') {
      if (manualList.length > 0) {
        toAdd = manualList;
      } else if (manualFolio.trim()) {
        toAdd = [{
          folio: folioValidationService.normalizeFolio(manualFolio),
          speciesName: defaultSpecies,
          varietyName: manualVariety,
          caliber: manualCaliber,
          boxes: manualBoxes,
          origin: 'MANUAL'
        }];
      }
    } else if (activeMethod === 'cantidad') {
      const qty = Math.max(1, Math.min(30, quantityToReserve));
      toAdd = Array.from({ length: qty }).map((_, idx) => {
        const pad = String(idx + 1).padStart(2, '0');
        return {
          folio: `${prefixFolio.trim()}${pad}`,
          speciesName: defaultSpecies,
          varietyName: defaultVariety,
          caliber: defaultCaliber,
          boxes: defaultBoxes,
          origin: 'MANUAL'
        };
      });
    }

    if (toAdd.length === 0) {
      alert('Por favor ingrese o cargue al menos un folio para reservar.');
      return;
    }

    onConfirmAdd(toAdd);
    onClose();
  };

  const addManualItem = () => {
    if (!manualFolio.trim()) return;
    const norm = folioValidationService.normalizeFolio(manualFolio);
    setManualList(prev => [
      ...prev,
      {
        folio: norm,
        speciesName: defaultSpecies,
        varietyName: manualVariety,
        caliber: manualCaliber,
        boxes: manualBoxes,
        origin: 'MANUAL'
      }
    ]);
    setManualFolio('');
  };

  const cameraFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCameraFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsSimulatingCamera(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      try {
        const res = await ocrScanFolio(base64);
        if (res && res.folio) {
          const comp = res.datosComplementarios || {};
          setCameraScannedList(prev => [
            ...prev,
            {
              folio: String(res.folio).trim(),
              speciesName: comp.especie || defaultSpecies,
              varietyName: comp.variedad || defaultVariety,
              caliber: comp.calibre || defaultCaliber,
              boxes: comp.cajas ? Number(comp.cajas) : defaultBoxes,
              codigoEmbalaje: comp.codigoEmbalaje || '123',
              nombreEtiqueta: comp.nombreEtiqueta || 'Caja 5 kg',
              origin: 'CAMARA'
            }
          ]);
        } else {
          alert('No se detectó un folio legible en la fotografía. Puede reintentar con mejor luz o ingresarlo manualmente.');
        }
      } catch (err) {
        console.warn('Error reading camera folio:', err);
      } finally {
        setIsSimulatingCamera(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddSampleFolio = (sampleFolio: string) => {
    setCameraScannedList(prev => [
      ...prev,
      {
        folio: sampleFolio,
        speciesName: defaultSpecies,
        varietyName: defaultVariety,
        caliber: defaultCaliber,
        boxes: defaultBoxes,
        origin: 'CAMARA'
      }
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div
        id="modal-unified-pallet-entry"
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[11px] font-mono text-blue-400 font-bold uppercase tracking-wider">
              Exportadora • Reserva de Carga
            </span>
            <h3 className="text-lg font-bold">¿Cómo quieres ingresar los pallets reservados?</h3>
            <p className="text-xs text-slate-300">
              Selecciona una alternativa para alimentar la lista de pallets solicitados para este despacho.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Entry Alternatives Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-4 pt-2 gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveMethod('excel')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-2 transition cursor-pointer border-t-2 ${
              activeMethod === 'excel'
                ? 'bg-white text-[#004DB3] border-[#004DB3] shadow-xs'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Importar Excel / CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMethod('pegar')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-2 transition cursor-pointer border-t-2 ${
              activeMethod === 'pegar'
                ? 'bg-white text-[#004DB3] border-[#004DB3] shadow-xs'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-4 h-4 text-indigo-600" />
            <span>Pegar Lista de Folios</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMethod('manual')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-2 transition cursor-pointer border-t-2 ${
              activeMethod === 'manual'
                ? 'bg-white text-[#004DB3] border-[#004DB3] shadow-xs'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <Keyboard className="w-4 h-4 text-blue-600" />
            <span>Ingreso Manual</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMethod('camara')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-2 transition cursor-pointer border-t-2 ${
              activeMethod === 'camara'
                ? 'bg-white text-[#004DB3] border-[#004DB3] shadow-xs'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <Camera className="w-4 h-4 text-amber-600" />
            <span>Capturar con Cámara</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMethod('cantidad')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-2 transition cursor-pointer border-t-2 ${
              activeMethod === 'cantidad'
                ? 'bg-white text-[#004DB3] border-[#004DB3] shadow-xs'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <Hash className="w-4 h-4 text-purple-600" />
            <span>Reservar por Cantidad</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* TAB 1: EXCEL / CSV */}
          {activeMethod === 'excel' && (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-[#004DB3] bg-slate-50 hover:bg-blue-50/40 rounded-2xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Arrastra tu archivo Excel o CSV aquí, o haz clic para seleccionar
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Soporta .xlsx, .xls y .csv con columna de Folio o Pallet.
                  </p>
                </div>
                {fileName && (
                  <div className="px-3 py-1 bg-emerald-50 border border-emerald-300 rounded-lg text-emerald-800 text-xs font-mono font-bold">
                    ✓ Archivo: {fileName} ({excelRows.length} folios detectados)
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              {excelError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{excelError}</span>
                </div>
              )}

              {excelRows.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Vista previa ({excelRows.length} pallets a reservar)</span>
                    <button
                      type="button"
                      onClick={() => setExcelRows([])}
                      className="text-rose-600 hover:underline cursor-pointer text-[11px]"
                    >
                      Limpiar lista
                    </button>
                  </div>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs font-mono">
                    {excelRows.slice(0, 10).map((r, i) => (
                      <div key={i} className="p-2 flex items-center justify-between hover:bg-slate-50">
                        <span className="font-bold text-slate-800">#{i + 1} {r.folio}</span>
                        <span className="text-slate-500">{r.varietyName} • {r.boxes} cajas</span>
                      </div>
                    ))}
                    {excelRows.length > 10 && (
                      <div className="p-2 text-center text-slate-400 text-[11px]">
                        ...y {excelRows.length - 10} pallets adicionales
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PEGAR LISTA */}
          {activeMethod === 'pegar' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Pega aquí la lista de folios (uno por línea o separados por coma):
                </label>
                <textarea
                  value={pastedText}
                  onChange={e => setPastedText(e.target.value)}
                  placeholder="Ejemplo:&#10;78901234&#10;78901235&#10;78901236"
                  rows={6}
                  className="w-full p-3 font-mono text-xs border border-slate-300 rounded-2xl focus:border-[#004DB3] focus:ring-1 focus:ring-[#004DB3] outline-hidden"
                />
                <p className="text-[11px] text-slate-500">
                  Total detectado:{' '}
                  <strong>
                    {
                      pastedText
                        .split(/[\n,;]+/)
                        .map(l => l.trim())
                        .filter(l => l.length > 0).length
                    }
                  </strong>{' '}
                  folios.
                </p>
              </div>

              {/* Default attributes for pasted batch */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs">
                <div>
                  <label className="text-[10px] text-slate-500 font-bold block uppercase">Especie</label>
                  <input
                    type="text"
                    value={defaultSpecies}
                    onChange={e => setDefaultSpecies(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold block uppercase">Variedad</label>
                  <input
                    type="text"
                    value={defaultVariety}
                    onChange={e => setDefaultVariety(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold block uppercase">Calibre</label>
                  <input
                    type="text"
                    value={defaultCaliber}
                    onChange={e => setDefaultCaliber(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold block uppercase">Cajas/Pallet</label>
                  <input
                    type="number"
                    value={defaultBoxes}
                    onChange={e => setDefaultBoxes(Number(e.target.value))}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MANUAL */}
          {activeMethod === 'manual' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="sm:col-span-4">
                  <label className="text-[11px] font-bold text-slate-700 block uppercase">N° Folio</label>
                  <input
                    type="text"
                    value={manualFolio}
                    onChange={e => setManualFolio(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addManualItem()}
                    placeholder="Ej: 78901234"
                    className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[11px] font-bold text-slate-700 block uppercase">Variedad</label>
                  <input
                    type="text"
                    value={manualVariety}
                    onChange={e => setManualVariety(e.target.value)}
                    className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-700 block uppercase">Cajas</label>
                  <input
                    type="number"
                    value={manualBoxes}
                    onChange={e => setManualBoxes(Number(e.target.value))}
                    className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="button"
                    onClick={addManualItem}
                    className="w-full py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Agregar Folio</span>
                  </button>
                </div>
              </div>

              {manualList.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Folios agregados ({manualList.length})</span>
                    <button
                      type="button"
                      onClick={() => setManualList([])}
                      className="text-rose-600 hover:underline cursor-pointer text-[11px]"
                    >
                      Borrar todos
                    </button>
                  </div>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs font-mono">
                    {manualList.map((item, idx) => (
                      <div key={idx} className="p-2 flex items-center justify-between hover:bg-slate-50">
                        <span className="font-bold text-slate-800">#{idx + 1} {item.folio}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-slate-500">{item.varietyName} • {item.boxes} cajas</span>
                          <button
                            type="button"
                            onClick={() => setManualList(prev => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: CÁMARA */}
          {activeMethod === 'camara' && (
            <div className="space-y-4">
              <input
                ref={cameraFileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleCameraFileChange}
                className="hidden"
              />

              <div className="bg-slate-900 text-white rounded-2xl p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-800 text-[#00A6FF] mx-auto flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold">Captura con Cámara u OCR de Etiqueta</h4>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Toma una foto de la etiqueta o código de barras de la tarja del pallet. La IA extraerá el número de folio automáticamente preservando ceros iniciales.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => cameraFileInputRef.current?.click()}
                    disabled={isSimulatingCamera}
                    className="px-5 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-md"
                  >
                    {isSimulatingCamera ? (
                      <>
                        <Sparkles className="w-4 h-4 text-emerald-400 animate-spin" />
                        <span>Leyendo OCR...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4 text-blue-200" />
                        <span>Abrir Cámara / Tomar Foto</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Quick sample folios for instant test */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[11px] font-bold text-slate-600 block mb-1.5">
                  Probar con folios de muestra (ceros iniciales y formatos reales):
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddSampleFolio('004829')}
                    className="px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-400 rounded-lg text-xs font-mono font-bold text-[#004DB3] transition cursor-pointer"
                  >
                    + 004829
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSampleFolio('071295')}
                    className="px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-400 rounded-lg text-xs font-mono font-bold text-[#004DB3] transition cursor-pointer"
                  >
                    + 071295
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSampleFolio('1294801')}
                    className="px-2.5 py-1 bg-white border border-slate-200 hover:border-blue-400 rounded-lg text-xs font-mono font-bold text-[#004DB3] transition cursor-pointer"
                  >
                    + 1294801
                  </button>
                </div>
              </div>

              {cameraScannedList.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="font-bold">Folios escaneados ({cameraScannedList.length}):</span>
                    <button
                      type="button"
                      onClick={() => setCameraScannedList([])}
                      className="text-rose-600 hover:underline text-[11px] cursor-pointer"
                    >
                      Limpiar
                    </button>
                  </div>
                  <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs font-mono">
                    {cameraScannedList.map((c, idx) => (
                      <div key={idx} className="p-2 flex items-center justify-between hover:bg-slate-50">
                        <span className="font-bold text-slate-800">#{idx + 1} {c.folio}</span>
                        <span className="text-slate-500">{c.varietyName} • {c.boxes} cajas</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: RESERVAR POR CANTIDAD */}
          {activeMethod === 'cantidad' && (
            <div className="space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-[#004DB3] shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600 space-y-1">
                  <strong className="text-slate-800 font-bold block">Reserva por Cantidad de Pallets</strong>
                  <p>
                    Permite a la exportadora apartar la cantidad exacta de pallets (ej. 20 pallets para contenedor de 40') con folios provisionales. En andén, el operador contrastará cada pallet físico real.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block uppercase">
                    Cantidad de Pallets a Reservar
                  </label>
                  <div className="flex items-center gap-2 mt-1">
                    {[18, 20, 21].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setQuantityToReserve(cnt)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          quantityToReserve === cnt
                            ? 'bg-[#004DB3] text-white border-[#004DB3]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {cnt} pallets
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={quantityToReserve}
                      onChange={e => setQuantityToReserve(Number(e.target.value))}
                      className="w-20 p-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono text-center font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block uppercase">
                    Prefijo Identificador
                  </label>
                  <input
                    type="text"
                    value={prefixFolio}
                    onChange={e => setPrefixFolio(e.target.value)}
                    className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-mono mt-1"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Ej: {prefixFolio}01, {prefixFolio}02...
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 border-t border-slate-200 p-4 px-6 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-200 transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            id="btn-confirm-add-pallets-unified"
            onClick={handleConfirm}
            className="px-5 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-md"
          >
            <span>Confirmar e Ingresar a la Reserva</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
