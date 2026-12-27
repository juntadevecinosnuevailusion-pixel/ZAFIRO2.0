import React, { useState, useEffect } from 'react';
import {
  FilePlus2,
  Building2,
  Calendar,
  UserCheck,
  ArrowRight,
  CheckCircle2,
  Layers,
  Clock
} from 'lucide-react';
import { Dispatch, DispatchType, Client, Exporter, Plant } from '../../types';
import { clientRepository, exporterRepository, plantRepository } from '../../repositories';

interface Step01CrearOperacionProps {
  dispatch: Dispatch;
  onUpdateDispatch: (updates: Partial<Dispatch>, auditAction?: string, auditValue?: string) => void;
  onNext: () => void;
  userRole: string;
  currentUserName?: string;
}

export const Step01CrearOperacion: React.FC<Step01CrearOperacionProps> = ({
  dispatch,
  onUpdateDispatch,
  onNext,
  userRole,
  currentUserName = 'Operador Terreno'
}) => {
  const [clients, setClients] = useState<Client[]>([]);
  const [exporters, setExporters] = useState<Exporter[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);

  const [selectedClientId, setSelectedClientId] = useState<string>(dispatch.clientId || '');
  const [selectedExporterId, setSelectedExporterId] = useState<string>(dispatch.exporterId || '');
  const [selectedPlantId, setSelectedPlantId] = useState<string>(dispatch.plantId || '');

  const [exportadora, setExportadora] = useState<string>(dispatch.exportadora || '');
  const [plantName, setPlantName] = useState<string>(dispatch.plantName || '');
  const [tipoDespacho, setTipoDespacho] = useState<DispatchType>(dispatch.tipoDespacho || 'MARÍTIMO');
  const [speciesName, setSpeciesName] = useState<string>(dispatch.speciesName || '');
  const [fechaProgramada, setFechaProgramada] = useState<string>(
    dispatch.fechaProgramada || dispatch.scheduledDate || new Date().toISOString().substring(0, 10)
  );
  const [scheduledTime, setScheduledTime] = useState<string>(
    dispatch.scheduledTime || new Date().toTimeString().substring(0, 5)
  );
  const [palletsCount, setPalletsCount] = useState<number>(dispatch.palletsCount || 20);
  const [responsable, setResponsable] = useState<string>(dispatch.responsable || currentUserName);
  const [observaciones, setObservaciones] = useState<string>(dispatch.observaciones || '');
  const [lastAutoSave, setLastAutoSave] = useState<string | null>(null);

  useEffect(() => {
    const loadMaster = async () => {
      const [c, e, p] = await Promise.all([
        clientRepository.getAll(),
        exporterRepository.getAll(),
        plantRepository.getAll()
      ]);
      setClients(c);
      setExporters(e);
      setPlants(p);
    };
    loadMaster();
  }, []);

  // Guardado automático silencioso al modificar cualquier dato relevante
  const persistFields = (overrides: Partial<Dispatch> = {}, auditAction?: string, auditValue?: string) => {
    const clientObj = clients.find(c => c.id === (overrides.clientId ?? selectedClientId));
    const expObj = exporters.find(e => e.id === (overrides.exporterId ?? selectedExporterId));
    const pltObj = plants.find(p => p.id === (overrides.plantId ?? selectedPlantId));

    const finalExportadora = (overrides.exportadora ?? exportadora).trim() || expObj?.name || '';
    const finalPlantName = (overrides.plantName ?? plantName).trim() || pltObj?.name || '';

    onUpdateDispatch(
      {
        clientId: overrides.clientId ?? (selectedClientId || clientObj?.id),
        clientName: clientObj?.name || dispatch.clientName,
        exporterId: overrides.exporterId ?? (selectedExporterId || expObj?.id),
        exporterName: expObj?.name || finalExportadora,
        exportadora: finalExportadora,
        plantId: overrides.plantId ?? (selectedPlantId || pltObj?.id),
        plantName: finalPlantName,
        plantCode: pltObj?.code || dispatch.plantCode,
        tipoDespacho: overrides.tipoDespacho ?? tipoDespacho,
        speciesName: overrides.speciesName ?? speciesName,
        fechaProgramada: overrides.fechaProgramada ?? fechaProgramada,
        scheduledDate: overrides.fechaProgramada ?? fechaProgramada,
        scheduledTime: overrides.scheduledTime ?? scheduledTime,
        palletsCount: overrides.palletsCount ?? palletsCount,
        responsable: (overrides.responsable ?? responsable).trim() || currentUserName,
        observaciones: overrides.observaciones ?? observaciones,
        ...overrides
      },
      auditAction,
      auditValue
    );
    setLastAutoSave(new Date().toTimeString().substring(0, 8));
  };

  const handleSelectClient = (cid: string) => {
    setSelectedClientId(cid);
    const relExps = exporters.filter(e => e && e.clientId === cid);
    const nextExp = relExps[0];
    const nextExpId = nextExp?.id || '';
    const nextExpName = nextExp?.name || exportadora;
    setSelectedExporterId(nextExpId);
    setExportadora(nextExpName);

    const relPlts = plants.filter(p => p && (p.exporterId === nextExpId || p.clientId === cid));
    const nextPlt = relPlts[0];
    setSelectedPlantId(nextPlt?.id || '');
    setPlantName(nextPlt?.name || plantName);

    persistFields({
      clientId: cid,
      exporterId: nextExpId,
      exportadora: nextExpName,
      plantId: nextPlt?.id || '',
      plantName: nextPlt?.name || plantName
    });
  };

  const handleSelectExporter = (eid: string) => {
    setSelectedExporterId(eid);
    const exp = exporters.find(e => e && e.id === eid);
    const nextExpName = exp?.name || exportadora;
    setExportadora(nextExpName);

    const relPlts = plants.filter(p => p && p.exporterId === eid);
    const nextPlt = relPlts[0];
    if (nextPlt) {
      setSelectedPlantId(nextPlt.id);
      setPlantName(nextPlt.name);
    }
    persistFields({
      exporterId: eid,
      exportadora: nextExpName,
      ...(nextPlt ? { plantId: nextPlt.id, plantName: nextPlt.name, plantCode: nextPlt.code } : {})
    });
  };

  const handleSelectPlant = (pid: string) => {
    setSelectedPlantId(pid);
    const plt = plants.find(p => p && p.id === pid);
    const nextPlantName = plt?.name || '';
    setPlantName(nextPlantName);
    persistFields({
      plantId: pid,
      plantName: nextPlantName,
      plantCode: plt?.code || dispatch.plantCode
    });
  };

  const canProceed = Boolean(exportadora.trim() && (plantName.trim() || selectedPlantId) && tipoDespacho && fechaProgramada);

  const handleContinue = () => {
    if (!canProceed) {
      alert('Complete Exportadora, Planta de Embalaje, Tipo de Operación y Fecha antes de continuar a Recepción de Contenedor.');
      return;
    }
    persistFields(
      {},
      'Etapa 01 — Operación Creada/Confirmada',
      `${exportadora} · ${plantName || selectedPlantId} · ${tipoDespacho} · ${palletsCount} pallets`
    );
    onNext();
  };

  return (
    <div className="space-y-5">
      {/* Stage Header */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#004DB3] text-white flex items-center justify-center shrink-0">
            <FilePlus2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-mono font-black text-[#004DB3] bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                ETAPA 01
              </span>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Crear Operación de Consolidación
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Defina la exportadora, planta de embalaje, fecha, capacidad estimada y responsable en terreno.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {lastAutoSave && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Guardado {lastAutoSave}
            </span>
          )}
        </div>
      </div>

      {/* Organizational Assignment */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
          <Building2 className="w-4 h-4 text-[#004DB3]" />
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
            Exportadora y Planta de Embalaje
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Empresa Cliente
            </label>
            <select
              value={selectedClientId}
              onChange={e => handleSelectClient(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#004DB3]"
            >
              <option value="">-- Seleccionar Cliente --</option>
              {clients.filter(Boolean).map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Exportadora <span className="text-rose-600">*</span>
            </label>
            <select
              value={selectedExporterId}
              onChange={e => handleSelectExporter(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#004DB3]"
            >
              <option value="">-- Seleccionar Exportadora --</option>
              {exporters
                .filter(e => e && (!selectedClientId || e.clientId === selectedClientId))
                .map(e => (
                  <option key={e.id} value={e.id}>{e.name}</option>
                ))}
            </select>
            <input
              type="text"
              value={exportadora}
              onChange={e => {
                setExportadora(e.target.value);
                persistFields({ exportadora: e.target.value });
              }}
              placeholder="O escribir nombre de exportadora..."
              className="mt-2 w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#004DB3]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Planta de Embalaje <span className="text-rose-600">*</span>
            </label>
            <select
              value={selectedPlantId}
              onChange={e => handleSelectPlant(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#004DB3]"
            >
              <option value="">-- Seleccionar Planta --</option>
              {plants
                .filter(p => p && (!selectedExporterId || p.exporterId === selectedExporterId || p.clientId === selectedClientId))
                .map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.code ? `(${p.code})` : ''}
                  </option>
                ))}
            </select>
            <input
              type="text"
              value={plantName}
              onChange={e => {
                setPlantName(e.target.value);
                persistFields({ plantName: e.target.value });
              }}
              placeholder="O escribir nombre de planta..."
              className="mt-2 w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#004DB3]"
            />
          </div>
        </div>
      </div>

      {/* Operational Parameters */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
          <Layers className="w-4 h-4 text-[#004DB3]" />
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
            Parámetros de Consolidación y Responsable
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Tipo de Operación */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Tipo de Operación <span className="text-rose-600">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['MARÍTIMO', 'TERRESTRE', 'AÉREO'] as DispatchType[]).map(tipo => (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => {
                    setTipoDespacho(tipo);
                    persistFields({ tipoDespacho: tipo });
                  }}
                  className={`min-h-[52px] px-2 py-2 rounded-xl text-xs font-black border-2 transition cursor-pointer ${
                    tipoDespacho === tipo
                      ? 'bg-[#004DB3] text-white border-[#003d8f] shadow-xs'
                      : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {tipo}
                </button>
              ))}
            </div>
          </div>

          {/* Capacidad Pallets */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Capacidad Estimada (Pallets)
            </label>
            <div className="flex items-center gap-2">
              {[20, 21].map(cnt => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    setPalletsCount(cnt);
                    persistFields({ palletsCount: cnt });
                  }}
                  className={`flex-1 min-h-[44px] rounded-xl text-xs font-mono font-bold border transition cursor-pointer ${
                    palletsCount === cnt
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cnt} plts
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={40}
                value={palletsCount}
                onChange={e => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  setPalletsCount(val);
                  persistFields({ palletsCount: val });
                }}
                className="w-16 min-h-[44px] px-2 bg-slate-50 border border-slate-300 rounded-xl text-center font-mono font-bold text-sm text-slate-900"
              />
            </div>
          </div>

          {/* Fecha Programada */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Fecha de Operación <span className="text-rose-600">*</span>
            </label>
            <div className="flex items-center gap-2 px-3 bg-slate-50 border border-slate-300 rounded-xl min-h-[44px]">
              <Calendar className="w-4 h-4 text-[#004DB3] shrink-0" />
              <input
                type="date"
                value={fechaProgramada}
                onChange={e => {
                  setFechaProgramada(e.target.value);
                  persistFields({ fechaProgramada: e.target.value, scheduledDate: e.target.value });
                }}
                className="bg-transparent w-full text-sm font-mono font-bold text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Hora Programada */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Hora Programada
            </label>
            <div className="flex items-center gap-2 px-3 bg-slate-50 border border-slate-300 rounded-xl min-h-[44px]">
              <Clock className="w-4 h-4 text-[#004DB3] shrink-0" />
              <input
                type="time"
                value={scheduledTime}
                onChange={e => {
                  setScheduledTime(e.target.value);
                  persistFields({ scheduledTime: e.target.value });
                }}
                className="bg-transparent w-full text-sm font-mono font-bold text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Especie Principal */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Especie Principal (Opcional)
            </label>
            <input
              type="text"
              value={speciesName}
              onChange={e => {
                setSpeciesName(e.target.value);
                persistFields({ speciesName: e.target.value });
              }}
              placeholder="Ej: Cerezas, Uvas, Arándanos..."
              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>

          {/* Responsable */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Responsable de la Operación
            </label>
            <div className="flex items-center gap-2 px-3 bg-slate-50 border border-slate-300 rounded-xl min-h-[44px]">
              <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <input
                type="text"
                value={responsable}
                onChange={e => {
                  setResponsable(e.target.value);
                  persistFields({ responsable: e.target.value });
                }}
                placeholder="Nombre operador titular"
                className="bg-transparent w-full text-sm font-semibold text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Observaciones */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Observaciones Iniciales de Consolidación
            </label>
            <input
              type="text"
              value={observaciones}
              onChange={e => {
                setObservaciones(e.target.value);
                persistFields({ observaciones: e.target.value });
              }}
              placeholder="Andén asignado, instrucciones especiales de planta o exportadora..."
              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
          </div>
        </div>
      </div>

      {/* Footer CTA Sticky en Zona del Pulgar (>=56px) */}
      <div className="thumb-sticky-bar bg-white border-2 border-slate-300 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-xs">
        <p className="text-xs font-semibold text-slate-700">
          Guardado automático activo · Rol: <strong className="font-mono text-[#004DB3]">{userRole}</strong>
        </p>

        <button
          id="btn-step01-continue"
          type="button"
          onClick={handleContinue}
          disabled={!canProceed}
          className="w-full sm:w-auto min-h-[56px] px-6 py-3 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-300 disabled:text-slate-600 text-white text-sm font-black uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:cursor-not-allowed"
        >
          <span>Confirmar Operación → Etapa 02</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
