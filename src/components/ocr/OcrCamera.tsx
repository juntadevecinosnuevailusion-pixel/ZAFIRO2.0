/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - OCR CAMERA COMPONENT
 * Captura en vivo y selección de fotos optimizada para teléfonos y tablets en packing
 */

import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Camera,
  SwitchCamera,
  Flashlight,
  Upload,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Crop
} from 'lucide-react';

interface OcrCameraProps {
  onCapture: (imageDataUrl: string, file?: File) => void;
  title?: string;
  subtitle?: string;
  mode?: 'FOLIO' | 'INSTRUCTIVO';
}

export const OcrCamera: React.FC<OcrCameraProps> = ({
  onCapture,
  title = 'Capturar con Cámara',
  subtitle = 'Enfoque el documento o etiqueta del pallet de forma nítida',
  mode = 'FOLIO'
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    setCameraActive(false);
    setIsStarting(false);
    setTorchOn(false);
    setHasTorch(false);
  }, []);

  const startCamera = useCallback(async (facing: 'environment' | 'user' = facingMode) => {
    setIsStarting(true);
    setCameraError(null);
    stopCamera();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Cámara WebRTC no disponible directamente. Utilice "Tomar Foto con Cámara Nativa" abajo.');
      setIsStarting(false);
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facing },
          width: { ideal: mode === 'INSTRUCTIVO' ? 1920 : 1280 },
          height: { ideal: mode === 'INSTRUCTIVO' ? 1080 : 720 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
      setFacingMode(facing);

      // Check flashlight support
      const videoTrack = stream.getVideoTracks()[0];
      const capabilities = (videoTrack?.getCapabilities?.() as any) || {};
      if (capabilities.torch) {
        setHasTorch(true);
      }
    } catch (err: any) {
      console.warn('Error accediendo a cámara:', err);
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Permiso de cámara denegado. Conceda permisos o suba una foto.'
          : 'No se pudo iniciar el visor de cámara en este dispositivo.'
      );
    } finally {
      setIsStarting(false);
    }
  }, [facingMode, mode, stopCamera]);

  useEffect(() => {
    startCamera('environment');
    return () => {
      stopCamera();
    };
  }, []);

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && hasTorch) {
      try {
        const nextTorch = !torchOn;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextTorch }]
        });
        setTorchOn(nextTorch);
      } catch (e) {
        console.warn('Error alternando linterna:', e);
      }
    }
  };

  const flipCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    startCamera(nextFacing);
  };

  const handleSnap = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopCamera();
    onCapture(dataUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      onCapture(dataUrl, file);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      {/* Header Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 text-xs text-blue-900 flex items-start gap-3">
        <Sparkles className="w-4 h-4 text-[#004DB3] shrink-0 mt-0.5" />
        <div>
          <strong className="font-semibold block text-[#004DB3]">{title}</strong>
          {subtitle}
        </div>
      </div>

      {/* Viewfinder Window */}
      <div className="relative aspect-4/3 sm:aspect-16/10 bg-slate-950 rounded-2xl overflow-hidden border-2 border-slate-800 shadow-inner flex items-center justify-center">
        {/* Live Video */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
        />

        {/* Guides overlay */}
        {cameraActive && (
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
            <div
              className={`w-full ${
                mode === 'FOLIO' ? 'max-w-sm h-40' : 'max-w-md h-64'
              } border-2 border-dashed border-emerald-400/90 rounded-2xl bg-emerald-500/5 relative flex items-center justify-center`}
            >
              <div className="absolute top-2 left-2 text-[10px] font-mono text-emerald-300 bg-slate-900/80 px-2 py-0.5 rounded">
                {mode === 'FOLIO' ? 'ENFOCAR ETIQUETA / N° FOLIO' : 'ENFOCAR HOJA COMPLETA DE INSTRUCTIVO'}
              </div>
              <div className="w-full h-0.5 bg-emerald-400/70 absolute animate-pulse" />
            </div>
          </div>
        )}

        {/* Inactive or Error State */}
        {!cameraActive && (
          <div className="text-center p-6 space-y-3 z-10 max-w-sm">
            {isStarting ? (
              <div className="flex flex-col items-center gap-2">
                <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
                <span className="text-xs text-slate-300 font-mono">Iniciando cámara...</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-slate-400">
                  <Camera className="w-6 h-6" />
                </div>
                <p className="text-xs text-slate-300">
                  {cameraError || 'Cámara en espera. Puede reintentar la conexión o seleccionar una foto.'}
                </p>
                <button
                  type="button"
                  onClick={() => startCamera('environment')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Reintentar Cámara
                </button>
              </div>
            )}
          </div>
        )}

        {/* Top Controls Overlay */}
        {cameraActive && (
          <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
            {hasTorch && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`p-2.5 rounded-xl text-xs font-bold transition cursor-pointer backdrop-blur-md ${
                  torchOn ? 'bg-amber-400 text-slate-900' : 'bg-slate-900/70 text-white border border-slate-700'
                }`}
                title="Linterna / Flash"
              >
                <Flashlight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={flipCamera}
              className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700 text-white hover:bg-slate-800 transition cursor-pointer backdrop-blur-md"
              title="Cambiar Cámara Trasera / Frontal"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={!cameraActive}
          onClick={handleSnap}
          className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-white font-bold rounded-2xl shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2 text-sm cursor-pointer transition transform active:scale-98"
        >
          <Camera className="w-5 h-5 text-emerald-100" />
          <span>Fotografiar con Visor</span>
        </button>

        {/* Native Camera input and File select */}
        <div className="flex gap-2">
          <input
            type="file"
            ref={nativeCameraInputRef}
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => nativeCameraInputRef.current?.click()}
            className="flex-1 py-3 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-2xl border border-slate-300 flex items-center justify-center gap-1.5 text-xs cursor-pointer transition"
          >
            <Camera className="w-4 h-4 text-slate-600" />
            <span>Cámara Nativa</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 py-3 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-2xl border border-slate-300 flex items-center justify-center gap-1.5 text-xs cursor-pointer transition"
          >
            <Upload className="w-4 h-4 text-slate-600" />
            <span>Subir Archivo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
