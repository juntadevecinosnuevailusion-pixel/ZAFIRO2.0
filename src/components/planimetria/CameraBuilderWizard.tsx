// ============================================================================
// ZAFIRO — AUTOMATIC CAMERA BUILDER WIZARD (FASE 1.3)
// ============================================================================

import React, { useState } from 'react';
import { CameraBuilderConfig, BandConfig, PhysicalElementConfig, CameraType } from '../../types/planimetria';
import { CameraGenerator, GeneratedCameraResult } from '../../services/cameraGenerator';
import { 
  Warehouse, 
  X, 
  ArrowRight, 
  ArrowLeft, 
  CheckCircle, 
  Layers, 
  Box, 
  Plus, 
  Trash2, 
  Sliders,
  Wind,
  ShieldAlert
} from 'lucide-react';

interface CameraBuilderWizardProps {
  onClose: () => void;
  onCameraCreated: (result: GeneratedCameraResult) => void;
  activePlantId?: string;
  activeClientId?: string;
}

export const CameraBuilderWizard: React.FC<CameraBuilderWizardProps> = ({
  onClose,
  onCameraCreated,
  activePlantId = 'plt-curico',
  activeClientId = 'cli-01'
}) => {
  const [step, setStep] = useState<number>(1);

  // Step 1 State: General
  const [name, setName] = useState<string>('');
  const [code, setCode] = useState<string>('');
  const [cameraType, setCameraType] = useState<CameraType>('FRIGORIFICA_POSITIVA');
  const [lengthMeters, setLengthMeters] = useState<number>(30);
  const [widthMeters, setWidthMeters] = useState<number>(15);
  const [floorsCount, setFloorsCount] = useState<number>(1);
  const [description, setDescription] = useState<string>('');

  // Step 2 State: Bands
  const [bands, setBands] = useState<BandConfig[]>([
    { id: 'b-1', code: 'B01', name: 'Banda 1', positionsCount: 20, levelsCount: 3, capacityPerPosition: 2, orientation: 'HORIZONTAL' },
    { id: 'b-2', code: 'B02', name: 'Banda 2', positionsCount: 20, levelsCount: 3, capacityPerPosition: 2, orientation: 'HORIZONTAL' },
    { id: 'b-3', code: 'B03', name: 'Banda 3', positionsCount: 18, levelsCount: 2, capacityPerPosition: 1, orientation: 'HORIZONTAL' }
  ]);

  // Step 3 State: Physical Elements
  const [physicalElements, setPhysicalElements] = useState<PhysicalElementConfig[]>([
    { id: 'p-1', type: 'DOOR', name: 'Puerta Principal Norte', wall: 'NORTE', width: 10, height: 5, x: 40, y: 0 },
    { id: 'p-2', type: 'AISLE', name: 'Pasillo Central', width: 80, height: 8, x: 10, y: 45 },
    { id: 'p-3', type: 'FAN', name: 'Evaporador Principal', width: 12, height: 6, x: 44, y: 85 }
  ]);

  const handleAddBand = () => {
    const nextIdx = bands.length + 1;
    setBands([
      ...bands,
      {
        id: `b-${Date.now()}`,
        code: `B${nextIdx < 10 ? '0' + nextIdx : nextIdx}`,
        name: `Banda ${nextIdx}`,
        positionsCount: 15,
        levelsCount: 3,
        capacityPerPosition: 2,
        orientation: 'HORIZONTAL'
      }
    ]);
  };

  const handleRemoveBand = (id: string) => {
    if (bands.length <= 1) {
      alert('La cámara debe mantener al menos una banda.');
      return;
    }
    setBands(bands.filter(b => b.id !== id));
  };

  const handleAddPhysical = (type: 'DOOR' | 'AISLE' | 'FAN' | 'OBSTACLE') => {
    setPhysicalElements([
      ...physicalElements,
      {
        id: `phys-${Date.now()}`,
        type,
        name: `${type === 'DOOR' ? 'Puerta' : type === 'AISLE' ? 'Pasillo' : type === 'FAN' ? 'Ventilador' : 'Obstáculo'} Nuevo`,
        width: 10,
        height: 6,
        x: 20,
        y: 20
      }
    ]);
  };

  const handleRemovePhysical = (id: string) => {
    setPhysicalElements(physicalElements.filter(p => p.id !== id));
  };

  // Calculate totals for preview
  const totalPositionsCount = bands.reduce((sum, b) => sum + (b.positionsCount * b.levelsCount), 0);
  const totalCapacityCount = bands.reduce((sum, b) => sum + (b.positionsCount * b.levelsCount * b.capacityPerPosition), 0);

  const handleGenerate = () => {
    if (!name.trim() || !code.trim()) {
      alert('Por favor ingrese el nombre y código de la cámara.');
      setStep(1);
      return;
    }

    const config: CameraBuilderConfig = {
      name,
      code,
      clientId: activeClientId,
      plantId: activePlantId,
      cameraType,
      lengthMeters,
      widthMeters,
      floorsCount,
      description,
      bands,
      physicalElements
    };

    const result = CameraGenerator.generateCamera(config);
    onCameraCreated(result);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE4ED] w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B3B5C] text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10">
              <Warehouse className="w-5 h-5 text-[#16B8B0]" />
            </div>
            <div>
              <h3 className="text-base font-bold">Constructor Automático de Cámaras Frigoríficas</h3>
              <p className="text-xs text-slate-300 font-mono">Paso {step} de 4 — Generación Masiva por Parámetros</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Steps Progress Bar */}
        <div className="grid grid-cols-4 bg-[#F3F6FA] border-b border-[#DCE4ED] text-center text-xs font-bold text-[#526577]">
          <div className={`py-3 border-b-2 ${step === 1 ? 'border-[#1765D1] text-[#1765D1] bg-white' : 'border-transparent'}`}>1. Datos Generales</div>
          <div className={`py-3 border-b-2 ${step === 2 ? 'border-[#1765D1] text-[#1765D1] bg-white' : 'border-transparent'}`}>2. Estructura de Bandas</div>
          <div className={`py-3 border-b-2 ${step === 3 ? 'border-[#1765D1] text-[#1765D1] bg-white' : 'border-transparent'}`}>3. Elementos Físicos</div>
          <div className={`py-3 border-b-2 ${step === 4 ? 'border-[#1765D1] text-[#1765D1] bg-white' : 'border-transparent'}`}>4. Vista Previa & Generación</div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {step === 1 && (
            <div className="space-y-4 animate-fadeIn">
              <h4 className="text-sm font-bold text-[#172B3A]">Información General de la Cámara</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Nombre de la Cámara *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Ej. Cámara Frigorífica Principal C1"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Código Único (Prefijo) *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="Ej. CAM01"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs font-mono font-bold text-[#172B3A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Tipo de Cámara</label>
                  <select
                    value={cameraType}
                    onChange={e => setCameraType(e.target.value as CameraType)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A] bg-white"
                  >
                    <option value="FRIGORIFICA_POSITIVA">Frigorífica Positiva (Fruta Fresca)</option>
                    <option value="FRIGORIFICA_NEGATIVA">Frigorífica Negativa (Congelados)</option>
                    <option value="ATMOSFERA_CONTROLADA">Atmósfera Controlada</option>
                    <option value="PREFRIO">Túnel de Pre-frío</option>
                    <option value="ANDEN">Andén de Expedición</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Largo Opcional (Metros)</label>
                  <input
                    type="number"
                    value={lengthMeters}
                    onChange={e => setLengthMeters(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Ancho Opcional (Metros)</label>
                  <input
                    type="number"
                    value={widthMeters}
                    onChange={e => setWidthMeters(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Número de Pisos Físicos</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={floorsCount}
                    onChange={e => setFloorsCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Observaciones</label>
                  <input
                    type="text"
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Descripción de la cámara..."
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] text-xs text-[#172B3A]"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#172B3A]">Configuración Asimétrica de Bandas y Niveles</h4>
                  <p className="text-xs text-[#526577]">Defina la cantidad de posiciones y niveles por cada banda o columna.</p>
                </div>
                <button
                  type="button"
                  onClick={handleAddBand}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#218653] hover:bg-[#196942] text-white text-xs font-bold transition cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir Banda</span>
                </button>
              </div>

              <div className="space-y-3">
                {bands.map((band, idx) => (
                  <div key={band.id} className="grid grid-cols-1 md:grid-cols-7 gap-3 p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4ED] items-center">
                    <div>
                      <label className="text-[10px] text-[#526577] block font-mono">Código</label>
                      <input
                        type="text"
                        value={band.code}
                        onChange={e => {
                          const next = [...bands];
                          next[idx].code = e.target.value;
                          setBands(next);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-[#DCE4ED] bg-white text-xs font-bold font-mono text-[#172B3A]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="text-[10px] text-[#526577] block font-mono">Nombre Banda</label>
                      <input
                        type="text"
                        value={band.name}
                        onChange={e => {
                          const next = [...bands];
                          next[idx].name = e.target.value;
                          setBands(next);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-[#DCE4ED] bg-white text-xs text-[#172B3A]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#526577] block font-mono">Posiciones</label>
                      <input
                        type="number"
                        min={1}
                        value={band.positionsCount}
                        onChange={e => {
                          const next = [...bands];
                          next[idx].positionsCount = Number(e.target.value);
                          setBands(next);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-[#DCE4ED] bg-white text-xs text-[#172B3A]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#526577] block font-mono">Niveles (Altura)</label>
                      <input
                        type="number"
                        min={1}
                        value={band.levelsCount}
                        onChange={e => {
                          const next = [...bands];
                          next[idx].levelsCount = Number(e.target.value);
                          setBands(next);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-[#DCE4ED] bg-white text-xs text-[#172B3A]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-[#526577] block font-mono">Capacidad/Pos</label>
                      <select
                        value={band.capacityPerPosition}
                        onChange={e => {
                          const next = [...bands];
                          next[idx].capacityPerPosition = Number(e.target.value);
                          setBands(next);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-[#DCE4ED] bg-white text-xs text-[#172B3A]"
                      >
                        <option value={1}>1 Pallet</option>
                        <option value={2}>2 Pallets</option>
                        <option value={3}>3 Pallets</option>
                        <option value={4}>4 Pallets</option>
                      </select>
                    </div>
                    <div className="flex justify-end pt-4">
                      <button
                        type="button"
                        onClick={() => handleRemoveBand(band.id)}
                        className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                        title="Eliminar banda"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#172B3A]">Elementos Físicos (Puertas, Pasillos, Ventiladores y Pilares)</h4>
                  <p className="text-xs text-[#526577]">Agregue los elementos de infraestructura que componen la cámara.</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAddPhysical('DOOR')}
                    className="px-2.5 py-1 rounded-lg bg-[#1765D1] text-white text-xs font-bold transition cursor-pointer"
                  >
                    + Puerta
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPhysical('AISLE')}
                    className="px-2.5 py-1 rounded-lg bg-[#16B8B0] text-white text-xs font-bold transition cursor-pointer"
                  >
                    + Pasillo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddPhysical('FAN')}
                    className="px-2.5 py-1 rounded-lg bg-purple-600 text-white text-xs font-bold transition cursor-pointer"
                  >
                    + Ventilador
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {physicalElements.map((phys, idx) => (
                  <div key={phys.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F3F6FA] border border-[#DCE4ED]">
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-1 rounded bg-[#EBF3FC] text-[#1765D1] text-xs font-bold font-mono">
                        {phys.type}
                      </span>
                      <input
                        type="text"
                        value={phys.name}
                        onChange={e => {
                          const next = [...physicalElements];
                          next[idx].name = e.target.value;
                          setPhysicalElements(next);
                        }}
                        className="px-2 py-1 rounded-lg border border-[#DCE4ED] bg-white text-xs text-[#172B3A]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemovePhysical(phys.id)}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6 animate-fadeIn">
              <h4 className="text-sm font-bold text-[#172B3A]">Vista Previa & Resumen de Generación</h4>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[#E6F8F7] border border-[#16B8B0]/30">
                  <span className="text-xs text-[#087F70] block font-semibold">Total Bandas</span>
                  <span className="text-xl font-black text-[#172B3A]">{bands.length}</span>
                </div>
                <div className="p-4 rounded-xl bg-[#EBF3FC] border border-[#1765D1]/30">
                  <span className="text-xs text-[#1765D1] block font-semibold">Cubículos / Posiciones</span>
                  <span className="text-xl font-black text-[#172B3A]">{totalPositionsCount}</span>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300">
                  <span className="text-xs text-emerald-800 block font-semibold">Capacidad Total Teórica</span>
                  <span className="text-xl font-black text-[#218653]">{totalCapacityCount} Pallets</span>
                </div>
                <div className="p-4 rounded-xl bg-purple-50 border border-purple-200">
                  <span className="text-xs text-purple-700 block font-semibold">Elementos Físicos</span>
                  <span className="text-xl font-black text-[#172B3A]">{physicalElements.length}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4ED] space-y-2">
                <h5 className="text-xs font-bold text-[#172B3A] uppercase">Estructura Generada:</h5>
                <p className="text-xs text-[#526577]">
                  Se generarán automáticamente códigos normalizados (Ej. <code className="font-mono font-bold text-[#1765D1]">{code.toUpperCase() || 'CAM01'}-B01-P01-N01</code>) para cada posición y nivel, listos para interactuar con el editor visual libre y el sistema de asignación de pallets.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#F3F6FA] border-t border-[#DCE4ED] shrink-0">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep(prev => Math.max(1, prev - 1))}
            className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white border border-[#DCE4ED] hover:bg-slate-100 disabled:opacity-40 text-xs font-bold text-[#172B3A] transition cursor-pointer shadow-2xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep(prev => Math.min(4, prev + 1))}
              className="flex items-center gap-1 px-5 py-2 rounded-xl bg-[#1765D1] hover:bg-[#1250a8] text-white text-xs font-bold transition cursor-pointer shadow-2xs"
            >
              <span>Siguiente</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerate}
              className="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#218653] hover:bg-[#196942] text-white text-xs font-bold transition cursor-pointer shadow-2xs"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Generar Cámara Automáticamente</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
