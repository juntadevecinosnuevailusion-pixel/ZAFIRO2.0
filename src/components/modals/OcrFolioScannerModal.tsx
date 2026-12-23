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
  CheckCircle2,
  Eye,
  Crosshair,
  Clock,
  Layers,
  Barcode,
  Activity,
  Thermometer
} from 'lucide-react';
import { Dispatch, PackagingCodeMaster } from '../../types';
import { ocrScanFolio, ocrScanPalletLabel, FolioCandidate, FolioOcrResponse } from '../../services/api';
import {
  ImagePreprocessingOptions,
  BoundingBox,
  PalletLabelOcrResult,
  PalletLabelTimings,
  PalletLabelRoiRegions
} from '../../services/ocr/ocrTypes';

export interface ScannedFolioResult {
  folio: string;
  especie?: string;
  variedad?: string;
  calibre?: string;
  color?: string;
  codigoEmbalaje?: string;
  nombreEtiqueta?: string;
  cajas?: number;
  pesoNeto?: number;
  unidadPeso?: string;
  temperatura?: number;
  temperaturaEstado?: string;
  historialTemperaturas?: any[];
  slotNumber?: number;
  fotoUrl?: string;
  fotoTermometroUrl?: string;
  source: 'OCR' | 'MANUAL';
}

interface OcrFolioScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmFolio: (result: ScannedFolioResult) => void;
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

  // Form Fields (Folio kept strictly as text / string to preserve leading zeros)
  const [folioValue, setFolioValue] = useState<string>(existingFolio || '');
  const [especie, setEspecie] = useState<string>(dispatch?.speciesName || 'CEREZAS');
  const [variedad, setVariedad] = useState<string>(dispatch?.varietyName || 'LAPINS');
  const [calibre, setCalibre] = useState<string>('2JD');
  const [color, setColor] = useState<string>('DARK');
  const [cajas, setCajas] = useState<number | null>(null);
  const [codigoEmbalaje, setCodigoEmbalaje] = useState<string>('123');
  const [nombreEtiqueta, setNombreEtiqueta] = useState<string>('Caja 5 kg');
  const [temperatura, setTemperatura] = useState<number>(1.8);
  const [fotoTermometro, setFotoTermometro] = useState<string | null>(null);
  const [tipoMedicionTemp, setTipoMedicionTemp] = useState<'PULPA' | 'AMBIENTE'>('PULPA');
  const [pesoNeto, setPesoNeto] = useState<number | null>(5.00);
  const [unidadPeso, setUnidadPeso] = useState<string>('KG');
  const [slot, setSlot] = useState<number>(targetSlotNumber || 1);

  // Recognition tracking for UI highlighting
  const [reconocido, setReconocido] = useState<boolean>(false);
  const [camposNoReconocidos, setCamposNoReconocidos] = useState<string[]>([]);
  const [confianzaCampos, setConfianzaCampos] = useState<Record<string, number | null>>({});
  const [camposPendientes, setCamposPendientes] = useState<string[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [previewZoomModal, setPreviewZoomModal] = useState(false);

  // ROI, Barcode & Timings tracking
  const [ocrTimings, setOcrTimings] = useState<PalletLabelTimings | null>(null);
  const [ocrRoiRegions, setOcrRoiRegions] = useState<PalletLabelRoiRegions | null>(null);
  const [barcodeExtracted, setBarcodeExtracted] = useState<string | null>(null);
  const [barcodeCoincides, setBarcodeCoincides] = useState<boolean>(false);
  const [folioAmbiguityNotice, setFolioAmbiguityNotice] = useState<{ original: string; corregido: string; advertencia: string } | null>(null);
  const [showRoiDetail, setShowRoiDetail] = useState<boolean>(false);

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

    const constraintProfiles: MediaTrackConstraints[] = [
      {
        facingMode: { exact: 'environment' },
        width: { ideal: 1920, min: 1280 },
        height: { ideal: 1080, min: 720 },
        frameRate: { ideal: 30, min: 15 }
      },
      {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920, min: 1280 },
        height: { ideal: 1080, min: 720 },
        frameRate: { ideal: 30, min: 15 }
      },
      {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      {
        facingMode: { ideal: 'environment' }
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
      stopCamera();
      console.warn('Error starting camera stream with profiles:', streamErr);
      setCameraError('No se pudo acceder a la cámara trasera. Verifique los permisos del navegador o use la cámara nativa de su teléfono.');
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
        return;
      }
    }

    setDuplicateWarning(null);
  }, [folioValue, dispatch, allDispatches, targetSlotNumber]);

  // Process captured image via OCR
  const processImageWithOcr = async (base64Img: string, cropBox?: BoundingBox) => {
    stopCamera();
    setCapturedImage(base64Img);
    setIsProcessing(true);
    setProcessingStatus('Ejecutando PaddleOCR.js local y extrayendo folio...');

    const preprocessOpts: ImagePreprocessingOptions = {
      contrast: 1.25,
      sharpen: true,
      cropBox: cropToGuide && cropBox ? cropBox : undefined
    };

    try {
      // Regla Fundamental: Inicializar/limpiar todos los campos antes de asignar para evitar retención de escaneos anteriores
      setFolioValue('');
      setEspecie(dispatch?.speciesName || 'CEREZAS');
      setVariedad('');
      setCalibre('');
      setColor('');
      setCajas(160);
      setCodigoEmbalaje('');
      setNombreEtiqueta('');
      setPesoNeto(5.00);
      setReconocido(false);
      setCandidateNumbers([]);
      setSelectedCandidate(null);
      setConfianzaCampos({});
      setCamposPendientes([]);
      setCamposNoReconocidos([]);
      setBarcodeExtracted(null);
      setBarcodeCoincides(false);
      setFolioAmbiguityNotice(null);

      // 1. Ejecutar extracción especializada de etiqueta de pallet con PaddleOCR
      const labelRes = await ocrScanPalletLabel(base64Img, preprocessOpts);

      if (labelRes && labelRes.folioPallet) {
        const detectedFolioStr = String(labelRes.folioPallet).trim();
        setFolioValue(detectedFolioStr);
        setReconocido(true);
        setSelectedCandidate(detectedFolioStr);
        setCandidateNumbers([{
          numero: detectedFolioStr,
          confianza: (labelRes.confianzaCampos?.folioPallet || 0) >= 0.85 ? 'ALTA' : 'MEDIA',
          descripcion: 'CÓDIGO PALLET identificado en etiqueta'
        }]);
      } else {
        setFolioValue('');
        setReconocido(false);
        setCandidateNumbers([]);
      }

      if (labelRes) {
        setEspecie(labelRes.especie || dispatch?.speciesName || 'CEREZAS');
        setVariedad(labelRes.variedad || '');
        setCalibre(labelRes.calibre || '');
        setCajas(labelRes.numeroCajas !== null && labelRes.numeroCajas !== undefined ? labelRes.numeroCajas : null);
        setCodigoEmbalaje(labelRes.codigoEmbalaje || '');
        setPesoNeto(labelRes.pesoNeto !== null ? labelRes.pesoNeto : 5.00);
        setUnidadPeso(labelRes.unidadPeso || 'KG');
        setColor(labelRes.categoriaColor || '');

        setConfianzaCampos(labelRes.confianzaCampos || {});
        setCamposPendientes(labelRes.camposPendientes || []);
        setCamposNoReconocidos(labelRes.camposPendientes || []);

        if (labelRes.tiemposProcesamiento) {
          setOcrTimings(labelRes.tiemposProcesamiento);
        }
        if (labelRes.regionesDetectadas) {
          setOcrRoiRegions(labelRes.regionesDetectadas);
        }
        setBarcodeExtracted(labelRes.codigoBarras || null);
        setBarcodeCoincides(Boolean(labelRes.coincideConCodigoBarras));
        setFolioAmbiguityNotice(labelRes.ambiguedadFolio || null);
      }

      setStep('REVIEW');
    } catch (err: any) {
      console.warn('Error processing pallet label image:', err);
      setReconocido(false);
      setCamposPendientes(['folioPallet', 'especie', 'variedad']);
      setCamposNoReconocidos(['folio', 'especie', 'variedad']);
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

  // Preset test sample
  const handleLoadSample = (sampleFolio: string, sampleEspecie: string, sampleVariedad: string, sampleCajas: number) => {
    stopCamera();
    setCapturedImage('https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&auto=format&fit=crop&q=85');
    setCapturedResolution({ width: 1920, height: 1080 });
    setFolioValue(sampleFolio);
    setReconocido(true);
    setEspecie(sampleEspecie);
    setVariedad(sampleVariedad);
    setCalibre('2JD');
    setColor('DARK');
    setCajas(sampleCajas);
    setCodigoEmbalaje('CBM1MSG');
    setPesoNeto(5.00);
    setUnidadPeso('KG');
    setNombreEtiqueta('Caja 5 kg');
    setCandidateNumbers([
      { numero: sampleFolio, confianza: 'ALTA', descripcion: 'Folio principal en etiqueta' },
      { numero: String(sampleCajas), confianza: 'BAJA', descripcion: 'Cantidad de cajas' },
      { numero: '20261030', confianza: 'BAJA', descripcion: 'Fecha de inspección' }
    ]);
    setSelectedCandidate(sampleFolio);
    const isStandard5Digit = /^6\d{4}$/.test(sampleFolio);
    setOcrTimings({
      preprocesamientoMs: 32,
      inferenciaMs: 145,
      roiMs: 8,
      codigoBarrasMs: 14,
      totalMs: 199
    });
    setBarcodeExtracted(isStandard5Digit ? sampleFolio : null);
    setBarcodeCoincides(isStandard5Digit);
    setFolioAmbiguityNotice(null);
    setOcrRoiRegions({
      superior: { especie: sampleEspecie, variedad: sampleVariedad },
      calibreIzquierda: { calibre: '2JD' },
      cajasCentro: { cajas: sampleCajas },
      derechaEmbalajePeso: { embalaje: 'CBM1MSG', peso: 5.00, unidad: 'KG' },
      inferiorIzquierdaColor: { color: 'DARK' },
      inferiorCentroFolio: { folio: sampleFolio, esValido60000: isStandard5Digit },
      inferiorDerechaBarcode: { codigoBarras: isStandard5Digit ? sampleFolio : null, coincideConFolio: isStandard5Digit }
    });
    setCamposPendientes([]);
    setCamposNoReconocidos([]);
    setStep('REVIEW');
  };

  // Select candidate number
  const handleSelectCandidate = (candidateNum: string) => {
    setSelectedCandidate(candidateNum);
    setFolioValue(candidateNum);
    setReconocido(true);
  };

  // Confirm and transfer folio
  const handleConfirmAndSave = () => {
    const cleanFolio = folioValue.trim();
    if (!cleanFolio) {
      alert('Por favor ingrese o confirme el número de folio antes de guardar.');
      return;
    }

    onConfirmFolio({
      folio: cleanFolio,
      especie,
      variedad,
      calibre,
      color,
      codigoEmbalaje,
      nombreEtiqueta,
      cajas: cajas !== null ? cajas : 160,
      pesoNeto: pesoNeto || undefined,
      unidadPeso: unidadPeso || 'KG',
      temperatura,
      temperaturaEstado: temperatura <= 2.5 ? 'CONFORME' : 'FUERA_DE_RANGO',
      historialTemperaturas: [{
        id: `temp-${Date.now()}`,
        temperatura,
        tipoMedicion: tipoMedicionTemp,
        fechaHora: new Date().toISOString(),
        operador: dispatch?.responsable || 'Operador Andén',
        instrumento: 'Termómetro Digital Pinza',
        estado: temperatura <= 2.5 ? 'CONFORME' : 'FUERA_DE_RANGO',
        observacion: 'Registro de temperatura obligatorio tras captura OCR'
      }],
      slotNumber: slot,
      fotoUrl: capturedImage || undefined,
      fotoTermometroUrl: fotoTermometro || undefined,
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

                {/* GUÍA DE ENCUADRE PROFESIONAL CON ESQUINAS FLUIDAS Y LÁSER */}
                {cameraActive && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-3 sm:p-6 z-10">
                    
                    {/* Bounding Frame */}
                    <div
                      ref={guideBoxRef}
                      className="w-[90%] sm:w-[82%] h-[56%] sm:h-[58%] relative flex flex-col items-center justify-between"
                    >
                      {/* 4 Esquinas Fluorescentes de Precisión */}
                      <div className="absolute -top-1 -left-1 w-7 h-7 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg shadow-sm" />
                      <div className="absolute -top-1 -right-1 w-7 h-7 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg shadow-sm" />
                      <div className="absolute -bottom-1 -left-1 w-7 h-7 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg shadow-sm" />
                      <div className="absolute -bottom-1 -right-1 w-7 h-7 border-b-4 border-r-4 border-emerald-400 rounded-br-lg shadow-sm" />

                      {/* Línea Central de Escaneo Láser Dinámica */}
                      <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent absolute top-1/2 -translate-y-1/2 shadow-lg shadow-emerald-400/50 animate-pulse" />

                      {/* Indicador de posición superior */}
                      <div className="pt-2">
                        <span className="text-[10px] sm:text-[11px] font-mono font-bold text-emerald-300 bg-slate-950/80 px-2.5 py-1 rounded-full border border-emerald-500/40 shadow-md backdrop-blur-md flex items-center gap-1.5">
                          <Scan className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Centra el folio dentro del marco</span>
                        </span>
                      </div>

                      {/* Indicador de estado de enfoque y zoom inferior */}
                      <div className="pb-2 flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-300 bg-black/70 px-2 py-0.5 rounded-full border border-slate-700 backdrop-blur-md">
                          {focusStatus}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-blue-300 bg-black/70 px-2 py-0.5 rounded-full border border-blue-500/40 backdrop-blur-md">
                          {zoomLevel.toFixed(1)}x
                        </span>
                      </div>

                    </div>

                  </div>
                )}

                {/* CONTROLES FLOTANTES EN VIVO: LINTERNA, CAMBIO DE CÁMARA, RE-ENFOQUE */}
                {cameraActive && (
                  <div className="absolute top-3 right-3 flex flex-col gap-2 z-20">
                    {/* Linterna / Flash */}
                    {hasTorch && (
                      <button
                        type="button"
                        onClick={toggleTorch}
                        className={`p-2.5 sm:p-3 rounded-2xl text-xs font-bold transition cursor-pointer backdrop-blur-md shadow-lg ${
                          torchOn
                            ? 'bg-amber-400 text-slate-900 ring-2 ring-amber-300'
                            : 'bg-slate-900/80 text-white border border-slate-700 hover:bg-slate-800'
                        }`}
                        title="Encender Linterna"
                      >
                        <Flashlight className="w-4 h-4 sm:w-5 sm:h-5" />
                      </button>
                    )}

                    {/* Botón Re-enfocar manual */}
                    <button
                      type="button"
                      onClick={handleTriggerRefocus}
                      className="p-2.5 sm:p-3 rounded-2xl bg-slate-900/80 text-white border border-slate-700 hover:bg-slate-800 text-xs font-bold transition cursor-pointer backdrop-blur-md shadow-lg"
                      title="Forzar Enfoque Automático"
                    >
                      <Crosshair className={`w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 ${isRefocusing ? 'animate-spin' : ''}`} />
                    </button>

                    {/* Cambiar cámara trasera / frontal */}
                    <button
                      type="button"
                      onClick={flipCamera}
                      className="p-2.5 sm:p-3 rounded-2xl bg-slate-900/80 text-white border border-slate-700 hover:bg-slate-800 text-xs font-bold transition cursor-pointer backdrop-blur-md shadow-lg"
                      title="Girar Cámara"
                    >
                      <SwitchCamera className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  </div>
                )}

                {/* CONTROLES DE ZOOM FLOTANTES EN EL LATERAL INFERIOR */}
                {cameraActive && (
                  <div className="absolute bottom-3 left-3 sm:left-4 z-20 flex items-center gap-1.5 bg-slate-900/85 backdrop-blur-md border border-slate-700 p-1.5 rounded-2xl shadow-xl">
                    <button
                      type="button"
                      onClick={() => handleApplyZoom(1)}
                      className={`px-2 py-1 text-[11px] font-mono font-bold rounded-xl transition ${
                        zoomLevel <= 1.1 ? 'bg-[#004DB3] text-white shadow-xs' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      1x
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyZoom(2)}
                      className={`px-2 py-1 text-[11px] font-mono font-bold rounded-xl transition ${
                        Math.abs(zoomLevel - 2) < 0.2 ? 'bg-[#004DB3] text-white shadow-xs' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      2x
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyZoom(zoomRange.max)}
                      className={`px-2 py-1 text-[11px] font-mono font-bold rounded-xl transition ${
                        zoomLevel >= zoomRange.max - 0.2 ? 'bg-[#004DB3] text-white shadow-xs' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      Max
                    </button>

                    {/* Mini Slider */}
                    <input
                      type="range"
                      min={zoomRange.min}
                      max={zoomRange.max}
                      step={zoomRange.step}
                      value={zoomLevel}
                      onChange={e => handleApplyZoom(parseFloat(e.target.value))}
                      className="w-16 sm:w-20 accent-[#00A6FF] cursor-pointer ml-1"
                      title={`Zoom: ${zoomLevel.toFixed(1)}x`}
                    />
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

              {/* PARTE INFERIOR: BOTÓN GRANDE CAPTURAR Y LEER + ACCIONES ERGONÓMICAS */}
              <div className="space-y-2.5 pt-1">
                
                {/* Botón Principal de Captura */}
                <button
                  id="btn-snap-folio-camera"
                  type="button"
                  disabled={!cameraActive || isProcessing}
                  onClick={handleSnapCamera}
                  className="w-full py-4 px-6 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-50 text-white font-black rounded-2xl shadow-xl shadow-emerald-950/40 flex items-center justify-center gap-3 text-base sm:text-lg cursor-pointer transition transform active:scale-98 tracking-wide border border-emerald-400/40"
                >
                  <Camera className="w-6 h-6 text-emerald-100" />
                  <span>CAPTURAR Y LEER FOLIO</span>
                </button>

                {/* Fila de Acciones Secundarias */}
                <div className="grid grid-cols-2 gap-2">
                  
                  {/* Botón Cámara Nativa / Archivo Celular */}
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
                      className="w-full py-3 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl flex items-center justify-center gap-2 text-xs cursor-pointer transition"
                    >
                      <Camera className="w-4 h-4 text-blue-400" />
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
                      className="w-full py-3 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl flex items-center justify-center gap-2 text-xs cursor-pointer transition"
                    >
                      <Upload className="w-4 h-4 text-purple-400" />
                      <span>Subir Imagen</span>
                    </button>
                  </div>

                </div>

                {/* Acceso directo a ingreso manual */}
                <div className="text-center pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setReconocido(false);
                      setStep('REVIEW');
                    }}
                    className="text-xs text-blue-400 hover:text-blue-300 hover:underline font-semibold cursor-pointer"
                  >
                    ¿No puedes fotografiar? Ingresar folio manualmente →
                  </button>
                </div>

                {/* Botones de prueba rápida en terreno */}
                <div className="pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                    <span className="font-semibold text-slate-300 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                      Muestras de prueba rápida:
                    </span>
                    <span className="font-mono text-[10px]">Ceros iniciales & formatos reales</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => handleLoadSample('60047', 'CEREZAS', 'SANTINA', 112)}
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-emerald-500/40 text-left transition cursor-pointer"
                    >
                      <div className="font-mono font-bold text-xs text-emerald-400">60047</div>
                      <div className="text-[10px] text-slate-400 truncate">Santina • 5D (6XXXX)</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadSample('61235', 'CEREZAS', 'LAPINS', 160)}
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-emerald-500/40 text-left transition cursor-pointer"
                    >
                      <div className="font-mono font-bold text-xs text-emerald-400">61235</div>
                      <div className="text-[10px] text-slate-400 truncate">Lapins • 5D (6XXXX)</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadSample('69999', 'CEREZAS', 'REGINA', 140)}
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-emerald-500/40 text-left transition cursor-pointer"
                    >
                      <div className="font-mono font-bold text-xs text-emerald-400">69999</div>
                      <div className="text-[10px] text-slate-400 truncate">Regina • 5D (6XXXX)</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadSample('004523', 'CEREZAS', 'LAPINS', 160)}
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition cursor-pointer"
                    >
                      <div className="font-mono font-bold text-xs text-blue-400">004523</div>
                      <div className="text-[10px] text-slate-400 truncate">Ceros a la izq.</div>
                    </button>
                  </div>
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

                  {/* Botón para volver a capturar si la imagen quedó borrosa */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('CAMERA');
                        startCamera('environment');
                      }}
                      className="w-full py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4 text-blue-400" />
                      <span>Repetir Captura Fotográfica</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Duplicate warning notification */}
              {duplicateWarning && (
                <div className="p-3.5 bg-rose-950/60 border border-rose-500/50 rounded-2xl flex items-start gap-3 text-xs text-rose-200">
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-bold block text-rose-300">Validación de Duplicidad:</strong>
                    {duplicateWarning}
                  </div>
                </div>
              )}

              {/* SECCIÓN DE RESOLUCIÓN DE AMBIGÜEDADES: MÚLTIPLES NÚMEROS EN LA ETIQUETA */}
              {candidateNumbers.length > 1 && (
                <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <HelpCircle className="w-4 h-4 text-amber-400" />
                    <span>Se detectaron varios números. Elige el número de FOLIO correcto:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {candidateNumbers.map((c, idx) => {
                      const isSelected = folioValue === c.numero;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectCandidate(c.numero)}
                          className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-blue-950/80 border-[#00A6FF] shadow-sm ring-2 ring-[#00A6FF]/40 text-white'
                              : 'bg-slate-900 border-amber-500/30 hover:border-amber-400 text-slate-200'
                          }`}
                        >
                          <div>
                            <span className="font-mono font-bold text-sm block">
                              {c.numero}
                            </span>
                            <span className="text-[10px] text-slate-400 block truncate max-w-[180px]">
                              {c.descripcion}
                            </span>
                          </div>
                          {isSelected && (
                            <span className="w-5 h-5 rounded-full bg-[#00A6FF] text-white flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CAMPO PRINCIPAL DE EDICIÓN: FOLIO */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="input-folio-ocr-result" className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <Hash className="w-4 h-4 text-[#00A6FF]" />
                    <span>NÚMERO DE FOLIO (ID DE PALLET) *</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    TEXTO • PRESERVA CEROS INICIALES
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
                  className={`w-full px-4 py-3 text-lg font-mono font-black tracking-wider rounded-xl border-2 bg-slate-900 text-white transition focus:outline-hidden ${
                    !folioValue.trim()
                      ? 'border-amber-400 focus:border-amber-500 ring-2 ring-amber-400/20'
                      : duplicateWarning
                      ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-400/20'
                      : 'border-[#00A6FF] focus:border-blue-400 ring-2 ring-[#00A6FF]/20'
                  }`}
                />
              </div>

              {/* CAMPOS COMPLEMENTARIOS Y ESTRUCTURADOS DEL PALLET */}
              <div className="space-y-3 bg-slate-950 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-emerald-400" />
                    <span>Ficha de Etiqueta de Pallet (Verificación Operacional)</span>
                  </h4>
                  {camposPendientes.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-amber-400 font-bold">Campos por verificar:</span>
                      {camposPendientes.map(cp => (
                        <span key={cp} className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[9px] font-mono font-bold">
                          {cp}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  
                  {/* Slot en contenedor */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Ranura / Slot *
                    </label>
                    <select
                      value={slot}
                      onChange={e => setSlot(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-900 text-white focus:outline-hidden"
                    >
                      {Array.from({ length: dispatch?.palletsCount || 20 }, (_, idx) => {
                        const slotNum = idx + 1;
                        const existingP = dispatch?.pallets?.find(p => p.slotNumber === slotNum);
                        const isOccupied = Boolean(existingP?.folio && existingP.folio.trim() !== '');
                        return (
                          <option key={slotNum} value={slotNum}>
                            Slot #{slotNum} {isOccupied ? `(Ocupado: ${existingP!.folio})` : '(Disponible)'}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Especie */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Especie
                    </label>
                    <input
                      type="text"
                      value={especie}
                      onChange={e => setEspecie(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-700 bg-slate-900 text-white"
                      placeholder="CEREZAS"
                    />
                  </div>

                  {/* Variedad */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Variedad
                    </label>
                    <input
                      type="text"
                      value={variedad}
                      onChange={e => setVariedad(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-700 bg-slate-900 text-white"
                      placeholder="SANTINA"
                    />
                  </div>

                  {/* Calibre */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Calibre (Size)
                    </label>
                    <input
                      type="text"
                      value={calibre}
                      onChange={e => setCalibre(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-900 text-white"
                      placeholder="3J / 2JD / XL"
                    />
                  </div>

                  {/* Total Cajas */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      N.º Cajas (Boxes)
                    </label>
                    <input
                      type="number"
                      value={cajas !== null ? cajas : ''}
                      onChange={e => setCajas(parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-900 text-white"
                      placeholder="112"
                    />
                  </div>

                  {/* Código Embalaje / Packaging */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Embalaje (Type)
                    </label>
                    <input
                      type="text"
                      value={codigoEmbalaje}
                      onChange={e => setCodigoEmbalaje(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-900 text-white"
                      placeholder="CBM1MSG"
                    />
                  </div>

                  {/* Peso Neto y Unidad */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Peso Neto (Net Wt)
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        step="0.01"
                        value={pesoNeto !== null ? pesoNeto : ''}
                        onChange={e => setPesoNeto(e.target.value ? parseFloat(e.target.value) : null)}
                        className="w-full px-2.5 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-900 text-white"
                        placeholder="5.00"
                      />
                      <select
                        value={unidadPeso}
                        onChange={e => setUnidadPeso(e.target.value)}
                        className="px-2 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-900 text-slate-300"
                      >
                        <option value="KG">KG</option>
                        <option value="LBS">LBS</option>
                      </select>
                    </div>
                  </div>

                  {/* Categoría / Color */}
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Cat / Color
                    </label>
                    <input
                      type="text"
                      value={color}
                      onChange={e => setColor(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-700 bg-slate-900 text-white"
                      placeholder="DARK / LIGHT / CAT 1"
                    />
                  </div>

                </div>

                {/* TEMPERATURA DE INGRESO Y FOTO TERMÓMETRO */}
                <div className="mt-4 p-4 bg-slate-900 border border-slate-800 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                      <Thermometer className="w-4 h-4 text-emerald-400" />
                      Temperatura de Ingreso y Termógrafo
                    </span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${temperatura <= 2.5 ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-red-950 text-red-300 border border-red-800'}`}>
                      {temperatura <= 2.5 ? 'CONFORME (≤ 2.5°C)' : 'FUERA DE RANGO (> 2.5°C)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Temperatura Pulpa (°C)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={temperatura}
                        onChange={e => setTemperatura(parseFloat(e.target.value) || 0)}
                        className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-950 text-emerald-300"
                        placeholder="1.8"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Tipo de Medición
                      </label>
                      <select
                        value={tipoMedicionTemp}
                        onChange={e => setTipoMedicionTemp(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-700 bg-slate-950 text-slate-200"
                      >
                        <option value="PULPA">Pulpa / Producto</option>
                        <option value="AMBIENTE">Ambiente / Aire</option>
                      </select>
                    </div>
                  </div>

                  {/* Evidencia Fotográfica de Termómetro */}
                  <div className="flex items-center gap-3 pt-1">
                    {fotoTermometro ? (
                      <div className="flex items-center gap-2">
                        <img src={fotoTermometro} alt="Termómetro" className="w-14 h-10 object-cover rounded-lg border border-slate-700" />
                        <button
                          type="button"
                          onClick={() => setFotoTermometro(null)}
                          className="text-[11px] text-red-400 hover:text-red-300 underline font-semibold cursor-pointer"
                        >
                          Eliminar foto
                        </button>
                      </div>
                    ) : (
                      <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 cursor-pointer border border-slate-700 transition">
                        <Camera className="w-4 h-4 text-emerald-400" />
                        <span>Adjuntar / Capturar Foto Termómetro</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = ev => setFotoTermometro(ev.target?.result as string);
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>

              </div>

              {/* BOTONES DE CONFIRMACIÓN FINAL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep('CAMERA');
                    startCamera('environment');
                  }}
                  className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <RefreshCw className="w-4 h-4 text-blue-400" />
                  <span>Repetir Fotografía</span>
                </button>

                <button
                  id="btn-confirm-and-transfer-folio"
                  type="button"
                  disabled={!folioValue.trim()}
                  onClick={handleConfirmAndSave}
                  className="py-3 px-4 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-white font-black rounded-xl shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 text-xs cursor-pointer transition"
                >
                  <Check className="w-4 h-4 text-emerald-100" />
                  <span>CONFIRMAR Y TRASPASAR FOLIO</span>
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
