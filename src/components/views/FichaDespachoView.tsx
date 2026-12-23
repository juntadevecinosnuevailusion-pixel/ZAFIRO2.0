import React, { useState } from 'react';
import {
  Truck,
  Box,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle,
  User,
  FileText,
  Anchor,
  Navigation,
  ArrowRight,
  Lock,
  Check,
  X
} from 'lucide-react';
import { Dispatch, UserRole } from '../../types';
import { formatExporterName } from '../../utils/formatters';

interface FichaDespachoViewProps {
  dispatch: Dispatch;
  userRole: UserRole;
  currentUserName: string;
  onUpdateDispatch: (updated: Dispatch) => void;
  onBack: () => void;
}

// Chilean RUT validator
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

// Chilean license plate validator (patente 4 letras 2 dígitos o 2 letras 4 dígitos)
function validatePlate(plate: string): boolean {
  if (!plate) return false;
  const clean = plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const pattern = /^([A-Z]{2,4}\d{2,4})$/;
  return pattern.test(clean);
}

export const FichaDespachoView: React.FC<FichaDespachoViewProps> = ({
  dispatch,
  userRole,
  currentUserName,
  onUpdateDispatch,
  onBack
}) => {
  // Transport state
  const [inPlant, setInPlant] = useState<boolean>(!!dispatch.transportInPlant);
  const [transporterName, setTransporterName] = useState(dispatch.empresaTransporte || 'TRANSPORTES TRANSFRIGORÍFICO SPA');
  const [transporterRut, setTransporterRut] = useState(dispatch.rutConductor || '76.123.456-K');
  const [truckPlate, setTruckPlate] = useState(dispatch.patenteCamion || 'ABCD-12');
  const [trailerPlate, setTrailerPlate] = useState(dispatch.patenteCarro || 'XYZW-34');
  const [rutError, setRutError] = useState<string | null>(null);
  const [plateError, setPlateError] = useState<string | null>(null);

  // 6 Steps Proceso de Carga:
  // 1. En planta, 2. Temperatura OK, 3. En andén, 4. En proceso de carga, 5. Cargado, 6. Despachado
  const stepsConfig = [
    { id: 1, name: 'En planta', key: 'stepEnPlanta' },
    { id: 2, name: 'Temperatura OK', key: 'stepTempOk' },
    { id: 3, name: 'En andén', key: 'stepEnAnden' },
    { id: 4, name: 'En proceso de carga', key: 'stepEnCarga' },
    { id: 5, name: 'Cargado', key: 'stepCargado' },
    { id: 6, name: 'Despachado', key: 'stepDespachado' },
  ];

  const stepsData = dispatch.cargaSteps || {
    stepEnPlanta: { completed: false, time: null, user: null },
    stepTempOk: { completed: false, time: null, user: null },
    stepEnAnden: { completed: false, time: null, user: null },
    stepEnCarga: { completed: false, time: null, user: null },
    stepCargado: { completed: false, time: null, user: null },
    stepDespachado: { completed: false, time: null, user: null },
  };

  const handleToggleInPlant = (checked: boolean) => {
    setInPlant(checked);
    const now = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    const updatedSteps = { ...stepsData };
    
    if (checked) {
      updatedSteps.stepEnPlanta = { completed: true, time: now, user: currentUserName };
    } else {
      updatedSteps.stepEnPlanta = { completed: false, time: null, user: null };
    }

    const updated: Dispatch = {
      ...dispatch,
      transportInPlant: checked,
      transportInPlantAt: checked ? new Date().toISOString() : undefined,
      cargaSteps: updatedSteps,
      status: checked ? 'En validación' : 'Borrador'
    };
    onUpdateDispatch(updated);
  };

  const handleCompleteStep = (stepIndex: number) => {
    // Validate previous step
    if (stepIndex > 0) {
      const prevKey = stepsConfig[stepIndex - 1].key as keyof typeof stepsData;
      if (!stepsData[prevKey].completed) {
        alert('No se puede marcar este paso porque el paso anterior no está completado.');
        return;
      }
    }

    // Special validation for Step 2 (Temperatura OK) requiring supervisor or admin role
    const currentStep = stepsConfig[stepIndex];
    if (currentStep.id === 2 && userRole === 'OPERADOR') {
      alert('El registro y autorización de "Temperatura OK" requiere rol de Supervisor o Administrador.');
      return;
    }

    // Validate transporter fields if step 1 or completing transport
    if (transporterRut && !validateRut(transporterRut)) {
      setRutError('RUT de transportista inválido (verifique dígito verificador)');
      return;
    } else {
      setRutError(null);
    }

    if (truckPlate && !validatePlate(truckPlate)) {
      setPlateError('Patente de camión inválida');
      return;
    } else {
      setPlateError(null);
    }

    const now = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    const updatedSteps = {
      ...stepsData,
      [currentStep.key]: { completed: true, time: now, user: currentUserName }
    };

    // Map to state machine
    let newStatus = dispatch.status;
    if (currentStep.id === 3) newStatus = 'En proceso';
    if (currentStep.id === 5) newStatus = 'Cerrado';
    if (currentStep.id === 6) newStatus = 'Validado';

    const updated: Dispatch = {
      ...dispatch,
      empresaTransporte: transporterName,
      rutConductor: transporterRut,
      patenteCamion: truckPlate,
      patenteCarro: trailerPlate,
      cargaSteps: updatedSteps,
      status: newStatus as any
    };
    onUpdateDispatch(updated);
  };

  return (
    <div className="space-y-6 view-container pb-12">
      {/* Header */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 bg-[#004DB3] text-white font-mono text-xs font-black rounded-lg">
              {dispatch.correlativo}
            </span>
            <h2 className="text-xl font-black text-[#004DB3] tracking-tight">
              Ficha de Despacho • {formatExporterName(dispatch.exportadora)}
            </h2>
          </div>
          <p className="text-xs text-slate-600 mt-0.5 font-medium">
            Control operacional de transporte, llegada a planta y checklist de 6 pasos de carga.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer border border-[#A8B5C4]"
        >
          ← Volver al Listado
        </button>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* COLUMN 1: Solicitud & Transporte */}
        <div className="space-y-6">
          {/* Card 1: SOLICITUD */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-[#A8B5C4] pb-3">
              <FileText className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-sm font-bold text-[#004DB3] uppercase tracking-wider">
                Datos de Solicitud & Naviera
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono text-slate-500 block">N° Contenedor</span>
                <span className="font-mono font-bold text-slate-900 text-sm">
                  {dispatch.numeroContenedor || 'Pendiente'}
                </span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono text-slate-500 block">N° Reefer / Booking</span>
                <span className="font-mono font-bold text-slate-900 text-sm">
                  {dispatch.booking || 'BKG-99281'}
                </span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono text-slate-500 block">Naviera</span>
                <span className="font-bold text-slate-900">{dispatch.naviera || 'MSC / MAERSK'}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono text-slate-500 block">Nave / Buque</span>
                <span className="font-bold text-slate-900">{dispatch.nave || 'MSC ZOE V.24'}</span>
              </div>
            </div>
          </div>

          {/* Card 2: TRANSPORTE & CONTENEDOR EN PLANTA */}
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#A8B5C4] pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#004DB3]" />
                <h3 className="text-sm font-bold text-[#004DB3] uppercase tracking-wider">
                  Control de Transporte en Planta
                </h3>
              </div>

              {/* Toggle Switch "Contenedor en planta" */}
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={inPlant}
                  onChange={e => handleToggleInPlant(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#6DB300]"></div>
                <span className="ml-2 text-xs font-bold text-slate-700">
                  {inPlant ? 'Contenedor en Planta' : 'Fuera de Planta'}
                </span>
              </label>
            </div>

            {inPlant ? (
              <div className="space-y-3 bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 text-xs">
                <div className="flex items-center gap-1.5 text-emerald-800 font-bold mb-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Contenedor registrado en planta a las {dispatch.transportInPlantAt ? new Date(dispatch.transportInPlantAt).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : 'Hora actual'}</span>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="text-[10px] font-mono font-bold text-slate-600 uppercase block">Empresa de Transporte</label>
                    <input
                      type="text"
                      value={transporterName}
                      onChange={e => setTransporterName(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 font-bold text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-mono font-bold text-slate-600 uppercase block">RUT Transportista</label>
                      <input
                        type="text"
                        value={transporterRut}
                        onChange={e => setTransporterRut(e.target.value)}
                        className={`w-full bg-white border rounded-lg px-3 py-1.5 font-mono text-slate-900 ${rutError ? 'border-rose-500' : 'border-slate-300'}`}
                      />
                      {rutError && <span className="text-[10px] text-rose-600 block mt-0.5">{rutError}</span>}
                    </div>
                    <div>
                      <label className="text-[10px] font-mono font-bold text-slate-600 uppercase block">Patente Camión</label>
                      <input
                        type="text"
                        value={truckPlate}
                        onChange={e => setTruckPlate(e.target.value)}
                        className={`w-full bg-white border rounded-lg px-3 py-1.5 font-mono text-slate-900 uppercase ${plateError ? 'border-rose-500' : 'border-slate-300'}`}
                      />
                      {plateError && <span className="text-[10px] text-rose-600 block mt-0.5">{plateError}</span>}
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono font-bold text-slate-600 uppercase block">Patente Rampla / Carro</label>
                    <input
                      type="text"
                      value={trailerPlate}
                      onChange={e => setTrailerPlate(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 font-mono text-slate-900 uppercase"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 text-center space-y-2">
                <Truck className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold text-slate-700">Contenedor aún no llega a planta</p>
                <p className="text-[11px] text-slate-500">Active el interruptor superior cuando el camión ingrese al recinto.</p>
              </div>
            )}
          </div>
        </div>

        {/* COLUMN 2: Proceso de Carga (Checklist 6 pasos) */}
        <div className="space-y-6">
          <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-[#A8B5C4] pb-3">
              <CheckCircle2 className="w-4 h-4 text-[#004DB3]" />
              <h3 className="text-sm font-bold text-[#004DB3] uppercase tracking-wider">
                Proceso de Carga • Checklist de 6 Pasos
              </h3>
            </div>

            <div className="space-y-3">
              {stepsConfig.map((step, idx) => {
                const data = (stepsData as any)[step.key] || { completed: false, time: null, user: null };
                const isCompleted = data.completed;
                const canComplete = idx === 0 || (stepsData as any)[stepsConfig[idx - 1].key]?.completed;

                return (
                  <div
                    key={step.id}
                    className={`p-4 rounded-xl border transition flex items-center justify-between gap-3 ${
                      isCompleted
                        ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                        : canComplete
                        ? 'bg-blue-50/40 border-blue-200 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                          isCompleted
                            ? 'bg-emerald-600 text-white'
                            : canComplete
                            ? 'bg-[#004DB3] text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {isCompleted ? <Check className="w-4 h-4" /> : step.id}
                      </div>

                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide">
                          {step.id}. {step.name}
                        </p>
                        {isCompleted ? (
                          <p className="text-[10px] font-mono text-emerald-700 mt-0.5">
                            Completado a las {data.time} por {data.user || 'Sistema'}
                          </p>
                        ) : (
                          <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                            {canComplete ? 'Listo para marcar' : 'Requiere paso anterior'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      {!isCompleted && (
                        <button
                          type="button"
                          disabled={!canComplete}
                          onClick={() => handleCompleteStep(idx)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                            canComplete
                              ? 'bg-[#004DB3] hover:bg-[#003d8f] text-white'
                              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          Marcar Paso →
                        </button>
                      )}
                      {isCompleted && (
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-xl text-[10px] font-bold font-mono">
                          ✓ Aprobado
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
