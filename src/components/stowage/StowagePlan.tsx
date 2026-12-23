import React, { useState, useMemo } from 'react';
import {
  Dispatch,
  StowagePlan as IStowagePlan,
  StowagePosition as IStowagePosition,
  PalletRecord,
  StowageOrientation
} from '../../types';
import { stowageService } from '../../services/stowageService';
import { stowageConfigService } from '../../services/stowageConfigService';
import { StowagePosition } from './StowagePosition';
import { StowageLegend } from './StowageLegend';
import { StowagePalletDetail } from './StowagePalletDetail';
import { StowageEditor } from './StowageEditor';
import {
  Settings,
  ShieldCheck,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Fan,
  Maximize2,
  Minimize2,
  Layers,
  Sparkles,
  Download,
  Info,
  Lock,
  DoorClosed,
  RotateCcw,
  Columns,
  Link2
} from 'lucide-react';

interface StowagePlanProps {
  dispatch: Dispatch;
  onUpdateDispatch?: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  canEdit?: boolean;
  compact?: boolean;
  onExpandFullScreen?: () => void;
}

export const StowagePlan: React.FC<StowagePlanProps> = ({
  dispatch,
  onUpdateDispatch,
  canEdit = true,
  compact = false,
  onExpandFullScreen
}) => {
  // Plan state: Use existing plan or generate default
  const plan: IStowagePlan = useMemo(() => {
    if (dispatch.stowagePlan) {
      return dispatch.stowagePlan;
    }
    return stowageService.createDefaultStowagePlan(dispatch);
  }, [dispatch]);

  const [selectedPosCode, setSelectedPosCode] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [showLegend, setShowLegend] = useState<boolean>(!compact);

  const pallets = dispatch.pallets || [];

  // Group positions into rows
  const rowNumbers = useMemo(() => {
    const rows = new Set<number>();
    plan.positions.forEach(p => {
      if (p.row !== undefined) rows.add(p.row);
    });
    return Array.from(rows).sort((a, b) => a - b);
  }, [plan.positions]);

  const stats = useMemo(() => {
    return stowageService.getStowageStats(plan, dispatch);
  }, [plan, dispatch]);

  const validation = useMemo(() => {
    return stowageService.validateStowagePlan(plan, dispatch);
  }, [plan, dispatch]);

  const selectedPosition = useMemo(() => {
    if (!selectedPosCode) return null;
    return plan.positions.find(p => p.positionCode === selectedPosCode) || null;
  }, [plan.positions, selectedPosCode]);

  const selectedPallet = useMemo(() => {
    if (!selectedPosition) return undefined;
    return pallets.find(
      p => p.id === selectedPosition.palletId || (p.folio && p.folio === selectedPosition.palletFolio)
    );
  }, [selectedPosition, pallets]);

  // Handler to persist plan changes to dispatch
  const handleSavePlan = (updatedPlan: IStowagePlan, actionDesc?: string) => {
    if (!onUpdateDispatch) return;
    onUpdateDispatch(
      { stowagePlan: updatedPlan },
      actionDesc || 'Actualización Plano de Estiba',
      `Plano ${updatedPlan.name} actualizado. Posiciones ocupadas: ${
        updatedPlan.positions.filter(p => p.palletId || p.palletFolio).length
      }/${updatedPlan.positions.length}`
    );
  };

  // Position interactions
  const handleAssignPallet = (posCode: string, pallet: PalletRecord, reason?: string) => {
    const { updatedPlan, auditLog } = stowageService.assignPalletToPosition(
      plan,
      posCode,
      pallet,
      dispatch.responsable || 'Operador Terreno',
      reason
    );
    handleSavePlan(updatedPlan, auditLog.action);
  };

  const handleRemovePallet = (posCode: string, reason?: string) => {
    const { updatedPlan, auditLog } = stowageService.removePalletFromPosition(
      plan,
      posCode,
      dispatch.responsable || 'Operador Terreno',
      reason
    );
    handleSavePlan(updatedPlan, auditLog.action);
  };

  const handleUpdateOrientation = (posCode: string, orientation: StowageOrientation) => {
    const { updatedPlan, auditLog } = stowageService.updatePositionOrientation(
      plan,
      posCode,
      orientation,
      dispatch.responsable || 'Operador Terreno'
    );
    handleSavePlan(updatedPlan, auditLog.action);
  };

  const handleAttachThermograph = (posCode: string, type: 'SENSITECH' | 'CONVENCIONAL', code: string) => {
    const { updatedPlan, auditLog } = stowageService.updateThermograph(
      plan,
      {
        id: `tg-${dispatch.id}-${Date.now()}`,
        type,
        code,
        positionCode: posCode
      },
      dispatch.responsable || 'Operador Terreno'
    );
    handleSavePlan(updatedPlan, auditLog.action);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & Operational Controls */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#004DB3] flex items-center justify-center text-white font-black text-xs">
              REEFER
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <span>Plano de Estiba Interactivo</span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900">
                  {plan.containerNumber}
                </span>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                    plan.status === 'VALIDADO'
                      ? 'bg-emerald-100 text-emerald-900'
                      : plan.status === 'EN_CARGA'
                        ? 'bg-blue-100 text-blue-900'
                        : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {plan.status}
                </span>
              </h3>
              <p className="text-xs text-slate-600 font-mono">
                {plan.containerType} (12,03 m × 2,35 m) • Modo de Estiba: <strong>{plan.orientationMode}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Quick Stats Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2">
            <span className="text-slate-500 font-medium">Ocupación:</span>
            <strong className="font-mono text-slate-900">
              {stats?.occupied || 0} / {stats?.total || 20} ({stats?.percentage || 0}%)
            </strong>
          </div>

          <div className="px-3 py-1.5 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center gap-2">
            <span className="text-indigo-700 font-medium">Punta:</span>
            <strong className="font-mono text-indigo-950">{stats?.punta || 0}</strong>
          </div>

          <div className="px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2">
            <span className="text-amber-700 font-medium">Espejo:</span>
            <strong className="font-mono text-amber-950">{stats?.espejo || 0}</strong>
          </div>

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  const usableW = plan.usableWidth || plan.width || 2.35;
                  const usableL = plan.usableLength || plan.length || 12.03;
                  const snugged = stowageConfigService.snugPalletToPallet(plan.positions, usableW, usableL);
                  handleSavePlan(
                    { ...plan, positions: snugged, updatedAt: new Date().toISOString() },
                    'Apegar Pallet a Pallet (Gap 0)'
                  );
                }}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-bold rounded-xl flex items-center gap-1.5 shadow-2xs transition cursor-pointer text-xs"
                title="Apegar pallets entre sí (pallet a pallet, gap 0) sin pérdida de espacios y sin superposiciones"
              >
                <Link2 className="w-4 h-4 text-emerald-700" />
                <span>Apegar Pallet a Pallet</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const usableW = plan.usableWidth || plan.width || 2.35;
                  const snugged = stowageConfigService.snugPalletsToLateralWalls(plan.positions, usableW);
                  handleSavePlan(
                    { ...plan, positions: snugged, updatedAt: new Date().toISOString() },
                    'Apegar Pallets a Paredes Laterales'
                  );
                }}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 font-bold rounded-xl flex items-center gap-1.5 shadow-2xs transition cursor-pointer text-xs"
                title="Apegar pallets: izquierda contra pared izquierda (0.00m) y derecha contra pared derecha"
              >
                <Columns className="w-4 h-4 text-blue-700" />
                <span>Apegar a Paredes</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const usableW = plan.usableWidth || plan.width || 2.35;
                  const usableL = plan.usableLength || plan.length || 12.03;
                  const arranged = stowageConfigService.arrangePuntasSeparadasEspejosJuntos(
                    plan.positions,
                    usableW,
                    usableL
                  );
                  handleSavePlan(
                    { ...plan, positions: arranged, updatedAt: new Date().toISOString() },
                    'Optimizar Estiba: Puntas Separadas y Espejos Juntos'
                  );
                }}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold rounded-xl flex items-center gap-1.5 shadow-2xs transition cursor-pointer text-xs"
                title="Puntas separadas a paredes laterales con canal central libre y Espejos apegados pallet a pallet (gap 0) sin solapamiento"
              >
                <Sparkles className="w-4 h-4 text-emerald-700" />
                <span>Puntas Sep. / Espejos Juntos</span>
              </button>

              <button
                type="button"
                onClick={() => setIsEditorOpen(true)}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold rounded-xl flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#004DB3]" />
                <span>Configurar Estiba</span>
              </button>
            </>
          )}

          {onExpandFullScreen && (
            <button
              type="button"
              onClick={onExpandFullScreen}
              className="p-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-xl transition cursor-pointer"
              title="Expandir a pantalla completa"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Validation Warning Alert if discrepancies exist */}
      {validation.alertsCount > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <strong className="font-bold">Observaciones del Plano de Estiba:</strong>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-800">
              {validation.errors.map((err, idx) => (
                <li key={`err-${idx}`} className="font-semibold text-rose-800">
                  {err}
                </li>
              ))}
              {validation.warnings.map((warn, idx) => (
                <li key={`warn-${idx}`}>{warn}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* REEFER CONTAINER GRAPHICAL VISUALIZER */}
      <div className="bg-slate-900 text-slate-100 rounded-3xl p-4 sm:p-6 shadow-xl border border-slate-800 flex flex-col items-center overflow-x-auto">
        {/* Container Outline Envelope */}
        <div className="w-full max-w-2xl bg-slate-950 rounded-2xl border-4 border-slate-700 p-3 sm:p-5 relative flex flex-col items-center">
          {/* Top Wall Indicator & Dimensions */}
          <div className="w-full flex items-center justify-between text-[10px] text-slate-400 font-mono pb-2 border-b border-slate-800">
            <span>PARED LATERAL IZQUIERDA (12,03 m)</span>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
              ANCHO INTERIOR: 2,35 m
            </span>
            <span>PARED LATERAL DERECHA (12,03 m)</span>
          </div>

          {/* ======================================================== */}
          {/* 1. MOTOR DEL REEFER (EXTREMO SUPERIOR / FRONT WALL)      */}
          {/* ======================================================== */}
          <div className="w-full my-3 bg-gradient-to-r from-blue-950 via-slate-900 to-blue-950 rounded-xl border-2 border-blue-500/50 p-3 shadow-lg flex flex-col items-center justify-center text-center relative overflow-hidden">
            {/* Airflow Animation Arrows */}
            <div className="absolute inset-0 opacity-15 pointer-events-none flex justify-around items-center">
              <span className="text-cyan-400 animate-pulse text-lg">↓ ↓ ↓</span>
              <span className="text-cyan-400 animate-pulse text-lg">↓ ↓ ↓</span>
              <span className="text-cyan-400 animate-pulse text-lg">↓ ↓ ↓</span>
            </div>

            <div className="flex items-center gap-3 z-10">
              <div className="w-8 h-8 rounded-full bg-blue-600/30 border border-blue-400 flex items-center justify-center">
                <Fan className="w-5 h-5 text-cyan-300 animate-spin" style={{ animationDuration: '6s' }} />
              </div>

              <div>
                <span className="text-[10px] font-mono font-black text-cyan-400 tracking-widest uppercase block">
                  MOTOR REEFER • UNIDAD EVAPORADORA
                </span>
                <div className="flex items-center gap-2 mt-0.5 justify-center">
                  <span className="text-xs font-bold text-white">Flujo de Aire Frontal (T-Floor)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 bg-blue-900/60 border border-blue-400/40 text-cyan-200 rounded font-bold">
                    SETPOINT: 0.0°C
                  </span>
                </div>
              </div>
            </div>

            {/* Sensitech Thermograph Pin near motor */}
            {plan.thermographs.some(t => t.type === 'SENSITECH') && (
              <div className="mt-2 px-2.5 py-0.5 rounded-full bg-cyan-900/80 border border-cyan-400 text-cyan-200 text-[9px] font-mono font-bold flex items-center gap-1.5 shadow-xs">
                <Radio className="w-3 h-3 text-cyan-300" />
                <span>
                  SENSITECH PUNTA:{' '}
                  {plan.thermographs.find(t => t.type === 'SENSITECH')?.code || 'REGISTRADO'}
                </span>
              </div>
            )}
          </div>

          {/* ======================================================== */}
          {/* 2. REJILLA T-FLOOR Y CARTÓN DE PISO (AMARILLO OPERACIONAL) */}
          {/* ======================================================== */}
          <div className="w-full relative py-4 px-2 sm:px-4 bg-slate-900/60 rounded-xl border border-slate-800">
            {/* Yellow corrugated floor cardboard visual underlay */}
            {plan.cartonPisoPresente && (
              <div
                className="absolute inset-2 bg-amber-300/25 border-2 border-amber-400/40 rounded-xl pointer-events-none"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(245, 158, 11, 0.08) 0, rgba(245, 158, 11, 0.08) 10px, transparent 10px, transparent 20px)'
                }}
              >
                <div className="absolute top-1 right-2 bg-amber-400 text-amber-950 font-mono font-black text-[8px] px-2 py-0.5 rounded shadow-xs uppercase tracking-wider">
                  Cartón de Piso Verificado
                </div>
              </div>
            )}

            {/* ====================================================== */}
            {/* 3. MATRIZ DE PALLETS (2 COLUMNAS / FILAS 1 A 10/11)    */}
            {/* ====================================================== */}
            <div className="relative z-10 space-y-3 sm:space-y-4">
              {rowNumbers.map(rowNum => {
                const rowPositions = plan.positions
                  .filter(p => p.row === rowNum)
                  .sort((a, b) => (a.column || 0) - (b.column || 0));

                return (
                  <div key={`row-${rowNum}`} className="flex items-center justify-between gap-3 sm:gap-6">
                    {/* Row identifier marker */}
                    <div className="w-6 text-[10px] font-mono font-bold text-slate-500 text-center select-none shrink-0">
                      R{rowNum}
                    </div>

                    {/* Left & Right Pallet Positions in this row */}
                    <div className="flex-1 flex items-center justify-around gap-2 sm:gap-4">
                      {rowPositions.map(pos => {
                        const plt = pallets.find(
                          p => p.id === pos.palletId || (p.folio && p.folio === pos.palletFolio)
                        );
                        return (
                          <StowagePosition
                            key={pos.id}
                            position={pos}
                            pallet={plt}
                            isSelected={selectedPosCode === pos.positionCode}
                            onClick={() => setSelectedPosCode(pos.positionCode)}
                            interactive={true}
                            compact={compact}
                          />
                        );
                      })}
                    </div>

                    {/* Row identifier mirror */}
                    <div className="w-6 text-[10px] font-mono font-bold text-slate-500 text-center select-none shrink-0">
                      R{rowNum}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ======================================================== */}
          {/* 4. PUERTA TRASERA (DOOR REAR / SELLOS DE SEGURIDAD Y NAVIERA) */}
          {/* ======================================================== */}
          <div className="w-full mt-3 bg-slate-900 border-2 border-slate-600 rounded-xl p-3 flex flex-col items-center justify-center text-center relative">
            <div className="flex items-center gap-3">
              <DoorClosed className="w-5 h-5 text-slate-400" />
              <div>
                <span className="text-[10px] font-mono font-black text-slate-300 tracking-widest uppercase block">
                  PUERTA TRASERA DEL CONTENEDOR (CIERRE)
                </span>
                <p className="text-[10px] text-slate-400 font-mono">
                  Barras de Tranca • Sellos de Seguridad & Naviera
                </p>
              </div>
            </div>

            {/* Conventional / Mirror thermograph tag */}
            {plan.thermographs.some(t => t.type === 'CONVENCIONAL') && (
              <div className="mt-2 px-2.5 py-0.5 rounded-full bg-purple-900/80 border border-purple-400 text-purple-200 text-[9px] font-mono font-bold flex items-center gap-1.5 shadow-xs">
                <Radio className="w-3 h-3 text-purple-300" />
                <span>
                  TERMÓGRAFO ESPEJO/PUERTA:{' '}
                  {plan.thermographs.find(t => t.type === 'CONVENCIONAL')?.code || 'REGISTRADO'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Legend & Conventions */}
      {showLegend && <StowageLegend />}

      {/* Pallet & Position Detail Inspector Modal */}
      {selectedPosition && (
        <StowagePalletDetail
          position={selectedPosition}
          plan={plan}
          dispatch={dispatch}
          pallet={selectedPallet}
          onClose={() => setSelectedPosCode(null)}
          onAssignPallet={handleAssignPallet}
          onRemovePallet={handleRemovePallet}
          onUpdateOrientation={handleUpdateOrientation}
          onAttachThermograph={handleAttachThermograph}
          canEdit={canEdit}
        />
      )}

      {/* Stowage Layout Editor Modal */}
      {isEditorOpen && (
        <StowageEditor
          plan={plan}
          dispatch={dispatch}
          onUpdatePlan={handleSavePlan}
          onClose={() => setIsEditorOpen(false)}
          canEdit={canEdit}
        />
      )}
    </div>
  );
};
