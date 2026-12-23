// ============================================================================
// ZAFIRO LOGISTIC & CARGO - MULTI-ORGANIZATION MANAGEMENT TAB (FASE 3)
// Master administration for Clients, Exporters, Plants, and Plant Service Configs
// ============================================================================

import React, { useState, useEffect } from 'react';
import {
  Building2,
  MapPin,
  Sliders,
  ShieldCheck,
  Plus,
  Edit2,
  CheckCircle2,
  Layers,
  FileCode2,
  Sparkles,
  Info
} from 'lucide-react';
import {
  Client,
  Exporter,
  Plant,
  ServiceConfiguration,
  OcrFieldAlias
} from '../../../types';
import {
  clientRepository,
  exporterRepository,
  plantRepository,
  serviceConfigRepository,
  ocrAliasRepository
} from '../../../repositories';

export const OrganizacionesTab: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [exporters, setExporters] = useState<Exporter[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [serviceConfigs, setServiceConfigs] = useState<ServiceConfiguration[]>([]);
  const [ocrAliases, setOcrAliases] = useState<OcrFieldAlias[]>([]);
  const [activeSubSection, setActiveSubSection] = useState<'plants' | 'exporters' | 'clients' | 'serviceConfigs' | 'ocr'>('plants');
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // New plant form modal / expansion
  const [newPlantModal, setNewPlantModal] = useState(false);
  const [plantName, setPlantName] = useState('');
  const [plantCode, setPlantCode] = useState('');
  const [plantComuna, setPlantComuna] = useState('');
  const [plantRegion, setPlantRegion] = useState('');
  const [plantClientId, setPlantClientId] = useState('');
  const [plantExporterId, setPlantExporterId] = useState('');

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  const loadAll = async () => {
    const [c, e, p, s, o] = await Promise.all([
      clientRepository.getAll(),
      exporterRepository.getAll(),
      plantRepository.getAll(),
      serviceConfigRepository.getAll(),
      ocrAliasRepository.getAll()
    ]);
    setClients(c);
    setExporters(e);
    setPlants(p);
    setServiceConfigs(s);
    setOcrAliases(o);
    if (c.length > 0 && !plantClientId) setPlantClientId(c[0].id);
    if (e.length > 0 && !plantExporterId) setPlantExporterId(e[0].id);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreatePlant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plantName.trim() || !plantCode.trim()) {
      alert('Por favor ingrese Nombre y Código de la planta.');
      return;
    }

    const newPlantId = `plt-${Date.now()}`;
    const newConfigId = `srv-${Date.now()}`;

    // Create default service config for this plant
    const newConfig: ServiceConfiguration = {
      id: newConfigId,
      plantId: newPlantId,
      clientId: plantClientId || clients[0]?.id || 'cli-01',
      exporterId: plantExporterId || exporters[0]?.id || 'exp-01',
      serviceName: `Configuración Operativa - ${plantName.trim()}`,
      serviceType: 'DESPACHO MARÍTIMO CEREZAS Y ARÁNDANOS',
      active: true,
      allowedDispatchTypes: ['MARÍTIMO'],
      requiresLoadReservation: true,
      requiresContainer: true,
      requiresThermograph: true,
      requiresContainerInspection: true,
      requiresPalletOCR: true,
      requiresInstructionOCR: true,
      requiresTransportAssignment: true,
      requiresValidation: true,
      requiresReport: true,
      requiresClientNotification: true,
      allowLoadReservationWithoutContainer: true,
      requireContainerInspectionBeforeStart: true,
      defaultPalletCapacity: 20
    };

    const newPlant: Plant = {
      id: newPlantId,
      clientId: plantClientId || clients[0]?.id || 'cli-01',
      exporterId: plantExporterId || exporters[0]?.id || 'exp-01',
      serviceConfigurationId: newConfigId,
      name: plantName.trim().toUpperCase(),
      code: plantCode.trim().toUpperCase(),
      address: `Camino Longitudinal Sur Km 185`,
      commune: plantComuna.trim(),
      city: plantComuna.trim(),
      contactName: 'Encargado de Patio / Despacho',
      contactPhone: '+56 9 8765 4321',
      comuna: plantComuna.trim(),
      region: plantRegion.trim() || 'Región del Maule',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      codigoCSG: plantCode.trim().toUpperCase(),
      activo: true
    };

    await serviceConfigRepository.create(newConfig);
    await plantRepository.create(newPlant);

    setPlantName('');
    setPlantCode('');
    setPlantComuna('');
    setNewPlantModal(false);
    await loadAll();
    showToast(`Planta ${newPlant.name} (${newPlant.code}) creada con éxito.`);
  };

  const handleToggleServiceConfig = async (configId: string, field: keyof ServiceConfiguration) => {
    const config = serviceConfigs.find(c => c.id === configId);
    if (!config) return;

    const updated = {
      ...config,
      [field]: !config[field],
      updatedAt: new Date().toISOString()
    };

    await serviceConfigRepository.update(updated.id, updated);
    await loadAll();
    showToast('Regla de servicio operativo actualizada.');
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {successToast && (
        <div className="bg-[#6DB300]/15 border border-[#6DB300] rounded-xl p-3 flex items-center gap-2 text-xs font-bold text-[#2d4d00] animate-fade-in shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-[#6DB300]" />
          <span>{successToast}</span>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Clientes</span>
            <Building2 className="w-4 h-4 text-[#00A6FF]" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{clients.length}</p>
          <span className="text-[10px] text-slate-500">Holdings / Agrupaciones</span>
        </div>

        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Exportadoras</span>
            <Layers className="w-4 h-4 text-[#004DB3]" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{exporters.length}</p>
          <span className="text-[10px] text-slate-500">Razones Sociales Comex</span>
        </div>

        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Plantas Packing</span>
            <MapPin className="w-4 h-4 text-[#6DB300]" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{plants.length}</p>
          <span className="text-[10px] text-slate-500">Plantas Operativas</span>
        </div>

        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Reglas de Servicio</span>
            <Sliders className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{serviceConfigs.length}</p>
          <span className="text-[10px] text-slate-500">Políticas Operativas</span>
        </div>
      </div>

      {/* Sub Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubSection('plants')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeSubSection === 'plants'
              ? 'bg-[#004DB3] text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Plantas de Packing ({plants.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubSection('serviceConfigs')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeSubSection === 'serviceConfigs'
              ? 'bg-[#004DB3] text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Configuración de Servicios ({serviceConfigs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubSection('exporters')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeSubSection === 'exporters'
              ? 'bg-[#004DB3] text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Exportadoras ({exporters.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubSection('clients')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeSubSection === 'clients'
              ? 'bg-[#004DB3] text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Clientes ({clients.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubSection('ocr')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeSubSection === 'ocr'
              ? 'bg-[#004DB3] text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          <span>Mapeos & Aliases OCR ({ocrAliases.length})</span>
        </button>
      </div>

      {/* SECTION: PLANTAS */}
      {activeSubSection === 'plants' && (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#6DB300]" />
                Plantas de Embalaje & Packing
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Centros operativos donde se ejecuta el flujo de despacho, inspección de contenedor y estiba.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewPlantModal(true)}
              className="px-3 py-1.5 bg-[#6DB300] hover:bg-[#5da000] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar Nueva Planta</span>
            </button>
          </div>

          {/* Modal / Form */}
          {newPlantModal && (
            <form onSubmit={handleCreatePlant} className="p-4 bg-slate-50 border border-slate-300 rounded-xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <h4 className="text-xs font-bold text-slate-900 uppercase">Nueva Planta Packing</h4>
                <button
                  type="button"
                  onClick={() => setNewPlantModal(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  ✕ Cerrar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nombre Planta *</label>
                  <input
                    type="text"
                    required
                    value={plantName}
                    onChange={e => setPlantName(e.target.value)}
                    placeholder="Ej: PLANTA ROMERAL SUR"
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Código de Planta *</label>
                  <input
                    type="text"
                    required
                    value={plantCode}
                    onChange={e => setPlantCode(e.target.value)}
                    placeholder="Ej: PLT-5501"
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Comuna</label>
                  <input
                    type="text"
                    value={plantComuna}
                    onChange={e => setPlantComuna(e.target.value)}
                    placeholder="Ej: Romeral"
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cliente Propietario</label>
                  <select
                    value={plantClientId}
                    onChange={e => setPlantClientId(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                  >
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Exportadora Asignada</label>
                  <select
                    value={plantExporterId}
                    onChange={e => setPlantExporterId(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-medium"
                  >
                    {exporters.map(exp => (
                      <option key={exp.id} value={exp.id}>{exp.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full py-2 bg-[#004DB3] text-white rounded-lg font-bold text-xs hover:bg-[#003d8f] cursor-pointer"
                  >
                    Guardar Planta
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Plants Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3">Código de Planta</th>
                  <th className="p-3">Nombre Planta</th>
                  <th className="p-3">Ubicación</th>
                  <th className="p-3">Exportadora</th>
                  <th className="p-3">Cliente</th>
                  <th className="p-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {plants.filter(Boolean).map(p => {
                  const exp = exporters.find(e => e && e.id === p.exporterId);
                  const cli = clients.find(c => c && c.id === p.clientId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="p-3 font-mono font-bold text-[#004DB3]">
                        <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200">
                          {p.code || 'PLT-N/A'}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-slate-900">{p.name}</td>
                      <td className="p-3 text-slate-600">{p.comuna ? `${p.comuna}, ` : ''}{p.region || 'Chile'}</td>
                      <td className="p-3 text-slate-800">{exp?.name || 'N/A'}</td>
                      <td className="p-3 text-slate-600">{cli?.name || 'N/A'}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: SERVICE CONFIGS */}
      {activeSubSection === 'serviceConfigs' && (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Sliders className="w-4 h-4 text-purple-600" />
              Configuraciones Operativas de Servicio por Planta
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Políticas de validación, tiempos de carga, y reglas de inicio por cada centro de packing.
            </p>
          </div>

          <div className="space-y-4">
            {serviceConfigs.map(cfg => {
              const plant = plants.find(p => p.id === cfg.plantId);
              return (
                <div key={cfg.id} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#004DB3] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {plant?.code || 'PLT'}
                      </span>
                      <h3 className="text-xs font-bold text-slate-900">{cfg.name}</h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">ID: {cfg.id}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {/* Rule 1 */}
                    <div className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-800">Reserva de Carga sin Contenedor</p>
                        <p className="text-[11px] text-slate-500">Permite planificar antes del arribo del camión</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleServiceConfig(cfg.id, 'allowLoadReservationWithoutContainer')}
                        className={`px-2.5 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                          cfg.allowLoadReservationWithoutContainer
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cfg.allowLoadReservationWithoutContainer ? 'ACTIVO' : 'INACTIVO'}
                      </button>
                    </div>

                    {/* Rule 2 */}
                    <div className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-800">Inspección Previa Obligatoria</p>
                        <p className="text-[11px] text-slate-500">Exige Ventana 5 antes de iniciar la carga</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleServiceConfig(cfg.id, 'requireContainerInspectionBeforeStart')}
                        className={`px-2.5 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                          cfg.requireContainerInspectionBeforeStart
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cfg.requireContainerInspectionBeforeStart ? 'OBLIGATORIA' : 'OPCIONAL'}
                      </button>
                    </div>

                    {/* Rule 3 */}
                    <div className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-800">Asignar N° Despacho en Inicio</p>
                        <p className="text-[11px] text-slate-500">Regla estricta de Ventana 6</p>
                      </div>
                      <span className="px-2 py-1 rounded-lg font-bold text-[11px] bg-blue-100 text-blue-800">
                        AUTOMÁTICO
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: EXPORTADORAS */}
      {activeSubSection === 'exporters' && (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#004DB3]" />
              Exportadoras Registradas
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Empresas exportadoras de fruta fresca con permisos comerciales y de embarque.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3">Exportadora</th>
                  <th className="p-3">RUT</th>
                  <th className="p-3">Código SAG</th>
                  <th className="p-3">Email Contacto</th>
                  <th className="p-3">Plantas Asociadas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {exporters.map(e => {
                  const associatedPlants = plants.filter(p => p.exporterId === e.id);
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/80">
                      <td className="p-3 font-bold text-slate-900">{e.name}</td>
                      <td className="p-3 font-mono text-slate-600">{e.rut || 'N/A'}</td>
                      <td className="p-3 font-mono text-[#004DB3] font-bold">{e.codigoSAG || 'N/A'}</td>
                      <td className="p-3 text-slate-600">{e.email}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {associatedPlants.map(p => (
                            <span key={p.id} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono">
                              {p.code || p.name}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: CLIENTES */}
      {activeSubSection === 'clients' && (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#00A6FF]" />
              Empresas Clientes
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Entidades matrices titulares del servicio de logística y trazabilidad ZAFIRO.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3">Cliente</th>
                  <th className="p-3">RUT</th>
                  <th className="p-3">Contacto</th>
                  <th className="p-3">Dirección</th>
                  <th className="p-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {clients.map(c => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="p-3 font-bold text-slate-900">{c.name}</td>
                    <td className="p-3 font-mono text-slate-600">{c.rut}</td>
                    <td className="p-3 text-slate-700">{c.contactoPrincipal || c.email}</td>
                    <td className="p-3 text-slate-600">{c.address}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        ACTIVO
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: OCR ALIASES */}
      {activeSubSection === 'ocr' && (
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-emerald-600" />
              Mapeos & Variaciones de Campos OCR
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Diccionario heurístico para mapear formatos de instructivos emitidos por distintas exportadoras o plantas.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ocrAliases.map(alias => (
              <div key={alias.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 font-mono text-xs">
                    {alias.canonicalField}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Confianza: {Math.round((alias.confidence || 0.9) * 100)}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(alias.aliasPatterns || []).map((pat: string, idx: number) => (
                    <span key={idx} className="px-2 py-0.5 bg-white border border-slate-200 text-slate-700 rounded text-[10px] font-medium">
                      "{pat}"
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
