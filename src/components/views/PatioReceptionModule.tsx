/**
 * ZAFIRO 2.0 — MÓDULO DE PATIO Y RECEPCIÓN DE CONTENEDORES
 */

import React, { useState, useEffect } from 'react';
import {
  Warehouse,
  Truck,
  ShieldAlert,
  CheckCircle2,
  PlusCircle,
  Camera,
  Lock,
  ArrowLeft,
  AlertTriangle
} from 'lucide-react';
import { UserAccount, Plant } from '../../types';
import { patioReceptionService, PatioReceptionRecord } from '../../services/patioReceptionService';
import { recordLockService } from '../../services/recordLockService';

interface PatioReceptionModuleProps {
  currentUser?: UserAccount | null;
  activePlant?: Plant;
  onBackToSelector: () => void;
}

export const PatioReceptionModule: React.FC<PatioReceptionModuleProps> = ({
  currentUser,
  activePlant,
  onBackToSelector
}) => {
  const plantId = activePlant?.id || 'plt-curico';
  const [receptions, setReceptions] = useState<PatioReceptionRecord[]>([]);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const [containerNumber, setContainerNumber] = useState('');
  const [transportCompany, setTransportCompany] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverRut, setDriverRut] = useState('');
  const [truckPlate, setTruckPlate] = useState('');
  const [trailerPlate, setTrailerPlate] = useState('');
  const [sealNumber, setSealNumber] = useState('');
  const [tareWeight, setTareWeight] = useState<number>(3800);
  const [grossWeight, setGrossWeight] = useState<number>(28500);
  const [setPointTemp, setSetPointTemp] = useState<number>(-1.5);
  const [inspectionState, setInspectionState] = useState<'CONFORME' | 'OBSERVADO' | 'RECHAZADO'>('CONFORME');
  const [cleanliness, setCleanliness] = useState<'LIMPIO' | 'SUCIO' | 'RESTOS_MATERIAL'>('LIMPIO');
  const [odors, setOdors] = useState<'SIN_OLOR' | 'OLOR_EXTRAÑO' | 'QUÍMICO'>('SIN_OLOR');
  const [damages, setDamages] = useState('Sin daños estructurales aparentes');
  const [observations, setObservations] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const [lockWarning, setLockWarning] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  useEffect(() => {
    loadReceptions();
  }, [plantId]);

  const loadReceptions = () => {
    const list = patioReceptionService.getReceptions(plantId);
    setReceptions(list);
  };

  const handleStartNew = () => {
    const newId = `patio-${Date.now()}`;
    const user = { id: currentUser?.id || 'usr-1', name: currentUser?.nombreCompleto || 'Operador Patio' };
    
    const lockRes = recordLockService.acquireLock(newId, 'RECEPCION', plantId, user);
    if (!lockRes.success) {
      setLockWarning(lockRes.message || 'El registro está bloqueado.');
      return;
    }

    setSelectedRecordId(newId);
    setContainerNumber('');
    setTransportCompany('Transportes del Sur SpA');
    setDriverName('');
    setDriverRut('');
    setTruckPlate('');
    setTrailerPlate('');
    setSealNumber('');
    setTareWeight(3800);
    setGrossWeight(28500);
    setSetPointTemp(-1.5);
    setInspectionState('CONFORME');
    setCleanliness('LIMPIO');
    setOdors('SIN_OLOR');
    setDamages('Sin daños');
    setObservations('');
    setPhotos(['https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&q=80&w=400']);
    setLockWarning(null);
    setDuplicateWarning(null);
    setIsEditing(true);
  };

  const handleSelectRecord = (rec: PatioReceptionRecord) => {
    const user = { id: currentUser?.id || 'usr-1', name: currentUser?.nombreCompleto || 'Operador Patio' };
    const lockRes = recordLockService.acquireLock(rec.id, 'RECEPCION', plantId, user);

    if (!lockRes.success) {
      setLockWarning(lockRes.message || 'Registro bloqueado por otro usuario.');
    } else {
      setLockWarning(null);
    }

    setSelectedRecordId(rec.id);
    setContainerNumber(rec.containerNumber);
    setTransportCompany(rec.transportCompany);
    setDriverName(rec.driverName);
    setDriverRut(rec.driverRut);
    setTruckPlate(rec.truckPlate);
    setTrailerPlate(rec.trailerPlate);
    setSealNumber(rec.sealNumber);
    setTareWeight(rec.tareWeight);
    setGrossWeight(rec.grossWeight);
    setSetPointTemp(rec.setPointTemp);
    setInspectionState(rec.inspectionState);
    setCleanliness(rec.cleanliness);
    setOdors(rec.odors);
    setDamages(rec.damages);
    setObservations(rec.observations);
    setPhotos(rec.photos || []);
    setDuplicateWarning(null);
    setIsEditing(true);
  };

  const handleContainerBlur = () => {
    if (!containerNumber.trim()) return;
    const dup = patioReceptionService.checkDuplicateContainer(containerNumber, plantId, selectedRecordId || undefined);
    if (dup.isDuplicate) {
      setDuplicateWarning(`¡Atención! El contenedor ${containerNumber.trim().toUpperCase()} ya se encuentra registrado en esta planta por ${dup.existing?.registeredBy || 'otro operador'}.`);
    } else {
      setDuplicateWarning(null);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!containerNumber.trim()) {
      alert('El número de contenedor es obligatorio.');
      return;
    }

    const record: PatioReceptionRecord = {
      id: selectedRecordId || `patio-${Date.now()}`,
      plantId,
      containerNumber: containerNumber.trim(),
      transportCompany,
      driverName,
      driverRut,
      truckPlate,
      trailerPlate,
      sealNumber,
      tareWeight: Number(tareWeight) || 0,
      grossWeight: Number(grossWeight) || 0,
      setPointTemp: Number(setPointTemp) || -1.5,
      inspectionState,
      cleanliness,
      odors,
      damages,
      photos,
      observations,
      registeredAt: new Date().toISOString(),
      registeredBy: currentUser?.nombreCompleto || 'Operador Patio',
      userId: currentUser?.id || 'usr-1',
      status: 'EN_RECEPCION'
    };

    const res = patioReceptionService.saveReception(record);
    if (!res.success) {
      alert(res.message);
      return;
    }

    if (selectedRecordId) {
      recordLockService.releaseLock(selectedRecordId, currentUser?.id);
    }

    setIsEditing(false);
    setSelectedRecordId(null);
    loadReceptions();
  };

  const handleCancel = () => {
    if (selectedRecordId) {
      recordLockService.releaseLock(selectedRecordId, currentUser?.id);
    }
    setIsEditing(false);
    setSelectedRecordId(null);
    setLockWarning(null);
    setDuplicateWarning(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 animate-fadeIn">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToSelector}
            className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
            title="Volver al Selector de Funciones"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                Función 01
              </span>
              <h1 className="text-lg font-black text-slate-900">Patio – Recepción de Contenedores</h1>
            </div>
            <p className="text-xs text-slate-500">
              Planta Activa: <span className="font-bold text-slate-800">{activePlant?.name || 'Curicó'}</span>
            </p>
          </div>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={handleStartNew}
            className="px-4 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Nueva Recepción de Camión / Contenedor</span>
          </button>
        )}
      </div>

      {/* Main Content Area */}
      {isEditing ? (
        <form onSubmit={handleSave} className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedRecordId ? 'Editar / Actualizar Recepción en Patio' : 'Registrar Ingreso en Patio'}
                </h3>
                <p className="text-xs text-slate-500">
                  Registro de datos de transporte, contenedor y condiciones físicas iniciales
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>Bloqueo Activo (Exclusivo)</span>
              </span>
            </div>
          </div>

          {lockWarning && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl flex items-start gap-3 text-xs text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Aviso de Concurrencia:</p>
                <p>{lockWarning}</p>
              </div>
            </div>
          )}

          {duplicateWarning && (
            <div className="p-4 bg-rose-50 border border-rose-300 rounded-2xl flex items-start gap-3 text-xs text-rose-900">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Alerta de Contenedor Duplicado:</p>
                <p>{duplicateWarning}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                N° de Contenedor <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={containerNumber}
                onChange={e => setContainerNumber(e.target.value)}
                onBlur={handleContainerBlur}
                placeholder="Ej. TGHU1234567"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold uppercase focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Empresa de Transporte</label>
              <input
                type="text"
                value={transportCompany}
                onChange={e => setTransportCompany(e.target.value)}
                placeholder="Ej. Transportes del Sur"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nombre del Conductor</label>
              <input
                type="text"
                value={driverName}
                onChange={e => setDriverName(e.target.value)}
                placeholder="Ej. Juan Pérez"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">RUT del Conductor</label>
              <input
                type="text"
                value={driverRut}
                onChange={e => setDriverRut(e.target.value)}
                placeholder="Ej. 12.345.678-9"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Patente Camión</label>
              <input
                type="text"
                value={truckPlate}
                onChange={e => setTruckPlate(e.target.value)}
                placeholder="Ej. ABCD-12"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono uppercase focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Patente Carro / Rampla</label>
              <input
                type="text"
                value={trailerPlate}
                onChange={e => setTrailerPlate(e.target.value)}
                placeholder="Ej. ZW-9876"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono uppercase focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Número de Sello</label>
              <input
                type="text"
                value={sealNumber}
                onChange={e => setSealNumber(e.target.value)}
                placeholder="Ej. S-994821"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono uppercase focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Tara Contenedor (kg)</label>
              <input
                type="number"
                value={tareWeight}
                onChange={e => setTareWeight(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Peso Bruto (kg)</label>
              <input
                type="number"
                value={grossWeight}
                onChange={e => setGrossWeight(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Temperatura Seteo (°C)</label>
              <input
                type="number"
                step="0.1"
                value={setPointTemp}
                onChange={e => setSetPointTemp(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-blue-700 focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Estado Inspección Física</label>
              <select
                value={inspectionState}
                onChange={e => setInspectionState(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#004DB3]"
              >
                <option value="CONFORME">CONFORME</option>
                <option value="OBSERVADO">OBSERVADO</option>
                <option value="RECHAZADO">RECHAZADO</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Limpieza Contenedor</label>
              <select
                value={cleanliness}
                onChange={e => setCleanliness(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#004DB3]"
              >
                <option value="LIMPIO">LIMPIO</option>
                <option value="SUCIO">SUCIO</option>
                <option value="RESTOS_MATERIAL">RESTOS DE MATERIAL</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Olores</label>
              <select
                value={odors}
                onChange={e => setOdors(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold focus:ring-2 focus:ring-[#004DB3]"
              >
                <option value="SIN_OLOR">SIN OLOR</option>
                <option value="OLOR_EXTRAÑO">OLOR EXTRAÑO</option>
                <option value="QUÍMICO">QUÍMICO</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Inspección de Daños Estructurales</label>
              <input
                type="text"
                value={damages}
                onChange={e => setDamages(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Observaciones Generales</label>
              <input
                type="text"
                value={observations}
                onChange={e => setObservations(e.target.value)}
                placeholder="Observaciones de recepción en patio..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-[#004DB3]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleCancel}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Guardar Recepción en Patio</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Contenedores Registrados en Patio</h3>
              <p className="text-xs text-slate-500">Listado de camiones y contenedores ingresados en la planta</p>
            </div>
            <span className="px-2.5 py-1 bg-blue-100 text-blue-800 text-xs font-mono font-bold rounded-lg">
              {receptions.length} {receptions.length === 1 ? 'Contenedor' : 'Contenedores'}
            </span>
          </div>

          {receptions.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Warehouse className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No hay recepciones registradas en esta planta</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Haz clic en "Nueva Recepción" para registrar el primer camión o contenedor en patio.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-mono uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Contenedor / Sello</th>
                    <th className="px-5 py-3">Transporte & Conductor</th>
                    <th className="px-5 py-3">Patentes</th>
                    <th className="px-5 py-3">Pesos (kg)</th>
                    <th className="px-5 py-3">Set-Point</th>
                    <th className="px-5 py-3">Inspección</th>
                    <th className="px-5 py-3">Responsable</th>
                    <th className="px-5 py-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receptions.map(r => {
                    const lockStatus = recordLockService.getLockStatus(r.id, currentUser?.id || 'usr-1');
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-5 py-3.5">
                          <span className="font-mono font-black text-slate-900 block text-sm">{r.containerNumber}</span>
                          <span className="text-[10px] text-slate-500 font-mono">Sello: {r.sealNumber || 'S/N'}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-slate-800">{r.transportCompany}</p>
                          <p className="text-[11px] text-slate-500">{r.driverName} (RUT: {r.driverRut || 'S/R'})</p>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[11px]">
                          <p className="font-bold text-slate-800">Camión: {r.truckPlate || 'S/P'}</p>
                          <p className="text-slate-500">Carro: {r.trailerPlate || 'S/P'}</p>
                        </td>
                        <td className="px-5 py-3.5 font-mono">
                          <p className="text-slate-800 font-bold">Bruto: {r.grossWeight?.toLocaleString()} kg</p>
                          <p className="text-[10px] text-slate-500">Neto: {r.netWeight?.toLocaleString() || '-'} kg</p>
                        </td>
                        <td className="px-5 py-3.5 font-mono font-bold text-blue-700">
                          {r.setPointTemp}°C
                        </td>
                        <td className="px-5 py-3.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            r.inspectionState === 'CONFORME'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.inspectionState === 'OBSERVADO'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {r.inspectionState}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-800">{r.registeredBy}</p>
                          <p className="text-[10px] text-slate-400">{new Date(r.registeredAt).toLocaleString()}</p>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {lockStatus.isLocked ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-200">
                              <Lock className="w-3 h-3" />
                              <span>Editando ({lockStatus.lockedBy})</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSelectRecord(r)}
                              className="px-3 py-1.5 bg-[#004DB3]/10 hover:bg-[#004DB3] text-[#004DB3] hover:text-white rounded-lg font-bold transition cursor-pointer"
                            >
                              Editar / Consultar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
