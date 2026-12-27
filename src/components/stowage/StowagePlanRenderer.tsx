import React, { useMemo } from 'react';
import {
  StowagePlan,
  StowagePosition as IStowagePosition,
  Dispatch,
  PalletRecord,
  StowageOrientation
} from '../../types';
import { StowageLegend } from './StowageLegend';
import {
  Layers,
  Fan,
  DoorClosed,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Radio,
  Sparkles,
  Info,
  RotateCw,
  Maximize2,
  Ruler,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Move,
  AlignLeft,
  AlignRight
} from 'lucide-react';
import { stowageConfigService, StowageValidationIssue } from '../../services/stowageConfigService';

export interface StowagePlanRendererProps {
  plan?: StowagePlan | null;
  dispatch?: Dispatch;
  selectedPositionCode?: string | null;
  onSelectPosition?: (pos: IStowagePosition) => void;
  interactive?: boolean;
  viewMode?: 'operacion' | 'reporte' | 'pdf' | 'ficha' | 'editor' | 'terreno' | 'completo';
  compact?: boolean;
  showSummaryBar?: boolean;
  showLegend?: boolean;
  showRuler?: boolean;
  onOrientationToggle?: (posCode: string) => void;
  className?: string;
  onMovePosition?: (posCode: string, newX: number, newY: number, snapInfo?: string) => void;
  snapGuidelines?: Array<{ type: 'X' | 'Y'; coordPct: number; label: string; color?: string }>;
}

export const StowagePlanRenderer: React.FC<StowagePlanRendererProps> = ({
  plan,
  dispatch,
  selectedPositionCode,
  onSelectPosition,
  interactive = true,
  viewMode = 'operacion',
  compact = false,
  showSummaryBar = true,
  showLegend = true,
  showRuler = true,
  onOrientationToggle,
  className = '',
  onMovePosition,
  snapGuidelines: externalSnapGuides
}) => {
  // Container canvas floor reference for mouse drag calculations
  const floorRef = React.useRef<HTMLDivElement>(null);

  // Drag state
  const [draggingPosCode, setDraggingPosCode] = React.useState<string | null>(null);
  const [dragCurrentCoord, setDragCurrentCoord] = React.useState<{ x: number; y: number } | null>(null);
  const [internalSnapGuides, setInternalSnapGuides] = React.useState<Array<{ type: 'X' | 'Y'; coordPct: number; label: string; color?: string }>>([]);
  const [dragSnapInfo, setDragSnapInfo] = React.useState<string | undefined>(undefined);
  const [nudgeStep, setNudgeStep] = React.useState<number>(0.05); // 0.01m, 0.05m, 0.10m
  const [movementFeedback, setMovementFeedback] = React.useState<string | null>(null);

  const dragSessionRef = React.useRef<{
    posCode: string;
    startX: number;
    startY: number;
    initialPalletX: number;
    initialPalletY: number;
    palletWidth: number;
    palletLength: number;
    hasMoved: boolean;
  } | null>(null);

  // Double-tap tracker for touch devices and visual rotation animation
  const lastTouchTimeRef = React.useRef<{ [key: string]: number }>({});
  const [recentlyRotatedCode, setRecentlyRotatedCode] = React.useState<string | null>(null);

  const positions = plan?.positions || [];
  const pallets = dispatch?.pallets || [];
  const isCompact = compact || viewMode === 'reporte';

  // Usable container dimensions (meters)
  const usableWidth = Number(plan?.usableWidth || plan?.width || 2.35);
  const usableLength = Number(plan?.usableLength || plan?.length || 12.03);
  const stowageTolerance = Number(plan?.stowageTolerance ?? 0.005);
  const restrictedZones = plan?.restrictedZones || [];

  // Physical validation results
  const physicalIssues: StowageValidationIssue[] = useMemo(() => {
    return stowageConfigService.validatePhysicalLayout({
      usableWidth,
      usableLength,
      stowageTolerance,
      positions,
      restrictedZones
    });
  }, [usableWidth, usableLength, stowageTolerance, positions, restrictedZones]);

  // Set of position codes with overlap or out of bounds
  const overlappingCodes = useMemo(() => {
    const set = new Set<string>();
    physicalIssues.forEach(issue => {
      if (issue.code === 'OVERLAP') {
        if (issue.positionCode) set.add(issue.positionCode);
        if (issue.relatedPositionCode) set.add(issue.relatedPositionCode);
      }
    });
    return set;
  }, [physicalIssues]);

  const outOfBoundsCodes = useMemo(() => {
    const set = new Set<string>();
    physicalIssues.forEach(issue => {
      if (issue.code === 'OUT_OF_BOUNDS' && issue.positionCode) {
        set.add(issue.positionCode);
      }
    });
    return set;
  }, [physicalIssues]);

  const restrictedZoneCodes = useMemo(() => {
    const set = new Set<string>();
    physicalIssues.forEach(issue => {
      if (issue.code === 'RESTRICTED_ZONE' && issue.positionCode) {
        set.add(issue.positionCode);
      }
    });
    return set;
  }, [physicalIssues]);

  // Operational statistics
  const stats = useMemo(() => {
    let cargadas = 0;
    let asignadas = 0;
    let vacias = 0;
    let conAlerta = 0;
    let validadas = 0;
    let formatDifferences = 0;

    positions.forEach(p => {
      if (p.status === 'CARGADA') cargadas++;
      else if (p.status === 'VALIDADA') {
        validadas++;
        cargadas++;
      } else if (p.status === 'ASIGNADA') asignadas++;
      else if (p.status === 'CON_ALERTA') conAlerta++;
      else vacias++;

      // Check format difference against assigned pallet
      const assignedPallet = pallets.find(pal => pal.slotNumber === p.column || pal.folio === p.palletFolio);
      if (assignedPallet) {
        const check = stowageConfigService.checkPalletFormatDifference(p, assignedPallet);
        if (check.hasDifference) {
          formatDifferences++;
        }
      }
    });

    return {
      total: positions.length,
      cargadas,
      asignadas,
      vacias,
      conAlerta,
      validadas,
      formatDifferences,
      progressPercent: positions.length > 0 ? Math.round((cargadas / positions.length) * 100) : 0
    };
  }, [positions, pallets]);

  const isPrint = viewMode === 'pdf' || viewMode === 'reporte';

  // Drag & drop handling with real-time snap against container walls and adjacent pallets
  React.useEffect(() => {
    if (!draggingPosCode || !onMovePosition) return;

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      if (!dragSessionRef.current || !floorRef.current) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

      const rect = floorRef.current.getBoundingClientRect();
      const meterPerPxX = usableWidth / rect.width;
      const meterPerPxY = usableLength / rect.height;

      const deltaMetersX = (clientX - dragSessionRef.current.startX) * meterPerPxX;
      const deltaMetersY = (clientY - dragSessionRef.current.startY) * meterPerPxY;

      if (Math.abs(deltaMetersX) > 0.01 || Math.abs(deltaMetersY) > 0.01) {
        dragSessionRef.current.hasMoved = true;
      }

      let rawX = dragSessionRef.current.initialPalletX + deltaMetersX;
      let rawY = dragSessionRef.current.initialPalletY + deltaMetersY;
      const pWidth = dragSessionRef.current.palletWidth;
      const pLength = dragSessionRef.current.palletLength;

      // Real-time snap detection (gap = 0 default)
      const snapThreshold = 0.06; // 6 cm magnetic snap distance
      const guides: Array<{ type: 'X' | 'Y'; coordPct: number; label: string; color?: string }> = [];
      let snapDesc: string | undefined = undefined;

      // 1. Wall snaps:
      // Left wall (x = 0)
      if (Math.abs(rawX) < snapThreshold) {
        rawX = 0.00;
        guides.push({ type: 'X', coordPct: 0, label: 'PEGADO A PARED IZQUIERDA (0.00m)', color: 'border-cyan-500' });
        snapDesc = 'PEGAR A PARED IZQUIERDA (X: 0.00m)';
      }
      // Right wall (x = usableWidth - pWidth)
      else if (Math.abs(rawX + pWidth - usableWidth) < snapThreshold) {
        rawX = Number(Math.max(0, usableWidth - pWidth).toFixed(3));
        guides.push({ type: 'X', coordPct: 100, label: `PEGADO A PARED DERECHA (${usableWidth.toFixed(2)}m)`, color: 'border-cyan-500' });
        snapDesc = `PEGAR A PARED DERECHA (X: ${rawX.toFixed(2)}m)`;
      }

      // Motor/Front wall (y = 0)
      if (Math.abs(rawY) < snapThreshold) {
        rawY = 0.00;
        guides.push({ type: 'Y', coordPct: 0, label: 'PEGADO A FONDO MOTOR (0.00m)', color: 'border-cyan-500' });
        snapDesc = snapDesc ? `${snapDesc} + FONDO MOTOR` : 'PEGAR A FONDO MOTOR (Y: 0.00m)';
      }
      // Rear door (y = usableLength - pLength)
      else if (Math.abs(rawY + pLength - usableLength) < snapThreshold) {
        rawY = Number(Math.max(0, usableLength - pLength).toFixed(3));
        guides.push({ type: 'Y', coordPct: 100, label: `PEGADO A PUERTA TRASERA (${usableLength.toFixed(2)}m)`, color: 'border-cyan-500' });
        snapDesc = snapDesc ? `${snapDesc} + PUERTA TRASERA` : `PEGAR A PUERTA TRASERA (Y: ${rawY.toFixed(2)}m)`;
      }

      // 2. Pallet-to-pallet snap (gap = 0 touching)
      positions.forEach(other => {
        if (other.positionCode === draggingPosCode) return;

        // Snap left of dragged to right of other (gap = 0):
        if (Math.abs(rawX - (other.x + other.width)) < snapThreshold) {
          rawX = Number((other.x + other.width).toFixed(3));
          guides.push({
            type: 'X',
            coordPct: (rawX / usableWidth) * 100,
            label: `SNAP CON ${other.positionCode} (GAP = 0)`,
            color: 'border-emerald-500'
          });
          snapDesc = `JUNTAR CON PALLET ${other.positionCode} (GAP = 0)`;
        }
        // Snap right of dragged to left of other (gap = 0):
        else if (Math.abs(rawX + pWidth - other.x) < snapThreshold) {
          rawX = Number((other.x - pWidth).toFixed(3));
          guides.push({
            type: 'X',
            coordPct: (other.x / usableWidth) * 100,
            label: `SNAP CON ${other.positionCode} (GAP = 0)`,
            color: 'border-emerald-500'
          });
          snapDesc = `JUNTAR CON PALLET ${other.positionCode} (GAP = 0)`;
        }

        // Snap top of dragged to bottom of other (gap = 0):
        if (Math.abs(rawY - (other.y + other.length)) < snapThreshold) {
          rawY = Number((other.y + other.length).toFixed(3));
          guides.push({
            type: 'Y',
            coordPct: (rawY / usableLength) * 100,
            label: `SNAP CON ${other.positionCode} (GAP = 0)`,
            color: 'border-emerald-500'
          });
          snapDesc = `JUNTAR CON PALLET ${other.positionCode} (GAP = 0)`;
        }
        // Snap bottom of dragged to top of other (gap = 0):
        else if (Math.abs(rawY + pLength - other.y) < snapThreshold) {
          rawY = Number((other.y - pLength).toFixed(3));
          guides.push({
            type: 'Y',
            coordPct: (other.y / usableLength) * 100,
            label: `SNAP CON ${other.positionCode} (GAP = 0)`,
            color: 'border-emerald-500'
          });
          snapDesc = `JUNTAR CON PALLET ${other.positionCode} (GAP = 0)`;
        }

        // Alignment snap (same X edge)
        if (Math.abs(rawX - other.x) < snapThreshold) {
          rawX = other.x;
          guides.push({
            type: 'X',
            coordPct: (other.x / usableWidth) * 100,
            label: `ALINEADO X CON ${other.positionCode}`,
            color: 'border-indigo-400'
          });
        }
      });

      // Enforce physical bounds of usable container area
      const boundedX = Math.max(0, Math.min(usableWidth - pWidth, rawX));
      const boundedY = Math.max(0, Math.min(usableLength - pLength, rawY));

      setDragCurrentCoord({ x: Number(boundedX.toFixed(3)), y: Number(boundedY.toFixed(3)) });
      setInternalSnapGuides(guides);
      setDragSnapInfo(snapDesc);
    };

    const handlePointerUp = () => {
      if (dragSessionRef.current && dragSessionRef.current.hasMoved && dragCurrentCoord) {
        onMovePosition(
          dragSessionRef.current.posCode,
          dragCurrentCoord.x,
          dragCurrentCoord.y,
          dragSnapInfo
        );
      }
      setDraggingPosCode(null);
      setDragCurrentCoord(null);
      setInternalSnapGuides([]);
      setDragSnapInfo(undefined);
      dragSessionRef.current = null;
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove, { passive: false });
    window.addEventListener('touchend', handlePointerUp);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
    };
  }, [draggingPosCode, dragCurrentCoord, dragSnapInfo, onMovePosition, positions, usableWidth, usableLength]);

  // Selected position lookup
  const selectedPos = useMemo(() => {
    if (!selectedPositionCode) return null;
    return positions.find(p => p.positionCode === selectedPositionCode) || null;
  }, [positions, selectedPositionCode]);

  // Handler for Directional Movement Buttons (Arriba, Abajo, Izquierda, Derecha)
  const handleNudge = (direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') => {
    if (!selectedPositionCode || !onMovePosition) return;
    try {
      const res = stowageConfigService.movePalletDirectional(
        selectedPositionCode,
        direction,
        nudgeStep,
        positions,
        usableWidth,
        usableLength
      );
      onMovePosition(
        res.movedPos.positionCode,
        res.movedPos.x,
        res.movedPos.y,
        res.obstacleDesc || `Movido ${direction} (${nudgeStep}m)`
      );
      if (res.obstacleDesc) {
        setMovementFeedback(res.obstacleDesc);
        setTimeout(() => setMovementFeedback(null), 3000);
      }
    } catch (err) {
      console.error('Error al desplazar pallet:', err);
    }
  };

  const handleSnapToWall = (wall: 'LEFT' | 'RIGHT' | 'FRONT' | 'REAR') => {
    if (!selectedPositionCode || !onMovePosition) return;
    const current = positions.find(p => p.positionCode === selectedPositionCode);
    if (!current) return;

    let targetX = current.x;
    let targetY = current.y;
    let desc = '';

    if (wall === 'LEFT') {
      targetX = 0.00;
      desc = 'Pared Lateral Izquierda (0.00m)';
    } else if (wall === 'RIGHT') {
      targetX = Number(Math.max(0, usableWidth - current.width).toFixed(3));
      desc = `Pared Lateral Derecha (${targetX.toFixed(2)}m)`;
    } else if (wall === 'FRONT') {
      targetY = 0.06;
      desc = 'Pared Motor Reefer (0.06m)';
    } else if (wall === 'REAR') {
      targetY = Number(Math.max(0, usableLength - current.length).toFixed(3));
      desc = `Puertas Traseras (${targetY.toFixed(2)}m)`;
    }

    onMovePosition(current.positionCode, targetX, targetY, desc);
    setMovementFeedback(`Apegado a ${desc}`);
    setTimeout(() => setMovementFeedback(null), 3000);
  };

  // Keyboard navigation support (Arrow keys: Up, Down, Left, Right)
  React.useEffect(() => {
    if (!interactive || !selectedPositionCode || !onMovePosition) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') return;

      const step = e.shiftKey ? 0.10 : (nudgeStep || 0.05);

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        try {
          const res = stowageConfigService.movePalletDirectional(
            selectedPositionCode,
            'UP',
            step,
            positions,
            usableWidth,
            usableLength
          );
          onMovePosition(res.movedPos.positionCode, res.movedPos.x, res.movedPos.y, res.obstacleDesc);
          if (res.obstacleDesc) {
            setMovementFeedback(res.obstacleDesc);
            setTimeout(() => setMovementFeedback(null), 3000);
          }
        } catch {}
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        try {
          const res = stowageConfigService.movePalletDirectional(
            selectedPositionCode,
            'DOWN',
            step,
            positions,
            usableWidth,
            usableLength
          );
          onMovePosition(res.movedPos.positionCode, res.movedPos.x, res.movedPos.y, res.obstacleDesc);
          if (res.obstacleDesc) {
            setMovementFeedback(res.obstacleDesc);
            setTimeout(() => setMovementFeedback(null), 3000);
          }
        } catch {}
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        try {
          const res = stowageConfigService.movePalletDirectional(
            selectedPositionCode,
            'LEFT',
            step,
            positions,
            usableWidth,
            usableLength
          );
          onMovePosition(res.movedPos.positionCode, res.movedPos.x, res.movedPos.y, res.obstacleDesc);
          if (res.obstacleDesc) {
            setMovementFeedback(res.obstacleDesc);
            setTimeout(() => setMovementFeedback(null), 3000);
          }
        } catch {}
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        try {
          const res = stowageConfigService.movePalletDirectional(
            selectedPositionCode,
            'RIGHT',
            step,
            positions,
            usableWidth,
            usableLength
          );
          onMovePosition(res.movedPos.positionCode, res.movedPos.x, res.movedPos.y, res.obstacleDesc);
          if (res.obstacleDesc) {
            setMovementFeedback(res.obstacleDesc);
            setTimeout(() => setMovementFeedback(null), 3000);
          }
        } catch {}
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [interactive, selectedPositionCode, onMovePosition, positions, usableWidth, usableLength, nudgeStep]);

  // Container canvas height:
  // We use aspect ratio matching usableLength / usableWidth for true physical realism.
  // In screen display: Container width ~340px -> height ~ 340 * (12.03 / 2.35) = ~1740px or compact ~900px.
  // We set an explicit container cargo area height with aspect-ratio styling so 1 meter X = 1 meter Y!
  const containerAspectRatio = `${usableWidth} / ${usableLength}`;

  // If NO plan exists or positions are empty, strictly display: "PLANO DE ESTIBA NO REGISTRADO"
  if (!plan || !plan.positions || plan.positions.length === 0) {
    return (
      <div
        id="stowage-plan-unregistered"
        className={`bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl p-8 sm:p-12 text-center select-none ${className}`}
      >
        <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
          <Layers className="w-8 h-8" />
        </div>
        <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight uppercase">
          Plano de Estiba No Registrado
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-md mx-auto mt-2">
          Este despacho no cuenta con un plano de estiba configurado. El sistema de ZAFIRO no genera planos genéricos
          ni ficticios para preservar la trazabilidad física real.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-mono font-semibold shadow-2xs">
          <Info className="w-4 h-4 text-blue-600 shrink-0" />
          <span>Asigne un Tipo de Estiba en la configuración del despacho para cargar el plano físico</span>
        </div>
      </div>
    );
  }

  return (
    <div id="stowage-plan-renderer-root" className={`flex flex-col gap-4 ${className}`}>
      {/* 1. PHYSICAL METRICS & STATUS SUMMARY BAR */}
      {showSummaryBar && (
        <div
          id="stowage-summary-metrics-bar"
          className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            {/* Container Specs & Title */}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-sm sm:text-base text-slate-900 tracking-tight">
                  {plan.name || 'Plano de Estiba'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  {plan.containerType} ({usableLength}m × {usableWidth}m)
                </span>
                {plan.cartonPisoPresente && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    Cartón de Piso
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                <span>Contenedor: {dispatch?.contenedor || plan.containerNumber || 'S/N'}</span>
                <span>•</span>
                <span>Tolerancia de estiba: {(stowageTolerance * 100).toFixed(1)} cm (Gap = 0 permitido)</span>
              </div>
            </div>

            {/* Total Pallets en Plano de Estiba */}
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-mono font-bold">
                Capacidad: <strong className="text-[#004DB3]">{positions.length} Pallets</strong>
              </span>
            </div>
          </div>

          {/* Operational Status Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                Cargados: <strong className="font-mono">{stats.cargadas}</strong> / {stats.total}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-medium">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                Asignados: <strong className="font-mono">{stats.asignadas}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                Vacíos: <strong className="font-mono">{stats.vacias}</strong>
              </span>
              {stats.conAlerta > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 font-bold border border-rose-200 animate-pulse">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  Alertas: <strong className="font-mono">{stats.conAlerta}</strong>
                </span>
              )}
            </div>

            {/* Physical Warning Alerts */}
            {physicalIssues.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {overlappingCodes.size > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 font-mono text-[11px] font-bold border border-rose-300">
                    <AlertTriangle className="w-3 h-3 text-rose-600" />
                    ⚠️ PALLETS SUPERPUESTOS ({overlappingCodes.size})
                  </span>
                )}
                {outOfBoundsCodes.size > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-mono text-[11px] font-bold border border-amber-300">
                    <AlertCircle className="w-3 h-3 text-amber-600" />
                    ⚠️ FUERA DE ÁREA ÚTIL ({outOfBoundsCodes.size})
                  </span>
                )}
                {restrictedZoneCodes.size > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 font-mono text-[11px] font-bold border border-purple-300">
                    <AlertCircle className="w-3 h-3 text-purple-600" />
                    ⚠️ EN ZONA NO UTILIZABLE
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. REAL PHYSICAL CONTAINER RENDERING CANVAS */}
      <div className="flex flex-col items-center w-full">
        <div className="w-full max-w-[460px] sm:max-w-[500px] flex flex-col items-center">
          {/* 2.1 FRONT MOTOR / REEFER EVAPORATOR UNIT */}
          <div
            id="stowage-front-motor-unit"
            className="w-full bg-linear-to-b from-slate-950 via-slate-900 to-slate-800 text-white rounded-t-2xl p-3 border-x-2 border-t-2 border-slate-700 shadow-lg flex items-center justify-between select-none"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center animate-spin-slow shadow-xs">
                <Fan className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] sm:text-xs font-black uppercase tracking-widest text-cyan-300 block">
                  MOTOR / UNIDAD DE FRÍO (FRONT REEFER)
                </span>
                <span className="text-[9px] text-slate-400 font-mono">
                  Pared Frontal del Contenedor • Flujo T-Bar (Y = 0.00 m)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-cyan-950/80 border border-cyan-500/40 px-2 py-1 rounded-lg text-cyan-300 text-[10px] font-mono font-bold">
              <Radio className="w-3 h-3 text-cyan-400" />
              <span>SENSITECH</span>
            </div>
          </div>

          {/* Quick Double-Click to Rotate Hint */}
          {interactive && onOrientationToggle && (
            <div className="w-full bg-slate-900 border-x-2 border-slate-700 px-3 py-1.5 flex items-center justify-between text-[11px] font-mono text-emerald-300 select-none">
              <div className="flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span><strong>Doble Clic en Pallet:</strong> Gira entre Punta ⇄ Espejo</span>
              </div>
              <span className="text-[10px] text-slate-400 hidden sm:inline">Gap = 0</span>
            </div>
          )}

          {/* 2.2 CONTAINER CARGO CHAMBER WITH EXACT PHYSICAL ASPECT RATIO & METRIC COORDINATES */}
          <div className="w-full flex">
            {/* Optional Left Metrical Ruler (0m to Length m) */}
            {showRuler && (
              <div className="w-6 shrink-0 flex flex-col justify-between py-2 pr-1 border-r border-slate-300 font-mono text-[9px] text-slate-400 select-none text-right">
                <span>0m</span>
                <span>2m</span>
                <span>4m</span>
                <span>6m</span>
                <span>8m</span>
                <span>10m</span>
                <span>{usableLength}m</span>
              </div>
            )}

            {/* THE PHYSICAL FLOOR CANVAS */}
            <div
              ref={floorRef}
              id="stowage-physical-cargo-canvas"
              className={`flex-1 relative border-x-2 border-slate-400 transition-all select-none ${
                plan.cartonPisoPresente
                  ? 'bg-amber-50/80'
                  : 'bg-slate-100'
              }`}
              style={{
                aspectRatio: containerAspectRatio,
                minHeight: isCompact ? '480px' : '720px'
              }}
            >
              {/* Aluminum T-Bar Ribs Visual Background */}
              <div
                className="absolute inset-0 pointer-events-none opacity-10"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, #000 0px, #000 1px, transparent 1px, transparent 12px)'
                }}
              />

              {/* Cartón de piso background watermark */}
              {plan.cartonPisoPresente && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-7 select-none font-black text-4xl sm:text-5xl text-amber-900 uppercase tracking-widest rotate-[-45deg]">
                  Cartón de Piso
                </div>
              )}

              {/* Render Restricted Zones */}
              {restrictedZones.map(zone => {
                if (!zone.active) return null;
                const leftPct = (zone.x / usableWidth) * 100;
                const topPct = (zone.y / usableLength) * 100;
                const widthPct = (zone.width / usableWidth) * 100;
                const heightPct = (zone.length / usableLength) * 100;

                return (
                  <div
                    key={zone.id}
                    className="absolute border border-dashed border-rose-400 bg-rose-100/40 text-rose-800 text-[8px] font-mono flex items-center justify-center text-center p-0.5 z-5 pointer-events-none"
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`
                    }}
                    title={`Zona Restringida: ${zone.name} - ${zone.reason}`}
                  >
                    <span className="truncate max-w-full font-bold">{zone.name}</span>
                  </div>
                );
              })}

              {/* Active Snap Guidelines Overlay */}
              {(externalSnapGuides || internalSnapGuides).map((g, idx) => {
                if (g.type === 'X') {
                  return (
                    <div
                      key={`guide-x-${idx}`}
                      className={`absolute top-0 bottom-0 pointer-events-none z-35 border-l-2 border-dashed ${
                        g.color || 'border-cyan-500'
                      }`}
                      style={{ left: `${g.coordPct}%` }}
                    >
                      <span className="absolute top-2 left-1 px-1.5 py-0.5 rounded bg-slate-900/90 text-[9px] font-mono font-bold text-cyan-300 shadow-md whitespace-nowrap">
                        {g.label}
                      </span>
                    </div>
                  );
                } else {
                  return (
                    <div
                      key={`guide-y-${idx}`}
                      className={`absolute left-0 right-0 pointer-events-none z-35 border-t-2 border-dashed ${
                        g.color || 'border-cyan-500'
                      }`}
                      style={{ top: `${g.coordPct}%` }}
                    >
                      <span className="absolute left-2 top-1 px-1.5 py-0.5 rounded bg-slate-900/90 text-[9px] font-mono font-bold text-cyan-300 shadow-md whitespace-nowrap">
                        {g.label}
                      </span>
                    </div>
                  );
                }
              })}

              {/* RENDER PALLETS ACCORDING TO PHYSICAL METER COORDINATES (GAP = 0) */}
              {positions.map(pos => {
                const isSelected = selectedPositionCode === pos.positionCode;
                const isDraggingThis = draggingPosCode === pos.positionCode;
                const assignedPallet = pallets.find(
                  p => p.slotNumber === pos.column || p.folio === pos.palletFolio
                );
                const hasPallet = Boolean(pos.palletId || pos.palletFolio || assignedPallet);
                const folio = pos.palletFolio || assignedPallet?.folio || '';
                const variedad = assignedPallet?.variedad || '';
                const cajas = assignedPallet?.cajas;

                const isOverlap = overlappingCodes.has(pos.positionCode);
                const isOutOfBounds = outOfBoundsCodes.has(pos.positionCode);
                const isInRestricted = restrictedZoneCodes.has(pos.positionCode);
                const hasPhysicalAlert = isOverlap || isOutOfBounds || isInRestricted;

                // Format difference check
                const formatCheck = assignedPallet
                  ? stowageConfigService.checkPalletFormatDifference(pos, assignedPallet)
                  : { hasDifference: false };

                // Map meter coordinates to percentage (accounting for active drag)
                const currentX = isDraggingThis && dragCurrentCoord ? dragCurrentCoord.x : pos.x;
                const currentY = isDraggingThis && dragCurrentCoord ? dragCurrentCoord.y : pos.y;
                const leftPct = (currentX / usableWidth) * 100;
                const topPct = (currentY / usableLength) * 100;
                const widthPct = (pos.width / usableWidth) * 100;
                const heightPct = (pos.length / usableLength) * 100;

                // Status background and border
                let bgClass = 'bg-white/90 border-slate-400 text-slate-800';
                if (isOutOfBounds) {
                  bgClass = 'bg-rose-100/95 border-rose-600 text-rose-950 ring-2 ring-rose-600';
                } else if (isOverlap) {
                  bgClass = 'bg-amber-100/95 border-amber-600 text-amber-950 ring-2 ring-amber-600';
                } else if (pos.status === 'VALIDADA') {
                  bgClass = 'bg-emerald-500/20 border-emerald-600 text-emerald-950';
                } else if (pos.status === 'CARGADA') {
                  bgClass = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                } else if (pos.status === 'ASIGNADA') {
                  bgClass = 'bg-blue-50 border-blue-400 text-blue-950';
                } else if (pos.status === 'CON_ALERTA' || hasPhysicalAlert) {
                  bgClass = 'bg-rose-50 border-rose-500 text-rose-950 ring-2 ring-rose-500';
                } else if (pos.status === 'RESERVADA') {
                  bgClass = 'bg-amber-50 border-amber-400 text-amber-900';
                }

                return (
                  <div
                    key={pos.id}
                    onMouseDown={e => {
                      if (interactive && onMovePosition) {
                        e.stopPropagation();
                        onSelectPosition && onSelectPosition(pos);
                        dragSessionRef.current = {
                          posCode: pos.positionCode,
                          startX: e.clientX,
                          startY: e.clientY,
                          initialPalletX: pos.x,
                          initialPalletY: pos.y,
                          palletWidth: pos.width,
                          palletLength: pos.length,
                          hasMoved: false
                        };
                        setDraggingPosCode(pos.positionCode);
                        setDragCurrentCoord({ x: pos.x, y: pos.y });
                      } else if (interactive) {
                        onSelectPosition && onSelectPosition(pos);
                      }
                    }}
                    onTouchStart={e => {
                      if (interactive && onMovePosition && e.touches[0]) {
                        e.stopPropagation();
                        onSelectPosition && onSelectPosition(pos);
                        dragSessionRef.current = {
                          posCode: pos.positionCode,
                          startX: e.touches[0].clientX,
                          startY: e.touches[0].clientY,
                          initialPalletX: pos.x,
                          initialPalletY: pos.y,
                          palletWidth: pos.width,
                          palletLength: pos.length,
                          hasMoved: false
                        };
                        setDraggingPosCode(pos.positionCode);
                        setDragCurrentCoord({ x: pos.x, y: pos.y });
                      } else if (interactive) {
                        onSelectPosition && onSelectPosition(pos);
                      }
                    }}
                    onClick={e => {
                      e.stopPropagation();
                      if (dragSessionRef.current?.hasMoved) return;
                      onSelectPosition && onSelectPosition(pos);
                    }}
                    onDoubleClick={e => {
                      e.stopPropagation();
                      e.preventDefault();
                      if (interactive && onOrientationToggle) {
                        onOrientationToggle(pos.positionCode);
                        setRecentlyRotatedCode(pos.positionCode);
                        setTimeout(() => setRecentlyRotatedCode(null), 700);
                      }
                    }}
                    onTouchEnd={e => {
                      if (dragSessionRef.current?.hasMoved) return;
                      const now = Date.now();
                      const lastTime = lastTouchTimeRef.current[pos.positionCode] || 0;
                      if (now - lastTime < 350) {
                        // Double tap on touch screen: rotate orientation
                        if (interactive && onOrientationToggle) {
                          e.stopPropagation();
                          onOrientationToggle(pos.positionCode);
                          setRecentlyRotatedCode(pos.positionCode);
                          setTimeout(() => setRecentlyRotatedCode(null), 700);
                        }
                        lastTouchTimeRef.current[pos.positionCode] = 0;
                      } else {
                        lastTouchTimeRef.current[pos.positionCode] = now;
                      }
                    }}
                    className={`absolute border transition-all duration-200 flex flex-col justify-between select-none overflow-hidden ${bgClass} ${
                      interactive
                        ? isDraggingThis
                          ? 'cursor-grabbing z-40 shadow-2xl ring-4 ring-blue-600 scale-[1.01]'
                          : 'cursor-pointer hover:z-20 hover:shadow-lg'
                        : ''
                    } ${
                      isSelected && !isDraggingThis
                        ? 'ring-3 ring-[#004DB3] ring-offset-1 border-[#004DB3] z-30 shadow-xl'
                        : !isDraggingThis ? 'z-10' : ''
                    } ${
                      recentlyRotatedCode === pos.positionCode
                        ? 'ring-3 ring-emerald-400 z-30 shadow-md'
                        : ''
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`
                    }}
                    title={`Posición: ${pos.positionCode} | Orientación: ${pos.orientation} (¡Doble clic para girar Punta ⇄ Espejo!) | Coord: X=${currentX.toFixed(2)}m, Y=${currentY.toFixed(2)}m (${pos.width}x${pos.length}m) | Estado: ${pos.status}${folio ? ` | Folio: ${folio}` : ''}`}
                  >
                    {/* Header: Position Code & Orientation Pill */}
                    <div className="flex items-center justify-between px-1 py-0.5 bg-black/5 text-[9px] sm:text-[10px] leading-none font-mono">
                      <span className="font-extrabold text-slate-900 truncate">
                        {pos.positionCode}
                      </span>
                      <span
                        className={`text-[8px] font-bold px-0.5 rounded ${
                          pos.orientation === 'PUNTA'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {pos.orientation === 'PUNTA' ? 'P' : 'E'}
                      </span>
                    </div>

                    {/* Body: Pallet Folio / Info */}
                    <div className="flex-1 flex flex-col items-center justify-center p-0.5 text-center overflow-hidden">
                      {hasPallet ? (
                        <div className="w-full">
                          <div className="font-mono font-black text-[10px] sm:text-[11px] text-slate-950 truncate tracking-tight">
                            {folio || 'PALLET'}
                          </div>
                          {variedad && (
                            <div className="text-[8px] sm:text-[9px] text-slate-600 truncate font-semibold">
                              {variedad} {cajas ? `(${cajas} cj)` : ''}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center">
                          <span className="text-[8px] text-slate-400 font-mono block uppercase font-bold">
                            Vacía
                          </span>
                          <span className="text-[7px] text-slate-400 font-mono">
                            {pos.width}×{pos.length}m
                          </span>
                        </div>
                      )}

                      {/* Warnings or format differences */}
                      {isOutOfBounds && (
                        <div className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-rose-600 text-white text-[7px] font-extrabold font-mono uppercase tracking-tight">
                          <AlertTriangle className="w-2 h-2 shrink-0" />
                          <span>FUERA ÁREA ÚTIL</span>
                        </div>
                      )}
                      {isOverlap && (
                        <div className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-amber-600 text-white text-[7px] font-extrabold font-mono uppercase tracking-tight">
                          <AlertTriangle className="w-2 h-2 shrink-0" />
                          <span>SOLAPAMIENTO</span>
                        </div>
                      )}
                      {isInRestricted && !isOutOfBounds && (
                        <div className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-purple-600 text-white text-[7px] font-extrabold font-mono uppercase tracking-tight">
                          <span>ZONA RESTRINGIDA</span>
                        </div>
                      )}
                      {formatCheck.hasDifference && !hasPhysicalAlert && (
                        <div className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-amber-500 text-white text-[7px] font-bold font-mono">
                          <span>DIF FORMATO</span>
                        </div>
                      )}
                    </div>

                    {/* Footer: Thermograph or Status Indicator */}
                    <div className="px-1 py-0.5 bg-black/5 text-[7px] sm:text-[8px] flex items-center justify-between font-mono">
                      {pos.thermographCode && pos.thermographCode !== 'NO REGISTRADO' ? (
                        <div
                          className={`flex items-center gap-0.5 font-bold truncate ${
                            pos.thermographType === 'SENSITECH' ? 'text-cyan-700' : 'text-purple-700'
                          }`}
                        >
                          <Radio className="w-2 h-2 shrink-0" />
                          <span className="truncate">{pos.thermographCode}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 truncate">
                          {pos.width}×{pos.length}m
                        </span>
                      )}

                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          pos.status === 'VALIDADA'
                            ? 'bg-emerald-600'
                            : pos.status === 'CARGADA'
                              ? 'bg-emerald-500'
                              : pos.status === 'ASIGNADA'
                                ? 'bg-blue-500'
                                : pos.status === 'CON_ALERTA'
                                  ? 'bg-rose-500'
                                  : 'bg-slate-300'
                        }`}
                      />
                    </div>

                    {/* Quick Rotation Tool Button in Editor or Operation Mode */}
                    {onOrientationToggle && interactive && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onOrientationToggle(pos.positionCode);
                        }}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded bg-white/90 border border-slate-300 text-slate-700 hover:text-blue-600 hover:border-blue-600 shadow-2xs flex items-center justify-center opacity-0 group-hover:opacity-100 hover:opacity-100 transition-opacity z-40"
                        title={`Rotar 90° (${pos.orientation})`}
                      >
                        <RotateCw className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2.3 REAR DOORS / PTA. TRASERA */}
          <div
            id="stowage-rear-doors-unit"
            className="w-full bg-linear-to-b from-slate-800 to-slate-950 text-white rounded-b-2xl p-3 border-x-2 border-b-2 border-slate-700 shadow-lg flex items-center justify-between select-none"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shadow-xs">
                <DoorClosed className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] sm:text-xs font-black uppercase tracking-widest text-amber-300 block">
                  PUERTAS TRASERAS (PTA. TRASERA)
                </span>
                <span className="text-[9px] text-slate-400 font-mono">
                  Acceso de Carga • Remate Puertas (Y = {usableLength} m)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-600 px-2 py-1 rounded-lg text-slate-300 text-[10px] font-mono font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>SELLADO SAG</span>
            </div>
          </div>
        </div>

        {/* 2.4 CONTROLES DIRECCIONALES DE MOVIMIENTO MANUAL (ARRIBA, ABAJO, IZQUIERDA, DERECHA) */}
        {interactive && onMovePosition && (
          <div
            id="stowage-manual-movement-controls"
            className="w-full max-w-[500px] mt-4 bg-white text-slate-900 rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-md"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                  <Move className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-tight">
                    Movimiento de Pallets (Sin Solapamiento)
                  </h4>
                  <p className="text-[10px] text-slate-500">
                    Apegar pallet a pallet (gap 0) o a paredes con flechas
                  </p>
                </div>
              </div>

              {selectedPositionCode ? (
                <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md border border-blue-200">
                  Posición: {selectedPositionCode}
                </span>
              ) : (
                <span className="text-[10px] text-slate-400 font-mono italic">
                  Ningún pallet seleccionado
                </span>
              )}
            </div>

            {selectedPositionCode ? (
              <div className="space-y-3">
                {/* Active Pallet Coordinates & Status */}
                {selectedPos && (
                  <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">
                        {selectedPos.positionCode} ({selectedPos.orientation})
                      </span>
                      <span className="text-slate-500">
                        X: <strong className="text-slate-900">{selectedPos.x.toFixed(2)}m</strong> | Y: <strong className="text-slate-900">{selectedPos.y.toFixed(2)}m</strong>
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {selectedPos.width}m × {selectedPos.length}m
                    </span>
                  </div>
                )}

                {movementFeedback && (
                  <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{movementFeedback}</span>
                  </div>
                )}

                {/* D-PAD DIRECTIONAL BUTTONS GRID (ARRIBA, ABAJO, IZQUIERDA, DERECHA) */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  {/* D-Pad Buttons */}
                  <div className="flex flex-col items-center select-none">
                    {/* ARRIBA */}
                    <button
                      id="btn-move-pallet-up"
                      type="button"
                      onClick={() => handleNudge('UP')}
                      className="px-4 py-2 bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 hover:border-blue-400 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                      title="Mover Pallet hacia Arriba (Pared Motor)"
                    >
                      <ArrowUp className="w-4 h-4 text-blue-600" />
                      <span>Arriba</span>
                    </button>

                    {/* IZQUIERDA / PASO / DERECHA */}
                    <div className="flex items-center gap-2 my-1.5">
                      <button
                        id="btn-move-pallet-left"
                        type="button"
                        onClick={() => handleNudge('LEFT')}
                        className="px-3 py-2 bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 hover:border-blue-400 rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                        title="Mover Pallet a la Izquierda"
                      >
                        <ArrowLeft className="w-4 h-4 text-blue-600" />
                        <span>Izquierda</span>
                      </button>

                      <div className="w-16 py-1.5 text-center bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-mono font-bold text-slate-600">
                        ±{nudgeStep.toFixed(2)}m
                      </div>

                      <button
                        id="btn-move-pallet-right"
                        type="button"
                        onClick={() => handleNudge('RIGHT')}
                        className="px-3 py-2 bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 hover:border-blue-400 rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                        title="Mover Pallet a la Derecha"
                      >
                        <span>Derecha</span>
                        <ArrowRight className="w-4 h-4 text-blue-600" />
                      </button>
                    </div>

                    {/* ABAJO */}
                    <button
                      id="btn-move-pallet-down"
                      type="button"
                      onClick={() => handleNudge('DOWN')}
                      className="px-4 py-2 bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-300 hover:border-blue-400 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                      title="Mover Pallet hacia Abajo (Puertas)"
                    >
                      <ArrowDown className="w-4 h-4 text-blue-600" />
                      <span>Abajo</span>
                    </button>
                  </div>

                  {/* Step selection & Quick Snap Controls */}
                  <div className="flex-1 space-y-2.5 w-full">
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                        Paso de Desplazamiento:
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { val: 0.01, label: '1 cm (Fino)' },
                          { val: 0.05, label: '5 cm (Normal)' },
                          { val: 0.10, label: '10 cm (Rápido)' }
                        ].map(step => (
                          <button
                            key={step.val}
                            type="button"
                            onClick={() => setNudgeStep(step.val)}
                            className={`py-1 px-1.5 text-[10px] font-bold rounded-lg border transition cursor-pointer text-center ${
                              nudgeStep === step.val
                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {step.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                        Apegar Rápido a Bordes:
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSnapToWall('LEFT')}
                          className="py-1 px-2 text-[10px] font-bold bg-slate-50 hover:bg-blue-50 border border-slate-200 text-slate-800 rounded-lg transition cursor-pointer flex items-center justify-center gap-1"
                          title="Apegar a pared lateral izquierda (0.00m)"
                        >
                          <AlignLeft className="w-3 h-3 text-blue-600" />
                          <span>Pared Izq</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSnapToWall('RIGHT')}
                          className="py-1 px-2 text-[10px] font-bold bg-slate-50 hover:bg-blue-50 border border-slate-200 text-slate-800 rounded-lg transition cursor-pointer flex items-center justify-center gap-1"
                          title="Apegar a pared lateral derecha"
                        >
                          <AlignRight className="w-3 h-3 text-blue-600" />
                          <span>Pared Der</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSnapToWall('FRONT')}
                          className="py-1 px-2 text-[10px] font-bold bg-slate-50 hover:bg-blue-50 border border-slate-200 text-slate-800 rounded-lg transition cursor-pointer flex items-center justify-center gap-1"
                          title="Apegar a frente pared motor reefer"
                        >
                          <ArrowUp className="w-3 h-3 text-cyan-600" />
                          <span>Frente Motor</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSnapToWall('REAR')}
                          className="py-1 px-2 text-[10px] font-bold bg-slate-50 hover:bg-blue-50 border border-slate-200 text-slate-800 rounded-lg transition cursor-pointer flex items-center justify-center gap-1"
                          title="Apegar a puertas traseras"
                        >
                          <ArrowDown className="w-3 h-3 text-amber-600" />
                          <span>Puertas Traseras</span>
                        </button>
                      </div>
                    </div>

                    {onOrientationToggle && selectedPos && (
                      <button
                        type="button"
                        onClick={() => onOrientationToggle(selectedPos.positionCode)}
                        className="w-full py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Rotar 90° (Alternar Punta ↔ Espejo)</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                  <span>💡 Flechas del teclado (↑ ↓ ← →) para mover</span>
                  <span>Shift + Flecha = 10 cm</span>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-1">
                <p className="text-xs text-slate-700 font-medium">
                  Haz clic sobre un pallet en el plano para seleccionarlo y moverlo con los botones (Arriba, Abajo, Izquierda, Derecha).
                </p>
                <span className="text-[10px] text-slate-500">
                  El sistema detecta bordes y colisiones para evitar solapamientos y mantener los pallets apegados con gap 0.
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3. PHYSICAL VALIDATION ISSUES LIST (IF PRESENT) */}
        {physicalIssues.length > 0 && (
          <div className="w-full max-w-[500px] mt-3 space-y-1.5">
            {physicalIssues.map((issue, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs font-medium ${
                  issue.code === 'OVERLAP' || issue.code === 'OUT_OF_BOUNDS'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <div className="flex-1">
                  <span>{issue.message}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 4. Legend (if enabled) */}
        {showLegend && !isPrint && (
          <div className="w-full max-w-[500px] mt-4">
            <StowageLegend />
          </div>
        )}
      </div>
    </div>
  );
};
