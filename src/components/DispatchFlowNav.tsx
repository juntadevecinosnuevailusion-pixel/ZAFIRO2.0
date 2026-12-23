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
  FolderArchive,
  ClipboardList,
  CheckCheck,
  Warehouse,
  PlusCircle,
  QrCode
} from 'lucide-react';
import { Dispatch } from '../types';

export type DispatchStepId =
  | '01-crear-operacion'
  | '02-recepcion-patio'
  | '03-asignacion-instructivo'
  | '04-recepcion-andhen'
  | '05-carga-posicionamiento'
  | '06-cierre-contenedor'
  | '07-validacion-documental'
  | '08-reporte-final';

export const STEP_EQUIVALENCE_MAP: Record<string, DispatchStepId> = {
  '01-recepcion': '02-recepcion-patio',
  '02-instructivo': '03-asignacion-instructivo',
  '01-instructivo': '03-asignacion-instructivo',
  '03-inspeccion-preenfriado': '02-recepcion-patio',
  '04-carga-estiba': '05-carga-posicionamiento',
  '05-cierre': '06-cierre-contenedor',
  '06-validacion': '07-validacion-documental',
  '07-reporte': '08-reporte-final',
  '08-envio': '08-reporte-final',
  '09-archivo': '08-reporte-final',
  '03-carga': '04-recepcion-andhen',
  '04-termografos': '05-carga-posicionamiento',
  '05-contenedor': '02-recepcion-patio',
  '06-inicio': '02-recepcion-patio',
  '07-ubicacion': '05-carga-posicionamiento',
  '08-cierre': '06-cierre-contenedor',
  '09-validacion': '07-validacion-documental',
  '10-reporte': '08-reporte-final',
  '11-envio': '08-reporte-final',
  '12-archivo': '08-reporte-final',
  '01-crear-operacion': '01-crear-operacion',
  '02-recepcion-patio': '02-recepcion-patio',
  '03-asignacion-instructivo': '03-asignacion-instructivo',
  '04-recepcion-andhen': '04-recepcion-andhen',
  '05-carga-posicionamiento': '05-carga-posicionamiento',
  '06-cierre-contenedor': '06-cierre-contenedor',
  '07-validacion-documental': '07-validacion-documental',
  '08-reporte-final': '08-reporte-final'
};

export function normalizeStepId(step: string): DispatchStepId {
  if (STEP_EQUIVALENCE_MAP[step]) {
    return STEP_EQUIVALENCE_MAP[step];
  }
  return (step as DispatchStepId) || '01-crear-operacion';
}

interface DispatchFlowNavProps {
  currentStep: DispatchStepId;
  onSelectStep: (step: DispatchStepId) => void;
  dispatch: Dispatch;
  userRole?: string;
}

export const DispatchFlowNav: React.FC<DispatchFlowNavProps> = ({
  currentStep: rawCurrentStep,
  onSelectStep,
  dispatch,
  userRole = 'ADMIN'
}) => {
  const currentStep = normalizeStepId(rawCurrentStep);
  const [isMobileStepsExpanded, setIsMobileStepsExpanded] = React.useState(false);

  // Compute step completion criteria dynamically for the 8 operational stages
  const isStep01Done = Boolean(dispatch.id && dispatch.correlativo);
  const isStep02Done = Boolean(dispatch.numeroContenedor && dispatch.empresaTransporte);
  const isStep03Done = Boolean(dispatch.numeroInstructivo && dispatch.exportadora);
  const targetPallets = dispatch.palletsCount || dispatch.pallets?.length || 20;
  const scannedPalletsCount = dispatch.pallets?.filter(p => p.folio && p.folio.trim() !== '').length || 0;
  const isStep04Done = Boolean(scannedPalletsCount >= Math.min(targetPallets, 5));
  const isStep05Done = Boolean(dispatch.termografo1?.numero && scannedPalletsCount >= targetPallets);
  const isStep06Done = Boolean(dispatch.cierrePuertas?.selloSeguridad || dispatch.cierrePuertas?.selloSAG);
  const isStep07Done = Boolean(dispatch.finalValidationCompleted);
  const isStep08Done = Boolean(dispatch.reportGeneratedAt || dispatch.status === 'Cerrado');

  const stepsConfig: Record<DispatchStepId, {
    id: DispatchStepId;
    stepNumber: string;
    label: string;
    icon: any;
    status: 'completed' | 'in_progress' | 'pending' | 'blocked';
  }> = {
    '01-crear-operacion': {
      id: '01-crear-operacion',
      stepNumber: '01',
      label: 'Crear Operación',
      icon: PlusCircle,
      status: isStep01Done ? 'completed' : currentStep === '01-crear-operacion' ? 'in_progress' : 'pending'
    },
    '02-recepcion-patio': {
      id: '02-recepcion-patio',
      stepNumber: '02',
      label: 'Recepción Contenedor',
      icon: Warehouse,
      status: isStep02Done ? 'completed' : currentStep === '02-recepcion-patio' ? 'in_progress' : (!isStep01Done ? 'blocked' : 'pending')
    },
    '03-asignacion-instructivo': {
      id: '03-asignacion-instructivo',
      stepNumber: '03',
      label: 'Instructivo & OCR',
      icon: FileText,
      status: isStep03Done ? 'completed' : currentStep === '03-asignacion-instructivo' ? 'in_progress' : (!isStep02Done ? 'blocked' : 'pending')
    },
    '04-recepcion-andhen': {
      id: '04-recepcion-andhen',
      stepNumber: '04',
      label: 'Recepción Andén & Pulpa',
      icon: QrCode,
      status: isStep04Done ? 'completed' : currentStep === '04-recepcion-andhen' ? 'in_progress' : (!isStep03Done ? 'blocked' : 'pending')
    },
    '05-carga-posicionamiento': {
      id: '05-carga-posicionamiento',
      stepNumber: '05',
      label: 'Carga & Estiba 3D',
      icon: Box,
      status: isStep05Done ? 'completed' : currentStep === '05-carga-posicionamiento' ? 'in_progress' : (!isStep04Done ? 'blocked' : 'pending')
    },
    '06-cierre-contenedor': {
      id: '06-cierre-contenedor',
      stepNumber: '06',
      label: 'Cierre de Contenedor',
      icon: Lock,
      status: isStep06Done ? 'completed' : currentStep === '06-cierre-contenedor' ? 'in_progress' : (!isStep05Done ? 'blocked' : 'pending')
    },
    '07-validacion-documental': {
      id: '07-validacion-documental',
      stepNumber: '07',
      label: 'Validación Planta',
      icon: CheckCircle2,
      status: isStep07Done ? 'completed' : currentStep === '07-validacion-documental' ? 'in_progress' : (!isStep06Done ? 'blocked' : 'pending')
    },
    '08-reporte-final': {
      id: '08-reporte-final',
      stepNumber: '08',
      label: 'Reporte Final',
      icon: FileCheck,
      status: isStep08Done ? 'completed' : currentStep === '08-reporte-final' ? 'in_progress' : (!isStep07Done ? 'blocked' : 'pending')
    }
  };

  const groups = [
    {
      title: '1. PREPARACIÓN Y PATIO',
      icon: ClipboardList,
      color: 'text-blue-700',
      stepIds: ['01-crear-operacion', '02-recepcion-patio', '03-asignacion-instructivo'] as DispatchStepId[]
    },
    {
      title: '2. ANDÉN Y ESTIBA',
      icon: PlayCircle,
      color: 'text-emerald-700',
      stepIds: ['04-recepcion-andhen', '05-carga-posicionamiento', '06-cierre-contenedor'] as DispatchStepId[]
    },
    {
      title: '3. VALIDACIÓN Y CIERRE',
      icon: CheckCheck,
      color: 'text-purple-700',
      stepIds: ['07-validacion-documental', '08-reporte-final'] as DispatchStepId[]
    }
  ];

  const renderStepButton = (id: DispatchStepId) => {
    const s = stepsConfig[id];
    if (!s) return null;
    const Icon = s.icon;
    const isSelected = currentStep === s.id;

    let badgeClass = 'bg-slate-100 text-slate-600 border-slate-200';
    let textClass = 'text-slate-700 hover:bg-slate-50';

    if (s.status === 'completed') {
      badgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-300';
      textClass = 'text-slate-900 font-bold hover:bg-emerald-50/50';
    } else if (s.status === 'in_progress' || isSelected) {
      badgeClass = 'bg-blue-600 text-white border-blue-600 shadow-sm';
      textClass = 'text-[#004DB3] font-black bg-blue-50/80 border border-blue-300';
    } else if (s.status === 'blocked') {
      badgeClass = 'bg-slate-200 text-slate-400 border-slate-300';
      textClass = 'text-slate-400 opacity-60 cursor-not-allowed';
    }

    return (
      <button
        key={s.id}
        type="button"
        disabled={s.status === 'blocked'}
        onClick={() => {
          if (s.status !== 'blocked') {
            onSelectStep(s.id);
          }
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition text-left cursor-pointer border ${textClass}`}
      >
        <span className={`w-6 h-6 rounded-lg text-xs font-mono font-black flex items-center justify-center border shrink-0 ${badgeClass}`}>
          {s.stepNumber}
        </span>
        <div className="grow min-w-0">
          <p className="text-xs font-bold truncate">{s.label}</p>
        </div>
        <Icon className="w-4 h-4 text-slate-400 shrink-0" />
      </button>
    );
  };

  return (
    <div className="bg-white border-b border-slate-200 px-4 py-3 shadow-xs">
      {/* Desktop / Tablet Horizontal Bar */}
      <div className="hidden lg:flex items-center justify-between gap-2 overflow-x-auto pb-1">
        {groups.map((g, idx) => (
          <div key={g.title} className="flex items-center gap-2 shrink-0">
            <div className="flex flex-col gap-1">
              <span className={`text-[10px] font-extrabold uppercase font-mono tracking-wider ${g.color}`}>
                {g.title}
              </span>
              <div className="flex items-center gap-1.5">
                {g.stepIds.map(stepId => {
                  const s = stepsConfig[stepId];
                  const isSelected = currentStep === s.id;
                  let colorBg = 'bg-slate-100 text-slate-700 border-slate-200';
                  if (s.status === 'completed') colorBg = 'bg-emerald-100 text-emerald-800 border-emerald-300';
                  else if (isSelected || s.status === 'in_progress') colorBg = 'bg-[#004DB3] text-white border-[#003882] shadow-xs';
                  else if (s.status === 'blocked') colorBg = 'bg-slate-100 text-slate-400 border-slate-200 opacity-50';

                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={s.status === 'blocked'}
                      onClick={() => onSelectStep(s.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold font-mono transition flex items-center gap-1.5 border cursor-pointer ${colorBg}`}
                      title={s.label}
                    >
                      <span>{s.stepNumber}</span>
                      <span className="hidden xl:inline">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {idx < groups.length - 1 && (
              <div className="h-8 w-px bg-slate-200 mx-2 self-end mb-1" />
            )}
          </div>
        ))}
      </div>

      {/* Mobile Accordion */}
      <div className="lg:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-blue-600 text-white text-xs font-mono font-black flex items-center justify-center">
              {stepsConfig[currentStep]?.stepNumber || '01'}
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900">{stepsConfig[currentStep]?.label || 'Operación'}</p>
              <p className="text-[10px] text-slate-500 font-mono">Etapa Operacional de Despacho</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileStepsExpanded(prev => !prev)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition cursor-pointer"
          >
            {isMobileStepsExpanded ? 'Ocultar Etapas' : 'Cambiar Etapa ▾'}
          </button>
        </div>

        {isMobileStepsExpanded && (
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
            {groups.map(g => (
              <div key={g.title} className="space-y-1.5">
                <p className={`text-[10px] font-extrabold uppercase font-mono ${g.color}`}>
                  {g.title}
                </p>
                <div className="space-y-1">
                  {g.stepIds.map(stepId => renderStepButton(stepId))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
