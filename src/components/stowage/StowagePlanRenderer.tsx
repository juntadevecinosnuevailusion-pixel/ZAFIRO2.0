import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  StowagePlan,
  StowagePosition as IStowagePosition,
  Dispatch,
  PalletRecord,
  StowageOrientation
} from '../../types';
import {
  FloorCardboard,
  ThermographItem,
  StowageLayerVisibility,
  ContainerPreparationSummary,
  ElementInstallationRecord
} from '../../types/ContainerPreparation';
import { containerPreparationService } from '../../services/containerPreparationService';
import { InstallationRecordModal } from './InstallationRecordModal';
import { ContainerPreparationSummaryBar } from './ContainerPreparationSummaryBar';
import { ContainerPreparationModal } from './ContainerPreparationModal';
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
  Minimize2,
  Ruler,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Move,
  AlignLeft,
  AlignRight,
  Sliders,
  ZoomIn,
  ZoomOut,
  Check,
  X,
  Compass,
  LayoutGrid,
  Eye,
  EyeOff,
  Settings,
  Plus,
  Trash2,
  PackageCheck,
  Crosshair,
  ShieldAlert,
  HelpCircle,
  FileText,
  RotateCcw,
  Thermometer,
  Shield
} from 'lucide-react';
import { stowageConfigService, StowageValidationIssue } from '../../services/stowageConfigService';
import { StowagePositionHelper } from '../../services/stowagePositionHelper';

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
  onChangeDimensions?: (posCode: string, newWidth: number, newLength: number) => void;
  snapGuidelines?: Array<{ type: 'X' | 'Y'; coordPct: number; label: string; color?: string }>;
  onUpdatePlan?: (updatedPlan: StowagePlan, auditMessage?: string) => void;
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
  onChangeDimensions,
  snapGuidelines: externalSnapGuides,
  onUpdatePlan
}) => {
  // Container canvas floor reference for mouse drag calculations
  const floorRef = React.useRef<HTMLDivElement>(null);
  const canvasContainerRef = React.useRef<HTMLDivElement>(null);

  // Drag state
  const [draggingPosCode, setDraggingPosCode] = React.useState<string | null>(null);
  const [dragCurrentCoord, setDragCurrentCoord] = React.useState<{ x: number; y: number } | null>(null);
  const [internalSnapGuides, setInternalSnapGuides] = React.useState<Array<{ type: 'X' | 'Y'; coordPct: number; label: string; color?: string }>>([]);
  const [dragSnapInfo, setDragSnapInfo] = React.useState<string | undefined>(undefined);
  const [nudgeStep, setNudgeStep] = React.useState<number>(0.05); // 0.05m, 0.10m, 0.50m
  const [movementFeedback, setMovementFeedback] = React.useState<string | null>(null);

  // Visual scaling (default 70% corresponds to 25%-35% reduction for optimal vertical viewport fit)
  const [zoomScale, setZoomScale] = React.useState<number>(70);
  const [isMobileControlsOpen, setIsMobileControlsOpen] = React.useState<boolean>(false);

  // 5-Layer Graphics Visibility System
  const [layerVisibility, setLayerVisibility] = React.useState<StowageLayerVisibility>({
    container: true,
    floorCardboard: true,
    pallets: true,
    thermographs: true,
    referenceGuides: true
  });

  // Lateral panel active tab ('pallets' vs 'preparacion') and subtab
  const [activeControlTab, setActiveControlTab] = React.useState<'pallets' | 'preparacion'>('pallets');
  const [activePrepSubTab, setActivePrepSubTab] = React.useState<'carton' | 'termografos'>('carton');

  // Unified selection for preparation elements: { type: 'CARTON' | 'TERMOGRAFO', id: string }
  const [selectedPrepElement, setSelectedPrepElement] = React.useState<{
    type: 'PALLET' | 'CARTON' | 'TERMOGRAFO';
    id: string;
  } | null>(null);

  // Installation record modal target
  const [installationModalTarget, setInstallationModalTarget] = React.useState<{
    elementType: 'BUFANDA' | 'CARTON' | 'TERMOGRAFO';
    elementId: string;
    elementLabel: string;
    currentStatus: 'INSTALADO' | 'PENDIENTE' | 'OBSERVADO' | 'NO_REQUERIDO';
    currentRecord?: ElementInstallationRecord;
  } | null>(null);

  // Admin configuration modal state
  const [isAdminModalOpen, setIsAdminModalOpen] = React.useState<boolean>(false);

  // Preparation Item Drag state (for Thermographs)
  const [draggingPrepItem, setDraggingPrepItem] = React.useState<{
    type: 'TERMOGRAFO';
    id: string;
    currentX: number;
    currentY: number;
  } | null>(null);

  const prepDragSessionRef = React.useRef<{
    type: 'TERMOGRAFO';
    id: string;
    startX: number;
    startY: number;
    initialX: number;
    initialY: number;
    itemWidth: number;
    itemLength: number;
    hasMoved: boolean;
  } | null>(null);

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

  // Initialize and retrieve Preparation Elements
  const defaultPrep = React.useMemo(() => {
    return containerPreparationService.initializePreparationElements(plan, usableWidth, usableLength);
  }, [plan, usableWidth, usableLength]);

  const floorCardboard = plan?.floorCardboard || defaultPrep.floorCardboard;
  const thermographItems = plan?.thermographItems || defaultPrep.thermographItems;

  // Real-time Container Preparation Summary & Missing Requirements Alerts
  const prepSummary: ContainerPreparationSummary = React.useMemo(() => {
    return containerPreparationService.calculatePreparationSummary(
      plan,
      positions.length
    );
  }, [plan, positions.length]);

  const cardboardCoveragePct = floorCardboard.coveragePercent ?? 0;
  const cardboardSurfaceM2 = Number(((usableWidth * usableLength * cardboardCoveragePct) / 100).toFixed(2));

  // Helper for updating preparation elements on the StowagePlan
  const handleUpdatePreparation = (
    updates: {
      floorCardboard?: FloorCardboard;
      thermographItems?: ThermographItem[];
    },
    auditMsg: string
  ) => {
    if (!plan || !onUpdatePlan) return;
    const updatedPlan: StowagePlan = {
      ...plan,
      ...updates,
      cartonPisoPresente: updates.floorCardboard
        ? updates.floorCardboard.status !== 'NO_REQUERIDO' && updates.floorCardboard.coveragePercent > 0
        : plan.cartonPisoPresente,
      cartonPisoVerificado: updates.floorCardboard
        ? updates.floorCardboard.status === 'INSTALADO'
        : plan.cartonPisoVerificado,
      cartonPisoObservacion: updates.floorCardboard?.notes || plan.cartonPisoObservacion,
      updatedAt: new Date().toISOString()
    };
    onUpdatePlan(updatedPlan, auditMsg);
    setMovementFeedback(auditMsg);
    setTimeout(() => setMovementFeedback(null), 3000);
  };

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

  // Preparation elements drag handling (for Bufandas & Thermographs)
  React.useEffect(() => {
    if (!draggingPrepItem) return;

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      if (!prepDragSessionRef.current || !floorRef.current) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

      const rect = floorRef.current.getBoundingClientRect();
      const meterPerPxX = usableWidth / rect.width;
      const meterPerPxY = usableLength / rect.height;

      const deltaMetersX = (clientX - prepDragSessionRef.current.startX) * meterPerPxX;
      const deltaMetersY = (clientY - prepDragSessionRef.current.startY) * meterPerPxY;

      if (Math.abs(deltaMetersX) > 0.01 || Math.abs(deltaMetersY) > 0.01) {
        prepDragSessionRef.current.hasMoved = true;
      }

      let rawX = prepDragSessionRef.current.initialX + deltaMetersX;
      let rawY = prepDragSessionRef.current.initialY + deltaMetersY;
      const itemW = prepDragSessionRef.current.itemWidth;
      const itemL = prepDragSessionRef.current.itemLength;

      const boundedX = Math.max(0, Math.min(usableWidth - itemW, rawX));
      const boundedY = Math.max(0, Math.min(usableLength - itemL, rawY));

      setDraggingPrepItem(prev =>
        prev ? { ...prev, currentX: Number(boundedX.toFixed(2)), currentY: Number(boundedY.toFixed(2)) } : null
      );
    };

    const handlePointerUp = () => {
      if (prepDragSessionRef.current && prepDragSessionRef.current.hasMoved && draggingPrepItem) {
        if (prepDragSessionRef.current.type === 'TERMOGRAFO') {
          const updated = containerPreparationService.updateThermographItem(
            thermographItems,
            prepDragSessionRef.current.id,
            { x: draggingPrepItem.currentX, y: draggingPrepItem.currentY }
          );
          handleUpdatePreparation({ thermographItems: updated }, `Termógrafo reubicado en X: ${draggingPrepItem.currentX}m, Y: ${draggingPrepItem.currentY}m`);
        }
      }
      setDraggingPrepItem(null);
      prepDragSessionRef.current = null;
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
  }, [draggingPrepItem, thermographItems, usableWidth, usableLength]);

  // Selected position lookup
  const selectedPos = useMemo(() => {
    if (!selectedPositionCode) return null;
    return positions.find(p => p.positionCode === selectedPositionCode) || null;
  }, [positions, selectedPositionCode]);

  // Handler for Directional Movement Buttons (Arriba, Abajo, Izquierda, Derecha)
  const handleNudge = (direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') => {

    // If a Thermograph is selected in the preparation tab:
    if (activeControlTab === 'preparacion' && selectedPrepElement?.type === 'TERMOGRAFO') {
      let dx = 0;
      let dy = 0;
      if (direction === 'UP') dy = -nudgeStep;
      else if (direction === 'DOWN') dy = nudgeStep;
      else if (direction === 'LEFT') dx = -nudgeStep;
      else if (direction === 'RIGHT') dx = nudgeStep;

      const updated = containerPreparationService.moveThermograph(
        thermographItems,
        selectedPrepElement.id,
        dx,
        dy,
        usableWidth,
        usableLength
      );
      handleUpdatePreparation({ thermographItems: updated }, `Termógrafo desplazado ${direction} (${nudgeStep}m)`);
      return;
    }

    // Default: Pallet movement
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

  const handleCenter = () => {

    if (activeControlTab === 'preparacion' && selectedPrepElement?.type === 'TERMOGRAFO') {
      const tg = thermographItems.find(t => t.id === selectedPrepElement.id);
      if (!tg) return;
      const targetX = usableWidth / 2;
      const dx = targetX - tg.x;
      const dy = 0;
      const updated = containerPreparationService.moveThermograph(
        thermographItems,
        selectedPrepElement.id,
        dx,
        dy,
        usableWidth,
        usableLength
      );
      handleUpdatePreparation({ thermographItems: updated }, `Termógrafo centrado en manga`);
      return;
    }

    if (!selectedPositionCode || !onMovePosition) return;
    const current = positions.find(p => p.positionCode === selectedPositionCode);
    if (!current) return;
    const targetX = Number(Math.max(0, (usableWidth - current.width) / 2).toFixed(3));
    onMovePosition(current.positionCode, targetX, current.y, 'Centrado en manga del contenedor');
    setMovementFeedback(`Pallet ${current.positionCode} centrado en manga (X: ${targetX.toFixed(2)}m)`);
    setTimeout(() => setMovementFeedback(null), 3000);
  };

  const handleFormatChange = (baseWidth: number, baseLength: number) => {
    if (!selectedPos) return;
    if (onChangeDimensions) {
      onChangeDimensions(selectedPos.positionCode, baseWidth, baseLength);
      setMovementFeedback(`Formato actualizado a ${baseWidth.toFixed(2)}m × ${baseLength.toFixed(2)}m`);
      setTimeout(() => setMovementFeedback(null), 3000);
    } else if (onMovePosition) {
      const updated = StowagePositionHelper.changeDimensions(
        selectedPos,
        baseWidth,
        baseLength,
        undefined,
        usableWidth,
        usableLength
      );
      onMovePosition(selectedPos.positionCode, updated.x, updated.y, `Formato ${baseWidth.toFixed(2)}x${baseLength.toFixed(2)}m`);
      setMovementFeedback(`Formato actualizado a ${baseWidth.toFixed(2)}m × ${baseLength.toFixed(2)}m`);
      setTimeout(() => setMovementFeedback(null), 3000);
    }
  };

  const handleCenterCanvas = () => {
    if (canvasContainerRef.current) {
      canvasContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setMovementFeedback('Plano de estiba centrado en visor');
      setTimeout(() => setMovementFeedback(null), 2000);
    }
  };

  const handleFitToScreen = () => {
    setZoomScale(70);
    if (canvasContainerRef.current) {
      canvasContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setMovementFeedback('Plano ajustado al espacio visible (escala 70%)');
      setTimeout(() => setMovementFeedback(null), 2000);
    }
  };

  // ==========================================================================
  // OPERACIONES DE ELEMENTOS DE PREPARACIÓN DEL CONTENEDOR
  // ==========================================================================



  // Termógrafos (Sensitech & Convencional)
  const handleAddThermograph = (kind: 'SENSITECH' | 'CONVENCIONAL') => {
    const updated = containerPreparationService.addThermographItem(
      thermographItems,
      kind,
      usableWidth,
      usableLength
    );
    const newTg = updated[updated.length - 1];
    setSelectedPrepElement({ type: 'TERMOGRAFO', id: newTg.id });
    setActiveControlTab('preparacion');
    setActivePrepSubTab('termografos');
    handleUpdatePreparation({ thermographItems: updated }, `Termógrafo ${newTg.code} agregado (${kind})`);
  };

  const handleDeleteThermograph = (id: string) => {
    const updated = containerPreparationService.removeThermographItem(thermographItems, id);
    if (selectedPrepElement?.id === id) {
      setSelectedPrepElement(null);
    }
    handleUpdatePreparation({ thermographItems: updated }, 'Termógrafo eliminado');
  };

  const handlePresetThermograph = (id: string, zone: 'PUNTA_MOTOR' | 'PUERTAS_TRASERA') => {
    const updated = containerPreparationService.setThermographPresetZone(
      thermographItems,
      id,
      zone,
      usableWidth,
      usableLength
    );
    const currentTg = updated.find(t => t.id === id);
    handleUpdatePreparation(
      { thermographItems: updated },
      `Termógrafo ${currentTg?.code || ''} ubicado en ${zone === 'PUNTA_MOTOR' ? 'PUNTA (Frente Motor)' : 'ESPEJO (Puertas Traseras)'}`
    );
  };

  // Cartón de piso
  const handleToggleCardboardRequired = () => {
    const updated = containerPreparationService.updateFloorCardboard(floorCardboard, {
      required: !floorCardboard.required,
      status: !floorCardboard.required ? 'PENDIENTE' : 'NO_REQUERIDO'
    });
    handleUpdatePreparation(
      { floorCardboard: updated },
      updated.required ? 'Cartón de piso activado' : 'Cartón de piso desactivado'
    );
  };

  const handleUpdateCardboardCoverage = (coverage: 'COMPLETA' | 'PARCIAL' | 'SECTORES') => {
    const updated = containerPreparationService.updateFloorCardboard(floorCardboard, { coverage });
    handleUpdatePreparation({ floorCardboard: updated }, `Cobertura de cartón: ${coverage}`);
  };

  const handleToggleCardboardSector = (sectorId: string) => {
    const updated = containerPreparationService.toggleCardboardSector(
      floorCardboard,
      sectorId
    );
    handleUpdatePreparation({ floorCardboard: updated }, 'Sector de cartón de piso actualizado');
  };

  // Layer toggling helper
  const toggleLayer = (layerKey: keyof StowageLayerVisibility) => {
    setLayerVisibility(prev => ({
      ...prev,
      [layerKey]: !prev[layerKey]
    }));
  };

  // Physical installation modal registration
  const handleOpenInstallationModal = (
    elementType: 'BUFANDA' | 'CARTON' | 'TERMOGRAFO',
    elementId: string,
    elementLabel: string,
    currentStatus: 'INSTALADO' | 'PENDIENTE' | 'OBSERVADO' | 'NO_REQUERIDO',
    currentRecord?: ElementInstallationRecord
  ) => {
    setInstallationModalTarget({
      elementType,
      elementId,
      elementLabel,
      currentStatus,
      currentRecord
    });
  };

  const handleSaveInstallationRecord = (
    status: 'INSTALADO' | 'PENDIENTE' | 'OBSERVADO' | 'NO_REQUERIDO',
    record: ElementInstallationRecord
  ) => {
    if (!installationModalTarget) return;
    const { elementType, elementId } = installationModalTarget;
    if (elementType === 'CARTON') {
      const updated = containerPreparationService.updateFloorCardboard(
        floorCardboard,
        { status: status as any, installationRecord: record }
      );
      handleUpdatePreparation({ floorCardboard: updated }, `Cartón de piso: ${status}`);
    } else if (elementType === 'TERMOGRAFO') {
      const updated = containerPreparationService.updateThermographItem(
        thermographItems,
        elementId,
        { status: status as any, installationRecord: record }
      );
      handleUpdatePreparation({ thermographItems: updated }, `Termógrafo ${installationModalTarget.elementLabel}: ${status}`);
    }
    setInstallationModalTarget(null);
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

  // Dedicated Lateral Controls Panel (Right Column / Sticky on Desktop, Drawer on Mobile)
  const renderLateralControlPanel = () => {
    if (!interactive) return null;

    const isStandardFormat = selectedPos ? (
      (Math.abs(selectedPos.width - 1.00) < 0.05 && Math.abs(selectedPos.length - 1.20) < 0.05) ||
      (Math.abs(selectedPos.width - 1.20) < 0.05 && Math.abs(selectedPos.length - 1.00) < 0.05)
    ) : false;

    const isRemateFormat = selectedPos ? (
      (Math.abs(selectedPos.width - 0.90) < 0.05 && Math.abs(selectedPos.length - 1.00) < 0.05) ||
      (Math.abs(selectedPos.width - 1.00) < 0.05 && Math.abs(selectedPos.length - 0.90) < 0.05)
    ) : false;



    const selectedThermograph = selectedPrepElement?.type === 'TERMOGRAFO'
      ? thermographItems.find(t => t.id === selectedPrepElement.id) || null
      : null;

    return (
      <div
        id="stowage-lateral-control-panel"
        className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-2xl text-white space-y-4 select-none backdrop-blur-md"
      >
        {/* Panel Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/40 text-blue-400 flex items-center justify-center shrink-0">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-100 font-mono">
                Controles de Estiba
              </h4>
              <p className="text-[10px] text-slate-400">
                Panel Lateral Operacional
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsAdminModalOpen(true)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer border border-slate-700"
            title="Configuración Administrativa de Preparación"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Feedback notification if present */}
        {movementFeedback && (
          <div className="text-[11px] font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 shadow-xs animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{movementFeedback}</span>
          </div>
        )}

        {/* TAB SELECTOR: [ 1. PALLETS ] | [ 2. PREPARACIÓN ] */}
        <div className="grid grid-cols-2 gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800 font-mono text-xs">
          <button
            type="button"
            id="btn-tab-control-pallets"
            onClick={() => setActiveControlTab('pallets')}
            className={`py-1.5 px-2 rounded-lg font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeControlTab === 'pallets'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>1. Pallets</span>
            {selectedPos && (
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-pulse" />
            )}
          </button>

          <button
            type="button"
            id="btn-tab-control-preparacion"
            onClick={() => setActiveControlTab('preparacion')}
            className={`py-1.5 px-2 rounded-lg font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeControlTab === 'preparacion'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>2. Preparación</span>
            {selectedThermograph && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
            )}
          </button>
        </div>

        {/* TAB 1: PALLET CONTROLS */}
        {activeControlTab === 'pallets' && (
          <>
            {selectedPos ? (
              <>
                {/* GRUPO E: INFORMACIÓN DEL PALLET SELECCIONADO */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2 font-mono">
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-black text-white">
                        Pallet {selectedPos.positionCode}
                      </span>
                      {selectedPos.palletFolio && (
                        <span className="text-[10px] text-emerald-400 font-bold truncate max-w-[90px]">
                          #{selectedPos.palletFolio}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                        selectedPos.orientation === 'PUNTA'
                          ? 'bg-indigo-900/70 text-indigo-300 border border-indigo-500/40'
                          : 'bg-amber-900/70 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {selectedPos.orientation}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="bg-slate-900/90 rounded-lg p-1.5 border border-slate-800 text-center">
                      <span className="text-[9px] text-slate-400 uppercase block font-semibold">Ancho × Largo</span>
                      <strong className="text-cyan-300 text-xs">
                        {selectedPos.width.toFixed(2)}m × {selectedPos.length.toFixed(2)}m
                      </strong>
                    </div>
                    <div className="bg-slate-900/90 rounded-lg p-1.5 border border-slate-800 text-center">
                      <span className="text-[9px] text-slate-400 uppercase block font-semibold">Coord. (X, Y)</span>
                      <strong className="text-white text-xs">
                        X: {selectedPos.x.toFixed(2)}m • Y: {selectedPos.y.toFixed(2)}m
                      </strong>
                    </div>
                  </div>
                </div>

                {/* GRUPO A: MOVIMIENTO DEL PALLET */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 font-mono flex items-center gap-1.5">
                      <Move className="w-3 h-3 text-cyan-400" />
                      <span>A. Movimiento del Pallet</span>
                    </span>
                    <span className="text-[9px] text-slate-500 font-mono">Paso: {nudgeStep}m</span>
                  </div>

                  {/* D-PAD CENTRADO INDUSTRIAL */}
                  <div className="flex flex-col items-center justify-center p-2 bg-slate-950/60 rounded-xl border border-slate-800/80">
                    {/* ARRIBA */}
                    <button
                      id="btn-sidebar-move-up"
                      type="button"
                      onClick={() => handleNudge('UP')}
                      className="w-28 py-2 bg-slate-800 hover:bg-blue-600 active:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md active:scale-95 cursor-pointer border border-slate-700 hover:border-blue-400"
                      title="Mover hacia arriba (Frente Motor Reefer)"
                    >
                      <ArrowUp className="w-3.5 h-3.5 text-blue-300" />
                      <span>Arriba</span>
                    </button>

                    {/* FILA CENTRAL: IZQUIERDA | CENTRAR | DERECHA */}
                    <div className="flex items-center justify-center gap-2 my-1.5 w-full">
                      <button
                        id="btn-sidebar-move-left"
                        type="button"
                        onClick={() => handleNudge('LEFT')}
                        className="flex-1 py-2 bg-slate-800 hover:bg-blue-600 active:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 shadow-md active:scale-95 cursor-pointer border border-slate-700 hover:border-blue-400"
                        title="Mover a la izquierda"
                      >
                        <ArrowLeft className="w-3.5 h-3.5 text-blue-300" />
                        <span>Izq</span>
                      </button>

                      <button
                        id="btn-sidebar-move-center"
                        type="button"
                        onClick={handleCenter}
                        className="px-3 py-2 bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:from-blue-700 active:to-indigo-700 text-white rounded-xl text-xs font-black transition flex items-center justify-center gap-1 shadow-lg active:scale-95 cursor-pointer border border-blue-400/50"
                        title="Centrar pallet en la manga del contenedor"
                      >
                        <Move className="w-3.5 h-3.5 text-cyan-200" />
                        <span>Centrar</span>
                      </button>

                      <button
                        id="btn-sidebar-move-right"
                        type="button"
                        onClick={() => handleNudge('RIGHT')}
                        className="flex-1 py-2 bg-slate-800 hover:bg-blue-600 active:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 shadow-md active:scale-95 cursor-pointer border border-slate-700 hover:border-blue-400"
                        title="Mover a la derecha"
                      >
                        <span>Der</span>
                        <ArrowRight className="w-3.5 h-3.5 text-blue-300" />
                      </button>
                    </div>

                    {/* ABAJO */}
                    <button
                      id="btn-sidebar-move-down"
                      type="button"
                      onClick={() => handleNudge('DOWN')}
                      className="w-28 py-2 bg-slate-800 hover:bg-blue-600 active:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md active:scale-95 cursor-pointer border border-slate-700 hover:border-blue-400"
                      title="Mover hacia abajo (Puertas Traseras)"
                    >
                      <ArrowDown className="w-3.5 h-3.5 text-blue-300" />
                      <span>Abajo</span>
                    </button>

                    {/* SELECTOR DE PASO DE MOVIMIENTO */}
                    <div className="w-full mt-2.5 pt-2 border-t border-slate-800/80">
                      <span className="block text-[9px] uppercase font-bold text-slate-400 mb-1 text-center font-mono">
                        Paso de movimiento:
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { val: 0.05, label: '0.05 m' },
                          { val: 0.10, label: '0.10 m' },
                          { val: 0.50, label: '0.50 m' }
                        ].map(step => (
                          <button
                            key={step.val}
                            type="button"
                            onClick={() => setNudgeStep(step.val)}
                            className={`py-1 px-1 text-[10px] font-mono font-bold rounded-lg border transition cursor-pointer text-center ${
                              nudgeStep === step.val
                                ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-1 ring-blue-300'
                                : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                            }`}
                          >
                            {step.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* GRUPO B: POSICIONAMIENTO RÁPIDO */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 font-mono flex items-center gap-1.5">
                    <AlignLeft className="w-3 h-3 text-blue-400" />
                    <span>B. Posicionamiento Rápido</span>
                  </span>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      id="btn-sidebar-snap-left"
                      onClick={() => handleSnapToWall('LEFT')}
                      className="py-1.5 px-2 text-[10px] font-bold bg-slate-800 hover:bg-blue-600/80 border border-slate-700 text-slate-200 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 active:scale-95"
                      title="Pegar a pared izquierda (X: 0.00m)"
                    >
                      <AlignLeft className="w-3 h-3 text-cyan-300" />
                      <span>Pared Izq</span>
                    </button>

                    <button
                      type="button"
                      id="btn-sidebar-snap-right"
                      onClick={() => handleSnapToWall('RIGHT')}
                      className="py-1.5 px-2 text-[10px] font-bold bg-slate-800 hover:bg-blue-600/80 border border-slate-700 text-slate-200 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 active:scale-95"
                      title="Pegar a pared derecha"
                    >
                      <AlignRight className="w-3 h-3 text-cyan-300" />
                      <span>Pared Der</span>
                    </button>

                    <button
                      type="button"
                      id="btn-sidebar-snap-front"
                      onClick={() => handleSnapToWall('FRONT')}
                      className="py-1.5 px-2 text-[10px] font-bold bg-slate-800 hover:bg-cyan-600/80 border border-slate-700 text-slate-200 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 active:scale-95"
                      title="Pegar a frente motor reefer (Y: 0.06m)"
                    >
                      <ArrowUp className="w-3 h-3 text-cyan-300" />
                      <span>Frente Motor</span>
                    </button>

                    <button
                      type="button"
                      id="btn-sidebar-snap-rear"
                      onClick={() => handleSnapToWall('REAR')}
                      className="py-1.5 px-2 text-[10px] font-bold bg-slate-800 hover:bg-amber-600/80 border border-slate-700 text-slate-200 rounded-xl transition cursor-pointer flex items-center justify-center gap-1 active:scale-95"
                      title="Pegar a puertas traseras"
                    >
                      <ArrowDown className="w-3 h-3 text-amber-300" />
                      <span>Puertas Tras.</span>
                    </button>
                  </div>
                </div>

                {/* GRUPO C: ORIENTACIÓN */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 font-mono flex items-center gap-1.5">
                    <RotateCw className="w-3 h-3 text-indigo-400" />
                    <span>C. Orientación</span>
                  </span>

                  {onOrientationToggle && (
                    <button
                      type="button"
                      id="btn-sidebar-girar-orientacion"
                      onClick={() => {
                        onOrientationToggle(selectedPos.positionCode);
                        setRecentlyRotatedCode(selectedPos.positionCode);
                        setTimeout(() => setRecentlyRotatedCode(null), 700);
                      }}
                      className="w-full py-2.5 px-3 bg-linear-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 active:from-indigo-700 active:to-blue-700 text-white rounded-xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95 border border-indigo-400/40"
                      title="Girar orientación de pallet 90 grados"
                    >
                      <RotateCw className="w-4 h-4 text-indigo-200" />
                      <span>GIRAR PUNTA ↔ ESPEJO</span>
                    </button>
                  )}

                  <div className="p-2 bg-slate-950/60 rounded-xl border border-slate-800 text-[10px] font-mono flex items-center justify-between">
                    <span className="text-slate-400 font-semibold">Orientación Actual:</span>
                    <span className="font-bold text-cyan-300">
                      {selectedPos.orientation === 'PUNTA'
                        ? 'PUNTA: 1.00 m ancho × 1.20 m largo'
                        : 'ESPEJO: 1.20 m ancho × 1.00 m largo'}
                    </span>
                  </div>
                </div>

                {/* GRUPO D: FORMATO DE PALLET */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-300 font-mono flex items-center gap-1.5">
                    <LayoutGrid className="w-3 h-3 text-amber-400" />
                    <span>D. Formato de Pallet</span>
                  </span>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      id="btn-sidebar-formato-estandar"
                      onClick={() => handleFormatChange(1.00, 1.20)}
                      className={`py-2 px-2 text-[10px] font-mono font-bold rounded-xl border transition cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                        isStandardFormat
                          ? 'bg-blue-600 text-white border-blue-400 shadow-md ring-1 ring-blue-300'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                      title="Formato Estándar 1.00 x 1.20 m"
                    >
                      <span className="font-black">1.00 × 1.20 m</span>
                      <span className="text-[9px] opacity-80">(Estándar)</span>
                    </button>

                    <button
                      type="button"
                      id="btn-sidebar-formato-remate"
                      onClick={() => handleFormatChange(0.90, 1.00)}
                      className={`py-2 px-2 text-[10px] font-mono font-bold rounded-xl border transition cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                        isRemateFormat
                          ? 'bg-amber-600 text-white border-amber-400 shadow-md ring-1 ring-amber-300'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                      title="Formato Remate 0.90 x 1.00 m"
                    >
                      <span className="font-black">0.90 × 1.00 m</span>
                      <span className="text-[9px] opacity-80">(Remate)</span>
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 font-mono flex items-center justify-between">
                  <span>⌨️ Flechas ↑↓←→ para mover</span>
                  <span>Doble Clic = Girar</span>
                </div>
              </>
            ) : (
              <div className="p-5 bg-slate-950/70 rounded-xl border border-dashed border-slate-700/80 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto shadow-xs">
                  <Move className="w-6 h-6 animate-pulse" />
                </div>
                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                    Selecciona un Pallet
                  </h5>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Haz clic o toca cualquier pallet en el plano de estiba para activar los controles laterales de movimiento, orientación y formato.
                  </p>
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: ELEMENTOS DE PREPARACIÓN DEL CONTENEDOR */}
        {activeControlTab === 'preparacion' && (
          <div className="space-y-3">
            {/* Sub-Tabs: Cartón | Termógrafos */}
            <div className="grid grid-cols-2 gap-1 bg-slate-950/90 p-1 rounded-xl border border-slate-800 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setActivePrepSubTab('carton')}
                className={`py-1.5 px-1 rounded-lg font-bold transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  activePrepSubTab === 'carton'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <span>📦 Cartón</span>
                <span className="text-[9px] opacity-80">{floorCardboard.coveragePercent}%</span>
              </button>

              <button
                type="button"
                onClick={() => setActivePrepSubTab('termografos')}
                className={`py-1.5 px-1 rounded-lg font-bold transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  activePrepSubTab === 'termografos'
                    ? 'bg-cyan-700 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <span>🌡️ Termógrafos</span>
                <span className="text-[9px] opacity-80">({thermographItems.length})</span>
              </button>
            </div>

            {/* SUB-PANEL 2: CARTÓN DE PISO */}
            {activePrepSubTab === 'carton' && (
              <div className="space-y-3 font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Cartón de Piso T-Floor</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleCardboardRequired}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${
                      floorCardboard.required
                        ? 'bg-amber-600 text-white border-amber-400'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {floorCardboard.required ? 'Activo' : 'Inactivo'}
                  </button>
                </div>

                {floorCardboard.required ? (
                  <>
                    {/* Cobertura */}
                    <div className="space-y-1">
                      <span className="text-[9px] uppercase font-bold text-slate-400 block">
                        Tipo de Cobertura:
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['COMPLETA', 'PARCIAL', 'SECTORES'] as const).map(cov => (
                          <button
                            key={cov}
                            type="button"
                            onClick={() => handleUpdateCardboardCoverage(cov)}
                            className={`py-1.5 px-1 text-[10px] font-bold rounded-lg border transition cursor-pointer ${
                              floorCardboard.coverage === cov
                                ? 'bg-amber-600 text-white border-amber-400 shadow-xs'
                                : 'bg-slate-950 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                          >
                            {cov === 'COMPLETA' ? 'Completa' : cov === 'PARCIAL' ? 'Parcial' : 'Sectores'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Superficie Metrics */}
                    <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400 text-[10px]">Superficie Cubierta:</span>
                        <strong className="text-amber-300">
                          {cardboardSurfaceM2.toFixed(2)} m²
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 text-[10px]">Porcentaje del Piso:</span>
                        <strong className="text-emerald-400">
                          {cardboardCoveragePct}%
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 text-[10px]">Material:</span>
                        <span className="text-[10px] text-slate-300 truncate max-w-[130px]">
                          {floorCardboard.materialType}
                        </span>
                      </div>
                    </div>

                    {/* Sectors toggles if SECTORES */}
                    {floorCardboard.coverage === 'SECTORES' && (
                      <div className="space-y-1.5 p-2 bg-slate-950 rounded-xl border border-slate-800">
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">
                          Sectores Habilitados:
                        </span>
                        {floorCardboard.sectors.map(sec => (
                          <label
                            key={sec.id}
                            className="flex items-center justify-between text-[10px] p-1.5 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer hover:bg-slate-800"
                          >
                            <span className="text-slate-300">{sec.name}</span>
                            <input
                              type="checkbox"
                              checked={sec.covered}
                              onChange={() => handleToggleCardboardSector(sec.id)}
                              className="rounded text-amber-600 focus:ring-amber-500"
                            />
                          </label>
                        ))}
                      </div>
                    )}

                    {/* Status & Record Button */}
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenInstallationModal(
                          'CARTON',
                          'floor-cardboard',
                          'Cartón de Piso T-Floor',
                          floorCardboard.status,
                          floorCardboard.installationRecord
                        )
                      }
                      className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                    >
                      <PackageCheck className="w-4 h-4" />
                      <span>Registrar Verificación: {floorCardboard.status}</span>
                    </button>
                  </>
                ) : (
                  <div className="p-4 bg-slate-950 rounded-xl border border-dashed border-slate-800 text-center text-[10px] text-slate-500">
                    El cartón de piso está deshabilitado para esta unidad.
                  </div>
                )}
              </div>
            )}

            {/* SUB-PANEL 3: TERMÓGRAFOS */}
            {activePrepSubTab === 'termografos' && (
              <div className="space-y-3 font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5" />
                    <span>Termógrafos Reefer</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleAddThermograph('SENSITECH')}
                      className="px-2 py-1 bg-cyan-700 hover:bg-cyan-600 text-white rounded-lg text-[9px] font-bold flex items-center gap-1 transition cursor-pointer"
                      title="Agregar Sensitech Digital (Punta)"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Sensitech</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddThermograph('CONVENCIONAL')}
                      className="px-2 py-1 bg-purple-700 hover:bg-purple-600 text-white rounded-lg text-[9px] font-bold flex items-center gap-1 transition cursor-pointer"
                      title="Agregar Termógrafo Convencional (Espejo)"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Convenc.</span>
                    </button>
                  </div>
                </div>

                {/* List of current thermographs */}
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {thermographItems.map(tg => {
                    const isSelected = selectedPrepElement?.type === 'TERMOGRAFO' && selectedPrepElement.id === tg.id;
                    const isSensitech = tg.kind === 'SENSITECH';
                    return (
                      <div
                        key={tg.id}
                        onClick={() => setSelectedPrepElement({ type: 'TERMOGRAFO', id: tg.id })}
                        className={`p-2 rounded-xl border transition cursor-pointer flex items-center justify-between text-xs ${
                          isSelected
                            ? isSensitech
                              ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 ring-2 ring-cyan-400'
                              : 'bg-purple-950/90 border-purple-400 text-purple-200 ring-2 ring-purple-400'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isSensitech ? 'bg-cyan-400' : 'bg-purple-400'
                            }`}
                          />
                          <div>
                            <span className="font-black block text-[11px]">{tg.code}</span>
                            <span className="text-[9px] text-slate-400">{tg.locationZone}</span>
                          </div>
                        </div>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                            tg.status === 'INSTALADO'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                              : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                          }`}
                        >
                          {tg.status}
                        </span>
                      </div>
                    );
                  })}
                  {thermographItems.length === 0 && (
                    <div className="text-center p-3 text-slate-500 text-[10px] border border-dashed border-slate-800 rounded-xl">
                      No hay termógrafos configurados
                    </div>
                  )}
                </div>

                {/* Selected Thermograph Inspector */}
                {selectedThermograph ? (
                  <div className="p-3 bg-slate-950 border border-cyan-500/40 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                      <div>
                        <strong className="text-cyan-300 text-xs block">
                          {selectedThermograph.code}
                        </strong>
                        <span className="text-[9px] text-slate-400">
                          {selectedThermograph.kind} • #{selectedThermograph.serialNumber}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenInstallationModal(
                            'TERMOGRAFO',
                            selectedThermograph.id,
                            `Termógrafo ${selectedThermograph.code}`,
                            selectedThermograph.status,
                            selectedThermograph.installationRecord
                          )
                        }
                        className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 hover:bg-cyan-500/30 transition cursor-pointer flex items-center gap-1"
                      >
                        <PackageCheck className="w-3 h-3 text-cyan-400" />
                        <span>{selectedThermograph.status}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => handlePresetThermograph(selectedThermograph.id, 'PUNTA_MOTOR')}
                        className="py-1 px-2 rounded bg-slate-900 hover:bg-cyan-900/60 border border-slate-800 text-cyan-300 font-bold transition cursor-pointer"
                      >
                        Frente Motor (Punta)
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePresetThermograph(selectedThermograph.id, 'PUERTAS_TRASERA')}
                        className="py-1 px-2 rounded bg-slate-900 hover:bg-purple-900/60 border border-slate-800 text-purple-300 font-bold transition cursor-pointer"
                      >
                        Puertas (Espejo)
                      </button>
                    </div>

                    {/* D-Pad for Thermograph */}
                    <div className="space-y-1 pt-1">
                      <span className="text-[9px] uppercase font-bold text-slate-400 text-center block">
                        Mover Termógrafo con D-Pad ({nudgeStep}m)
                      </span>
                      <div className="flex flex-col items-center justify-center p-1.5 bg-slate-900/60 rounded-xl border border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleNudge('UP')}
                          className="w-24 py-1.5 bg-slate-800 hover:bg-cyan-600 text-white rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <div className="flex items-center justify-center gap-2 my-1 w-full">
                          <button
                            type="button"
                            onClick={() => handleNudge('LEFT')}
                            className="flex-1 py-1.5 bg-slate-800 hover:bg-cyan-600 text-white rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={handleCenter}
                            className="px-2.5 py-1.5 bg-cyan-700 hover:bg-cyan-600 text-white rounded-lg text-[10px] font-bold transition cursor-pointer"
                          >
                            Centrar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNudge('RIGHT')}
                            className="flex-1 py-1.5 bg-slate-800 hover:bg-cyan-600 text-white rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleNudge('DOWN')}
                          className="w-24 py-1.5 bg-slate-800 hover:bg-cyan-600 text-white rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                      <span className="text-[10px] text-slate-400">
                        X: {selectedThermograph.x}m • Y: {selectedThermograph.y}m
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteThermograph(selectedThermograph.id)}
                        className="p-1.5 bg-rose-950/80 hover:bg-rose-900 text-rose-300 rounded-lg border border-rose-800/80 cursor-pointer"
                        title="Eliminar termógrafo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 italic text-center">
                    Selecciona un termógrafo para moverlo o registrar su folio.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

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
          className="bg-white rounded-2xl border border-[#DCE4ED] p-4 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4ED] pb-3">
            {/* Container Specs & Title */}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-black text-sm sm:text-base text-[#172B3A] tracking-tight break-words">
                  {plan.name || 'Plano de Estiba'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#EBF3FC] text-[#1765D1] border border-[#1765D1]/30 break-words">
                  {plan.containerType} ({usableLength}m × {usableWidth}m)
                </span>
                {plan.cartonPisoPresente && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#FFF7ED] text-[#D88722] border border-[#D88722]/30">
                    Cartón de Piso
                  </span>
                )}
              </div>
              <div className="text-xs text-[#526577] mt-1 flex flex-wrap items-center gap-2">
                <span>Contenedor: <strong className="text-[#172B3A]">{dispatch?.contenedor || plan.containerNumber || 'S/N'}</strong></span>
                <span>•</span>
                <span>Tolerancia de estiba: {(stowageTolerance * 100).toFixed(1)} cm (Gap = 0 permitido)</span>
              </div>
            </div>

            {/* Total Pallets en Plano de Estiba */}
            <div className="flex items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#DCE4ED] text-[#172B3A] text-xs font-mono font-bold">
                Capacidad: <strong className="text-[#1765D1] ml-1">{positions.length} Pallets</strong>
              </span>
            </div>
          </div>

          {/* Operational Status Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EBF8F2] text-[#218653] border border-[#218653]/30 font-medium">
                <span className="w-2 h-2 rounded-full bg-[#218653]" />
                <span>Pallets cargados:</span> <strong className="font-mono text-[#218653] font-bold">{stats.cargadas}</strong> / {stats.total}
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EBF3FC] text-[#1765D1] border border-[#1765D1]/30 font-medium">
                <span className="w-2 h-2 rounded-full bg-[#1765D1]" />
                <span>Pallets asignados:</span> <strong className="font-mono text-[#1765D1] font-bold">{stats.asignadas}</strong>
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F8FAFC] text-[#526577] border border-[#DCE4ED] font-medium">
                <span className="w-2 h-2 rounded-full bg-[#526577]" />
                <span>Espacios vacíos:</span> <strong className="font-mono text-[#172B3A] font-bold">{stats.vacias}</strong>
              </span>
              {stats.conAlerta > 0 && (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FDF2F2] text-[#C94343] font-bold border border-[#C94343]/30 animate-pulse">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#C94343]" />
                  <span>Alertas:</span> <strong className="font-mono">{stats.conAlerta}</strong>
                </span>
              )}
            </div>

            {/* Physical Warning Alerts */}
            {physicalIssues.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {overlappingCodes.size > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FDF2F2] text-[#C94343] font-mono text-[11px] font-bold border border-[#C94343]/30">
                    <AlertTriangle className="w-3 h-3 text-[#C94343]" />
                    ⚠️ PALLETS SUPERPUESTOS ({overlappingCodes.size})
                  </span>
                )}
                {outOfBoundsCodes.size > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FFF7ED] text-[#D88722] font-mono text-[11px] font-bold border border-[#D88722]/30">
                    <AlertCircle className="w-3 h-3 text-[#D88722]" />
                    ⚠️ FUERA DE ÁREA ÚTIL ({outOfBoundsCodes.size})
                  </span>
                )}
                {restrictedZoneCodes.size > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F5F3FF] text-[#7C3AED] font-mono text-[11px] font-bold border border-[#7C3AED]/30">
                    <AlertCircle className="w-3 h-3 text-[#7C3AED]" />
                    ⚠️ EN ZONA NO UTILIZABLE
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONTAINER PREPARATION REAL-TIME SUMMARY METRICS & REQUIREMENTS ALERTS */}
      <ContainerPreparationSummaryBar
        summary={prepSummary}
        onConfigure={() => setIsAdminModalOpen(true)}
        className="w-full"
      />

      {/* 2. MAIN 2-COLUMN OPERATIONAL INTERFACE (65% PLANO / LATERAL CONTROLS PANEL) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full items-start">
        {/* COLUMNA IZQUIERDA: PLANO DE ESTIBA (~65% DEL ESPACIO HORIZONTAL / 8 COLS) */}
        <div className="lg:col-span-8 flex flex-col items-center w-full min-w-0">
          
          {/* BARRA DE HERRAMIENTAS Y ESCALA DEL PLANO */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-2xs font-mono text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800 uppercase tracking-tight flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#004DB3]" />
                <span>Visor Reefer 40&apos; HR</span>
              </span>
              <span className="text-[10px] text-slate-500 hidden sm:inline">
                ({usableLength}m × {usableWidth}m utilizables)
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                id="btn-stowage-fit-screen"
                onClick={handleFitToScreen}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition cursor-pointer flex items-center gap-1 ${
                  zoomScale === 70
                    ? 'bg-[#004DB3] text-white border-[#004DB3] shadow-xs'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
                title="Ajustar plano al espacio vertical disponible (-30% para encajar en pantalla)"
              >
                <Minimize2 className="w-3 h-3" />
                <span>Ajustar al espacio</span>
              </button>

              <button
                type="button"
                id="btn-stowage-center-canvas"
                onClick={handleCenterCanvas}
                className="px-2.5 py-1 rounded-lg font-bold text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer flex items-center gap-1"
                title="Centrar plano en la pantalla"
              >
                <Move className="w-3 h-3 text-[#004DB3]" />
                <span>Centrar</span>
              </button>

              {/* Selector de escala de reducción (entre 25% y 35% de reducción) */}
              <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden ml-1">
                <button
                  type="button"
                  onClick={() => setZoomScale(70)}
                  className={`px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                    zoomScale === 70 ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  title="Reducción óptima (70% - recomendado)"
                >
                  70%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(85)}
                  className={`px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                    zoomScale === 85 ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  title="Escala media (85%)"
                >
                  85%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale(100)}
                  className={`px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                    zoomScale === 100 ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  title="Escala completa 100%"
                >
                  100%
                </button>
              </div>
            </div>
          </div>

          {/* 6-LAYER GRAPHIC VISIBILITY CONTROL BAR */}
          <div className="w-full flex flex-wrap items-center justify-between gap-1.5 mb-3 p-2 bg-white border border-[#DCE4ED] rounded-xl text-xs font-mono text-[#172B3A] shadow-xs">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#526577]">
              <Layers className="w-3.5 h-3.5 text-[#1765D1]" />
              <span className="hidden sm:inline">CAPAS DEL PLANO:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => toggleLayer('container')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer ${
                  layerVisibility.container
                    ? 'bg-[#EBF3FC] text-[#1765D1] border border-[#1765D1]/30 shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#526577] border border-[#DCE4ED] opacity-60'
                }`}
                title="Capa 1: Estructura del Contenedor (Paredes, T-Floor, Motor, Puertas)"
              >
                {layerVisibility.container ? <Eye className="w-3 h-3 text-[#1765D1]" /> : <EyeOff className="w-3 h-3" />}
                <span>Contenedor</span>
              </button>
              <button
                type="button"
                onClick={() => toggleLayer('floorCardboard')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer ${
                  layerVisibility.floorCardboard
                    ? 'bg-[#FFF7ED] text-[#D88722] border border-[#D88722]/30 shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#526577] border border-[#DCE4ED] opacity-60'
                }`}
                title="Capa 2: Cartón de Piso T-Floor (debajo de pallets)"
              >
                {layerVisibility.floorCardboard ? <Eye className="w-3 h-3 text-[#D88722]" /> : <EyeOff className="w-3 h-3" />}
                <span>Cartón</span>
              </button>
              <button
                type="button"
                onClick={() => toggleLayer('pallets')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer ${
                  layerVisibility.pallets
                    ? 'bg-[#EBF3FC] text-[#1765D1] border border-[#1765D1]/30 shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#526577] border border-[#DCE4ED] opacity-60'
                }`}
                title="Capa 3: Pallets de fruta"
              >
                {layerVisibility.pallets ? <Eye className="w-3 h-3 text-[#1765D1]" /> : <EyeOff className="w-3 h-3" />}
                <span>Pallets</span>
              </button>

              <button
                type="button"
                onClick={() => toggleLayer('thermographs')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer ${
                  layerVisibility.thermographs
                    ? 'bg-[#EBF3FC] text-[#19A9D5] border border-[#19A9D5]/30 shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#526577] border border-[#DCE4ED] opacity-60'
                }`}
                title="Capa 5: Termógrafos Sensitech y Convencionales"
              >
                {layerVisibility.thermographs ? <Eye className="w-3 h-3 text-[#19A9D5]" /> : <EyeOff className="w-3 h-3" />}
                <span>Termógrafos</span>
              </button>
              <button
                type="button"
                onClick={() => toggleLayer('referenceGuides')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer ${
                  layerVisibility.referenceGuides
                    ? 'bg-[#F3F6FA] text-[#172B3A] border border-[#DCE4ED] shadow-2xs'
                    : 'bg-[#F8FAFC] text-[#526577] border border-[#DCE4ED] opacity-60'
                }`}
                title="Capa 6: Referencias métricas y guías"
              >
                {layerVisibility.referenceGuides ? <Eye className="w-3 h-3 text-[#526577]" /> : <EyeOff className="w-3 h-3" />}
                <span>Referencias</span>
              </button>
            </div>
          </div>

          {/* CONTENEDOR VISUAL CON TAMAÑO REDUCIDO ENTRE 25% Y 35% */}
          <div
            ref={canvasContainerRef}
            className={`w-full flex flex-col items-center transition-all duration-200 ${
              zoomScale === 70
                ? 'max-w-[310px]'
                : zoomScale === 85
                  ? 'max-w-[370px]'
                  : 'max-w-[460px]'
            }`}
          >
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
              {showRuler && layerVisibility.referenceGuides && (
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
                  floorCardboard.required && layerVisibility.floorCardboard
                    ? 'bg-amber-50/60'
                    : 'bg-slate-100'
                }`}
                style={{
                  aspectRatio: containerAspectRatio,
                  minHeight: isCompact ? '480px' : '720px'
                }}
              >
                {/* Aluminum T-Bar Ribs Visual Background */}
                {layerVisibility.container && (
                  <div
                    className="absolute inset-0 pointer-events-none opacity-10"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #000 0px, #000 1px, transparent 1px, transparent 12px)'
                    }}
                  />
                )}

                {/* CAPA 2: CARTÓN DE PISO (DEBAJO DE LOS PALLETS) */}
                {layerVisibility.floorCardboard && floorCardboard.required && (
                  <>
                    {floorCardboard.coverage === 'COMPLETA' && (
                      <div
                        onClick={() => {
                          setSelectedPrepElement({ type: 'CARTON', id: 'floor-cardboard' });
                          setActiveControlTab('preparacion');
                          setActivePrepSubTab('carton');
                        }}
                        className={`absolute inset-0 z-5 border-2 border-dashed border-amber-600/70 transition cursor-pointer flex flex-col items-center justify-center select-none ${
                          selectedPrepElement?.type === 'CARTON' ? 'ring-3 ring-amber-400' : ''
                        }`}
                        style={{
                          backgroundColor: '#fef3c7',
                          backgroundImage:
                            'repeating-linear-gradient(45deg, rgba(245, 158, 11, 0.12) 0px, rgba(245, 158, 11, 0.12) 8px, rgba(251, 191, 36, 0.18) 8px, rgba(251, 191, 36, 0.18) 16px)'
                        }}
                        title={`Cartón de Piso Completo (${cardboardSurfaceM2.toFixed(1)} m² - 100% piso)`}
                      >
                        <span className="font-mono font-black text-xs sm:text-sm text-amber-900/60 tracking-widest uppercase rotate-[-45deg] pointer-events-none">
                          Cartón de Piso T-Floor (100%)
                        </span>
                      </div>
                    )}

                    {floorCardboard.coverage === 'PARCIAL' && (
                      <div
                        onClick={() => {
                          setSelectedPrepElement({ type: 'CARTON', id: 'floor-cardboard' });
                          setActiveControlTab('preparacion');
                          setActivePrepSubTab('carton');
                        }}
                        className={`absolute left-0 right-0 z-5 border-2 border-dashed border-amber-600/70 transition cursor-pointer flex items-center justify-center select-none ${
                          selectedPrepElement?.type === 'CARTON' ? 'ring-3 ring-amber-400' : ''
                        }`}
                        style={{
                          top: `${(floorCardboard.startY / usableLength) * 100}%`,
                          height: `${((floorCardboard.endY - floorCardboard.startY) / usableLength) * 100}%`,
                          backgroundColor: '#fef3c7',
                          backgroundImage:
                            'repeating-linear-gradient(45deg, rgba(245, 158, 11, 0.12) 0px, rgba(245, 158, 11, 0.12) 8px, rgba(251, 191, 36, 0.18) 8px, rgba(251, 191, 36, 0.18) 16px)'
                        }}
                        title={`Cartón de Piso Parcial (${floorCardboard.startY}m a ${floorCardboard.endY}m)`}
                      >
                        <span className="font-mono font-black text-xs text-amber-900/60 tracking-widest uppercase">
                          Cartón Parcial ({cardboardSurfaceM2.toFixed(1)} m²)
                        </span>
                      </div>
                    )}

                    {floorCardboard.coverage === 'SECTORES' &&
                      floorCardboard.sectors.map(sec => {
                        if (!sec.covered) return null;
                        const topPct = (sec.startY / usableLength) * 100;
                        const heightPct = ((sec.endY - sec.startY) / usableLength) * 100;
                        return (
                          <div
                            key={sec.id}
                            onClick={() => {
                              setSelectedPrepElement({ type: 'CARTON', id: 'floor-cardboard' });
                              setActiveControlTab('preparacion');
                              setActivePrepSubTab('carton');
                            }}
                            className="absolute left-0 right-0 z-5 border border-dashed border-amber-600/70 cursor-pointer flex items-center justify-center p-1"
                            style={{
                              top: `${topPct}%`,
                              height: `${heightPct}%`,
                              backgroundColor: '#fef3c7',
                              backgroundImage:
                                'repeating-linear-gradient(45deg, rgba(245, 158, 11, 0.1) 0px, rgba(245, 158, 11, 0.1) 8px, rgba(251, 191, 36, 0.15) 8px, rgba(251, 191, 36, 0.15) 16px)'
                            }}
                            title={`Sector de Cartón: ${sec.name}`}
                          >
                            <span className="text-[9px] font-mono font-bold text-amber-900/70 uppercase">
                              {sec.name}
                            </span>
                          </div>
                        );
                      })}
                  </>
                )}

                {/* Render Restricted Zones */}
                {layerVisibility.referenceGuides &&
                  restrictedZones.map(zone => {
                    if (!zone.active) return null;
                    const leftPct = (zone.x / usableWidth) * 100;
                    const topPct = (zone.y / usableLength) * 100;
                    const widthPct = (zone.width / usableWidth) * 100;
                    const heightPct = (zone.length / usableLength) * 100;

                    return (
                      <div
                        key={zone.id}
                        className="absolute border border-dashed border-rose-400 bg-rose-100/40 text-rose-800 text-[8px] font-mono flex items-center justify-center text-center p-0.5 z-6 pointer-events-none"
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
                {layerVisibility.referenceGuides &&
                  (externalSnapGuides || internalSnapGuides).map((g, idx) => {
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
              {layerVisibility.pallets && positions.map(pos => {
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



              {/* CAPA 5: TERMÓGRAFOS SENSITECH & CONVENCIONAL */}
              {layerVisibility.thermographs &&
                thermographItems.map(tg => {
                  const isSelected = selectedPrepElement?.type === 'TERMOGRAFO' && selectedPrepElement.id === tg.id;
                  const isDraggingThis = draggingPrepItem?.id === tg.id;
                  const currentX = isDraggingThis && draggingPrepItem ? draggingPrepItem.currentX : tg.x;
                  const currentY = isDraggingThis && draggingPrepItem ? draggingPrepItem.currentY : tg.y;

                  const leftPct = (currentX / usableWidth) * 100;
                  const topPct = (currentY / usableLength) * 100;
                  const isSensitech = tg.kind === 'SENSITECH';

                  return (
                    <div
                      key={tg.id}
                      onMouseDown={e => {
                        if (interactive) {
                          e.stopPropagation();
                          setSelectedPrepElement({ type: 'TERMOGRAFO', id: tg.id });
                          setActiveControlTab('preparacion');
                          setActivePrepSubTab('termografos');
                          prepDragSessionRef.current = {
                            type: 'TERMOGRAFO',
                            id: tg.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            initialX: tg.x,
                            initialY: tg.y,
                            itemWidth: 0.30,
                            itemLength: 0.30,
                            hasMoved: false
                          };
                          setDraggingPrepItem({ type: 'TERMOGRAFO', id: tg.id, currentX: tg.x, currentY: tg.y });
                        }
                      }}
                      onTouchStart={e => {
                        if (interactive && e.touches[0]) {
                          e.stopPropagation();
                          setSelectedPrepElement({ type: 'TERMOGRAFO', id: tg.id });
                          setActiveControlTab('preparacion');
                          setActivePrepSubTab('termografos');
                          prepDragSessionRef.current = {
                            type: 'TERMOGRAFO',
                            id: tg.id,
                            startX: e.touches[0].clientX,
                            startY: e.touches[0].clientY,
                            initialX: tg.x,
                            initialY: tg.y,
                            itemWidth: 0.30,
                            itemLength: 0.30,
                            hasMoved: false
                          };
                          setDraggingPrepItem({ type: 'TERMOGRAFO', id: tg.id, currentX: tg.x, currentY: tg.y });
                        }
                      }}
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedPrepElement({ type: 'TERMOGRAFO', id: tg.id });
                        setActiveControlTab('preparacion');
                        setActivePrepSubTab('termografos');
                      }}
                      className={`absolute z-35 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 cursor-pointer transition select-none ${
                        isSelected ? 'scale-110 z-38 ring-2 ring-white rounded-lg p-0.5' : 'hover:scale-105'
                      }`}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`
                      }}
                      title={`Termógrafo ${tg.code} (${tg.kind}) | Zona: ${tg.locationZone} | Arrastre para reubicar`}
                    >
                      {/* Pin Icon */}
                      <div
                        className={`w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow-lg text-white font-bold text-[9px] ${
                          isSensitech ? 'bg-cyan-600 animate-pulse' : 'bg-purple-600'
                        }`}
                      >
                        {isSensitech ? <Radio className="w-3.5 h-3.5 text-cyan-100" /> : <Thermometer className="w-3.5 h-3.5 text-purple-100" />}
                      </div>

                      {/* Pin Badge */}
                      <div
                        className={`px-1.5 py-0.5 rounded-md border text-[8px] font-mono font-black shadow-md whitespace-nowrap flex items-center gap-1 ${
                          isSensitech
                            ? 'bg-slate-950/95 text-cyan-300 border-cyan-400'
                            : 'bg-slate-950/95 text-purple-300 border-purple-400'
                        }`}
                      >
                        <span>{tg.code}</span>
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            tg.status === 'INSTALADO' ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                        />
                      </div>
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
              <span>SELLADO SEGURIDAD</span>
            </div>
          </div>
        </div>

        {/* Physical Validation Issues (if present) */}
        {physicalIssues.length > 0 && (
          <div className="w-full mt-3 space-y-1.5">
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

        {/* Collapsible Operational Guide (default closed, header 'GUÍA DE ESTIBA ⓘ') */}
        {showLegend && !isPrint && (
          <div className="w-full mt-4">
            <StowageLegend defaultOpen={false} />
          </div>
        )}
      </div>

      {/* COLUMNA DERECHA: PANEL LATERAL DE CONTROLES (STICKY / FIJO 300px - 340px) */}
      <div className="hidden lg:block lg:col-span-4 lg:sticky lg:top-4 self-start w-full">
        {renderLateralControlPanel()}
      </div>
    </div>

    {/* BOTÓN FLOTANTE Y PANEL DESLIZABLE PARA DISPOSITIVOS MÓVILES */}
    {interactive && (
      <>
        <button
          type="button"
          id="btn-mobile-open-stowage-controls"
          onClick={() => setIsMobileControlsOpen(true)}
          className="lg:hidden fixed bottom-6 right-6 z-40 px-4 py-3 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-2xl shadow-2xl flex items-center gap-2 font-bold text-xs uppercase tracking-wider border-2 border-white/40 active:scale-95 cursor-pointer backdrop-blur-md"
        >
          <Move className="w-4 h-4 text-cyan-300" />
          <span>🎮 Controles</span>
          {selectedPositionCode && (
            <span className="bg-white text-[#004DB3] px-2 py-0.5 rounded-full text-[10px] font-mono font-black">
              {selectedPositionCode}
            </span>
          )}
        </button>

        {isMobileControlsOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in">
            <div className="w-full max-w-md bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-700 p-4 max-h-[85vh] overflow-y-auto space-y-3 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <Move className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-white font-mono">
                    Controles de Estiba (Móvil)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileControlsOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {renderLateralControlPanel()}
            </div>
          </div>
        )}
      </>
    )}

      {/* 3. REPORT / PRINT TABLES FOR PREPARATION & PALLETS */}
      {(viewMode === 'reporte' || isPrint) && (
        <div className="w-full mt-6 space-y-5 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 text-slate-800 font-mono text-xs shadow-xs">
          <div className="border-b border-slate-200 pb-2">
            <h3 className="text-sm font-black text-slate-900 uppercase">
              INFORME DE ESTIBA Y PREPARACIÓN DEL CONTENEDOR
            </h3>
            <p className="text-[11px] text-slate-500">
              Despacho: {dispatch?.id || 'S/N'} • Contenedor: {dispatch?.contenedor || plan.containerNumber || 'S/N'} • Generado: {new Date().toLocaleString()}
            </p>
          </div>

          {/* TABLA 1: PALLETS */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-slate-900 uppercase flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5 text-blue-600" />
              <span>1. Posiciones y Pallets de Fruta ({positions.length})</span>
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="p-2">Pos</th>
                    <th className="p-2">Folio Pallet</th>
                    <th className="p-2">Orientación</th>
                    <th className="p-2">Medidas (m)</th>
                    <th className="p-2">Coord (X, Y)</th>
                    <th className="p-2">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {positions.map(p => (
                    <tr key={p.id}>
                      <td className="p-2 font-bold text-slate-900">{p.positionCode}</td>
                      <td className="p-2 text-emerald-700 font-bold">{p.palletFolio || 'Vacía'}</td>
                      <td className="p-2">{p.orientation}</td>
                      <td className="p-2">{p.width} × {p.length}m</td>
                      <td className="p-2">X:{p.x}m • Y:{p.y}m</td>
                      <td className="p-2">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>



          {/* TABLA 3: CARTÓN DE PISO */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-slate-900 uppercase flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-800" />
              <span>3. Cartón de Piso Aislante T-Floor</span>
            </h4>
            <div className="p-3 rounded-xl border border-slate-200 bg-amber-50/40 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
              <div>
                <span className="text-slate-500 block text-[10px]">Requerido:</span>
                <strong>{floorCardboard.required ? 'SÍ' : 'NO'}</strong>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Cobertura:</span>
                <strong>{floorCardboard.coverage} ({cardboardCoveragePct}%)</strong>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Superficie:</span>
                <strong>{cardboardSurfaceM2.toFixed(2)} m²</strong>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Estado Verificación:</span>
                <strong className={floorCardboard.status === 'INSTALADO' ? 'text-emerald-700' : 'text-amber-700'}>
                  {floorCardboard.status}
                </strong>
              </div>
            </div>
          </div>

          {/* TABLA 4: TERMÓGRAFOS */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-slate-900 uppercase flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-cyan-600" />
              <span>4. Posicionamiento de Termógrafos ({thermographItems.length})</span>
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="p-2">Código</th>
                    <th className="p-2">Tipo</th>
                    <th className="p-2">N° Serie</th>
                    <th className="p-2">Zona Instalada</th>
                    <th className="p-2">Coord (X, Y)</th>
                    <th className="p-2">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {thermographItems.map(tg => (
                    <tr key={tg.id}>
                      <td className="p-2 font-bold text-cyan-800">{tg.code}</td>
                      <td className="p-2 font-semibold">{tg.kind}</td>
                      <td className="p-2 text-slate-600">{tg.serialNumber || 'S/N'}</td>
                      <td className="p-2">{tg.locationZone}</td>
                      <td className="p-2">X:{tg.x}m • Y:{tg.y}m</td>
                      <td className="p-2 font-bold">{tg.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE REGISTRO DE INSTALACIÓN FÍSICA */}
      {installationModalTarget && (
        <InstallationRecordModal
          isOpen={Boolean(installationModalTarget)}
          onClose={() => setInstallationModalTarget(null)}
          title={`Validación física de ${installationModalTarget.elementLabel}`}
          itemCode={installationModalTarget.elementLabel}
          itemType={installationModalTarget.elementType}
          itemLocation={`Contenedor Reefer • ${installationModalTarget.elementLabel}`}
          currentStatus={installationModalTarget.currentStatus}
          currentRecord={installationModalTarget.currentRecord}
          onSave={handleSaveInstallationRecord}
        />
      )}

      {/* MODAL DE CONFIGURACIÓN ADMINISTRATIVA DE PREPARACIÓN */}
      <ContainerPreparationModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onSaveConfig={newCfg => {
          setIsAdminModalOpen(false);
          setMovementFeedback('Configuración administrativa guardada con éxito');
          setTimeout(() => setMovementFeedback(null), 3000);
        }}
      />
    </div>
  );
};
