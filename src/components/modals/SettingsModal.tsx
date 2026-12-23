import React, { useState } from 'react';
import { X, Settings, Plus, Trash2, Box, Smartphone, Check, Shield } from 'lucide-react';
import { PackagingCodeMaster, WhatsAppContact } from '../../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  packagingCodes: PackagingCodeMaster[];
  onUpdatePackagingCodes: (codes: PackagingCodeMaster[]) => void;
  contacts: WhatsAppContact[];
  onUpdateContacts: (contacts: WhatsAppContact[]) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  packagingCodes,
  onUpdatePackagingCodes,
  contacts,
  onUpdateContacts
}) => {
  const [activeTab, setActiveTab] = useState<'packaging' | 'contacts'>('packaging');

  // New packaging code form
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newKilos, setNewKilos] = useState('5.0');

  // New contact form
  const [newContactName, setNewContactName] = useState('');
  const [newContactEmpresa, setNewContactEmpresa] = useState('');
  const [newContactCargo, setNewContactCargo] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('+569');

  if (!isOpen) return null;

  const handleAddPackagingCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newLabel.trim()) return;

    const newItem: PackagingCodeMaster = {
      id: `pkg-${Date.now()}`,
      codigo: newCode.trim().toUpperCase(),
      nombreEtiqueta: newLabel.trim(),
      kilosNeto: parseFloat(newKilos) || 5.0,
      descripcion: `${newLabel.trim()} (${newKilos} kg)`
    };

    onUpdatePackagingCodes([...packagingCodes, newItem]);
    setNewCode('');
    setNewLabel('');
    setNewKilos('5.0');
  };

  const handleDeletePackagingCode = (identifier: string) => {
    onUpdatePackagingCodes(packagingCodes.filter(c => (c.id ? c.id !== identifier : c.codigo !== identifier)));
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;

    const newC: WhatsAppContact = {
      id: `cnt-${Date.now()}`,
      nombre: newContactName.trim(),
      empresa: newContactEmpresa.trim() || 'Exportadora',
      cargo: newContactCargo.trim() || 'Coordinador',
      telefono: newContactPhone.trim(),
      notificarAutomatico: true
    };

    onUpdateContacts([...contacts, newC]);
    setNewContactName('');
    setNewContactEmpresa('');
    setNewContactCargo('');
    setNewContactPhone('+569');
  };

  const handleDeleteContact = (id: string) => {
    onUpdateContacts(contacts.filter(c => c.id !== id));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white border border-[#A8B5C4] rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden view-container">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#A8B5C4] flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#004DB3]/10 text-[#004DB3] flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Configuración de Tablas Maestras</h3>
              <p className="text-[11px] text-slate-600">Parámetros reutilizables para automatización de despachos</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-3 flex space-x-2 border-b border-[#A8B5C4] bg-slate-100">
          <button
            onClick={() => setActiveTab('packaging')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'packaging'
                ? 'border-[#004DB3] text-[#004DB3] bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Box className="w-4 h-4" />
            <span>Códigos de Embalaje ({packagingCodes.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('contacts')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition flex items-center gap-2 border-b-2 cursor-pointer ${
              activeTab === 'contacts'
                ? 'border-[#004DB3] text-[#004DB3] bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Contactos WhatsApp ({contacts.length})</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-white">
          {activeTab === 'packaging' ? (
            /* Packaging Codes Manager (Section 13) */
            <div className="space-y-5">
              <form onSubmit={handleAddPackagingCode} className="p-4 bg-slate-50 rounded-xl border border-[#A8B5C4] space-y-3">
                <span className="text-xs font-bold text-slate-900 block uppercase tracking-wider">
                  Agregar Nuevo Código de Embalaje
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">CÓDIGO (EJ: 123)</label>
                    <input
                      type="text"
                      value={newCode}
                      onChange={e => setNewCode(e.target.value)}
                      placeholder="123"
                      className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-slate-900 font-mono text-xs focus:border-[#004DB3] focus:outline-none font-bold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">NOMBRE ETIQUETA</label>
                    <input
                      type="text"
                      value={newLabel}
                      onChange={e => setNewLabel(e.target.value)}
                      placeholder="Caja Cartón 5 kg Genérica"
                      className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">KILOS NETO</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.1"
                        value={newKilos}
                        onChange={e => setNewKilos(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-slate-900 font-mono text-xs focus:border-[#004DB3] focus:outline-none font-bold"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-lg text-xs font-bold shrink-0 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {/* Codes Table */}
              <div className="border border-[#A8B5C4] rounded-xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-mono border-b border-[#A8B5C4]">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Código</th>
                      <th className="px-3 py-2.5 font-bold">Nombre Etiqueta</th>
                      <th className="px-3 py-2.5 text-center font-bold">Peso Neto</th>
                      <th className="px-3 py-2.5 text-right font-bold">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A8B5C4]/50">
                    {packagingCodes.map((c, idx) => {
                      const codeKey = `pkg-row-${c.id || c.codigo || 'item'}-${idx}`;
                      return (
                        <tr key={codeKey} className="hover:bg-slate-50 transition">
                          <td className="px-3 py-2 font-mono font-bold text-[#004DB3]">
                            {c.codigo}
                          </td>
                          <td className="px-3 py-2 text-slate-900 font-medium">
                            {c.nombreEtiqueta}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-slate-800 font-bold">
                            {c.kilosNeto || 5.0} kg
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeletePackagingCode(c.id || c.codigo)}
                              className="p-1 text-slate-400 hover:text-[#C80D26] transition cursor-pointer"
                              title="Eliminar código"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* WhatsApp Contacts Manager (Section 38) */
            <div className="space-y-5">
              <form onSubmit={handleAddContact} className="p-4 bg-slate-50 rounded-xl border border-[#A8B5C4] space-y-3">
                <span className="text-xs font-bold text-slate-900 block uppercase tracking-wider">
                  Registrar Contacto para Notificaciones WhatsApp
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">NOMBRE COMPLETO</label>
                    <input
                      type="text"
                      value={newContactName}
                      onChange={e => setNewContactName(e.target.value)}
                      placeholder="Rodrigo Valenzuela"
                      className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">EMPRESA</label>
                    <input
                      type="text"
                      value={newContactEmpresa}
                      onChange={e => setNewContactEmpresa(e.target.value)}
                      placeholder="Exportadora San Francisco"
                      className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">CARGO</label>
                    <input
                      type="text"
                      value={newContactCargo}
                      onChange={e => setNewContactCargo(e.target.value)}
                      placeholder="Jefe de Embarque"
                      className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-slate-900 text-xs focus:border-[#004DB3] focus:outline-none font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">TELÉFONO (WHATSAPP)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newContactPhone}
                        onChange={e => setNewContactPhone(e.target.value)}
                        placeholder="+56987654321"
                        className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-slate-900 font-mono text-xs focus:border-[#004DB3] focus:outline-none font-bold"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-lg text-xs font-bold shrink-0 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {/* Contacts Table */}
              <div className="border border-[#A8B5C4] rounded-xl overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 uppercase font-mono border-b border-[#A8B5C4]">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Nombre</th>
                      <th className="px-3 py-2.5 font-bold">Empresa / Cargo</th>
                      <th className="px-3 py-2.5 font-bold">Teléfono WhatsApp</th>
                      <th className="px-3 py-2.5 text-right font-bold">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A8B5C4]/50">
                    {contacts.map((c, idx) => {
                      const contactKey = `cnt-row-${c.id || c.nombre || 'item'}-${idx}`;
                      const phone = c.telefono || c.numeroWhatsApp || 'Sin teléfono';
                      return (
                        <tr key={contactKey} className="hover:bg-slate-50 transition">
                          <td className="px-3 py-2 font-bold text-slate-900">
                            {c.nombre}
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            <span className="font-semibold text-slate-900">{c.empresa}</span> <span className="text-slate-500 font-normal">({c.cargo})</span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[#1765D1] font-bold">
                            {phone}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteContact(c.id)}
                              className="p-1 text-slate-400 hover:text-[#C94343] transition cursor-pointer"
                              title="Eliminar contacto"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-[#CBD5E1] bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
