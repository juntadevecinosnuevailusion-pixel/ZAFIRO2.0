import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Camera,
  Upload,
  X,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  Edit2,
  Eye,
  SwitchCamera,
  ShieldCheck,
  Check
} from 'lucide-react';
import { RequestedPallet, RequestedPalletOrigin, Species, Variety, Dispatch, FolioValidationItemResult } from '../../types';
import { ocrScanPalletList } from '../../services/api';
import { folioValidationService } from '../../services/folioValidationService';

interface FolioCameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmFolios: (folios: Array<Partial<RequestedPallet>>) => void;
  clientId: string;
  exporterId: string;
  plantId: string;
  allDispatches?: Dispatch[];
}

export const FolioCameraScannerModal: React.FC<FolioCameraScannerModalProps> = ({
  isOpen,
  onClose,
  onConfirmFolios,
  clientId,
  exporterId,
  plantId,
  allDispatches = []
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrStatusMsg, setOcrStatusMsg] = useState<string | null>(null);
  const [extractedItems, setExtractedItems] = useState<
    Array<{
      id: string;
      folio: string;
      especie: string;
      variedad: string;
      calibre: string;
      cajas: number;
      codigoEmbalaje: string;
    }>
  >([]);
  const [validationMap, setValidationMap] = useState<Record<string, FolioValidationItemResult>>({});
  const [cleanAuditMsg, setCleanAuditMsg] = useState<string | null>(null);

  // Real-time validate extracted folios
  useEffect(() => {
    const validFolios = extractedItems.map(i => i.folio.trim()).filter(Boolean);
    if (validFolios.length === 0) {
      setValidationMap({});
      return;
    }

    folioValidationService
      .validateBatch(
        validFolios.map(f => ({ folio: f })),
        { clientId, exporterId, plantId, allDispatches }
      )
      .then(res => {
        const map: Record<string, FolioValidationItemResult> = {};
        res.items.forEach(it => {
          map[it.folio] = it;
        });
        setValidationMap(map);
      })
      .catch(err => console.warn('Error validating OCR items:', err));
  }, [extractedItems, clientId, exporterId, plantId, allDispatches]);

  // Duplicate detection in OCR extracted items
  const duplicateFolios = useMemo(() => {
    const seen = new Set<string>();
    const dupes = new Set<string>();
    extractedItems.forEach(i => {
      const f = i.folio.trim().toUpperCase();
      if (!f) return;
      if (seen.has(f)) dupes.add(f);
      else seen.add(f);
    });
    return Array.from(dupes);
  }, [extractedItems]);

  const handleCleanDuplicates = () => {
    const folios = extractedItems.map(i => i.folio).filter(Boolean);
    const { cleanedList, removedCount } = folioValidationService.cleanupDuplicatesAndAudit(
      folios,
      {
        clientId,
        reason: 'Depuración auditada de folios duplicados en captura OCR / Cámara'
      }
    );

    const seen = new Set<string>();
    const cleanedItems: typeof extractedItems = [];
    extractedItems.forEach(item => {
      const f = item.folio.trim().toUpperCase();
      if (f && !seen.has(f) && cleanedList.includes(f)) {
        seen.add(f);
        cleanedItems.push(item);
      }
    });

    setExtractedItems(cleanedItems);
    setCleanAuditMsg(`Se depuraron ${removedCount} folios duplicados de la captura OCR.`);
    setTimeout(() => setCleanAuditMsg(null), 4000);
  };

  // Start / stop camera
  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    try {
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: mode,
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      };
      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      console.warn('Could not access camera device directly, use file upload:', err);
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      setStream(null);
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setCapturedImage(null);
      setExtractedItems([]);
      setOcrStatusMsg(null);
    }
    return () => stopCamera();
  }, [isOpen]);

  const toggleFacingMode = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    startCamera(next);
  };

  const captureFrame = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);
    stopCamera();
    processImageWithOcr(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setCapturedImage(dataUrl);
      processImageWithOcr(dataUrl, file.type);
    };
    reader.readAsDataURL(file);
  };

  const processImageWithOcr = async (imageBase64: string, mimeType = 'image/jpeg') => {
    setIsProcessing(true);
    setOcrStatusMsg('Analizando imagen con OCR inteligente...');

    try {
      const res = await ocrScanPalletList(imageBase64, mimeType);
      if (res && res.folios && res.folios.length > 0) {
        const makeSafeId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `fcs-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`);
        const items = res.folios.map((f: any) => ({
          id: makeSafeId(),
          folio: String(f.folio || '').trim().toUpperCase(),
          especie: String(f.especie || 'CEREZAS').toUpperCase(),
          variedad: String(f.variedad || 'LAPINS').toUpperCase(),
          calibre: String(f.calibre || '2JD').toUpperCase(),
          cajas: Number(f.cajas) || 160,
          codigoEmbalaje: String(f.codigoEmbalaje || '123')
        }));
        setExtractedItems(items);
        setOcrStatusMsg(`OCR Exitoso: Se identificaron ${items.length} folios. Verifique los datos antes de confirmar.`);
      } else {
        const makeSafeId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `fcs-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`);
        setOcrStatusMsg('REVISIÓN MANUAL: No se detectaron folios nítidos automáticamente. Ingrese los folios de la imagen manualmente.');
        setExtractedItems([
          {
            id: makeSafeId(),
            folio: '',
            especie: 'CEREZAS',
            variedad: 'LAPINS',
            calibre: '2JD',
            cajas: 160,
            codigoEmbalaje: '123'
          }
        ]);
      }
    } catch (e) {
      console.warn('OCR error:', e);
      setOcrStatusMsg('REVISIÓN MANUAL: Ingrese los datos de la captura.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleItemChange = (id: string, field: string, value: any) => {
    setExtractedItems(prev =>
      prev.map(item => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    setExtractedItems(prev => prev.filter(i => i.id !== id));
  };

  const handleAddNewItem = () => {
    const makeSafeId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `fcs-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`);
    setExtractedItems(prev => [
      ...prev,
      {
        id: makeSafeId(),
        folio: '',
        especie: 'CEREZAS',
        variedad: 'LAPINS',
        calibre: '2JD',
        cajas: 160,
        codigoEmbalaje: '123'
      }
    ]);
  };

  const handleConfirm = () => {
    const valid = extractedItems.filter(i => i.folio && i.folio.trim() !== '');
    if (valid.length === 0) {
      alert('Debe ingresar al menos un número de folio válido.');
      return;
    }
    const pallets: Array<Partial<RequestedPallet>> = valid.map(i => ({
      folio: i.folio.trim().toUpperCase(),
      speciesName: i.especie,
      varietyName: i.variedad,
      caliber: i.calibre,
      boxes: i.cajas,
      codigoEmbalaje: i.codigoEmbalaje,
      origin: 'OCR',
      clientId,
      exporterId,
      plantId
    }));
    onConfirmFolios(pallets);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] border border-[#A8B5C4] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#004DB3] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <Camera className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Capturar Folios mediante Cámara / OCR
              </h2>
              <p className="text-xs text-blue-100">
                Fotografíe documentos, listas impresas o etiquetas de pallets para extraer folios
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Camera Viewfinder or Image Preview */}
          {!capturedImage ? (
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-700 aspect-video max-h-[380px] flex items-center justify-center">
              {cameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {/* Overlay Guides */}
                  <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-[#00A6FF]/60 m-6 rounded-xl flex items-center justify-center">
                    <span className="bg-slate-900/80 text-white text-[11px] font-mono px-3 py-1 rounded-full border border-white/20">
                      Enfoque la lista de folios o etiquetas aquí
                    </span>
                  </div>

                  {/* Camera Controls Bar */}
                  <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={toggleFacingMode}
                      className="p-3 bg-white/20 hover:bg-white/30 text-white rounded-full backdrop-blur-sm transition"
                      title="Cambiar cámara"
                    >
                      <SwitchCamera className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      id="btn-trigger-capture-camera"
                      onClick={captureFrame}
                      className="px-6 py-3 bg-[#6DB300] hover:bg-[#5ea000] text-white font-bold text-sm rounded-full shadow-lg flex items-center gap-2 transition cursor-pointer"
                    >
                      <Camera className="w-5 h-5" />
                      <span>Capturar Fotografía</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center p-6 space-y-3">
                  <Camera className="w-12 h-12 text-slate-500 mx-auto" />
                  <p className="text-sm text-slate-300 font-medium">
                    Cámara no iniciada o sin permisos directos
                  </p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => startCamera()}
                      className="px-4 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Activar Cámara</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Subir Foto desde Archivo</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden border border-slate-300 bg-slate-100 max-h-[200px] flex items-center justify-center">
                <img
                  src={capturedImage}
                  alt="Captura"
                  className="max-h-[200px] object-contain"
                  referrerPolicy="no-referrer"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCapturedImage(null);
                    setExtractedItems([]);
                    setOcrStatusMsg(null);
                    startCamera();
                  }}
                  className="absolute top-3 right-3 px-3 py-1.5 bg-slate-900/80 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 backdrop-blur-sm cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Volver a Capturar</span>
                </button>
              </div>

              {/* Status Message */}
              {ocrStatusMsg && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{ocrStatusMsg}</span>
                </div>
              )}

              {/* Extracted Folios Review Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Folios Identificados ({extractedItems.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    {duplicateFolios.length > 0 && (
                      <button
                        type="button"
                        onClick={handleCleanDuplicates}
                        className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold font-mono rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Depurar {duplicateFolios.length} Duplicados</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddNewItem}
                      className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar Folio Manual</span>
                    </button>
                  </div>
                </div>

                {cleanAuditMsg && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 font-bold flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>{cleanAuditMsg}</span>
                  </div>
                )}

                <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-[260px]">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 font-mono text-[11px] uppercase border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Folio (Obligatorio)</th>
                        <th className="px-3 py-2">Estado en ZAFIRO</th>
                        <th className="px-3 py-2">Especie</th>
                        <th className="px-3 py-2">Variedad</th>
                        <th className="px-3 py-2">Calibre</th>
                        <th className="px-3 py-2">Cajas</th>
                        <th className="px-3 py-2 text-right">Quitar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {extractedItems.map((item, idx) => {
                        const cleanF = item.folio.trim().toUpperCase();
                        const val = cleanF ? validationMap[cleanF] : undefined;
                        const isDupe = duplicateFolios.includes(cleanF);

                        return (
                          <tr
                            key={item.id}
                            className={`hover:bg-slate-50 ${
                              val?.status === 'YA_DESPACHADO'
                                ? 'bg-rose-50/70'
                                : isDupe
                                  ? 'bg-purple-50/70'
                                  : ''
                            }`}
                          >
                            <td className="px-3 py-2 font-mono font-bold text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={item.folio}
                                onChange={e => handleItemChange(item.id, 'folio', e.target.value)}
                                placeholder="Ej: 7891234"
                                className="w-full px-2 py-1 border border-slate-300 rounded font-mono font-bold text-blue-900 uppercase focus:border-blue-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2">
                              {cleanF ? (
                                isDupe ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-purple-100 text-purple-900 border border-purple-300">
                                    DUPLICADO EN CAPTURA
                                  </span>
                                ) : val ? (
                                  <div className="space-y-0.5 font-mono">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-block ${
                                        val.status === 'NUEVO'
                                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                          : val.status === 'YA_DESPACHADO'
                                            ? 'bg-rose-100 text-rose-900 border border-rose-300'
                                            : val.status === 'EN_PROCESO'
                                              ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                                      }`}
                                    >
                                      {val.badgeLabel || val.status}
                                    </span>
                                    {val.details?.existingCorrelativo && (
                                      <div className="text-[10px] text-rose-700">
                                        Prev: {val.details.existingCorrelativo} ({val.details.existingDate || 'Histórico'})
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-mono">Validando...</span>
                                )
                              ) : (
                                <span className="text-[10px] text-slate-400 font-mono">-</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={item.especie}
                                onChange={e => handleItemChange(item.id, 'especie', e.target.value)}
                                className="w-24 px-2 py-1 border border-slate-300 rounded font-semibold uppercase focus:border-blue-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={item.variedad}
                                onChange={e => handleItemChange(item.id, 'variedad', e.target.value)}
                                className="w-24 px-2 py-1 border border-slate-300 rounded font-semibold uppercase focus:border-blue-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={item.calibre}
                                onChange={e => handleItemChange(item.id, 'calibre', e.target.value)}
                                className="w-16 px-2 py-1 border border-slate-300 rounded font-mono uppercase focus:border-blue-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                value={item.cajas}
                                onChange={e => handleItemChange(item.id, 'cajas', parseInt(e.target.value) || 0)}
                                className="w-16 px-2 py-1 border border-slate-300 rounded font-mono text-center focus:border-blue-600 focus:outline-none"
                              />
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded transition"
                                title="Eliminar fila"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Hidden File Input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/*,application/pdf"
            className="hidden"
          />
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Subir Imagen o PDF</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>

            {capturedImage && (
              <button
                type="button"
                id="btn-confirm-ocr-folios"
                onClick={handleConfirm}
                disabled={isProcessing}
                className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-400 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Incorporar {extractedItems.filter(i => i.folio).length} Folios</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
