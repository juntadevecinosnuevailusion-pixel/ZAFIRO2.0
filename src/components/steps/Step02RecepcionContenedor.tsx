import React, { useState, useRef } from 'react';
import {
  Truck,
  ShieldCheck,
  Camera,
  Clock,
  Calendar,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Tag
} from 'lucide-react';
import { Dispatch, ContainerInspection } from '../../types';
import { optimizeImageFile } from '../../utils/imageOptimizer';
import { getNextOfficialCorrelativo } from '../../utils/folderManager';
import { ocrValidationService } from '../../services/ocr/ocrValidationService';
import { indexedDbService } from '../../services/storage/indexedDbService';

interface Step02RecepcionContenedorProps {
  dispatch: Dispatch;
  allDispatches?: Dispatch[];
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
  currentUserName?: string;
}

export const Step02RecepcionContenedor: React.FC<Step02RecepcionContenedorProps> = ({
  dispatch,
  allDispatches = [],
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole,
  currentUserName = 'Operador Terreno'
}) => {
  const canEdit = userRole === 'PRESTADOR' || userRole === 'ADMIN';
  const nowTime = new Date().toTimeString().substring(0, 5);

  const [empresaTransporte, setEmpresaTransporte] = useState(dispatch.empresaTransporte || '');
  const [numeroContenedor, setNumeroContenedor] = useState(dispatch.numeroContenedor || '');
  const [nombreConductor, setNombreConductor] = useState(dispatch.nombreConductor || '');
  const [rutConductor, setRutConductor] = useState(dispatch.rutConductor || '');
  const [patenteCamion, setPatenteCamion] = useState(dispatch.patenteCamion || '');
  const [patenteCarro, setPatenteCarro] = useState(dispatch.patenteCarro || '');
  const [observacionesTransporte, setObservacionesTransporte] = useState(dispatch.observacionesTransporte || '');

  const [inspection, setInspection] = useState<ContainerInspection>({
    horaIngreso: dispatch.revisionContenedor?.horaIngreso || nowTime,
    fecha: dispatch.revisionContenedor?.fecha || new Date().toISOString().substring(0, 10),
    numeroSelloTapon: dispatch.revisionContenedor?.numeroSelloTapon || '',
    tara: dispatch.revisionContenedor?.tara || '',
    unidadPresentaDanos: dispatch.revisionContenedor?.unidadPresentaDanos ?? false,
    danosDescripcion: dispatch.revisionContenedor?.danosDescripcion || '',
    ctnPresentaMalOlor: dispatch.revisionContenedor?.ctnPresentaMalOlor ?? dispatch.inicioDespacho?.ctnPresentaMalOlor ?? false,
    unidadSeEncuentraLimpia: dispatch.revisionContenedor?.unidadSeEncuentraLimpia ?? dispatch.inicioDespacho?.unidadSeEncuentraLimpia ?? true,
    fotoFrenteCamionUrl: dispatch.revisionContenedor?.fotoFrenteCamionUrl,
    fotoSelloTaponUrl: dispatch.revisionContenedor?.fotoSelloTaponUrl,
    fotoPlacaAnoUrl: dispatch.revisionContenedor?.fotoPlacaAnoUrl,
    fotoTraseraCtnUrl: dispatch.revisionContenedor?.fotoTraseraCtnUrl,
    fotoContenedorAbiertoUrl:
      dispatch.revisionContenedor?.fotoContenedorAbiertoUrl ||
      dispatch.inicioDespacho?.fotoContenedorAbiertoUrl
  });

  const [correlativoInput, setCorrelativoInput] = useState<string>(
    dispatch.correlativo || getNextOfficialCorrelativo(allDispatches)
  );
  const [lastAutoSave, setLastAutoSave] = useState<string | null>(null);

  const fileInputFrente = useRef<HTMLInputElement | null>(null);
  const fileInputTapon = useRef<HTMLInputElement | null>(null);
  const fileInputPlaca = useRef<HTMLInputElement | null>(null);
  const fileInputTrasera = useRef<HTMLInputElement | null>(null);
  const fileInputAbierto = useRef<HTMLInputElement | null>(null);

  const ctnVal = ocrValidationService.validateContainerNumber(numeroContenedor);
  const rutVal = ocrValidationService.validateRut(rutConductor);

  const autoSave = (
    nextTransport?: Partial<Dispatch>,
    nextInsp?: ContainerInspection,
    auditAction?: string,
    auditValue?: string
  ) => {
    if (!canEdit) return;
    const insp = nextInsp || inspection;
    const ctn = (nextTransport?.numeroContenedor ?? numeroContenedor).trim().toUpperCase();
    const corr = (nextTransport?.correlativo ?? dispatch.correlativo ?? correlativoInput).trim();
    const inst = dispatch.numeroInstructivo || 'SIN-INST';
    const regName = `${corr || 'OP'}-${inst}-${ctn || 'SIN-CTN'}`;

    onUpdateDispatch(
      {
        empresaTransporte: (nextTransport?.empresaTransporte ?? empresaTransporte).trim(),
        numeroContenedor: ctn,
        nombreConductor: (nextTransport?.nombreConductor ?? nombreConductor).trim(),
        rutConductor: (nextTransport?.rutConductor ?? rutConductor).trim(),
        patenteCamion: (nextTransport?.patenteCamion ?? patenteCamion).trim().toUpperCase(),
        patenteCarro: (nextTransport?.patenteCarro ?? patenteCarro).trim().toUpperCase(),
        observacionesTransporte: (nextTransport?.observacionesTransporte ?? observacionesTransporte).trim(),
        transporteConfirmadoTerreno: true,
        correlativo: corr,
        registrationName: regName,
        status: dispatch.status === 'Programado' ? 'En proceso' : dispatch.status,
        revisionContenedor: {
          ...insp,
          inspeccionadoPor: currentUserName,
          inspeccionadoEl: new Date().toISOString()
        },
        inicioDespacho: {
          horaInicio: insp.horaIngreso || nowTime,
          ctnPresentaMalOlor: Boolean(insp.ctnPresentaMalOlor),
          unidadSeEncuentraLimpia: insp.unidadSeEncuentraLimpia ?? true,
          fotoContenedorAbiertoUrl: insp.fotoContenedorAbiertoUrl,
          iniciadoPor: currentUserName
        },
        ...nextTransport
      },
      auditAction,
      auditValue
    );
    setLastAutoSave(new Date().toTimeString().substring(0, 8));
  };

  const handlePhoto = async (
    key: 'fotoFrenteCamionUrl' | 'fotoSelloTaponUrl' | 'fotoPlacaAnoUrl' | 'fotoTraseraCtnUrl' | 'fotoContenedorAbiertoUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await optimizeImageFile(file, 1600, 1600, 0.82);
      if (!dataUrl) return;
      void indexedDbService.savePhotoDataUrl(dispatch.id, '02-recepcion-contenedor', key, dataUrl);
      const updated = { ...inspection, [key]: dataUrl };
      setInspection(updated);
      autoSave({}, updated, 'Evidencia Fotográfica Patio', `Fotografía "${key}" capturada en patio`);
    } catch (err) {
      console.error('Error optimizando fotografía de patio:', err);
    }
  };

  const canProceed = Boolean(
    numeroContenedor.trim() &&
    empresaTransporte.trim() &&
    nombreConductor.trim() &&
    patenteCamion.trim() &&
    inspection.numeroSelloTapon.trim() &&
    inspection.horaIngreso.trim()
  );

  const handleSaveAndNext = () => {
    if (!canEdit) {
      onNext();
      return;
    }
    if (!canProceed) {
      alert('Complete los campos obligatorios: Contenedor, Empresa Transporte, Conductor, Patente Camión, Sello Tapón y Hora de Ingreso.');
      return;
    }
    autoSave(
      { correlativo: dispatch.correlativo || correlativoInput },
      inspection,
      'Etapa 02 — Recepción de Contenedor en Patio',
      `CTN ${numeroContenedor.toUpperCase()} · Sello Tapón ${inspection.numeroSelloTapon} · Daños: ${inspection.unidadPresentaDanos ? 'SÍ' : 'NO'} · Limpia: ${inspection.unidadSeEncuentraLimpia ? 'SÍ' : 'NO'}`
    );
    onNext();
  };

  const photoItems: Array<{
    key: 'fotoFrenteCamionUrl' | 'fotoSelloTaponUrl' | 'fotoPlacaAnoUrl' | 'fotoTraseraCtnUrl' | 'fotoContenedorAbiertoUrl';
    label: string;
    ref: React.RefObject<HTMLInputElement | null>;
    url?: string;
  }> = [
    { key: 'fotoFrenteCamionUrl', label: '1. Frente de Camión y Patente', ref: fileInputFrente, url: inspection.fotoFrenteCamionUrl },
    { key: 'fotoSelloTaponUrl', label: '2. Sello Tapón de Ingreso', ref: fileInputTapon, url: inspection.fotoSelloTaponUrl },
    { key: 'fotoPlacaAnoUrl', label: '3. Placa Año Fabricación / Tara', ref: fileInputPlaca, url: inspection.fotoPlacaAnoUrl },
    { key: 'fotoTraseraCtnUrl', label: '4. Trasera de Contenedor', ref: fileInputTrasera, url: inspection.fotoTraseraCtnUrl },
    { key: 'fotoContenedorAbiertoUrl', label: '5. Interior Contenedor Abierto (Limpieza)', ref: fileInputAbierto, url: inspection.fotoContenedorAbiertoUrl }
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#004DB3] text-white flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono font-black text-[#004DB3] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                ETAPA 02
              </span>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Recepción de Contenedor en Patio
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Identificación del transporte, inspección estructural y sanitaria del contenedor en patio y registro fotográfico.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl">
            <Tag className="w-3.5 h-3.5 text-[#004DB3]" />
            <span className="text-[10px] font-bold text-slate-600 uppercase">Correlativo:</span>
            <input
              type="text"
              value={correlativoInput}
              disabled={!canEdit}
              onChange={e => {
                setCorrelativoInput(e.target.value.toUpperCase());
                autoSave({ correlativo: e.target.value.toUpperCase() });
              }}
              className="w-20 bg-transparent font-mono font-black text-xs text-[#004DB3] focus:outline-none"
            />
          </div>

          {lastAutoSave && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              {lastAutoSave}
            </span>
          )}
        </div>
      </div>

      {/* Hidden camera inputs */}
      <input type="file" ref={fileInputFrente} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoFrenteCamionUrl', e)} />
      <input type="file" ref={fileInputTapon} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoSelloTaponUrl', e)} />
      <input type="file" ref={fileInputPlaca} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoPlacaAnoUrl', e)} />
      <input type="file" ref={fileInputTrasera} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoTraseraCtnUrl', e)} />
      <input type="file" ref={fileInputAbierto} accept="image/*" capture="environment" className="hidden" onChange={e => handlePhoto('fotoContenedorAbiertoUrl', e)} />

      {/* 1. Transporte y Contenedor */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-2">
          1. Datos del Transporte y Unidad Contenedor
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
              <span>N° de Contenedor <span className="text-rose-600">*</span></span>
              {numeroContenedor && (
                <span className={`text-[10px] font-mono ${ctnVal.isValid ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {ctnVal.isValid ? '✓ ISO 6346' : 'Verificar formato'}
                </span>
              )}
            </label>
            <input
              type="text"
              value={numeroContenedor}
              disabled={!canEdit}
              onChange={e => {
                const v = e.target.value.toUpperCase();
                setNumeroContenedor(v);
                autoSave({ numeroContenedor: v });
              }}
              placeholder="Ej: HLBU953573-3"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm font-black text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Empresa de Transporte <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={empresaTransporte}
              disabled={!canEdit}
              onChange={e => {
                setEmpresaTransporte(e.target.value);
                autoSave({ empresaTransporte: e.target.value });
              }}
              placeholder="Ej: TRANSPORTES TRANSFRUTA LTDA."
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nombre Conductor <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={nombreConductor}
              disabled={!canEdit}
              onChange={e => {
                setNombreConductor(e.target.value);
                autoSave({ nombreConductor: e.target.value });
              }}
              placeholder="Ej: Patricio Miranda"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
              <span>RUT Conductor</span>
              {rutConductor && (
                <span className={`text-[10px] font-mono ${rutVal.isValid ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {rutVal.isValid ? '✓ Válido' : 'Revisar'}
                </span>
              )}
            </label>
            <input
              type="text"
              value={rutConductor}
              disabled={!canEdit}
              onChange={e => {
                setRutConductor(e.target.value);
                autoSave({ rutConductor: e.target.value });
              }}
              placeholder="Ej: 14.285.932-1"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Patente Camión <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={patenteCamion}
                disabled={!canEdit}
                onChange={e => {
                  const v = e.target.value.toUpperCase();
                  setPatenteCamion(v);
                  autoSave({ patenteCamion: v });
                }}
                placeholder="KJLP-88"
                className="w-full min-h-[46px] px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Patente Carro
              </label>
              <input
                type="text"
                value={patenteCarro}
                disabled={!canEdit}
                onChange={e => {
                  const v = e.target.value.toUpperCase();
                  setPatenteCarro(v);
                  autoSave({ patenteCarro: v });
                }}
                placeholder="JH-4390"
                className="w-full min-h-[46px] px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Inspección Física en Patio */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <ShieldCheck className="w-4 h-4 text-[#004DB3]" />
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
            2. Inspección Física y Sanitaria en Patio
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Fecha Recepción</label>
            <div className="flex items-center gap-2 px-3 bg-slate-50 border border-slate-300 rounded-xl min-h-[46px]">
              <Calendar className="w-4 h-4 text-slate-500" />
              <input
                type="date"
                value={inspection.fecha}
                disabled={!canEdit}
                onChange={e => {
                  const next = { ...inspection, fecha: e.target.value };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className="bg-transparent w-full text-sm font-mono font-bold text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Hora Ingreso <span className="text-rose-600">*</span>
            </label>
            <div className="flex items-center gap-2 px-3 bg-slate-50 border border-slate-300 rounded-xl min-h-[46px]">
              <Clock className="w-4 h-4 text-[#004DB3]" />
              <input
                type="time"
                value={inspection.horaIngreso}
                disabled={!canEdit}
                onChange={e => {
                  const next = { ...inspection, horaIngreso: e.target.value };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className="bg-transparent w-full text-sm font-mono font-bold text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              N° Sello Tapón <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={inspection.numeroSelloTapon}
              disabled={!canEdit}
              onChange={e => {
                const next = { ...inspection, numeroSelloTapon: e.target.value.toUpperCase() };
                setInspection(next);
                autoSave({}, next);
              }}
              placeholder="Ej: HL-773419"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm font-black text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tara CTN (kg)</label>
            <input
              type="text"
              value={inspection.tara}
              disabled={!canEdit}
              onChange={e => {
                const next = { ...inspection, tara: e.target.value };
                setInspection(next);
                autoSave({}, next);
              }}
              placeholder="Ej: 4.480 kg"
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-sm text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>
        </div>

        {/* 3 Checks táctiles grandes (SIN pre-enfriado ni seteo térmico) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {/* Daños estructurales */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
            <span className="text-sm font-black text-slate-950 block">¿Presenta daños estructurales?</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  const next = { ...inspection, unidadPresentaDanos: false };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className={`min-h-[52px] rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                  !inspection.unidadPresentaDanos
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white text-slate-900 border-slate-400'
                }`}
              >
                ✓ NO (OK)
              </button>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  const next = { ...inspection, unidadPresentaDanos: true };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className={`min-h-[52px] rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                  inspection.unidadPresentaDanos
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-white text-slate-900 border-slate-400'
                }`}
              >
                ⚠ SÍ (DAÑOS)
              </button>
            </div>
          </div>

          {/* Limpieza interior */}
          <div className="p-3.5 bg-slate-50 rounded-xl border-2 border-slate-300 space-y-2.5">
            <span className="text-sm font-black text-slate-950 block">¿Unidad se encuentra limpia?</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  const next = { ...inspection, unidadSeEncuentraLimpia: true };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className={`min-h-[52px] rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                  inspection.unidadSeEncuentraLimpia
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white text-slate-900 border-slate-400'
                }`}
              >
                ✓ SÍ (LIMPIA)
              </button>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  const next = { ...inspection, unidadSeEncuentraLimpia: false };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className={`min-h-[52px] rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                  !inspection.unidadSeEncuentraLimpia
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-white text-slate-900 border-slate-400'
                }`}
              >
                ✕ NO (SUCIA)
              </button>
            </div>
          </div>

          {/* Mal olor */}
          <div className="p-3.5 bg-slate-50 rounded-xl border-2 border-slate-300 space-y-2.5">
            <span className="text-sm font-black text-slate-950 block">¿Presenta mal olor?</span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  const next = { ...inspection, ctnPresentaMalOlor: false };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className={`min-h-[52px] rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                  !inspection.ctnPresentaMalOlor
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-white text-slate-900 border-slate-400'
                }`}
              >
                ✓ NO (OK)
              </button>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  const next = { ...inspection, ctnPresentaMalOlor: true };
                  setInspection(next);
                  autoSave({}, next);
                }}
                className={`min-h-[52px] rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                  inspection.ctnPresentaMalOlor
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-white text-slate-900 border-slate-400'
                }`}
              >
                ⚠ SÍ (OLOR)
              </button>
            </div>
          </div>
        </div>

        {inspection.unidadPresentaDanos && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1.5">
            <label className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              Detalle de daños observados en patio:
            </label>
            <input
              type="text"
              value={inspection.danosDescripcion || ''}
              disabled={!canEdit}
              onChange={e => {
                const next = { ...inspection, danosDescripcion: e.target.value };
                setInspection(next);
                autoSave({}, next);
              }}
              placeholder="Describa abolladuras, gomas rotas, piso dañado..."
              className="w-full min-h-[42px] px-3 py-2 bg-white border border-rose-300 rounded-xl text-xs text-slate-900"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Observaciones de Recepción en Patio</label>
          <input
            type="text"
            value={observacionesTransporte}
            disabled={!canEdit}
            onChange={e => {
              setObservacionesTransporte(e.target.value);
              autoSave({ observacionesTransporte: e.target.value });
            }}
            placeholder="Documentación chofer, estado de sellos o novedades de ingreso..."
            className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#004DB3]"
          />
        </div>
      </div>

      {/* 3. Evidencias Fotográficas de Patio */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-2">
          3. Evidencias Fotográficas de Recepción en Patio
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {photoItems.map(item => (
            <div key={item.key} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-800 block">{item.label}</span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => item.ref.current?.click()}
                  className="flex-1 min-h-[52px] px-3.5 py-2.5 bg-white hover:bg-blue-50 border-2 border-slate-400 hover:border-[#004DB3] rounded-xl text-xs font-black text-slate-950 flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera className="w-5 h-5 text-[#004DB3] shrink-0" />
                  <span>{item.url ? '✓ Cambiar Foto' : 'Capturar Cámara'}</span>
                </button>
                {item.url && (
                  <div className="w-13 h-13 rounded-xl overflow-hidden border-2 border-emerald-500 shrink-0">
                    <img src={item.url} alt={item.label} className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Sticky en Zona del Pulgar (>=56px, gap >=8px) */}
      <div className="thumb-sticky-bar bg-white border-2 border-slate-300 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-xs">
        <button
          type="button"
          onClick={onPrev}
          className="w-full sm:w-auto min-h-[56px] px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-950 border-2 border-slate-400 text-sm font-black rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Volver a Etapa 01</span>
        </button>

        <button
          id="btn-step02-continue"
          type="button"
          onClick={handleSaveAndNext}
          className="w-full sm:w-auto min-h-[56px] px-6 py-3 bg-[#004DB3] hover:bg-[#003d8f] text-white text-sm font-black uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
        >
          <span>Guardar Patio → Etapa 03 Instructivo</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
