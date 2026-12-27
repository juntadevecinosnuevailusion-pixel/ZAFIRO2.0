import React, { useState } from 'react';
import {
  X,
  User,
  Mail,
  Building2,
  Briefcase,
  Phone,
  Shield,
  Calendar,
  LogOut,
  Save,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { UserAccount } from '../../types';
import { ZAFIRO_LOGO } from '../../assets/logo';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount;
  onUpdateUser: (updated: UserAccount) => void;
  onLogout: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUpdateUser,
  onLogout
}) => {
  const [nombreCompleto, setNombreCompleto] = useState(currentUser.nombreCompleto);
  const [telefono, setTelefono] = useState(currentUser.telefono || '');
  const [empresa, setEmpresa] = useState(currentUser.empresa);
  const [cargo, setCargo] = useState(currentUser.cargo);
  const [password, setPassword] = useState(currentUser.password || '');
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: UserAccount = {
      ...currentUser,
      nombreCompleto,
      telefono,
      empresa,
      cargo,
      password: password || currentUser.password
    };
    onUpdateUser(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white border border-[#A8B5C4] p-0.5 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
              <img
                src={ZAFIRO_LOGO}
                alt="ZAFIRO"
                className="w-full h-full object-contain rounded-xl"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Perfil de Usuario • ZAFIRO</h2>
              <p className="text-xs text-slate-600">{currentUser.email}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-200 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4 bg-white overflow-y-auto flex-1">
          {savedSuccess && (
            <div className="p-3 bg-[#6DB300]/15 border border-[#6DB300]/40 text-[#3d6600] text-xs rounded-xl flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-[#6DB300]" />
              <span>Perfil actualizado correctamente.</span>
            </div>
          )}

          {/* Role Pill & Metadata */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-[#A8B5C4] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#004DB3]" />
              <span className="text-xs text-slate-800 font-bold">Rol Asignado:</span>
            </div>
            <span className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${
              currentUser.role === 'ADMIN'
                ? 'bg-purple-100 text-purple-800 border-purple-300'
                : 'bg-[#6DB300]/15 text-[#3d6600] border-[#6DB300]/40'
            }`}>
              {currentUser.role === 'ADMIN' ? 'Administrador General' : 'Operador de Terreno / Andén'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nombre Completo</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#004DB3] absolute left-3 top-3" />
                <input
                  type="text"
                  value={nombreCompleto}
                  onChange={e => setNombreCompleto(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#004DB3] font-bold"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Teléfono / WhatsApp</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#004DB3] absolute left-3 top-3" />
                <input
                  type="text"
                  value={telefono}
                  onChange={e => setTelefono(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#004DB3] font-bold"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Empresa</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#004DB3] absolute left-3 top-3" />
                <input
                  type="text"
                  value={empresa}
                  onChange={e => setEmpresa(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#004DB3] font-medium"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Cargo</label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-[#004DB3] absolute left-3 top-3" />
                <input
                  type="text"
                  value={cargo}
                  onChange={e => setCargo(e.target.value)}
                  className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#004DB3] font-medium"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Actualizar Contraseña</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#004DB3] absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Nueva contraseña"
                className="w-full bg-slate-50 border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#004DB3] font-medium"
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <button
              type="button"
              id="btn-profile-logout"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="h-10 px-4 bg-red-50 hover:bg-red-100 text-[#C80D26] border border-red-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#C80D26]" />
              <span>Cerrar Sesión</span>
            </button>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-[#E2E8F0] rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center"
              >
                Cancelar
              </button>
              <button
                type="submit"
                id="btn-profile-save"
                className="h-10 px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Guardar</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
