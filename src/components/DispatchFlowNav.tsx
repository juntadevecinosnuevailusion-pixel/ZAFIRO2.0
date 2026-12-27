import React from 'react';
import {
  FileText,
  Truck,
  Box,
  Thermometer,
  ShieldCheck,
  PlayCircle,
  Grid,
  Lock,
  CheckCircle2,
  FileCheck,
  Send,
  FolderArchive,
  Eye,
  ClipboardList,
  Wrench,
  CheckCheck,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Dispatch } from '../types';

export type DispatchStepId =
  | '01-instructivo'
  | '02-transporte'
  | '03-carga'
  | '04-termografos'
  | '05-contenedor'
  | '06-inicio'
  | '07-ubicacion'
  | '08-cierre'
  | '09-validacion'
  | '10-reporte'
  | '11-envio'
  | '12-archivo';

interface DispatchFlowNavProps {
  currentStep: DispatchStepId;
  onSelectStep: (step: DispatchStepId) => void;
  dispatch: Dispatch;
  userRole?: string;
}

export const DispatchFlowNav: React.FC<DispatchFlowNavProps> = ({
  currentStep,
  onSelectStep,
  dispatch,
  userRole = 'ADMIN'
}) => {
  const [isMobileStepsExpanded, setIsMobileStepsExpanded] = React.useState(false);

  // Compute step statuses dynamically based on the dispatch state
  const isStep01Done = Boolean(dispatch.numeroInstructivo && dispatch.exportadora);
  const isStep02Done = Boolean(dispatch.numeroContenedor && dispatch.empresaTransporte && dispatch.nombreConductor);
  const targetPallets = dispatch.palletsCount || dispatch.pallets?.length || 20;
  const isStep03Done = Boolean(
    (dispatch.requestedPallets && dispatch.requestedPallets.length > 0) ||
    (dispatch.pallets && dispatch.pallets.filter(p => p.folio && p.folio.trim() !== '').length >= targetPallets)
  );
  const isStep04Done = Boolean(dispatch.termografo1?.numero && dispatch.termografo2?.numero);
  const isStep05Done = Boolean(dispatch.revisionContenedor?.numeroSelloTapon);
  const isStep06Done = Boolean(dispatch.inicioDespacho?.horaInicio);
  const isStep07Done = Boolean(
    dispatch.stowageTemplateId ||
    (dispatch.pallets && dispatch.pallets.filter(p => p.posicion).length >= targetPallets)
  );
  const isStep08Done = Boolean(dispatch.cierrePuertas?.selloSAG && dispatch.cierrePuertas?.horaTermino);
  const isStep09Done = Boolean(dispatch.finalValidationCompleted);
  const isStep10Done = Boolean(dispatch.reportGeneratedAt || dispatch.status === 'Cerrado');
  const isStep11Done = Boolean(dispatch.notificationsSent && dispatch.notificationsSent.length > 0);

  // Definition of the 12 steps
  const stepsConfig: Record<DispatchStepId, {
    id: DispatchStepId;
    stepNumber: string;
    label: string;
    icon: any;
    status: 'completed' | 'in_progress' | 'pending';
  }> = {
    '01-instructivo': {
      id: '01-instructivo',
      stepNumber: '01',
      label: 'Instructivo',
      icon: FileText,
      status: isStep01Done ? 'completed' : currentStep === '01-instructivo' ? 'in_progress' : 'pending'
    },
    '02-transporte': {
      id: '02-transporte',
      stepNumber: '02',
      label: 'Transporte',
      icon: Truck,
      status: isStep02Done ? 'completed' : currentStep === '02-transporte' ? 'in_progress' : 'pending'
    },
    '03-carga': {
      id: '03-carga',
      stepNumber: '03',
      label: 'Carga Solicitada',
      icon: Box,
      status: isStep03Done ? 'completed' : currentStep === '03-carga' ? 'in_progress' : 'pending'
    },
    '04-termografos': {
      id: '04-termografos',
      stepNumber: '04',
      label: 'Termógrafos',
      icon: Thermometer,
      status: isStep04Done ? 'completed' : currentStep === '04-termografos' ? 'in_progress' : 'pending'
    },
    '05-contenedor': {
      id: '05-contenedor',
      stepNumber: '05',
      label: 'Revisión Contenedor',
      icon: ShieldCheck,
      status: isStep05Done ? 'completed' : currentStep === '05-contenedor' ? 'in_progress' : 'pending'
    },
    '06-inicio': {
      id: '06-inicio',
      stepNumber: '06',
      label: 'Inicio Andén',
      icon: PlayCircle,
      status: isStep06Done ? 'completed' : currentStep === '06-inicio' ? 'in_progress' : 'pending'
    },
    '07-ubicacion': {
      id: '07-ubicacion',
      stepNumber: '07',
      label: 'Estiba en Terreno',
      icon: Grid,
      status: isStep07Done ? 'completed' : currentStep === '07-ubicacion' ? 'in_progress' : 'pending'
    },
    '08-cierre': {
      id: '08-cierre',
      stepNumber: '08',
      label: 'Cierre de Puertas',
      icon: Lock,
      status: isStep08Done ? 'completed' : currentStep === '08-cierre' ? 'in_progress' : 'pending'
    },
    '09-validacion': {
      id: '09-validacion',
      stepNumber: '09',
      label: 'Validación',
      icon: CheckCircle2,
      status: isStep09Done ? 'completed' : currentStep === '09-validacion' ? 'in_progress' : 'pending'
    },
    '10-reporte': {
      id: '10-reporte',
      stepNumber: '10',
      label: 'Reporte PDF',
      icon: FileCheck,
      status: isStep10Done ? 'completed' : currentStep === '10-reporte' ? 'in_progress' : 'pending'
    },
    '11-envio': {
      id: '11-envio',
      stepNumber: '11',
      label: 'Envío Notificación',
      icon: Send,
      status: isStep11Done ? 'completed' : currentStep === '11-envio' ? 'in_progress' : 'pending'
    },
    '12-archivo': {
      id: '12-archivo',
      stepNumber: '12',
      label: 'Archivo Documental',
      icon: FolderArchive,
      status: 'completed'
    }
  };

  // 12-Step Operational Groups for Terreno & Andén
  const groups = [
    {
      title: '1. PREPARACIÓN Y ASIGNACIÓN EN ANDÉN',
      icon: ClipboardList,
      color: 'text-blue-700',
      stepIds: ['01-instructivo', '02-transporte', '03-carga'] as DispatchStepId[]
    },
    {
      title: '2. CONTROL TÉRMICO Y CONTENEDOR',
      icon: Wrench,
      color: 'text-indigo-700',
      stepIds: ['04-termografos', '05-contenedor'] as DispatchStepId[]
    },
    {
      title: '3. CARGA FÍSICA Y ESTIBA EN ANDÉN',
      icon: PlayCircle,
      color: 'text-emerald-700',
      stepIds: ['06-inicio', '07-ubicacion', '08-cierre'] as DispatchStepId[]
    },
    {
      title: '4. VALIDACIÓN, REPORTE Y ARCHIVO',
      icon: CheckCheck,
      color: 'text-purple-700',
      stepIds: ['09-validacion', '10-reporte', '11-envio', '12-archivo'] as DispatchStepId[]
    }
  ];

  const renderStepButton = (id: DispatchStepId) => {
    const s = stepsConfig[id];
    if (!s) return null;
    const Icon = s.icon;
    const isSelected = currentStep === s.id;

    return (
      <button
        key={s.id}
        id={`flow-step-${s.id}`}
        type="button"
        onClick={() => onSelectStep(s.id)}
        className={`p-2 rounded-xl text-left transition flex flex-col justify-between relative group border cursor-pointer ${
          isSelected
            ? 'bg-[#004DB3] border-[#004DB3] text-white shadow-sm ring-2 ring-[#004DB3]/20'
            : s.status === 'completed'
            ? 'bg-emerald-50/60 border-emerald-300/80 hover:bg-emerald-100/70 text-slate-800'
            : s.status === 'in_progress'
            ? 'bg-amber-50/80 border-amber-300 hover:bg-amber-100 text-slate-800'
            : 'bg-white border-slate-200 hover:bg-slate-100 hover:border-[#A8B5C4] text-slate-700'
        }`}
      >
        <div className="flex items-center justify-between mb-1">
          <span
            className={`text-[10px] font-mono font-bold ${
              isSelected ? 'text-blue-100' : 'text-slate-500 group-hover:text-slate-800'
            }`}
          >
            {s.stepNumber}
          </span>
          <div
            className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] border ${
              isSelected
                ? 'bg-white/20 border-white/40 text-white'
                : s.status === 'completed'
                ? 'bg-[#6DB300]/20 text-[#3d6600] border-[#6DB300]/40'
                : s.status === 'in_progress'
                ? 'bg-amber-500/20 text-amber-700 border-amber-400'
                : 'bg-slate-100 text-slate-400 border-slate-300'
            }`}
          >
            {s.status === 'completed' ? (
              <CheckCircle2 className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-[#6DB300]'}`} />
            ) : s.status === 'in_progress' ? (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            ) : (
              <span className="w-1 h-1 rounded-full bg-slate-400" />
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${
              isSelected
                ? 'text-[#00A6FF]'
                : s.status === 'completed'
                ? 'text-[#6DB300]'
                : 'text-slate-500'
            }`}
          />
          <span
            className={`text-[11px] font-semibold leading-tight truncate ${
              isSelected ? 'text-white font-bold' : 'text-slate-800'
            }`}
            title={s.label}
          >
            {s.label}
          </span>
        </div>
      </button>
    );
  };

  const allStepsList: DispatchStepId[] = [
    '01-instructivo',
    '02-transporte',
    '03-carga',
    '04-termografos',
    '05-contenedor',
    '06-inicio',
    '07-ubicacion',
    '08-cierre',
    '09-validacion',
    '10-reporte',
    '11-envio',
    '12-archivo'
  ];

  const currentStepIndex = allStepsList.indexOf(currentStep);
  const currentStepConfig = stepsConfig[currentStep];

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl sm:rounded-3xl p-3 sm:p-4 shadow-xs print:hidden dispatch-flow-nav space-y-3 sm:space-y-4">
      {/* 1. MOBILE FICHA ÚNICA & PROGRESS (< md) */}
      <div className="md:hidden space-y-3">
        {/* HEADER: Correlativo + Estado */}
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-mono font-black text-[#004DB3] tracking-tight">
                {dispatch.correlativo || 'D.0000'}
              </span>
              <span className="text-xs font-bold text-[#1F2937]">
                {dispatch.speciesName || 'Cereza'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              {dispatch.exportadora || 'Exportadora X'} · {dispatch.plantName || 'Planta Curicó'} · {dispatch.fechaDespacho || '2026-03-30'}
            </p>
          </div>

          <div>
            {dispatch.status === 'Cerrado' || dispatch.status === 'Validado' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>CERRADO</span>
              </span>
            ) : dispatch.status === 'En proceso' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                <span>EN PROCESO</span>
              </span>
            ) : dispatch.status === 'Con alerta' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-300">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                <span>CON ALERTA</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                <span>PROGRAMADO</span>
              </span>
            )}
          </div>
        </div>

        {/* RESUMEN */}
        <div className="grid grid-cols-2 gap-2 text-xs bg-[#F5F7FA] p-2.5 rounded-xl border border-[#E2E8F0]">
          <div>
            <span className="text-[10px] font-mono text-[#64748B] block">Pallets</span>
            <span className="font-bold text-[#1F2937]">
              {dispatch.palletsCount || 20} pallets
            </span>
          </div>
          <div>
            <span className="text-[10px] font-mono text-[#64748B] block">Cajas</span>
            <span className="font-bold text-[#1F2937]">
              {dispatch.totalBoxes || 480} cajas
            </span>
          </div>
          <div>
            <span className="text-[10px] font-mono text-[#64748B] block">Contenedor</span>
            <span className="font-mono font-bold text-[#1F2937] truncate block">
              {dispatch.numeroContenedor || 'Pendiente'}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-mono text-[#64748B] block">Transporte</span>
            <span className="text-[#1F2937] font-medium truncate block">
              {dispatch.empresaTransporte || dispatch.patenteCamion || '-'}
            </span>
          </div>
        </div>

        {/* PROGRESO: Active Step Bar & 12 Pasos Compact Vertical List */}
        <div className="border border-[#E2E8F0] rounded-xl overflow-hidden bg-white">
          <button
            type="button"
            onClick={() => setIsMobileStepsExpanded(prev => !prev)}
            className="w-full p-2.5 bg-blue-50/70 border-b border-[#E2E8F0] flex items-center justify-between cursor-pointer active:bg-blue-100/70 transition"
          >
            <div className="flex items-center gap-2 text-left">
              <span className="w-6 h-6 rounded-lg bg-[#004DB3] text-white flex items-center justify-center text-[10px] font-mono font-black shrink-0">
                {currentStepConfig?.stepNumber || '01'}
              </span>
              <div>
                <span className="text-[10px] font-mono font-bold text-[#64748B] uppercase block leading-none">
                  Paso {currentStepIndex + 1} de {allStepsList.length}
                </span>
                <span className="text-xs font-bold text-[#004DB3] leading-tight block mt-0.5">
                  {currentStepConfig?.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 text-[11px] font-semibold text-[#004DB3]">
              <span>{isMobileStepsExpanded ? 'Ocultar' : '12 pasos'}</span>
              {isMobileStepsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {/* Collapsible 12-Step Compact Vertical List */}
          {isMobileStepsExpanded && (
            <div className="p-1.5 space-y-0.5 divide-y divide-[#E2E8F0]/60 max-h-[280px] overflow-y-auto">
              {allStepsList.map((stepId) => {
                const s = stepsConfig[stepId];
                if (!s) return null;
                const isSelected = currentStep === s.id;
                const isDone = s.status === 'completed';
                const inProgress = s.status === 'in_progress';

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelectStep(s.id);
                      setIsMobileStepsExpanded(false);
                    }}
                    className={`w-full flex items-center justify-between py-2 px-2.5 rounded-lg text-left transition ${
                      isSelected
                        ? 'bg-[#004DB3] text-white font-bold shadow-xs'
                        : isDone
                        ? 'text-[#1F2937] hover:bg-slate-50'
                        : inProgress
                        ? 'bg-amber-50 text-amber-900 font-semibold'
                        : 'text-[#64748B] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isDone ? (
                        <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                          ✓
                        </span>
                      ) : isSelected || inProgress ? (
                        <span className="w-4 h-4 text-amber-500 flex items-center justify-center font-bold text-sm shrink-0">
                          ●
                        </span>
                      ) : (
                        <span className="w-4 h-4 text-slate-300 flex items-center justify-center font-bold shrink-0">
                          ○
                        </span>
                      )}
                      <span className="text-xs truncate">
                        {s.stepNumber} {s.label}
                      </span>
                    </div>

                    {isSelected && (
                      <span className="text-[10px] font-mono uppercase bg-white/20 px-1.5 py-0.5 rounded">
                        ACTUAL
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. DESKTOP FICHA & GROUPED NAVIGATION (>= md) */}
      <div className="hidden md:block space-y-4">
        {/* Top Registration info */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-xl bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/30 font-mono text-xs font-black">
              {dispatch.correlativo}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-slate-900 font-bold text-sm sm:text-base tracking-tight font-mono">
                  {dispatch.registrationName}
                </h2>
              </div>
              <p className="text-xs text-slate-600">
                {dispatch.exportadora} • Contenedor:{' '}
                <span className="text-slate-900 font-mono font-bold">
                  {dispatch.numeroContenedor || 'Pendiente'}
                </span>{' '}
                • {dispatch.palletsCount} Pallets ({dispatch.pallets?.length || dispatch.requestedPallets?.length || 0} informados)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Estado:</span>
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

        {/* Visually Grouped Navigation (Section 17) */}
        <div className="space-y-3">
          {groups.map((grp, idx) => {
            const GroupIcon = grp.icon;
            return (
              <div key={idx} className="bg-slate-50/70 p-2.5 rounded-2xl border border-[#E2E8F0] space-y-2">
                <div className="flex items-center gap-1.5 px-1">
                  <GroupIcon className={`w-3.5 h-3.5 ${grp.color}`} />
                  <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${grp.color}`}>
                    {grp.title}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4 gap-1.5">
                  {grp.stepIds.map(stepId => renderStepButton(stepId))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
