import React, { useState } from 'react';
import {
  Tablet,
  Camera,
  Search,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Truck,
  Box,
  Layers,
  Sparkles,
  ArrowRight,
  RotateCcw,
  History,
  X,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Check
} from 'lucide-react';
import { Dispatch, PalletRecord } from '../../types';
import { folioValidationService } from '../../services/folioValidationService';
import { FolioCameraScannerModal } from '../requestedPallets/FolioCameraScannerModal';
import { FolioHistoryQueryModal } from '../requestedPallets/FolioHistoryQueryModal';
import { FileText } from 'lucide-react';

interface TerrenoAndenViewProps {
  dispatches: Dispatch[];
  selectedDispatchId: string;
  onSelectDispatch: (id: string) => void;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onOpenFlow: (dispatchId: string, initialStep?: string) => void;
  onExitTerreno: () => void;
  onOpenOcrFolio?: () => void;
  onOpenOcrInstructivo?: () => void;
}

export const TerrenoAndenView: React.FC<TerrenoAndenViewProps> = ({
  dispatches,
  selectedDispatchId,
  onSelectDispatch,
  onUpdateDispatch,
  onOpenFlow,
  onExitTerreno,
  onOpenOcrFolio,
  onOpenOcrInstructivo
}) => {
  const activeDispatch =
    dispatches.find(d => d?.id === selectedDispatchId) ||
    dispatches.find(d => d?.status === 'En proceso') ||
    dispatches[0];

  const [inputFolio, setInputFolio] = useState('');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [auditTargetFolio, setAuditTargetFolio] = useState<string | undefined>(undefined);

  // Instant Semaphore result state
  const [semaphoreResult, setSemaphoreResult] = useState<{
    folio: string;
    type: 'SUCCESS' | 'WARNING' | 'ERROR' | null;
    title: string;
    message: string;
    correlativo?: string;
  } | null>(null);

  // Computed metrics
  const totalSlots = activeDispatch?.palletsCount || 20;
  const loadedPallets = activeDispatch?.pallets?.filter(p => p && p.folio && p.folio.trim() !== '') || [];
  const loadedCount = loadedPallets.length;
  const progressPercent = Math.min(100, Math.round((loadedCount / totalSlots) * 100));

  // Quick single folio register handler
  const handleQuickRegisterFolio = async (folioOrData?: string | Partial<PalletRecord>) => {
    let target = '';
    let palletExtra: Partial<PalletRecord> = {};

    if (typeof folioOrData === 'string') {
      target = (folioOrData || inputFolio).trim();
    } else if (folioOrData && typeof folioOrData === 'object') {
      target = (folioOrData.folio || inputFolio).trim();
      palletExtra = folioOrData;
    } else {
      target = inputFolio.trim();
    }

    if (!target) return;

    if (!activeDispatch) {
      setSemaphoreResult({
        folio: target,
        type: 'ERROR',
        title: 'SIN DESPACHO ACTIVO',
        message: 'No hay un despacho seleccionado para registrar el folio.'
      });
      return;
    }

    // Validate against historical dispatch log
    const validation = await folioValidationService.validateFolio(target, {
      clientId: activeDispatch?.clientId || 'client-default',
      currentDispatchId: activeDispatch?.id || '',
      allDispatches: dispatches
    });

    if (validation.status === 'DESPACHADO') {
      try { navigator.vibrate?.([120, 60, 120, 60, 160]); } catch { /* ignore */ }
      setSemaphoreResult({
        folio: target,
        type: 'ERROR',
        title: '¡BLOQUEO! FOLIO YA FUE DESPACHADO',
        message: `El folio ${target} ya fue despachado previamente en ${validation.details?.existingCorrelativo || 'otro despacho'}.`,
        correlativo: validation.details?.existingCorrelativo
      });
      return;
    }

    if (validation.status === 'EN_PROCESO') {
      try { navigator.vibrate?.([120, 60, 120, 60, 160]); } catch { /* ignore */ }
      setSemaphoreResult({
        folio: target,
        type: 'ERROR',
        title: '¡BLOQUEO! FOLIO EN CURSO EN OTRO ANDÉN',
        message: `El folio ${target} se encuentra activo en el despacho ${validation.details?.existingCorrelativo || 'en curso'}.`,
        correlativo: validation.details?.existingCorrelativo
      });
      return;
    }

    // Check duplicate inside this dispatch
    const isDuplicate = activeDispatch.pallets?.some(
      p => p.folio && folioValidationService.normalizeFolio(p.folio) === folioValidationService.normalizeFolio(target)
    );

    if (isDuplicate) {
      try { navigator.vibrate?.([120, 60, 120, 60, 160]); } catch { /* ignore */ }
      setSemaphoreResult({
        folio: target,
        type: 'ERROR',
        title: '¡FOLIO DUPLICADO EN ESTE DESPACHO!',
        message: `El folio ${target} ya está cargado en este contenedor.`
      });
      return;
    }

    // Assign to next available slot
    const updatedPallets = [...(activeDispatch.pallets || [])];
    const emptySlotIdx = updatedPallets.findIndex(p => !p.folio || p.folio.trim() === '');
    const assignedSlotNum = emptySlotIdx >= 0 ? updatedPallets[emptySlotIdx].slotNumber : updatedPallets.length + 1;

    if (emptySlotIdx >= 0) {
      updatedPallets[emptySlotIdx] = {
        ...updatedPallets[emptySlotIdx],
        folio: target,
        especie: palletExtra.especie || updatedPallets[emptySlotIdx].especie || activeDispatch.speciesName || 'CEREZAS',
        variedad: palletExtra.variedad || updatedPallets[emptySlotIdx].variedad || activeDispatch.varietyName || 'LAPINS',
        calibre: palletExtra.calibre || updatedPallets[emptySlotIdx].calibre || '2JD',
        color: palletExtra.color || updatedPallets[emptySlotIdx].color || 'DARK',
        codigoEmbalaje: palletExtra.codigoEmbalaje || updatedPallets[emptySlotIdx].codigoEmbalaje || '123',
        nombreEtiqueta: palletExtra.nombreEtiqueta || updatedPallets[emptySlotIdx].nombreEtiqueta || 'Caja 5 kg',
        cajas: Number(palletExtra.cajas) || updatedPallets[emptySlotIdx].cajas || 160,
        temperatura: palletExtra.temperatura !== undefined ? Number(palletExtra.temperatura) : (updatedPallets[emptySlotIdx].temperatura || 1.8),
        physicallyScanned: true,
        scannedAt: new Date().toISOString()
      };
    } else {
      // Add new slot
      updatedPallets.push({
        id: `plt-${updatedPallets.length + 1}`,
        slotNumber: updatedPallets.length + 1,
        folio: target,
        especie: palletExtra.especie || activeDispatch.speciesName || 'CEREZAS',
        variedad: palletExtra.variedad || activeDispatch.varietyName || 'LAPINS',
        calibre: palletExtra.calibre || '2JD',
        color: palletExtra.color || 'DARK',
        codigoEmbalaje: palletExtra.codigoEmbalaje || '123',
        nombreEtiqueta: palletExtra.nombreEtiqueta || 'Caja 5 kg',
        cajas: Number(palletExtra.cajas) || 160,
        temperatura: palletExtra.temperatura !== undefined ? Number(palletExtra.temperatura) : 1.8,
        physicallyScanned: true,
        scannedAt: new Date().toISOString()
      });
    }

    // Reconcile with requestedPallets or auto-register if not present
    const cleanTarget = target.toUpperCase();
    let updatedRequested = activeDispatch.requestedPallets ? [...activeDispatch.requestedPallets] : [];
    const matchIdx = updatedRequested.findIndex(rp => rp.folio && rp.folio.trim().toUpperCase() === cleanTarget);

    if (matchIdx >= 0) {
      updatedRequested[matchIdx] = {
        ...updatedRequested[matchIdx],
        speciesName: palletExtra.especie || updatedRequested[matchIdx].speciesName,
        varietyName: palletExtra.variedad || updatedRequested[matchIdx].varietyName,
        caliber: palletExtra.calibre || updatedRequested[matchIdx].caliber,
        boxes: Number(palletExtra.cajas) || updatedRequested[matchIdx].boxes,
        codigoEmbalaje: palletExtra.codigoEmbalaje || updatedRequested[matchIdx].codigoEmbalaje,
        nombreEtiqueta: palletExtra.nombreEtiqueta || updatedRequested[matchIdx].nombreEtiqueta,
        status: 'CARGADO' as const,
        slotNumber: assignedSlotNum,
        physicallyScanned: true,
        reconciliationStatus: 'CARGADO' as const,
        scannedAt: new Date().toISOString()
      };
    } else {
      // Auto-register folio in the app even if not previously in the request
      updatedRequested.push({
        id: `rp-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        dispatchId: activeDispatch.id,
        folio: cleanTarget,
        speciesName: palletExtra.especie || activeDispatch.speciesName || 'CEREZAS',
        varietyName: palletExtra.variedad || activeDispatch.varietyName || 'LAPINS',
        caliber: palletExtra.calibre || '2JD',
        boxes: Number(palletExtra.cajas) || 160,
        codigoEmbalaje: palletExtra.codigoEmbalaje || '123',
        nombreEtiqueta: palletExtra.nombreEtiqueta || 'Caja 5 kg',
        temperatura: palletExtra.temperatura !== undefined ? Number(palletExtra.temperatura) : 1.8,
        clientId: activeDispatch.clientId || 'client-default',
        exporterId: activeDispatch.exporterId || '',
        plantId: activeDispatch.plantId || '',
        origin: 'OCR',
        status: 'NUEVO',
        physicallyScanned: true,
        slotNumber: assignedSlotNum,
        reconciliationStatus: 'CARGADO' as const,
        scannedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    const totalBoxes = updatedPallets.reduce((sum, p) => sum + (p.folio ? (p.cajas || 160) : 0), 0);

    onUpdateDispatch(
      {
        pallets: updatedPallets,
        palletsCount: Math.max(activeDispatch.palletsCount, updatedPallets.length),
        requestedPallets: updatedRequested,
        totalBoxes
      },
      'Carga en Andén',
      `Folio ${target} cargado en posición Slot #${assignedSlotNum}`
    );

    try { navigator.vibrate?.([45, 30, 65]); } catch { /* ignore */ }
    setSemaphoreResult({
      folio: target,
      type: 'SUCCESS',
      title: '¡FOLIO VÁLIDO Y CARGADO!',
      message: `Registrado correctamente en Slot #${assignedSlotNum} con datos completos.`
    });

    setInputFolio('');
  };

  const handleClearSlotInTerreno = (slotNumber: number) => {
    if (!activeDispatch) return;
    const oldPallet = activeDispatch.pallets?.find(p => p.slotNumber === slotNumber);
    const oldFolio = (oldPallet?.folio || '').trim().toUpperCase();

    const updatedPallets = (activeDispatch.pallets || []).map(p => {
      if (p.slotNumber === slotNumber) {
        return {
          ...p,
          folio: '',
          physicallyScanned: false,
          scannedAt: undefined,
          fotoPalletUrl: undefined,
          fotoTemperaturaUrl: undefined
        };
      }
      return p;
    });

    const updatedRequested = (activeDispatch.requestedPallets || []).map(rp => {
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

    const totalBoxes = updatedPallets.reduce((sum, p) => sum + (p.folio ? (p.cajas || 160) : 0), 0);

    onUpdateDispatch({
      pallets: updatedPallets,
      totalBoxes,
      requestedPallets: updatedRequested
    }, 'Liberación en Andén', `Posición #${slotNumber} liberada en andén`);

    setSemaphoreResult({
      folio: oldFolio || `Slot #${slotNumber}`,
      type: 'WARNING',
      title: 'POSICIÓN LIBERADA',
      message: `Se ha liberado la posición #${slotNumber} correctamente.`
    });
  };

  return (
    <div className="bg-[#F5F7FA] text-[#1F2937] p-2.5 sm:p-5 flex flex-col space-y-3.5 sm:space-y-4 rounded-2xl border border-[#E2E8F0] shadow-xs">
      {/* High-Visibility Top Bar for Outdoor / Dock Use */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl sm:rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        {/* Dock & Dispatch Selector */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#004DB3] text-white flex items-center justify-center font-black shadow-xs shrink-0">
            <Tablet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 font-mono font-bold text-[10px] sm:text-xs">
                MODO TERRENO • ANDÉN
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-[11px] text-[#64748B] font-bold hidden sm:inline">Despacho:</span>
              <select
                value={activeDispatch?.id}
                onChange={e => onSelectDispatch(e.target.value)}
                className="bg-white text-[#1F2937] font-mono font-bold text-xs sm:text-sm px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] focus:outline-none focus:border-[#004DB3] cursor-pointer max-w-[220px] sm:max-w-[320px] truncate"
              >
                {dispatches.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.correlativo || 'SIN CORRELATIVO'} - {d.numeroInstructivo} ({d.numeroContenedor || 'Sin CTN'})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Quick Container & Truck Stats + Exit */}
        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <div className="bg-[#F5F7FA] px-3 py-1.5 rounded-lg border border-[#E2E8F0]">
            <span className="text-[9px] uppercase font-mono text-[#64748B] block font-bold">Contenedor</span>
            <span className="text-sm font-mono font-black text-[#004DB3] tracking-wide">
              {activeDispatch?.numeroContenedor || 'SUDU 582910-4'}
            </span>
          </div>
          <div className="bg-[#F5F7FA] px-3 py-1.5 rounded-lg border border-[#E2E8F0] hidden md:block">
            <span className="text-[9px] uppercase font-mono text-[#64748B] block font-bold">Camión / Patente</span>
            <span className="text-xs font-mono font-bold text-[#1F2937]">
              {activeDispatch?.patenteCamion || 'ABCD-12'}
            </span>
          </div>

          <button
            type="button"
            onClick={onExitTerreno}
            className="min-h-[40px] px-3 sm:px-4 py-2 bg-white hover:bg-slate-50 text-[#1F2937] font-bold text-xs rounded-lg border border-[#E2E8F0] transition cursor-pointer shrink-0 shadow-2xs"
          >
            Modo Oficina
          </button>
        </div>
      </div>

      {/* Progress & Live Loading Counter */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl sm:rounded-2xl p-3.5 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-mono font-bold text-[#64748B] tracking-wider block leading-none">
                Avance de Carga en Andén
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl sm:text-3xl font-mono font-black text-[#1F2937]">
                  {loadedCount} / {totalSlots}
                </span>
                <span className="text-xs font-mono font-bold text-emerald-700">
                  Pallets ({progressPercent}%)
                </span>
              </div>
            </div>
          </div>

          {/* Quick status pill & action */}
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full font-bold font-mono text-[10px] sm:text-xs border ${
                progressPercent === 100
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-50 text-amber-800 border-amber-300'
              }`}
            >
              {progressPercent === 100 ? '● CARGA COMPLETA' : '● EN CARGA ACTIVA'}
            </span>

            <button
              type="button"
              onClick={() => onOpenFlow(activeDispatch.id, '04-recepcion-pallets')}
              className="min-h-[40px] px-3 py-1.5 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-lg text-xs font-bold font-mono transition flex items-center shadow-xs"
            >
              Detalle
            </button>
          </div>
        </div>

        {/* High-contrast progress bar */}
        <div className="w-full bg-[#F5F7FA] rounded-full h-3 overflow-hidden border border-[#E2E8F0]">
          <div
            className="bg-emerald-500 h-full rounded-full transition-all duration-300 shadow-xs"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Instant Semaphore Alert Banner */}
      {semaphoreResult && (
        <div
          className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 transition animate-in fade-in shadow-xs ${
            semaphoreResult.type === 'SUCCESS'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : semaphoreResult.type === 'ERROR'
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                semaphoreResult.type === 'SUCCESS'
                  ? 'bg-emerald-600 text-white'
                  : semaphoreResult.type === 'ERROR'
                  ? 'bg-rose-600 text-white'
                  : 'bg-amber-500 text-slate-950'
              }`}
            >
              {semaphoreResult.type === 'SUCCESS' && <CheckCircle2 className="w-5 h-5" />}
              {semaphoreResult.type === 'ERROR' && <ShieldAlert className="w-5 h-5" />}
              {semaphoreResult.type === 'WARNING' && <AlertTriangle className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-black uppercase tracking-wide">
                  {semaphoreResult.title}
                </span>
                <span className="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-white/80 border border-slate-200">
                  {semaphoreResult.folio}
                </span>
              </div>
              <p className="text-xs font-medium mt-0.5">
                {semaphoreResult.message}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {semaphoreResult.type === 'ERROR' && (
              <button
                type="button"
                onClick={() => {
                  setAuditTargetFolio(semaphoreResult.folio);
                  setIsAuditModalOpen(true);
                }}
                className="min-h-[40px] px-2.5 py-1.5 bg-white text-rose-900 border border-rose-300 font-bold text-xs rounded-lg hover:bg-rose-100 transition shadow-2xs"
              >
                7 Puntos
              </button>
            )}
            <button
              type="button"
              onClick={() => setSemaphoreResult(null)}
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Operational Action Buttons (40-44px optimal height, ergonomic on mobile/desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* 1. ESCANEAR FOLIO Button */}
        <button
          type="button"
          onClick={() => {
            if (onOpenOcrFolio) {
              onOpenOcrFolio();
            } else {
              setIsCameraOpen(true);
            }
          }}
          className="min-h-[44px] bg-[#6DB300] hover:bg-[#5ea000] text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 shadow-xs transition active:scale-98 cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          <span>ESCANEAR FOLIO</span>
        </button>

        {/* 2. ESCANEAR INSTRUCTIVO Button */}
        <button
          type="button"
          onClick={() => {
            if (onOpenOcrInstructivo) {
              onOpenOcrInstructivo();
            } else if (activeDispatch) {
              onOpenFlow(activeDispatch.id, '03-instructivo');
            }
          }}
          className="min-h-[44px] bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 shadow-xs transition active:scale-98 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          <span>ESCANEAR INSTRUCTIVO</span>
        </button>

        {/* 3. Fast Manual Input (42px height, touch friendly) */}
        <div className="h-[44px] bg-white border border-[#E2E8F0] rounded-xl p-1 flex items-center gap-1.5 shadow-xs">
          <input
            type="text"
            value={inputFolio}
            onChange={e => setInputFolio(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                handleQuickRegisterFolio();
              }
            }}
            placeholder="DIGITAR FOLIO..."
            className="flex-1 h-full bg-[#F5F7FA] text-[#1F2937] font-mono font-bold text-xs sm:text-sm px-2.5 rounded-lg border border-[#E2E8F0] placeholder-slate-400 focus:outline-none focus:border-[#004DB3] uppercase"
          />
          <button
            type="button"
            onClick={() => handleQuickRegisterFolio()}
            disabled={!inputFolio.trim()}
            className="h-full px-3.5 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-200 text-white disabled:text-slate-400 font-bold text-xs rounded-lg transition flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <Check className="w-4 h-4" />
            <span>CARGAR</span>
          </button>
        </div>

        {/* 4. 7-Point Audit Tool */}
        <button
          type="button"
          onClick={() => {
            setAuditTargetFolio(undefined);
            setIsAuditModalOpen(true);
          }}
          className="min-h-[44px] bg-white hover:bg-slate-50 text-[#004DB3] font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 border border-[#E2E8F0] shadow-xs transition active:scale-98 cursor-pointer"
        >
          <History className="w-4 h-4 text-[#004DB3]" />
          <span>AUDITAR FOLIO (7 PUNTOS)</span>
        </button>
      </div>

      {/* Visual Stowage Grid (Matriz de Carga en Andén) */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl sm:rounded-2xl p-3 sm:p-4 flex-1 flex flex-col shadow-xs">
        <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0] mb-2.5">
          <div className="flex items-center gap-2">
            <Box className="w-4 h-4 text-[#004DB3]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#1F2937]">
              Posiciones de Pallets en Contenedor (Izquierda / Derecha)
            </h3>
          </div>
          <span className="text-[10px] font-mono text-[#64748B] hidden sm:inline">
            Vista hacia el fondo del camión
          </span>
        </div>

        {/* Visual 2-Column Grid */}
        <div className="grid grid-cols-2 gap-2 overflow-y-auto max-h-[380px] p-0.5">
          {Array.from({ length: totalSlots }).map((_, idx) => {
            const slotNum = idx + 1;
            const pallet = activeDispatch?.pallets?.find(p => p.slotNumber === slotNum);
            const isLoaded = Boolean(pallet?.folio && pallet.folio.trim() !== '');

            return (
              <div
                key={slotNum}
                className={`p-2.5 rounded-lg border flex items-center justify-between transition ${
                  isLoaded
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-[#F5F7FA] border-[#E2E8F0] text-[#64748B]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-md font-mono font-black text-xs flex items-center justify-center shrink-0 ${
                      isLoaded ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    #{slotNum}
                  </div>
                  <div className="min-w-0">
                    {isLoaded ? (
                      <div className="truncate">
                        <span className="font-mono font-bold text-xs text-emerald-900 block truncate">
                          {pallet?.folio}
                        </span>
                        <span className="text-[10px] text-emerald-700 font-medium block truncate">
                          {pallet?.cajas || 160} cjs · {pallet?.temperatura || 1.8}°C
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] font-mono font-semibold text-slate-400">
                        Disponible
                      </span>
                    )}
                  </div>
                </div>

                {isLoaded ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setAuditTargetFolio(pallet?.folio);
                        setIsAuditModalOpen(true);
                      }}
                      className="p-1.5 bg-white hover:bg-emerald-100 text-emerald-800 rounded border border-emerald-200 transition min-h-[30px] min-w-[30px] flex items-center justify-center cursor-pointer"
                      title="Auditar este folio"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`¿Liberar posición #${slotNum} (Folio ${pallet?.folio})?`)) {
                          handleClearSlotInTerreno(slotNum);
                        }
                      }}
                      className="p-1.5 bg-white hover:bg-rose-100 text-rose-700 rounded border border-rose-200 transition min-h-[30px] min-w-[30px] flex items-center justify-center cursor-pointer"
                      title="Liberar posición"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const folio = window.prompt(`Ingresar número de folio para Posición #${slotNum}:`);
                      if (folio && folio.trim()) {
                        handleQuickRegisterFolio(folio.trim());
                      }
                    }}
                    className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 rounded border border-slate-300 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                    title={`Asignar a Posición #${slotNum}`}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Asignar</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Camera OCR Scanner Modal */}
      <FolioCameraScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onConfirmFolios={items => {
          items.forEach(it => {
            if (it.folio) {
              handleQuickRegisterFolio({
                folio: it.folio,
                especie: (it as any).speciesName || (it as any).especie,
                variedad: (it as any).varietyName || (it as any).variedad,
                calibre: (it as any).caliber || (it as any).calibre,
                cajas: (it as any).boxes || (it as any).cajas,
                codigoEmbalaje: it.codigoEmbalaje
              });
            }
          });
          setIsCameraOpen(false);
        }}
        clientId={activeDispatch?.clientId || 'client-default'}
        exporterId={activeDispatch?.exporterId || ''}
        plantId={activeDispatch?.plantId || ''}
        allDispatches={dispatches}
      />

      {/* Folio 7-Point Audit Modal */}
      <FolioHistoryQueryModal
        isOpen={isAuditModalOpen}
        onClose={() => {
          setIsAuditModalOpen(false);
          setAuditTargetFolio(undefined);
        }}
        clientId={activeDispatch?.clientId || 'client-default'}
        allDispatches={dispatches}
        initialFolio={auditTargetFolio}
      />
    </div>
  );
};
