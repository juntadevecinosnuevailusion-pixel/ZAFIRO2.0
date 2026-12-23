import React, { useState, useRef } from 'react';
import { Thermometer, Camera, ArrowRight, ArrowLeft, Image as ImageIcon, CheckCircle, Upload } from 'lucide-react';
import { Dispatch, ThermographData } from '../../types';
import { optimizeImageFile } from '../../utils/imageOptimizer';

interface Step04TermografosProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
}

export const Step04Termografos: React.FC<Step04TermografosProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole
}) => {
  // Role permissions: Terreno (PRESTADOR) and ADMIN can edit. Exportadora (CLIENTE) is read-only.
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';

  const [tg1, setTg1] = useState<ThermographData>(dispatch.termografo1 || { numero: '', folioAsociado: '' });
  const [tg2, setTg2] = useState<ThermographData>(dispatch.termografo2 || { numero: '', folioAsociado: '' });
  const [fotoEtiqueta, setFotoEtiqueta] = useState(dispatch.fotoEtiquetaUrl || '');
  const [fotoEstiba, setFotoEstiba] = useState(dispatch.fotoEstibaUrl || '');

  const fileInputTg1Ref = useRef<HTMLInputElement | null>(null);
  const fileInputTg2Ref = useRef<HTMLInputElement | null>(null);
  const fileInputEtiquetaRef = useRef<HTMLInputElement | null>(null);
  const fileInputEstibaRef = useRef<HTMLInputElement | null>(null);

  const registeredFolios = dispatch.pallets?.map(p => p.folio).filter(Boolean) || [];

  const handlePhotoUpload = async (field: 'tg1' | 'tg2' | 'etiqueta' | 'estiba', e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await optimizeImageFile(file, 1600, 1600, 0.82);
      if (!dataUrl) return;

      if (field === 'tg1') {
        setTg1(prev => ({ ...prev, fotoUrl: dataUrl, fechaHora: new Date().toISOString().replace('T', ' ').substring(0, 16) }));
      } else if (field === 'tg2') {
        setTg2(prev => ({ ...prev, fotoUrl: dataUrl, fechaHora: new Date().toISOString().replace('T', ' ').substring(0, 16) }));
      } else if (field === 'etiqueta') {
        setFotoEtiqueta(dataUrl);
      } else if (field === 'estiba') {
        setFotoEstiba(dataUrl);
      }
    } catch (err) {
      console.error('Error optimizando foto de termógrafos:', err);
    }
  };

  const handleSave = () => {
    if (!canEdit) {
      onNext();
      return;
    }

    if (!tg1.numero.trim() || !tg2.numero.trim()) {
      alert('Por favor ingrese los números de ambos termógrafos (TG 1 y TG 2).');
      return;
    }

    onUpdateDispatch({
      termografo1: tg1,
      termografo2: tg2,
      fotoEtiquetaUrl: fotoEtiqueta,
      fotoEstibaUrl: fotoEstiba
    }, 'Asignación de Termógrafos', `TG1: ${tg1.numero} (Folio: ${tg1.folioAsociado}), TG2: ${tg2.numero} (Folio: ${tg2.folioAsociado})`);

    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Role permission alert banner for Exportadora */}
      {!canEdit && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-4 flex items-center gap-3 text-xs text-blue-200 shadow-sm">
          <Thermometer className="w-5 h-5 text-blue-400 shrink-0" />
          <div>
            <strong className="font-bold text-blue-300">Modo Seguimiento (Exportadora):</strong>
            <p className="mt-0.5 text-blue-200/90">
              La asignación física de termógrafos, lectura de series e instalación en pallets es realizada por el personal de Terreno.
            </p>
          </div>
        </div>
      )}

      {/* Title */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
            VENTANA 04
          </span>
          <h2 className="text-lg font-bold text-white">Asignación de Termógrafos & Evidencia</h2>
        </div>
        <p className="text-xs text-slate-400 mt-1">
          Registro y vinculación estricta de termógrafos de tránsito a los folios correspondientes y captura de fotos de control.
        </p>
      </div>

      {/* Hidden file inputs for direct camera snapshots */}
      <input type="file" ref={fileInputTg1Ref} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhotoUpload('tg1', e)} />
      <input type="file" ref={fileInputTg2Ref} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhotoUpload('tg2', e)} />
      <input type="file" ref={fileInputEtiquetaRef} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhotoUpload('etiqueta', e)} />
      <input type="file" ref={fileInputEstibaRef} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhotoUpload('estiba', e)} />

      {/* TG 1 & TG 2 Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* TERMÓGRAFO 1 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold font-mono">
                01
              </div>
              <h3 className="text-sm font-bold text-white">TERMÓGRAFO 1</h3>
            </div>
            {tg1.numero && <span className="text-xs text-emerald-400 font-mono flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" /> Registrado</span>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              N° TERMÓGRAFO 1 <span className="text-emerald-400">*</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="input-tg1-numero"
                type="text"
                value={tg1.numero}
                disabled={!canEdit}
                onChange={e => setTg1({ ...tg1, numero: e.target.value.toUpperCase() })}
                placeholder="Ej: TG-994821"
                className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm font-bold focus:outline-none ${
                  !canEdit
                    ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                    : 'border-slate-700 focus:border-emerald-500'
                }`}
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const simulated = 'TG-' + Math.floor(100000 + Math.random() * 900000);
                    setTg1({ ...tg1, numero: simulated });
                  }}
                  className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                  title="Escanear código de barra termógrafo"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              FOLIO ASOCIADO <span className="text-emerald-400">*</span>
            </label>
            <select
              id="select-tg1-folio"
              value={tg1.folioAsociado}
              disabled={!canEdit}
              onChange={e => setTg1({ ...tg1, folioAsociado: e.target.value })}
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            >
              <option value="">-- Seleccione Folio de Pallet --</option>
              {registeredFolios.map(f => (
                <option key={f} value={f}>Folio {f}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">FOTO TERMÓGRAFO 1</label>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-tg1"
                  type="button"
                  onClick={() => fileInputTg1Ref.current?.click()}
                  className="flex-1 py-3 px-4 bg-slate-950 hover:bg-slate-800 border border-dashed border-slate-700 hover:border-emerald-500/60 rounded-xl text-xs font-semibold text-slate-300 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{tg1.fotoUrl ? 'Cambiar Foto Capturada' : 'Capturar Foto desde Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-3 px-4 bg-slate-950/60 border border-slate-800 rounded-xl text-xs text-slate-500 flex items-center justify-center">
                  <span>{tg1.fotoUrl ? 'Foto Registrada' : 'Sin foto registrada'}</span>
                </div>
              )}
              {tg1.fotoUrl && (
                <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-700 shrink-0">
                  <img src={tg1.fotoUrl} alt="TG 1" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* TERMÓGRAFO 2 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold font-mono">
                02
              </div>
              <h3 className="text-sm font-bold text-white">TERMÓGRAFO 2</h3>
            </div>
            {tg2.numero && <span className="text-xs text-emerald-400 font-mono flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" /> Registrado</span>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              N° TERMÓGRAFO 2 <span className="text-emerald-400">*</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="input-tg2-numero"
                type="text"
                value={tg2.numero}
                disabled={!canEdit}
                onChange={e => setTg2({ ...tg2, numero: e.target.value.toUpperCase() })}
                placeholder="Ej: TG-994822"
                className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm font-bold focus:outline-none ${
                  !canEdit
                    ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                    : 'border-slate-700 focus:border-emerald-500'
                }`}
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const simulated = 'TG-' + Math.floor(100000 + Math.random() * 900000);
                    setTg2({ ...tg2, numero: simulated });
                  }}
                  className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              FOLIO ASOCIADO <span className="text-emerald-400">*</span>
            </label>
            <select
              id="select-tg2-folio"
              value={tg2.folioAsociado}
              disabled={!canEdit}
              onChange={e => setTg2({ ...tg2, folioAsociado: e.target.value })}
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            >
              <option value="">-- Seleccione Folio de Pallet --</option>
              {registeredFolios.map(f => (
                <option key={f} value={f}>Folio {f}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">FOTO TERMÓGRAFO 2</label>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-tg2"
                  type="button"
                  onClick={() => fileInputTg2Ref.current?.click()}
                  className="flex-1 py-3 px-4 bg-slate-950 hover:bg-slate-800 border border-dashed border-slate-700 hover:border-emerald-500/60 rounded-xl text-xs font-semibold text-slate-300 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{tg2.fotoUrl ? 'Cambiar Foto Capturada' : 'Capturar Foto desde Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-3 px-4 bg-slate-950/60 border border-slate-800 rounded-xl text-xs text-slate-500 flex items-center justify-center">
                  <span>{tg2.fotoUrl ? 'Foto Registrada' : 'Sin foto registrada'}</span>
                </div>
              )}
              {tg2.fotoUrl && (
                <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-700 shrink-0">
                  <img src={tg2.fotoUrl} alt="TG 2" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Evidencias Adicionales (Foto Etiqueta, Foto Estiba) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-2">
          Evidencias Fotográficas Requeridas
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* FOTO ETIQUETA */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800">
            <label className="block text-xs font-bold text-white mb-1">FOTO ETIQUETA</label>
            <p className="text-[11px] text-slate-400 mb-3">Fotografía nítida de etiqueta representativa del lote</p>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-etiqueta"
                  type="button"
                  onClick={() => fileInputEtiquetaRef.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{fotoEtiqueta ? 'Actualizar Foto' : 'Capturar con Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                  <span>{fotoEtiqueta ? 'Foto Cargada' : 'Sin foto cargada'}</span>
                </div>
              )}
              {fotoEtiqueta && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={fotoEtiqueta} alt="Etiqueta" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* FOTO ESTIBA */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800">
            <label className="block text-xs font-bold text-white mb-1">FOTO ESTIBA</label>
            <p className="text-[11px] text-slate-400 mb-3">Vista general de pallets estibados dentro del contenedor</p>
            <div className="flex items-center gap-3">
              {canEdit ? (
                <button
                  id="btn-photo-estiba"
                  type="button"
                  onClick={() => fileInputEstibaRef.current?.click()}
                  className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>{fotoEstiba ? 'Actualizar Foto' : 'Capturar con Cámara'}</span>
                </button>
              ) : (
                <div className="flex-1 py-2.5 px-3 bg-slate-900/60 border border-slate-800 text-xs text-slate-500 rounded-xl flex items-center justify-center">
                  <span>{fotoEstiba ? 'Foto Cargada' : 'Sin foto cargada'}</span>
                </div>
              )}
              {fotoEstiba && (
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                  <img src={fotoEstiba} alt="Estiba" className="w-full h-full object-cover" />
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
          <span>{userRole === 'CLIENTE' ? 'Volver a Estiba Solicitada' : 'Volver a Carga'}</span>
        </button>

        <button
          id="btn-save-termografos-next"
          type="button"
          onClick={handleSave}
          className={`px-6 py-2.5 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer ${
            canEdit
              ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/30'
              : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/30'
          }`}
        >
          <span>{canEdit ? 'Guardar y Continuar a Revisión Contenedor' : 'Continuar a Revisión Contenedor'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
