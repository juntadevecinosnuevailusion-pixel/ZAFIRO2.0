import React, { useState, useEffect } from 'react';
import { PalletType } from '../../types/PalletType';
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
  Layers
} from 'lucide-react';

interface PalletTypeManagerProps {
  currentUser?: string;
  onPalletTypesChanged?: () => void;
}

export const PalletTypeManager: React.FC<PalletTypeManagerProps> = ({
  currentUser = 'Administrador',
  onPalletTypesChanged
}) => {
  const [palletTypes, setPalletTypes] = useState<PalletType[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterActive, setFilterActive] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<PalletType | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formLength, setFormLength] = useState(1.20);
  const [formWidth, setFormWidth] = useState(1.00);
  const [formDescription, setFormDescription] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = () => {
    const list = stowageConfigService.getPalletTypes();
    setPalletTypes(list);
    if (onPalletTypesChanged) onPalletTypesChanged();
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setEditingType(null);
    setFormName('');
    setFormCode('');
    setFormLength(1.20);
    setFormWidth(1.00);
    setFormDescription('');
    setFormActive(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (pt: PalletType) => {
    setEditingType(pt);
    setFormName(pt.name);
    setFormCode(pt.code);
    setFormLength(pt.length);
    setFormWidth(pt.width);
    setFormDescription(pt.description || '');
    setFormActive(pt.active);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleDuplicate = (id: string) => {
    stowageConfigService.duplicatePalletType(id, currentUser);
    loadData();
  };

  const handleToggleActive = (pt: PalletType) => {
    if (pt.active) {
      const count = stowageConfigService.getTemplatesUsageCount(pt.id);
      if (count > 0) {
        if (!confirm(`Este tipo de pallet se utiliza en ${count} plantilla(s). Se desactivará para futuras plantillas pero se preservará en el histórico. ¿Continuar?`)) {
          return;
        }
      }
      stowageConfigService.deactivatePalletType(pt.id, currentUser);
    } else {
      stowageConfigService.activatePalletType(pt.id, currentUser);
    }
    loadData();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('El nombre del tipo de pallet es requerido.');
      return;
    }
    if (!formCode.trim()) {
      setFormError('El código identificador es requerido.');
      return;
    }
    if (formLength <= 0 || formWidth <= 0) {
      setFormError('Las dimensiones físicas deben ser mayores a 0 metros.');
      return;
    }

    if (editingType) {
      stowageConfigService.updatePalletType(
        editingType.id,
        {
          name: formName.trim(),
          code: formCode.trim().toUpperCase(),
          length: Number(formLength),
          width: Number(formWidth),
          description: formDescription.trim(),
          active: formActive
        },
        currentUser
      );
    } else {
      stowageConfigService.createPalletType(
        {
          name: formName.trim(),
          code: formCode.trim().toUpperCase(),
          length: Number(formLength),
          width: Number(formWidth),
          description: formDescription.trim(),
          active: formActive,
          createdBy: currentUser,
          updatedBy: currentUser
        },
        currentUser
      );
    }

    setIsModalOpen(false);
    loadData();
  };

  const filteredTypes = palletTypes.filter(pt => {
    const matchesSearch =
      pt.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      pt.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (pt.description && pt.description.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;
    if (filterActive === 'ACTIVE') return pt.active;
    if (filterActive === 'INACTIVE') return !pt.active;
    return true;
  });

  return (
    <div id="pallet-type-manager" className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#A8B5C4] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Boxes className="w-5 h-5 text-[#004DB3]" />
            <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
              Tipos de Pallet Configurables
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#004DB3] border border-blue-200 text-xs font-mono font-bold">
              {palletTypes.length} registrados
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Defina las dimensiones físicas reales (metros) para cada formato de pallet utilizado en estiba.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#004DB3] text-white font-bold text-xs hover:bg-[#003B8A] transition-colors shadow-2xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Tipo de Pallet</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-3 rounded-xl border border-[#A8B5C4]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, código o descripción..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20 focus:border-[#004DB3]"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilterActive('ALL')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterActive === 'ALL' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFilterActive('ACTIVE')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterActive === 'ACTIVE' ? 'bg-white text-emerald-800 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              Activos
            </button>
            <button
              type="button"
              onClick={() => setFilterActive('INACTIVE')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                filterActive === 'INACTIVE' ? 'bg-white text-slate-800 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              Inactivos
            </button>
          </div>
        </div>
      </div>

      {/* Grid of Pallet Types */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredTypes.map(pt => {
          const usageCount = stowageConfigService.getTemplatesUsageCount(pt.id);

          return (
            <div
              key={pt.id}
              className={`bg-white rounded-xl border transition-all p-4 flex flex-col justify-between ${
                pt.active
                  ? 'border-[#A8B5C4] shadow-2xs hover:border-[#004DB3]'
                  : 'border-slate-200 bg-slate-50/70 opacity-80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300">
                      {pt.code}
                    </span>
                    {pt.active ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                        <CheckCircle className="w-3 h-3" />
                        <span>Activo</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                        <XCircle className="w-3 h-3" />
                        <span>Inactivo</span>
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-mono text-slate-500">
                    {usageCount} {usageCount === 1 ? 'plantilla' : 'plantillas'}
                  </span>
                </div>

                <h3 className="font-bold text-sm text-slate-900 mt-2 tracking-tight">
                  {pt.name}
                </h3>
                {pt.description && (
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {pt.description}
                  </p>
                )}

                {/* Dimension Card */}
                <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 gap-2 text-center">
                  <div>
                    <span className="block text-[10px] text-slate-500 uppercase font-mono font-semibold">
                      Largo (Y)
                    </span>
                    <span className="font-mono font-extrabold text-xs text-slate-900">
                      {pt.length.toFixed(2)} m
                    </span>
                    <span className="block text-[9px] text-slate-400">
                      {(pt.length * 1000).toFixed(0)} mm
                    </span>
                  </div>
                  <div className="border-l border-slate-200">
                    <span className="block text-[10px] text-slate-500 uppercase font-mono font-semibold">
                      Ancho (X)
                    </span>
                    <span className="font-mono font-extrabold text-xs text-slate-900">
                      {pt.width.toFixed(2)} m
                    </span>
                    <span className="block text-[9px] text-slate-400">
                      {(pt.width * 1000).toFixed(0)} mm
                    </span>
                  </div>
                </div>

                {/* Footprint Visual Indicator */}
                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                  <span>Huella Punta: {pt.width.toFixed(2)}m × {pt.length.toFixed(2)}m</span>
                  <span>Superficie: {(pt.length * pt.width).toFixed(2)} m²</span>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDuplicate(pt.id)}
                  title="Duplicar tipo de pallet"
                  className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(pt)}
                  title="Editar dimensiones"
                  className="p-1.5 rounded-lg text-blue-600 hover:text-blue-800 hover:bg-blue-50 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleActive(pt)}
                  title={pt.active ? 'Desactivar' : 'Activar'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    pt.active
                      ? 'text-amber-600 hover:text-amber-800 hover:bg-amber-50'
                      : 'text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50'
                  }`}
                >
                  {pt.active ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          );
        })}

        {filteredTypes.length === 0 && (
          <div className="col-span-full bg-white p-8 rounded-xl border border-dashed border-slate-300 text-center">
            <Boxes className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">No se encontraron tipos de pallet</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Pruebe ajustando los filtros de búsqueda</p>
          </div>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-[#A8B5C4] shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-slate-100 border-b border-[#A8B5C4] px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="w-4 h-4 text-[#004DB3]" />
                <h3 className="font-extrabold text-sm text-slate-900">
                  {editingType ? 'Editar Tipo de Pallet' : 'Crear Tipo de Pallet'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre Descriptivo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Pallet Estándar (1.20 x 1.00 m)"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20 focus:border-[#004DB3]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Código Identificador *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: STD-120-100"
                  value={formCode}
                  onChange={e => setFormCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20 focus:border-[#004DB3]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Largo Real (m) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.10"
                    max="3.00"
                    required
                    value={formLength}
                    onChange={e => setFormLength(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20 focus:border-[#004DB3]"
                  />
                  <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                    {(formLength * 1000).toFixed(0)} mm
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Ancho Real (m) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.10"
                    max="3.00"
                    required
                    value={formWidth}
                    onChange={e => setFormWidth(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20 focus:border-[#004DB3]"
                  />
                  <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                    {(formWidth * 1000).toFixed(0)} mm
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Descripción u Observación
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalles sobre uso, tolerancia o tipo de caja admitida..."
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#004DB3]/20 focus:border-[#004DB3]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="active-toggle"
                  checked={formActive}
                  onChange={e => setFormActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#004DB3] focus:ring-[#004DB3]"
                />
                <label htmlFor="active-toggle" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Tipo de Pallet activo para nuevas plantillas de estiba
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#004DB3] text-white text-xs font-bold hover:bg-[#003B8A] transition-colors shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingType ? 'Guardar Cambios' : 'Crear Tipo de Pallet'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
