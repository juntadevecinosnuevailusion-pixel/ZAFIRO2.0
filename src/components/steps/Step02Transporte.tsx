import React, { useState, useRef } from 'react';
import { Truck, ArrowRight, ArrowLeft, Check, Shield, Camera, Upload, RefreshCw, AlertTriangle, FileCheck, CheckCircle2 } from 'lucide-react';
import { Dispatch } from '../../types';
import { ocrScanTransporte } from '../../services/api';
import { ocrValidationService } from '../../services/ocr/ocrValidationService';
import { ocrAuditService } from '../../services/ocr/ocrAuditService';

interface Step02TransporteProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  onPrev: () => void;
  userRole: string;
}

export const Step02Transporte: React.FC<Step02TransporteProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  onPrev,
  userRole
}) => {
  // Terreno Operator & Admin directly manage and verify transport in andén
  const canEdit = true;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [empresaTransporte, setEmpresaTransporte] = useState(dispatch.empresaTransporte || '');
  const [numeroContenedor, setNumeroContenedor] = useState(dispatch.numeroContenedor || '');
  const [nombreConductor, setNombreConductor] = useState(dispatch.nombreConductor || '');
  const [rutConductor, setRutConductor] = useState(dispatch.rutConductor || '');
  const [patenteCamion, setPatenteCamion] = useState(dispatch.patenteCamion || '');
  const [patenteCarro, setPatenteCarro] = useState(dispatch.patenteCarro || '');
  const [observacionesTransporte, setObservacionesTransporte] = useState(dispatch.observacionesTransporte || '');

  const [isProcessingOcr, setIsProcessingOcr] = useState(false);
  const [ocrSuccessMsg, setOcrSuccessMsg] = useState<string | null>(null);
  const [isOperatorCorrecting, setIsOperatorCorrecting] = useState(false);
  const [operatorCorrectionReason, setOperatorCorrectionReason] = useState('');

  // Live computed registration name
  const cleanCtn = (numeroContenedor || 'SIN-CTN').trim().toUpperCase();
  const computedRegName = `${dispatch.correlativo}-${dispatch.numeroInstructivo || 'SIN-INST'}-${cleanCtn}`;

  // Live format validations
  const ctnVal = ocrValidationService.validateContainerNumber(numeroContenedor);
  const rutVal = ocrValidationService.validateRut(rutConductor);
  const plateVal = ocrValidationService.validatePatente(patenteCamion);

  const handleOperatorConfirm = () => {
    onUpdateDispatch(
      {
        transporteConfirmadoTerreno: true
      },
      'CONFIRMACION_TRANSPORTE_TERRENO',
      `Operador confirmó datos de transporte informados (Conductor: ${nombreConductor || 'N/A'}, Contenedor: ${numeroContenedor || 'N/A'})`
    );
    onNext();
  };

  const handleOperatorSaveCorrection = () => {
    onUpdateDispatch(
      {
        empresaTransporte: empresaTransporte.trim(),
        numeroContenedor: cleanCtn,
        nombreConductor: nombreConductor.trim(),
        rutConductor: rutConductor.trim(),
        patenteCamion: patenteCamion.trim().toUpperCase(),
        patenteCarro: patenteCarro.trim().toUpperCase(),
        observacionesTransporte: observacionesTransporte.trim(),
        registrationName: computedRegName,
        transporteConfirmadoTerreno: true
      },
      'CORRECCION_TRANSPORTE_TERRENO',
      `Operador corrigió transporte en terreno: ${operatorCorrectionReason || 'Cambio de móvil/conductor'}`
    );
    onNext();
  };

  const handleTransporteUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingOcr(true);
    setOcrSuccessMsg(null);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      const res = await ocrScanTransporte(base64, file.type);

      if (res && res.data) {
        const d = res.data;
        if (d.empresaTransporte) setEmpresaTransporte(d.empresaTransporte);
        if (d.numeroContenedor) setNumeroContenedor(d.numeroContenedor.toUpperCase());
        if (d.nombreConductor) setNombreConductor(d.nombreConductor);
        if (d.rutConductor) setRutConductor(d.rutConductor);
        if (d.patenteCamion) setPatenteCamion(d.patenteCamion.toUpperCase());
        if (d.patenteCarro) setPatenteCarro(d.patenteCarro.toUpperCase());

        setOcrSuccessMsg(`Documento de transporte (${file.name}) procesado por OCR. Revise y confirme los datos.`);

        ocrAuditService.logOcrExecuted(dispatch, 'Exportadora / Operador', 'TRANSPORTE', d, base64);
      }
      setIsProcessingOcr(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!canEdit) {
      onNext();
      return;
    }

    if (!numeroContenedor.trim()) {
      alert('Por favor ingrese el N° de Contenedor');
      return;
    }

    onUpdateDispatch({
      empresaTransporte: empresaTransporte.trim(),
      numeroContenedor: cleanCtn,
      nombreConductor: nombreConductor.trim(),
      rutConductor: rutConductor.trim(),
      patenteCamion: patenteCamion.trim().toUpperCase(),
      patenteCarro: patenteCarro.trim().toUpperCase(),
      observacionesTransporte: observacionesTransporte.trim(),
      registrationName: computedRegName
    }, 'Asignación Transporte', `Contenedor ${cleanCtn} asignado`);

    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                VENTANA 02
              </span>
              <h2 className="text-lg font-bold text-white">Asignación de Transporte</h2>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Registro del vehículo de transporte, conductor y unidad de carga marítima/terrestre.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessingOcr}
                  className="px-3.5 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer"
                >
                  {isProcessingOcr ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                      <span>ANALIZANDO TRANSPORTE...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4 text-emerald-400" />
                      <span>OCR Guía / Asignación</span>
                    </>
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleTransporteUpload}
                  className="hidden"
                />
              </>
            )}

            <div className="bg-slate-950 px-4 py-2 rounded-xl border border-slate-800 flex items-center gap-3">
              <span className="text-xs text-slate-400">Nombre del Registro:</span>
              <span className="text-sm font-mono font-bold text-emerald-400">
                {computedRegName}
              </span>
            </div>
          </div>
        </div>

        {ocrSuccessMsg && (
          <div className="mt-3 p-3 bg-emerald-950/80 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{ocrSuccessMsg}</span>
          </div>
        )}
      </div>

      {/* Form Fields */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 border-b border-slate-800 pb-2 flex items-center justify-between">
          <span>Datos Oficiales de Transporte y Conductor</span>
          <span className="text-[11px] font-normal text-slate-500 lowercase">
            Formatos validados en tiempo real
          </span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* EMP. DE TRANSPORTE */}
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              EMP. DE TRANSPORTE <span className="text-emerald-400">*</span>
            </label>
            <input
              id="input-emp-transporte"
              type="text"
              value={empresaTransporte}
              disabled={!canEdit}
              onChange={e => setEmpresaTransporte(e.target.value)}
              placeholder="Ej: TRANSPORTES TRANSFRUTA LTDA."
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* N° DE CONTENEDOR */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span>N° DE CONTENEDOR <span className="text-emerald-400">*</span></span>
              {numeroContenedor && (
                <span className={`text-[10px] font-mono ${ctnVal.isValid ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {ctnVal.isValid ? '✓ ISO Válido' : 'Formato no estándar'}
                </span>
              )}
            </label>
            <input
              id="input-numero-contenedor"
              type="text"
              value={numeroContenedor}
              disabled={!canEdit}
              onChange={e => setNumeroContenedor(e.target.value.toUpperCase())}
              placeholder="Ej: HLBU953573-3"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm font-bold focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : ctnVal.isValid
                  ? 'border-slate-700 focus:border-emerald-500'
                  : 'border-amber-500/60 focus:border-amber-400'
              }`}
            />
            {numeroContenedor && !ctnVal.isValid && ctnVal.error && (
              <p className="text-[10px] text-amber-400/90 mt-1">{ctnVal.error}</p>
            )}
          </div>

          {/* NOMBRE CONDUCTOR */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              NOMBRE CONDUCTOR <span className="text-emerald-400">*</span>
            </label>
            <input
              id="input-nombre-conductor"
              type="text"
              value={nombreConductor}
              disabled={!canEdit}
              onChange={e => setNombreConductor(e.target.value)}
              placeholder="Ej: Patricio Miranda Silva"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* RUT */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span>RUT CONDUCTOR <span className="text-emerald-400">*</span></span>
              {rutConductor && (
                <span className={`text-[10px] font-mono ${rutVal.isValid ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {rutVal.isValid ? '✓ RUT' : 'Formato inválido'}
                </span>
              )}
            </label>
            <input
              id="input-rut-conductor"
              type="text"
              value={rutConductor}
              disabled={!canEdit}
              onChange={e => setRutConductor(e.target.value)}
              placeholder="Ej: 14.285.932-1"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* PATENTE CAMIÓN */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span>PATENTE CAMIÓN <span className="text-emerald-400">*</span></span>
              {patenteCamion && (
                <span className={`text-[10px] font-mono ${plateVal.isValid ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {plateVal.isValid ? '✓ Patente' : 'Formato inválido'}
                </span>
              )}
            </label>
            <input
              id="input-patente-camion"
              type="text"
              value={patenteCamion}
              disabled={!canEdit}
              onChange={e => setPatenteCamion(e.target.value.toUpperCase())}
              placeholder="Ej: KJ-8921"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm font-bold focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* PATENTE CARRO */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              PATENTE CARRO <span className="text-emerald-400">*</span>
            </label>
            <input
              id="input-patente-carro"
              type="text"
              value={patenteCarro}
              disabled={!canEdit}
              onChange={e => setPatenteCarro(e.target.value.toUpperCase())}
              placeholder="Ej: JH-1102"
              className={`w-full px-3.5 py-2.5 bg-slate-950 border rounded-xl text-white font-mono text-sm font-bold focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>

          {/* OBSERVACIONES */}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-300 mb-1">OBSERVACIONES DE TRANSPORTE</label>
            <input
              type="text"
              value={observacionesTransporte}
              disabled={!canEdit}
              onChange={e => setObservacionesTransporte(e.target.value)}
              placeholder="Ej: Chofer presentó documentación al día, chaleco reflectante y botas de seguridad."
              className={`w-full px-3.5 py-2 bg-slate-950 border rounded-xl text-white text-sm focus:outline-none ${
                !canEdit
                  ? 'border-slate-800 text-slate-400 cursor-not-allowed bg-slate-950/60'
                  : 'border-slate-700 focus:border-emerald-500'
              }`}
            />
          </div>
        </div>

        {/* Association confirmation indicator */}
        <div className="mt-5 p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <p className="text-xs text-slate-300">
            Los datos ingresados quedan enlazados automáticamente a: <strong className="text-white">N° Despacho ({dispatch.correlativo})</strong>, <strong className="text-white">N° Instructivo ({dispatch.numeroInstructivo})</strong> y al <strong className="text-emerald-400 font-mono">Nombre del Registro</strong>.
          </p>
        </div>

          {isOperatorCorrecting && (
            <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
              <label className="block text-xs font-bold text-amber-300">
                Motivo de la corrección en terreno:
              </label>
              <input
                type="text"
                value={operatorCorrectionReason}
                onChange={e => setOperatorCorrectionReason(e.target.value)}
                placeholder="Ej: Conductor informado no se presentó, asignado reemplazo."
                className="w-full px-3 py-2 bg-slate-950 border border-amber-500/50 rounded-xl text-white text-xs"
              />
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={isOperatorCorrecting ? () => setIsOperatorCorrecting(false) : onPrev}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl flex items-center gap-2 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isOperatorCorrecting ? 'Cancelar Corrección' : 'Volver a Instructivo'}</span>
            </button>

            <button
              id="btn-save-transporte-next"
              type="button"
              onClick={isOperatorCorrecting ? handleOperatorSaveCorrection : handleSave}
              className={`px-6 py-2.5 text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer ${
                canEdit || isOperatorCorrecting
                  ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/30'
                  : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/30'
              }`}
            >
              <span>
                {isOperatorCorrecting
                  ? 'Guardar Corrección y Continuar'
                  : canEdit
                  ? 'Guardar y Asignar Carga'
                  : 'Continuar a Registro de Carga'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
    </div>
  );
};

