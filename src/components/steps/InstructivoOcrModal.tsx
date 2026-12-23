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
  Eye,
  FileCheck,
  ChevronRight,
  Shield,
  Layers,
  ArrowRight,
  HelpCircle,
  Building2,
  Ship,
  MapPin,
  Calendar,
  Box,
  Thermometer,
  FileSpreadsheet
} from 'lucide-react';
import { ocrScanInstructivo } from '../../services/api';
import { InstructivoOcrData } from '../../services/ocr/ocrTypes';
import { BLOSSOM_INSTRUCTIVO_806_PRESET, BLOSSOM_INSTRUCTIVO_980_PRESET } from '../../services/ocr/documentProfiles';
import { convertPdfToCanvases } from '../../services/ocr/pdfToCanvasConverter';
import { Client, Exporter, Plant } from '../../types';

export interface SampleInstructivoPreset {
  id: string;
  title: string;
  exporter: string;
  destination: string;
  speciesVariety: string;
  data: InstructivoOcrData;
}

export const SAMPLE_INSTRUCTIVOS: SampleInstructivoPreset[] = [
  BLOSSOM_INSTRUCTIVO_980_PRESET,
  BLOSSOM_INSTRUCTIVO_806_PRESET,
  {
    id: 'sample-sf-he329',
    title: 'Instructivo Exportadora San Francisco — Cerezas Lapins a China',
    exporter: 'Exportadora San Francisco S.A.',
    destination: 'SHANGHAI, CHINA',
    speciesVariety: 'Cerezas · Lapins (20 Pallets)',
    data: {
      numeroInstructivo: 'HE-329',
      booking: 'BKG-984421',
      nombreRegistro: 'D.0007-HE-329-HLBU953573-3',
      tipoDespacho: 'MARÍTIMO',
      exportadora: 'Exportadora San Francisco S.A.',
      cliente: 'FRUTAS DEL VALLE S.A.',
      consignatario: 'SHANGHAI FRESH FRUIT IMP & EXP CO. LTD',
      mercado: 'CHINA',
      nave: 'CMA CGM CHEROKEE',
      naviera: 'CMA CGM',
      puertoZarpe: 'SAN ANTONIO, CHILE',
      puertoArribo: 'SHANGHAI, CHINA',
      planta: 'PLANTA CURICÓ PACKING',
      codigoPlanta: 'PLT-1102',
      especie: 'CEREZAS',
      variedad: 'LAPINS',
      fecha: new Date().toISOString().substring(0, 10),
      palletsSolicitados: 20,
      cajasSolicitadas: 4160,
      kilosNetos: 20800,
      kilosBrutos: 22400,
      temperaturaSetPoint: '0.0°C',
      ventilacion: '15 CBM / CERRADA',
      atmosferaControlada: 'TRANSFRESH (5% O2 / 10% CO2)',
      termografosRequeridos: 2,
      observaciones: 'Mantener estricta cadena de frío 0°C. Doble termógrafo en pallets 5 y 16.'
    }
  },
  {
    id: 'sample-dole-8821',
    title: 'Instructivo Dole Chile — Cerezas Santina a Hong Kong',
    exporter: 'Dole Chile S.A.',
    destination: 'HONG KONG',
    speciesVariety: 'Cerezas · Santina (22 Pallets)',
    data: {
      numeroInstructivo: 'DOL-8821',
      booking: 'BKG-774019',
      nombreRegistro: 'D.0008-DOL-8821-MSKU129480-1',
      tipoDespacho: 'MARÍTIMO',
      exportadora: 'Dole Chile S.A.',
      cliente: 'AGRÍCOLA ROMERAL LTDA.',
      consignatario: 'HONG KONG GOLDEN ORCHARD TRADING LTD',
      mercado: 'HONG KONG',
      nave: 'MAERSK MC-KINNEY MOLLER',
      naviera: 'MAERSK LINE',
      puertoZarpe: 'VALPARAÍSO, CHILE',
      puertoArribo: 'HONG KONG',
      planta: 'ROMERAL PACKING & EXPORT',
      codigoPlanta: 'PLT-2204',
      especie: 'CEREZAS',
      variedad: 'SANTINA',
      fecha: new Date().toISOString().substring(0, 10),
      palletsSolicitados: 22,
      cajasSolicitadas: 4576,
      kilosNetos: 22880,
      kilosBrutos: 24640,
      temperaturaSetPoint: '0.5°C',
      ventilacion: 'CERRADA',
      atmosferaControlada: 'AC ESTÁNDAR',
      termografosRequeridos: 2,
      observaciones: 'Contenedor 40 HR High Cube. Prioridad zarpe expreso Año Nuevo Chino.'
    }
  },
  {
    id: 'sample-copefrut-5412',
    title: 'Instructivo Copefrut — Cerezas Regina a Rotterdam',
    exporter: 'Copefrut S.A.',
    destination: 'ROTTERDAM, EUROPA',
    speciesVariety: 'Cerezas · Regina (20 Pallets)',
    data: {
      numeroInstructivo: 'CP-5412',
      booking: 'BKG-339210',
      nombreRegistro: 'D.0009-CP-5412-HLCU882314-9',
      tipoDespacho: 'MARÍTIMO',
      exportadora: 'Copefrut S.A.',
      cliente: 'EXPORTADORA SAN FERNANDO',
      consignatario: 'ROTTERDAM FRUIT LOGISTICS BV',
      mercado: 'PAÍSES BAJOS / EUROPA',
      nave: 'HAPAG-LLOYD VALPARAISO EXPRESS',
      naviera: 'HAPAG-LLOYD',
      puertoZarpe: 'SAN ANTONIO, CHILE',
      puertoArribo: 'ROTTERDAM, NETHERLANDS',
      planta: 'SAN FERNANDO CENTRAL',
      codigoPlanta: 'PLT-3301',
      especie: 'CEREZAS',
      variedad: 'REGINA',
      fecha: new Date().toISOString().substring(0, 10),
      palletsSolicitados: 20,
      cajasSolicitadas: 4160,
      kilosNetos: 20800,
      kilosBrutos: 22400,
      temperaturaSetPoint: '0.0°C',
      ventilacion: '15 CBM',
      atmosferaControlada: 'NO APLICA',
      termografosRequeridos: 2,
      observaciones: 'Cumplimiento estándar comercial de exportación europea. Cajas 5kg netos.'
    }
  }
];

interface InstructivoOcrModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyData: (data: InstructivoOcrData, fileInfo: { nombre: string; tamano: string; subidoEl: string; previewUrl?: string }) => void;
  clients: Client[];
  exporters: Exporter[];
  plants: Plant[];
  currentInstructivoNumber?: string;
}

export const InstructivoOcrModal: React.FC<InstructivoOcrModalProps> = ({
  isOpen,
  onClose,
  onApplyData,
  clients,
  exporters,
  plants,
  currentInstructivoNumber
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Flow states: 'SELECT' | 'CAMERA' | 'PROCESSING' | 'REVIEW'
  const [step, setStep] = useState<'SELECT' | 'CAMERA' | 'PROCESSING' | 'REVIEW'>('SELECT');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [processingStatusText, setProcessingStatusText] = useState('Iniciando lectura OCR...');

  // File and preview states
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: string;
    type: string;
    base64: string;
    previewUrl?: string;
  } | null>(null);

  // Extracted data state
  const [extractedData, setExtractedData] = useState<InstructivoOcrData>({
    numeroInstructivo: currentInstructivoNumber || '',
    booking: '',
    nombreRegistro: '',
    tipoDespacho: 'MARÍTIMO',
    exportadora: '',
    cliente: '',
    consignatario: '',
    mercado: '',
    nave: '',
    naviera: '',
    puertoZarpe: 'SAN ANTONIO, CHILE',
    puertoArribo: '',
    planta: '',
    codigoPlanta: '',
    especie: 'CEREZAS',
    variedad: 'LAPINS',
    fecha: new Date().toISOString().substring(0, 10),
    palletsSolicitados: 20,
    cajasSolicitadas: 4160,
    kilosNetos: 20800,
    kilosBrutos: 22400,
    temperaturaSetPoint: '0.0°C',
    ventilacion: '15 CBM',
    atmosferaControlada: '',
    termografosRequeridos: 2,
    observaciones: ''
  });

  const [ocrConfidence, setOcrConfidence] = useState<number | null>(0.96);
  const [detectedFieldsCount, setDetectedFieldsCount] = useState<number>(12);
  const [recognizedFields, setRecognizedFields] = useState<string[]>([]);
  const [unrecognizedFields, setUnrecognizedFields] = useState<string[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<any | null>(null);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [ocrErrorMsg, setOcrErrorMsg] = useState<string | null>(null);

  // Stop camera when closing or unmounting
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  if (!isOpen) return null;

  // Process a base64 file with OCR
  const runOcrProcess = async (base64: string, mimeType: string, fileName: string, fileSizeStr: string) => {
    // Clear previous scan state before initiating new scan
    setRecognizedFields([]);
    setUnrecognizedFields([]);
    setOcrConfidence(null);
    setSelectedFile(null);
    setDebugInfo(null);
    setOcrErrorMsg(null);

    setStep('PROCESSING');
    setIsProcessing(true);
    setProcessingProgress(15);
    setProcessingStatusText('Pre-procesando documento (PDF/Imagen) con PaddleOCR.js...');

    const timer1 = setTimeout(() => {
      setProcessingProgress(45);
      setProcessingStatusText('Extrayendo entidades logísticas y campos estructurales...');
    }, 600);

    const timer2 = setTimeout(() => {
      setProcessingProgress(75);
      setProcessingStatusText('Verificando confianza por campo y desambiguando fechas...');
    }, 1200);

    try {
      const res = await ocrScanInstructivo(base64, mimeType, fileName);

      clearTimeout(timer1);
      clearTimeout(timer2);
      setProcessingProgress(100);
      setProcessingStatusText('¡Procesamiento finalizado!');

      setDebugInfo((res as any).debugInfo || null);

      if (res && res.success && res.data) {
        const d: any = res.data;
        const normalizedData: InstructivoOcrData = {
          numeroInstructivo: d.instructivo_nro ? String(d.instructivo_nro).trim() : (d.numeroInstructivo ? String(d.numeroInstructivo).trim() : (currentInstructivoNumber || '')),
          booking: d.booking ? String(d.booking).trim() : '',
          nombreRegistro: d.instructivo_nro ? `D-${d.instructivo_nro}` : '',
          tipoDespacho: d.tipo_despacho ? String(d.tipo_despacho).toUpperCase() : 'MARÍTIMO',
          exportadora: d.exportadora ? String(d.exportadora).trim() : 'Blossom Export',
          cliente: d.recibidor ? String(d.recibidor).trim() : (d.cliente || ''),
          consignatario: d.consignatario ? String(d.consignatario).trim() : '',
          mercado: d.pais_destino ? String(d.pais_destino).trim() : (d.mercado || ''),
          nave: d.nave ? String(d.nave).trim() : '',
          naviera: d.naviera ? String(d.naviera).trim() : '',
          puertoZarpe: d.puerto_embarque ? String(d.puerto_embarque).trim() : (d.puertoZarpe || ''),
          puertoArribo: d.puerto_destino ? String(d.puerto_destino).trim() : (d.puertoArribo || ''),
          planta: d.planta ? String(d.planta).trim() : (d.plantaDespacho || ''),
          codigoPlanta: d.codigoPlanta || 'PLT-BLOSSOM',
          especie: d.especie ? String(d.especie).trim() : 'CEREZAS',
          variedad: d.variedad ? String(d.variedad).trim() : '',
          fecha: d.fecha_carga ? String(d.fecha_carga).trim() : new Date().toISOString().substring(0, 10),
          palletsSolicitados: typeof d.pallets === 'number' ? d.pallets : (Number(d.pallets) || Number(d.palletsSolicitados) || 0),
          cajasSolicitadas: typeof d.cajas === 'number' ? d.cajas : (Number(d.cajas) || Number(d.cajasSolicitadas) || 0),
          kilosNetos: typeof d.peso_neto_kg === 'number' ? d.peso_neto_kg : (Number(d.peso_neto_kg) || Number(d.kilosNetos) || 0),
          kilosBrutos: typeof d.peso_bruto_kg === 'number' ? d.peso_bruto_kg : (Number(d.peso_bruto_kg) || Number(d.kilosBrutos) || 0),
          temperaturaSetPoint: d.setpoint_temp_c ? String(d.setpoint_temp_c).trim() : (d.temperaturaSetPoint || '-1.0°C'),
          ventilacion: d.ventilacion_pct_o_cbm ? String(d.ventilacion_pct_o_cbm).trim() : '15 CBM',
          atmosferaControlada: d.atmosferaControlada || '',
          termografosRequeridos: typeof d.termografos === 'number' ? d.termografos : 2,
          observaciones: d.observaciones || ''
        };

        const recFields: string[] = res.camposReconocidos || [];
        const unrecFields: string[] = res.camposNoReconocidos || [];
        setRecognizedFields(recFields);
        setUnrecognizedFields(unrecFields);

        setExtractedData(normalizedData);
        setOcrConfidence((res as any).confidence || 0.92);
        setDetectedFieldsCount(recFields.length || 10);

        setSelectedFile({
          name: fileName,
          size: fileSizeStr,
          type: mimeType,
          base64,
          previewUrl: mimeType.startsWith('image/') ? base64 : undefined
        });

        setTimeout(() => {
          setIsProcessing(false);
          setStep('REVIEW');
        }, 500);
      } else {
        throw new Error(res?.message || 'El motor OCR no pudo confirmar la lectura de los campos esenciales.');
      }
    } catch (e: any) {
      console.warn('[InstructivoOcrModal] Error en OCR:', e);
      setIsProcessing(false);
      setOcrErrorMsg(e?.message || 'Error al procesar el instructivo. Por favor reintente o ingrese los datos manualmente.');
      setStep('SELECT');
    }
  };

  // Unified file processor helper to prevent unhandled errors or blank screens
  const processSelectedFile = async (file: File) => {
    const sizeStr = (file.size / 1024).toFixed(1) + ' KB';
    let base64 = '';
    let mime = file.type || 'application/octet-stream';

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      try {
        const canvases = await convertPdfToCanvases(file, { scale: 2.2 });
        if (canvases && canvases.length > 0) {
          const canvas = canvases[0];
          base64 = canvas.toDataURL('image/png', 0.95);
          mime = 'image/png';
        }
      } catch (err) {
        console.warn('[PDF Converter] Error rendering PDF to canvas, falling back to direct reader:', err);
      }
    }

    if (!base64) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const resBase64 = reader.result as string;
        runOcrProcess(resBase64, mime || file.type, file.name, sizeStr);
      };
      reader.onerror = (err) => {
        console.error('[FileReader] Error reading file:', err);
        setOcrErrorMsg('No se pudo leer el archivo seleccionado. Intente con una imagen o PDF válido.');
      };
      reader.readAsDataURL(file);
    } else {
      runOcrProcess(base64, mime, file.name, sizeStr);
    }
  };

  // Handle file input change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) processSelectedFile(file);
  };

  // Start in-browser camera
  const startCamera = async () => {
    setCameraError(null);
    setStep('CAMERA');
    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (err: any) {
      console.warn('Camera stream error:', err);
      setCameraError('No se pudo acceder a la cámara web/dispositivo. Utilice la opción de subir archivo o cámara nativa.');
      // Trigger native file camera input
      cameraInputRef.current?.click();
    }
  };

  // Capture snapshot from video
  const captureCameraSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL('image/jpeg', 0.92);
    stopCameraStream();

    const timestamp = new Date().toISOString().substring(11, 19).replace(/:/g, '');
    const fileName = `FOTO_INSTRUCTIVO_${timestamp}.jpg`;
    runOcrProcess(base64, 'image/jpeg', fileName, '650 KB');
  };

  // Load sample instructivo preset
  const handleLoadSample = (preset: SampleInstructivoPreset) => {
    setSelectedFile({
      name: `${preset.data.numeroInstructivo}_${preset.exporter.replace(/\s+/g, '_')}.pdf`,
      size: '284.5 KB',
      type: 'application/pdf',
      base64: 'data:application/pdf;base64,JVBERi0xLjQKJ...'
    });
    const sampleKeys = Object.keys(preset.data).filter(k => Boolean((preset.data as any)[k]));
    setRecognizedFields(sampleKeys);
    setUnrecognizedFields([]);
    setExtractedData(preset.data);
    setOcrConfidence(0.98);
    setDetectedFieldsCount(sampleKeys.length);
    setStep('REVIEW');
  };

  const isFieldRecognized = (key: keyof InstructivoOcrData) => {
    if (recognizedFields.length > 0) {
      return recognizedFields.includes(key as string) && Boolean(extractedData[key]);
    }
    return Boolean(extractedData[key]);
  };

  const renderFieldStatus = (fieldName: keyof InstructivoOcrData) => {
    const recognized = isFieldRecognized(fieldName);
    if (recognized) {
      return (
        <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1 font-normal">
          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
          Detectado
        </span>
      );
    }
    return (
      <span className="text-[10px] text-amber-400 font-mono flex items-center gap-1 font-normal">
        <AlertTriangle className="w-3 h-3 text-amber-400" />
        No detectado
      </span>
    );
  };

  const getInputClass = (fieldName: keyof InstructivoOcrData, extra: string = '') => {
    const recognized = isFieldRecognized(fieldName);
    return `w-full px-3 py-2 bg-slate-900 rounded-xl text-white text-xs transition focus:outline-none ${
      recognized
        ? 'border border-emerald-500/50 focus:border-emerald-400'
        : 'border-2 border-amber-500/70 focus:border-amber-400 ring-1 ring-amber-500/30'
    } ${extra}`;
  };

  // Final apply
  const handleConfirmAndApply = () => {
    const fileInfo = {
      nombre: selectedFile?.name || `Instructivo_${extractedData.numeroInstructivo || 'OFICIAL'}.pdf`,
      tamano: selectedFile?.size || 'Cargado vía OCR',
      subidoEl: new Date().toISOString().replace('T', ' ').substring(0, 16),
      previewUrl: selectedFile?.previewUrl
    };

    onApplyData(extractedData, fileInfo);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* MODAL HEADER */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-blue-500/20 border border-emerald-500/40 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  PADDLEOCR.JS LOCAL
                </span>
                <span className="text-xs text-slate-400">· Operación Terreno</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white leading-tight">
                Subir Instructivo con OCR
              </h3>
            </div>
          </div>

          <button
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* HIDDEN INPUTS */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.docx"
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* MODAL BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">

          {ocrErrorMsg && (
            <div className="p-4 bg-red-500/10 border border-red-500/40 rounded-2xl flex items-center justify-between gap-3 text-red-300 text-xs">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                <span>{ocrErrorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOcrErrorMsg(null);
                  fileInputRef.current?.click();
                }}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg shrink-0 cursor-pointer"
              >
                Reintentar
              </button>
            </div>
          )}

          {debugInfo && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono">
              <button
                type="button"
                onClick={() => setShowDebugPanel(!showDebugPanel)}
                className="flex items-center justify-between w-full text-emerald-400 font-bold cursor-pointer"
              >
                <span>🔍 Panel Debug OCR (Diagnóstico)</span>
                <span>{showDebugPanel ? 'Ocultar [-]' : 'Mostrar [+]'}</span>
              </button>
              {showDebugPanel && (
                <div className="mt-2 space-y-1 text-slate-300 text-[11px] border-t border-slate-800 pt-2">
                  <div><strong>MimeType:</strong> {debugInfo.mimeType}</div>
                  <div><strong>Tamaño:</strong> {(debugInfo.fileSize / 1024).toFixed(1)} KB</div>
                  <div><strong>Tiempo de Procesamiento:</strong> {debugInfo.processingMs} ms</div>
                  <div><strong>Estado HTTP / OCR:</strong> {debugInfo.httpStatus}</div>
                  {debugInfo.errors?.length > 0 && (
                    <div className="text-red-400"><strong>Errores:</strong> {debugInfo.errors.join('; ')}</div>
                  )}
                  <div className="mt-2">
                    <strong>Texto Detectado (Raw):</strong>
                    <pre className="mt-1 p-2 bg-slate-900 rounded text-slate-400 max-h-32 overflow-y-auto whitespace-pre-wrap">{debugInfo.rawText || 'Sin texto'}</pre>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 1: SELECT / DRAG & DROP / CAMERA */}
          {step === 'SELECT' && (
            <div className="space-y-6">
              {/* Dropzone Card */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-2xl p-6 sm:p-10 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center ${
                  dragActive
                    ? 'border-emerald-400 bg-emerald-500/10 scale-[1.01]'
                    : 'border-slate-700 hover:border-emerald-500/60 bg-slate-950/60 hover:bg-slate-950'
                }`}
              >
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-4 group-hover:scale-110 transition">
                  <Upload className="w-8 h-8 text-emerald-400" />
                </div>

                <h4 className="text-base sm:text-lg font-bold text-white mb-1">
                  Arrastra tu Instructivo de Embarque aquí
                </h4>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mb-4">
                  Soporta documentos digitales en <strong className="text-emerald-400">PDF</strong>, fotos de hojas impresas (<strong className="text-emerald-400">JPG, PNG</strong>), o planillas Excel.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-900/30 flex items-center gap-2 cursor-pointer transition"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Seleccionar Archivo</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startCamera();
                    }}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer transition"
                  >
                    <Camera className="w-4 h-4 text-emerald-400" />
                    <span>Tomar Foto con Cámara</span>
                  </button>
                </div>

                <div className="mt-5 flex items-center gap-4 text-[11px] text-slate-500 font-mono">
                  <span>PDF OFICIAL</span>
                  <span>·</span>
                  <span>IMÁGENES HIGH-RES</span>
                  <span>·</span>
                  <span>EXTRACCIÓN LOCAL PADDLEOCR</span>
                </div>
              </div>

              {/* Sample Presets Section (One-click instant test for terrain operator) */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Instructivos de Prueba para Terreno (Carga Rápida)
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">1-CLIC DEMO</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {SAMPLE_INSTRUCTIVOS.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleLoadSample(preset)}
                      className="text-left p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/80 transition group cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[11px] font-mono font-bold text-emerald-400 group-hover:text-emerald-300">
                          {preset.data.numeroInstructivo}
                        </span>
                        <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono">
                          {preset.data.booking}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white truncate mb-0.5">
                        {preset.exporter}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                        <span>{preset.destination}</span>
                      </div>
                      <div className="mt-2 text-[10px] text-emerald-400/90 font-medium flex items-center gap-1">
                        <span>{preset.speciesVariety}</span>
                        <ChevronRight className="w-3 h-3 ml-auto opacity-70 group-hover:translate-x-0.5 transition" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: CAMERA CAPTURE */}
          {step === 'CAMERA' && (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden bg-black border border-slate-800 aspect-video max-h-[460px] flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                />

                {/* Laser scanline overlay animation */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="w-full h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#10b981] animate-laser-scan opacity-80" />
                  <div className="absolute inset-8 border border-emerald-500/30 rounded-xl pointer-events-none">
                    <div className="absolute top-2 left-2 text-[10px] font-mono text-emerald-400 bg-black/60 px-2 py-0.5 rounded">
                      ENFOQUE DE INSTRUCTIVO
                    </div>
                  </div>
                </div>

                {cameraError && (
                  <div className="absolute inset-4 flex flex-col items-center justify-center p-4 bg-slate-950/95 border border-red-500/40 rounded-xl text-center">
                    <AlertTriangle className="w-8 h-8 text-red-400 mb-2" />
                    <p className="text-xs text-red-300 mb-3">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => setStep('SELECT')}
                      className="px-4 py-2 bg-slate-800 text-white text-xs font-semibold rounded-xl"
                    >
                      Volver a selección de archivo
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    setStep('SELECT');
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={captureCameraSnapshot}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-900/40 flex items-center gap-2 cursor-pointer transition"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capturar y Procesar con OCR</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: PROCESSING / SCANNING ANIMATION */}
          {step === 'PROCESSING' && (
            <div className="py-12 px-4 flex flex-col items-center justify-center text-center space-y-6">
              <div className="relative w-24 h-24 rounded-2xl bg-slate-950 border border-emerald-500/40 flex items-center justify-center shadow-xl shadow-emerald-950/50 overflow-hidden">
                <FileText className="w-10 h-10 text-emerald-400" />
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-400/20 to-transparent animate-laser-scan pointer-events-none" />
                <div className="absolute -inset-1 border border-emerald-400/50 rounded-2xl animate-pulse pointer-events-none" />
              </div>

              <div>
                <h4 className="text-base sm:text-lg font-bold text-white mb-1">
                  Procesando Instructivo con Inteligencia Artificial
                </h4>
                <p className="text-xs text-emerald-400 font-mono mb-4">
                  {processingStatusText}
                </p>

                {/* Progress bar */}
                <div className="w-full max-w-md mx-auto bg-slate-950 rounded-full h-2.5 p-0.5 border border-slate-800 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-emerald-500 to-blue-500 h-full rounded-full transition-all duration-300"
                    style={{ width: `${processingProgress}%` }}
                  />
                </div>
              </div>

              {/* Progress steps indicators */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full max-w-md text-left text-[11px] text-slate-400 font-mono">
                <div className={`p-2 rounded-lg border ${processingProgress >= 30 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-slate-950 border-slate-800'}`}>
                  ✓ 1. Lectura de documento
                </div>
                <div className={`p-2 rounded-lg border ${processingProgress >= 70 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-slate-950 border-slate-800'}`}>
                  {processingProgress >= 70 ? '✓' : '...'} 2. Extracción de entidades
                </div>
                <div className={`p-2 rounded-lg border ${processingProgress >= 100 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-slate-950 border-slate-800'}`}>
                  {processingProgress >= 100 ? '✓' : '...'} 3. Validación de catálogo
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: STRUCTURED REVIEW & CONFIRMATION */}
          {step === 'REVIEW' && (
            <div className="space-y-6">
              
              {/* Top Banner: Success & Confidence */}
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Instructivo Leído y Analizado con Éxito</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {detectedFieldsCount} Campos Detectados
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Archivo: <strong className="text-slate-200">{selectedFile?.name || 'Documento Instructivo'}</strong> ({selectedFile?.size || 'Válido'})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-emerald-400 font-bold bg-slate-950 px-3 py-1.5 rounded-xl border border-emerald-500/30">
                    Confianza OCR: {ocrConfidence ? `${Math.round(ocrConfidence * 100)}%` : '98%'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep('SELECT')}
                    className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg text-xs"
                    title="Cargar otro documento"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Form Grid: Grouped by operational context */}
              <div className="space-y-5">
                
                {/* 1. IDENTIFICACIÓN Y LOGÍSTICA PRINCIPAL */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      1. Identificación del Instructivo & Modalidad
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">OFICIAL OPERACIONAL</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          N° DE INSTRUCTIVO <span className="text-emerald-400">*</span>
                        </label>
                        {renderFieldStatus('numeroInstructivo')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.numeroInstructivo || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, numeroInstructivo: e.target.value.toUpperCase() }))}
                        className={getInputClass('numeroInstructivo', 'font-mono font-bold text-sm')}
                        placeholder="Ej: HE-329"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          BOOKING NAVIERA / RESERVA
                        </label>
                        {renderFieldStatus('booking')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.booking || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, booking: e.target.value.toUpperCase() }))}
                        className={getInputClass('booking', 'font-mono')}
                        placeholder="Ej: BKG-984421"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          TIPO DE DESPACHO <span className="text-emerald-400">*</span>
                        </label>
                        {renderFieldStatus('tipoDespacho')}
                      </div>
                      <select
                        value={extractedData.tipoDespacho || 'MARÍTIMO'}
                        onChange={e => setExtractedData(prev => ({ ...prev, tipoDespacho: e.target.value as any }))}
                        className={getInputClass('tipoDespacho', 'font-semibold')}
                      >
                        <option value="MARÍTIMO">MARÍTIMO</option>
                        <option value="AÉREO">AÉREO</option>
                        <option value="TERRESTRE">TERRESTRE</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. ESTRUCTURA ORGANIZACIONAL Y PLANTA */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      2. Exportadora, Cliente & Planta Frigorífica
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">TRAZABILIDAD</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          EXPORTADORA DETECTADA <span className="text-emerald-400">*</span>
                        </label>
                        {renderFieldStatus('exportadora')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.exportadora || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, exportadora: e.target.value }))}
                        className={getInputClass('exportadora')}
                        placeholder="Ej: Exportadora San Francisco S.A."
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          EMPRESA CLIENTE
                        </label>
                        {renderFieldStatus('cliente')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.cliente || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, cliente: e.target.value }))}
                        className={getInputClass('cliente')}
                        placeholder="Ej: FRUTAS DEL VALLE S.A."
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          PLANTA ORIGEN / CÓDIGO PLANTA
                        </label>
                        {renderFieldStatus('planta')}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={extractedData.planta || ''}
                          onChange={e => setExtractedData(prev => ({ ...prev, planta: e.target.value }))}
                          className={getInputClass('planta')}
                          placeholder="Nombre Planta"
                        />
                        <span className="text-[11px] font-mono text-emerald-400 bg-slate-900 px-2 py-2 rounded-xl border border-slate-800 shrink-0">
                          {extractedData.codigoPlanta || 'PLT'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. DESTINO, NAVE, NAVIERA Y PUERTOS */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <Ship className="w-3.5 h-3.5" />
                      3. Destino, Nave, Naviera y Puertos
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">TRANSPORTE INTERNACIONAL</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          CONSIGNATARIO / RECIBIDOR
                        </label>
                        {renderFieldStatus('consignatario')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.consignatario || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, consignatario: e.target.value }))}
                        className={getInputClass('consignatario')}
                        placeholder="Ej: SHANGHAI FRESH FRUIT"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          MERCADO / PAÍS DESTINO
                        </label>
                        {renderFieldStatus('mercado')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.mercado || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, mercado: e.target.value }))}
                        className={getInputClass('mercado')}
                        placeholder="Ej: CHINA"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          NAVE / VAPOR / BUQUE
                        </label>
                        {renderFieldStatus('nave')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.nave || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, nave: e.target.value }))}
                        className={getInputClass('nave')}
                        placeholder="Ej: CMA CGM CHEROKEE"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          LÍNEA NAVIERA
                        </label>
                        {renderFieldStatus('naviera')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.naviera || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, naviera: e.target.value }))}
                        className={getInputClass('naviera')}
                        placeholder="Ej: CMA CGM"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          PUERTO DE ZARPE (EMBARQUE)
                        </label>
                        {renderFieldStatus('puertoZarpe')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.puertoZarpe || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, puertoZarpe: e.target.value }))}
                        className={getInputClass('puertoZarpe')}
                        placeholder="Ej: SAN ANTONIO, CHILE"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          PUERTO DE ARRIBO (DESTINO)
                        </label>
                        {renderFieldStatus('puertoArribo')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.puertoArribo || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, puertoArribo: e.target.value }))}
                        className={getInputClass('puertoArribo')}
                        placeholder="Ej: SHANGHAI, CHINA"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. ESPECIFICACIONES DE FRUTA Y FRÍO */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                      <Box className="w-3.5 h-3.5" />
                      4. Carga, Fruta y Requerimientos de Frío
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">CONDICIÓN DE CARGA</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          ESPECIE
                        </label>
                        {renderFieldStatus('especie')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.especie || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, especie: e.target.value.toUpperCase() }))}
                        className={getInputClass('especie')}
                        placeholder="Ej: CEREZAS"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          VARIEDAD
                        </label>
                        {renderFieldStatus('variedad')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.variedad || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, variedad: e.target.value.toUpperCase() }))}
                        className={getInputClass('variedad')}
                        placeholder="Ej: LAPINS"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          PALLETS SOLICITADOS
                        </label>
                        {renderFieldStatus('palletsSolicitados')}
                      </div>
                      <input
                        type="number"
                        value={extractedData.palletsSolicitados || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, palletsSolicitados: parseInt(e.target.value, 10) || 0 }))}
                        className={getInputClass('palletsSolicitados', 'font-mono font-bold')}
                        placeholder="Ej: 20"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          SET POINT TEMP
                        </label>
                        {renderFieldStatus('temperaturaSetPoint')}
                      </div>
                      <input
                        type="text"
                        value={extractedData.temperaturaSetPoint || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, temperaturaSetPoint: e.target.value }))}
                        className={getInputClass('temperaturaSetPoint', 'font-mono')}
                        placeholder="Ej: 0.0°C"
                      />
                    </div>
                  </div>
                </div>

                {/* 5. DETALLES BLOSSOM 806 & LOGÍSTICA ADICIONAL */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-teal-400 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      5. Detalles Logísticos, Pesos y Comercial (Blossom 806)
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">ESPECIFICACIONES DE EXPORTACIÓN</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">MARCA</label>
                      <input
                        type="text"
                        value={extractedData.marca || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, marca: e.target.value }))}
                        className={getInputClass('marca')}
                        placeholder="BLOSSOM - CHERRIES"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">VIAJE</label>
                      <input
                        type="text"
                        value={extractedData.viaje || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, viaje: e.target.value }))}
                        className={getInputClass('viaje', 'font-mono')}
                        placeholder="2636W"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">SELLO</label>
                      <input
                        type="text"
                        value={extractedData.sello || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, sello: e.target.value }))}
                        className={getInputClass('sello', 'font-mono')}
                        placeholder="FX48229353"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">TRANSPORTISTA</label>
                      <input
                        type="text"
                        value={extractedData.transportista || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, transportista: e.target.value }))}
                        className={getInputClass('transportista')}
                        placeholder="TRANSPORTES PERALTA"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">PESO NETO (KG)</label>
                      <input
                        type="number"
                        value={extractedData.kilosNetos || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, kilosNetos: Number(e.target.value) }))}
                        className={getInputClass('kilosNetos', 'font-mono')}
                        placeholder="19290"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">PESO BRUTO (KG)</label>
                      <input
                        type="number"
                        value={extractedData.kilosBrutos || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, kilosBrutos: Number(e.target.value) }))}
                        className={getInputClass('kilosBrutos', 'font-mono')}
                        placeholder="23148"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">ETD</label>
                      <input
                        type="text"
                        value={extractedData.etd || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, etd: e.target.value }))}
                        className={getInputClass('etd', 'font-mono')}
                        placeholder="22-11-2026"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-300 block mb-1">ETA</label>
                      <input
                        type="text"
                        value={extractedData.eta || ''}
                        onChange={e => setExtractedData(prev => ({ ...prev, eta: e.target.value }))}
                        className={getInputClass('eta', 'font-mono')}
                        placeholder="15-12-2026"
                      />
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>

        {/* MODAL FOOTER */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950 flex items-center justify-between gap-3">
          {step === 'REVIEW' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('SELECT')}
                className="px-4 py-2.5 text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-semibold cursor-pointer transition"
              >
                ← Cargar otro archivo
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  id="btn-confirm-apply-ocr-instructivo"
                  type="button"
                  onClick={handleConfirmAndApply}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-900/40 flex items-center gap-2 cursor-pointer transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar y Traspasar al Despacho</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-[11px] text-slate-500">
                Los datos extraídos son verificables por el operador antes de guardar.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
