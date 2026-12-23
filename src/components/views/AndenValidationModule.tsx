/**
 * ZAFIRO 2.0 — MÓDULO DE ANDÉN Y VALIDACIÓN DE PALLETS (OPTIMIZADO PARA TERRENO MÓVIL)
 * Diseñado para uso con una sola mano: cabecera compacta, escaneo OCR principal,
 * ingreso manual secundario, revisión rápida de campos clave con bajo nivel de confianza resaltado,
 * temperatura de pulpa, chips táctiles de inspección física y botón fijo inferior de guardado.
 */

import React, { useState, useEffect } from 'react';
import {
  QrCode,
  Camera,
  ArrowLeft,
  Thermometer,
  Warehouse,
  Check,
  AlertTriangle,
  Plus,
  Save,
  FileText,
  Wifi
} from 'lucide-react';
import { UserAccount, Plant } from '../../types';
import { patioReceptionService, PatioReceptionRecord } from '../../services/patioReceptionService';
import { registrarEnValidacion, getPalletsDisponibles, PalletRecord } from '../../services/zafiroPlantaStorage';
import { OcrFolioScannerModal } from '../modals/OcrFolioScannerModal';

interface AndenValidationModuleProps {
  currentUser?: UserAccount | null;
  activePlant?: Plant;
  onBackToSelector: () => void;
}

export const AndenValidationModule: React.FC<AndenValidationModuleProps> = ({
  currentUser,
  activePlant,
  onBackToSelector
}) => {
  const plantId = activePlant?.id || 'plt-curico';
  const [receptions, setReceptions] = useState<PatioReceptionRecord[]>([]);
  const [selectedReceptionId, setSelectedReceptionId] = useState<string>('SIN_VINCULAR');
  const [scannedPallets, setScannedPallets] = useState<PalletRecord[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  // Modal states
  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);
  const [isManualInput, setIsManualInput] = useState(false);
  const [mode, setMode] = useState<'IDLE' | 'REVIEW'>('IDLE');

  // Active pallet review form state
  const [currentFolio, setCurrentFolio] = useState('');
  const [currentCajas, setCurrentCajas] = useState('160');
  const [currentVariedad, setCurrentVariedad] = useState('SANTINA');
  const [currentEmbalaje, setCurrentEmbalaje] = useState('CBM1MSG');
  const [currentCalibre, setCurrentCalibre] = useState('3J');
  const [currentColor, setCurrentColor] = useState('DARK');
  const [lowConfidenceFields, setLowConfidenceFields] = useState<Record<string, boolean>>({});

  // Pulp temperature & photo
  const [pulpTemp, setPulpTemp] = useState<string>('1.8');
  const [tempInstrument] = useState<string>('Termómetro Pinza #3 (Andén)');
  const [pulpPhotoUrl, setPulpPhotoUrl] = useState<string | null>(null);

  // Physical inspection chips
  const [baseState, setBaseState] = useState<'OK' | 'OBS'>('OK');
  const [boxesState, setBoxesState] = useState<'OK' | 'OBS'>('OK');
  const [structureState, setStructureState] = useState<'OK' | 'OBS'>('OK');
  const [physicalObservation, setPhysicalObservation] = useState('');

  useEffect(() => {
    loadData();
  }, [plantId]);

  const loadData = async () => {
    const recList = patioReceptionService.getReceptions(plantId);
    setReceptions(recList);
    const pallets = await getPalletsDisponibles();
    setScannedPallets(pallets);
  };

  const handleOpenScanner = () => {
    setIsManualInput(false);
    setIsOcrModalOpen(true);
  };

  const handleOpenManual = () => {
    setIsManualInput(true);
    setCurrentFolio('');
    setCurrentCajas('160');
    setCurrentVariedad('SANTINA');
    setCurrentEmbalaje('CBM1MSG');
    setCurrentCalibre('3J');
    setCurrentColor('DARK');
    setLowConfidenceFields({});
    setMode('REVIEW');
  };

  const handleConfirmFolioFromScan = (result: any) => {
    setCurrentFolio(result.folio || '');
    setCurrentCajas(String(result.cajas || '160'));
    setCurrentVariedad(result.variedad || 'SANTINA');
    setCurrentEmbalaje(result.codigoEmbalaje || 'CBM1MSG');
    setCurrentCalibre(result.calibre || '3J');
    setCurrentColor(result.color || 'DARK');

    // Simulate low confidence detection for demo if confidence is low
    const confs = result.confianzaCampos || {};
    const lowMap: Record<string, boolean> = {
      folio: Number(confs.folio || 0.95) < 0.8,
      calibre: Number(confs.calibre || 0.95) < 0.8,
      cajas: Number(confs.cajas || 0.95) < 0.8
    };
    setLowConfidenceFields(lowMap);
    setMode('REVIEW');
    setIsOcrModalOpen(false);
  };

  const handleSaveAndNext = async () => {
    if (!currentFolio.trim()) {
      alert('El folio del pallet es obligatorio.');
      return;
    }

    const res = await registrarEnValidacion({
      codigoPallet: currentFolio.trim(),
      packingType: currentEmbalaje,
      netWeight: '5.0',
      calibreSize: currentCalibre,
      numeroCajas: currentCajas,
      catColor: currentColor
    });

    if (!res.ok) {
      alert(res.message);
      return;
    }

    setPendingSyncCount(prev => prev + 1);
    await loadData();

    // Reset for next scan (Scenario B ready)
    setMode('IDLE');
    setCurrentFolio('');
    setBaseState('OK');
    setBoxesState('OK');
    setStructureState('OK');
    setPhysicalObservation('');
    setPulpTemp('1.8');
    setPulpPhotoUrl(null);
  };

  return (
    <div className="max-w-md sm:max-w-4xl mx-auto px-3 py-3 sm:py-6 space-y-4 animate-fadeIn pb-24">
      {/* Compact Header for Field Work */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-3 sm:p-4 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToSelector}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
            title="Volver"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="truncate">
            <h1 className="text-sm sm:text-base font-black text-slate-900 truncate">Andén — Validación</h1>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="font-mono font-bold text-emerald-700">En Línea (Andén 01)</span>
            </div>
          </div>
        </div>

        {/* Optional Dispatch Selector (Default Sin Vincular) */}
        <div className="shrink-0">
          <select
            value={selectedReceptionId}
            onChange={e => setSelectedReceptionId(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-emerald-600 max-w-[140px] truncate"
          >
            <option value="SIN_VINCULAR">Sin vincular (Escenario B)</option>
            {receptions.map(r => (
              <option key={r.id} value={r.containerNumber}>
                CTN: {r.containerNumber}
              </option>
            ))}
          </select>
        </div>
      </div>

      {mode === 'IDLE' ? (
        /* IDLE MODE: Primary & Secondary Action Buttons */
        <div className="space-y-4 bg-white border border-slate-200 rounded-3xl p-6 shadow-md text-center">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200 shadow-inner">
            <QrCode className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-black text-slate-900">Recepción de Pallets en Andén</h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              Escanea la etiqueta Jumbo de la taina o ingresa el folio manualmente para iniciar la validación.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {/* Primary Action Button */}
            <button
              type="button"
              onClick={handleOpenScanner}
              className="w-full min-h-[56px] bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-2xl flex items-center justify-center gap-3 shadow-lg transition active:scale-98 cursor-pointer"
            >
              <Camera className="w-6 h-6" />
              <span>Escanear etiqueta (OCR)</span>
            </button>

            {/* Secondary Action Option */}
            <button
              type="button"
              onClick={handleOpenManual}
              className="w-full min-h-[48px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition cursor-pointer border border-slate-300"
            >
              <Plus className="w-4 h-4" />
              <span>Ingreso manual de folio</span>
            </button>
          </div>

          {/* Quick Counter Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-mono">
            <span>Registrados hoy: <strong className="text-slate-900">{scannedPallets.length}</strong></span>
            <span>Pendientes sync: <strong className="text-amber-600">{pendingSyncCount}</strong></span>
          </div>
        </div>
      ) : (
        /* REVIEW / VALIDATION MODE (One-handed field layout) */
        <div className="space-y-4 bg-white border border-slate-200 rounded-3xl p-4 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                Validación Activa
              </span>
              <h3 className="text-base font-black text-slate-900 mt-0.5">Revisión de Pallet</h3>
            </div>
            <button
              type="button"
              onClick={() => setMode('IDLE')}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Cancelar / Otro
            </button>
          </div>

          {/* Key Fields Grid (Highlighting low confidence fields) */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`p-3 rounded-xl border ${lowConfidenceFields.folio ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/20' : 'bg-slate-50 border-slate-200'}`}>
              <label className="block text-[10px] font-mono uppercase text-slate-500 font-bold">Folio Pallet</label>
              <input
                type="text"
                value={currentFolio}
                onChange={e => setCurrentFolio(e.target.value)}
                placeholder="Ej. 60047"
                className="w-full mt-1 bg-transparent font-mono font-black text-slate-900 text-sm focus:outline-none"
              />
              {lowConfidenceFields.folio && (
                <span className="text-[9px] text-amber-700 font-bold flex items-center gap-1 mt-0.5">
                  <AlertTriangle className="w-3 h-3" /> Baja confianza OCR
                </span>
              )}
            </div>

            <div className={`p-3 rounded-xl border ${lowConfidenceFields.cajas ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/20' : 'bg-slate-50 border-slate-200'}`}>
              <label className="block text-[10px] font-mono uppercase text-slate-500 font-bold">Cajas</label>
              <input
                type="number"
                value={currentCajas}
                onChange={e => setCurrentCajas(e.target.value)}
                className="w-full mt-1 bg-transparent font-mono font-bold text-slate-900 text-sm focus:outline-none"
              />
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <label className="block text-[10px] font-mono uppercase text-slate-500 font-bold">Variedad</label>
              <input
                type="text"
                value={currentVariedad}
                onChange={e => setCurrentVariedad(e.target.value)}
                className="w-full mt-1 bg-transparent font-bold text-slate-900 text-xs focus:outline-none"
              />
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <label className="block text-[10px] font-mono uppercase text-slate-500 font-bold">Embalaje</label>
              <input
                type="text"
                value={currentEmbalaje}
                onChange={e => setCurrentEmbalaje(e.target.value)}
                className="w-full mt-1 bg-transparent font-mono font-bold text-slate-900 text-xs focus:outline-none"
              />
            </div>

            <div className={`p-3 rounded-xl border ${lowConfidenceFields.calibre ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/20' : 'bg-slate-50 border-slate-200'}`}>
              <label className="block text-[10px] font-mono uppercase text-slate-500 font-bold">Calibre</label>
              <input
                type="text"
                value={currentCalibre}
                onChange={e => setCurrentCalibre(e.target.value)}
                className="w-full mt-1 bg-transparent font-mono font-bold text-slate-900 text-xs focus:outline-none"
              />
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <label className="block text-[10px] font-mono uppercase text-slate-500 font-bold">Color</label>
              <input
                type="text"
                value={currentColor}
                onChange={e => setCurrentColor(e.target.value)}
                className="w-full mt-1 bg-transparent font-bold text-slate-900 text-xs focus:outline-none"
              />
            </div>
          </div>

          {/* Pulp Temperature Block (Large numeric value, last used instrument, photo) */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-blue-700" />
                <span className="text-xs font-bold text-blue-900 uppercase">Temperatura de Pulpa</span>
              </div>
              <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded border border-blue-200 text-blue-800">
                {tempInstrument}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <input
                  type="number"
                  step="0.1"
                  value={pulpTemp}
                  onChange={e => setPulpTemp(e.target.value)}
                  className="w-full bg-white border border-blue-300 rounded-xl px-4 py-3 font-mono font-black text-2xl text-blue-900 text-center focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
                <span className="absolute right-3 top-3.5 font-mono font-bold text-blue-600 text-sm">°C</span>
              </div>

              <button
                type="button"
                onClick={() => setPulpPhotoUrl('https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&q=80&w=200')}
                className={`min-h-[52px] px-4 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 border transition cursor-pointer ${
                  pulpPhotoUrl
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white text-blue-800 border-blue-300 hover:bg-blue-100'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>{pulpPhotoUrl ? 'Foto OK' : 'Foto Sonda'}</span>
              </button>
            </div>
          </div>

          {/* Physical Inspection Touch Chips (OK / Observation for base, boxes, structure) */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <span className="text-xs font-bold text-slate-800 uppercase block">Inspección Física (Base, Cajas, Estructura)</span>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase block">Base</span>
                <div className="flex rounded-xl overflow-hidden border border-slate-300 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setBaseState('OK')}
                    className={`flex-1 py-2 transition cursor-pointer ${baseState === 'OK' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'}`}
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => setBaseState('OBS')}
                    className={`flex-1 py-2 transition cursor-pointer ${baseState === 'OBS' ? 'bg-amber-600 text-white' : 'bg-white text-slate-700'}`}
                  >
                    Obs
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase block">Cajas</span>
                <div className="flex rounded-xl overflow-hidden border border-slate-300 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setBoxesState('OK')}
                    className={`flex-1 py-2 transition cursor-pointer ${boxesState === 'OK' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'}`}
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoxesState('OBS')}
                    className={`flex-1 py-2 transition cursor-pointer ${boxesState === 'OBS' ? 'bg-amber-600 text-white' : 'bg-white text-slate-700'}`}
                  >
                    Obs
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase block">Estructura</span>
                <div className="flex rounded-xl overflow-hidden border border-slate-300 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setStructureState('OK')}
                    className={`flex-1 py-2 transition cursor-pointer ${structureState === 'OK' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700'}`}
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => setStructureState('OBS')}
                    className={`flex-1 py-2 transition cursor-pointer ${structureState === 'OBS' ? 'bg-amber-600 text-white' : 'bg-white text-slate-700'}`}
                  >
                    Obs
                  </button>
                </div>
              </div>
            </div>

            {/* Open text field only if there is a damage/observation */}
            {(baseState === 'OBS' || boxesState === 'OBS' || structureState === 'OBS') && (
              <div className="pt-2 animate-fade-in">
                <label className="block text-[10px] font-bold text-amber-800 uppercase mb-1">
                  Detalle del Daño / Observación Física
                </label>
                <input
                  type="text"
                  value={physicalObservation}
                  onChange={e => setPhysicalObservation(e.target.value)}
                  placeholder="Ej. Cajas aplastadas en esquina inferior..."
                  className="w-full px-3 py-2 bg-amber-50 border border-amber-300 rounded-xl text-xs text-slate-900 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Fixed Bottom Save Button */}
          <div className="sticky bottom-0 pt-3 bg-white border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="text-[11px] font-mono text-slate-500">
              Registrados: <strong className="text-slate-900">{scannedPallets.length}</strong> | Pendientes sync: <strong className="text-amber-600">{pendingSyncCount}</strong>
            </div>

            <button
              type="button"
              onClick={handleSaveAndNext}
              className="min-h-[52px] px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-2xl flex items-center gap-2 shadow-lg transition active:scale-98 cursor-pointer shrink-0"
            >
              <Save className="w-5 h-5" />
              <span>Guardar pallet</span>
            </button>
          </div>
        </div>
      )}

      {/* OCR Scanner Modal */}
      {isOcrModalOpen && (
        <OcrFolioScannerModal
          isOpen={isOcrModalOpen}
          onClose={() => setIsOcrModalOpen(false)}
          onConfirmFolio={handleConfirmFolioFromScan}
          title="Escanear Etiqueta Jumbo"
        />
      )}
    </div>
  );
};
