import React, { useState } from 'react';
import {
  FilePlus2,
  Truck,
  FileText,
  ScanLine,
  Grid,
  Lock,
  CheckCircle2,
  FileCheck2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  ShieldAlert,
  Clock,
  User,
  X
} from 'lucide-react';
import { Dispatch, OperationStageId, UserRole } from '../types';
import {
  OPERATION_STAGES,
  evaluateAllStages,
  canAccessStage,
  createAuthorizedStageException,
  buildStageMetadataUpdate
} from '../services/workflowStageService';

export type DispatchStepId = OperationStageId;

interface DispatchFlowNavProps {
  currentStep: OperationStageId;
  onSelectStep: (step: OperationStageId) => void;
  dispatch: Dispatch;
  userRole?: UserRole | string;
  currentUserName?: string;
  onAuthorizeException?: (
    updates: Partial<Dispatch>,
    auditAction: string,
    auditValue: string
  ) => void;
}

const STAGE_ICONS: Record<OperationStageId, any> = {
  '01-crear-operacion': FilePlus2,
  '02-recepcion-contenedor': Truck,
  '03-instructivo': FileText,
  '04-recepcion-pallets': ScanLine,
  '05-carga-estiba': Grid,
  '06-cierre-contenedor': Lock,
  '07-validacion-documental': CheckCircle2,
  '08-reporte-final': FileCheck2
};

export const DispatchFlowNav: React.FC<DispatchFlowNavProps> = ({
  currentStep,
  onSelectStep,
  dispatch,
  userRole = 'PRESTADOR',
  currentUserName = 'Operador Terreno',
  onAuthorizeException
}) => {
  const [isMobileStepsExpanded, setIsMobileStepsExpanded] = useState(false);
  const [blockedTarget, setBlockedTarget] = useState<{
    targetStageId: OperationStageId;
    blockingStageId: OperationStageId;
    blockingStageTitle: string;
    missingRequirements: string[];
  } | null>(null);
  const [exceptionReason, setExceptionReason] = useState('');

  const evaluations = evaluateAllStages(dispatch);
  const currentStageIndex = OPERATION_STAGES.findIndex(s => s.id === currentStep);
  const currentStageDef = OPERATION_STAGES[currentStageIndex] || OPERATION_STAGES[0];
  const currentEval = evaluations[currentStep];
  const currentMeta = dispatch.stageMetadata?.[currentStep];

  const completedCount = OPERATION_STAGES.filter(
    s => evaluations[s.id].status === 'COMPLETADA' || evaluations[s.id].status === 'EXCEPCION_AUTORIZADA'
  ).length;
  const globalPercent = Math.round((completedCount / OPERATION_STAGES.length) * 100);

  const handleStageClick = (targetId: OperationStageId) => {
    const targetIdx = OPERATION_STAGES.findIndex(s => s.id === targetId);
    // Always allow going back or staying on current step
    if (targetIdx <= currentStageIndex) {
      onSelectStep(targetId);
      setIsMobileStepsExpanded(false);
      return;
    }

    const access = canAccessStage(dispatch, targetId);
    if (access.allowed) {
      onSelectStep(targetId);
      setIsMobileStepsExpanded(false);
    } else if (access.blockingStage) {
      setBlockedTarget({
        targetStageId: targetId,
        blockingStageId: access.blockingStage.id,
        blockingStageTitle: `${access.blockingStage.code}. ${access.blockingStage.title}`,
        missingRequirements: access.blockingRequirements
      });
      setExceptionReason('');
    }
  };

  const handleConfirmException = () => {
    if (!blockedTarget || !onAuthorizeException) return;
    if (exceptionReason.trim().length < 8) {
      alert('Ingrese una justificación clara (mínimo 8 caracteres) para auditar la excepción.');
      return;
    }

    const roleCast: UserRole = userRole === 'ADMIN' ? 'ADMIN' : userRole === 'CLIENTE' ? 'CLIENTE' : 'PRESTADOR';
    const exception = createAuthorizedStageException(
      blockedTarget.blockingStageId,
      exceptionReason.trim(),
      currentUserName,
      roleCast,
      blockedTarget.missingRequirements
    );

    const metaUpdate = buildStageMetadataUpdate(
      dispatch,
      blockedTarget.blockingStageId,
      currentUserName,
      exception
    );

    onAuthorizeException(
      metaUpdate,
      'EXCEPCION_ETAPA_AUTORIZADA',
      `Excepción autorizada en ${blockedTarget.blockingStageTitle} por ${currentUserName}: ${exceptionReason.trim()} (Requisitos omitidos: ${blockedTarget.missingRequirements.join(', ')})`
    );

    const nextStage = blockedTarget.targetStageId;
    setBlockedTarget(null);
    setExceptionReason('');
    onSelectStep(nextStage);
    setIsMobileStepsExpanded(false);
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl sm:rounded-3xl p-3 sm:p-4 shadow-xs print:hidden dispatch-flow-nav space-y-3 sm:space-y-4">
      {/* 1. MOBILE COMPACT HEADER & 8-STAGE ACCORDION (< md) */}
      <div className="md:hidden space-y-3">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg font-mono font-black text-[#004DB3] tracking-tight">
                {dispatch.correlativo || 'OPERACIÓN'}
              </span>
              <span className="text-xs font-bold text-[#1F2937] truncate">
                {dispatch.speciesName || 'Consolidación'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5 truncate">
              {dispatch.exportadora || 'Sin exportadora'} · {dispatch.plantName || 'Sin planta'}
            </p>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-blue-50 text-[#004DB3] border border-blue-200 shrink-0">
            {completedCount}/8 ({globalPercent}%)
          </span>
        </div>

        {/* Summary strip (High contrast sunlight + tabular numerals) */}
        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border-2 border-slate-300">
          <div>
            <span className="text-[11px] font-mono font-bold text-slate-600 block">Contenedor</span>
            <span className="font-mono tabular-field text-sm font-black text-slate-950 truncate block">
              {dispatch.numeroContenedor || 'Pendiente patio'}
            </span>
          </div>
          <div>
            <span className="text-[11px] font-mono font-bold text-slate-600 block">Instructivo</span>
            <span className="font-mono tabular-field text-sm font-black text-slate-950 truncate block">
              {dispatch.numeroInstructivo || 'Sin asignar'}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#004DB3] transition-all duration-300"
            style={{ width: `${globalPercent}%` }}
          />
        </div>

        {/* Active Stage Trigger */}
        <div className="border border-[#E2E8F0] rounded-xl overflow-hidden bg-white">
          <button
            type="button"
            onClick={() => setIsMobileStepsExpanded(prev => !prev)}
            className="w-full p-3 bg-blue-50/70 flex items-center justify-between cursor-pointer active:bg-blue-100/70 transition min-h-[52px]"
          >
            <div className="flex items-center gap-2.5 text-left min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#004DB3] text-white flex items-center justify-center text-xs font-mono font-black shrink-0">
                {currentStageDef.code}
              </span>
              <div className="min-w-0">
                <span className="text-[10px] font-mono font-bold text-[#64748B] uppercase block leading-none">
                  Etapa {currentStageDef.order} de 8
                </span>
                <span className="text-xs font-bold text-[#004DB3] leading-tight block mt-0.5 truncate">
                  {currentStageDef.title}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs font-bold text-[#004DB3] shrink-0 ml-2">
              <span>{isMobileStepsExpanded ? 'Cerrar' : '8 etapas'}</span>
              {isMobileStepsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {isMobileStepsExpanded && (
            <div className="p-2.5 space-y-2 max-h-[380px] overflow-y-auto border-t-2 border-slate-200">
              {OPERATION_STAGES.map(stage => {
                const ev = evaluations[stage.id];
                const access = canAccessStage(dispatch, stage.id);
                const isSelected = currentStep === stage.id;
                const isLocked = !access.allowed && stage.order > currentStageDef.order;

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => handleStageClick(stage.id)}
                    className={`w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl text-left transition min-h-[52px] border-2 ${
                      isSelected
                        ? 'bg-[#004DB3] text-white border-[#003d8f] font-black shadow-xs'
                        : ev.status === 'COMPLETADA'
                        ? 'bg-emerald-50 text-emerald-950 border-emerald-400 font-bold'
                        : ev.status === 'EXCEPCION_AUTORIZADA'
                        ? 'bg-amber-50 text-amber-950 border-amber-500 font-bold'
                        : isLocked
                        ? 'bg-slate-100 text-slate-500 border-slate-300'
                        : 'bg-white text-slate-950 border-slate-300 font-bold'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-sm font-mono tabular-field font-black shrink-0">{stage.code}</span>
                      <span className="text-sm truncate">{stage.title}</span>
                    </div>

                    <div className="shrink-0 ml-2 flex items-center gap-1">
                      {ev.status === 'COMPLETADA' ? (
                        <>
                          <CheckCircle2 className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-emerald-700'}`} />
                          <span className={`text-[10px] font-mono font-black ${isSelected ? 'text-white' : 'text-emerald-800'}`}>OK</span>
                        </>
                      ) : ev.status === 'EXCEPCION_AUTORIZADA' ? (
                        <>
                          <AlertTriangle className={`w-4 h-4 ${isSelected ? 'text-amber-200' : 'text-amber-700'}`} />
                          <span className={`text-[10px] font-mono font-black ${isSelected ? 'text-amber-200' : 'text-amber-900'}`}>EXC</span>
                        </>
                      ) : isLocked ? (
                        <>
                          <Lock className="w-4 h-4 text-slate-500" />
                          <span className="text-[10px] font-mono font-bold text-slate-600">BLOQ</span>
                        </>
                      ) : (
                        <span className={`text-xs font-mono tabular-field font-black ${isSelected ? 'text-blue-100' : 'text-slate-700'}`}>
                          {ev.progressPercent}%
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. TABLET & DESKTOP 8-STAGE HEADER + STEPPER (>= md) */}
      <div className="hidden md:block space-y-3.5">
        {/* Top Operation Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1.5 rounded-xl bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/30 font-mono text-xs font-black">
              {dispatch.correlativo || 'PENDIENTE'}
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-slate-900 font-bold text-sm sm:text-base tracking-tight font-mono">
                  {dispatch.registrationName || `OP-${dispatch.numeroInstructivo || 'NUEVA'}`}
                </h2>
                <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  {completedCount} / 8 Etapas ({globalPercent}%)
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {dispatch.exportadora || 'Sin Exportadora'} • Planta: <strong>{dispatch.plantName || 'Pendiente'}</strong> • Contenedor:{' '}
                <span className="text-slate-900 font-mono font-bold">
                  {dispatch.numeroContenedor || 'Pendiente en patio'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {currentMeta && (
              <div className="hidden xl:flex items-center gap-2 text-[11px] text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                <User className="w-3.5 h-3.5 text-[#004DB3]" />
                <span>{currentMeta.updatedBy}</span>
                <span>·</span>
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono">{currentMeta.updatedAt.replace('T', ' ').substring(0, 16)}</span>
              </div>
            )}
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold font-mono ${
                dispatch.status === 'Cerrado' || dispatch.status === 'Validado'
                  ? 'bg-[#6DB300]/15 text-[#3d6600] border border-[#6DB300]/40'
                  : dispatch.status === 'En proceso'
                  ? 'bg-[#00A6FF]/15 text-[#006099] border border-[#00A6FF]/40'
                  : 'bg-slate-100 text-slate-700 border border-[#A8B5C4]'
              }`}
            >
              {dispatch.status}
            </span>
          </div>
        </div>

        {/* 8 Consecutive Stages Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2">
          {OPERATION_STAGES.map(stage => {
            const Icon = STAGE_ICONS[stage.id];
            const ev = evaluations[stage.id];
            const access = canAccessStage(dispatch, stage.id);
            const isSelected = currentStep === stage.id;
            const isLocked = !access.allowed && stage.order > currentStageDef.order;

            return (
              <button
                key={stage.id}
                id={`flow-step-${stage.id}`}
                type="button"
                onClick={() => handleStageClick(stage.id)}
                title={
                  isLocked
                    ? `Bloqueado: complete requisitos previos (${access.blockingStage?.code}. ${access.blockingStage?.shortTitle})`
                    : stage.description
                }
                className={`p-2.5 rounded-xl text-left transition flex flex-col justify-between relative group border min-h-[76px] cursor-pointer ${
                  isSelected
                    ? 'bg-[#004DB3] border-[#004DB3] text-white shadow-md ring-2 ring-[#004DB3]/25'
                    : ev.status === 'COMPLETADA'
                    ? 'bg-emerald-50/70 border-emerald-300 hover:bg-emerald-100/70 text-slate-900'
                    : ev.status === 'EXCEPCION_AUTORIZADA'
                    ? 'bg-amber-50/80 border-amber-400 hover:bg-amber-100 text-slate-900'
                    : isLocked
                    ? 'bg-slate-50 border-slate-200 text-slate-400 hover:border-amber-300'
                    : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-[#004DB3]/50 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-[11px] font-mono font-black ${
                      isSelected ? 'text-blue-100' : isLocked ? 'text-slate-400' : 'text-[#004DB3]'
                    }`}
                  >
                    {stage.code}
                  </span>

                  <div className="flex items-center gap-1">
                    {ev.status === 'COMPLETADA' ? (
                      <CheckCircle2 className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-emerald-600'}`} />
                    ) : ev.status === 'EXCEPCION_AUTORIZADA' ? (
                      <AlertTriangle className={`w-4 h-4 ${isSelected ? 'text-amber-200' : 'text-amber-600'}`} />
                    ) : isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <span
                        className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {ev.progressPercent}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected
                        ? 'text-[#00A6FF]'
                        : ev.status === 'COMPLETADA'
                        ? 'text-emerald-600'
                        : isLocked
                        ? 'text-slate-400'
                        : 'text-slate-600'
                    }`}
                  />
                  <span
                    className={`text-[11px] font-bold leading-tight line-clamp-2 ${
                      isSelected ? 'text-white' : isLocked ? 'text-slate-500' : 'text-slate-800'
                    }`}
                  >
                    {stage.shortTitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Stage Mandatory Requirements Bar (if incomplete) */}
        {currentEval && !currentEval.isComplete && (
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2 flex-wrap">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <strong className="font-bold">Requisitos pendientes en Etapa {currentStageDef.code}:</strong>
              <span className="text-amber-800">{currentEval.missingRequirements.join(' · ')}</span>
            </div>
            {currentEval.hasAuthorizedException && (
              <span className="px-2 py-0.5 bg-amber-200 text-amber-950 rounded-full text-[10px] font-mono font-bold">
                EXCEPCIÓN AUTORIZADA Y AUDITADA
              </span>
            )}
          </div>
        )}
      </div>

      {/* MODAL: BLOQUEO DE AVANCE Y EXCEPCIÓN AUTORIZADA AUDITADA */}
      {blockedTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5" />
                <div>
                  <h3 className="text-sm font-black uppercase">Avance Bloqueado — Requisitos Pendientes</h3>
                  <p className="text-[11px] text-amber-100">Control estricto de flujo operacional ZAFIRO 2.0</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBlockedTarget(null)}
                className="p-1.5 rounded-lg hover:bg-white/20 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700">
              <p>
                No es posible avanzar mientras la etapa{' '}
                <strong className="text-slate-900">{blockedTarget.blockingStageTitle}</strong> mantenga requisitos
                obligatorios pendientes:
              </p>

              <ul className="space-y-1.5 bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-900">
                {blockedTarget.missingRequirements.map((req, idx) => (
                  <li key={idx} className="flex items-center gap-2 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const goStage = blockedTarget.blockingStageId;
                    setBlockedTarget(null);
                    onSelectStep(goStage);
                  }}
                  className="flex-1 py-2.5 px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold rounded-xl transition cursor-pointer"
                >
                  Ir a completar {blockedTarget.blockingStageTitle}
                </button>
              </div>

              {/* Excepción autorizada y auditada (solo ADMIN o Supervisor autorizado) */}
              {onAuthorizeException && (userRole === 'ADMIN' || userRole === 'PRESTADOR') && (
                <div className="pt-3 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-amber-800 font-bold">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Excepción Autorizada y Auditada (Supervisor / Admin)</span>
                  </div>
                  <textarea
                    rows={2}
                    value={exceptionReason}
                    onChange={e => setExceptionReason(e.target.value)}
                    placeholder="Indique el motivo operacional que justifica avanzar con requisitos pendientes (quedará registrado en la bitácora de auditoría)..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    disabled={exceptionReason.trim().length < 8}
                    onClick={handleConfirmException}
                    className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-200 text-white disabled:text-slate-400 font-bold rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    Autorizar Excepción Auditada y Continuar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
