import React, { useState, useRef, useMemo } from 'react';
import {
  Camera,
  Box,
  Thermometer,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Edit3,
  Trash2,
  Plus,
  Image as ImageIcon,
  Sparkles,
  Layers,
  FileSpreadsheet,
  Check,
  Zap,
  Info,
  X
} from 'lucide-react';
import { Dispatch, PalletRecord, PackagingCodeMaster, RequestedPallet } from '../../types';
import { OcrFolioScannerModal, ScannedFolioResult } from '../modals/OcrFolioScannerModal';
import { DetallePalletsDespacharModule } from '../requestedPallets/DetallePalletsDespacharModule';
import { folioValidationService } from '../../services/folioValidationService';
import { productivePalletRepository } from '../../repositories';


interface Step03CargaProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  packagingCodes: PackagingCodeMaster[];
  userRole: string;
  allDispatches?: Dispatch[];
}

export const Step03Carga: React.FC<Step03CargaProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  packagingCodes,
  userRole,
  allDispatches = []
}) => {
  // Terreno Operator & Admin perform all cargo assignment, pallet loading and physical checks
  const canEditPhysical = true;
  const canEditRequested = true;
  const canEdit = true;

  // Sub-tabs in Step 3 for Terreno Operator (defaults to Container Physical Loading)
  const [activeTab, setActiveTab] = useState<'contenedor' | 'informados'>('contenedor');

  const [scannerOpen, setScannerOpen] = useState(false);
  const [selectedSlotForScan, setSelectedSlotForScan] = useState<number>(1);
  const [editModalPallet, setEditModalPallet] = useState<PalletRecord | null>(null);
  const [quickFolios, setQuickFolios] = useState<Record<number, string>>({});

  // Pallet quantity selector (20 vs 21 dynamic)
  const targetCount = dispatch.palletsCount || 20;

  // Ensure pallets array matches targetCount
  const pallets = dispatch.pallets || [];
  const requestedPallets = dispatch.requestedPallets || [];

  // Real-time reconciliation calculation
  const reconciliation = useMemo(() => {
    return folioValidationService.reconcileRequestedVsPhysical(requestedPallets, pallets);
  }, [requestedPallets, pallets]);

  const handleSetPalletCount = (count: 20 | 21) => {
    if (count === dispatch.palletsCount) return;

    let updated = [...pallets];
    if (count === 21 && updated.length === 20) {
      // Append 21st slot
      updated.push({
        id: `plt-21`,
        slotNumber: 21,
        folio: '',
        especie: 'CEREZAS',
        variedad: 'LAPINS',
        calibre: '2JD',
        color: 'DARK',
        codigoEmbalaje: '123',
        nombreEtiqueta: 'Caja 5 kg',
        cajas: 160,
        temperatura: 1.8,
        physicallyScanned: false
      });
    } else if (count === 20 && updated.length > 20) {
      updated = updated.slice(0, 20);
    }

    onUpdateDispatch({
      palletsCount: count,
      pallets: updated,
      totalBoxes: updated.reduce((sum, p) => sum + (p.folio ? (p.cajas || 160) : 0), 0)
    }, 'Cambio Cantidad Pallets', `Definido en ${count} pallets`);
  };

  const openScanForSlot = (slotNumber: number) => {
    setSelectedSlotForScan(slotNumber);
    setScannerOpen(true);
  };

  const handleOpenManualEdit = (slotNumber: number) => {
    const existing = pallets.find(p => p.slotNumber === slotNumber);
    if (existing && existing.folio) {
      setEditModalPallet({ ...existing });
    } else {
      setEditModalPallet({
        id: `plt-${slotNumber}`,
        slotNumber,
        folio: '',
        especie: dispatch.speciesName || 'CEREZAS',
        variedad: dispatch.varietyName || 'LAPINS',
        calibre: '2JD',
        color: 'DARK',
        codigoEmbalaje: '123',
        nombreEtiqueta: 'Caja 5 kg',
        cajas: 160,
        temperatura: 1.8,
        physicallyScanned: true
      });
    }
  };

  const handleQuickAssignFolioToSlot = (slotNumber: number) => {
    const typed = (quickFolios[slotNumber] || '').trim();
    if (!typed) return;

    // Check if matches an unassigned requested pallet
    const cleanTyped = typed.toUpperCase();
    const matchedRequested = requestedPallets.find(
      rp => rp.folio && rp.folio.trim().toUpperCase() === cleanTyped
    );

    if (matchedRequested) {
      handleSaveScannedPallet({
        slotNumber,
        folio: matchedRequested.folio,
        especie: matchedRequested.speciesName || dispatch.speciesName || 'CEREZAS',
        variedad: matchedRequested.varietyName || dispatch.varietyName || 'LAPINS',
        calibre: matchedRequested.caliber || '2JD',
        color: 'DARK',
        cajas: matchedRequested.boxes || 160,
        codigoEmbalaje: matchedRequested.codigoEmbalaje || '123',
        nombreEtiqueta: matchedRequested.nombreEtiqueta || 'Caja 5 kg',
        temperatura: 1.8
      });
    } else {
      handleSaveScannedPallet({
        slotNumber,
        folio: typed,
        especie: dispatch.speciesName || 'CEREZAS',
        variedad: dispatch.varietyName || 'LAPINS',
        calibre: '2JD',
        color: 'DARK',
        cajas: 160,
        codigoEmbalaje: '123',
        nombreEtiqueta: 'Caja 5 kg',
        temperatura: 1.8
      });
    }

    setQuickFolios(prev => ({ ...prev, [slotNumber]: '' }));
  };

  const handleSaveScannedPallet = (palletData: Partial<PalletRecord>) => {
    const cleanFolioCheck = (palletData.folio || '').trim();
    if (cleanFolioCheck) {
      productivePalletRepository.getByFolio(cleanFolioCheck).then(prodPallet => {
        if (prodPallet) {
          if (prodPallet.status === 'EN_PREFRIO') {
            alert(`⚠️ BLOQUEO OPERACIONAL DE FRÍO:\n\nEl pallet con folio ${cleanFolioCheck} se encuentra actualmente en túnel de pre-frío activo.\n\nRegla de Negocio: No puede ser asignado ni cargado al contenedor hasta finalizar completamente su abatimiento térmico y contar con validación aprobada.`);
            return;
          }
          if (prodPallet.status === 'BLOQUEADO' || prodPallet.esObservado || prodPallet.estadoValidacion === 'RECHAZADO') {
            alert(`⚠️ BLOQUEO OPERACIONAL DE CALIDAD:\n\nEl pallet con folio ${cleanFolioCheck} está objetado (${prodPallet.motivoObservacionActual || 'Falla en inspección física'}).\n\nRegla de Negocio: Debe ser resuelto o reinspeccionado en el módulo de Pallets Objetados antes de proceder a la carga.`);
            return;
          }
        }
      }).catch(err => {
        console.warn('Verificación operacional de pallet:', err);
      });
    }

    const updatedPallets = [...pallets];
    const existingIndex = updatedPallets.findIndex(p => p.slotNumber === palletData.slotNumber);

    const fullPallet: PalletRecord = {
      id: `plt-${palletData.slotNumber}`,
      slotNumber: palletData.slotNumber || 1,
      folio: palletData.folio || '',
      especie: palletData.especie || 'CEREZAS',
      variedad: palletData.variedad || 'LAPINS',
      calibre: palletData.calibre || '2JD',
      color: palletData.color || 'DARK',
      codigoEmbalaje: palletData.codigoEmbalaje || '123',
      nombreEtiqueta: palletData.nombreEtiqueta || 'Caja 5 kg',
      cajas: Number(palletData.cajas) || 160,
      temperatura: Number(palletData.temperatura) || 1.8,
      fotoTemperaturaUrl: palletData.fotoTemperaturaUrl || 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=400&auto=format&fit=crop&q=80',
      fotoPalletUrl: palletData.fotoPalletUrl || 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&auto=format&fit=crop&q=80',
      clientAssigned: true,
      physicallyScanned: true,
      ocrConfidence: palletData.ocrConfidence || 0.95,
      scannedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      needsReview: false
    };

    if (existingIndex >= 0) {
      updatedPallets[existingIndex] = fullPallet;
    } else {
      updatedPallets.push(fullPallet);
    }

    // Sort by slotNumber
    updatedPallets.sort((a, b) => a.slotNumber - b.slotNumber);

    const totalBoxes = updatedPallets.reduce((sum, p) => sum + (p.folio ? (p.cajas || 0) : 0), 0);

    // Update requested pallets reconciliation or auto-register if new
    const cleanFolio = (fullPallet.folio || '').trim().toUpperCase();
    let updatedRequested = [...requestedPallets];
    const matchIndex = updatedRequested.findIndex(rp => rp.folio && rp.folio.trim().toUpperCase() === cleanFolio);

    if (matchIndex >= 0) {
      updatedRequested[matchIndex] = {
        ...updatedRequested[matchIndex],
        speciesName: fullPallet.especie || updatedRequested[matchIndex].speciesName,
        varietyName: fullPallet.variedad || updatedRequested[matchIndex].varietyName,
        caliber: fullPallet.calibre || updatedRequested[matchIndex].caliber,
        boxes: fullPallet.cajas || updatedRequested[matchIndex].boxes,
        codigoEmbalaje: fullPallet.codigoEmbalaje || updatedRequested[matchIndex].codigoEmbalaje,
        nombreEtiqueta: fullPallet.nombreEtiqueta || updatedRequested[matchIndex].nombreEtiqueta,
        temperatura: fullPallet.temperatura || updatedRequested[matchIndex].temperatura,
        physicallyScanned: true,
        scannedAt: fullPallet.scannedAt,
        slotNumber: fullPallet.slotNumber,
        reconciliationStatus: 'CARGADO' as const
      };
    } else if (cleanFolio) {
      // Auto-register folio in the app even if not previously in the request
      updatedRequested.push({
        id: `rp-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        dispatchId: dispatch.id,
        folio: cleanFolio,
        speciesName: fullPallet.especie || dispatch.speciesName || 'CEREZAS',
        varietyName: fullPallet.variedad || dispatch.varietyName || 'LAPINS',
        caliber: fullPallet.calibre || '2JD',
        boxes: fullPallet.cajas || 160,
        codigoEmbalaje: fullPallet.codigoEmbalaje || '123',
        nombreEtiqueta: fullPallet.nombreEtiqueta || 'Caja 5 kg',
        temperatura: fullPallet.temperatura || 1.8,
        clientId: dispatch.clientId || 'client-default',
        exporterId: dispatch.exporterId || '',
        plantId: dispatch.plantId || '',
        origin: 'OCR',
        status: 'NUEVO',
        physicallyScanned: true,
        slotNumber: fullPallet.slotNumber,
        reconciliationStatus: 'CARGADO' as const,
        scannedAt: fullPallet.scannedAt,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    onUpdateDispatch({
      pallets: updatedPallets,
      totalBoxes,
      requestedPallets: updatedRequested
    }, 'Registro de Pallet OCR', `Pallet #${fullPallet.slotNumber} Folio ${fullPallet.folio} (${fullPallet.temperatura}°C)`);
  };

  const handlePrecargarSlotsDesdeInformados = () => {
    if (requestedPallets.length === 0) return;

    const updated = [...pallets];
    // Find unassigned requested pallets
    const unassignedRequested = requestedPallets.filter(
      rp => rp.folio && !updated.some(p => p.folio && p.folio.trim().toUpperCase() === rp.folio.trim().toUpperCase())
    );

    if (unassignedRequested.length === 0) {
      alert('Todos los pallets informados ya se encuentran asignados a posiciones del contenedor.');
      return;
    }

    let reqIdx = 0;
    for (let i = 0; i < updated.length && reqIdx < unassignedRequested.length; i++) {
      // Only assign into empty slots!
      if (!updated[i].folio || updated[i].folio.trim() === '') {
        const rp = unassignedRequested[reqIdx];
        updated[i] = {
          ...updated[i],
          folio: rp.folio,
          especie: rp.speciesName || dispatch.speciesName || 'CEREZAS',
          variedad: rp.varietyName || dispatch.varietyName || 'LAPINS',
          calibre: rp.caliber || '2JD',
          color: 'DARK',
          codigoEmbalaje: rp.codigoEmbalaje || '123',
          nombreEtiqueta: rp.nombreEtiqueta || 'Caja 5 kg',
          cajas: rp.boxes || 160,
          temperatura: 1.8,
          clientAssigned: true,
          physicallyScanned: true,
          scannedAt: new Date().toISOString()
        };
        reqIdx++;
      }
    }

    const totalBoxes = updated.reduce((sum, p) => sum + (p.folio ? (p.cajas || 160) : 0), 0);

    const updatedRequested = requestedPallets.map(rp => {
      const cleanF = (rp.folio || '').trim().toUpperCase();
      const matchedP = updated.find(p => p.folio && p.folio.trim().toUpperCase() === cleanF);
      if (matchedP) {
        return {
          ...rp,
          physicallyScanned: true,
          slotNumber: matchedP.slotNumber,
          reconciliationStatus: 'CARGADO' as const
        };
      }
      return rp;
    });

    onUpdateDispatch({
      pallets: updated,
      totalBoxes,
      requestedPallets: updatedRequested
    }, 'Pre-carga de Pallets en Terreno', `Se asignaron ${reqIdx} folios informados a posiciones vacías del contenedor`);
  };

  const handleClearSlot = (slotNumber: number) => {
    const oldPallet = pallets.find(p => p.slotNumber === slotNumber);
    const oldFolio = (oldPallet?.folio || '').trim().toUpperCase();

    const updatedPallets = pallets.map(p => {
      if (p.slotNumber === slotNumber) {
        return {
          ...p,
          folio: '',
          cajas: 160,
          temperatura: 1.8,
          physicallyScanned: false,
          fotoPalletUrl: undefined,
          fotoTemperaturaUrl: undefined,
          scannedAt: undefined
        };
      }
      return p;
    });

    const totalBoxes = updatedPallets.reduce((sum, p) => sum + (p.folio ? (p.cajas || 160) : 0), 0);

    const updatedRequested = requestedPallets.map(rp => {
      if (oldFolio && rp.folio && rp.folio.trim().toUpperCase() === oldFolio) {
        return {
          ...rp,
          physicallyScanned: false,
          slotNumber: undefined,
          reconciliationStatus: 'PENDIENTE' as const
        };
      }
      return rp;
    });

    onUpdateDispatch({
      pallets: updatedPallets,
      totalBoxes,
      requestedPallets: updatedRequested
    }, 'Limpieza de Posición', `Posición #${slotNumber} liberada en andén`);
  };

  const handleUpdateTemperature = (slotNumber: number, temp: number) => {
    const updatedPallets = pallets.map(p => {
      if (p.slotNumber === slotNumber) {
        return { ...p, temperatura: temp };
      }
      return p;
    });
    onUpdateDispatch({ pallets: updatedPallets }, 'Actualización Temperatura', `Pallet #${slotNumber}: ${temp}°C`);
  };

  const filledCount = pallets.filter(p => p.folio && p.folio.trim() !== '').length;

  return (
    <div className="space-y-6">
      {/* Step 3 Sub-Tabs Navigation */}
      <div className="flex bg-slate-900 border border-slate-800 p-1.5 rounded-2xl gap-2 shadow-lg">
        <button
          id="tab-step3-informados"
          type="button"
          onClick={() => setActiveTab('informados')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs font-bold font-mono transition flex items-center justify-center gap-2.5 cursor-pointer ${
            activeTab === 'informados'
              ? 'bg-[#004DB3] text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>LISTA DE CARGA (TERRENO)</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            requestedPallets.length > 0
              ? 'bg-blue-400/20 text-blue-200 border border-blue-400/30'
              : 'bg-slate-800 text-slate-400'
          }`}>
            {requestedPallets.length}
          </span>
          {reconciliation.extraCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-rose-500" title="Existen pallets extras" />
          )}
        </button>

        <button
          id="tab-step3-contenedor"
          type="button"
          onClick={() => setActiveTab('contenedor')}
          className={`flex-1 py-3 px-4 rounded-xl text-xs font-bold font-mono transition flex items-center justify-center gap-2.5 cursor-pointer ${
            activeTab === 'contenedor'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Box className="w-4 h-4" />
          <span>ASIGNACIÓN DE PALLETS EN CONTENEDOR</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            filledCount === targetCount
              ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/30'
              : 'bg-slate-800 text-slate-300'
          }`}>
            {filledCount} / {targetCount}
          </span>
        </button>
      </div>

      {/* VIEW 1: DETALLE DE PALLETS A DESPACHAR (OPERADOR EN TERRENO) */}
      {activeTab === 'informados' && (
        <div className="space-y-4">
          <DetallePalletsDespacharModule
            dispatch={dispatch}
            onUpdateDispatch={onUpdateDispatch}
            allDispatches={allDispatches}
            readOnly={!canEditRequested}
          />

          {/* Quick jump to container loading */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
            <button
              type="button"
              onClick={onPrev}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver a Transporte</span>
            </button>

            <button
              id="btn-goto-contenedor"
              type="button"
              onClick={() => setActiveTab('contenedor')}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition cursor-pointer"
            >
              <span>Ir a Registro Físico en Contenedor</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: REGISTRO FÍSICO EN CONTENEDOR (POSICIONES 1 AL 20/21) */}
      {activeTab === 'contenedor' && (
        <>
          {/* Header Info */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                    VENTANA 03
                  </span>
                  <h2 className="text-lg font-bold text-white">Asignación de Carga & Registro de Pallets</h2>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Registro dinámico de pallets. Temperatura individual y evidencia fotográfica enlazada a cada folio.
                </p>
              </div>

              {/* 20 / 21 Pallets Dynamic Selector */}
              <div className="flex items-center gap-2 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400 font-semibold px-2">Capacidad:</span>
                <button
                  id="btn-select-20-pallets"
                  type="button"
                  disabled={!canEdit}
                  onClick={() => canEdit && handleSetPalletCount(20)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    targetCount === 20
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                >
                  20 PALLETS
                </button>
                <button
                  id="btn-select-21-pallets"
                  type="button"
                  disabled={!canEdit}
                  onClick={() => canEdit && handleSetPalletCount(21)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    targetCount === 21
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                >
                  21 PALLETS
                </button>
              </div>
            </div>

            {/* Progress & Quick Stats */}
            <div className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                <p className="text-[11px] text-slate-400">DESP. CORRELATIVO</p>
                {dispatch.correlativo ? (
                  <p className="text-base font-mono font-extrabold text-emerald-400">{dispatch.correlativo}</p>
                ) : (
                  <p className="text-xs font-mono font-bold text-amber-400 mt-1" title="Se asigna formalmente en Inicio de Carga (Ventana 06)">
                    Pendiente Inicio
                  </p>
                )}
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                <p className="text-[11px] text-slate-400">REGISTRO OFICIAL</p>
                <p className="text-xs font-mono font-bold text-slate-200 truncate" title={dispatch.registrationName}>
                  {dispatch.registrationName}
                </p>
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                <p className="text-[11px] text-slate-400">PALLETS REGISTRADOS</p>
                <p className="text-base font-bold text-white">
                  {filledCount} / {targetCount}
                </p>
              </div>
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
                <p className="text-[11px] text-slate-400">TOTAL CAJAS</p>
                <p className="text-base font-mono font-bold text-white">{dispatch.totalBoxes || (filledCount * 160)}</p>
              </div>
            </div>
          </div>

          {/* Real-Time Reconciliation Bar between Requested and Loaded */}
          {requestedPallets.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  <h4 className="text-xs font-bold text-white uppercase font-mono tracking-wider">
                    Reconciliación en Tiempo Real (Informado vs Físico)
                  </h4>
                </div>
                {canEdit && filledCount < targetCount && (
                  <button
                    type="button"
                    onClick={handlePrecargarSlotsDesdeInformados}
                    className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-blue-400" />
                    <span>Pre-cargar slots con lista informada</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-mono">INFORMADOS</span>
                  <strong className="text-base font-bold text-blue-400 font-mono">
                    {reconciliation.totalSolicitados}
                  </strong>
                </div>

                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-mono">EN CONTENEDOR</span>
                  <strong className="text-base font-bold text-white font-mono">
                    {filledCount} / {targetCount}
                  </strong>
                </div>

                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-mono">COINCIDENTES</span>
                  <strong className="text-base font-bold text-emerald-400 font-mono">
                    {reconciliation.totalMatched}
                  </strong>
                </div>

                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-mono">PENDIENTES</span>
                  <strong className={`text-base font-bold font-mono ${reconciliation.pendientes > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                    {reconciliation.pendientes}
                  </strong>
                </div>

                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-mono">EXTRAS / NO INF.</span>
                  <strong className={`text-base font-bold font-mono ${reconciliation.extraCount > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                    {reconciliation.extraCount}
                  </strong>
                </div>
              </div>
            </div>
          )}

      {/* Dynamic Pallet Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Matriz Dinámica de Pallets ({targetCount} Unidades)
            </h3>
            <p className="text-[11px] text-slate-400">
              Presione "Escanear Ventana con Cámara" para lectura OCR o edite directamente
            </p>
          </div>

          <button
            id="btn-scan-next-available"
            type="button"
            onClick={() => {
              // Find first empty or next slot
              const nextEmpty = pallets.find(p => !p.folio);
              const nextSlot = nextEmpty ? nextEmpty.slotNumber : (filledCount < targetCount ? filledCount + 1 : 1);
              openScanForSlot(nextSlot);
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition"
          >
            <Camera className="w-4 h-4" />
            <span>Escanear Próximo Pallet con Cámara</span>
          </button>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-3.5 py-3 text-center w-12">#</th>
                <th className="px-3.5 py-3">Folio</th>
                <th className="px-3.5 py-3">Especie / Variedad</th>
                <th className="px-3.5 py-3">Calibre / Color</th>
                <th className="px-3.5 py-3">Embalaje (Código / Etiqueta)</th>
                <th className="px-3.5 py-3 text-center">Cajas</th>
                <th className="px-3.5 py-3 text-center">Temp. (°C)</th>
                <th className="px-3.5 py-3 text-center">Evidencia</th>
                <th className="px-3.5 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {Array.from({ length: targetCount }, (_, i) => {
                const slotNum = i + 1;
                const pallet = pallets.find(p => p.slotNumber === slotNum);
                const isLoaded = Boolean(pallet && pallet.folio);

                return (
                  <tr
                    key={slotNum}
                    className={`hover:bg-slate-800/50 transition ${
                      isLoaded ? 'bg-slate-900' : 'bg-slate-950/40 text-slate-500'
                    }`}
                  >
                    {/* # Slot */}
                    <td className="px-3.5 py-3 text-center font-mono font-bold text-slate-400">
                      {slotNum}
                    </td>

                    {/* Folio */}
                    <td className="px-3.5 py-3">
                      {isLoaded ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white text-sm bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                              {pallet!.folio}
                            </span>
                            {pallet!.ocrConfidence && (
                              <span className="text-[10px] text-emerald-400 font-mono" title="Confianza OCR">
                                {Math.round(pallet!.ocrConfidence * 100)}%
                              </span>
                            )}
                          </div>
                          {requestedPallets.length > 0 && (
                            <div>
                              {requestedPallets.some(rp => rp.folio.trim().toUpperCase() === (pallet!.folio || '').trim().toUpperCase()) ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                  <Check className="w-3 h-3" /> INFORMADO OK
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                                  <AlertTriangle className="w-3 h-3" /> EXTRA / NO INF.
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              placeholder="Digitar folio..."
                              value={quickFolios[slotNum] || ''}
                              onChange={e => setQuickFolios(prev => ({ ...prev, [slotNum]: e.target.value }))}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleQuickAssignFolioToSlot(slotNum);
                                }
                              }}
                              className="w-28 bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold px-2 py-1 rounded placeholder-slate-600 uppercase focus:outline-none focus:border-emerald-500"
                            />
                            <button
                              type="button"
                              onClick={() => handleQuickAssignFolioToSlot(slotNum)}
                              disabled={!(quickFolios[slotNum] || '').trim()}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white disabled:text-slate-500 text-[11px] font-bold rounded transition cursor-pointer disabled:cursor-not-allowed"
                              title="Asignar folio a esta posición"
                            >
                              OK
                            </button>
                          </div>
                          {canEdit && requestedPallets.length > 0 && (
                            <div>
                              <select
                                className="bg-slate-950 border border-slate-800 text-[11px] text-slate-300 rounded px-1.5 py-1 font-mono max-w-[200px]"
                                onChange={(e) => {
                                  const selFolio = e.target.value;
                                  if (!selFolio) return;
                                  const reqPallet = requestedPallets.find(rp => rp.folio === selFolio);
                                  if (reqPallet) {
                                    handleSaveScannedPallet({
                                      slotNumber: slotNum,
                                      folio: reqPallet.folio,
                                      especie: reqPallet.speciesName,
                                      variedad: reqPallet.varietyName,
                                      calibre: reqPallet.caliber,
                                      cajas: reqPallet.boxes,
                                      codigoEmbalaje: reqPallet.codigoEmbalaje,
                                      nombreEtiqueta: reqPallet.nombreEtiqueta,
                                      temperatura: 1.8
                                    });
                                  }
                                }}
                                defaultValue=""
                              >
                                <option value="">+ O elegir de informados...</option>
                                {requestedPallets
                                  .filter(rp => !pallets.some(p => p.folio && p.folio.trim().toUpperCase() === rp.folio.trim().toUpperCase()))
                                  .map(rp => (
                                    <option key={rp.id} value={rp.folio}>
                                      {rp.folio} ({rp.varietyName || 'CEREZA'} - {rp.boxes || 160} cj)
                                    </option>
                                  ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Especie / Variedad */}
                    <td className="px-3.5 py-3">
                      {isLoaded ? (
                        <div>
                          <span className="font-semibold text-slate-200">{pallet!.especie}</span>
                          <span className="text-slate-400 text-[11px] block">{pallet!.variedad}</span>
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Calibre / Color */}
                    <td className="px-3.5 py-3">
                      {isLoaded ? (
                        <div>
                          <span className="font-mono text-slate-200">{pallet!.calibre}</span>
                          <span className="text-slate-400 text-[11px] block">{pallet!.color}</span>
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Embalaje */}
                    <td className="px-3.5 py-3">
                      {isLoaded ? (
                        <div>
                          <span className="font-mono font-bold text-emerald-400">{pallet!.codigoEmbalaje}</span>
                          <span className="text-slate-300 text-[11px] block">{pallet!.nombreEtiqueta}</span>
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Cajas */}
                    <td className="px-3.5 py-3 text-center font-mono">
                      {isLoaded ? (
                        <span className="text-white font-semibold">{pallet!.cajas}</span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Temperatura Individual */}
                    <td className="px-3.5 py-3 text-center">
                      {isLoaded ? (
                        <div className="inline-flex items-center gap-1 bg-slate-950 px-2 py-1 rounded-lg border border-slate-800">
                          <Thermometer className="w-3.5 h-3.5 text-cyan-400" />
                          {canEdit ? (
                            <input
                              type="number"
                              step="0.1"
                              value={pallet!.temperatura}
                              onChange={e => handleUpdateTemperature(slotNum, parseFloat(e.target.value) || 0)}
                              className="w-12 bg-transparent text-center font-mono font-bold text-cyan-300 focus:outline-none"
                            />
                          ) : (
                            <span className="w-12 text-center font-mono font-bold text-cyan-300">
                              {pallet!.temperatura.toFixed(1)}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400">°C</span>
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Foto Evidencia */}
                    <td className="px-3.5 py-3 text-center">
                      {isLoaded && (pallet!.fotoPalletUrl || pallet!.fotoTemperaturaUrl) ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="inline-block w-6 h-6 rounded bg-slate-800 border border-slate-700 overflow-hidden" title="Evidencia asociada">
                            <img
                              src={pallet!.fotoTemperaturaUrl || pallet!.fotoPalletUrl}
                              alt="Foto"
                              className="w-full h-full object-cover"
                            />
                          </span>
                          <span className="text-[10px] text-emerald-400 font-mono">OK</span>
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Action */}
                    <td className="px-3.5 py-3 text-right">
                      {canEdit ? (
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            id={`btn-scan-slot-${slotNum}`}
                            type="button"
                            onClick={() => openScanForSlot(slotNum)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                              isLoaded
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                            title="Escanear con Cámara OCR"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>{isLoaded ? 'Re-escanear' : 'Cámara'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenManualEdit(slotNum)}
                            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                            title="Editar datos manualmente"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{isLoaded ? 'Editar' : 'Manual'}</span>
                          </button>

                          {isLoaded && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`¿Liberar posición #${slotNum} (Folio ${pallet?.folio})?`)) {
                                  handleClearSlot(slotNum);
                                }
                              }}
                              className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg text-xs transition cursor-pointer"
                              title="Liberar posición"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex justify-end">
                          {isLoaded ? (
                            <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                              Cargado
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500 bg-slate-800/40 px-2.5 py-1 rounded-lg">
                              Pendiente
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Transporte</span>
        </button>

        <button
          id="btn-save-carga-next"
          type="button"
          onClick={() => {
            if (filledCount === 0) {
              alert('Debe escanear al menos un pallet para continuar');
              return;
            }
            if (requestedPallets.length > 0 && reconciliation.pendientes > 0 && !dispatch.allowPartialDispatch) {
              const confirmPartial = window.confirm(
                `Atención: Existen ${reconciliation.pendientes} pallet(s) informados por el cliente que aún no han sido cargados.\n\n¿Desea continuar y registrar como Despacho Parcial?`
              );
              if (!confirmPartial) return;
              onUpdateDispatch({ allowPartialDispatch: true }, 'Confirmación Despacho Parcial', `${reconciliation.pendientes} pallets pendientes`);
            }
            onNext();
          }}
          className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition cursor-pointer"
        >
          <span>Continuar a Asignación de Termógrafos</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
        </>
      )}

      {/* OCR Folio Scanner Modal - Cámara en Terreno + Selección de Candidatos + Ceros Iniciales */}
      <OcrFolioScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onConfirmFolio={(result: ScannedFolioResult) => {
          handleSaveScannedPallet({
            slotNumber: result.slotNumber || selectedSlotForScan,
            folio: result.folio,
            especie: result.especie,
            variedad: result.variedad,
            calibre: result.calibre,
            color: result.color,
            codigoEmbalaje: result.codigoEmbalaje,
            nombreEtiqueta: result.nombreEtiqueta,
            cajas: result.cajas,
            temperatura: result.temperatura,
            fotoPalletUrl: result.fotoUrl
          });
          setScannerOpen(false);
        }}
        targetSlotNumber={selectedSlotForScan}
        existingFolio={pallets.find(p => p.slotNumber === selectedSlotForScan)?.folio}
        dispatch={dispatch}
        allDispatches={allDispatches}
        packagingCodes={packagingCodes}
        title={`Escanear Folio para Posición ${selectedSlotForScan}`}
      />

      {/* Manual Pallet Edit / Entry Modal */}
      {editModalPallet && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-2">
                <Box className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white uppercase font-mono">
                  {editModalPallet.folio
                    ? `Editar Pallet - Posición #${editModalPallet.slotNumber}`
                    : `Asignar Pallet Manual - Posición #${editModalPallet.slotNumber}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModalPallet(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editModalPallet.folio.trim()) {
                  alert('Debe ingresar un número de folio');
                  return;
                }
                handleSaveScannedPallet({
                  ...editModalPallet,
                  folio: editModalPallet.folio.trim()
                });
                setEditModalPallet(null);
              }}
              className="p-5 space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">
                    Número de Folio <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editModalPallet.folio}
                    onChange={e => setEditModalPallet({ ...editModalPallet, folio: e.target.value })}
                    placeholder="Ej: 00123456"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-white font-mono font-bold text-base uppercase"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Se preservan ceros iniciales como texto exactamente como están impresos.
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Especie</label>
                  <input
                    type="text"
                    value={editModalPallet.especie || 'CEREZAS'}
                    onChange={e => setEditModalPallet({ ...editModalPallet, especie: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Variedad</label>
                  <input
                    type="text"
                    value={editModalPallet.variedad || 'LAPINS'}
                    onChange={e => setEditModalPallet({ ...editModalPallet, variedad: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Calibre</label>
                  <input
                    type="text"
                    value={editModalPallet.calibre || '2JD'}
                    onChange={e => setEditModalPallet({ ...editModalPallet, calibre: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-mono font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Color</label>
                  <input
                    type="text"
                    value={editModalPallet.color || 'DARK'}
                    onChange={e => setEditModalPallet({ ...editModalPallet, color: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Cajas</label>
                  <input
                    type="number"
                    min="1"
                    value={editModalPallet.cajas || 160}
                    onChange={e => setEditModalPallet({ ...editModalPallet, cajas: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-mono font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Temperatura (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editModalPallet.temperatura ?? 1.8}
                    onChange={e => setEditModalPallet({ ...editModalPallet, temperatura: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-mono font-semibold text-cyan-300"
                  />
                </div>

                <div className="col-span-2">
                  <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Código Embalaje</label>
                  <input
                    type="text"
                    value={editModalPallet.codigoEmbalaje || '123'}
                    onChange={e => setEditModalPallet({ ...editModalPallet, codigoEmbalaje: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditModalPallet(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-900/30 transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Guardar Pallet</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
