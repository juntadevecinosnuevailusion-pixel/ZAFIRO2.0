import React, { useState, useRef, useMemo } from 'react';
import {
  ScanLine,
  Camera,
  Thermometer,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  ArrowRight,
  ArrowLeft,
  Edit3,
  Trash2,
  ShieldCheck,
  Box,
  Clock,
  User,
  X,
  Plus
} from 'lucide-react';
import {
  Dispatch,
  PalletRecord,
  PackagingCodeMaster,
  PalletPhysicalCondition
} from '../../types';
import { OcrFolioScannerModal, ScannedFolioResult } from '../modals/OcrFolioScannerModal';
import { folioValidationService } from '../../services/folioValidationService';
import { optimizeImageFile } from '../../utils/imageOptimizer';
import { indexedDbService } from '../../services/storage/indexedDbService';

interface Step04RecepcionPalletsProps {
  dispatch: Dispatch;
  allDispatches?: Dispatch[];
  packagingCodes: PackagingCodeMaster[];
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
  currentUserName?: string;
}

export interface PalletReceptionAlert {
  code:
    | 'DUPLICADO'
    | 'PREVIAMENTE_DESPACHADO'
    | 'NO_SOLICITADO'
    | 'DIFERENCIA_VARIEDAD'
    | 'DIFERENCIA_EMBALAJE'
    | 'DIFERENCIA_CAJAS'
    | 'OCR_INCOMPLETO';
  severity: 'ERROR' | 'WARNING';
  message: string;
}

const PHYSICAL_STATES: Array<{
  value: PalletPhysicalCondition;
  label: string;
  badgeClass: string;
}> = [
  { value: 'OPTIMO', label: 'Óptimo', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 'CON_OBSERVACIONES', label: 'Con observaciones', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'DANADO', label: 'Dañado', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300' },
  { value: 'RECHAZADO', label: 'Rechazado', badgeClass: 'bg-slate-800 text-white border-slate-900' }
];

export const Step04RecepcionPallets: React.FC<Step04RecepcionPalletsProps> = ({
  dispatch,
  allDispatches = [],
  packagingCodes,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole,
  currentUserName = 'Operador Andén'
}) => {
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';
  const targetCount = dispatch.palletsCount || 20;
  const pallets = dispatch.pallets || [];
  const requestedPallets = dispatch.requestedPallets || [];

  const [scannerOpen, setScannerOpen] = useState(false);
  const [selectedSlotForScan, setSelectedSlotForScan] = useState<number>(1);
  const [activeEditPallet, setActiveEditPallet] = useState<PalletRecord | null>(null);
  const [receptionBanner, setReceptionBanner] = useState<{
    type: 'SUCCESS' | 'WARNING' | 'ERROR';
    title: string;
    alerts: PalletReceptionAlert[];
  } | null>(null);

  const pulpPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const conditionPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const receivedPallets = useMemo(
    () => pallets.filter(p => p && p.folio && p.folio.trim() !== ''),
    [pallets]
  );

  const reconciliation = useMemo(
    () => folioValidationService.reconcileRequestedVsPhysical(requestedPallets, pallets),
    [requestedPallets, pallets]
  );

  /**
   * Evalúa las 7 validaciones obligatorias de recepción en andén para un pallet.
   */
  const evaluatePalletValidations = (
    candidate: Partial<PalletRecord>,
    ignoreSlotNumber?: number
  ): PalletReceptionAlert[] => {
    const issues: PalletReceptionAlert[] = [];
    const folio = (candidate.folio || '').trim();
    const cleanFolio = folio.toUpperCase();

    if (!cleanFolio) {
      issues.push({
        code: 'OCR_INCOMPLETO',
        severity: 'ERROR',
        message: 'Folio vacío o no reconocido por OCR.'
      });
      return issues;
    }

    // 1. Folio duplicado en esta operación
    const dupInCurrent = pallets.find(
      p =>
        p &&
        p.folio &&
        p.folio.trim().toUpperCase() === cleanFolio &&
        (ignoreSlotNumber === undefined || p.slotNumber !== ignoreSlotNumber)
    );
    if (dupInCurrent) {
      issues.push({
        code: 'DUPLICADO',
        severity: 'ERROR',
        message: `Folio duplicado: ya fue recibido en el slot #${dupInCurrent.slotNumber} de esta operación.`
      });
    }

    // 2. Pallet previamente despachado en otra operación histórica
    const prevDispatched = allDispatches.find(
      d =>
        d &&
        d.id !== dispatch.id &&
        (d.status === 'Cerrado' || d.status === 'Validado' || d.status === 'En proceso') &&
        d.pallets?.some(p => p && p.folio && p.folio.trim().toUpperCase() === cleanFolio)
    );
    if (prevDispatched) {
      issues.push({
        code: 'PREVIAMENTE_DESPACHADO',
        severity: 'ERROR',
        message: `Pallet previamente despachado/asignado en ${prevDispatched.correlativo || prevDispatched.numeroInstructivo} (${prevDispatched.status}).`
      });
    }

    // 3. Validación contra instructivo (si hay folios solicitados)
    const matchedReq = requestedPallets.find(
      rp => rp && rp.folio && rp.folio.trim().toUpperCase() === cleanFolio
    );

    if (requestedPallets.length > 0 && !matchedReq) {
      issues.push({
        code: 'NO_SOLICITADO',
        severity: 'WARNING',
        message: `Folio ${folio} NO figura en la lista de folios solicitados del instructivo.`
      });
    }

    // 4. Diferencia de variedad (vs folio solicitado o variedad del instructivo)
    const expectedVar = (matchedReq?.varietyName || dispatch.varietyName || '').trim().toUpperCase();
    const actualVar = (candidate.variedad || '').trim().toUpperCase();
    if (expectedVar && actualVar && expectedVar !== actualVar) {
      issues.push({
        code: 'DIFERENCIA_VARIEDAD',
        severity: 'WARNING',
        message: `Diferencia de variedad: instructivo indica "${expectedVar}", pallet indica "${actualVar}".`
      });
    }

    // 5. Diferencia de embalaje
    const expectedPkg = (matchedReq?.codigoEmbalaje || '').trim().toUpperCase();
    const actualPkg = (candidate.codigoEmbalaje || '').trim().toUpperCase();
    if (expectedPkg && actualPkg && expectedPkg !== actualPkg) {
      issues.push({
        code: 'DIFERENCIA_EMBALAJE',
        severity: 'WARNING',
        message: `Diferencia de embalaje: instructivo indica código "${expectedPkg}", pallet indica "${actualPkg}".`
      });
    }

    // 6. Diferencia de cajas
    const expectedBoxes = matchedReq?.boxes ? Number(matchedReq.boxes) : 0;
    const actualBoxes = candidate.cajas ? Number(candidate.cajas) : 0;
    if (expectedBoxes > 0 && actualBoxes > 0 && expectedBoxes !== actualBoxes) {
      issues.push({
        code: 'DIFERENCIA_CAJAS',
        severity: 'WARNING',
        message: `Diferencia de cajas: instructivo indica ${expectedBoxes} cajas, pallet indica ${actualBoxes} cajas.`
      });
    }

    // 7. Información OCR incompleta
    const missingOcrFields: string[] = [];
    if (!candidate.especie?.trim()) missingOcrFields.push('Especie');
    if (!candidate.variedad?.trim()) missingOcrFields.push('Variedad');
    if (!candidate.calibre?.trim()) missingOcrFields.push('Calibre');
    if (!candidate.cajas || Number(candidate.cajas) <= 0) missingOcrFields.push('Cajas');
    if (!candidate.codigoEmbalaje?.trim() && !candidate.tipoEmbalaje?.trim()) missingOcrFields.push('Embalaje');

    if (missingOcrFields.length > 0) {
      issues.push({
        code: 'OCR_INCOMPLETO',
        severity: 'WARNING',
        message: `Información OCR incompleta (${missingOcrFields.join(', ')}). Confirme o complete manualmente.`
      });
    }

    return issues;
  };

  const getNextSlotNumber = (): number => {
    const emptySlot = pallets.find(p => !p.folio || p.folio.trim() === '');
    if (emptySlot) return emptySlot.slotNumber;
    return pallets.length + 1;
  };

  const openScannerForNext = (slotNumber?: number) => {
    setSelectedSlotForScan(slotNumber ?? getNextSlotNumber());
    setScannerOpen(true);
  };

  const persistPallet = (record: PalletRecord, alerts: PalletReceptionAlert[]) => {
    const nowIso = new Date().toISOString();
    const updatedPallets = [...pallets];
    const idx = updatedPallets.findIndex(p => p.slotNumber === record.slotNumber);

    const enrichedRecord: PalletRecord = {
      ...record,
      recibidoEnAnden: true,
      recibidoEnAndenAt: record.recibidoEnAndenAt || nowIso,
      recibidoPor: record.recibidoPor || currentUserName,
      estadoFisicoPallet: record.estadoFisicoPallet || 'OPTIMO',
      physicallyScanned: true,
      scannedAt: record.scannedAt || nowIso,
      ocrConfirmedBy: currentUserName,
      ocrConfirmedAt: nowIso,
      needsReview: alerts.some(a => a.code === 'OCR_INCOMPLETO') && !record.ocrConfirmedAt
    };

    if (idx >= 0) {
      updatedPallets[idx] = enrichedRecord;
    } else {
      updatedPallets.push(enrichedRecord);
    }

    updatedPallets.sort((a, b) => a.slotNumber - b.slotNumber);

    const cleanFolio = enrichedRecord.folio.trim().toUpperCase();
    const updatedRequested = requestedPallets.map(rp => {
      if (rp.folio && rp.folio.trim().toUpperCase() === cleanFolio) {
        return {
          ...rp,
          physicallyScanned: true,
          scannedAt: nowIso,
          slotNumber: enrichedRecord.slotNumber,
          reconciliationStatus: 'ESCANEADO' as const
        };
      }
      return rp;
    });

    const totalBoxes = updatedPallets.reduce(
      (sum, p) => sum + (p.folio && p.folio.trim() ? Number(p.cajas) || 0 : 0),
      0
    );

    const pulpNote =
      enrichedRecord.temperatura !== undefined
        ? ` · Pulpa: ${enrichedRecord.temperatura}°C (${enrichedRecord.temperaturaPulpaOperador || currentUserName})`
        : '';

    onUpdateDispatch(
      {
        pallets: updatedPallets,
        requestedPallets: updatedRequested,
        totalBoxes,
        status: dispatch.status === 'Programado' ? 'En proceso' : dispatch.status
      },
      'Etapa 04 — Recepción Pallet en Andén',
      `Folio ${enrichedRecord.folio} (#${enrichedRecord.slotNumber}) · ${enrichedRecord.variedad || 'S/V'} · ${enrichedRecord.cajas || 0} cjs · Estado: ${enrichedRecord.estadoFisicoPallet}${pulpNote}`
    );
  };

  // Callback directo al confirmar lectura OCR en ventana Jumbo
  const handleConfirmOcrResult = (result: ScannedFolioResult) => {
    const slotNum = result.slotNumber || selectedSlotForScan || getNextSlotNumber();
    const candidate: PalletRecord = {
      id: `plt-${slotNum}-${Date.now()}`,
      slotNumber: slotNum,
      folio: String(result.folio).trim(), // Conserva ceros iniciales intactos
      especie: result.especie || '',
      variedad: result.variedad || '',
      calibre: result.calibre || '',
      color: result.color || '',
      tipoEmbalaje: result.tipoEmbalaje || '',
      codigoEmbalaje: result.codigoEmbalaje || '',
      nombreEtiqueta: result.nombreEtiqueta || '',
      cajas: Number(result.cajas) || 0,
      productor: result.productor || '',
      csg: result.csg || '',
      lote: result.lote || '',
      temperatura: result.temperatura !== undefined ? Number(result.temperatura) : undefined,
      temperaturaPulpaOperador: result.temperatura !== undefined ? currentUserName : undefined,
      temperaturaPulpaFechaHora: result.temperatura !== undefined ? new Date().toISOString() : undefined,
      fotoPalletUrl: result.fotoUrl,
      estadoFisicoPallet: 'OPTIMO',
      recibidoEnAnden: true,
      physicallyScanned: true,
      ocrConfidence: result.ocrConfidence,
      ocrStatus: result.source === 'OCR' ? 'CONFIRMADO' : 'INGRESO_MANUAL'
    };

    const alerts = evaluatePalletValidations(candidate, slotNum);
    const blockingError = alerts.find(
      a => a.code === 'DUPLICADO' || a.code === 'PREVIAMENTE_DESPACHADO'
    );

    if (blockingError) {
      setReceptionBanner({
        type: 'ERROR',
        title: `Recepción bloqueada para Folio ${candidate.folio}`,
        alerts
      });
      setScannerOpen(false);
      return;
    }

    // Abrir ficha rápida para completar temperatura de pulpa (opcional) y estado físico del pallet
    setScannerOpen(false);
    setActiveEditPallet(candidate);
    setReceptionBanner({
      type: alerts.length > 0 ? 'WARNING' : 'SUCCESS',
      title:
        alerts.length > 0
          ? `Folio ${candidate.folio} leído con ${alerts.length} observación(es) — complete pulpa y estado físico`
          : `Folio ${candidate.folio} validado contra instructivo — confirme estado físico y temperatura de pulpa`,
      alerts
    });
  };

  const handleSaveEditModal = () => {
    if (!activeEditPallet) return;
    const alerts = evaluatePalletValidations(activeEditPallet, activeEditPallet.slotNumber);
    const blocking = alerts.find(a => a.code === 'DUPLICADO' || a.code === 'PREVIAMENTE_DESPACHADO');
    if (blocking) {
      alert(blocking.message);
      return;
    }
    if (!activeEditPallet.folio.trim()) {
      alert('El número de folio es obligatorio.');
      return;
    }

    const nowIso = new Date().toISOString();
    const recordToSave: PalletRecord = {
      ...activeEditPallet,
      folio: activeEditPallet.folio.trim(),
      temperaturaPulpaOperador:
        activeEditPallet.temperatura !== undefined
          ? activeEditPallet.temperaturaPulpaOperador || currentUserName
          : undefined,
      temperaturaPulpaFechaHora:
        activeEditPallet.temperatura !== undefined
          ? activeEditPallet.temperaturaPulpaFechaHora || nowIso
          : undefined,
      needsReview: false
    };

    persistPallet(recordToSave, alerts);
    setReceptionBanner({
      type: alerts.length > 0 ? 'WARNING' : 'SUCCESS',
      title: `Pallet Folio ${recordToSave.folio} guardado en Andén (#${recordToSave.slotNumber})`,
      alerts
    });
    setActiveEditPallet(null);
  };

  const handleUploadPulpPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeEditPallet) return;
    const dataUrl = await optimizeImageFile(file, 1400, 1400, 0.82);
    if (dataUrl) {
      void indexedDbService.savePhotoDataUrl(
        dispatch.id,
        '04-recepcion-pallets',
        `pulpa-${activeEditPallet.folio || activeEditPallet.slotNumber}`,
        dataUrl
      );
      setActiveEditPallet(prev =>
        prev
          ? {
              ...prev,
              fotoTemperaturaUrl: dataUrl,
              temperaturaPulpaOperador: currentUserName,
              temperaturaPulpaFechaHora: new Date().toISOString()
            }
          : null
      );
    }
  };

  const handleUploadConditionPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeEditPallet) return;
    const dataUrl = await optimizeImageFile(file, 1400, 1400, 0.82);
    if (dataUrl) {
      void indexedDbService.savePhotoDataUrl(
        dispatch.id,
        '04-recepcion-pallets',
        `estado-${activeEditPallet.folio || activeEditPallet.slotNumber}`,
        dataUrl
      );
      setActiveEditPallet(prev => (prev ? { ...prev, fotoEstadoFisicoUrl: dataUrl } : null));
    }
  };

  const handleRemoveReceivedPallet = (slotNumber: number) => {
    const target = pallets.find(p => p.slotNumber === slotNumber);
    if (!target) return;
    if (!window.confirm(`¿Eliminar el pallet Folio ${target.folio} de la recepción de andén?`)) return;

    const updated = pallets.filter(p => p.slotNumber !== slotNumber);
    const totalBoxes = updated.reduce((s, p) => s + (p.folio ? Number(p.cajas) || 0 : 0), 0);
    onUpdateDispatch(
      { pallets: updated, totalBoxes },
      'Etapa 04 — Retiro Pallet Andén',
      `Folio ${target.folio} retirado de recepción en andén`
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Main Camera CTA (Mobile-First) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#6DB300] text-white flex items-center justify-center shrink-0">
              <ScanLine className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono font-black text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                  ETAPA 04
                </span>
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  Recepción de Pallets en Andén
                </h2>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Fotografíe la ventana Jumbo, valide contra el instructivo, registre temperatura de pulpa (si corresponde) y estado físico del pallet.
              </p>
            </div>
          </div>

          {canEdit && (
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                id="btn-step04-scan-jumbo"
                type="button"
                onClick={() => openScannerForNext()}
                className="flex-1 sm:flex-initial min-h-[56px] px-5 py-3 bg-[#6DB300] hover:bg-[#5ea000] text-white font-black text-sm sm:text-base rounded-2xl flex items-center justify-center gap-2 shadow-md transition active:scale-98 cursor-pointer"
              >
                <Camera className="w-5 h-5 shrink-0" />
                <span>Fotografiar Ventana Jumbo (OCR)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveEditPallet({
                    id: `plt-manual-${Date.now()}`,
                    slotNumber: getNextSlotNumber(),
                    folio: '',
                    especie: dispatch.speciesName || '',
                    variedad: dispatch.varietyName || '',
                    calibre: '',
                    color: '',
                    codigoEmbalaje: '',
                    nombreEtiqueta: '',
                    cajas: 0,
                    estadoFisicoPallet: 'OPTIMO',
                    recibidoEnAnden: true,
                    physicallyScanned: false,
                    ocrStatus: 'INGRESO_MANUAL'
                  })
                }
                className="min-h-[56px] px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-950 font-black text-sm rounded-2xl border-2 border-slate-400 flex items-center gap-1.5 transition cursor-pointer shrink-0"
                title="Ingreso manual asistido"
              >
                <Plus className="w-5 h-5" />
                <span className="hidden md:inline">Manual</span>
              </button>
            </div>
          )}
        </div>

        {/* Metrics Strip (High contrast solar + tabular numerals) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center pt-2 border-t-2 border-slate-200">
          <div className="bg-slate-50 p-3 rounded-xl border-2 border-slate-300">
            <span className="text-[11px] font-mono font-bold text-slate-700 block">RECIBIDOS ANDÉN</span>
            <strong className="text-xl font-mono tabular-field font-black text-[#004DB3]">
              {receivedPallets.length} / {targetCount}
            </strong>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl border-2 border-slate-300">
            <span className="text-[11px] font-mono font-bold text-slate-700 block">SOLICITADOS INST.</span>
            <strong className="text-xl font-mono tabular-field font-black text-slate-950">
              {reconciliation.totalSolicitados}
            </strong>
          </div>
          <div className="bg-emerald-50 p-3 rounded-xl border-2 border-emerald-500">
            <span className="text-[11px] font-mono font-bold text-emerald-900 block">COINCIDENTES</span>
            <strong className="text-xl font-mono tabular-field font-black text-emerald-950">
              {reconciliation.totalMatched}
            </strong>
          </div>
          <div className="bg-amber-50 p-3 rounded-xl border-2 border-amber-500">
            <span className="text-[11px] font-mono font-bold text-amber-900 block">NO SOLICITADOS</span>
            <strong className="text-xl font-mono tabular-field font-black text-amber-950">
              {reconciliation.extraCount}
            </strong>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl border-2 border-slate-300 col-span-2 sm:col-span-1">
            <span className="text-[11px] font-mono font-bold text-slate-700 block">TOTAL CAJAS</span>
            <strong className="text-xl font-mono tabular-field font-black text-slate-950">
              {receivedPallets.reduce((s, p) => s + (Number(p.cajas) || 0), 0)}
            </strong>
          </div>
        </div>
      </div>

      {/* Live Reception Alert Banner */}
      {receptionBanner && (
        <div
          className={`p-4 rounded-2xl border space-y-2 shadow-xs ${
            receptionBanner.type === 'ERROR'
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : receptionBanner.type === 'WARNING'
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-emerald-50 border-emerald-300 text-emerald-950'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              {receptionBanner.type === 'ERROR' ? (
                <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
              ) : receptionBanner.type === 'WARNING' ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              )}
              <strong className="text-xs sm:text-sm font-black">{receptionBanner.title}</strong>
            </div>
            <button
              type="button"
              onClick={() => setReceptionBanner(null)}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {receptionBanner.alerts.length > 0 && (
            <ul className="space-y-1 pl-7 text-xs">
              {receptionBanner.alerts.map((al, i) => (
                <li key={i} className="font-semibold">
                  [{al.code}] {al.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Received Pallets List (Mobile Cards + Tablet/Desktop Table) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Box className="w-4 h-4 text-[#004DB3]" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Pallets Recibidos Físicamente en Andén ({receivedPallets.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Validación automática vs Instructivo
          </span>
        </div>

        {receivedPallets.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <Camera className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              Aún no se han recibido pallets en el andén
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Presione "Fotografiar Ventana Jumbo (OCR)" para escanear la primera etiqueta de pallet, validar el folio y registrar su estado físico.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {receivedPallets.map(pallet => {
              const alerts = evaluatePalletValidations(pallet, pallet.slotNumber);
              const conditionObj =
                PHYSICAL_STATES.find(s => s.value === (pallet.estadoFisicoPallet || 'OPTIMO')) ||
                PHYSICAL_STATES[0];

              return (
                <div
                  key={pallet.id || pallet.slotNumber}
                  className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#004DB3]/10 text-[#004DB3] font-mono font-black text-xs flex items-center justify-center shrink-0">
                      #{pallet.slotNumber}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-sm text-slate-900">
                          {pallet.folio}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${conditionObj.badgeClass}`}
                        >
                          {conditionObj.label}
                        </span>
                        {pallet.temperatura !== undefined && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 text-[#004DB3] border border-blue-200">
                            <Thermometer className="w-3 h-3" />
                            Pulpa: {pallet.temperatura.toFixed(1)}°C
                          </span>
                        )}
                        {pallet.ocrConfidence && (
                          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            OCR {Math.round(pallet.ocrConfidence * 100)}%
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600">
                        <strong>{pallet.especie || 'Sin especie'}</strong> · {pallet.variedad || 'Sin variedad'} · Calibre:{' '}
                        <span className="font-mono font-semibold">{pallet.calibre || '-'}</span> · Color:{' '}
                        <span>{pallet.color || '-'}</span> · Embalaje:{' '}
                        <span className="font-mono">{pallet.codigoEmbalaje || pallet.tipoEmbalaje || '-'}</span> ·{' '}
                        <strong className="font-mono text-slate-900">{pallet.cajas || 0} cajas</strong>
                      </p>

                      {pallet.temperatura !== undefined && pallet.temperaturaPulpaOperador && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3" />
                            Pulpa por: {pallet.temperaturaPulpaOperador}
                          </span>
                          {pallet.temperaturaPulpaFechaHora && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="w-3 h-3" />
                              {pallet.temperaturaPulpaFechaHora.replace('T', ' ').substring(0, 16)}
                            </span>
                          )}
                        </p>
                      )}

                      {alerts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {alerts.map((al, i) => (
                            <span
                              key={i}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                                al.severity === 'ERROR'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'bg-amber-100 text-amber-900 border border-amber-300'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {al.message}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Evidence thumbs + Edit/Delete */}
                  <div className="flex items-center gap-2 shrink-0 justify-end">
                    {pallet.fotoPalletUrl && (
                      <img
                        src={pallet.fotoPalletUrl}
                        alt={`Etiqueta ${pallet.folio}`}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                        title="Foto Ventana Jumbo"
                      />
                    )}
                    {pallet.fotoTemperaturaUrl && (
                      <img
                        src={pallet.fotoTemperaturaUrl}
                        alt={`Pulpa ${pallet.folio}`}
                        className="w-10 h-10 rounded-lg object-cover border border-blue-300"
                        title="Evidencia Temperatura de Pulpa"
                      />
                    )}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveEditPallet({ ...pallet })}
                          className="min-h-[40px] px-3 py-2 bg-slate-100 hover:bg-blue-50 text-[#004DB3] border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar / Pulpa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveReceivedPallet(pallet.slotNumber)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 rounded-xl cursor-pointer"
                          title="Retirar pallet"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Sticky en Zona del Pulgar (>=56px, gap >=8px) */}
      <div className="thumb-sticky-bar bg-white border-2 border-slate-300 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-xs">
        <button
          type="button"
          onClick={onPrev}
          className="w-full sm:w-auto min-h-[56px] px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-950 border-2 border-slate-400 text-sm font-black rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Volver a Etapa 03 Instructivo</span>
        </button>

        <button
          id="btn-step04-continue"
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto min-h-[56px] px-6 py-3 bg-[#004DB3] hover:bg-[#003d8f] text-white text-sm font-black uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
        >
          <span>Continuar → Etapa 05 Estiba</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      {/* OCR VENTANA JUMBO SCANNER MODAL */}
      <OcrFolioScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onConfirmFolio={handleConfirmOcrResult}
        targetSlotNumber={selectedSlotForScan}
        dispatch={dispatch}
        allDispatches={allDispatches}
        packagingCodes={packagingCodes}
        title="Etapa 04 — Escaneo OCR Ventana Jumbo en Andén"
      />

      {/* MODAL DE CONFIRMACIÓN DE RECEPCIÓN: PULPA + ESTADO FÍSICO + DATOS */}
      {activeEditPallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-4 bg-[#004DB3] text-white flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-mono uppercase text-blue-200 block">
                  Recepción en Andén · Slot #{activeEditPallet.slotNumber}
                </span>
                <h3 className="text-sm sm:text-base font-black">
                  Confirmar Pallet, Temperatura de Pulpa y Estado Físico
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveEditPallet(null)}
                className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              ref={pulpPhotoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleUploadPulpPhoto}
            />
            <input
              ref={conditionPhotoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleUploadConditionPhoto}
            />

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
              {/* Datos de Etiqueta */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block font-bold text-slate-700 mb-1">
                    Folio (Conserva ceros) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={activeEditPallet.folio}
                    onChange={e => setActiveEditPallet({ ...activeEditPallet, folio: e.target.value })}
                    placeholder="Ej: 0080000172"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-black text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Especie</label>
                  <input
                    type="text"
                    value={activeEditPallet.especie}
                    onChange={e => setActiveEditPallet({ ...activeEditPallet, especie: e.target.value.toUpperCase() })}
                    placeholder="No detectado"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Variedad</label>
                  <input
                    type="text"
                    value={activeEditPallet.variedad}
                    onChange={e => setActiveEditPallet({ ...activeEditPallet, variedad: e.target.value.toUpperCase() })}
                    placeholder="No detectado"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Calibre</label>
                  <input
                    type="text"
                    value={activeEditPallet.calibre}
                    onChange={e => setActiveEditPallet({ ...activeEditPallet, calibre: e.target.value.toUpperCase() })}
                    placeholder="Ej: 2JD"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Color</label>
                  <input
                    type="text"
                    value={activeEditPallet.color}
                    onChange={e => setActiveEditPallet({ ...activeEditPallet, color: e.target.value.toUpperCase() })}
                    placeholder="Ej: DARK"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cantidad Cajas</label>
                  <input
                    type="number"
                    min={0}
                    value={activeEditPallet.cajas || ''}
                    onChange={e => setActiveEditPallet({ ...activeEditPallet, cajas: Number(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Código Embalaje</label>
                  <input
                    type="text"
                    value={activeEditPallet.codigoEmbalaje}
                    onChange={e => {
                      const code = e.target.value.toUpperCase();
                      const found = packagingCodes.find(pc => pc.codigo.toUpperCase() === code);
                      setActiveEditPallet({
                        ...activeEditPallet,
                        codigoEmbalaje: code,
                        nombreEtiqueta: found ? found.nombreEtiqueta : activeEditPallet.nombreEtiqueta
                      });
                    }}
                    placeholder="Ej: 123"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-900"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Tipo / Etiqueta Embalaje</label>
                  <input
                    type="text"
                    value={activeEditPallet.nombreEtiqueta || activeEditPallet.tipoEmbalaje || ''}
                    onChange={e =>
                      setActiveEditPallet({
                        ...activeEditPallet,
                        nombreEtiqueta: e.target.value,
                        tipoEmbalaje: e.target.value
                      })
                    }
                    placeholder="Ej: Caja 5 kg"
                    className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>
              </div>

              {/* Medición Operacional Puntual de Temperatura de Pulpa (Conservada con evidencia, operador y hora) */}
              <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Thermometer className="w-4 h-4 text-[#004DB3]" />
                    <span className="font-black text-slate-900 uppercase">
                      Temperatura de Pulpa de la Fruta (Medición Puntual en Recepción)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">Cuando corresponda</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Temperatura Pulpa (°C)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={activeEditPallet.temperatura ?? ''}
                      onChange={e => {
                        const raw = e.target.value;
                        const val = raw === '' ? undefined : parseFloat(raw);
                        setActiveEditPallet({
                          ...activeEditPallet,
                          temperatura: val,
                          temperaturaPulpaOperador: val !== undefined ? currentUserName : undefined,
                          temperaturaPulpaFechaHora: val !== undefined ? new Date().toISOString() : undefined
                        });
                      }}
                      placeholder="Ej: 1.4 (dejar vacío si no aplica)"
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-blue-300 rounded-xl font-mono font-black text-sm text-[#004DB3]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Evidencia Fotográfica Termómetro Pulpa</label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => pulpPhotoInputRef.current?.click()}
                        className="flex-1 min-h-[44px] px-3 py-2 bg-white hover:bg-blue-100 border border-blue-300 rounded-xl font-bold text-[#004DB3] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>{activeEditPallet.fotoTemperaturaUrl ? 'Cambiar Foto Pulpa' : 'Foto Pulpa'}</span>
                      </button>
                      {activeEditPallet.fotoTemperaturaUrl && (
                        <img
                          src={activeEditPallet.fotoTemperaturaUrl}
                          alt="Evidencia pulpa"
                          className="w-11 h-11 rounded-lg object-cover border border-blue-400 shrink-0"
                        />
                      )}
                    </div>
                  </div>
                </div>

                {activeEditPallet.temperatura !== undefined && (
                  <p className="text-[11px] text-blue-900 font-mono">
                    Operador: <strong>{activeEditPallet.temperaturaPulpaOperador || currentUserName}</strong> · Registro:{' '}
                    <strong>{(activeEditPallet.temperaturaPulpaFechaHora || new Date().toISOString()).replace('T', ' ').substring(0, 16)}</strong>
                  </p>
                )}
              </div>

              {/* Estado Físico del Pallet */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <span className="font-black text-slate-900 uppercase block">
                  Estado Físico del Pallet en Andén
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {PHYSICAL_STATES.map(st => {
                    const active = (activeEditPallet.estadoFisicoPallet || 'OPTIMO') === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => setActiveEditPallet({ ...activeEditPallet, estadoFisicoPallet: st.value })}
                        className={`min-h-[52px] px-3 py-2 rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                          active
                            ? 'bg-[#004DB3] text-white border-[#003d8f] shadow-xs'
                            : 'bg-white text-slate-900 border-slate-400 hover:bg-slate-100'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                  <input
                    type="text"
                    value={activeEditPallet.observacionEstadoFisico || ''}
                    onChange={e =>
                      setActiveEditPallet({ ...activeEditPallet, observacionEstadoFisico: e.target.value })
                    }
                    placeholder="Observación de condición física (zunchos, esquineros, cajas dañadas...)"
                    className="sm:col-span-2 min-h-[52px] px-3.5 py-2 bg-white border-2 border-slate-400 rounded-xl text-sm text-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => conditionPhotoInputRef.current?.click()}
                    className="min-h-[52px] px-3.5 py-2 bg-white hover:bg-slate-100 border-2 border-slate-400 rounded-xl font-black text-xs text-slate-950 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-5 h-5 text-[#004DB3]" />
                    <span>{activeEditPallet.fotoEstadoFisicoUrl ? 'Foto Estado OK' : 'Foto Estado'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 px-4 py-3.5 bg-white border-t-2 border-slate-300 grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveEditPallet(null)}
                className="min-h-[56px] px-5 py-2 bg-slate-100 border-2 border-slate-400 text-slate-950 font-black text-sm rounded-2xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEditModal}
                className="min-h-[56px] px-5 py-2 bg-[#6DB300] hover:bg-[#5ea000] text-white font-black text-sm rounded-2xl flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>Guardar Pallet</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
