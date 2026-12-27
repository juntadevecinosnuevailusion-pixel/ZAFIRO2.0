import React, { useState, useEffect } from 'react';
import { ContainerType, ContainerRestrictedZone } from '../../types/ContainerType';
import { stowageConfigService } from '../../services/stowageConfigService';
import {
  Boxes,
  Plus,
  Search,
  Edit2,
  Copy,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  Maximize2,
  Filter,
  Save,
  X,
  Layers,
  Ruler,
  AlertTriangle,
  Fan,
  DoorClosed
} from 'lucide-react';

interface ContainerTypeManagerProps {
  currentUser?: string;
  onContainerTypesChanged?: () => void;
}

export const ContainerTypeManager: React.FC<ContainerTypeManagerProps> = ({
  currentUser = 'Administrador',
  onContainerTypesChanged
}) => {
  const [containerTypes, setContainerTypes] = useState<ContainerType[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterActive, setFilterActive] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<ContainerType | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formTotalLength, setFormTotalLength] = useState(12.19);
  const [formTotalWidth, setFormTotalWidth] = useState(2.44);
  const [formTotalHeight, setFormTotalHeight] = useState(2.89);
  const [formUsableLength, setFormUsableLength] = useState(12.03);
  const [formUsableWidth, setFormUsableWidth] = useState(2.35);
  const [formUsableHeight, setFormUsableHeight] = useState(2.58);
  const [formTolerance, setFormTolerance] = useState(0.005);
  const [formDescription, setFormDescription] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formRestrictedZones, setFormRestrictedZones] = useState<ContainerRestrictedZone[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = () => {
    const list = stowageConfigService.getContainerTypes();
    setContainerTypes(list);
    if (onContainerTypesChanged) onContainerTypesChanged();
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setEditingType(null);
    setFormName('');
    setFormCode('');
    setFormTotalLength(12.19);
    setFormTotalWidth(2.44);
    setFormTotalHeight(2.89);
    setFormUsableLength(12.03);
    setFormUsableWidth(2.35);
    setFormUsableHeight(2.58);
    setFormTolerance(0.005);
    setFormDescription('');
    setFormActive(true);
    setFormRestrictedZones([]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (ct: ContainerType) => {
    setEditingType(ct);
    setFormName(ct.name);
    setFormCode(ct.code);
    setFormTotalLength(ct.length);
    setFormTotalWidth(ct.width);
    setFormTotalHeight(ct.height);
    setFormUsableLength(ct.usableLength);
    setFormUsableWidth(ct.usableWidth);
    setFormUsableHeight(ct.usableHeight);
    setFormTolerance(ct.stowageTolerance ?? 0.005);
    setFormDescription(ct.description || '');
    setFormActive(ct.active);

    const zones = stowageConfigService.getRestrictedZonesByContainerType(ct.id);
    setFormRestrictedZones(zones);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleToggleActive = (ct: ContainerType) => {
    if (ct.active) {
      stowageConfigService.deactivateContainerType(ct.id, currentUser);
    } else {
      stowageConfigService.activateContainerType(ct.id, currentUser);
    }
    loadData();
  };

  const handleAddZone = () => {
    const newZone: ContainerRestrictedZone = {
      id: `zone-${crypto.randomUUID()}`,
      containerTypeId: editingType?.id || '',
      name: 'Nueva Zona Restringida',
      x: 0,
      y: 0,
      width: 0.5,
      length: 0.5,
      reason: 'Evaporador / Flujo T-Bar',
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setFormRestrictedZones([...formRestrictedZones, newZone]);
  };

  const handleRemoveZone = (zoneId: string) => {
    setFormRestrictedZones(formRestrictedZones.filter(z => z.id !== zoneId));
  };

  const handleUpdateZone = (zoneId: string, updates: Partial<ContainerRestrictedZone>) => {
    setFormRestrictedZones(
      formRestrictedZones.map(z => (z.id === zoneId ? { ...z, ...updates } : z))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formName.trim()) {
      setFormError('El nombre del tipo de contenedor es requerido.');
      return;
    }
    if (!formCode.trim()) {
      setFormError('El código identificador es requerido.');
      return;
    }
    if (formUsableLength <= 0 || formUsableWidth <= 0) {
      setFormError('Las dimensiones utilizables deben ser mayores a cero.');
      return;
    }
    if (formUsableLength > formTotalLength || formUsableWidth > formTotalWidth) {
      setFormError('Las dimensiones utilizables no pueden exceder las dimensiones totales.');
      return;
    }

    try {
      if (editingType) {
        stowageConfigService.updateContainerType(
          editingType.id,
          {
            name: formName.trim(),
            code: formCode.trim().toUpperCase(),
            length: Number(formTotalLength),
            width: Number(formTotalWidth),
            height: Number(formTotalHeight),
            usableLength: Number(formUsableLength),
            usableWidth: Number(formUsableWidth),
            usableHeight: Number(formUsableHeight),
            stowageTolerance: Number(formTolerance),
            description: formDescription.trim(),
            active: formActive
          },
          currentUser
        );

        // Update zones for this container
        const existingZones = stowageConfigService.getRestrictedZonesByContainerType(editingType.id);
        existingZones.forEach(ez => stowageConfigService.deleteRestrictedZone(ez.id, currentUser));
        formRestrictedZones.forEach(zone => {
          stowageConfigService.createRestrictedZone(
            {
              name: zone.name,
              x: zone.x,
              y: zone.y,
              width: zone.width,
              length: zone.length,
              reason: zone.reason,
              active: zone.active,
              containerTypeId: editingType.id
            },
            currentUser
          );
        });
      } else {
        const created = stowageConfigService.createContainerType(
          {
            name: formName.trim(),
            code: formCode.trim().toUpperCase(),
            containerCategory: 'REEFER',
            length: Number(formTotalLength),
            width: Number(formTotalWidth),
            height: Number(formTotalHeight),
            usableLength: Number(formUsableLength),
            usableWidth: Number(formUsableWidth),
            usableHeight: Number(formUsableHeight),
            stowageTolerance: Number(formTolerance),
            description: formDescription.trim(),
            active: formActive,
            createdBy: currentUser,
            updatedBy: currentUser
          },
          currentUser
        );

        formRestrictedZones.forEach(zone => {
          stowageConfigService.createRestrictedZone(
            {
              name: zone.name,
              x: zone.x,
              y: zone.y,
              width: zone.width,
              length: zone.length,
              reason: zone.reason,
              active: zone.active,
              containerTypeId: created.id
            },
            currentUser
          );
        });
      }

      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      setFormError(err.message || 'Error al guardar el tipo de contenedor.');
    }
  };

  const filteredList = containerTypes.filter(ct => {
    const matchesSearch =
      ct.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ct.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (ct.description && ct.description.toLowerCase().includes(searchTerm.toLowerCase()));

    if (filterActive === 'ACTIVE') return matchesSearch && ct.active;
    if (filterActive === 'INACTIVE') return matchesSearch && !ct.active;
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Boxes className="w-5 h-5 text-blue-600" />
            <span>Configuración de Contenedores Físicos</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Definición de dimensiones interiores útiles, tolerancias y zonas de remate para estiba real
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md hover:shadow-lg transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Tipo de Contenedor</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar contenedor por nombre o código..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-600 focus:outline-hidden transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Estado:</span>
          <select
            value={filterActive}
            onChange={e => setFilterActive(e.target.value as any)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold text-slate-700 focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
          >
            <option value="ALL">Todos ({containerTypes.length})</option>
            <option value="ACTIVE">Activos</option>
            <option value="INACTIVE">Inactivos</option>
          </select>
        </div>
      </div>

      {/* Container Types Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredList.map(ct => {
          const usableArea = (ct.usableLength * ct.usableWidth).toFixed(2);
          const zones = stowageConfigService.getRestrictedZonesByContainerType(ct.id);

          return (
            <div
              key={ct.id}
              className={`bg-white rounded-2xl border transition-all p-4 flex flex-col justify-between shadow-2xs ${
                ct.active ? 'border-slate-200 hover:border-blue-300' : 'border-slate-200/60 opacity-70 bg-slate-50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono font-black text-xs px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                    {ct.code}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      ct.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {ct.active ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {ct.active ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-sm">{ct.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{ct.description}</p>

                {/* Technical Specifications */}
                <div className="mt-3 grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs font-mono">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Dimensiones Útiles
                    </span>
                    <span className="font-bold text-slate-900">
                      {ct.usableLength}m × {ct.usableWidth}m
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Superficie Útil
                    </span>
                    <span className="font-bold text-emerald-700">{usableArea} m²</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Tolerancia Estiba
                    </span>
                    <span className="text-slate-700">
                      {((ct.stowageTolerance ?? 0.005) * 100).toFixed(1)} cm
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Zonas Restringidas
                    </span>
                    <span className="text-slate-700">{zones.length}</span>
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleToggleActive(ct)}
                  className={`text-xs font-semibold hover:underline cursor-pointer ${
                    ct.active ? 'text-slate-500' : 'text-emerald-600'
                  }`}
                >
                  {ct.active ? 'Desactivar' : 'Activar'}
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenEdit(ct)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Configurar</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-base">
                  {editingType ? 'Editar Tipo de Contenedor' : 'Nuevo Tipo de Contenedor'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nombre del Contenedor:
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="Ej. 40' High Cube Reefer"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Código Identificador:
                  </label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={e => setFormCode(e.target.value)}
                    placeholder="Ej. 40HC_RF"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold uppercase focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Physical Usable Dimensions (The Core of Physical Stowage) */}
              <div className="bg-blue-50/50 p-3.5 rounded-xl border border-blue-200 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-blue-950">
                  <span className="flex items-center gap-1.5">
                    <Ruler className="w-4 h-4 text-blue-600" />
                    Dimensiones Interiores Útiles (Metros)
                  </span>
                  <span className="text-[11px] font-mono text-blue-800">
                    Superficie: {(formUsableLength * formUsableWidth).toFixed(2)} m²
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Largo Útil (m):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={formUsableLength}
                      onChange={e => setFormUsableLength(parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Ancho Útil (m):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={formUsableWidth}
                      onChange={e => setFormUsableWidth(parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Tolerancia (m):
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={formTolerance}
                      onChange={e => setFormTolerance(parseFloat(e.target.value) || 0)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* External Dimensions */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Largo Total (m):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formTotalLength}
                    onChange={e => setFormTotalLength(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Ancho Total (m):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formTotalWidth}
                    onChange={e => setFormTotalWidth(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Alto Total (m):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formTotalHeight}
                    onChange={e => setFormTotalHeight(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>

              {/* Zonas No Utilizables (Restricted Zones) */}
              <div className="border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span className="flex items-center gap-1 text-rose-700">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Zonas No Utilizables / Restricción Estructural (Restricted Zones)
                  </span>
                  <button
                    type="button"
                    onClick={handleAddZone}
                    className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-bold"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Agregar Zona</span>
                  </button>
                </div>

                {formRestrictedZones.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Sin zonas no utilizables configuradas. Todo el espacio útil ({formUsableLength}m
                    × {formUsableWidth}m) está disponible para pallets.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto pt-1">
                    {formRestrictedZones.map((zone, idx) => (
                      <div
                        key={zone.id}
                        className="bg-slate-50 p-2 rounded-lg border border-slate-200 grid grid-cols-12 gap-2 items-center text-xs"
                      >
                        <div className="col-span-4">
                          <input
                            type="text"
                            value={zone.name}
                            onChange={e => handleUpdateZone(zone.id, { name: e.target.value })}
                            placeholder="Nombre zona"
                            className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-semibold"
                          />
                        </div>
                        <div className="col-span-2">
                          <input
                            type="number"
                            step="0.01"
                            value={zone.width}
                            onChange={e =>
                              handleUpdateZone(zone.id, { width: parseFloat(e.target.value) || 0 })
                            }
                            placeholder="Ancho"
                            className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-xs font-mono"
                          />
                        </div>
                        <div className="col-span-2">
                          <input
                            type="number"
                            step="0.01"
                            value={zone.length}
                            onChange={e =>
                              handleUpdateZone(zone.id, { length: parseFloat(e.target.value) || 0 })
                            }
                            placeholder="Largo"
                            className="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-xs font-mono"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="text"
                            value={zone.reason || ''}
                            onChange={e => handleUpdateZone(zone.id, { reason: e.target.value })}
                            placeholder="Motivo (ej. motor)"
                            className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                          />
                        </div>
                        <div className="col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveZone(zone.id)}
                            className="text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Descripción / Observaciones:
                </label>
                <textarea
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
                  placeholder="Detalles sobre el contenedor reefer o estándar..."
                />
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={e => setFormActive(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-700">Contenedor Activo</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md"
                  >
                    {editingType ? 'Actualizar Contenedor' : 'Crear Contenedor'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
