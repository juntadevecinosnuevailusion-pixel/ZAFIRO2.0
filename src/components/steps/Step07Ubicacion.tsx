import React, { useState } from 'react';
import {
  Grid,
  Camera,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Sparkles,
  Search,
  Scan,
  ShieldCheck,
  Eye,
  Info,
  Edit3,
  Columns,
  Link2
} from 'lucide-react';
import { Dispatch, PalletRecord, PackagingCodeMaster, StowagePlan } from '../../types';
import { CameraScannerModal } from '../CameraScannerModal';
import { stowageService } from '../../services/stowageService';
import { StowagePlanRenderer } from '../stowage/StowagePlanRenderer';
import { StowageEditor } from '../stowage/StowageEditor';
import { stowageConfigService } from '../../services/stowageConfigService';
import { StowageTemplate } from '../../types/StowageTemplate';
import { EstibaSolicitadaSelector } from '../stowage/EstibaSolicitadaSelector';

interface Step07UbicacionProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
  packagingCodes?: PackagingCodeMaster[];
}

export const Step07Ubicacion: React.FC<Step07UbicacionProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole,
  packagingCodes = []
}) => {
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';
  const pallets = dispatch.pallets || [];
  const targetCount = dispatch.palletsCount || 20;

  const [activeViewMode, setActiveViewMode] = useState<'plano' | 'camara'>('plano');
  const [selectedFolio, setSelectedFolio] = useState<string>(pallets[0]?.folio || '');
  const [activePallet, setActivePallet] = useState<PalletRecord | null>(pallets[0] || null);
  const [selectedPosicion, setSelectedPosicion] = useState<'PUNTA' | 'ESPEJO'>('PUNTA');
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState<boolean>(false);
  const [isStowageEditorOpen, setIsStowageEditorOpen] = useState<boolean>(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  const handleSaveEditorPlan = (updatedPlan: StowagePlan, auditMessage?: string) => {
    // Sync matching pallets with updated positions and orientations
    const updatedPallets = pallets.map(pal => {
      const matchPos = updatedPlan.positions.find(
        pos => pos.palletFolio === pal.folio || pos.palletId === pal.id || pos.positionCode === pal.stowagePositionCode
      );
      if (matchPos) {
        return {
          ...pal,
          posicion: matchPos.orientation,
          stowagePositionCode: matchPos.positionCode
        };
      }
      return pal;
    });

    onUpdateDispatch(
      {
        stowagePlan: updatedPlan,
        pallets: updatedPallets
      },
      'MODIFICACION_MANUAL_ESTIBA',
      auditMessage || 'Plano físico de estiba actualizado desde el editor CAD'
    );
    setScanMessage('¡Plano físico de estiba actualizado y verificado con éxito!');
    setTimeout(() => setScanMessage(null), 3500);
  };

  const handleSelectFolio = (folio: string) => {
    setSelectedFolio(folio);
    const found = pallets.find(p => p.folio === folio);
    if (found) {
      setActivePallet(found);
      if (found.posicion) {
        setSelectedPosicion(found.posicion);
      }
    }
  };

  const handleAssignPosition = (pos: 'PUNTA' | 'ESPEJO') => {
    if (!activePallet) return;

    setSelectedPosicion(pos);
    const updatedPallets = pallets.map(p => {
      if (p.id === activePallet.id || (p.folio && p.folio === activePallet.folio)) {
        return { ...p, posicion: pos };
      }
      return p;
    });

    let updatedStowagePlan = dispatch.stowagePlan ? { ...dispatch.stowagePlan } : stowageService.createDefaultStowagePlan(dispatch);
    const posIndex = updatedStowagePlan.positions.findIndex(p => p.palletFolio === activePallet.folio || p.palletId === activePallet.id);
    if (posIndex >= 0) {
      const currentPos = updatedStowagePlan.positions[posIndex];
      updatedStowagePlan.positions[posIndex] = {
        ...currentPos,
        orientation: pos
      };
    }

    onUpdateDispatch(
      { pallets: updatedPallets, stowagePlan: updatedStowagePlan },
      'Ubicación de Pallet en Estiba',
      `Pallet #${activePallet.slotNumber} Folio ${activePallet.folio || 'S/F'} asignado a posición ${pos}`
    );

    setScanMessage(`Posición ${pos} asignada al pallet #${activePallet.slotNumber} (Folio ${activePallet.folio || 'S/F'})`);
    setTimeout(() => setScanMessage(null), 3000);

    // Auto-advance to next pallet without assigned position
    const nextUnplaced = updatedPallets.find(p => !p.posicion);
    if (nextUnplaced) {
      setSelectedFolio(nextUnplaced.folio);
      setActivePallet(nextUnplaced);
      setSelectedPosicion(nextUnplaced.posicion || 'PUNTA');
    }
  };

  // Stowage Template assignment
  const handleAssignTemplate = (templateId: string) => {
    const templates = stowageConfigService.getStowageTemplates();
    const tmpl = templates.find(t => t.id === templateId);
    if (!tmpl) return;

    const newPlan = stowageConfigService.createStowagePlanFromTemplate(dispatch, tmpl, userRole);
    onUpdateDispatch(
      { stowagePlan: newPlan },
      'ASIGNAR_PLANO_ESTIBA',
      `Plantilla de estiba "${tmpl.name}" asignada (${newPlan.positions.length} posiciones)`
    );
    setScanMessage(`Plantilla "${tmpl.name}" configurada.`);
    setTimeout(() => setScanMessage(null), 3000);
  };

  // Direct physical position assignment
  const handleSelectStowagePosition = (posOrCode: string | { positionCode: string }) => {
    const posCode = typeof posOrCode === 'string' ? posOrCode : posOrCode?.positionCode;
    if (!posCode) return;
    if (!dispatch.stowagePlan) return;
    const currentPlan = { ...dispatch.stowagePlan };
    const targetPos = currentPlan.positions.find(p => p.positionCode === posCode);
    if (!targetPos) return;

    if (activePallet) {
      // Prevención estricta de duplicación en el interior del contenedor
      const existingAtTarget = targetPos.palletFolio && targetPos.palletFolio !== activePallet.folio;
      if (existingAtTarget) {
        const motivo = window.prompt(
          `La posición ${posCode} ya está ocupada por el folio ${targetPos.palletFolio}. Para reemplazar/reubicar se requiere autorización y motivo (auditado):`
        );
        if (!motivo || !motivo.trim()) {
          setScanMessage(`Operación cancelada: la posición ${posCode} permanece asignada a ${targetPos.palletFolio}.`);
          setTimeout(() => setScanMessage(null), 3500);
          return;
        }
      }

      const previousPos = currentPlan.positions.find(
        p =>
          p.positionCode !== posCode &&
          (p.palletId === activePallet.id || (activePallet.folio && p.palletFolio === activePallet.folio))
      );

      let authAuditReason = '';
      if (previousPos) {
        const motivoReubicacion = window.prompt(
          `El folio ${activePallet.folio} ya estaba ubicado en ${previousPos.positionCode}. Indique motivo autorizado para reubicar a ${posCode} (quedará auditado):`
        );
        if (!motivoReubicacion || !motivoReubicacion.trim()) {
          setScanMessage(`Reubicación cancelada: el folio ${activePallet.folio} se mantiene en ${previousPos.positionCode}.`);
          setTimeout(() => setScanMessage(null), 3500);
          return;
        }
        authAuditReason = ` | Reubicación autorizada desde ${previousPos.positionCode}: ${motivoReubicacion.trim()}`;
      }

      const updatedPositions = currentPlan.positions.map(p => {
        if (p.palletId === activePallet.id || (activePallet.folio && p.palletFolio === activePallet.folio)) {
          if (p.positionCode !== posCode) {
            return {
              ...p,
              palletId: undefined,
              palletFolio: undefined,
              status: 'VACIA' as const,
              updatedAt: new Date().toISOString()
            };
          }
        }
        if (p.positionCode === posCode) {
          return {
            ...p,
            palletId: activePallet.id,
            palletFolio: activePallet.folio,
            status: 'CARGADA' as const,
            updatedAt: new Date().toISOString()
          };
        }
        return p;
      });

      const updatedPallets = pallets.map(pal => {
        if (pal.id === activePallet.id || (pal.folio && pal.folio === activePallet.folio)) {
          return {
            ...pal,
            stowagePositionCode: posCode,
            posicion: targetPos.orientation
          };
        }
        return pal;
      });

      onUpdateDispatch(
        {
          stowagePlan: { ...currentPlan, positions: updatedPositions, status: 'EN_CARGA', updatedAt: new Date().toISOString() },
          pallets: updatedPallets
        },
        previousPos ? 'REUBICACION_AUTORIZADA_ESTIBA' : 'ASIGNAR_POSICION_ESTIBA',
        `Pallet Folio ${activePallet.folio || 'S/F'} asignado a posición interior ${posCode} (${targetPos.orientation})${authAuditReason}`
      );

      setScanMessage(`Pallet ${activePallet.folio || ''} posicionado en interior del contenedor (${posCode})`);
      setTimeout(() => setScanMessage(null), 3000);
    }
  };

  // Toggle position orientation (User Story 19)
  const handleTogglePositionOrientation = (posCode: string) => {
    if (!dispatch.stowagePlan) return;
    const currentPlan = { ...dispatch.stowagePlan };
    let newOrient: 'PUNTA' | 'ESPEJO' = 'ESPEJO';
    let associatedFolio: string | undefined;

    const updatedPositions = currentPlan.positions.map(p => {
      if (p.positionCode === posCode) {
        newOrient = p.orientation === 'PUNTA' ? 'ESPEJO' : 'PUNTA';
        associatedFolio = p.palletFolio;
        return {
          ...p,
          orientation: newOrient
        };
      }
      return p;
    });

    let updatedPallets = pallets;
    if (associatedFolio) {
      updatedPallets = pallets.map(pal => {
        if (pal.folio === associatedFolio || pal.stowagePositionCode === posCode) {
          return { ...pal, posicion: newOrient };
        }
        return pal;
      });
    }

    onUpdateDispatch(
      {
        stowagePlan: { ...currentPlan, positions: updatedPositions, updatedAt: new Date().toISOString() },
        pallets: updatedPallets
      },
      'CAMBIO_ORIENTACION_ESTIBA',
      `Orientación de posición ${posCode} cambiada a ${newOrient}`
    );

    setScanMessage(`Posición ${posCode} actualizada a orientación ${newOrient}`);
    setTimeout(() => setScanMessage(null), 3000);
  };

  // Move stowage position with collision and boundary safety (without overlap)
  const handleMoveStowagePosition = (posCode: string, newX: number, newY: number, snapInfo?: string) => {
    if (!canEdit || !dispatch.stowagePlan) return;
    const plan = dispatch.stowagePlan;
    const usableW = plan.usableWidth || 2.35;
    const usableL = plan.usableLength || 12.03;

    const targetPos = plan.positions.find(p => p.positionCode === posCode);
    if (!targetPos) return;

    const clampedX = Math.max(0, Math.min(usableW - targetPos.width, Number(newX.toFixed(3))));
    const clampedY = Math.max(0, Math.min(usableL - targetPos.length, Number(newY.toFixed(3))));

    const updatedPositions = plan.positions.map(p => {
      if (p.positionCode !== posCode) return p;
      return {
        ...p,
        x: clampedX,
        y: clampedY,
        updatedAt: new Date().toISOString()
      };
    });

    // Resolver cualquier solapamiento físico
    const resolved = stowageConfigService.resolveOverlaps(updatedPositions, usableW, usableL);

    onUpdateDispatch(
      {
        stowagePlan: {
          ...plan,
          positions: resolved,
          updatedAt: new Date().toISOString()
        }
      },
      'MOVER_POSICION_ESTIBA',
      `Posición ${posCode} movida a X: ${clampedX}m, Y: ${clampedY}m${snapInfo ? ` [${snapInfo}]` : ''}`
    );

    setScanMessage(`Posición ${posCode} desplazada a X: ${clampedX}m, Y: ${clampedY}m`);
    setTimeout(() => setScanMessage(null), 2500);
  };

  // Handle scanned pallet from camera
  const handleSaveScannedPallet = (scannedData: Partial<PalletRecord>) => {
    const scannedFolio = scannedData.folio ? scannedData.folio.trim() : '';

    if (!scannedFolio) {
      setIsCameraScannerOpen(false);
      return;
    }

    // Look for existing pallet with this folio
    const existingIndex = pallets.findIndex(p => p.folio === scannedFolio);
    const updatedPallets = [...pallets];

    let targetPallet: PalletRecord;

    if (existingIndex >= 0) {
      targetPallet = {
        ...updatedPallets[existingIndex],
        ...scannedData,
        physicallyScanned: true
      };
      updatedPallets[existingIndex] = targetPallet;
    } else {
      // Find active pallet or first without folio
      const targetSlot = activePallet?.slotNumber || updatedPallets.find(p => !p.folio)?.slotNumber || 1;
      const slotIndex = updatedPallets.findIndex(p => p.slotNumber === targetSlot);

      targetPallet = {
        id: `plt-${targetSlot}`,
        slotNumber: targetSlot,
        folio: scannedFolio,
        especie: scannedData.especie || dispatch.speciesName || '',
        variedad: scannedData.variedad || '',
        calibre: scannedData.calibre || '',
        color: scannedData.color || '',
        codigoEmbalaje: scannedData.codigoEmbalaje || '',
        nombreEtiqueta: scannedData.nombreEtiqueta || '',
        cajas: scannedData.cajas !== undefined ? Number(scannedData.cajas) : 0,
        temperatura: scannedData.temperatura !== undefined ? Number(scannedData.temperatura) : undefined,
        physicallyScanned: true,
        scannedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        posicion: selectedPosicion
      };

      if (slotIndex >= 0) {
        updatedPallets[slotIndex] = targetPallet;
      } else {
        updatedPallets.push(targetPallet);
      }
    }

    onUpdateDispatch(
      { pallets: updatedPallets },
      'Escaneo de Folio OCR Cámara',
      `Folio ${scannedFolio} identificado vía cámara. Pallet #${targetPallet.slotNumber}`
    );

    setActivePallet(targetPallet);
    setSelectedFolio(scannedFolio);
    setIsCameraScannerOpen(false);

    setScanMessage(`¡Folio ${scannedFolio} escaneado con éxito! Asigne posición PUNTA o ESPEJO.`);
    setTimeout(() => setScanMessage(null), 4000);
  };

  const placedCount = pallets.filter(p => p.posicion).length;
  const isCliente = userRole === 'CLIENTE';

  if (isCliente) {
    return (
      <div className="space-y-6 view-container">
        <EstibaSolicitadaSelector
          dispatch={dispatch}
          onUpdateDispatch={onUpdateDispatch}
          userRole={userRole}
        />

        {/* Step Navigation Bar for Exportadora */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onPrev}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-2 border border-[#A8B5C4] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a Carga Solicitada</span>
          </button>

          <button
            id="btn-save-ubicacion-next"
            type="button"
            onClick={onNext}
            className="px-6 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <span>Ver Seguimiento en Terreno</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 view-container">
      {/* Title & Stowing Progress Banner */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/30 flex items-center justify-center shrink-0">
              <Grid className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-bold text-[#004DB3] bg-[#004DB3]/10 px-2.5 py-0.5 rounded border border-[#004DB3]/30">
                  ETAPA 05
                </span>
                <h1 className="text-lg font-bold text-slate-900">
                  Carga y Posicionamiento en Contenedor
                </h1>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                <strong>El posicionamiento corresponde exclusivamente al interior del contenedor (no al andén).</strong> Toque un pallet recibido y luego su posición interior.
              </p>
            </div>
          </div>

          {/* Stowing Progress Indicator */}
          <div className="bg-slate-50 px-4 py-2.5 rounded-xl border border-[#A8B5C4] flex items-center gap-3">
            <Layers className="w-5 h-5 text-[#6DB300]" />
            <div>
              <div className="text-[11px] text-slate-500 font-bold uppercase">Progreso de Estiba</div>
              <div className="text-sm font-mono font-extrabold text-slate-900">
                {placedCount} de {targetCount} pallets asignados
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Notification Banner when a scan occurs */}
      {scanMessage && (
        <div className="bg-[#6DB300]/15 border border-[#6DB300] rounded-xl p-3.5 flex items-center gap-3 text-xs font-bold text-[#2d4d00] shadow-xs animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-[#6DB300] shrink-0" />
          <span>{scanMessage}</span>
        </div>
      )}

      {/* View Switcher: Interactive Reefer Plan vs Rapid Camera Scanner vs CAD Editor (Admin only) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#A8B5C4] rounded-2xl p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="tab-plano-interactivo"
            onClick={() => setActiveViewMode('plano')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeViewMode === 'plano'
                ? 'bg-[#004DB3] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Plano de Estiba Reefer</span>
          </button>

          <button
            type="button"
            id="tab-asignacion-camara"
            onClick={() => setActiveViewMode('camara')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeViewMode === 'camara'
                ? 'bg-[#004DB3] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Asignación Andén / Escáner</span>
          </button>

          {userRole === 'ADMIN' && (
            <button
              type="button"
              id="btn-abrir-editor-estiba-cad"
              onClick={() => setIsStowageEditorOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
              title="Abrir editor físico CAD de estiba (Herramienta de Administración)"
            >
              <Edit3 className="w-4 h-4" />
              <span>Editor Maestro (CAD)</span>
            </button>
          )}
        </div>

        <span className="text-[11px] font-mono text-slate-500">
          Contenedor 40' HR Reefer • {dispatch.numeroContenedor || 'S/N'}
        </span>
      </div>

      {/* Tactile Tablet Pallet Picker Bar (1-Tap selection for Container Positioning) */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-3.5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-slate-800">
            1. Seleccione un pallet recibido y toque la posición interior del contenedor
          </span>
          <span className="text-[11px] font-mono text-slate-500">
            Activo: <strong className="text-[#004DB3]">{activePallet?.folio || 'Ninguno'}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {pallets.filter(p => p.folio && p.folio.trim() !== '').map(p => {
            const isSel = activePallet?.folio === p.folio;
            const isPlaced = Boolean(p.stowagePositionCode || p.posicion);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectFolio(p.folio)}
                className={`min-h-[46px] px-3 py-1.5 rounded-xl border text-left shrink-0 transition cursor-pointer ${
                  isSel
                    ? 'bg-[#004DB3] text-white border-[#004DB3] shadow-sm'
                    : isPlaced
                    ? 'bg-emerald-50 text-emerald-950 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-900 border-slate-300 hover:border-[#004DB3]'
                }`}
              >
                <div className="font-mono font-black text-xs">{p.folio}</div>
                <div className={`text-[10px] ${isSel ? 'text-blue-100' : 'text-slate-500'}`}>
                  {p.stowagePositionCode ? `En ${p.stowagePositionCode}` : 'Sin ubicar'} · {p.cajas} cj
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activeViewMode === 'plano' ? (
        <StowagePlanRenderer
          plan={dispatch.stowagePlan}
          dispatch={dispatch}
          viewMode="operacion"
          interactive={canEdit}
          selectedPositionCode={activePallet?.stowagePositionCode}
          onSelectPosition={handleSelectStowagePosition}
          onOrientationToggle={handleTogglePositionOrientation}
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Scanner / Folio Lookup & Pallet Details (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Scan className="w-4 h-4 text-[#004DB3]" />
                <span>Escanear o Seleccionar Folio</span>
              </h2>
              <span className="text-[10px] font-mono font-bold text-[#6DB300] bg-[#6DB300]/10 px-2 py-0.5 rounded border border-[#6DB300]/30">
                0% DIGITACIÓN MANUAL
              </span>
            </div>

            {/* Prominent Camera Scan Button: REQUIRED BY USER */}
            <div className="p-3.5 bg-gradient-to-r from-blue-50 to-slate-50 rounded-2xl border-2 border-[#004DB3]/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-900 block">
                  LECTURA ÓPTICA POR CÁMARA
                </label>
                <span className="text-[10px] font-mono text-[#004DB3] font-bold">OCR AUTOMÁTICO</span>
              </div>

              {canEdit ? (
                <button
                  id="btn-activar-camara-folio"
                  type="button"
                  onClick={() => setIsCameraScannerOpen(true)}
                  className="w-full py-3 px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Camera className="w-5 h-5 text-white" />
                  <span>Activar Cámara para Escanear Folio</span>
                </button>
              ) : (
                <div className="w-full py-3 px-4 bg-slate-100 border border-slate-300 text-slate-500 font-bold text-xs rounded-xl flex items-center justify-center gap-2">
                  <Camera className="w-5 h-5 text-slate-400" />
                  <span>Cámara deshabilitada (Modo Consulta)</span>
                </div>
              )}

              <p className="text-[11px] text-slate-600 leading-tight">
                Apunta la cámara a la etiqueta o código de barra del pallet para capturar el folio sin tipear.
              </p>
            </div>

            {/* Folio Selector / Fallback list */}
            <div>
              <label htmlFor="select-stow-folio" className="block text-xs font-bold text-slate-900 mb-1">
                SELECCIONAR DE LA LISTA DE ANDÉN
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="select-stow-folio"
                  value={selectedFolio}
                  onChange={e => handleSelectFolio(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-[#A8B5C4] rounded-xl text-slate-900 font-mono text-xs font-bold focus:border-[#004DB3] focus:outline-none"
                >
                  {pallets.map(p => (
                    <option key={p.id} value={p.folio} className="text-slate-900">
                      Pallet #{p.slotNumber} • Folio {p.folio || 'Sin Folio'} {p.posicion ? `[${p.posicion}]` : '• Pendiente'}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    const next = pallets.find(p => !p.posicion);
                    if (next) handleSelectFolio(next.folio);
                  }}
                  className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#004DB3] rounded-xl text-xs font-bold shrink-0 border border-[#A8B5C4] cursor-pointer"
                  title="Buscar próximo sin posición asignada"
                >
                  Siguiente
                </button>
              </div>
            </div>

            {/* Auto Retrieved Pallet Info Card */}
            {activePallet ? (
              <div className="bg-slate-50 rounded-2xl p-4 border border-[#A8B5C4] space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-[11px] text-slate-600 uppercase font-bold tracking-wider">
                    Datos Automáticos Recuperados
                  </span>
                  <span className="text-xs font-mono font-bold text-[#004DB3] bg-white px-2 py-0.5 rounded border border-[#A8B5C4]">
                    Pallet #{activePallet.slotNumber}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[10px] block font-bold uppercase">N° Folio</span>
                    <span className="font-mono font-extrabold text-slate-900 text-sm">
                      {activePallet.folio || 'Sin Folio'}
                    </span>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[10px] block font-bold uppercase">Temperatura Pulpa</span>
                    <span className="font-mono font-extrabold text-[#004DB3] text-sm">
                      {activePallet.temperatura}°C
                    </span>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[10px] block font-bold uppercase">Especie / Variedad</span>
                    <span className="font-semibold text-slate-800">
                      {activePallet.especie} • {activePallet.variedad}
                    </span>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[10px] block font-bold uppercase">Calibre / Cajas</span>
                    <span className="font-mono text-slate-800 font-bold">
                      {activePallet.calibre} • {activePallet.cajas} cajas
                    </span>
                  </div>

                  <div className="col-span-2 bg-white p-2.5 rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[10px] block font-bold uppercase">Embalaje & Etiqueta</span>
                    <span className="text-slate-800 font-medium">
                      {activePallet.codigoEmbalaje} - {activePallet.nombreEtiqueta}
                    </span>
                  </div>
                </div>

                {/* POSICIÓN: PUNTA / ESPEJO */}
                <div className="pt-3 border-t border-slate-200">
                  <label className="block text-xs font-bold text-slate-900 mb-2">
                    ASIGNAR POSICIÓN EN ESTIBA:
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      id="btn-posicion-punta"
                      type="button"
                      disabled={!canEdit}
                      onClick={() => canEdit && handleAssignPosition('PUNTA')}
                      className={`py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition ${
                        activePallet.posicion === 'PUNTA'
                          ? 'bg-[#6DB300] text-white shadow-md ring-2 ring-[#6DB300]'
                          : 'bg-white text-slate-700 border border-[#A8B5C4] hover:bg-slate-100'
                      } ${!canEdit ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                    >
                      <Check className={`w-4 h-4 ${activePallet.posicion === 'PUNTA' ? 'opacity-100' : 'opacity-0'}`} />
                      <span>PUNTA</span>
                    </button>

                    <button
                      id="btn-posicion-espejo"
                      type="button"
                      disabled={!canEdit}
                      onClick={() => canEdit && handleAssignPosition('ESPEJO')}
                      className={`py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition ${
                        activePallet.posicion === 'ESPEJO'
                          ? 'bg-[#004DB3] text-white shadow-md ring-2 ring-[#004DB3]'
                          : 'bg-white text-slate-700 border border-[#A8B5C4] hover:bg-slate-100'
                      } ${!canEdit ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                    >
                      <Check className={`w-4 h-4 ${activePallet.posicion === 'ESPEJO' ? 'opacity-100' : 'opacity-0'}`} />
                      <span>ESPEJO</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic text-center py-6">
                Escanee o seleccione un folio para ver y asignar posición en la estiba
              </p>
            )}
          </div>
        </div>

        {/* Right column: Visual Stowing Map / Container Floorplan (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Template Selector Banner if no plan or to change template */}
          {!dispatch.stowagePlan ? (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold text-amber-900">
                  Seleccionar Plantilla de Estiba Oficial
                </h3>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Este despacho no tiene asignada una distribución física de estiba. Seleccione una plantilla preconfigurada para proyectar las dimensiones y orientaciones exactas del contenedor.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {stowageConfigService.getStowageTemplates()
                  .filter(t => t.status === 'ACTIVA')
                  .map(tmpl => (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => handleAssignTemplate(tmpl.id)}
                      className="p-3 bg-white hover:bg-blue-50 border border-amber-200 hover:border-[#004DB3] rounded-xl text-left transition shadow-xs cursor-pointer group"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-xs font-bold text-slate-900 group-hover:text-[#004DB3]">
                          {tmpl.name}
                        </strong>
                        <span className="text-[10px] font-mono bg-blue-100 text-[#004DB3] px-1.5 py-0.5 rounded font-bold">
                          {tmpl.positions.length} pallets
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                        {tmpl.description}
                      </p>
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between bg-slate-100 border border-[#A8B5C4] px-4 py-2 rounded-xl text-xs">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#004DB3]" />
                <span className="font-bold text-slate-900">
                  Estiba Activa: {dispatch.stowagePlan.name}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  v{dispatch.stowagePlan.version || 1} • {dispatch.stowagePlan.positions.length} posiciones
                </span>
              </div>
              {canEdit && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const plan = dispatch.stowagePlan;
                      if (!plan) return;
                      const snugged = stowageConfigService.snugPalletToPallet(
                        plan.positions,
                        plan.usableWidth || 2.35,
                        plan.usableLength || 12.03
                      );
                      onUpdateDispatch(
                        { stowagePlan: { ...plan, positions: snugged, updatedAt: new Date().toISOString() } },
                        'APEGAR_PALLET_A_PALLET',
                        'Pallets apegados pallet a pallet (gap 0) sin pérdida de espacios y sin superposiciones'
                      );
                      setScanMessage('Pallets apegados pallet a pallet (gap 0 sin superposición).');
                      setTimeout(() => setScanMessage(null), 3000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-emerald-50 border border-slate-300 text-slate-800 rounded font-bold text-[11px] cursor-pointer shadow-2xs transition-colors"
                    title="Apegar pallets entre sí (pallet a pallet, gap 0) sin pérdida de espacios y sin superposiciones"
                  >
                    <Link2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Apegar Pallet a Pallet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const plan = dispatch.stowagePlan;
                      if (!plan) return;
                      const snugged = stowageConfigService.snugPalletsToLateralWalls(plan.positions, plan.usableWidth || 2.35);
                      onUpdateDispatch(
                        { stowagePlan: { ...plan, positions: snugged, updatedAt: new Date().toISOString() } },
                        'APEGAR_PAREDES_LATERALES',
                        'Pallets izquierdos apegados a pared izquierda (X=0.00m) y derechos a pared derecha'
                      );
                      setScanMessage('Pallets apegados a paredes laterales (Izq / Der).');
                      setTimeout(() => setScanMessage(null), 3000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-300 text-slate-800 rounded font-bold text-[11px] cursor-pointer shadow-2xs transition-colors"
                    title="Apegar pallets: izquierda a pared izquierda (X=0.00m) y derecha a pared derecha"
                  >
                    <Columns className="w-3.5 h-3.5 text-blue-700" />
                    <span>Apegar a Paredes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const plan = dispatch.stowagePlan;
                      if (!plan) return;
                      const arranged = stowageConfigService.arrangePuntasSeparadasEspejosJuntos(
                        plan.positions,
                        plan.usableWidth || 2.35,
                        plan.usableLength || 12.03
                      );
                      onUpdateDispatch(
                        { stowagePlan: { ...plan, positions: arranged, updatedAt: new Date().toISOString() } },
                        'OPTIMIZAR_PUNTAS_ESPEJOS',
                        'Estiba optimizada: Puntas separadas a paredes laterales con canal central libre y Espejos apegados pallet a pallet (gap 0) sin solapamiento'
                      );
                      setScanMessage('Estiba optimizada: Puntas separadas y Espejos apegados sin solapamiento.');
                      setTimeout(() => setScanMessage(null), 3000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 rounded font-bold text-[11px] cursor-pointer shadow-2xs transition-colors"
                    title="Puntas separadas a paredes laterales con canal central libre y Espejos apegados pallet a pallet (gap 0) sin solapamiento"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Puntas Sep. / Espejos Juntos</span>
                  </button>

                  <select
                    value=""
                    onChange={e => {
                      if (e.target.value) handleAssignTemplate(e.target.value);
                    }}
                    className="bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    <option value="">Cambiar Plantilla...</option>
                    {stowageConfigService.getStowageTemplates()
                      .filter(t => t.status === 'ACTIVA')
                      .map(t => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.positions.length} plts)
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Unified Container Chamber Canvas */}
          <StowagePlanRenderer
            plan={dispatch.stowagePlan}
            dispatch={dispatch}
            viewMode="operacion"
            interactive={canEdit}
            selectedPositionCode={activePallet?.stowagePositionCode}
            onSelectPosition={handleSelectStowagePosition}
            onMovePosition={handleMoveStowagePosition}
            onOrientationToggle={handleTogglePositionOrientation}
          />
        </div>
      </div>
      )}

      {/* Navigation Footer Sticky en Zona del Pulgar (>=56px, gap >=8px) */}
      <div className="thumb-sticky-bar bg-white border-2 border-slate-300 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-xs">
        <button
          type="button"
          onClick={onPrev}
          className="w-full sm:w-auto min-h-[56px] px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-950 text-sm font-black rounded-2xl flex items-center justify-center gap-2 border-2 border-slate-400 transition cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Volver a Etapa 04</span>
        </button>

        <button
          id="btn-save-ubicacion-next"
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto min-h-[56px] px-6 py-3 bg-[#004DB3] hover:bg-[#003d8f] text-white text-sm font-black uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
        >
          <span>Continuar → Etapa 06 Cierre</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      {/* Camera Scanner Modal */}
      {isCameraScannerOpen && (
        <CameraScannerModal
          isOpen={isCameraScannerOpen}
          onClose={() => setIsCameraScannerOpen(false)}
          onSavePallet={handleSaveScannedPallet}
          packagingCodes={packagingCodes}
          slotNumber={activePallet?.slotNumber || 1}
          existingFolio={activePallet?.folio || ''}
          title="Escanear Folio de Pallet para Estiba"
        />
      )}

      {/* CAD Physical Stowage Editor Modal */}
      {isStowageEditorOpen && (
        <StowageEditor
          plan={dispatch.stowagePlan || stowageService.createDefaultStowagePlan(dispatch)}
          dispatch={dispatch}
          onUpdatePlan={handleSaveEditorPlan}
          onClose={() => setIsStowageEditorOpen(false)}
          canEdit={canEdit}
        />
      )}
    </div>
  );
};
