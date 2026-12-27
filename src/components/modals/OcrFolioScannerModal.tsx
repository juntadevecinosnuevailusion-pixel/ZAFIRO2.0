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
  AlertCircle,
  HelpCircle,
  Sparkles,
  ShieldCheck,
  Hash,
  ZoomIn,
  ZoomOut,
  Focus,
  Maximize2,
  Scan,
  Sliders,
  CheckCircle2,
  Eye,
  Crosshair,
  RotateCw,
  FileText
} from 'lucide-react';
import { Dispatch, PackagingCodeMaster } from '../../types';
import { ocrScanFolio, FolioCandidate, FolioOcrResponse } from '../../services/api';
import { ImagePreprocessingOptions, BoundingBox, ValidatedOcrField } from '../../services/ocr/ocrTypes';
import { getJumboLabelProfiles } from '../../services/ocr/jumboLabelProfiles';
import { OcrFieldValidationPanel } from '../ocr/OcrFieldValidationPanel';

export interface ScannedFolioResult {
  folio: string;
  especie?: string;
  variedad?: string;
  calibre?: string;
  color?: string;
  tipoEmbalaje?: string;
  codigoEmbalaje?: string;
  nombreEtiqueta?: string;
  cajas?: number;
  productor?: string;
  csg?: string;
  lote?: string;
  temperatura?: number;
  ocrConfidence?: number;
  slotNumber?: number;
  fotoUrl?: string;
  source: 'OCR' | 'MANUAL';
}

interface OcrFolioScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmFolio: (result: ScannedFolioResult) => void;
  onSwitchToInstructivo?: () => void;
  targetSlotNumber?: number;
  existingFolio?: string;
  dispatch?: Dispatch;
  allDispatches?: Dispatch[];
  packagingCodes?: PackagingCodeMaster[];
  title?: string;
}

export const OcrFolioScannerModal: React.FC<OcrFolioScannerModalProps> = ({
  isOpen,
  onClose,
  onConfirmFolio,
  onSwitchToInstructivo,
  targetSlotNumber,
  existingFolio = '',
  dispatch,
  allDispatches = [],
  packagingCodes = [],
  title = 'OCR de Folios en Terreno'
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewfinderRef = useRef<HTMLDivElement | null>(null);
  const guideBoxRef = useRef<HTMLDivElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Flow step: 'CAMERA' | 'REVIEW'
  const [step, setStep] = useState<'CAMERA' | 'REVIEW'>('CAMERA');

  // Camera states
  const [cameraActive, setCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  // Real device hardware capabilities
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [hasHardwareZoom, setHasHardwareZoom] = useState(false);
  const [zoomRange, setZoomRange] = useState({ min: 1, max: 4, step: 0.1 });
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [digitalZoomLevel, setDigitalZoomLevel] = useState<number>(1);
  const [hasFocusControl, setHasFocusControl] = useState(false);
  const [focusStatus, setFocusStatus] = useState<string>('Enfoque Automático');
  const [isRefocusing, setIsRefocusing] = useState(false);
  const [streamResolution, setStreamResolution] = useState<{ width: number; height: number } | null>(null);

  // Capture effect & options
  const [shutterEffect, setShutterEffect] = useState(false);
  const [cropToGuide, setCropToGuide] = useState(false); // Mode: Full Frame or ROI
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedResolution, setCapturedResolution] = useState<{ width: number; height: number } | null>(null);

  // Processing & OCR States
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('Analizando etiqueta con PaddleOCR.js local...');
  const [ocrResponse, setOcrResponse] = useState<FolioOcrResponse | null>(null);

  // Multiple detected numbers (Ambiguity handling)
  const [candidateNumbers, setCandidateNumbers] = useState<FolioCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);

  // Form Fields (Sin inventar valores por defecto; Folio estrictamente string para conservar ceros iniciales)
  const [folioValue, setFolioValue] = useState<string>(existingFolio || '');
  const [especie, setEspecie] = useState<string>('');
  const [variedad, setVariedad] = useState<string>('');
  const [calibre, setCalibre] = useState<string>('');
  const [color, setColor] = useState<string>('');
  const [cajas, setCajas] = useState<number>(0);
  const [tipoEmbalaje, setTipoEmbalaje] = useState<string>('');
  const [codigoEmbalaje, setCodigoEmbalaje] = useState<string>('');
  const [nombreEtiqueta, setNombreEtiqueta] = useState<string>('');
  const [productor, setProductor] = useState<string>('');
  const [csg, setCsg] = useState<string>('');
  const [lote, setLote] = useState<string>('');
  const [temperatura, setTemperatura] = useState<number | undefined>(undefined);
  const [slot, setSlot] = useState<number>(targetSlotNumber || 1);

  // Perfiles configurables Ventana Jumbo, orientación y confirmación obligatoria
  const [jumboProfiles] = useState(() => getJumboLabelProfiles());
  const [selectedProfileId, setSelectedProfileId] = useState<string>('jumbo-chile-standard');
  const [rotateAngle, setRotateAngle] = useState<number>(0);
  const [validatedFields, setValidatedFields] = useState<Record<string, ValidatedOcrField<any>>>({});
  const [operatorConfirmed, setOperatorConfirmed] = useState<boolean>(false);

  // Recognition tracking for UI highlighting
  const [reconocido, setReconocido] = useState<boolean>(false);
  const [camposNoReconocidos, setCamposNoReconocidos] = useState<string[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [previewZoomModal, setPreviewZoomModal] = useState(false);

  // Determine next empty slot in dispatch
  const getNextAvailableSlot = useCallback(() => {
    if (targetSlotNumber) return targetSlotNumber;
    const emptyPallet = dispatch?.pallets?.find(p => !p.folio || p.folio.trim() === '');
    if (emptyPallet) return emptyPallet.slotNumber;
    const filledCount = dispatch?.pallets?.filter(p => p.folio && p.folio.trim() !== '').length || 0;
    return filledCount < (dispatch?.palletsCount || 20) ? filledCount + 1 : 1;
  }, [targetSlotNumber, dispatch?.pallets, dispatch?.palletsCount]);

  // Stop camera helper: ensure all media tracks are completely released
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
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsStartingCamera(false);
    setTorchOn(false);
    setHasTorch(false);
    setHasHardwareZoom(false);
    setStreamResolution(null);
  }, []);

  // Professional Camera Starter with High Resolution Constraints
  const startCamera = useCallback(async (facing: 'environment' | 'user' = facingMode) => {
    setIsStartingCamera(true);
    setCameraError(null);
    stopCamera();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Cámara WebRTC no disponible en este navegador o contexto inseguro (requiere HTTPS/localhost).');
      setIsStartingCamera(false);
      return;
    }

    // Progressive resolution constraints: Try Full HD (1920x1080) first, then fallback to HD (1280x720)
    const constraintProfiles: MediaTrackConstraints[] = [
      {
        facingMode: { ideal: facing },
        width: { ideal: 1920, min: 1280 },
        height: { ideal: 1080, min: 720 },
        frameRate: { ideal: 30, min: 15 }
      },
      {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      {
        facingMode: { ideal: facing }
      }
    ];

    let activeStream: MediaStream | null = null;
    let streamErr: any = null;

    for (const constraints of constraintProfiles) {
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: constraints,
          audio: false
        });
        if (activeStream) break;
      } catch (err: any) {
        streamErr = err;
      }
    }

    if (!activeStream) {
      console.warn('Error starting camera stream with profiles:', streamErr);
      setCameraError('No se pudo acceder a la cámara en vivo. Verifique los permisos del navegador o use la cámara nativa de su teléfono.');
      setIsStartingCamera(false);
      setCameraActive(false);
      return;
    }

    streamRef.current = activeStream;

    if (videoRef.current) {
      videoRef.current.srcObject = activeStream;
      try {
        await videoRef.current.play();
      } catch (playErr) {
        console.warn('Video play error:', playErr);
      }
    }

    setCameraActive(true);
    setIsStartingCamera(false);

    // Inspect real hardware capabilities
    try {
      const videoTrack = activeStream.getVideoTracks()[0];
      const settings = videoTrack.getSettings ? videoTrack.getSettings() : {};
      if (settings.width && settings.height) {
        setStreamResolution({ width: settings.width, height: settings.height });
      }

      const capabilities: any = videoTrack.getCapabilities ? videoTrack.getCapabilities() : {};

      // 1. Torch / Flashlight capability
      if (capabilities.torch) {
        setHasTorch(true);
      } else {
        setHasTorch(false);
      }

      // 2. Hardware Zoom capability
      if (capabilities.zoom) {
        setHasHardwareZoom(true);
        setZoomRange({
          min: capabilities.zoom.min || 1,
          max: capabilities.zoom.max || 5,
          step: capabilities.zoom.step || 0.1
        });
        setZoomLevel(capabilities.zoom.min || 1);
      } else {
        setHasHardwareZoom(false);
        setZoomRange({ min: 1, max: 3, step: 0.1 });
        setZoomLevel(1);
      }

      // 3. Auto Focus capability
      if (capabilities.focusMode && Array.isArray(capabilities.focusMode)) {
        setHasFocusControl(true);
        if (capabilities.focusMode.includes('continuous')) {
          try {
            await (videoTrack as any).applyConstraints({
              advanced: [{ focusMode: 'continuous' }]
            });
            setFocusStatus('AF Continuo');
          } catch {
            setFocusStatus('AF Estándar');
          }
        }
      } else {
        setHasFocusControl(false);
        setFocusStatus('Enfoque Automático');
      }
    } catch (capErr) {
      console.warn('Capability inspection error:', capErr);
    }
  }, [facingMode, stopCamera]);

  // Apply Hardware or Digital Zoom
  const handleApplyZoom = async (newZoom: number) => {
    const clamped = Math.max(zoomRange.min, Math.min(zoomRange.max, newZoom));
    setZoomLevel(clamped);

    if (hasHardwareZoom && streamRef.current) {
      try {
        const track = streamRef.current.getVideoTracks()[0];
        await (track as any).applyConstraints({
          advanced: [{ zoom: clamped }]
        });
      } catch (err) {
        console.warn('Hardware zoom error, fallback to digital zoom:', err);
        setDigitalZoomLevel(clamped);
      }
    } else {
      // Digital zoom preview
      setDigitalZoomLevel(clamped);
    }
  };

  // Re-focus / Tap to focus trigger
  const handleTriggerRefocus = async () => {
    if (!streamRef.current) return;
    setIsRefocusing(true);
    try {
      const track = streamRef.current.getVideoTracks()[0];
      const capabilities: any = track.getCapabilities ? track.getCapabilities() : {};
      if (capabilities.focusMode) {
        // Toggle focus constraint to force camera motor to recalculate contrast
        await (track as any).applyConstraints({
          advanced: [{ focusMode: 'single-shot' }]
        });
        setTimeout(async () => {
          try {
            await (track as any).applyConstraints({
              advanced: [{ focusMode: 'continuous' }]
            });
          } catch {
            // ignore
          }
          setIsRefocusing(false);
        }, 400);
      } else {
        setTimeout(() => setIsRefocusing(false), 500);
      }
    } catch {
      setIsRefocusing(false);
    }
  };

  // Toggle Torch
  const toggleTorch = async () => {
    if (!streamRef.current) return;
    try {
      const track = streamRef.current.getVideoTracks()[0];
      const newTorch = !torchOn;
      await (track as any).applyConstraints({
        advanced: [{ torch: newTorch }]
      });
      setTorchOn(newTorch);
    } catch (e) {
      console.warn('Torch toggle error:', e);
    }
  };

  // Flip Camera
  const flipCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  // Initialize or reset when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('CAMERA');
      setCapturedImage(null);
      setOcrResponse(null);
      setCandidateNumbers([]);
      setSelectedCandidate(null);
      setFolioValue(existingFolio || '');
      setEspecie('');
      setVariedad('');
      setCalibre('');
      setColor('');
      setCajas(0);
      setTipoEmbalaje('');
      setCodigoEmbalaje('');
      setNombreEtiqueta('');
      setProductor('');
      setCsg('');
      setLote('');
      setTemperatura(undefined);
      setValidatedFields({});
      setOperatorConfirmed(false);
      setRotateAngle(0);
      setDuplicateWarning(null);
      const initialSlot = targetSlotNumber || getNextAvailableSlot();
      setSlot(initialSlot);
      setDigitalZoomLevel(1);
      startCamera('environment');
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, existingFolio, targetSlotNumber, getNextAvailableSlot, startCamera, stopCamera]);

  // Feedback háptico inmediato para terreno con guantes (detección OK vs duplicado)
  const triggerHaptic = useCallback((pattern: number | number[]) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore if unsupported
    }
  }, []);

  // Duplicate check when folioValue changes
  useEffect(() => {
    const clean = folioValue.trim();
    if (!clean) {
      setDuplicateWarning(null);
      return;
    }

    // 1. Check in active dispatch pallets
    if (dispatch?.pallets) {
      const alreadyInDispatch = dispatch.pallets.some(
        p => p && p.folio && p.folio.trim() === clean && (targetSlotNumber ? p.slotNumber !== targetSlotNumber : true)
      );
      if (alreadyInDispatch) {
        setDuplicateWarning(`¡ATENCIÓN! El folio "${clean}" ya está asignado a otro pallet dentro de este mismo despacho.`);
        triggerHaptic([120, 60, 120, 60, 160]);
        return;
      }
    }

    // 2. Check in all historical dispatches
    if (allDispatches && allDispatches.length > 0) {
      const pastMatch = allDispatches.find(
        d => d && d.id !== dispatch?.id && d.pallets?.some(p => p && p.folio && p.folio.trim() === clean)
      );
      if (pastMatch) {
        setDuplicateWarning(`¡ADVERTENCIA DE DUPLICADO! El folio "${clean}" figura despachado en el embarque ${pastMatch.correlativo || pastMatch.id}.`);
        triggerHaptic([120, 60, 120, 60, 160]);
        return;
      }
    }

    setDuplicateWarning(null);
  }, [folioValue, dispatch, allDispatches, targetSlotNumber, triggerHaptic]);

  // Process captured image via OCR (with orientation correction, adaptive contrast, profile selection)
  const processImageWithOcr = async (base64Img: string, cropBox?: BoundingBox, customAngle?: number) => {
    stopCamera();
    setCapturedImage(base64Img);
    setOperatorConfirmed(false);
    setIsProcessing(true);
    setProcessingStatus('Preprocesando orientación/contraste y ejecutando PaddleOCR.js Ventana Jumbo...');

    const preprocessOpts: ImagePreprocessingOptions = {
      contrast: 1.25,
      adaptiveContrast: true,
      sharpen: true,
      rotateAngle: customAngle ?? rotateAngle,
      autoDetectLabelRegion: !cropToGuide,
      cropBox: cropToGuide && cropBox ? cropBox : undefined
    };

    try {
      const result = await ocrScanFolio(base64Img, packagingCodes, preprocessOpts, selectedProfileId);
      setOcrResponse(result);
      setValidatedFields(result.validatedFields || {});

      const comp = result.datosComplementarios || {};
      setEspecie(comp.especie || '');
      setVariedad(comp.variedad || '');
      setCalibre(comp.calibre || '');
      setColor(comp.color || '');
      setCajas(comp.cajas && Number(comp.cajas) > 0 ? Number(comp.cajas) : 0);
      setTipoEmbalaje(comp.tipoEmbalaje || comp.nombreEtiqueta || '');
      setCodigoEmbalaje(comp.codigoEmbalaje || '');
      setNombreEtiqueta(comp.nombreEtiqueta || comp.tipoEmbalaje || '');
      setProductor(comp.productor || '');
      setCsg(comp.csg || '');
      setLote(comp.lote || '');
      setTemperatura(
        comp.temperatura !== undefined && comp.temperatura !== null && !isNaN(Number(comp.temperatura))
          ? Number(comp.temperatura)
          : undefined
      );

      if (result && result.folio) {
        const detectedFolioStr = String(result.folio).trim();
        setFolioValue(detectedFolioStr);
        setReconocido(true);
        triggerHaptic([45, 30, 65]);
        setSelectedCandidate(detectedFolioStr);
        setCandidateNumbers(
          Array.isArray(result.posiblesFolios) && result.posiblesFolios.length > 0
            ? result.posiblesFolios
            : [{ numero: detectedFolioStr, confianza: result.confianza || 'MEDIA', descripcion: 'Folio principal detectado' }]
        );
        setCamposNoReconocidos(result.camposNoReconocidos || []);
      } else {
        setReconocido(false);
        setFolioValue('');
        setCandidateNumbers(result.posiblesFolios || []);
        setCamposNoReconocidos(
          result.camposNoReconocidos || ['folio', 'especie', 'variedad', 'calibre', 'color', 'codigoEmbalaje', 'cajas']
        );
      }

      setStep('REVIEW');
    } catch (err: any) {
      console.warn('Error processing folio image:', err);
      setReconocido(false);
      setCamposNoReconocidos(['folio', 'especie', 'variedad', 'calibre', 'cajas']);
      setStep('REVIEW');
    } finally {
      setIsProcessing(false);
    }
  };

  // High-Resolution Native Frame Capture
  const handleSnapCamera = () => {
    if (!videoRef.current || !cameraActive) return;
    const video = videoRef.current;

    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      console.warn('Video not ready for capture');
      return;
    }

    // Trigger visual shutter flash
    setShutterEffect(true);
    setTimeout(() => setShutterEffect(false), 140);

    const nativeWidth = video.videoWidth;
    const nativeHeight = video.videoHeight;

    const canvas = document.createElement('canvas');
    canvas.width = nativeWidth;
    canvas.height = nativeHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(video, 0, 0, nativeWidth, nativeHeight);

    // High quality JPEG (0.95) preserving dot-matrix and print resolution
    const highResDataUrl = canvas.toDataURL('image/jpeg', 0.95);
    setCapturedResolution({ width: nativeWidth, height: nativeHeight });

    // Calculate ROI crop box relative to guide overlay if enabled
    let calculatedCropBox: BoundingBox | undefined = undefined;
    if (cropToGuide && viewfinderRef.current && guideBoxRef.current) {
      const vRect = viewfinderRef.current.getBoundingClientRect();
      const gRect = guideBoxRef.current.getBoundingClientRect();

      const scaleX = nativeWidth / vRect.width;
      const scaleY = nativeHeight / vRect.height;

      const relX = Math.max(0, (gRect.left - vRect.left) * scaleX);
      const relY = Math.max(0, (gRect.top - vRect.top) * scaleY);
      const relW = Math.min(nativeWidth - relX, gRect.width * scaleX);
      const relH = Math.min(nativeHeight - relY, gRect.height * scaleY);

      calculatedCropBox = {
        x: Math.round(relX),
        y: Math.round(relY),
        width: Math.round(relW),
        height: Math.round(relH)
      };
    }

    processImageWithOcr(highResDataUrl, calculatedCropBox);
  };

  // Upload file / native camera handler
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      processImageWithOcr(base64);
    };
    reader.readAsDataURL(file);
  };

  // Confirm and transfer folio (requires explicit operator verification)
  const handleConfirmAndSave = () => {
    const cleanFolio = folioValue.trim();
    if (!cleanFolio) {
      alert('Por favor ingrese o confirme el número de folio antes de guardar.');
      return;
    }
    if (!operatorConfirmed) {
      alert('Debe marcar la casilla de Confirmación del Operador antes de guardar los datos OCR.');
      return;
    }

    onConfirmFolio({
      folio: cleanFolio,
      especie: especie.trim() || undefined,
      variedad: variedad.trim() || undefined,
      calibre: calibre.trim() || undefined,
      color: color.trim() || undefined,
      tipoEmbalaje: tipoEmbalaje.trim() || undefined,
      codigoEmbalaje: codigoEmbalaje.trim() || undefined,
      nombreEtiqueta: nombreEtiqueta.trim() || tipoEmbalaje.trim() || undefined,
      cajas: cajas > 0 ? cajas : undefined,
      productor: productor.trim() || undefined,
      csg: csg.trim() || undefined,
      lote: lote.trim() || undefined,
      temperatura,
      ocrConfidence: ocrResponse?.confianza === 'ALTA' ? 0.94 : ocrResponse?.confianza === 'MEDIA' ? 0.74 : 0.5,
      slotNumber: slot,
      fotoUrl: capturedImage || undefined,
      source: reconocido ? 'OCR' : 'MANUAL'
    });

    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-3 md:p-4 bg-slate-950/85 backdrop-blur-md overflow-hidden">
      <div
        id="modal-ocr-folio-scanner"
        className="bg-slate-900 rounded-none sm:rounded-3xl border border-slate-700/80 shadow-2xl w-full h-full sm:h-auto sm:max-w-4xl sm:max-h-[96vh] overflow-hidden flex flex-col my-auto"
      >
        {/* PARTE SUPERIOR: HEADER CON TÍTULO Y ESTADO DE CÁMARA */}
        <div className="bg-gradient-to-r from-[#003882] via-[#004DB3] to-[#002f6c] text-white px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between border-b border-[#003d8f] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-blue-500/30 text-blue-100 px-2 py-0.5 rounded border border-blue-400/30">
                  OCR EN TERRENO • PADDLEOCR
                </span>
                {streamResolution && (
                  <span className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                    {streamResolution.width} × {streamResolution.height} FHD
                  </span>
                )}
                {targetSlotNumber && (
                  <span className="text-[10px] font-mono font-bold bg-amber-400/20 text-amber-200 px-2 py-0.5 rounded">
                    SLOT #{targetSlotNumber}
                  </span>
                )}
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">{title}</h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-blue-200 hover:text-white rounded-xl hover:bg-white/10 transition cursor-pointer"
              title="Cerrar Escáner"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* CONTENIDO PRINCIPAL: PASO 1 CÁMARA / PASO 2 REVISIÓN */}
        <div className="flex-1 overflow-y-auto flex flex-col p-3 sm:p-5 bg-slate-900 text-white">

          {/* PASO 1: VISOR DE CÁMARA GRANDE */}
          {step === 'CAMERA' && (
            <div className="flex-1 flex flex-col space-y-3">

              {/* CENTRO: VISOR DE CÁMARA AMPLIO (65% - 75% DE LA ALTURA VISIBLE EN MÓVIL) */}
              <div
                ref={viewfinderRef}
                className="relative w-full h-[66vh] sm:h-[500px] bg-black rounded-2xl sm:rounded-3xl overflow-hidden border-2 border-slate-700/80 shadow-2xl flex items-center justify-center shrink-0"
              >
                {/* Live Video Stream */}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover transition-transform duration-200 ${
                    cameraActive ? 'block' : 'hidden'
                  }`}
                  style={{
                    transform: digitalZoomLevel > 1 && !hasHardwareZoom ? `scale(${digitalZoomLevel})` : undefined
                  }}
                />

                {/* Shutter Flash Animation Effect */}
                {shutterEffect && (
                  <div className="absolute inset-0 bg-white pointer-events-none z-30 transition-opacity duration-150 opacity-90" />
                )}

                {/* Overlaid Focus Pulse */}
                {isRefocusing && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="w-24 h-24 border-2 border-emerald-400 rounded-full animate-ping opacity-75" />
                    <Focus className="w-8 h-8 text-emerald-400 absolute" />
                  </div>
                )}

                {/* GUÍA DE ENCUADRE ALTO CONTRASTE PARA LUZ SOLAR */}
                {cameraActive && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-3 sm:p-6 z-10">
                    {/* Bounding Frame */}
                    <div
                      ref={guideBoxRef}
                      className="w-[92%] sm:w-[82%] h-[60%] relative flex flex-col items-center justify-between border-2 border-dashed border-[#FACC15]/80 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                    >
                      {/* 4 Esquinas de Alto Contraste Amarillo Solar */}
                      <div className="absolute -top-1.5 -left-1.5 w-9 h-9 border-t-[5px] border-l-[5px] border-[#FACC15] rounded-tl-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
                      <div className="absolute -top-1.5 -right-1.5 w-9 h-9 border-t-[5px] border-r-[5px] border-[#FACC15] rounded-tr-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
                      <div className="absolute -bottom-1.5 -left-1.5 w-9 h-9 border-b-[5px] border-l-[5px] border-[#FACC15] rounded-bl-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
                      <div className="absolute -bottom-1.5 -right-1.5 w-9 h-9 border-b-[5px] border-r-[5px] border-[#FACC15] rounded-br-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />

                      {/* Línea Central de Escaneo Alto Contraste */}
                      <div className="w-full h-1 bg-gradient-to-r from-transparent via-[#FACC15] to-transparent absolute top-1/2 -translate-y-1/2 animate-pulse" />

                      {/* Indicador de posición superior */}
                      <div className="pt-2">
                        <span className="text-xs font-mono font-black text-[#FEF08A] bg-black/85 px-3 py-1 rounded-full border-2 border-[#FACC15] shadow-md flex items-center gap-1.5">
                          <Scan className="w-4 h-4 text-[#FACC15]" />
                          <span>ENCUADRA LA VENTANA JUMBO</span>
                        </span>
                      </div>

                      {/* Indicador de estado de enfoque y zoom inferior */}
                      <div className="pb-2 flex items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-white bg-black/85 px-2.5 py-0.5 rounded-full border border-slate-500">
                          {focusStatus}
                        </span>
                        <span className="text-[11px] font-mono tabular-field font-black text-[#FEF08A] bg-black/85 px-2.5 py-0.5 rounded-full border border-[#FACC15]">
                          {zoomLevel.toFixed(1)}x
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* CONTROLES DE ZOOM RÁPIDO EN ZONA INFERIOR */}
                {cameraActive && (
                  <div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-center gap-2">
                    <div className="flex items-center gap-2 bg-black/85 border-2 border-slate-600 p-1.5 rounded-2xl shadow-xl">
                      <button
                        type="button"
                        onClick={() => handleApplyZoom(1)}
                        className={`min-h-[44px] min-w-[48px] px-3 text-xs font-mono tabular-field font-black rounded-xl transition cursor-pointer ${
                          zoomLevel <= 1.1 ? 'bg-[#FACC15] text-slate-950' : 'text-white hover:bg-slate-800'
                        }`}
                      >
                        1x
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyZoom(2)}
                        className={`min-h-[44px] min-w-[48px] px-3 text-xs font-mono tabular-field font-black rounded-xl transition cursor-pointer ${
                          Math.abs(zoomLevel - 2) < 0.2 ? 'bg-[#FACC15] text-slate-950' : 'text-white hover:bg-slate-800'
                        }`}
                      >
                        2x
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyZoom(zoomRange.max)}
                        className={`min-h-[44px] min-w-[48px] px-3 text-xs font-mono tabular-field font-black rounded-xl transition cursor-pointer ${
                          zoomLevel >= zoomRange.max - 0.2 ? 'bg-[#FACC15] text-slate-950' : 'text-white hover:bg-slate-800'
                        }`}
                      >
                        Max
                      </button>
                    </div>
                  </div>
                )}

                {/* PANTALLA DE CARGA O ERROR DE CÁMARA */}
                {!cameraActive && (
                  <div className="text-center p-6 space-y-3 z-10 max-w-sm">
                    {isStartingCamera ? (
                      <div className="flex flex-col items-center gap-2">
                        <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
                        <span className="text-xs text-slate-300 font-mono">Iniciando sensor en 1920 × 1080...</span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-slate-400">
                          <Camera className="w-6 h-6" />
                        </div>
                        <p className="text-xs text-slate-300">
                          {cameraError || 'Sensor en espera. Puede activar la cámara o seleccionar un archivo.'}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => startCamera('environment')}
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Reintentar Cámara
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>

              {/* ZONA DEL PULGAR AL PIE: LINTERNA + ENFOQUE + DISPARO GIGANTE (>=56px) */}
              <div className="space-y-2.5 pt-1">
                {/* Fila de controles de cámara al alcance del pulgar (Linterna, Enfocar, Girar) >=52px */}
                {cameraActive && (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={toggleTorch}
                      disabled={!hasTorch}
                      className={`min-h-[52px] px-2 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 border-2 transition cursor-pointer disabled:opacity-40 ${
                        torchOn
                          ? 'bg-[#FACC15] text-slate-950 border-amber-500 shadow-md'
                          : 'bg-slate-800 text-white border-slate-600 hover:bg-slate-700'
                      }`}
                      title={hasTorch ? 'Encender / Apagar Linterna' : 'Linterna no disponible en este sensor'}
                    >
                      <Flashlight className="w-5 h-5 shrink-0" />
                      <span>{torchOn ? 'Luz ON' : 'Linterna'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleTriggerRefocus}
                      className="min-h-[52px] px-2 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white border-2 border-slate-600 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Crosshair className={`w-5 h-5 text-[#FACC15] shrink-0 ${isRefocusing ? 'animate-spin' : ''}`} />
                      <span>Enfocar</span>
                    </button>

                    <button
                      type="button"
                      onClick={flipCamera}
                      className="min-h-[52px] px-2 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white border-2 border-slate-600 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <SwitchCamera className="w-5 h-5 text-[#00A6FF] shrink-0" />
                      <span>Girar</span>
                    </button>
                  </div>
                )}

                {/* Botón Principal de Disparo Gigante (>=60px, apto para guantes) */}
                <button
                  id="btn-snap-folio-camera"
                  type="button"
                  disabled={!cameraActive || isProcessing}
                  onClick={handleSnapCamera}
                  className="w-full min-h-[60px] py-4 px-6 bg-[#6DB300] hover:bg-[#5ea000] disabled:opacity-50 text-white font-black rounded-2xl shadow-xl flex items-center justify-center gap-3 text-base sm:text-lg cursor-pointer transition transform active:scale-98 tracking-wide border-2 border-emerald-300"
                >
                  <Camera className="w-6 h-6 shrink-0" />
                  <span>CAPTURAR Y LEER FOLIO</span>
                </button>

                {/* Fila de Acciones Secundarias (>=52px, separación 8px) */}
                <div className={`grid gap-2 ${onSwitchToInstructivo ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  {/* Botón Cámara Nativa */}
                  <div>
                    <input
                      type="file"
                      ref={nativeCameraInputRef}
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handleFileInputChange}
                    />
                    <button
                      type="button"
                      onClick={() => nativeCameraInputRef.current?.click()}
                      className="w-full min-h-[52px] px-2.5 bg-slate-800 hover:bg-slate-700 text-white border-2 border-slate-600 font-bold rounded-2xl flex items-center justify-center gap-1.5 text-xs cursor-pointer transition"
                    >
                      <Camera className="w-4 h-4 text-[#00A6FF] shrink-0" />
                      <span>Cámara Nativa</span>
                    </button>
                  </div>

                  {/* Subir archivo de galería */}
                  <div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileInputChange}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full min-h-[52px] px-2.5 bg-slate-800 hover:bg-slate-700 text-white border-2 border-slate-600 font-bold rounded-2xl flex items-center justify-center gap-1.5 text-xs cursor-pointer transition"
                    >
                      <Upload className="w-4 h-4 text-purple-300 shrink-0" />
                      <span>Galería</span>
                    </button>
                  </div>

                  {/* Cambio directo 1-toque a Escanear Instructivo */}
                  {onSwitchToInstructivo && (
                    <button
                      type="button"
                      onClick={() => {
                        stopCamera();
                        onSwitchToInstructivo();
                      }}
                      className="w-full min-h-[52px] px-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white border-2 border-blue-400 font-bold rounded-2xl flex items-center justify-center gap-1.5 text-xs cursor-pointer transition"
                    >
                      <FileText className="w-4 h-4 shrink-0" />
                      <span>Instructivo</span>
                    </button>
                  )}
                </div>

                {/* Selector de Perfil Ventana Jumbo + Acceso manual (>=52px) */}
                <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="text-xs font-bold text-slate-300 shrink-0">Perfil:</span>
                    <select
                      value={selectedProfileId}
                      onChange={e => setSelectedProfileId(e.target.value)}
                      className="flex-1 min-h-[52px] px-3 bg-slate-800 border-2 border-slate-600 rounded-xl text-sm text-white font-bold"
                    >
                      {jumboProfiles.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setReconocido(false);
                      setStep('REVIEW');
                    }}
                    className="min-h-[52px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-blue-300 font-bold cursor-pointer"
                  >
                    Ingreso Manual →
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* ESTADO DE PROCESAMIENTO OCR */}
          {isProcessing && (
            <div className="py-16 px-6 text-center space-y-4">
              <div className="relative w-20 h-20 mx-auto">
                <div className="w-20 h-20 rounded-full border-4 border-emerald-500/20 border-t-emerald-400 animate-spin" />
                <Sparkles className="w-8 h-8 text-emerald-400 absolute inset-0 m-auto animate-pulse" />
              </div>
              <h4 className="text-lg font-bold text-white">Extrayendo Número de Folio con PaddleOCR</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto font-mono">{processingStatus}</p>
            </div>
          )}

          {/* PASO 2: REVISIÓN Y VALIDACIÓN POST-CAPTURA */}
          {step === 'REVIEW' && !isProcessing && (
            <div className="space-y-4 animate-fade-in">
              
              {/* Tarjeta de Fotografía Grande y Folio Detectado */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-950 p-3 sm:p-4 rounded-2xl border border-slate-800">
                
                {/* Gran Fotografía Capturada */}
                <div className="relative rounded-xl overflow-hidden bg-black border border-slate-800 aspect-4/3 flex items-center justify-center group">
                  {capturedImage ? (
                    <>
                      <img
                        src={capturedImage}
                        alt="Fotografía de la etiqueta"
                        className="w-full h-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewZoomModal(true)}
                        className="absolute bottom-2 right-2 p-2 rounded-xl bg-black/70 hover:bg-black text-white text-xs font-semibold flex items-center gap-1 backdrop-blur-md transition cursor-pointer"
                        title="Ver Fotografía Completa"
                      >
                        <Maximize2 className="w-4 h-4" />
                        <span>Ampliar</span>
                      </button>
                      {capturedResolution && (
                        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-slate-300 font-mono text-[10px] backdrop-blur-md">
                          {capturedResolution.width} × {capturedResolution.height} px
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-slate-500 text-xs text-center p-4">
                      Ingreso manual sin captura fotográfica.
                    </div>
                  )}
                </div>

                {/* Resumen del Reconocimiento y Acciones */}
                <div className="flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      {reconocido ? (
                        <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full border border-emerald-500/40 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          Folio Reconocido por PaddleOCR
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 px-2.5 py-1 rounded-full border border-amber-500/40 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                          Requiere Confirmación Manual
                        </span>
                      )}

                      {folioValue.trim() && (
                        dispatch?.requestedPallets?.some(
                          rp => rp.folio && rp.folio.trim().toUpperCase() === folioValue.trim().toUpperCase()
                        ) ? (
                          <span className="text-[10px] font-bold bg-blue-500/20 text-blue-300 px-2.5 py-1 rounded-full border border-blue-500/40 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                            Pre-registrado en Instructivo
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold bg-purple-500/20 text-purple-300 px-2.5 py-1 rounded-full border border-purple-500/40 flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                            Folio Nuevo en Terreno
                          </span>
                        )
                      )}
                    </div>

                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                      Número de Folio Asignado:
                    </h4>
                    <div className="p-3 bg-slate-900 border-2 border-emerald-500/40 rounded-xl flex items-center justify-between">
                      <span className="font-mono text-2xl font-black text-emerald-400 tracking-wider">
                        {folioValue.trim() || 'SIN DIGITAR'}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {folioValue.trim().length} dígitos
                      </span>
                    </div>
                  </div>

                  {/* Rotación / Re-procesamiento y Repetir Captura */}
                  <div className="pt-2 flex flex-wrap gap-2">
                    {capturedImage && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextAngle = (rotateAngle + 90) % 360;
                          setRotateAngle(nextAngle);
                          processImageWithOcr(capturedImage, undefined, nextAngle);
                        }}
                        className="flex-1 py-2.5 px-3 bg-blue-950/60 hover:bg-blue-900/70 text-blue-200 border border-blue-500/40 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Corregir orientación de fotografía y volver a leer con PaddleOCR"
                      >
                        <RotateCw className="w-4 h-4 text-blue-300" />
                        <span>Rotar 90° ({rotateAngle}°) y Releer</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setStep('CAMERA');
                        startCamera('environment');
                      }}
                      className="flex-1 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4 text-blue-400" />
                      <span>Repetir Foto</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* FEEDBACK VISUAL INMEDIATO ALTO CONTRASTE (LUZ SOLAR): DUPLICADO VS FOLIO DETECTADO */}
              {duplicateWarning ? (
                <div className="p-4 bg-rose-600 text-white border-2 border-rose-900 rounded-2xl flex items-start gap-3 shadow-md">
                  <AlertCircle className="w-6 h-6 text-white shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-black text-base block uppercase tracking-wide">
                      ¡FOLIO DUPLICADO DETECTADO!
                    </strong>
                    <p className="text-sm font-semibold mt-0.5">{duplicateWarning}</p>
                  </div>
                </div>
              ) : reconocido && folioValue.trim() ? (
                <div className="p-3.5 bg-emerald-100 text-emerald-950 border-2 border-emerald-600 rounded-2xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-xs font-black uppercase tracking-wider block text-emerald-800">
                        Folio Detectado (Ceros Preservados)
                      </span>
                      <span className="font-mono tabular-field text-2xl font-black text-slate-950 tracking-wider block truncate">
                        {folioValue.trim()}
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-white border-2 border-emerald-600 text-xs font-mono tabular-field font-black text-emerald-950 shrink-0">
                    {folioValue.trim().length} díg.
                  </span>
                </div>
              ) : null}

              {/* SECCIÓN DE RESOLUCIÓN DE AMBIGÜEDADES: MÚLTIPLES NÚMEROS EN LA ETIQUETA (>=52px, alto contraste) */}
              {candidateNumbers.length > 1 && (
                <div className="bg-amber-50 border-2 border-amber-500 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-black text-amber-950">
                    <HelpCircle className="w-5 h-5 text-amber-800 shrink-0" />
                    <span>Se detectaron varios números. Toca el FOLIO correcto:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {candidateNumbers.map((c, idx) => {
                      const isSelected = folioValue === c.numero;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedCandidate(c.numero);
                            setFolioValue(c.numero);
                            setReconocido(true);
                          }}
                          className={`min-h-[54px] p-3.5 rounded-xl border-2 text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-[#004DB3] border-[#003d8f] text-white shadow-sm'
                              : 'bg-white border-amber-400 hover:border-[#004DB3] text-slate-950'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-mono tabular-field font-black text-base block">
                              {c.numero}
                            </span>
                            <span className={`text-xs block truncate ${isSelected ? 'text-blue-100' : 'text-slate-600'}`}>
                              {c.descripcion}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="w-7 h-7 rounded-full bg-white text-[#004DB3] flex items-center justify-center shrink-0">
                              <Check className="w-4 h-4" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CAMPO PRINCIPAL DE EDICIÓN: FOLIO (Alto Contraste Solar, >=52px) */}
              <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="input-folio-ocr-result" className="text-sm font-black text-slate-950 flex items-center gap-1.5">
                    <Hash className="w-5 h-5 text-[#004DB3]" />
                    <span>N° DE FOLIO (ID DE PALLET) *</span>
                  </label>
                  <span className="text-[11px] font-mono font-bold text-slate-600">
                    CONSERVA CEROS
                  </span>
                </div>
                <input
                  id="input-folio-ocr-result"
                  type="text"
                  value={folioValue}
                  onChange={e => {
                    setFolioValue(e.target.value);
                    if (e.target.value.trim()) setReconocido(true);
                  }}
                  placeholder="Ej: 004829"
                  className={`w-full min-h-[56px] px-4 py-3 text-xl font-mono tabular-field font-black tracking-wider rounded-xl border-2 bg-white text-slate-950 transition focus:outline-none ${
                    !folioValue.trim()
                      ? 'border-amber-500 ring-2 ring-amber-300'
                      : duplicateWarning
                      ? 'border-rose-600 ring-2 ring-rose-300'
                      : 'border-[#004DB3] ring-2 ring-blue-200'
                  }`}
                />
              </div>

              {/* PANEL UNIFICADO DE VALIDACIÓN OCR (RECONOCIDO / REQUIERE REVISIÓN / NO RECONOCIDO) */}
              <OcrFieldValidationPanel
                fields={
                  Object.keys(validatedFields).length > 0
                    ? validatedFields
                    : {
                        folio: { label: 'Folio (conserva ceros)', value: folioValue || null, confidence: reconocido ? 0.9 : 0, status: folioValue ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        especie: { label: 'Especie', value: especie || null, confidence: 0, status: especie ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        variedad: { label: 'Variedad', value: variedad || null, confidence: 0, status: variedad ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        calibre: { label: 'Calibre', value: calibre || null, confidence: 0, status: calibre ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        color: { label: 'Color', value: color || null, confidence: 0, status: color ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        tipoEmbalaje: { label: 'Tipo Embalaje', value: tipoEmbalaje || null, confidence: 0, status: tipoEmbalaje ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        codigoEmbalaje: { label: 'Código Embalaje', value: codigoEmbalaje || null, confidence: 0, status: codigoEmbalaje ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        cajas: { label: 'Cantidad Cajas', value: cajas || null, confidence: 0, status: cajas > 0 ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        productor: { label: 'Productor', value: productor || null, confidence: 0, status: productor ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        csg: { label: 'CSG', value: csg || null, confidence: 0, status: csg ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' },
                        lote: { label: 'Lote', value: lote || null, confidence: 0, status: lote ? 'REQUIERE_REVISION' : 'NO_RECONOCIDO' }
                      }
                }
                values={{
                  folio: folioValue,
                  especie,
                  variedad,
                  calibre,
                  color,
                  tipoEmbalaje,
                  codigoEmbalaje,
                  cajas: cajas > 0 ? cajas : '',
                  productor,
                  csg,
                  lote
                }}
                onChangeValue={(key, val) => {
                  switch (key) {
                    case 'folio': setFolioValue(val); break;
                    case 'especie': setEspecie(val.toUpperCase()); break;
                    case 'variedad': setVariedad(val.toUpperCase()); break;
                    case 'calibre': setCalibre(val.toUpperCase()); break;
                    case 'color': setColor(val.toUpperCase()); break;
                    case 'tipoEmbalaje': setTipoEmbalaje(val); setNombreEtiqueta(val); break;
                    case 'codigoEmbalaje': setCodigoEmbalaje(val.toUpperCase()); break;
                    case 'cajas': setCajas(parseInt(val, 10) || 0); break;
                    case 'productor': setProductor(val); break;
                    case 'csg': setCsg(val.toUpperCase()); break;
                    case 'lote': setLote(val.toUpperCase()); break;
                  }
                }}
                originalImageUrl={capturedImage}
                profileUsed={ocrResponse?.profileUsed}
                operatorConfirmed={operatorConfirmed}
                onToggleOperatorConfirmed={setOperatorConfirmed}
                requiredKeys={['folio']}
              />

              {/* BARRA DE CONFIRMACIÓN FIJA AL PIE (ZONA DEL PULGAR, >=56px, >=8px GAP) */}
              <div className="sticky bottom-0 -mx-4 sm:-mx-6 px-4 sm:px-6 pt-3 pb-3 bg-white border-t-2 border-slate-300 shadow-[0_-6px_18px_rgba(15,23,42,0.14)] grid grid-cols-1 sm:grid-cols-2 gap-2.5 z-20">
                <button
                  type="button"
                  onClick={() => {
                    setStep('CAMERA');
                    startCamera('environment');
                  }}
                  className="min-h-[56px] py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-950 border-2 border-slate-400 rounded-2xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <RefreshCw className="w-5 h-5 text-[#004DB3]" />
                  <span>Repetir Foto</span>
                </button>

                <button
                  id="btn-confirm-and-transfer-folio"
                  type="button"
                  disabled={!folioValue.trim() || !operatorConfirmed}
                  onClick={handleConfirmAndSave}
                  className="min-h-[56px] py-3 px-4 bg-[#6DB300] hover:bg-[#5ea000] disabled:bg-slate-300 disabled:text-slate-600 text-white font-black rounded-2xl shadow-lg flex items-center justify-center gap-2 text-sm cursor-pointer disabled:cursor-not-allowed transition"
                >
                  <Check className="w-5 h-5" />
                  <span>CONFIRMAR Y GUARDAR OCR</span>
                </button>
              </div>

            </div>
          )}

        </div>

      </div>

      {/* MODAL FULL-SCREEN PARA AMPLIAR FOTOGRAFÍA CAPTURADA */}
      {previewZoomModal && capturedImage && (
        <div className="fixed inset-0 z-60 bg-black/95 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-4xl flex items-center justify-between mb-3 text-white">
            <span className="text-xs font-mono font-bold">Fotografía Original en Alta Resolución</span>
            <button
              type="button"
              onClick={() => setPreviewZoomModal(false)}
              className="p-2 rounded-xl bg-slate-800 text-white hover:bg-slate-700 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="max-w-4xl max-h-[85vh] overflow-auto flex items-center justify-center">
            <img src={capturedImage} alt="Fotografía ampliada" className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" />
          </div>
        </div>
      )}

    </div>
  );
};
