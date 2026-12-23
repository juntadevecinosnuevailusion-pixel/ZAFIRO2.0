import React, { useState, useRef } from 'react';
import { ShieldCheck, Camera, ArrowRight, ArrowLeft, Clock, Calendar, Check, AlertTriangle } from 'lucide-react';
import { Dispatch, ContainerInspection } from '../../types';
import { optimizeImageFile } from '../../utils/imageOptimizer';

interface Step05ContenedorProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
}

export const Step05Contenedor: React.FC<Step05ContenedorProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole
}) => {
  // Role permissions: Terreno (PRESTADOR) and ADMIN can edit. Exportadora (CLIENTE) is read-only.
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  const [data, setData] = useState<ContainerInspection>(
    dispatch.revisionContenedor || {
      horaIngreso: new Date().toTimeString().substring(0, 5),
      numeroSelloTapon: '',
      unidadPresentaDanos: false,
      tara: '4,480 kg',
      fecha: new Date().toISOString().substring(0, 10)
    }
  );

  const fileInputFrente = useRef<HTMLInputElement | null>(null);
  const fileInputTapon = useRef<HTMLInputElement | null>(null);
  const fileInputSeteo = useRef<HTMLInputElement | null>(null);
  const fileInputPlaca = useRef<HTMLInputElement | null>(null);
  const fileInputTrasera = useRef<HTMLInputElement | null>(null);

  const handlePhoto = async (key: keyof ContainerInspection, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await optimizeImageFile(file, 1600, 1600, 0.82);
      if (dataUrl) {
        setData(prev => ({ ...prev, [key]: dataUrl }));
      }
    } catch (err) {
      console.error('Error procesando imagen de contenedor:', err);
    }
  };

  const handleSave = () => {
    if (!canEdit) {
      onNext();
      return;
    }

    if (!data.numeroSelloTapon.trim()) {
      alert('Por favor ingrese el N° de Sello Tapón.');
      return;
    }

    onUpdateDispatch({
      revisionContenedor: data
    }, 'Revisión de Contenedor', `Sello tapón ${data.numeroSelloTapon}, Daños: ${data.unidadPresentaDanos ? 'SI' : 'NO'}`);

    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Role permission alert banner for Exportadora */}
      {!canEdit && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-4 flex items-center gap-3 text-xs text-blue-200 shadow-sm">
          <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0" />
          <div>
            <strong className="font-bold text-blue-300">Modo Seguimiento (Exportadora):</strong>
            <p className="mt-0.5 text-blue-200/90">
              La revisión física de contenedor, registro de sellos, tara e inspección estructural es realizada por el personal de Terreno.
            </p>
          </div>
        </div>
      )}

      {/* Title */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
            VENTANA 05
          </span>
          <h2 className="text-lg font-bold text-white">Revisión de Contenedor</h2>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Inspección física y estructural del contenedor marítimo/terrestre, registro de tara y sellos.
        </p>
      </div>

      {/* Hidden file inputs for direct camera capture */}
      <input type="file" ref={fileInputFrente} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoFrenteCamionUrl', e)} />
      <input type="file" ref={fileInputTapon} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoSelloTaponUrl', e)} />
      <input type="file" ref={fileInputSeteo} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoSeteoUrl', e)} />
      <input type="file" ref={fileInputPlaca} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoPlacaAnoUrl', e)} />
      <input type="file" ref={fileInputTrasera} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoTraseraCtnUrl', e)} />

      {/* Primary Parameters */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
          Datos de Control de Ingreso
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* FECHA */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">FECHA</label>
            <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border ${
              !canEdit ? 'bg-slate-950/60 border-slate-800 text-slate-400' : 'bg-slate-950 border-slate-700'
            }`}>
              <Calendar className="w-4 h-4 text-slate-400" />
              <input
                id="input-ctn-fecha"
                type="date"
                value={data.fecha}
                disabled={!canEdit}
                onChange={e => setData({ ...data, fecha: e.target.value })}
                className="bg-transparent text-white text-xs font-mono focus:outline-none w-full disabled:text-slate-400"
              />
            </div>
          </div>

          {/* HORA INGRESO */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">HORA INGRESO</label>
            <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border ${
              !canEdit ? 'bg-slate-950/60 border-slate-800 text-slate-400' : 'bg-slate-950 border-slate-700'
            }`}>
              <Clock className="w-4 h-4 text-emerald-400" />
              <input
                id="input-ctn-hora-ingreso"
                type="time"
                value={data.horaIngreso}
                disabled={!canEdit}
                onChange={e => setData({ ...data, horaIngreso: e.target.value })}
                className="bg-transparent text-white text-xs font-mono font-bold focus:outline-none w-full disabled:text-slate-400"
              />
            </div>
          </div>

          {/* N° DE SELLO TAPÓN */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              N° DE SELLO TAPÓN <span className="text-emerald-400">*</span>
            </label>
            <input
              id="input-sello-tapon"
              type="text"
              value={data.numeroSelloTapon}
              disabled={!canEdit}
              onChange={e => setData({ ...data, numeroSelloTapon: e.target.value.toUpperCase() })}
              placeholder="Ej: HL-773419"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm font-bold focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* TARA */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">TARA CTN (KG)</label>
            <input
              id="input-ctn-tara"
              type="text"
              value={data.tara}
              disabled={!canEdit}
              onChange={e => setData({ ...data, tara: e.target.value })}
              placeholder="Ej: 4,480 kg"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* UNIDAD PRESENTA DAÑOS (SI / NO) */}
          <div className="sm:col-span-2 lg:col-span-4 p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <label className="block text-xs font-bold text-white">UNIDAD PRESENTA DAÑOS FÍSICOS O ESTRUCTURALES</label>
              <p className="text-[11px] text-slate-400">Verifique abolladuras en paneles, piso, techo o goma de puertas</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                id="btn-danos-no"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, unidadPresentaDanos: false })}
                className={`px-5 py-2 rounded-xl text-xs font-bold transition ${
                  !data.unidadPresentaDanos
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                NO PRESENTA DAÑOS
              </button>
              <button
                id="btn-danos-si"
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setData({ ...data, unidadPresentaDanos: true })}
                className={`px-5 py-2 rounded-xl text-xs font-bold transition ${
                  data.unidadPresentaDanos
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                } ${!canEdit ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
              >
                SI (PRESENTA DAÑOS)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Grid of Direct Camera Photos (Section 15) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
          Anexo Fotográfico de Inspección de Contenedor
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Foto Frente Camión */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
            <span className="text-xs font-bold text-slate-200">1. Foto Frente de Camión</span>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-frente"
                  type="button"
                  onClick={() => fileInputFrente.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{data.fotoFrenteCamionUrl ? 'Cambiar Foto' : 'Capturar Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                  <span>{data.fotoFrenteCamionUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {data.fotoFrenteCamionUrl && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoFrenteCamionUrl} alt="Frente" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* 2. Foto Sello Tapón */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
            <span className="text-xs font-bold text-slate-200">2. Foto Sello Tapón</span>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-sello-tapon"
                  type="button"
                  onClick={() => fileInputTapon.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{data.fotoSelloTaponUrl ? 'Cambiar Foto' : 'Capturar Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                  <span>{data.fotoSelloTaponUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {data.fotoSelloTaponUrl && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoSelloTaponUrl} alt="Sello Tapón" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* 3. Foto Seteo */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
            <span className="text-xs font-bold text-slate-200">3. Foto Seteo (Display Termo)</span>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-seteo"
                  type="button"
                  onClick={() => fileInputSeteo.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{data.fotoSeteoUrl ? 'Cambiar Foto' : 'Capturar Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                  <span>{data.fotoSeteoUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {data.fotoSeteoUrl && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoSeteoUrl} alt="Seteo" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* 4. Foto Placa Año */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5">
            <span className="text-xs font-bold text-slate-200">4. Foto Placa Año Fabricación</span>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-placa"
                  type="button"
                  onClick={() => fileInputPlaca.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{data.fotoPlacaAnoUrl ? 'Cambiar Foto' : 'Capturar Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                  <span>{data.fotoPlacaAnoUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {data.fotoPlacaAnoUrl && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoPlacaAnoUrl} alt="Placa Año" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* 5. Foto Trasera de CTN */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2.5 sm:col-span-2 lg:col-span-2">
            <span className="text-xs font-bold text-slate-200">5. Foto Trasera de CTN (Puertas Cerradas)</span>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-trasera"
                  type="button"
                  onClick={() => fileInputTrasera.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{data.fotoTraseraCtnUrl ? 'Cambiar Foto' : 'Capturar Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                  <span>{data.fotoTraseraCtnUrl ? 'Foto Registrada' : 'Sin foto'}</span>
                </div>
              )}
              {data.fotoTraseraCtnUrl && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={data.fotoTraseraCtnUrl} alt="Trasera" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>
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
          <span>Volver a Termógrafos</span>
        </button>

        <button
          id="btn-save-contenedor-next"
          type="button"
          onClick={handleSave}
          className={`px-6 py-2.5 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer ${
            canEdit
              ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/30'
              : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/30'
          }`}
        >
          <span>{canEdit ? 'Guardar y Continuar a Inicio de Despacho' : 'Continuar a Inicio de Despacho'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
