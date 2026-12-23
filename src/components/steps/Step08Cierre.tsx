import React, { useState, useRef } from 'react';
import { Lock, Clock, Camera, ArrowRight, ArrowLeft, Check, ShieldCheck, FileText, CheckCircle2 } from 'lucide-react';
import { Dispatch, DoorClosing } from '../../types';
import { optimizeImageFile } from '../../utils/imageOptimizer';

interface Step08CierreProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
}

export const Step08Cierre: React.FC<Step08CierreProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole
}) => {
  // Role permissions: Terreno (PRESTADOR) and ADMIN can edit. Exportadora (CLIENTE) is read-only.
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  const currentNowTime = new Date().toTimeString().substring(0, 5);

  const initialGuia = dispatch.cierrePuertas?.guiaDespacho || dispatch.guiaSII || dispatch.guiaDespacho || '';

  const [data, setData] = useState<DoorClosing>(
    dispatch.cierrePuertas?.horaTermino
      ? {
          ...dispatch.cierrePuertas,
          selloSeguridad: dispatch.cierrePuertas.selloSeguridad || dispatch.cierrePuertas.selloSAG || '',
          selloSAG: dispatch.cierrePuertas.selloSeguridad || dispatch.cierrePuertas.selloSAG || '',
          fotoSelloSeguridadUrl: dispatch.cierrePuertas.fotoSelloSeguridadUrl || dispatch.cierrePuertas.fotoSelloSAGUrl,
          fotoSelloSAGUrl: dispatch.cierrePuertas.fotoSelloSeguridadUrl || dispatch.cierrePuertas.fotoSelloSAGUrl,
          guiaDespacho: initialGuia
        }
      : {
          horaTermino: currentNowTime,
          selloSeguridad: '',
          selloSAG: '',
          selloNaviera: '',
          selloAdicional: '',
          guiaDespacho: initialGuia,
          observaciones: ''
        }
  );

  const fileInputSeguridad = useRef<HTMLInputElement | null>(null);
  const fileInputNaviera = useRef<HTMLInputElement | null>(null);
  const fileInputAdicional = useRef<HTMLInputElement | null>(null);
  const fileInputGuia = useRef<HTMLInputElement | null>(null);

  const handlePhoto = async (
    field: 'fotoSelloSeguridadUrl' | 'fotoSelloSAGUrl' | 'fotoSelloNavieraUrl' | 'fotoSelloAdicionalUrl' | 'fotoGuiaDespachoUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await optimizeImageFile(file, 1600, 1600, 0.82);
      if (dataUrl) {
        if (field === 'fotoSelloSeguridadUrl' || field === 'fotoSelloSAGUrl') {
          setData(prev => ({ ...prev, fotoSelloSeguridadUrl: dataUrl, fotoSelloSAGUrl: dataUrl }));
        } else {
          setData(prev => ({ ...prev, [field]: dataUrl }));
        }
      }
    } catch (err) {
      console.error('Error procesando imagen:', err);
    }
  };

  const handleSave = () => {
    if (!canEdit) {
      onNext();
      return;
    }

    const selloValue = (data.selloSeguridad || data.selloSAG || '').trim();
    if (!selloValue) {
      alert('Por favor ingrese el N° de Sello de Seguridad.');
      return;
    }
    if (!data.selloNaviera?.trim()) {
      alert('Por favor ingrese el N° de Sello Naviera.');
      return;
    }

    const guiaTrimmed = data.guiaDespacho?.trim() || '';

    onUpdateDispatch({
      cierrePuertas: {
        ...data,
        selloSeguridad: selloValue,
        selloSAG: selloValue,
        guiaDespacho: guiaTrimmed
      },
      guiaSII: guiaTrimmed,
      guiaDespacho: guiaTrimmed
    }, 'Cierre de Puertas y Guía de Despacho', `Sello Seguridad: ${selloValue}, Sello Naviera: ${data.selloNaviera}, Guía SII: ${guiaTrimmed || 'N/A'}, Hora Término: ${data.horaTermino}`);

    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Role permission alert banner for Exportadora */}
      {!canEdit && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-4 flex items-center gap-3 text-xs text-blue-200 shadow-sm">
          <Lock className="w-5 h-5 text-blue-400 shrink-0" />
          <div>
            <strong className="font-bold text-blue-300">Modo Seguimiento (Exportadora):</strong>
            <p className="mt-0.5 text-blue-200/90">
              El cierre de puertas, fijación de sellos de seguridad/naviera y hora término son completados en terreno por el despachador.
            </p>
          </div>
        </div>
      )}

      {/* Title */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
            VENTANA 08
          </span>
          <h2 className="text-lg font-bold text-white">Cierre de Puertas & Precintos de Seguridad</h2>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Finalización de estiba, colocación de sellos de seguridad del contenedor, precinto de naviera, registro fotográfico y asignación de Guía de Despacho (SII).
        </p>
      </div>

      <input type="file" ref={fileInputSeguridad} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoSelloSeguridadUrl', e)} />
      <input type="file" ref={fileInputNaviera} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoSelloNavieraUrl', e)} />
      <input type="file" ref={fileInputAdicional} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoSelloAdicionalUrl', e)} />
      <input type="file" ref={fileInputGuia} accept="image/*,.pdf" capture="environment" className="hidden" onChange={e => handlePhoto('fotoGuiaDespachoUrl', e)} />

      {/* Primary Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
        {/* HORA TÉRMINO */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <label className="block text-xs font-bold text-white">HORA TÉRMINO DE FAENA</label>
            <p className="text-[11px] text-slate-400">Asignada automáticamente al sellar el contenedor</p>
          </div>
          <div className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border ${
            !canEdit ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-900 border-slate-700'
          }`}>
            <Clock className="w-4 h-4 text-emerald-400" />
            <input
              id="input-hora-termino"
              type="time"
              value={data.horaTermino}
              disabled={!canEdit}
              onChange={e => setData({ ...data, horaTermino: e.target.value })}
              className="bg-transparent text-white font-mono text-sm font-bold focus:outline-none disabled:text-slate-400"
            />
          </div>
        </div>

        {/* Sellos de Seguridad (Section 19) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* SELLO DE SEGURIDAD */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <label className="block text-xs font-bold text-white">
                SELLO DE SEGURIDAD <span className="text-emerald-400">*</span>
              </label>
            </div>
            <input
              id="input-sello-seguridad"
              type="text"
              value={data.selloSeguridad || data.selloSAG || ''}
              disabled={!canEdit}
              onChange={e => {
                const val = e.target.value.toUpperCase();
                setData({ ...data, selloSeguridad: val, selloSAG: val });
              }}
              placeholder="Ej: SEG-0091823"
              className={`w-full px-3.5 py-2.5 rounded-xl font-mono text-sm font-bold focus:outline-none ${
                !canEdit
                  ? 'bg-slate-900/60 border border-slate-800 text-slate-400'
                  : 'bg-slate-900 border border-slate-700 text-white focus:border-emerald-500'
              }`}
            />
            <div className="flex items-center gap-2">
              {canEdit ? (
                <button
                  id="btn-photo-sello-seguridad"
                  type="button"
                  onClick={() => fileInputSeguridad.current?.click()}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{(data.fotoSelloSeguridadUrl || data.fotoSelloSAGUrl) ? 'Foto Sello OK' : 'Capturar Foto'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2 px-3 bg-slate-900/60 border border-slate-800 text-slate-500 text-xs rounded-xl flex items-center justify-center">
                  <span>{(data.fotoSelloSeguridadUrl || data.fotoSelloSAGUrl) ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {(data.fotoSelloSeguridadUrl || data.fotoSelloSAGUrl) && (
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoSelloSeguridadUrl || data.fotoSelloSAGUrl} alt="Sello Seguridad" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* SELLO NAVIERA */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-400" />
              <label className="block text-xs font-bold text-white">
                SELLO NAVIERA <span className="text-emerald-400">*</span>
              </label>
            </div>
            <input
              id="input-sello-naviera"
              type="text"
              value={data.selloNaviera}
              disabled={!canEdit}
              onChange={e => setData({ ...data, selloNaviera: e.target.value.toUpperCase() })}
              placeholder="Ej: HLC-449102"
              className={`w-full px-3.5 py-2.5 rounded-xl font-mono text-sm font-bold focus:outline-none ${
                !canEdit
                  ? 'bg-slate-900/60 border border-slate-800 text-slate-400'
                  : 'bg-slate-900 border border-slate-700 text-white focus:border-emerald-500'
              }`}
            />
            <div className="flex items-center gap-2">
              {canEdit ? (
                <button
                  id="btn-photo-sello-naviera"
                  type="button"
                  onClick={() => fileInputNaviera.current?.click()}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{data.fotoSelloNavieraUrl ? 'Foto Naviera OK' : 'Capturar Foto'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2 px-3 bg-slate-900/60 border border-slate-800 text-slate-500 text-xs rounded-xl flex items-center justify-center">
                  <span>{data.fotoSelloNavieraUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {data.fotoSelloNavieraUrl && (
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoSelloNavieraUrl} alt="Naviera" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* SELLO ADICIONAL */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-400" />
              <label className="block text-xs font-bold text-white">SELLO ADICIONAL / PLANTA</label>
            </div>
            <input
              id="input-sello-adicional"
              type="text"
              value={data.selloAdicional}
              disabled={!canEdit}
              onChange={e => setData({ ...data, selloAdicional: e.target.value.toUpperCase() })}
              placeholder="Ej: PLANTA-0921"
              className={`w-full px-3.5 py-2.5 rounded-xl font-mono text-sm focus:outline-none ${
                !canEdit
                  ? 'bg-slate-900/60 border border-slate-800 text-slate-400'
                  : 'bg-slate-900 border border-slate-700 text-white focus:border-emerald-500'
              }`}
            />
            <div className="flex items-center gap-2">
              {canEdit ? (
                <button
                  id="btn-photo-sello-adicional"
                  type="button"
                  onClick={() => fileInputAdicional.current?.click()}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{data.fotoSelloAdicionalUrl ? 'Foto OK' : 'Capturar Foto'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2 px-3 bg-slate-900/60 border border-slate-800 text-slate-500 text-xs rounded-xl flex items-center justify-center">
                  <span>{data.fotoSelloAdicionalUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {data.fotoSelloAdicionalUrl && (
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoSelloAdicionalUrl} alt="Adicional" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* DOCUMENTO LEGAL DE DESPACHO - GUÍA DE DESPACHO SII */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <label className="block text-xs font-bold text-white">
                  GUÍA DE DESPACHO SII / ELECTRÓNICA
                </label>
                <p className="text-[11px] text-slate-400">
                  Asignada y emitida al finalizar la faena para la salida oficial del transporte desde planta
                </p>
              </div>
            </div>
            {data.guiaDespacho && (
              <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/30 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>N° Guía: {data.guiaDespacho}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {/* Input N° de Guía */}
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                N° DE GUÍA DE DESPACHO <span className="text-emerald-400">*</span>
              </label>
              <input
                id="input-guia-despacho"
                type="text"
                value={data.guiaDespacho || ''}
                disabled={!canEdit}
                onChange={e => setData({ ...data, guiaDespacho: e.target.value })}
                placeholder="Ej: 554091"
                className={`w-full px-3.5 py-2.5 rounded-xl font-mono text-sm font-bold focus:outline-none ${
                  !canEdit
                    ? 'bg-slate-900/60 border border-slate-800 text-slate-400'
                    : 'bg-slate-900 border border-slate-700 text-white focus:border-emerald-500'
                }`}
              />
            </div>

            {/* Captura / Foto Respaldo */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                FOTO / RESPALDO GUÍA FÍSICA
              </label>
              <div className="flex items-center gap-2">
                {canEdit ? (
                  <button
                    id="btn-photo-guia-despacho"
                    type="button"
                    onClick={() => fileInputGuia.current?.click()}
                    className="flex-1 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{data.fotoGuiaDespachoUrl ? 'Foto Guía OK' : 'Capturar Guía'}</span>
                  </button>
                ) : (
                  <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-slate-500 text-xs rounded-xl flex items-center justify-center">
                    <span>{data.fotoGuiaDespachoUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                  </div>
                )}
                {data.fotoGuiaDespachoUrl && (
                  <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                    <img src={data.fotoGuiaDespachoUrl} alt="Guía Despacho" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* OBSERVACIONES */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">OBSERVACIONES DE CIERRE</label>
          <textarea
            id="input-cierre-observaciones"
            value={data.observaciones}
            disabled={!canEdit}
            onChange={e => setData({ ...data, observaciones: e.target.value })}
            placeholder="Ej: Contenedor sellado en presencia de despachador y transportista. Sin novedades."
            rows={3}
            className={`w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none ${
              !canEdit
                ? 'bg-slate-900/60 border border-slate-800 text-slate-400'
                : 'bg-slate-950 border border-slate-700 text-white focus:border-emerald-500'
            }`}
          />
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Ubicación de Pallets</span>
        </button>

        <button
          id="btn-save-cierre-next"
          type="button"
          onClick={handleSave}
          className={`px-6 py-2.5 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer ${
            canEdit
              ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/30'
              : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/30'
          }`}
        >
          <span>{canEdit ? 'Guardar y Continuar a Validación Final' : 'Continuar a Validación Final'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
