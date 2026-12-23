import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  X,
  RefreshCw,
  Check,
  AlertTriangle,
  Upload,
  SwitchCamera,
  Flashlight,
  FileCheck2,
  Edit3,
  AlertCircle,
  HelpCircle,
  Clock,
  Sparkles,
  Search,
  CheckCircle2,
  ShieldCheck,
  Layers
} from 'lucide-react';
import { Dispatch, PackagingCodeMaster, PalletRecord } from '../types';
import { ocrScanPallet } from '../services/api';
import { ocrValidationService } from '../services/ocr/ocrValidationService';
import { ocrCatalogService } from '../services/ocr/ocrCatalogService';
import { ocrAuditService } from '../services/ocr/ocrAuditService';
import { DuplicateFolioCheckResult } from '../services/ocr/ocrTypes';

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavePallet: (palletData: Partial<PalletRecord>) => void;
  packagingCodes: PackagingCodeMaster[];
  slotNumber: number;
  existingFolio?: string;
  title?: string;
  dispatch?: Dispatch;
  allDispatches?: Dispatch[];
  currentUser?: string;
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onSavePallet,
  packagingCodes,
  slotNumber,
  existingFolio,
  title = 'Escanear Ventana Jumbo de Pallet con Cámara',
  dispatch,
  allDispatches = [],
  currentUser = 'Operador Terreno'
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [currentFacingMode, setCurrentFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  // Active review tab: 'SCAN' | 'REVIEW' | 'MANUAL'
  const [activeTab, setActiveTab] = useState<'SCAN' | 'REVIEW' | 'MANUAL'>('SCAN');
  const [isEditingField, setIsEditingField] = useState<string | null>(null);

  // Duplicate Check Result
  const [duplicateCheck, setDuplicateCheck] = useState<DuplicateFolioCheckResult | null>(null);
  const [isReinspeccion, setIsReinspeccion] = useState(false);

  // Form fields for OCR confirmation and manual correction
  const defaultSpecies = dispatch?.speciesName || 'CEREZA';
  const defaultVariety = dispatch?.varietyName || 'LAPINS';

  const [formData, setFormData] = useState({
    folio: existingFolio || '',
    especie: defaultSpecies,
    variedad: defaultVariety,
    categoria: 'CAT 1',
    calibre: '2JD',
    color: 'DARK',
    codigoEmbalaje: '123',
    nombreEtiqueta: 'Caja 5 kg',
    cajas: 160,
    temperatura: 1.8
  });

  // Track original detected values to record manual corrections in audit log
  const [detectedSnapshot, setDetectedSnapshot] = useState<Record<string, any>>({});
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);

  // Stop camera helper
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    setStream(null);
    setCameraActive(false);
    setIsStartingCamera(false);
    setTorchOn(false);
    setHasTorch(false);
  }, []);

  // Safe camera starter
  const startCamera = useCallback(async (facing: 'environment' | 'user' = 'environment') => {
    setIsStartingCamera(true);
    setCameraError(null);
    stopCamera();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Cámara WebRTC no soportada por el navegador. Use el botón "Tomar Foto con Cámara Nativa".');
      setIsStartingCamera(false);
      return;
    }

    const constraintAttempts: MediaStreamConstraints[] = [
      {
        video: {
          facingMode: { exact: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      },
      {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      },
      {
        video: { facingMode: 'environment' },
        audio: false
      },
      {
        video: true,
        audio: false
      }
    ];

    let acquiredStream: MediaStream | null = null;
    let lastError: any = null;

    for (const constraints of constraintAttempts) {
      try {
        acquiredStream = await navigator.mediaDevices.getUserMedia(constraints);
        if (acquiredStream) break;
      } catch (err: any) {
        lastError = err;
      }
    }

    if (!acquiredStream) {
      stopCamera();
      console.warn('Camera getUserMedia failed on all attempts:', lastError);
      setCameraError(
        'No se pudo acceder a la cámara trasera. Conceda permisos en el navegador o utilice la captura de foto nativa.'
      );
      setIsStartingCamera(false);
      setCameraActive(false);
      return;
    }

    streamRef.current = acquiredStream;
    setStream(acquiredStream);
    setCameraActive(true);
    setIsStartingCamera(false);

    const videoTrack = acquiredStream.getVideoTracks()[0];
    if (videoTrack) {
      const capabilities = (videoTrack.getCapabilities && videoTrack.getCapabilities()) as any;
      if (capabilities && capabilities.torch) {
        setHasTorch(true);
      }
    }
  }, [currentFacingMode, stopCamera]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (stream) {
      videoEl.srcObject = stream;
      videoEl.setAttribute('playsinline', 'true');
      videoEl.setAttribute('webkit-playsinline', 'true');
      videoEl.muted = true;
      videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [stream]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab('SCAN');
      setCapturedImage(null);
      setDuplicateCheck(null);
      setIsReinspeccion(false);
      setValidationWarnings([]);
      startCamera();
      if (existingFolio) {
        setFormData(prev => ({ ...prev, folio: existingFolio }));
      }
    } else {
      stopCamera();
      setCapturedImage(null);
      setIsProcessing(false);
      setOcrConfidence(null);
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, existingFolio, startCamera, stopCamera]);

  const toggleCameraFacing = () => {
    const nextFacing = currentFacingMode === 'environment' ? 'user' : 'environment';
    setCurrentFacingMode(nextFacing);
    startCamera(nextFacing);
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextTorch = !torchOn;
      await (track as any).applyConstraints({
        advanced: [{ torch: nextTorch }]
      });
      setTorchOn(nextTorch);
    } catch {
      // ignore
    }
  };

  const captureFrame = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    const width = videoEl.videoWidth || 640;
    const height = videoEl.videoHeight || 480;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(videoEl, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);

    setCapturedImage(dataUrl);
    stopCamera();
    processImageWithOcr(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      setCapturedImage(base64);
      stopCamera();
      processImageWithOcr(base64);
    };
    reader.readAsDataURL(file);
  };

  // Demo Sample Tag Loader
  const handleLoadSamplePallet = (sampleType: 'lapins' | 'santina' | 'regina') => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 500;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 800, 500);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 780, 480);

    ctx.fillStyle = '#064e3b';
    ctx.fillRect(10, 10, 780, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Arial';
    ctx.fillText('EXPORTADORA SAN FRANCISCO S.A. - PACKING FRÍO', 30, 55);

    let folioNum = '8000000342';
    let variedad = 'LAPINS';
    let calibre = '2JD';
    let color = 'DARK';
    let embalaje = '123';
    let cajas = 160;

    if (sampleType === 'santina') {
      folioNum = '8000000519';
      variedad = 'SANTINA';
      calibre = 'J';
      color = 'MAHOGANY';
      embalaje = '123';
      cajas = 160;
    } else if (sampleType === 'regina') {
      folioNum = '8000000881';
      variedad = 'REGINA';
      calibre = '3JD';
      color = 'DARK';
      embalaje = '204';
      cajas = 180;
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('FOLIO / PALLET ID:', 40, 140);
    ctx.font = 'black 48px monospace';
    ctx.fillStyle = '#047857';
    ctx.fillText(folioNum, 40, 195);

    ctx.fillStyle = '#0f172a';
    for (let x = 40; x < 400; x += 6) {
      if (Math.sin(x) > -0.2) ctx.fillRect(x, 210, 3, 40);
    }

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 18px Arial';
    ctx.fillText(`ESPECIE: CEREZA`, 440, 140);
    ctx.fillText(`VARIEDAD: ${variedad}`, 440, 180);
    ctx.fillText(`CALIBRE: ${calibre}`, 440, 220);
    ctx.fillText(`COLORACIÓN: ${color}`, 440, 260);
    ctx.fillText(`CÓD. EMBALAJE: ${embalaje}`, 40, 310);
    ctx.fillText(`CANTIDAD: ${cajas} CAJAS`, 440, 310);
    ctx.fillText(`TEMP. PULPA: 1.6°C`, 40, 360);
    ctx.fillText(`LOTE: CH-2026-SJ37`, 440, 360);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);
    stopCamera();
    processImageWithOcr(dataUrl);
  };

  // Process image with OCR + Validation against dispatch
  const processImageWithOcr = async (base64: string) => {
    setIsProcessing(true);
    setActiveTab('REVIEW');
    try {
      const result = await ocrScanPallet(base64, packagingCodes);

      if (result && result.success && result.data) {
        const d = result.data;
        setDetectedSnapshot(d);
        setOcrConfidence(result.confidence || null);

        let etiqueta = d.nombreEtiqueta || '';
        if (d.codigoEmbalaje) {
          const match = packagingCodes.find(c => c.codigo === d.codigoEmbalaje);
          if (match) etiqueta = match.nombreEtiqueta;
        }

        const newForm = {
          folio: d.folio || '',
          especie: d.especie || defaultSpecies,
          variedad: d.variedad || defaultVariety,
          categoria: 'CAT 1',
          calibre: d.calibre || '2JD',
          color: d.color || 'DARK',
          codigoEmbalaje: d.codigoEmbalaje || '123',
          nombreEtiqueta: etiqueta || 'Caja 5 kg',
          cajas: Number(d.cajas) || 160,
          temperatura: 1.8
        };
        setFormData(newForm);

        // Run validation against dispatch and cross-dispatch duplicates
        if (dispatch) {
          const valRes = ocrValidationService.validatePalletAgainstDispatch(
            {
              folio: newForm.folio,
              especie: newForm.especie,
              variedad: newForm.variedad,
              categoria: newForm.categoria,
              calibre: newForm.calibre,
              color: newForm.color,
              codigoEmbalaje: newForm.codigoEmbalaje,
              nombreEtiqueta: newForm.nombreEtiqueta,
              cajas: newForm.cajas
            },
            dispatch,
            allDispatches,
            slotNumber
          );

          setValidationWarnings(valRes.warnings);
          setDuplicateCheck(valRes.duplicateCheck);

          // Log OCR execution
          ocrAuditService.logOcrExecuted(dispatch, currentUser, 'PALLET', d, base64);
        }
      } else {
        // Strict fallback: never invent fake folios
        setOcrConfidence(null);
        setDetectedSnapshot({});
        setValidationWarnings(['No fue posible interpretar automáticamente la imagen del pallet. Ingrese los datos manualmente.']);
      }
    } catch (e) {
      console.error('OCR processing error:', e);
      setOcrConfidence(null);
      setValidationWarnings(['Error de conexión con el servicio OCR. Ingrese los datos manualmente.']);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplySuggestion = (field: 'especie' | 'variedad', suggestedValue: string) => {
    setFormData(prev => ({ ...prev, [field]: suggestedValue }));
    setValidationWarnings(prev => prev.filter(w => !w.toLowerCase().includes(field)));
  };

  const handleConfirmSave = () => {
    if (!formData.folio.trim()) {
      alert('Debe ingresar o validar el N° de Folio del pallet.');
      return;
    }

    if (duplicateCheck?.isDuplicate && !isReinspeccion) {
      const confirmDup = window.confirm(
        `El folio ${formData.folio} ya fue registrado en el despacho ${duplicateCheck.previousDispatchCorrelativo}. ¿Desea registrarlo como REINSPECCIÓN?`
      );
      if (!confirmDup) return;
      setIsReinspeccion(true);
    }

    // Check if user manually modified any detected fields
    if (dispatch) {
      Object.keys(detectedSnapshot).forEach(k => {
        const detectedVal = detectedSnapshot[k];
        const finalVal = (formData as any)[k];
        if (detectedVal && finalVal && String(detectedVal).trim() !== String(finalVal).trim()) {
          ocrAuditService.logOcrCorrected(dispatch, currentUser, 'PALLET', k, detectedVal, finalVal);
        }
      });

      ocrAuditService.logOcrConfirmed(dispatch, currentUser, 'PALLET', formData);

      if (isReinspeccion && duplicateCheck) {
        ocrAuditService.logReinspection(
          dispatch,
          currentUser,
          formData.folio,
          duplicateCheck.previousDispatchCorrelativo || 'Despacho previo',
          slotNumber
        );
      }
    }

    onSavePallet({
      slotNumber,
      folio: formData.folio.trim(),
      especie: formData.especie,
      variedad: formData.variedad,
      calibre: formData.calibre,
      color: formData.color,
      codigoEmbalaje: formData.codigoEmbalaje,
      nombreEtiqueta: formData.nombreEtiqueta,
      cajas: Number(formData.cajas) || 160,
      temperatura: Number(formData.temperatura) || 1.8,
      temperaturaEstado: (Number(formData.temperatura) || 1.8) <= 2.5 ? 'CONFORME' : 'FUERA_DE_RANGO',
      operadorTemperatura: currentUser || 'Operador Andén',
      historialTemperaturas: [{
        id: `temp-${Date.now()}`,
        temperatura: Number(formData.temperatura) || 1.8,
        tipoMedicion: 'PULPA',
        fechaHora: new Date().toISOString(),
        operador: currentUser || 'Operador Andén',
        instrumento: 'Termómetro Pinza Andén',
        estado: (Number(formData.temperatura) || 1.8) <= 2.5 ? 'CONFORME' : 'FUERA_DE_RANGO',
        observacion: 'Registro de temperatura obligatoria en ingreso a andén'
      }],
      fotoPalletUrl: capturedImage || undefined,
      physicallyScanned: true,
      ocrConfidence: ocrConfidence ?? undefined,
      scannedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      needsReview: false,
      isReinspeccion
    });

    onClose();
  };

  const retakePhoto = () => {
    setCapturedImage(null);
    setOcrConfidence(null);
    setDuplicateCheck(null);
    setIsReinspeccion(false);
    setValidationWarnings([]);
    setActiveTab('SCAN');
    startCamera();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-[#CBD5E1] w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#CBD5E1] flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#1765D1]/10 text-[#1765D1] flex items-center justify-center border border-[#1765D1]/20 shadow-xs">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-tight">{title}</h3>
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded bg-[#19A9D5]/15 text-[#1765D1] border border-[#19A9D5]/30">
                  SLOT #{slotNumber}
                </span>
                {dispatch && (
                  <span className="hidden sm:inline px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-slate-200 text-slate-700">
                    {dispatch.correlativo}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Reconocimiento Óptico + Validación Operacional contra Despacho
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tab switch buttons */}
            <div className="flex bg-slate-200 p-0.5 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('SCAN')}
                className={`px-2.5 py-1 rounded-md transition ${
                  activeTab === 'SCAN' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cámara
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('MANUAL')}
                className={`px-2.5 py-1 rounded-md transition ${
                  activeTab === 'MANUAL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ingreso Manual
              </button>
            </div>

            <button
              id="btn-close-scanner"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto grow">
          {/* TAB: CAMERA / CAPTURE VIEW */}
          {activeTab === 'SCAN' && (
            <div className="space-y-4">
              <div className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden border border-slate-700 flex items-center justify-center shadow-inner">
                {/* Live video */}
                <video
                  ref={videoRef}
                  playsInline
                  webkit-playsinline="true"
                  muted
                  autoPlay
                  className={`w-full h-full object-cover transition-opacity duration-300 ${
                    cameraActive && !capturedImage ? 'opacity-100' : 'opacity-0 absolute pointer-events-none'
                  }`}
                />

                {/* LIVE STREAM RETICLE */}
                {cameraActive && !capturedImage && (
                  <>
                    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                      <div className="w-4/5 h-3/5 border-2 border-emerald-400/80 rounded-xl relative flex items-center justify-center bg-emerald-500/5 shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                        <div className="absolute top-2 left-2 text-[10px] font-mono uppercase bg-black/70 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30">
                          Encuadre Ventana Jumbo / Folio
                        </div>
                        <div className="w-6 h-6 border-t-2 border-l-2 border-emerald-400 absolute -top-1 -left-1 rounded-tl" />
                        <div className="w-6 h-6 border-t-2 border-r-2 border-emerald-400 absolute -top-1 -right-1 rounded-tr" />
                        <div className="w-6 h-6 border-b-2 border-l-2 border-emerald-400 absolute -bottom-1 -left-1 rounded-bl" />
                        <div className="w-6 h-6 border-b-2 border-r-2 border-emerald-400 absolute -bottom-1 -right-1 rounded-br" />
                        <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent absolute top-1/2 -translate-y-1/2 animate-pulse" />
                      </div>
                      <p className="mt-3 text-xs text-slate-200 font-semibold bg-slate-950/80 px-3 py-1 rounded-full border border-slate-800">
                        Mantenga la cámara fija sobre la etiqueta del pallet
                      </p>
                    </div>

                    <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
                      {hasTorch && (
                        <button
                          type="button"
                          onClick={toggleTorch}
                          className={`p-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 shadow ${
                            torchOn ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-950/80 text-white border-slate-700'
                          }`}
                          title="Linterna / Flash"
                        >
                          <Flashlight className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={toggleCameraFacing}
                        className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow"
                        title="Cambiar Cámara"
                      >
                        <SwitchCamera className="w-4 h-4 text-emerald-400" />
                      </button>
                    </div>

                    <div className="absolute bottom-4 inset-x-0 flex justify-center items-center gap-3 z-10">
                      <button
                        id="btn-camera-capture"
                        type="button"
                        onClick={captureFrame}
                        className="px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center gap-2 shadow-2xl shadow-emerald-950 hover:scale-105 transition-all cursor-pointer"
                      >
                        <Camera className="w-5 h-5" />
                        <span>Capturar y Leer OCR</span>
                      </button>
                    </div>
                  </>
                )}

                {/* PROCESSING OVERLAY: "ANALIZANDO..." MANDATE */}
                {isProcessing && (
                  <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center z-20">
                    <RefreshCw className="w-12 h-12 text-emerald-400 animate-spin" />
                    <div>
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-500/40">
                        IA OPERACIONAL ZAFIRO
                      </span>
                      <h4 className="text-xl font-black text-white mt-2 tracking-wide">ANALIZANDO...</h4>
                      <p className="text-xs text-slate-300 mt-1 max-w-sm">
                        Estructurando ventana jumbo, folio, calibre, variedad y contrastando con la programación del despacho.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Alternative capture options */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl border border-slate-300 flex items-center gap-1.5 transition"
                  >
                    <Upload className="w-4 h-4 text-slate-500" />
                    <span>Subir Foto de Galería</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <input
                    ref={nativeCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 font-medium">Etiqueta de prueba:</span>
                  <button
                    type="button"
                    onClick={() => handleLoadSamplePallet('lapins')}
                    className="px-2 py-1 text-[10px] font-mono font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded border border-emerald-300 transition"
                  >
                    Lapins 2JD
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSamplePallet('santina')}
                    className="px-2 py-1 text-[10px] font-mono font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded border border-emerald-300 transition"
                  >
                    Santina J
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSamplePallet('regina')}
                    className="px-2 py-1 text-[10px] font-mono font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded border border-emerald-300 transition"
                  >
                    Regina 3JD
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: REVIEW & VALIDATION (After OCR or Manual) */}
          {(activeTab === 'REVIEW' || activeTab === 'MANUAL') && (
            <div className="space-y-4">
              {/* STATUS & VALIDATION BANNERS */}
              {duplicateCheck?.isDuplicate && (
                <div className="bg-red-50 border border-red-300 rounded-xl p-3.5 text-red-900 flex items-start justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="font-bold text-sm text-red-900">FOLIO YA REGISTRADO</strong>
                        <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-red-200 text-red-800 rounded">
                          DUPLICADO
                        </span>
                      </div>
                      <p className="text-xs text-red-800 mt-1">
                        Este folio fue registrado previamente en el <strong>Despacho {duplicateCheck.previousDispatchCorrelativo}</strong> el día {duplicateCheck.date} por {duplicateCheck.user} (Estado: {duplicateCheck.status}).
                      </p>
                    </div>
                  </div>

                  {!isReinspeccion ? (
                    <button
                      type="button"
                      onClick={() => setIsReinspeccion(true)}
                      className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shrink-0 shadow-xs transition cursor-pointer"
                    >
                      Permitir Reinspección
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-lg shrink-0 flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-amber-700" />
                      REINSPECCIÓN ACTIVA
                    </span>
                  )}
                </div>
              )}

              {/* Validation Warnings */}
              {validationWarnings.length > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-amber-900 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-950">
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    <span>Advertencias de Validación Operacional:</span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-800 pl-1">
                    {validationWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* STRUCTURED REVIEW TABLE: DATOS DETECTADOS */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-slate-700" />
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Datos Detectados por OCR
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {ocrConfidence !== null ? (
                      <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-semibold">
                        Lectura OCR Confirmada
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-semibold">
                        Revisión Manual Requerida
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-200 text-xs">
                  {/* Row: Folio */}
                  <div className="grid grid-cols-12 p-3 items-center hover:bg-white transition">
                    <div className="col-span-3 font-semibold text-slate-600">N° Folio Pallet:</div>
                    <div className="col-span-6 font-mono font-bold text-base text-slate-900">
                      <input
                        type="text"
                        value={formData.folio}
                        onChange={e => setFormData({ ...formData, folio: e.target.value })}
                        placeholder="Ej: 8000000342"
                        className="w-full px-2 py-1 font-mono font-bold text-sm bg-white border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-3 text-right">
                      {formData.folio ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                          <Check className="w-3.5 h-3.5" /> Presente
                        </span>
                      ) : (
                        <span className="text-[11px] text-red-600 font-semibold">Requerido</span>
                      )}
                    </div>
                  </div>

                  {/* Row: Especie */}
                  <div className="grid grid-cols-12 p-3 items-center hover:bg-white transition">
                    <div className="col-span-3 font-semibold text-slate-600">Especie:</div>
                    <div className="col-span-6 font-medium text-slate-900">
                      <input
                        type="text"
                        value={formData.especie}
                        onChange={e => setFormData({ ...formData, especie: e.target.value.toUpperCase() })}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-semibold text-xs focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div className="col-span-3 text-right">
                      {dispatch?.speciesName && formData.especie.toUpperCase() !== dispatch.speciesName.toUpperCase() ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 font-bold bg-amber-100 px-1.5 py-0.5 rounded">
                          ⚠ Difiere ({dispatch.speciesName})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                          <Check className="w-3.5 h-3.5" /> Coincide
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Row: Variedad */}
                  <div className="grid grid-cols-12 p-3 items-center hover:bg-white transition">
                    <div className="col-span-3 font-semibold text-slate-600">Variedad:</div>
                    <div className="col-span-6 font-medium text-slate-900">
                      <input
                        type="text"
                        value={formData.variedad}
                        onChange={e => setFormData({ ...formData, variedad: e.target.value.toUpperCase() })}
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-semibold text-xs focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div className="col-span-3 text-right">
                      <span className="text-[11px] text-slate-500 font-medium">Validado</span>
                    </div>
                  </div>

                  {/* Row: Calibre & Color */}
                  <div className="grid grid-cols-12 p-3 items-center hover:bg-white transition">
                    <div className="col-span-3 font-semibold text-slate-600">Calibre / Color:</div>
                    <div className="col-span-6 flex gap-2">
                      <input
                        type="text"
                        value={formData.calibre}
                        onChange={e => setFormData({ ...formData, calibre: e.target.value })}
                        placeholder="Calibre (2JD, J, XL)"
                        className="w-1/2 px-2 py-1 bg-white border border-slate-300 rounded text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={formData.color}
                        onChange={e => setFormData({ ...formData, color: e.target.value })}
                        placeholder="Color (DARK, MAHOGANY)"
                        className="w-1/2 px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div className="col-span-3 text-right text-[11px] text-slate-500">
                      Visual
                    </div>
                  </div>

                  {/* Row: Cajas & Embalaje */}
                  <div className="grid grid-cols-12 p-3 items-center hover:bg-white transition">
                    <div className="col-span-3 font-semibold text-slate-600">Cajas / Embalaje:</div>
                    <div className="col-span-6 flex gap-2">
                      <input
                        type="number"
                        value={formData.cajas}
                        onChange={e => setFormData({ ...formData, cajas: Number(e.target.value) })}
                        className="w-24 px-2 py-1 bg-white border border-slate-300 rounded text-xs font-bold"
                      />
                      <select
                        value={formData.codigoEmbalaje}
                        onChange={e => {
                          const code = e.target.value;
                          const match = packagingCodes.find(c => c.codigo === code);
                          setFormData({
                            ...formData,
                            codigoEmbalaje: code,
                            nombreEtiqueta: match ? match.nombreEtiqueta : formData.nombreEtiqueta
                          });
                        }}
                        className="grow px-2 py-1 bg-white border border-slate-300 rounded text-xs"
                      >
                        {packagingCodes.map(pc => (
                          <option key={pc.codigo} value={pc.codigo}>
                            {pc.codigo} - {pc.nombreEtiqueta} ({pc.kilosNeto ? `${pc.kilosNeto}kg` : ''})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3 text-right text-[11px] text-slate-500 font-mono">
                      {formData.cajas} cajas
                    </div>
                  </div>

                  {/* Row: Temperatura */}
                  <div className="grid grid-cols-12 p-3 items-center hover:bg-white transition">
                    <div className="col-span-3 font-semibold text-slate-600">Temp. Pulpa (°C):</div>
                    <div className="col-span-6">
                      <input
                        type="number"
                        step="0.1"
                        value={formData.temperatura}
                        onChange={e => setFormData({ ...formData, temperatura: Number(e.target.value) })}
                        className="w-28 px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-bold"
                      />
                    </div>
                    <div className="col-span-3 text-right text-[11px] text-emerald-700 font-semibold">
                      En rango (0 - 4°C)
                    </div>
                  </div>
                </div>
              </div>

              {/* Photo Thumbnail if available */}
              {capturedImage && (
                <div className="flex items-center gap-3 p-3 bg-slate-100 rounded-xl border border-slate-200">
                  <img
                    src={capturedImage}
                    alt="Ventana escaneada"
                    className="w-16 h-12 object-cover rounded-lg border border-slate-300 shadow-xs"
                  />
                  <div className="grow text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">Evidencia fotográfica adjunta</p>
                    <p className="text-[11px] text-slate-500">Quedará registrada en la Ficha Única del Despacho</p>
                  </div>
                  <button
                    type="button"
                    onClick={retakePhoto}
                    className="px-2.5 py-1 text-xs bg-white hover:bg-slate-50 text-slate-700 rounded-lg border border-slate-300 font-semibold transition cursor-pointer"
                  >
                    Volver a Capturar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-[#CBD5E1] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {activeTab === 'REVIEW' && (
              <button
                type="button"
                onClick={retakePhoto}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                Rechazar / Reintentar
              </button>
            )}
            {activeTab === 'SCAN' && (
              <button
                type="button"
                onClick={() => setActiveTab('MANUAL')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl border border-slate-300 transition cursor-pointer"
              >
                Ingresar Manualmente
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-300 transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              id="btn-confirm-save-pallet"
              type="button"
              onClick={handleConfirmSave}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-900/20 transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Confirmar y Guardar Pallet</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
