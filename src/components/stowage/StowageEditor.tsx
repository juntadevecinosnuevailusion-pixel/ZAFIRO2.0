import React, { useState, useMemo, useEffect } from 'react';
import {
  StowagePlan,
  StowagePosition,
  StowageOrientation,
  StowageOrientationMode,
  Dispatch
} from '../../types';
import { ContainerType } from '../../types/ContainerType';
import { PalletType } from '../../types/PalletType';
import { StowagePlanRenderer } from './StowagePlanRenderer';
import { stowageConfigService, StowageValidationIssue } from '../../services/stowageConfigService';
import { auditService } from '../../services/auditService';
import {
  Settings,
  Plus,
  Trash2,
  Check,
  RotateCw,
  Layers,
  Sparkles,
  Info,
  ShieldCheck,
  X,
  AlertTriangle,
  Move,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignRight,
  AlignCenter,
  Maximize2,
  Ruler,
  Radio,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Columns,
  Link2,
  ShieldAlert
} from 'lucide-react';

interface StowageEditorProps {
  plan: StowagePlan;
  dispatch: Dispatch;
  onUpdatePlan: (updatedPlan: StowagePlan, auditMessage?: string) => void;
  onClose: () => void;
  canEdit?: boolean;
}

export const StowageEditor: React.FC<StowageEditorProps> = ({
  plan,
  dispatch,
  onUpdatePlan,
  onClose,
  canEdit = true
}) => {
  // Available container types & pallet types from system configuration
  const containerTypes = useMemo(() => stowageConfigService.getContainerTypes(), []);
  const palletTypes = useMemo(() => stowageConfigService.getPalletTypes(), []);

  // Local editor state
  const [selectedContainerTypeId, setSelectedContainerTypeId] = useState<string>(
    plan.containerTypeId || containerTypes[0]?.id || 'ct-40-hc-rf'
  );

  const activeContainerType = useMemo(() => {
    return containerTypes.find(c => c.id === selectedContainerTypeId) || containerTypes[0];
  }, [containerTypes, selectedContainerTypeId]);

  const [usableWidth, setUsableWidth] = useState<number>(
    Number(plan.usableWidth || plan.width || activeContainerType?.usableWidth || 2.35)
  );
  const [usableLength, setUsableLength] = useState<number>(
    Number(plan.usableLength || plan.length || activeContainerType?.usableLength || 12.03)
  );
  const [stowageTolerance, setStowageTolerance] = useState<number>(
    Number(plan.stowageTolerance ?? activeContainerType?.stowageTolerance ?? 0.005)
  );

  const [positions, setPositions] = useState<StowagePosition[]>(
    JSON.parse(JSON.stringify(plan.positions || []))
  );

  const [cartonPresente, setCartonPresente] = useState(plan.cartonPisoPresente);
  const [cartonVerificado, setCartonVerificado] = useState(plan.cartonPisoVerificado);
  const [cartonObs, setCartonObs] = useState(plan.cartonPisoObservacion || '');

  const [selectedPosCode, setSelectedPosCode] = useState<string | null>(
    positions[0]?.positionCode || null
  );

  // Sync dimensions when container type changes
  const handleContainerTypeChange = (newTypeId: string) => {
    setSelectedContainerTypeId(newTypeId);
    const ct = containerTypes.find(c => c.id === newTypeId);
    if (ct) {
      setUsableWidth(ct.usableWidth);
      setUsableLength(ct.usableLength);
      setStowageTolerance(ct.stowageTolerance ?? 0.005);
    }
  };

  // Currently selected position
  const selectedPos = useMemo(() => {
    return positions.find(p => p.positionCode === selectedPosCode) || null;
  }, [positions, selectedPosCode]);

  // Physical validation issues
  const restrictedZones = useMemo(() => {
    return stowageConfigService.getRestrictedZonesByContainerType(selectedContainerTypeId);
  }, [selectedContainerTypeId]);

  const validationIssues: StowageValidationIssue[] = useMemo(() => {
    return stowageConfigService.validatePhysicalLayout({
      usableLength,
      usableWidth,
      stowageTolerance,
      positions,
      restrictedZones
    });
  }, [usableLength, usableWidth, stowageTolerance, positions, restrictedZones]);

  // Track individual manual edits for detailed audit trail
  const [changeAudits, setChangeAudits] = useState<string[]>([]);

  const logManualAction = (action: string, detail: string) => {
    auditService.log('Administrador', action, detail, 'StowagePlan', plan.id);
    setChangeAudits(prev => [...prev.slice(-19), detail]);
  };

  // Update a single position property
  const updatePosition = (code: string, updates: Partial<StowagePosition>, auditDesc?: string) => {
    setPositions(prev =>
      prev.map(p => {
        if (p.positionCode === code) {
          return {
            ...p,
            ...updates,
            updatedAt: new Date().toISOString()
          };
        }
        return p;
      })
    );
    if (auditDesc) {
      logManualAction('MODIFICACION_MANUAL_PALLET', auditDesc);
    }
  };

  // HERRAMIENTA: ROTAR 90° (CON PROTECCIÓN CONTRA SUPERPOSICIÓN)
  const handleRotate90 = (posCode: string) => {
    if (!canEdit) return;
    const pos = positions.find(p => p.positionCode === posCode);
    if (!pos) return;

    const rotated = stowageConfigService.rotatePallet90(pos, usableWidth, usableLength, positions);
    updatePosition(
      posCode,
      rotated,
      `Posición ${posCode} rotada 90° a ${rotated.orientation} (${rotated.width}m x ${rotated.length}m) sin superponerse`
    );
  };

  // HERRAMIENTA: APEGAR PALLET A PALLET (GAP = 0, TANTO EN PUNTA COMO EN ESPEJO, SIN PERDER ESPACIO)
  const handleSnugPalletToPallet = () => {
    if (!canEdit) return;
    const snugged = stowageConfigService.snugPalletToPallet(positions, usableWidth, usableLength);
    setPositions(snugged);
    logManualAction(
      'APEGAR_PALLET_A_PALLET',
      `Estiba apegada pallet a pallet (gap 0) para ${positions.length} pallets sin pérdida de espacios y sin superposiciones`
    );
  };

  // HERRAMIENTA: RESOLVER SUPERPOSICIONES (RESPETAR ESPACIOS, NO COLOCAR UNO SOBRE OTRO)
  const handleResolveOverlaps = () => {
    if (!canEdit) return;
    const resolved = stowageConfigService.resolveOverlaps(positions, usableWidth, usableLength);
    setPositions(resolved);
    logManualAction(
      'RESOLVER_SUPERPOSICIONES',
      `Superposiciones físicas corregidas respetando dimensiones físicas de cada pallet (gap 0)`
    );
  };

  // HERRAMIENTA: AJUSTAR A PALLET (SNAP TO NEIGHBOR CON GAP = 0)
  const handleSnapToNeighbor = (direction: 'RIGHT' | 'LEFT' | 'BELOW' | 'ABOVE') => {
    if (!canEdit || !selectedPos) return;

    // Find candidate neighbor
    let target: StowagePosition | null = null;
    let minDistance = Infinity;

    positions.forEach(other => {
      if (other.positionCode === selectedPos.positionCode) return;

      if (direction === 'RIGHT' && other.x + other.width <= selectedPos.x + 0.05) {
        // Other is to the left of selectedPos, snapping selectedPos to right edge of other
        const dist = Math.abs(selectedPos.x - (other.x + other.width));
        if (dist < minDistance) {
          minDistance = dist;
          target = other;
        }
      } else if (direction === 'LEFT' && other.x >= selectedPos.x + selectedPos.width - 0.05) {
        // Other is to the right, snapping selectedPos to left of other
        const dist = Math.abs(other.x - (selectedPos.x + selectedPos.width));
        if (dist < minDistance) {
          minDistance = dist;
          target = other;
        }
      } else if (direction === 'BELOW' && other.y + other.length <= selectedPos.y + 0.05) {
        // Other is above, snapping selectedPos right below other
        const dist = Math.abs(selectedPos.y - (other.y + other.length));
        if (dist < minDistance) {
          minDistance = dist;
          target = other;
        }
      } else if (direction === 'ABOVE' && other.y >= selectedPos.y + selectedPos.length - 0.05) {
        // Other is below, snapping selectedPos right above other
        const dist = Math.abs(other.y - (selectedPos.y + selectedPos.length));
        if (dist < minDistance) {
          minDistance = dist;
          target = other;
        }
      }
    });

    if (target) {
      const snapped = stowageConfigService.snapPalletToAdjacent(selectedPos, target, direction);
      updatePosition(selectedPos.positionCode, snapped, `Posición ${selectedPos.positionCode} acoplada (gap 0) a ${(target as StowagePosition).positionCode} dirección ${direction}`);
    }
  };

  // HERRAMIENTA: ALINEAR
  const handleAlign = (alignment: 'LEFT' | 'RIGHT' | 'CENTER_H' | 'TOP_MOTOR' | 'BOTTOM_DOOR') => {
    if (!canEdit || !selectedPos) return;
    const aligned = stowageConfigService.alignPallet(selectedPos, alignment, usableWidth, usableLength);
    updatePosition(selectedPos.positionCode, aligned, `Posición ${selectedPos.positionCode} alineada con parámetro ${alignment}`);
  };

  // HERRAMIENTA: ACOMODAR PALLETS (SMART SNUG PACKING GAP = 0)
  const handleAutoSnug = () => {
    if (!canEdit) return;
    const snugged = stowageConfigService.autoSnugPositions(positions, usableWidth, usableLength);
    setPositions(snugged);
    logManualAction('AUTO_SNUG_ESTIBA', `Alineación continua de estiba (gap 0) aplicada a ${positions.length} posiciones`);
  };

  // HERRAMIENTA: APEGAR PALLETS A PAREDES LATERALES (IZQUIERDA A IZQ / DERECHA A DER)
  const handleSnugLateralWalls = () => {
    if (!canEdit) return;
    const snugged = stowageConfigService.snugPalletsToLateralWalls(positions, usableWidth);
    setPositions(snugged);
    logManualAction(
      'APEGAR_PAREDES_LATERALES',
      `Pallets izquierdos apegados a pared izquierda (X=0.00m) y pallets derechos a pared derecha (X=${usableWidth}m - ancho)`
    );
  };

  // HERRAMIENTA: APEGAR COLUMNA DE PALLET A SU PARED
  const handleSnugColumnToWall = (targetCol: number) => {
    if (!canEdit) return;
    const isLeft = targetCol === 1;
    setPositions(prev =>
      prev.map(p => {
        if (p.column !== targetCol) return p;
        const targetX = isLeft ? 0.00 : Number(Math.max(0, usableWidth - p.width).toFixed(3));
        return {
          ...p,
          x: targetX,
          updatedAt: new Date().toISOString()
        };
      })
    );
    logManualAction(
      'APEGAR_COLUMNA_PARED',
      `Columna ${targetCol} apegada a la pared ${isLeft ? 'izquierda (X=0.00m)' : 'derecha'}`
    );
  };

  // HERRAMIENTA: MOVIMIENTO DIRECCIONAL MANUAL (ARRIBA, ABAJO, IZQUIERDA, DERECHA SIN SOLAPAMIENTO)
  const handleMoveDirectional = (posCode: string, direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT', step = 0.05) => {
    if (!canEdit) return;
    const res = stowageConfigService.movePalletDirectional(
      posCode,
      direction,
      step,
      positions,
      usableWidth,
      usableLength
    );
    setPositions(res.updatedPositions);
    logManualAction(
      'MOVER_PALLET_DIRECCIONAL',
      `Pallet ${posCode} movido ${direction} (${step}m) -> X: ${res.movedPos.x}m, Y: ${res.movedPos.y}m${res.obstacleDesc ? ` [${res.obstacleDesc}]` : ''}`
    );
  };

  // HERRAMIENTA: OPTIMIZACIÓN - PUNTAS SEPARADAS Y ESPEJOS JUNTOS (SIN SOLAPAMIENTO)
  const handleArrangePuntasSeparadasEspejosJuntos = () => {
    if (!canEdit) return;
    const arranged = stowageConfigService.arrangePuntasSeparadasEspejosJuntos(
      positions,
      usableWidth,
      usableLength
    );
    setPositions(arranged);
    logManualAction(
      'OPTIMIZAR_ESTIBA_PUNTAS_ESPEJOS',
      'Configuración de estiba optimizada: Puntas separadas a paredes laterales con canal central libre y Espejos apegados pallet a pallet (gap 0) sin solapamiento'
    );
  };

  // HERRAMIENTA: AGREGAR PALLET
  const handleAddPosition = () => {
    if (!canEdit) return;
    const nextIndex = positions.length + 1;
    const code = `P${nextIndex < 10 ? '0' : ''}${nextIndex}`;
    const defaultPt = palletTypes[0];
    const col = (nextIndex % 2) || 2;
    const isLeft = col === 1;
    const posWidth = defaultPt?.width || 1.00;
    const newX = isLeft ? 0.00 : Number(Math.max(0, usableWidth - posWidth).toFixed(3));

    const newPos: StowagePosition = {
      id: `pos-${crypto.randomUUID()}`,
      positionCode: code,
      palletTypeId: defaultPt?.id || 'pt-std-120-100',
      row: Math.ceil(nextIndex / 2),
      column: col,
      x: newX,
      y: Number((0.06 + Math.floor(positions.length / 2) * 1.20).toFixed(3)),
      width: posWidth,
      length: defaultPt?.length || 1.20,
      orientation: 'PUNTA',
      status: 'VACIA',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setPositions(prev => [...prev, newPos]);
    setSelectedPosCode(code);
    logManualAction('AGREGAR_POSICION_ESTIBA', `Nueva posición física ${code} agregada a la estiba`);
  };

  // HERRAMIENTA: ELIMINAR POSICIÓN
  const handleDeletePosition = (code: string) => {
    if (!canEdit) return;
    setPositions(prev => prev.filter(p => p.positionCode !== code));
    if (selectedPosCode === code) {
      setSelectedPosCode(positions.find(p => p.positionCode !== code)?.positionCode || null);
    }
    logManualAction('ELIMINAR_POSICION_ESTIBA', `Posición ${code} removida del plano de estiba`);
  };

  // HERRAMIENTA: MOVER POSICIÓN FÍSICA (DRAG & DROP / SNAP)
  const handleMovePosition = (posCode: string, newX: number, newY: number, snapInfo?: string) => {
    if (!canEdit) return;
    setPositions(prev =>
      prev.map(p => {
        if (p.positionCode !== posCode) return p;
        return {
          ...p,
          x: Number(newX.toFixed(3)),
          y: Number(newY.toFixed(3)),
          updatedAt: new Date().toISOString()
        };
      })
    );
    setSelectedPosCode(posCode);
    const auditMsg = snapInfo
      ? `Posición ${posCode} desplazada a (X: ${newX.toFixed(2)}m, Y: ${newY.toFixed(2)}m) con snap [${snapInfo}]`
      : `Posición ${posCode} desplazada manualmente a (X: ${newX.toFixed(2)}m, Y: ${newY.toFixed(2)}m)`;
    logManualAction('MOVER_PALLET_ESTIBA', auditMsg);
  };

  // HERRAMIENTA: RENUMERAR POSICIONES
  const handleRenumber = () => {
    if (!canEdit) return;
    // Sort from motor front (y) to rear doors, then left (x) to right
    const sorted = [...positions].sort((a, b) => a.y - b.y || a.x - b.x);
    const renumbered = sorted.map((p, idx) => {
      const num = idx + 1;
      const code = `P${num < 10 ? '0' : ''}${num}`;
      return {
        ...p,
        positionCode: code,
        row: Math.floor(idx / 2) + 1,
        column: (idx % 2) + 1
      };
    });
    setPositions(renumbered);
    logManualAction('RENUMERAR_ESTIBA', `Posiciones de estiba renumeradas secuencialmente (${renumbered.length} posiciones)`);
  };

  // PRESETS RÁPIDOS
  const handleApplyPreset = (mode: 'ALL_PUNTA' | 'ALL_ESPEJO' | 'MIXED_REEFER') => {
    if (!canEdit) return;
    let updated = positions.map((p, idx) => {
      let isPunta = true;
      if (mode === 'ALL_ESPEJO') isPunta = false;
      else if (mode === 'MIXED_REEFER') isPunta = idx < 14; // first 7 rows punta, remate espejo

      const pt = palletTypes.find(t => t.id === p.palletTypeId) || palletTypes[0];
      const pLen = pt ? pt.length : 1.20;
      const pWid = pt ? pt.width : 1.00;

      return {
        ...p,
        orientation: (isPunta ? 'PUNTA' : 'ESPEJO') as StowageOrientation,
        width: isPunta ? pWid : pLen,
        length: isPunta ? pLen : pWid
      };
    });

    // En ESPEJO o MIXTO se aplica snugPalletToPallet para que los pallets queden apegados pallet a pallet sin superponerse ni perder espacio
    if (mode === 'ALL_ESPEJO' || mode === 'MIXED_REEFER') {
      updated = stowageConfigService.snugPalletToPallet(updated, usableWidth, usableLength);
    } else {
      updated = stowageConfigService.autoSnugPositions(updated, usableWidth, usableLength);
    }
    setPositions(updated);
    logManualAction(
      'APLICAR_PRESET_ESTIBA',
      `Preset de orientación ${mode} aplicado con ajuste pallet a pallet (gap 0, sin perder espacio ni superposición)`
    );
  };

  // GUARDAR PLAN FINAL
  const handleSavePlan = () => {
    const hasPunta = positions.some(p => p.orientation === 'PUNTA');
    const hasEspejo = positions.some(p => p.orientation === 'ESPEJO');
    const orientationMode: StowageOrientationMode =
      hasPunta && hasEspejo ? 'MIXTO' : hasEspejo ? 'SOLO_ESPEJO' : 'SOLO_PUNTA';

    const updatedPlan: StowagePlan = {
      ...plan,
      containerTypeId: selectedContainerTypeId,
      containerType: activeContainerType?.name || plan.containerType,
      usableWidth,
      usableLength,
      width: usableWidth,
      length: usableLength,
      stowageTolerance,
      orientationMode,
      positions,
      restrictedZones,
      cartonPisoPresente: cartonPresente,
      cartonPisoVerificado: cartonVerificado,
      cartonPisoObservacion: cartonObs,
      updatedAt: new Date().toISOString()
    };

    const detailedActions = changeAudits.length > 0 ? ` [Acciones: ${changeAudits.slice(-5).join('; ')}]` : '';
    const auditMessage = `Editor de Estiba Físico: Actualizado plano (${positions.length} pallets, Container: ${activeContainerType?.name})${detailedActions}`;
    auditService.log(
      'Administrador',
      'ACTUALIZAR_PLANO_ESTIBA',
      auditMessage,
      'StowagePlan',
      plan.id
    );

    onUpdatePlan(updatedPlan, auditMessage);
    onClose();
  };

  // Create active preview plan object for StowagePlanRenderer
  const previewPlan: StowagePlan = useMemo(() => {
    return {
      ...plan,
      containerTypeId: selectedContainerTypeId,
      containerType: activeContainerType?.name || plan.containerType,
      usableWidth,
      usableLength,
      width: usableWidth,
      length: usableLength,
      stowageTolerance,
      positions,
      restrictedZones,
      cartonPisoPresente: cartonPresente,
      cartonPisoVerificado: cartonVerificado,
      cartonPisoObservacion: cartonObs
    };
  }, [
    plan,
    selectedContainerTypeId,
    activeContainerType,
    usableWidth,
    usableLength,
    stowageTolerance,
    positions,
    restrictedZones,
    cartonPresente,
    cartonVerificado,
    cartonObs
  ]);

  return (
    <div
      id="stowage-physical-editor-modal"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white w-full max-w-7xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[96vh] overflow-hidden">
        {/* TOP HEADER */}
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400 text-blue-300 flex items-center justify-center shadow-xs">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black tracking-tight uppercase">
                  Editor Físico de Estiba
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-400/40">
                  REAL CONTAINER CAD
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Plano físico sin grilla forzada • Adyacencia Gap = 0 • Dimensiones reales en metros
              </p>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2">
            {validationIssues.some(i => i.code === 'OVERLAP') && (
              <button
                type="button"
                onClick={handleResolveOverlaps}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer animate-pulse"
                title="Superposiciones detectadas: reubica pallets para evitar que queden uno sobre otro"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Separar Pallets Superpuestos</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSnugPalletToPallet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer"
              title="Apega todos los pallets entre sí (pallet a pallet, gap = 0) tanto punta como espejo, sin pérdida de espacios y sin superposiciones"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Apegar Pallet a Pallet</span>
            </button>

            <button
              type="button"
              onClick={handleSnugLateralWalls}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors shadow-2xs cursor-pointer"
              title="Apegar a paredes laterales: los pallets del lado izquierdo a la pared izquierda (X=0) y los de la derecha a la pared derecha"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Apegar a Paredes (Izq / Der)</span>
            </button>

            <button
              type="button"
              onClick={handleAutoSnug}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors shadow-2xs cursor-pointer"
              title="Acomodar pallets: elimina espacios vacíos accidentales dejando gap = 0"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Acomodar Filas</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* CONTAINER CONFIGURATION STRIP */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Container Type Selector */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Tipo de Contenedor:</span>
              <select
                value={selectedContainerTypeId}
                onChange={e => handleContainerTypeChange(e.target.value)}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
              >
                {containerTypes.map(ct => (
                  <option key={ct.id} value={ct.id}>
                    {ct.name} ({ct.usableLength}m × {ct.usableWidth}m)
                  </option>
                ))}
              </select>
            </div>

            {/* Editable Dimensions */}
            <div className="flex items-center gap-2 font-mono text-slate-600">
              <span>Útil:</span>
              <span className="font-bold text-slate-900">{usableLength}m L</span>
              <span>×</span>
              <span className="font-bold text-slate-900">{usableWidth}m A</span>
              <span className="text-slate-400">| Tol: {(stowageTolerance * 100).toFixed(1)}cm</span>
            </div>

            {/* Carton de Piso Toggle */}
            <label className="flex items-center gap-1.5 cursor-pointer ml-2">
              <input
                type="checkbox"
                checked={cartonPresente}
                onChange={e => setCartonPresente(e.target.checked)}
                className="rounded text-amber-600 focus:ring-amber-500 w-3.5 h-3.5"
              />
              <span className="font-bold text-slate-700">Cartón de Piso</span>
            </label>
          </div>

          {/* Real-time Metrics Pill */}
          <div className="flex items-center gap-3">
            <span className="text-slate-600 font-medium">
              Pallets: <strong className="font-mono text-[#004DB3] font-bold">{positions.length}</strong>
            </span>
            {activeContainerType && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500 text-xs font-mono">
                  Capacidad: <strong>{activeContainerType.maxPallets} pallets</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* MAIN BODY: 2-COLUMN LAYOUT (CANVAS + INSPECTOR) */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT: PHYSICAL CONTAINER CANVAS (SCROLLABLE) */}
          <div className="flex-1 bg-slate-100/60 p-4 overflow-y-auto flex flex-col items-center justify-start border-r border-slate-200">
            {/* CANVAS TOOLBAR */}
            <div className="w-full max-w-[500px] mb-3 flex items-center justify-between bg-white rounded-xl border border-slate-200 p-2 shadow-2xs text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddPosition}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar Pallet</span>
                </button>
                <button
                  type="button"
                  onClick={handleSnugLateralWalls}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-bold transition-colors cursor-pointer"
                  title="Apegar pallets izquierdos a pared izq y derechos a pared der"
                >
                  <Columns className="w-3.5 h-3.5 text-blue-700" />
                  <span>Apegar a Paredes</span>
                </button>
                <button
                  type="button"
                  onClick={handleArrangePuntasSeparadasEspejosJuntos}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 font-bold transition-colors cursor-pointer"
                  title="Apegar espejos juntos pallet a pallet (gap 0) y separar puntas a paredes con canal central libre"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Puntas Sep. / Espejos Juntos</span>
                </button>
                <button
                  type="button"
                  onClick={handleRenumber}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer"
                  title="Renumerar posiciones desde pared motor hasta puerta"
                >
                  <span>Renumerar</span>
                </button>
              </div>

              {/* Quick Presets */}
              <div className="flex items-center gap-1 text-[11px]">
                <span className="text-slate-400 font-medium mr-1">Presets:</span>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('ALL_PUNTA')}
                  className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold border border-indigo-200 cursor-pointer"
                >
                  Punta
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('ALL_ESPEJO')}
                  className="px-2 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold border border-amber-200 cursor-pointer"
                >
                  Espejo
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('MIXED_REEFER')}
                  className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 cursor-pointer"
                >
                  Mixto
                </button>
              </div>
            </div>

            {/* RENDER THE UNIFIED REAL PHYSICAL CONTAINER */}
            <div className="w-full max-w-[500px]">
              <StowagePlanRenderer
                plan={previewPlan}
                dispatch={dispatch}
                selectedPositionCode={selectedPosCode}
                onSelectPosition={pos => setSelectedPosCode(pos.positionCode)}
                interactive={true}
                viewMode="editor"
                showSummaryBar={false}
                showLegend={false}
                showRuler={true}
                onOrientationToggle={handleRotate90}
                onMovePosition={handleMovePosition}
              />
            </div>
          </div>

          {/* RIGHT: POSITION INSPECTOR & GEOMETRY TOOLS SIDEBAR */}
          <div className="w-full lg:w-96 bg-white p-4 overflow-y-auto flex flex-col gap-4 shrink-0">
            {selectedPos ? (
              <div className="flex flex-col gap-4">
                {/* Selected Pallet Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-mono font-black text-lg text-slate-900">
                        {selectedPos.positionCode}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                          selectedPos.orientation === 'PUNTA'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {selectedPos.orientation}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono">
                      Dimensiones: {selectedPos.width}m × {selectedPos.length}m
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRotate90(selectedPos.positionCode)}
                      className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold flex items-center gap-1 text-xs border border-blue-200 cursor-pointer shadow-2xs"
                      title="Rotar 90° (intercambia ancho y largo)"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>Rotar 90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePosition(selectedPos.positionCode)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer"
                      title="Eliminar posición"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Pallet Type Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tipo de Pallet:
                  </label>
                  <select
                    value={selectedPos.palletTypeId}
                    onChange={e => {
                      const pt = palletTypes.find(t => t.id === e.target.value);
                      if (pt) {
                        const isPunta = selectedPos.orientation === 'PUNTA';
                        updatePosition(
                          selectedPos.positionCode,
                          {
                            palletTypeId: pt.id,
                            width: isPunta ? pt.width : pt.length,
                            length: isPunta ? pt.length : pt.width
                          },
                          `Tipo de pallet de ${selectedPos.positionCode} cambiado a ${pt.name} (${pt.length}m x ${pt.width}m)`
                        );
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
                  >
                    {palletTypes.map(pt => (
                      <option key={pt.id} value={pt.id}>
                        {pt.name} ({pt.length}m × {pt.width}m)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Physical Meter Coordinates (X, Y) with Directional D-Pad Controls */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span className="flex items-center gap-1">
                      <Move className="w-3.5 h-3.5 text-blue-600" />
                      Coordenadas Físicas y Movimiento
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">Paso: 0.05 m</span>
                  </div>

                  {/* Manual Coordinates Numeric Inputs */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-1">
                        Eje X (Ancho):
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveDirectional(selectedPos.positionCode, 'LEFT', 0.05)}
                          className="w-7 h-7 rounded bg-white border border-slate-300 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 cursor-pointer"
                          title="Mover Izquierda (0.05m)"
                        >
                          <ArrowLeft className="w-3 h-3 text-blue-600" />
                        </button>
                        <input
                          type="number"
                          step="0.01"
                          value={selectedPos.x}
                          onChange={e => {
                            const newX = Number(parseFloat(e.target.value) || 0);
                            updatePosition(selectedPos.positionCode, { x: newX }, `Posición ${selectedPos.positionCode} ajustada X = ${newX}m`);
                          }}
                          className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-center font-mono font-bold text-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleMoveDirectional(selectedPos.positionCode, 'RIGHT', 0.05)}
                          className="w-7 h-7 rounded bg-white border border-slate-300 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 cursor-pointer"
                          title="Mover Derecha (0.05m)"
                        >
                          <ArrowRight className="w-3 h-3 text-blue-600" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-600 mb-1">
                        Eje Y (Largo):
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveDirectional(selectedPos.positionCode, 'UP', 0.05)}
                          className="w-7 h-7 rounded bg-white border border-slate-300 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 cursor-pointer"
                          title="Mover Arriba (Pared Motor)"
                        >
                          <ArrowUp className="w-3 h-3 text-blue-600" />
                        </button>
                        <input
                          type="number"
                          step="0.01"
                          value={selectedPos.y}
                          onChange={e => {
                            const newY = Number(parseFloat(e.target.value) || 0);
                            updatePosition(selectedPos.positionCode, { y: newY }, `Posición ${selectedPos.positionCode} ajustada Y = ${newY}m`);
                          }}
                          className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-center font-mono font-bold text-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleMoveDirectional(selectedPos.positionCode, 'DOWN', 0.05)}
                          className="w-7 h-7 rounded bg-white border border-slate-300 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 cursor-pointer"
                          title="Mover Abajo (Puertas)"
                        >
                          <ArrowDown className="w-3 h-3 text-blue-600" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Directional Pad: Arriba, Abajo, Izquierda, Derecha */}
                  <div className="pt-2 border-t border-slate-200">
                    <span className="block text-[10px] uppercase font-bold text-slate-500 mb-2 text-center">
                      Botones de Movimiento Direccional (Sin Solapamiento)
                    </span>
                    <div className="flex flex-col items-center gap-1">
                      {/* ARRIBA */}
                      <button
                        type="button"
                        onClick={() => handleMoveDirectional(selectedPos.positionCode, 'UP', 0.05)}
                        className="px-3 py-1.5 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                      >
                        <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                        <span>Arriba</span>
                      </button>

                      {/* IZQUIERDA Y DERECHA */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleMoveDirectional(selectedPos.positionCode, 'LEFT', 0.05)}
                          className="px-3 py-1.5 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 text-blue-600" />
                          <span>Izquierda</span>
                        </button>
                        <span className="text-[10px] font-mono text-slate-400 font-bold px-1">±5cm</span>
                        <button
                          type="button"
                          onClick={() => handleMoveDirectional(selectedPos.positionCode, 'RIGHT', 0.05)}
                          className="px-3 py-1.5 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                        >
                          <span>Derecha</span>
                          <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
                        </button>
                      </div>

                      {/* ABAJO */}
                      <button
                        type="button"
                        onClick={() => handleMoveDirectional(selectedPos.positionCode, 'DOWN', 0.05)}
                        className="px-3 py-1.5 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                      >
                        <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
                        <span>Abajo</span>
                      </button>
                    </div>

                    {/* Quick Wall Snaps */}
                    <div className="grid grid-cols-2 gap-1 mt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          updatePosition(selectedPos.positionCode, { x: 0.00 }, `Apegado a pared izquierda`);
                        }}
                        className="py-1 px-1.5 text-[10px] font-semibold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded transition cursor-pointer text-center"
                      >
                        Pared Izq (0.00m)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const rightX = Number(Math.max(0, usableWidth - selectedPos.width).toFixed(3));
                          updatePosition(selectedPos.positionCode, { x: rightX }, `Apegado a pared derecha`);
                        }}
                        className="py-1 px-1.5 text-[10px] font-semibold bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded transition cursor-pointer text-center"
                      >
                        Pared Derecha
                      </button>
                    </div>
                  </div>
                </div>

                {/* HERRAMIENTA: AJUSTAR A PALLET (SNAP TO ADJACENT GAP = 0) */}
                <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-blue-950">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      Ajustar a Pallet (Gap = 0)
                    </span>
                    <span className="text-[10px] font-mono text-blue-700 font-normal">
                      Pegar bordes
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-800 leading-tight">
                    Pega este pallet inmediatamente al borde de un pallet vecino sin holguras ni
                    espacio visual artificial:
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => handleSnapToNeighbor('RIGHT')}
                      className="px-2 py-1.5 rounded-lg bg-white hover:bg-blue-100/70 border border-blue-300 text-blue-900 font-bold flex items-center justify-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <ArrowRight className="w-3 h-3 text-blue-600" />
                      <span>Ajustar Derecha</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSnapToNeighbor('LEFT')}
                      className="px-2 py-1.5 rounded-lg bg-white hover:bg-blue-100/70 border border-blue-300 text-blue-900 font-bold flex items-center justify-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3 text-blue-600" />
                      <span>Ajustar Izquierda</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSnapToNeighbor('BELOW')}
                      className="px-2 py-1.5 rounded-lg bg-white hover:bg-blue-100/70 border border-blue-300 text-blue-900 font-bold flex items-center justify-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3 text-blue-600" />
                      <span>Ajustar Abajo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSnapToNeighbor('ABOVE')}
                      className="px-2 py-1.5 rounded-lg bg-white hover:bg-blue-100/70 border border-blue-300 text-blue-900 font-bold flex items-center justify-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3 text-blue-600" />
                      <span>Ajustar Arriba</span>
                    </button>
                  </div>
                </div>

                {/* HERRAMIENTA: ALINEAR */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>Alinear en Contenedor</span>
                    <span className="text-[10px] text-slate-400 font-mono">Paredes útiles</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleAlign('LEFT')}
                      className="p-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-300 font-semibold text-slate-700 hover:text-blue-900 flex flex-col items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                      title="Pared izquierda (X = 0.00m)"
                    >
                      <AlignLeft className="w-3.5 h-3.5 text-blue-600" />
                      <span className="text-[10px] font-bold">Pared Izq (0m)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlign('CENTER_H')}
                      className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 font-semibold text-slate-700 flex flex-col items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                      title="Centrar en ancho"
                    >
                      <AlignCenter className="w-3.5 h-3.5 text-slate-500" />
                      <span className="text-[10px]">Centrar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlign('RIGHT')}
                      className="p-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-300 font-semibold text-slate-700 hover:text-blue-900 flex flex-col items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                      title="Pared derecha (X = usableWidth - ancho)"
                    >
                      <AlignRight className="w-3.5 h-3.5 text-blue-600" />
                      <span className="text-[10px] font-bold">Pared Der</span>
                    </button>
                  </div>

                  {/* Quick Action: Apegar Columna a su Pared / Apegar Todo */}
                  <div className="pt-1.5 border-t border-slate-200/70 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const targetCol = selectedPos.column || ((selectedPos.x + selectedPos.width / 2) < usableWidth / 2 ? 1 : 2);
                        handleSnugColumnToWall(targetCol);
                      }}
                      className="w-full py-1.5 px-2 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                      title="Apega todos los pallets de esta misma columna contra su pared lateral"
                    >
                      <Columns className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        Apegar Columna {selectedPos.column || ((selectedPos.x + selectedPos.width / 2) < usableWidth / 2 ? 1 : 2)}{' '}
                        a Pared {(selectedPos.column === 1 || (selectedPos.x + selectedPos.width / 2) < usableWidth / 2) ? 'Izquierda' : 'Derecha'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSnugPalletToPallet}
                      className="w-full py-1.5 px-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                      title="Apega todos los pallets entre sí (pallet a pallet, gap = 0) tanto punta como espejo, sin pérdida de espacio y sin superposiciones"
                    >
                      <Link2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Apegar Toda la Estiba Pallet a Pallet</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSnugLateralWalls}
                      className="w-full py-1.5 px-2 rounded-lg bg-slate-200/70 hover:bg-slate-300/70 text-slate-800 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      title="Apega automáticamente todos los pallets izquierdos a la izquierda y los derechos a la derecha"
                    >
                      <span>Apegar Toda la Estiba a Paredes (Izq / Der)</span>
                    </button>
                  </div>
                </div>

                {/* Thermograph & Status */}
                <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Termógrafo Asignado:
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedPos.thermographType || 'NINGUNO'}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === 'NINGUNO') {
                            updatePosition(selectedPos.positionCode, {
                              thermographType: undefined,
                              thermographCode: undefined
                            });
                          } else {
                            updatePosition(selectedPos.positionCode, {
                              thermographType: val as any,
                              thermographCode:
                                selectedPos.thermographCode ||
                                (val === 'SENSITECH' ? 'TG-SENS-01' : 'TG-CONV-01')
                            });
                          }
                        }}
                        className="bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                      >
                        <option value="NINGUNO">Sin Termógrafo</option>
                        <option value="SENSITECH">Sensitech (Digital)</option>
                        <option value="CONVENCIONAL">Convencional</option>
                      </select>

                      {selectedPos.thermographType && (
                        <input
                          type="text"
                          value={selectedPos.thermographCode || ''}
                          onChange={e =>
                            updatePosition(selectedPos.positionCode, {
                              thermographCode: e.target.value
                            })
                          }
                          placeholder="Código termógrafo"
                          className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono font-bold"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-slate-400">
                <Info className="w-8 h-8 mb-2 text-slate-300" />
                <p className="text-xs font-bold text-slate-600">Ningún pallet seleccionado</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Haga clic en un pallet en el plano para inspeccionar coordenadas, rotar o ajustar
                  bordes con gap = 0.
                </p>
              </div>
            )}

            {/* REAL-TIME VALIDATIONS ACCORDION IN SIDEBAR */}
            {validationIssues.length > 0 && (
              <div className="mt-auto pt-3 border-t border-slate-200">
                <div className="text-xs font-bold text-rose-800 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Alertas Físicas ({validationIssues.length})</span>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1 text-[11px]">
                  {validationIssues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 leading-tight"
                    >
                      {issue.message}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM FOOTER */}
        <div className="bg-slate-50 border-t border-slate-200 px-4 py-3 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500 font-medium">
            {validationIssues.some(i => i.code === 'OVERLAP') ? (
              <span className="text-rose-600 font-bold flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" />
                Advertencia: Existen pallets superpuestos. Verifique antes de despachar.
              </span>
            ) : (
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Geometría física válida. Sin superposiciones detectadas.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSavePlan}
              disabled={!canEdit}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>Guardar Plano Físico</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
