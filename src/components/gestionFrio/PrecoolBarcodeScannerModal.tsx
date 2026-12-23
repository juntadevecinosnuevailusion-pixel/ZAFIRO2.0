import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  X,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Barcode,
  Search,
  Layers,
  Sparkles,
  ShieldCheck,
  SwitchCamera,
  Flashlight,
  Check,
  AlertCircle
} from 'lucide-react';
import { PrecoolPalletEntry } from '../../types/GestionFrio';
import { precoolOperationalService } from '../../services/precool/precoolOperationalService';
import { BarcodeService } from '../../services/ocr/barcodeService';

interface PrecoolBarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  tunelNumero: number;
  tunelNombre: string;
  capacidadMaxima: number;
  ocupacionActual: number;
  plantId?: string;
  usuario: string;
  onConfirmPallet: (pallet: PrecoolPalletEntry) => void;
}

export const PrecoolBarcodeScannerModal: React.FC<PrecoolBarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  tunelNumero,
  tunelNombre,
  capacidadMaxima,
  ocupacionActual,
  plantId,
  usuario,
  onConfirmPallet
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  // Manual input state
  const [manualFolio, setManualFolio] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // Retrieved pallet preview state
  const [retrievedPallet, setRetrievedPallet] = useState<PrecoolPalletEntry | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Camera start / stop
  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);

        // Check torch capability
        const track = stream.getVideoTracks()[0];
        const capabilities = (track.getCapabilities ? track.getCapabilities() : {}) as any;
        setHasTorch(Boolean(capabilities.torch));
      }
    } catch (err: any) {
      console.warn('Error starting camera for barcode scanner:', err);
      setCameraError('No se pudo acceder a la cámara. Puede ingresar el folio manualmente.');
      setCameraActive(false);
    }
  }, [facingMode]);

  const stopCamera = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchOn(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setRetrievedPallet(null);
      setValidationError(null);
      setManualFolio('');
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && hasTorch) {
      try {
        const next = !torchOn;
        await track.applyConstraints({
          advanced: [{ torch: next } as any]
        });
        setTorchOn(next);
      } catch (e) {
        console.error('Error toggling torch:', e);
      }
    }
  };

  const handleLookupFolio = async (folioToQuery: string) => {
    const clean = String(folioToQuery || '').trim();
    if (!clean) return;

    setIsSearching(true);
    setValidationError(null);
    setRetrievedPallet(null);

    try {
      const res = await precoolOperationalService.lookupPalletForIncorporation({
        folio: clean,
        tunelNumero,
        plantId
      });

      if (!res.eligible) {
        setValidationError(res.error || 'Pallet no elegible para incorporación.');
      } else if (res.palletData) {
        setRetrievedPallet(res.palletData);
      }
    } catch (err: any) {
      setValidationError(err.message || 'Error consultando folio.');
    } finally {
      setIsSearching(false);
    }
  };

  // Continuous frame scanning loop
  useEffect(() => {
    if (!cameraActive || retrievedPallet) return;

    let isScanningFrame = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const barcodeService = BarcodeService.getInstance();

    const scanLoop = () => {
      if (!videoRef.current || videoRef.current.readyState < 2 || isScanningFrame) {
        animationFrameRef.current = requestAnimationFrame(scanLoop);
        return;
      }

      const video = videoRef.current;
      const w = video.videoWidth;
      const h = video.videoHeight;

      if (w > 0 && h > 0 && ctx) {
        isScanningFrame = true;
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);

        try {
          // Centered ROI crop for barcodes
          const cropW = Math.floor(w * 0.8);
          const cropH = Math.floor(h * 0.5);
          const cropX = Math.floor((w - cropW) / 2);
          const cropY = Math.floor((h - cropH) / 2);

          const imgData = ctx.getImageData(cropX, cropY, cropW, cropH);
          const result = barcodeService.decodeFromRgba(imgData.data, cropW, cropH);

          if (result.code) {
            const extractedFolio = barcodeService.extractFolioFromBarcode(result.code) || result.code;
            if (extractedFolio && extractedFolio !== manualFolio) {
              setManualFolio(extractedFolio);
              handleLookupFolio(extractedFolio);
              return; // Pause scanning while reviewing retrieved pallet
            }
          }
        } catch {
          // Continue scanning
        } finally {
          isScanningFrame = false;
        }
      }

      animationFrameRef.current = requestAnimationFrame(scanLoop);
    };

    animationFrameRef.current = requestAnimationFrame(scanLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [cameraActive, retrievedPallet, manualFolio, tunelNumero, plantId]);

  const handleConfirm = () => {
    if (!retrievedPallet) return;
    onConfirmPallet(retrievedPallet);
    setRetrievedPallet(null);
    setManualFolio('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs font-sans">
      <div className="bg-white rounded-2xl border border-slate-300 shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh] animate-fade-in">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
              <Barcode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-black uppercase tracking-wider font-mono text-slate-100">
                  Escáner de Pallets • {tunelNombre}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-700/50">
                  {ocupacionActual} / {capacidadMaxima} pallets
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Paso 2: Lectura de código de barras e incorporación al ciclo de pre-frío
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs">
          {/* Camera Viewfinder */}
          <div className="relative bg-slate-950 rounded-2xl overflow-hidden aspect-video border border-slate-800 flex items-center justify-center">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                {/* Barcode Targeting Reticle */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-4/5 h-1/2 border-2 border-dashed border-cyan-400/80 rounded-xl relative">
                    <div className="absolute inset-x-0 top-1/2 h-0.5 bg-rose-500/80 animate-pulse shadow-sm shadow-rose-500" />
                    <span className="absolute -top-5 left-2 text-[10px] font-mono text-cyan-300 font-bold bg-slate-900/80 px-2 py-0.5 rounded">
                      Apunte al código de barras del pallet
                    </span>
                  </div>
                </div>

                {/* In-view Camera Controls */}
                <div className="absolute bottom-2 right-2 flex items-center gap-1.5 z-10">
                  {hasTorch && (
                    <button
                      type="button"
                      onClick={toggleTorch}
                      className={`p-2 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                        torchOn ? 'bg-amber-500 text-slate-950' : 'bg-slate-900/80 text-white hover:bg-slate-800'
                      }`}
                      title="Linterna"
                    >
                      <Flashlight className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setFacingMode(prev => (prev === 'environment' ? 'user' : 'environment'));
                    }}
                    className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white transition cursor-pointer"
                    title="Cambiar cámara"
                  >
                    <SwitchCamera className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center p-6 space-y-2 text-slate-400">
                <Camera className="w-8 h-8 mx-auto text-slate-600" />
                <p className="text-xs">{cameraError || 'Iniciando cámara...'}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
                >
                  Reintentar Cámara
                </button>
              </div>
            )}
          </div>

          {/* Manual Input Fallback */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={manualFolio}
                onChange={e => setManualFolio(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleLookupFolio(manualFolio);
                  }
                }}
                placeholder="Ingresar folio manual (ej: 008129, 60047)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <button
              type="button"
              onClick={() => handleLookupFolio(manualFolio)}
              disabled={!manualFolio.trim() || isSearching}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl font-bold text-xs transition cursor-pointer shrink-0"
            >
              {isSearching ? 'Consultando...' : 'Buscar Folio'}
            </button>
          </div>

          {/* Validation Error Alert */}
          {validationError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2.5 animate-shake">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">No es posible incorporar el pallet:</strong>
                <span>{validationError}</span>
              </div>
            </div>
          )}

          {/* Retrieved Pallet Confirmation Card */}
          {retrievedPallet && (
            <div className="p-4 rounded-xl bg-cyan-50 border border-cyan-300 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between border-b border-cyan-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-cyan-700" />
                  <span className="font-mono font-black text-sm text-cyan-950">
                    Folio {retrievedPallet.folio}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-cyan-200 text-cyan-900">
                    {retrievedPallet.tipo}
                  </span>
                </div>
                <span className="font-mono font-bold text-cyan-900 text-xs">
                  {retrievedPallet.cajas} cajas
                </span>
              </div>

              {/* Retrieved Productive Details Grid */}
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2 bg-white rounded-lg border border-cyan-200">
                  <span className="text-slate-400 block text-[9px] uppercase">Variedad / Calibre</span>
                  <strong className="text-slate-900 block truncate">{retrievedPallet.variedad}</strong>
                  <span className="text-slate-600">{retrievedPallet.calibre} • {retrievedPallet.colorCategoria}</span>
                </div>

                <div className="p-2 bg-white rounded-lg border border-cyan-200">
                  <span className="text-slate-400 block text-[9px] uppercase">Productor</span>
                  <strong className="text-slate-900 block truncate">{retrievedPallet.productorNombre}</strong>
                  {retrievedPallet.csgProductor && <span className="text-slate-600">Cod: {retrievedPallet.csgProductor}</span>}
                </div>

                <div className="p-2 bg-white rounded-lg border border-cyan-200">
                  <span className="text-slate-400 block text-[9px] uppercase">Embalaje</span>
                  <strong className="text-slate-900 block truncate">{retrievedPallet.codigoEmbalaje}</strong>
                  <span className="text-slate-600 truncate block">{retrievedPallet.nombreEmbalaje}</span>
                </div>

                <div className="p-2 bg-white rounded-lg border border-cyan-200">
                  <span className="text-slate-400 block text-[9px] uppercase">Temp. Ingreso</span>
                  <strong className="text-cyan-800 text-sm block">{retrievedPallet.temperaturaIngreso.toFixed(1)} °C</strong>
                  <span className="text-slate-500 text-[10px]">Registrada en recepción</span>
                </div>
              </div>

              <div className="text-[10px] text-slate-500 font-mono flex items-center justify-between pt-1">
                <span>Exportadora: {retrievedPallet.exportadora}</span>
                <span>F. Emb: {new Date(retrievedPallet.fechaEmbalaje).toLocaleDateString('es-CL')}</span>
              </div>

              {/* Confirm Button */}
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setRetrievedPallet(null)}
                  className="w-1/3 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 transition cursor-pointer"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="w-2/3 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-white font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-cyan-950/20"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirmar Incorporación</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs font-mono text-slate-500">
          <span>Operador: {usuario}</span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-600 hover:text-slate-900 font-bold cursor-pointer"
          >
            Cerrar Escáner
          </button>
        </div>
      </div>
    </div>
  );
};
