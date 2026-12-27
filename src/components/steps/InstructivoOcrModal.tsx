import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Camera,
  Sparkles,
  FileText,
  CheckCircle2,
  AlertTriangle,
  X,
  RefreshCw,
  Layers,
  Flashlight,
  SwitchCamera,
  Scan
} from 'lucide-react';
import { ocrScanInstructivo } from '../../services/api';
import { InstructivoOcrData, ValidatedOcrField } from '../../services/ocr/ocrTypes';
import { getInstructivoProfiles } from '../../services/ocr/instructivoProfiles';
import { OcrFieldValidationPanel } from '../ocr/OcrFieldValidationPanel';
import { Client, Exporter, Plant } from '../../types';

interface InstructivoOcrModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyData: (
    data: InstructivoOcrData,
    fileInfo: { nombre: string; tamano: string; subidoEl: string; previewUrl?: string }
  ) => void;
  clients: Client[];
  exporters: Exporter[];
  plants: Plant[];
  currentInstructivoNumber?: string;
}

export const InstructivoOcrModal: React.FC<InstructivoOcrModalProps> = ({
  isOpen,
  onClose,
  onApplyData,
  currentInstructivoNumber
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [profiles] = useState(() => getInstructivoProfiles());
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [step, setStep] = useState<'SELECT' | 'CAMERA' | 'PROCESSING' | 'REVIEW'>('SELECT');
  const [processingProgress, setProcessingProgress] = useState(0);
  const [processingStatusText, setProcessingStatusText] = useState('Iniciando lectura OCR local...');
  const [dragActive, setDragActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: string;
    type: string;
    base64: string;
    previewUrl?: string;
  } | null>(null);

  // Sin inventar datos por defecto
  const [extractedData, setExtractedData] = useState<InstructivoOcrData>({
    numeroInstructivo: currentInstructivoNumber || '',
    exportadora: '',
    cliente: '',
    planta: '',
    consignatario: '',
    booking: '',
    numeroContenedor: '',
    tipoDespacho: '',
    nave: '',
    naviera: '',
    puertoZarpe: '',
    puertoArribo: '',
    mercado: '',
    especie: '',
    variedad: '',
    calibre: '',
    color: '',
    tipoEmbalaje: '',
    codigoEmbalaje: '',
    palletsSolicitados: undefined,
    cajasSolicitadas: undefined,
    foliosDetalle: []
  });

  const [validatedFields, setValidatedFields] = useState<Record<string, ValidatedOcrField<any>>>({});
  const [profileUsed, setProfileUsed] = useState<string>('');
  const [operatorConfirmed, setOperatorConfirmed] = useState<boolean>(false);

  const triggerHaptic = (pattern: number | number[]) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore if unsupported
    }
  };

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
    setHasTorch(false);
  };

  useEffect(() => {
    return () => stopCameraStream();
  }, []);

  if (!isOpen) return null;

  const runOcrProcess = async (base64: string, mimeType: string, fileName: string, fileSizeStr: string) => {
    setOperatorConfirmed(false);
    setStep('PROCESSING');
    setProcessingProgress(20);
    setProcessingStatusText('Analizando formato (PDF digital / escaneado / fotografía) con PaddleOCR.js...');

    const t1 = setTimeout(() => {
      setProcessingProgress(60);
      setProcessingStatusText('Aplicando perfil adaptable de extracción sin inventar campos...');
    }, 500);

    try {
      const res: any = await ocrScanInstructivo(base64, mimeType, fileName, selectedProfileId || undefined);
      clearTimeout(t1);
      setProcessingProgress(100);

      const d: InstructivoOcrData = res?.data || {};
      setExtractedData({
        numeroInstructivo: d.numeroInstructivo || '',
        exportadora: d.exportadora || '',
        cliente: d.cliente || '',
        planta: d.planta || '',
        consignatario: d.consignatario || '',
        booking: d.booking || '',
        numeroContenedor: d.numeroContenedor || '',
        tipoDespacho: d.tipoDespacho || '',
        nave: d.nave || '',
        naviera: d.naviera || '',
        puertoZarpe: d.puertoZarpe || '',
        puertoArribo: d.puertoArribo || '',
        mercado: d.mercado || '',
        especie: d.especie || '',
        variedad: d.variedad || '',
        calibre: d.calibre || '',
        color: d.color || '',
        tipoEmbalaje: d.tipoEmbalaje || '',
        codigoEmbalaje: d.codigoEmbalaje || '',
        palletsSolicitados: d.palletsSolicitados,
        cajasSolicitadas: d.cajasSolicitadas,
        foliosDetalle: d.foliosDetalle || [],
        foliosList: d.foliosList || []
      });

      setValidatedFields(res?.validatedFields || d.validatedFields || {});
      setProfileUsed(res?.profileUsed || d.profileUsed || 'Perfil Adaptable');
      setSelectedFile({
        name: fileName,
        size: fileSizeStr,
        type: mimeType,
        base64,
        previewUrl: mimeType.startsWith('image/') ? base64 : undefined
      });
      triggerHaptic(d.numeroInstructivo ? [45, 30, 65] : [100, 60, 100]);
      setStep('REVIEW');
    } catch (err) {
      clearTimeout(t1);
      console.warn('[InstructivoOcrModal] OCR error:', err);
      triggerHaptic([100, 60, 100]);
      setStep('REVIEW');
    }
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    const sizeStr = (file.size / 1024).toFixed(1) + ' KB';
    const reader = new FileReader();
    reader.onloadend = () => {
      runOcrProcess(reader.result as string, file.type || 'application/octet-stream', file.name, sizeStr);
    };
    reader.readAsDataURL(file);
  };

  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    stopCameraStream();
    setStep('CAMERA');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      const track = stream.getVideoTracks()[0];
      const caps: any = track?.getCapabilities ? track.getCapabilities() : {};
      setHasTorch(Boolean(caps?.torch));
    } catch {
      setCameraError('No se pudo abrir cámara en vivo. Use la cámara nativa móvil o suba el archivo.');
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current || !hasTorch) return;
    try {
      const track = streamRef.current.getVideoTracks()[0];
      const next = !torchOn;
      await (track as any).applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      // ignore
    }
  };

  const flipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    startCamera(next);
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 1280;
    canvas.height = v.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const b64 = canvas.toDataURL('image/jpeg', 0.93);
    triggerHaptic(35);
    stopCameraStream();
    runOcrProcess(b64, 'image/jpeg', `INSTRUCTIVO_${Date.now()}.jpg`, '620 KB');
  };

  const handleConfirm = () => {
    if (!operatorConfirmed) {
      alert('Debe confirmar la revisión de los campos OCR antes de guardar el instructivo.');
      return;
    }
    if (!extractedData.numeroInstructivo?.trim()) {
      alert('El N° de Instructivo es obligatorio antes de aplicar.');
      return;
    }
    triggerHaptic([40, 30, 60]);
    onApplyData(extractedData, {
      nombre: selectedFile?.name || `Instructivo_${extractedData.numeroInstructivo}.pdf`,
      tamano: selectedFile?.size || 'Cargado OCR',
      subidoEl: new Date().toISOString().replace('T', ' ').substring(0, 16),
      previewUrl: selectedFile?.previewUrl
    });
    onClose();
  };

  const defaultValidationFields: Record<string, ValidatedOcrField<any>> =
    Object.keys(validatedFields).length > 0
      ? validatedFields
      : {
          numeroInstructivo: { label: 'N° Instructivo', value: extractedData.numeroInstructivo || null, confidence: 0, status: extractedData.numeroInstructivo ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          exportadora: { label: 'Exportadora', value: extractedData.exportadora || null, confidence: 0, status: extractedData.exportadora ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          cliente: { label: 'Cliente', value: extractedData.cliente || null, confidence: 0, status: extractedData.cliente ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          planta: { label: 'Planta', value: extractedData.planta || null, confidence: 0, status: extractedData.planta ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          consignatario: { label: 'Consignatario', value: extractedData.consignatario || null, confidence: 0, status: extractedData.consignatario ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          booking: { label: 'Booking', value: extractedData.booking || null, confidence: 0, status: extractedData.booking ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          numeroContenedor: { label: 'Contenedor', value: extractedData.numeroContenedor || null, confidence: 0, status: extractedData.numeroContenedor ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          especie: { label: 'Especie', value: extractedData.especie || null, confidence: 0, status: extractedData.especie ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          variedad: { label: 'Variedad', value: extractedData.variedad || null, confidence: 0, status: extractedData.variedad ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          cantidadPallets: { label: 'Cantidad Pallets', value: extractedData.palletsSolicitados ?? null, confidence: 0, status: extractedData.palletsSolicitados ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          cantidadCajas: { label: 'Total Cajas', value: extractedData.cajasSolicitadas ?? null, confidence: 0, status: extractedData.cajasSolicitadas ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          tipoEmbalaje: { label: 'Embalaje', value: extractedData.tipoEmbalaje || null, confidence: 0, status: extractedData.tipoEmbalaje ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          nave: { label: 'Nave', value: extractedData.nave || null, confidence: 0, status: extractedData.nave ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          naviera: { label: 'Naviera', value: extractedData.naviera || null, confidence: 0, status: extractedData.naviera ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          puertoZarpe: { label: 'Puerto Zarpe', value: extractedData.puertoZarpe || null, confidence: 0, status: extractedData.puertoZarpe ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
          puertoArribo: { label: 'Puerto Arribo / Destino', value: extractedData.puertoArribo || null, confidence: 0, status: extractedData.puertoArribo ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' }
        };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white border-2 border-slate-300 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[96vh] overflow-hidden text-slate-950">
        {/* Header Alto Contraste */}
        <div className="p-4 sm:p-5 bg-[#004DB3] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6 text-[#FACC15]" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-mono font-black uppercase text-[#FEF08A] block">
                PADDLEOCR.JS LOCAL · MULTI-EXPORTADORA
              </span>
              <h3 className="text-base sm:text-lg font-black leading-tight truncate">
                Lectura OCR de Instructivo de Despacho
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            className="min-h-[52px] min-w-[52px] flex items-center justify-center text-white hover:bg-white/20 rounded-2xl cursor-pointer shrink-0"
            aria-label="Cerrar lectura de instructivo"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <input ref={fileInputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden" onChange={e => handleFile(e.target.files?.[0])} />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handleFile(e.target.files?.[0])} />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#F8FAFC]">
          {step === 'SELECT' && (
            <div className="space-y-4">
              {/* Profile Selector (>=52px) */}
              <div className="p-4 bg-white border-2 border-slate-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs">
                  <strong className="text-slate-950 font-black text-sm block">
                    Perfil de Reconocimiento de Instructivo
                  </strong>
                  <span className="text-slate-700 font-medium">
                    En modo automático ZAFIRO detecta el formato de cada exportadora (PDF digital, escaneado o foto).
                  </span>
                </div>
                <select
                  value={selectedProfileId}
                  onChange={e => setSelectedProfileId(e.target.value)}
                  className="min-h-[52px] px-3.5 py-2 bg-slate-50 border-2 border-slate-400 rounded-xl text-sm font-black text-slate-950"
                >
                  <option value="">Automático (Adaptable Multi-Exportadora)</option>
                  {profiles.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Dropzone & Huge 56px Thumb-Zone Buttons */}
              <div
                onDragOver={e => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={e => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`border-2 border-dashed rounded-3xl p-6 sm:p-8 text-center transition flex flex-col items-center justify-center bg-white ${
                  dragActive ? 'border-[#004DB3] bg-blue-50' : 'border-slate-400'
                }`}
              >
                <div className="w-14 h-14 rounded-2xl bg-blue-50 border-2 border-[#004DB3] flex items-center justify-center mb-3">
                  <Upload className="w-7 h-7 text-[#004DB3]" />
                </div>
                <h4 className="text-base sm:text-lg font-black text-slate-950 mb-1">
                  Cargar o Fotografiar Instructivo
                </h4>
                <p className="text-xs sm:text-sm font-medium text-slate-700 max-w-xl mb-5">
                  Extrae N° instructivo, exportadora, cliente, planta, consignatario, booking, contenedor, especie, variedad, pallets, cajas y folios. Los campos no legibles quedan en <strong>NO RECONOCIDO</strong> sin inventar datos.
                </p>

                <div className="w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => startCamera('environment')}
                    className="min-h-[56px] px-5 py-3 bg-[#6DB300] hover:bg-[#5ea000] text-white text-sm font-black rounded-2xl flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <Camera className="w-5 h-5 shrink-0" />
                    <span>Fotografiar Instructivo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[56px] px-5 py-3 bg-[#004DB3] hover:bg-[#003d8f] text-white text-sm font-black rounded-2xl flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <FileText className="w-5 h-5 shrink-0" />
                    <span>Subir PDF o Imagen</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="mt-2.5 w-full max-w-xl min-h-[52px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-950 border-2 border-slate-300 text-xs font-black rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#004DB3]" />
                  <span>Usar Cámara Nativa del Teléfono</span>
                </button>
              </div>
            </div>
          )}

          {step === 'CAMERA' && (
            <div className="space-y-3">
              {/* Viewfinder with High-Contrast Solar Yellow Frame */}
              <div className="relative rounded-2xl overflow-hidden bg-black border-2 border-slate-700 aspect-4/3 sm:aspect-video max-h-[460px] flex items-center justify-center">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                {!cameraError && (
                  <div className="absolute inset-4 border-2 border-dashed border-[#FACC15] rounded-2xl pointer-events-none flex flex-col items-center justify-between p-2">
                    <span className="px-3 py-1 rounded-full bg-black/85 border-2 border-[#FACC15] text-[#FEF08A] text-xs font-mono font-black flex items-center gap-1.5">
                      <Scan className="w-4 h-4 text-[#FACC15]" />
                      <span>ENCUADRA LA HOJA DEL INSTRUCTIVO</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-black/85 text-white text-[11px] font-mono font-bold">
                      Evita sombras y mantén el texto nítido
                    </span>
                  </div>
                )}
                {cameraError && (
                  <div className="absolute inset-4 bg-white rounded-2xl border-2 border-amber-500 flex flex-col items-center justify-center p-5 text-center gap-3">
                    <AlertTriangle className="w-8 h-8 text-amber-600" />
                    <p className="text-sm font-bold text-slate-900">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="min-h-[56px] px-5 py-3 bg-[#004DB3] text-white font-black text-sm rounded-2xl cursor-pointer"
                    >
                      Abrir Cámara Nativa
                    </button>
                  </div>
                )}
              </div>

              {/* Thumb-Zone Camera Controls (>=52px/60px, gap 8px+) */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={toggleTorch}
                    disabled={!hasTorch}
                    className={`min-h-[52px] px-2 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 border-2 cursor-pointer disabled:opacity-40 ${
                      torchOn
                        ? 'bg-[#FACC15] text-slate-950 border-amber-500'
                        : 'bg-slate-900 text-white border-slate-700'
                    }`}
                  >
                    <Flashlight className="w-5 h-5 shrink-0" />
                    <span>{torchOn ? 'Luz ON' : 'Linterna'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={flipCamera}
                    className="min-h-[52px] px-2 rounded-2xl bg-slate-900 text-white border-2 border-slate-700 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <SwitchCamera className="w-5 h-5 text-[#00A6FF] shrink-0" />
                    <span>Girar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { stopCameraStream(); setStep('SELECT'); }}
                    className="min-h-[52px] px-2 rounded-2xl bg-slate-100 text-slate-950 border-2 border-slate-400 text-xs font-black cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>

                <button
                  type="button"
                  onClick={captureSnapshot}
                  className="w-full min-h-[60px] px-5 py-3 bg-[#6DB300] hover:bg-[#5ea000] text-white text-base font-black rounded-2xl flex items-center justify-center gap-2 cursor-pointer shadow-lg border-2 border-emerald-300"
                >
                  <Camera className="w-6 h-6 shrink-0" />
                  <span>CAPTURAR Y LEER INSTRUCTIVO</span>
                </button>
              </div>
            </div>
          )}

          {step === 'PROCESSING' && (
            <div className="py-14 px-4 bg-white rounded-3xl border-2 border-slate-300 text-center space-y-4">
              <RefreshCw className="w-12 h-12 text-[#004DB3] animate-spin mx-auto" />
              <h4 className="text-lg font-black text-slate-950">Procesando Instructivo (PaddleOCR.js)</h4>
              <p className="text-xs font-mono font-bold text-[#004DB3]">{processingStatusText}</p>
              <div className="w-full max-w-md mx-auto bg-slate-200 rounded-full h-3 overflow-hidden border border-slate-300">
                <div className="bg-[#6DB300] h-full transition-all duration-300" style={{ width: `${processingProgress}%` }} />
              </div>
            </div>
          )}

          {step === 'REVIEW' && (
            <div className="space-y-4">
              {/* Instant High-Contrast Readout Banner */}
              <div className="p-3.5 bg-white border-2 border-[#004DB3] rounded-2xl flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs font-mono font-bold text-slate-600 uppercase block">
                    Instructivo Detectado
                  </span>
                  <strong className="font-mono tabular-field text-xl font-black text-[#004DB3] block truncate">
                    {extractedData.numeroInstructivo || 'PENDIENTE DE INGRESO'}
                  </strong>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-blue-50 border-2 border-[#004DB3] text-xs font-mono tabular-field font-black text-[#004DB3] shrink-0">
                  {extractedData.foliosDetalle?.length || 0} folios
                </span>
              </div>

              {/* 1-Column High-Contrast Review Panel (REVIEW / NOT_FOUND on top) */}
              <OcrFieldValidationPanel
                fields={defaultValidationFields}
                values={{
                  numeroInstructivo: extractedData.numeroInstructivo,
                  exportadora: extractedData.exportadora,
                  cliente: extractedData.cliente,
                  planta: extractedData.planta,
                  consignatario: extractedData.consignatario,
                  booking: extractedData.booking,
                  numeroContenedor: extractedData.numeroContenedor,
                  especie: extractedData.especie,
                  variedad: extractedData.variedad,
                  cantidadPallets: extractedData.palletsSolicitados,
                  cantidadCajas: extractedData.cajasSolicitadas,
                  tipoEmbalaje: extractedData.tipoEmbalaje,
                  nave: extractedData.nave,
                  naviera: extractedData.naviera,
                  puertoZarpe: extractedData.puertoZarpe,
                  puertoArribo: extractedData.puertoArribo
                }}
                onChangeValue={(key, val) => {
                  setExtractedData(prev => {
                    if (key === 'cantidadPallets') return { ...prev, palletsSolicitados: parseInt(val, 10) || undefined };
                    if (key === 'cantidadCajas') return { ...prev, cajasSolicitadas: parseInt(val, 10) || undefined };
                    return { ...prev, [key]: val };
                  });
                }}
                originalImageUrl={selectedFile?.previewUrl}
                profileUsed={profileUsed}
                operatorConfirmed={operatorConfirmed}
                onToggleOperatorConfirmed={setOperatorConfirmed}
                requiredKeys={['numeroInstructivo', 'exportadora']}
              />

              {/* Folios Extraídos del Instructivo (High-Contrast + Tabular Nums) */}
              {extractedData.foliosDetalle && extractedData.foliosDetalle.length > 0 && (
                <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-emerald-900 flex items-center gap-1.5 text-sm">
                      <Layers className="w-4 h-4 text-emerald-700" />
                      Detalle de Folios Reconocidos ({extractedData.foliosDetalle.length})
                    </span>
                    <span className="text-[11px] font-mono font-bold text-slate-600">Se vincularán en andén</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto">
                    {extractedData.foliosDetalle.map((f, i) => (
                      <div key={i} className="p-3 bg-slate-50 border-2 border-slate-300 rounded-xl text-xs flex items-center justify-between">
                        <span className="font-mono tabular-field font-black text-sm text-slate-950">{f.folio}</span>
                        <span className="font-mono tabular-field font-bold text-slate-700">
                          {f.cajas ? `${f.cajas} cj` : 'S/D'} {f.calibre ? `· ${f.calibre}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Sticky en Zona del Pulgar (>=56px, >=8px gap) */}
        <div className="sticky bottom-0 p-3.5 sm:p-5 border-t-2 border-slate-300 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 z-20 safe-area-pb shadow-[0_-6px_18px_rgba(15,23,42,0.12)]">
          {step === 'REVIEW' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('SELECT')}
                className="w-full sm:w-auto min-h-[56px] px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-950 border-2 border-slate-400 rounded-2xl text-sm font-black cursor-pointer"
              >
                ← Cargar otro documento
              </button>
              <button
                id="btn-confirm-apply-ocr-instructivo"
                type="button"
                disabled={!operatorConfirmed || !extractedData.numeroInstructivo?.trim()}
                onClick={handleConfirm}
                className="w-full sm:w-auto min-h-[56px] px-6 py-3 bg-[#6DB300] hover:bg-[#5ea000] disabled:bg-slate-300 text-white disabled:text-slate-600 rounded-2xl text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed shadow-md"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Confirmar y Aplicar Instructivo</span>
              </button>
            </>
          ) : (
            <span className="text-xs font-semibold text-slate-700">
              Ningún dato no reconocido será inventado ni guardado sin confirmación del operador.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
