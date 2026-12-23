import React, { useState, useRef } from 'react';
import {
  PlayCircle,
  Clock,
  Camera,
  ArrowRight,
  ArrowLeft,
  Check,
  AlertTriangle,
  ShieldCheck,
  Tag,
  CheckCircle2,
  Sparkles,
  Info
} from 'lucide-react';
import { Dispatch, DispatchStart } from '../../types';
import { getNextOfficialCorrelativo } from '../../utils/folderManager';
import { optimizeImageFile } from '../../utils/imageOptimizer';

interface Step06InicioProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
  allDispatches?: Dispatch[];
}

export const Step06Inicio: React.FC<Step06InicioProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole,
  allDispatches = []
}) => {
  // Role permissions: Terreno (PRESTADOR) and ADMIN can edit. Exportadora (CLIENTE) is read-only.
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  const currentNowTime = new Date().toTimeString().substring(0, 5);

  const [data, setData] = useState<DispatchStart>(
    dispatch.inicioDespacho?.horaInicio
      ? dispatch.inicioDespacho
      : {
          horaInicio: currentNowTime,
          preEnfriado: true,
          ctnPresentaMalOlor: false,
          unidadSeEncuentraLimpia: true,
          fotoContenedorAbiertoUrl: ''
        }
  );

  // Suggested next sequential dispatch number if not already assigned
  const [correlativoInput, setCorrelativoInput] = useState<string>(() => {
    if (dispatch.correlativo) return dispatch.correlativo;
    return getNextOfficialCorrelativo(allDispatches);
  });

  const [hasJustInitiated, setHasJustInitiated] = useState(false);

  const fileInputAbierto = useRef<HTMLInputElement | null>(null);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await optimizeImageFile(file, 1600, 1600, 0.82);
      if (dataUrl) {
        setData(prev => ({ ...prev, fotoContenedorAbiertoUrl: dataUrl }));
      }
    } catch (err) {
      console.error('Error optimizando foto contenedor abierto:', err);
    }
  };

  const handleStartNow = () => {
    if (!canEdit) return;
    const now = new Date().toTimeString().substring(0, 5);
    setData(prev => ({ ...prev, horaInicio: now }));
  };

  // Explicit official start action
  const handleOficializarInicioCarga = () => {
    if (!canEdit) return;
    const officialNum = correlativoInput.trim() || getNextOfficialCorrelativo(allDispatches);
    const now = data.horaInicio || new Date().toTimeString().substring(0, 5);
    const ctn = dispatch.numeroContenedor || 'SIN-CTN';
    const regName = `${officialNum}-${dispatch.numeroInstructivo || 'SIN-INST'}-${ctn}`;

    setData(prev => ({ ...prev, horaInicio: now }));
    setHasJustInitiated(true);

    onUpdateDispatch(
      {
        correlativo: officialNum,
        registrationName: regName,
        status: 'En proceso',
        inicioDespacho: {
          ...data,
          horaInicio: now
        }
      },
      'Inicio de Carga Oficial',
      `Asignado N° de Despacho Oficial ${officialNum} e iniciada faena a las ${now}`
    );
  };

  const handleSave = () => {
    if (!canEdit) {
      onNext();
      return;
    }

    // If correlativo is still not assigned, assign it now upon starting the load
    const officialNum = dispatch.correlativo || correlativoInput.trim() || getNextOfficialCorrelativo(allDispatches);
    const ctn = dispatch.numeroContenedor || 'SIN-CTN';
    const regName = `${officialNum}-${dispatch.numeroInstructivo || 'SIN-INST'}-${ctn}`;

    onUpdateDispatch(
      {
        correlativo: officialNum,
        registrationName: regName,
        inicioDespacho: data,
        status: 'En proceso'
      },
      'Inicio de Despacho & Carga',
      `N° Despacho: ${officialNum}, Hora inicio: ${data.horaInicio}, Pre-enfriado: ${data.preEnfriado ? 'SI' : 'NO'}, Limpia: ${data.unidadSeEncuentraLimpia ? 'SI' : 'NO'}`
    );

    onNext();
  };

  const hasOfficialCorrelativo = Boolean(dispatch.correlativo);

  return (
    <div className="space-y-6">
      {/* Role permission alert banner for Exportadora */}
      {!canEdit && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-4 flex items-center gap-3 text-xs text-blue-200 shadow-sm">
          <PlayCircle className="w-5 h-5 text-blue-400 shrink-0" />
          <div>
            <strong className="font-bold text-blue-300">Modo Seguimiento (Exportadora):</strong>
            <p className="mt-0.5 text-blue-200/90">
              El inicio físico de carga, asignación de correlativo oficial de despacho e inspección de pre-enfriado y limpieza es realizado por el personal de Terreno.
            </p>
          </div>
        </div>
      )}

      {/* Title */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
            VENTANA 06
          </span>
          <h2 className="text-lg font-bold text-white">Inicio de Despacho & Inicio de Carga</h2>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Punto de partida de la faena física en andén. El N° de Despacho oficial se registra y oficializa en este momento.
        </p>
      </div>

      {/* SECTION: ASIGNACIÓN Y OFICIALIZACIÓN DE N° DE DESPACHO EN INICIO DE CARGA */}
      <div className={`p-5 rounded-2xl border shadow-xl transition space-y-4 ${
        hasOfficialCorrelativo
          ? 'bg-emerald-950/20 border-emerald-500/40'
          : 'bg-amber-950/20 border-amber-500/40'
      }`}>
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              hasOfficialCorrelativo
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
            }`}>
              {hasOfficialCorrelativo ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <Tag className="w-6 h-6" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">
                  {hasOfficialCorrelativo
                    ? 'N° de Despacho Oficial Asignado'
                    : 'Registro de N° de Despacho Oficial (Inicio de Carga)'}
                </h3>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                  hasOfficialCorrelativo
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  {hasOfficialCorrelativo ? 'OFICIALIZADO' : 'PENDIENTE DE INICIO'}
                </span>
              </div>

              <p className="text-xs text-slate-300 mt-0.5">
                {hasOfficialCorrelativo
                  ? 'Este despacho ya cuenta con su número correlativo registrado formalmente desde el inicio de faena.'
                  : 'Por normativa de trazabilidad ZAFIRO, el N° de Despacho oficial no se genera durante la programación; se oficializa exclusivamente al dar inicio a la carga en el andén.'}
              </p>
            </div>
          </div>

          {/* Current Correlativo Badge or Input */}
          {hasOfficialCorrelativo ? (
            <div className="bg-slate-950 px-4 py-2 rounded-xl border border-emerald-500/40 text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                N° Despacho Oficial
              </span>
              <span className="text-xl font-extrabold font-mono text-emerald-400">
                {dispatch.correlativo}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="bg-slate-950 p-2.5 rounded-xl border border-amber-500/40">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  N° Correlativo a Registrar:
                </label>
                <input
                  type="text"
                  value={correlativoInput}
                  disabled={!canEdit}
                  onChange={e => setCorrelativoInput(e.target.value)}
                  className={`bg-transparent font-mono text-base font-extrabold focus:outline-none w-28 ${
                    !canEdit ? 'text-slate-400 cursor-not-allowed' : 'text-amber-300'
                  }`}
                  placeholder="Ej: D.0008"
                />
              </div>

              {canEdit ? (
                <button
                  id="btn-oficializar-inicio-carga"
                  type="button"
                  onClick={handleOficializarInicioCarga}
                  className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-950/50 flex items-center gap-2 transition cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>Dar Inicio a Carga & Registrar N°</span>
                </button>
              ) : (
                <div className="px-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span>Pendiente de inicio en terreno</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Feedback info message */}
        {hasJustInitiated && (
          <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl flex items-center gap-2 text-xs text-emerald-300 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>
              ¡Faena iniciada con éxito! N° de Despacho <strong>{dispatch.correlativo || correlativoInput}</strong> registrado y vinculado a la exportadora {dispatch.exportadora}.
            </span>
          </div>
        )}
      </div>

      <input type="file" ref={fileInputAbierto} accept="image/*" capture="environment" className="hidden" onChange={handlePhoto} />

      {/* Main Condition Checks */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
        {/* HORA INICIO DE CARGA */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <label className="block text-xs font-bold text-white">HORA INICIO DE CARGA</label>
            <p className="text-[11px] text-slate-400">Hora registrada al romper sellos y habilitar el andén</p>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border ${
              !canEdit ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-900 border-slate-700'
            }`}>
              <Clock className="w-4 h-4 text-emerald-400" />
              <input
                id="input-hora-inicio"
                type="time"
                value={data.horaInicio}
                disabled={!canEdit}
                onChange={e => setData({ ...data, horaInicio: e.target.value })}
                className="bg-transparent text-white font-mono text-sm font-bold focus:outline-none disabled:text-slate-400"
              />
            </div>
            {canEdit && (
              <button
                id="btn-set-hora-ahora"
                type="button"
                onClick={handleStartNow}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition cursor-pointer"
              >
                Marcar Ahora
              </button>
            )}
          </div>
        </div>

        {/* 3 Operational Condition Questions */}
        <div className="space-y-3">
          {/* PRE-ENFRIADO */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between flex-wrap gap-3">
            <div>
              <span className="text-xs font-bold text-slate-200">PRE-ENFRIADO DE CONTENEDOR</span>
              <p className="text-[11px] text-slate-400">¿El contenedor fue conectado y estabilizado a temperatura de régimen?</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                id="btn-preenfriado-si"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, preEnfriado: true })}
                className={`px-6 py-2 rounded-xl text-xs font-bold transition ${
                  data.preEnfriado
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                SI
              </button>
              <button
                id="btn-preenfriado-no"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, preEnfriado: false })}
                className={`px-6 py-2 rounded-xl text-xs font-bold transition ${
                  !data.preEnfriado
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                NO
              </button>
            </div>
          </div>

          {/* CTN PRESENTA MAL OLOR */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between flex-wrap gap-3">
            <div>
              <span className="text-xs font-bold text-slate-200">CTN PRESENTA MAL OLOR</span>
              <p className="text-[11px] text-slate-400">¿Se perciben olores a químicos, humedad o putrefacción?</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                id="btn-olor-no"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, ctnPresentaMalOlor: false })}
                className={`px-6 py-2 rounded-xl text-xs font-bold transition ${
                  !data.ctnPresentaMalOlor
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                NO
              </button>
              <button
                id="btn-olor-si"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, ctnPresentaMalOlor: true })}
                className={`px-6 py-2 rounded-xl text-xs font-bold transition ${
                  data.ctnPresentaMalOlor
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                SI
              </button>
            </div>
          </div>

          {/* UNIDAD SE ENCUENTRA LIMPIA */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between flex-wrap gap-3">
            <div>
              <span className="text-xs font-bold text-slate-200">UNIDAD SE ENCUENTRA LIMPIA</span>
              <p className="text-[11px] text-slate-400">Piso acanalado limpio, sin restos de carga anterior ni suciedad</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                id="btn-limpia-si"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, unidadSeEncuentraLimpia: true })}
                className={`px-6 py-2 rounded-xl text-xs font-bold transition ${
                  data.unidadSeEncuentraLimpia
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                SI
              </button>
              <button
                id="btn-limpia-no"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, unidadSeEncuentraLimpia: false })}
                className={`px-6 py-2 rounded-xl text-xs font-bold transition ${
                  !data.unidadSeEncuentraLimpia
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                NO
              </button>
            </div>
          </div>
        </div>

        {/* FOTO CONTENEDOR ABIERTO */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
          <div>
            <span className="text-xs font-bold text-white">FOTO CONTENEDOR ABIERTO</span>
            <p className="text-[11px] text-slate-400">Evidencia de puertas abiertas antes de ingresar el primer pallet</p>
          </div>
          <div className="flex items-center gap-4">
            {canEdit ? (
              <button
                id="btn-photo-contenedor-abierto"
                type="button"
                onClick={() => fileInputAbierto.current?.click()}
                className="flex-1 py-3 px-4 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>{data.fotoContenedorAbiertoUrl ? 'Cambiar Foto Capturada' : 'Capturar con Cámara'}</span>
              </button>
            ) : (
              <div className="flex-1 py-3 px-4 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                <span>{data.fotoContenedorAbiertoUrl ? 'Foto Registrada' : 'Sin foto cargada'}</span>
              </div>
            )}
            {data.fotoContenedorAbiertoUrl && (
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-700 shrink-0">
                <img src={data.fotoContenedorAbiertoUrl} alt="CTN Abierto" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between flex-wrap gap-3">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Revisión Contenedor</span>
        </button>

        <button
          id="btn-save-inicio-next"
          type="button"
          onClick={handleSave}
          className={`px-6 py-2.5 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer ${
            canEdit
              ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/30'
              : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/30'
          }`}
        >
          <span>
            {!canEdit
              ? 'Continuar a Ubicación de Pallets'
              : hasOfficialCorrelativo
              ? 'Confirmar Inicio e Ir a Ubicación de Pallets'
              : `Registrar ${correlativoInput} y Continuar`}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
