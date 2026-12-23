import React, { useState } from 'react';
import {
  Truck,
  Camera,
  CheckCircle2,
  AlertTriangle,
  X,
  ShieldCheck,
  ThermometerSnowflake,
  Clock,
  Sparkles
} from 'lucide-react';
import { Dispatch } from '../../types';

interface RecepcionPorteriaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegisterArrival: (newDispatch: Partial<Dispatch>) => void;
}

function validateRut(rutStr: string): boolean {
  if (!rutStr) return false;
  const clean = rutStr.replace(/[^0-9kK]/g, '');
  if (clean.length < 2) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1).toUpperCase();
  let suma = 0;
  let multiplo = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    suma += parseInt(body.charAt(i), 10) * multiplo;
    multiplo = multiplo < 7 ? multiplo + 1 : 2;
  }
  const expectedDv = 11 - (suma % 11);
  let dvCalculated = '';
  if (expectedDv === 11) dvCalculated = '0';
  else if (expectedDv === 10) dvCalculated = 'K';
  else dvCalculated = expectedDv.toString();

  return dvCalculated === dv;
}

function validateContainerNumber(ctn: string): boolean {
  if (!ctn) return false;
  const clean = ctn.replace(/[^A-Z0-9]/g, '').toUpperCase();
  if (clean.length !== 11) return false;
  // Basic format check for 4 letters + 7 digits
  const pattern = /^[A-Z]{4}\d{7}$/;
  return pattern.test(clean);
}

export const RecepcionPorteriaModal: React.FC<RecepcionPorteriaModalProps> = ({
  isOpen,
  onClose,
  onRegisterArrival
}) => {
  const [containerNumber, setContainerNumber] = useState('');
  const [truckPlate, setTruckPlate] = useState('');
  const [trailerPlate, setTrailerPlate] = useState('');
  const [transporterName, setTransporterName] = useState('');
  const [transporterRut, setTransporterRut] = useState('');
  const [reeferOn, setReeferOn] = useState(true);
  const [reeferTemp, setReeferTemp] = useState('2.0');
  
  const [containerPhoto, setContainerPhoto] = useState<string | null>(null);
  const [sealsPhoto, setSealsPhoto] = useState<string | null>(null);

  const [containerError, setContainerError] = useState<string | null>(null);
  const [rutError, setRutError] = useState<string | null>(null);
  const [isSimulatingOcr, setIsSimulatingOcr] = useState(false);

  if (!isOpen) return null;

  const handleSimulateOcr = () => {
    setIsSimulatingOcr(true);
    setTimeout(() => {
      setContainerNumber('HLBU9535733');
      setTruckPlate('ABCD-12');
      setTrailerPlate('XYZW-34');
      setTransporterName('TRANSPORTES TRANSFRIGORÍFICO SPA');
      setTransporterRut('76.123.456-K');
      setContainerPhoto('data:image/jpeg;base64,simulated_container_photo');
      setSealsPhoto('data:image/jpeg;base64,simulated_seals_photo');
      setIsSimulatingOcr(false);
    }, 800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateContainerNumber(containerNumber)) {
      setContainerError('Número de contenedor inválido (Formato ISO 6346: 4 letras + 7 dígitos)');
      return;
    } else {
      setContainerError(null);
    }

    if (transporterRut && !validateRut(transporterRut)) {
      setRutError('RUT chileno inválido');
      return;
    } else {
      setRutError(null);
    }

    const newDispatch: Partial<Dispatch> = {
      id: `disp-rec-${Date.now()}`,
      correlativo: `D.${Math.floor(1000 + Math.random() * 9000)}`,
      registrationName: `${containerNumber} - RECIBIDO SIN INSTRUCTIVO`,
      status: 'RECIBIDO_SIN_INSTRUCTIVO' as any,
      numeroContenedor: containerNumber.toUpperCase(),
      patenteCamion: truckPlate.toUpperCase(),
      patenteCarro: trailerPlate.toUpperCase(),
      empresaTransporte: transporterName || 'TRANSPORTES GENERALES',
      rutConductor: transporterRut,
      transportInPlant: true,
      transportInPlantAt: new Date().toISOString(),
      fechaProgramada: new Date().toISOString().split('T')[0],
      palletsCount: 20,
      totalBoxes: 3200,
      exportadora: 'PENDIENTE DE INSTRUCTIVO',
      consignatario: 'PENDIENTE',
      nave: 'PENDIENTE',
      naviera: 'PENDIENTE',
      puertoZarpe: 'SAN ANTONIO',
      puertoArribo: 'DESTINO',
      numeroInstructivo: 'S/N',
      tipoDespacho: 'MARÍTIMO',
      seteoReefer: {
        temperatura: parseFloat(reeferTemp) || 0,
        ventilacion: '15 CBM/H',
        humedad: '85%'
      },
      recepcionPorteria: {
        recibidoEl: new Date().toISOString(),
        reeferEncendido: reeferOn,
        temperaturaLlegada: parseFloat(reeferTemp) || null,
        fotosContenedor: containerPhoto ? [containerPhoto] : [],
        fotosSellos: sealsPhoto ? [sealsPhoto] : []
      }
    };

    onRegisterArrival(newDispatch);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#A8B5C4] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="p-5 border-b border-[#A8B5C4] bg-[#004DB3] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-bold">
              <Truck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">Recepción en Portería & Andén</h3>
              <p className="text-xs text-blue-200">Registro rápido de llegada de contenedor sin instructivo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/20 text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* Speed Helper Button */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#004DB3]" />
              <span className="font-bold text-[#004DB3]">Ayuda OCR (Gemini / Cámara)</span>
            </div>
            <button
              type="button"
              disabled={isSimulatingOcr}
              onClick={handleSimulateOcr}
              className="px-3 py-1.5 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-lg font-bold transition cursor-pointer shadow-2xs"
            >
              {isSimulatingOcr ? 'Leyendo placa...' : '⚡ Capturar con Cámara OCR'}
            </button>
          </div>

          <div>
            <label className="font-mono font-bold text-slate-700 uppercase block mb-1">
              N° de Contenedor (ISO 6346) *
            </label>
            <input
              type="text"
              required
              value={containerNumber}
              onChange={e => setContainerNumber(e.target.value)}
              placeholder="Ej: HLBU9535733"
              className={`w-full bg-slate-50 border rounded-xl px-4 py-2.5 font-mono font-bold text-slate-900 uppercase tracking-wider text-sm ${containerError ? 'border-rose-500' : 'border-[#A8B5C4]'}`}
            />
            {containerError && <span className="text-[10px] text-rose-600 block mt-1">{containerError}</span>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono font-bold text-slate-700 uppercase block mb-1">Patente Camión</label>
              <input
                type="text"
                value={truckPlate}
                onChange={e => setTruckPlate(e.target.value)}
                placeholder="ABCD-12"
                className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 font-mono font-bold text-slate-900 uppercase"
              />
            </div>
            <div>
              <label className="font-mono font-bold text-slate-700 uppercase block mb-1">Patente Rampla</label>
              <input
                type="text"
                value={trailerPlate}
                onChange={e => setTrailerPlate(e.target.value)}
                placeholder="XYZW-34"
                className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 font-mono font-bold text-slate-900 uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono font-bold text-slate-700 uppercase block mb-1">Transportista</label>
              <input
                type="text"
                value={transporterName}
                onChange={e => setTransporterName(e.target.value)}
                placeholder="Empresa de transporte"
                className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl px-3 py-2 font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="font-mono font-bold text-slate-700 uppercase block mb-1">RUT Conductor</label>
              <input
                type="text"
                value={transporterRut}
                onChange={e => setTransporterRut(e.target.value)}
                placeholder="76.123.456-K"
                className={`w-full bg-slate-50 border rounded-xl px-3 py-2 font-mono text-slate-900 ${rutError ? 'border-rose-500' : 'border-[#A8B5C4]'}`}
              />
              {rutError && <span className="text-[10px] text-rose-600 block mt-1">{rutError}</span>}
            </div>
          </div>

          {/* Reefer Arrival State Toggle */}
          <div className="bg-slate-50 border border-[#A8B5C4] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ThermometerSnowflake className="w-5 h-5 text-cyan-600" />
                <span className="font-bold text-slate-900 text-xs">Estado del Frío al Llegar (Reefer)</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={reeferOn}
                  onChange={e => setReeferOn(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#6DB300]"></div>
                <span className="ml-2 text-xs font-bold text-slate-700">
                  {reeferOn ? 'ENCENDIDO' : 'APAGADO'}
                </span>
              </label>
            </div>

            {reeferOn && (
              <div>
                <label className="text-[10px] font-mono text-slate-600 uppercase block mb-1">Temperatura inicial en pantalla (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={reeferTemp}
                  onChange={e => setReeferTemp(e.target.value)}
                  className="w-full bg-white border border-[#A8B5C4] rounded-xl px-3 py-2 font-mono font-bold text-slate-900"
                />
              </div>
            )}
          </div>

          {/* Photos Quick Capture (Non-blocking) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="border border-dashed border-[#A8B5C4] rounded-xl p-3 text-center space-y-1 bg-slate-50">
              <Camera className="w-5 h-5 text-slate-400 mx-auto" />
              <span className="text-[10px] font-bold text-slate-700 block">Foto Contenedor</span>
              <span className={`text-[9px] font-mono font-bold ${containerPhoto ? 'text-emerald-600' : 'text-amber-600'}`}>
                {containerPhoto ? '✓ Capturada' : 'Pendiente (Opcional)'}
              </span>
              {!containerPhoto && (
                <button
                  type="button"
                  onClick={() => setContainerPhoto('data:image/jpeg;base64,captured')}
                  className="text-[10px] text-[#004DB3] underline font-bold block mx-auto cursor-pointer"
                >
                  Tomar Foto
                </button>
              )}
            </div>

            <div className="border border-dashed border-[#A8B5C4] rounded-xl p-3 text-center space-y-1 bg-slate-50">
              <Camera className="w-5 h-5 text-slate-400 mx-auto" />
              <span className="text-[10px] font-bold text-slate-700 block">Foto Sellos / Puerta</span>
              <span className={`text-[9px] font-mono font-bold ${sealsPhoto ? 'text-emerald-600' : 'text-amber-600'}`}>
                {sealsPhoto ? '✓ Capturada' : 'Pendiente (Opcional)'}
              </span>
              {!sealsPhoto && (
                <button
                  type="button"
                  onClick={() => setSealsPhoto('data:image/jpeg;base64,captured')}
                  className="text-[10px] text-[#004DB3] underline font-bold block mx-auto cursor-pointer"
                >
                  Tomar Foto
                </button>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3 bg-[#6DB300] hover:bg-[#5ea000] text-white rounded-xl text-sm font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>Registrar Llegada en Portería (RECIBIDO SIN INSTRUCTIVO)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
