import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  X,
  User,
  MapPin,
  Calendar,
  FileText,
  ShieldCheck
} from 'lucide-react';
import { ElementInstallationRecord } from '../../types/ContainerPreparation';

interface InstallationRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  itemCode: string;
  itemType: string;
  itemLocation: string;
  currentStatus: 'PENDIENTE' | 'INSTALADO' | 'OBSERVADO' | 'NO_REQUERIDO';
  currentRecord?: ElementInstallationRecord;
  defaultUser?: string;
  onSave: (status: 'PENDIENTE' | 'INSTALADO' | 'OBSERVADO' | 'NO_REQUERIDO', record: ElementInstallationRecord) => void;
}

export const InstallationRecordModal: React.FC<InstallationRecordModalProps> = ({
  isOpen,
  onClose,
  title,
  itemCode,
  itemType,
  itemLocation,
  currentStatus,
  currentRecord,
  defaultUser = 'Operador Andén ZAFIRO',
  onSave
}) => {
  const [status, setStatus] = useState<'PENDIENTE' | 'INSTALADO' | 'OBSERVADO' | 'NO_REQUERIDO'>(
    currentStatus || 'INSTALADO'
  );
  const [responsibleUser, setResponsibleUser] = useState<string>(
    currentRecord?.responsibleUser || defaultUser
  );
  const [observation, setObservation] = useState<string>(currentRecord?.observation || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (status === 'OBSERVADO' && !observation.trim()) {
      setErrorMsg('Debe ingresar un comentario u observación detallada si el estado es Observado.');
      return;
    }

    const record: ElementInstallationRecord = {
      installed: status === 'INSTALADO',
      status,
      responsibleUser: responsibleUser.trim() || defaultUser,
      timestamp: new Date().toISOString(),
      locationDescription: itemLocation,
      observation: observation.trim() || undefined
    };

    onSave(status, record);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in select-none">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-300 shadow-2xl overflow-hidden space-y-4">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/40 text-blue-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-100 font-mono">
                Registro de Instalación Física
              </h3>
              <p className="text-[10px] text-slate-400">{title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 pt-1 space-y-4 text-xs">
          {/* Target Item Pill */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 font-mono">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 text-sm">{itemCode}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-[#004DB3]">
                {itemType}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>Ubicación: <strong>{itemLocation}</strong></span>
            </div>
          </div>

          {/* Status Selection Buttons */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 font-mono">
              Estado de Instalación Física:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setStatus('INSTALADO');
                  setErrorMsg(null);
                }}
                className={`py-2 px-2 rounded-xl font-bold flex flex-col items-center justify-center gap-1 border transition cursor-pointer ${
                  status === 'INSTALADO'
                    ? 'bg-emerald-600 text-white border-emerald-500 shadow-md ring-2 ring-emerald-300'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-[11px]">Instalado</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatus('PENDIENTE');
                  setErrorMsg(null);
                }}
                className={`py-2 px-2 rounded-xl font-bold flex flex-col items-center justify-center gap-1 border transition cursor-pointer ${
                  status === 'PENDIENTE'
                    ? 'bg-amber-500 text-white border-amber-400 shadow-md ring-2 ring-amber-200'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span className="text-[11px]">Pendiente</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatus('OBSERVADO');
                  setErrorMsg(null);
                }}
                className={`py-2 px-2 rounded-xl font-bold flex flex-col items-center justify-center gap-1 border transition cursor-pointer ${
                  status === 'OBSERVADO'
                    ? 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-300'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-rose-50'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                <span className="text-[11px]">Observado</span>
              </button>
            </div>
          </div>

          {/* Responsible User */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <span>Usuario Responsable:</span>
            </label>
            <input
              type="text"
              value={responsibleUser}
              onChange={e => setResponsibleUser(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Nombre del operador"
            />
          </div>

          {/* Timestamp Info */}
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono">
            <Calendar className="w-3 h-3 text-slate-400" />
            <span>Fecha y Hora de Registro: <strong>{new Date().toLocaleString('es-CL')}</strong></span>
          </div>

          {/* Observation Field */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Observaciones / Comentario {status === 'OBSERVADO' ? '(Obligatorio)' : '(Opcional)'}:</span>
            </label>
            <textarea
              rows={3}
              value={observation}
              onChange={e => {
                setObservation(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={
                status === 'OBSERVADO'
                  ? 'Describa el motivo de la observación (ej. fuga de presión en válvula, cartón húmedo, termógrafo descalibrado)...'
                  : 'Notas de instalación o condiciones particulares...'
              }
              className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 ${
                errorMsg
                  ? 'border-rose-400 bg-rose-50 text-rose-900 focus:ring-rose-400'
                  : 'border-slate-300 bg-slate-50 text-slate-900 focus:ring-blue-500'
              }`}
            />
            {errorMsg && (
              <p className="text-[11px] text-rose-600 font-bold flex items-center gap-1 mt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer flex items-center gap-1.5 active:scale-95"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Confirmar Registro</span>
          </button>
        </div>
      </div>
    </div>
  );
};
