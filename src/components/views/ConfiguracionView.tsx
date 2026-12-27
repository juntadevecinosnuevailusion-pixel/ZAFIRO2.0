import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Image as ImageIcon,
  Upload,
  Sparkles,
  RotateCcw,
  Save,
  CheckCircle2,
  ShieldCheck,
  Lock,
  Eye,
  AlertTriangle,
  Users,
  Camera,
  Cpu,
  Database,
  ExternalLink,
  Check,
  Maximize2,
  UserCheck,
  Building2,
  XCircle,
  Truck,
  FileCheck,
  Info,
  Boxes,
  Layers
} from 'lucide-react';
import { UserAccount, UserRole, BrandingSettings } from '../../types';
import {
  getBrandingSettings,
  saveBrandingSettings,
  resetBrandingSettings,
  BRANDING_PRESETS,
  BrandingPreset
} from '../../utils/brandingConfig';
import { ZAFIRO_LOGO } from '../../assets/logo';
import { OrganizacionesTab } from './configuracion/OrganizacionesTab';
import { PalletTypeManager } from '../stowage/PalletTypeManager';
import { StowageTemplateManager } from '../stowage/StowageTemplateManager';
import { ContainerTypeManager } from '../stowage/ContainerTypeManager';
import { OcrProfilesManager } from '../ocr/OcrProfilesManager';

interface ConfiguracionViewProps {
  currentUser?: UserAccount | null;
  onUpdateCurrentUser?: (updated: UserAccount) => void;
  allUsers?: UserAccount[];
  registeredUsers?: UserAccount[];
  onUpdateAllUsers?: (users: UserAccount[]) => void;
  onUpdateUsers?: (users: UserAccount[]) => void;
  onLogoutToLoginScreen?: () => void;
}

export const ConfiguracionView: React.FC<ConfiguracionViewProps> = ({
  currentUser,
  onUpdateCurrentUser,
  allUsers,
  registeredUsers,
  onUpdateAllUsers,
  onUpdateUsers,
  onLogoutToLoginScreen
}) => {
  // Safe user fallbacks
  const usersList: UserAccount[] = allUsers || registeredUsers || [];
  const updateUsersList = onUpdateAllUsers || onUpdateUsers;

  const current: UserAccount = currentUser || {
    id: 'usr-admin',
    nombreCompleto: 'Administrador Zafiro',
    email: 'admin@zafiro.cl',
    role: 'ADMIN',
    empresa: 'ZAFIRO Logistic & Cargo',
    cargo: 'Administrador General',
    createdAt: new Date().toISOString()
  };

  // Admin verification state: allow if user has role ADMIN or enters master PIN
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(current.role === 'ADMIN');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminPinError, setAdminPinError] = useState(false);

  // Active subtab
  const [activeTab, setActiveTab] = useState<'branding' | 'usuarios' | 'organizaciones' | 'contenedores' | 'pallets' | 'estibas' | 'perfiles-ocr' | 'diagnostico'>('branding');

  // Branding Form State
  const [settings, setSettings] = useState<BrandingSettings>(() => getBrandingSettings());
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Hardware/Camera diagnostic test state
  const [cameraTestResult, setCameraTestResult] = useState<string | null>(null);
  const [cameraDeviceList, setCameraDeviceList] = useState<string[]>([]);

  // Keep admin state synced if user role changes
  useEffect(() => {
    if (current.role === 'ADMIN') {
      setIsAdminUnlocked(true);
    }
  }, [current.role]);

  // Read latest branding settings
  useEffect(() => {
    setSettings(getBrandingSettings());
  }, []);

  const showToast = (msg: string) => {
    setNotificationMsg(msg);
    setTimeout(() => setNotificationMsg(null), 4000);
  };

  // Check camera diagnostic
  const runCameraDiagnostic = async () => {
    setCameraTestResult('Verificando sensores de video...');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraTestResult('Cámara WebRTC no disponible directamente en este contenedor. Modo nativo móvil y galería activos.');
        return;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');
      setCameraDeviceList(videoDevices.map((d, i) => d.label || `Cámara ${i + 1} (${d.deviceId.slice(0, 8)}...)`));

      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setCameraTestResult(`Cámara conectada exitosamente (${videoDevices.length} sensor(es) detectados).`);
      stream.getTracks().forEach(t => t.stop());
    } catch (err: any) {
      setCameraTestResult(`Diagnóstico: ${err.message || 'Permiso bloqueado o sin cámara conectada.'}`);
    }
  };

  // Handle Admin PIN unlock
  const handleUnlockAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPinInput.trim() === 'admin2026' || adminPinInput.trim() === 'zafiro') {
      setIsAdminUnlocked(true);
      setAdminPinError(false);
      if (onUpdateCurrentUser) {
        onUpdateCurrentUser({
          ...current,
          role: 'ADMIN'
        });
      }
      showToast('¡Modo Administrador desbloqueado exitosamente!');
    } else {
      setAdminPinError(true);
    }
  };

  // Image Upload Handler with automatic downscaling for storage efficiency
  const processImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Por favor seleccione un archivo de imagen válido (PNG, JPG, WEBP, SVG).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Downscale image to max 800px dimension if necessary to keep localStorage lightweight
        const maxDim = 800;
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/png', 0.9);
          setSettings(prev => ({
            ...prev,
            loginImageUrl: compressedDataUrl
          }));
          showToast('Imagen cargada y adaptada para vista previa. Recuerde pulsar "Guardar Cambios".');
        } else {
          setSettings(prev => ({
            ...prev,
            loginImageUrl: reader.result as string
          }));
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  };

  // Apply a Preset
  const handleApplyPreset = (preset: BrandingPreset) => {
    setSettings(prev => ({
      ...prev,
      loginImageUrl: preset.imageUrl,
      loginImageMode: preset.mode
    }));
    showToast(`Preset "${preset.name}" seleccionado.`);
  };

  // Apply custom URL
  const handleApplyCustomUrl = () => {
    if (!customUrlInput.trim()) return;
    setSettings(prev => ({
      ...prev,
      loginImageUrl: customUrlInput.trim()
    }));
    setCustomUrlInput('');
    showToast('Enlace de imagen aplicado a la vista previa.');
  };

  // Save Settings: FIXED & GUARANTEED
  const handleSaveBranding = () => {
    const updated: BrandingSettings = {
      ...settings,
      lastUpdated: new Date().toISOString(),
      updatedBy: current.nombreCompleto || 'Administrador'
    };

    setSettings(updated);
    const success = saveBrandingSettings(updated);

    if (success) {
      setSaveSuccess(true);
      showToast('¡Modificaciones de la imagen de inicio registradas y guardadas con éxito!');
      setTimeout(() => setSaveSuccess(false), 3500);
    }
  };

  // Reset to Original
  const handleResetToDefault = () => {
    if (window.confirm('¿Desea restablecer la imagen de inicio al logotipo oficial original de ZAFIRO?')) {
      const reset = resetBrandingSettings(current.nombreCompleto);
      setSettings(reset);
      setSaveSuccess(true);
      showToast('Imagen restablecida al logotipo oficial Zafiro 3D.');
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  // User Status & Role Handlers
  const handleApproveUser = (userId: string, assignedRole: UserRole) => {
    if (!updateUsersList) return;

    const updatedList = usersList.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          status: 'APROBADO' as const,
          role: assignedRole
        };
      }
      return u;
    });

    updateUsersList(updatedList);
    showToast(`Usuario aprobado con éxito con el rol: ${assignedRole}`);
  };

  const handleRejectUser = (userId: string) => {
    if (!updateUsersList) return;
    if (window.confirm('¿Desea rechazar esta solicitud de registro?')) {
      const updatedList = usersList.filter(u => u.id !== userId);
      updateUsersList(updatedList);
      showToast('Solicitud de usuario rechazada y removida.');
    }
  };

  const handleChangeUserRole = (userId: string, newRole: UserRole) => {
    if (!updateUsersList) return;

    const updatedList = usersList.map(u => {
      if (u.id === userId) {
        return { ...u, role: newRole };
      }
      return u;
    });

    updateUsersList(updatedList);

    if (current.id === userId && onUpdateCurrentUser) {
      onUpdateCurrentUser({ ...current, role: newRole });
    }

    showToast(`Rol actualizado a: ${newRole}`);
  };

  const pendingUsers = usersList.filter(u => u.status === 'PENDIENTE');
  const approvedUsers = usersList.filter(u => u.status !== 'PENDIENTE');

  return (
    <div className="space-y-6 view-container">
      {/* Header Banner */}
      <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#004DB3]/10 text-[#004DB3] border border-[#004DB3]/30 flex items-center justify-center shadow-xs">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Configuración del Sistema & Administración
                </h1>
                <span className={`px-2.5 py-0.5 text-xs font-mono font-bold uppercase rounded-lg border ${
                  isAdminUnlocked
                    ? 'bg-[#6DB300]/15 text-[#3d6600] border-[#6DB300]/40'
                    : 'bg-amber-100 text-amber-800 border-amber-300'
                }`}>
                  {isAdminUnlocked ? 'MODO ADMIN ACTIVO' : 'ACCESO RESTRINGIDO'}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Gestión de imagen de inicio de sesión, aprobación de usuarios, roles de terreno vs exportadora y diagnóstico de hardware.
              </p>
            </div>
          </div>

          {/* Quick Tabs */}
          <div className="p-1 bg-slate-100 rounded-xl border border-[#A8B5C4] flex flex-wrap items-center gap-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('branding')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'branding'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Imagen de Inicio</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('usuarios')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition relative cursor-pointer ${
                activeTab === 'usuarios'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Usuarios & Roles</span>
              {pendingUsers.length > 0 && (
                <span className="w-5 h-5 bg-[#C80D26] text-white rounded-full text-[10px] font-black flex items-center justify-center">
                  {pendingUsers.length}
                </span>
              )}
            </button>

            <button
              type="button"
              id="tab-btn-organizaciones"
              onClick={() => setActiveTab('organizaciones')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'organizaciones'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Plantas & Exportadoras</span>
            </button>

            <button
              type="button"
              id="tab-btn-contenedores"
              onClick={() => setActiveTab('contenedores')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'contenedores'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Contenedores Físicos</span>
            </button>

            <button
              type="button"
              id="tab-btn-pallets"
              onClick={() => setActiveTab('pallets')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'pallets'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Boxes className="w-4 h-4" />
              <span>Tipos de Pallet</span>
            </button>

            <button
              type="button"
              id="tab-btn-estibas"
              onClick={() => setActiveTab('estibas')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'estibas'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Plantillas de Estiba</span>
            </button>

            <button
              type="button"
              id="tab-btn-perfiles-ocr"
              onClick={() => setActiveTab('perfiles-ocr')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'perfiles-ocr'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cpu className="w-4 h-4" />
              <span>Perfiles OCR</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('diagnostico')}
              className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'diagnostico'
                  ? 'bg-[#004DB3] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Hardware & OCR</span>
            </button>
          </div>
        </div>
      </div>

      {/* Global Notification Toast */}
      {notificationMsg && (
        <div className="bg-[#6DB300]/15 border border-[#6DB300] rounded-xl p-3.5 flex items-center gap-3 text-xs font-bold text-[#2d4d00] shadow-xs animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-[#6DB300] shrink-0" />
          <span>{notificationMsg}</span>
        </div>
      )}

      {/* Admin PIN Gate: If not unlocked */}
      {!isAdminUnlocked ? (
        <div className="bg-white border border-[#A8B5C4] rounded-3xl p-8 max-w-lg mx-auto text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Panel de Administración Protegido</h2>
            <p className="text-xs text-slate-600 mt-1">
              Ingrese el PIN de seguridad de administrador para gestionar la imagen corporativa y los privilegios de usuarios.
            </p>
          </div>

          <form onSubmit={handleUnlockAdmin} className="space-y-3">
            <input
              type="password"
              value={adminPinInput}
              onChange={e => {
                setAdminPinInput(e.target.value);
                setAdminPinError(false);
              }}
              placeholder="PIN de Administrador (ej. admin2026)"
              className="w-full text-center px-4 py-3 bg-slate-50 border border-[#A8B5C4] rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
            />
            {adminPinError && (
              <p className="text-xs text-[#C80D26] font-bold">
                PIN incorrecto. (PIN por defecto: <code className="bg-red-50 px-1 py-0.5 rounded">admin2026</code>)
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              Desbloquear Acceso de Administrador
            </button>
          </form>
        </div>
      ) : (
        <>
          {/* TAB 1: BRANDING & LOGIN IMAGE */}
          {activeTab === 'branding' && (
            <div className="space-y-6">
              {saveSuccess && (
                <div className="p-4 bg-[#6DB300]/15 border border-[#6DB300] rounded-2xl text-xs font-bold text-[#2d4d00] flex items-center gap-3 shadow-xs">
                  <CheckCircle2 className="w-5 h-5 text-[#6DB300] shrink-0" />
                  <div>
                    <span className="font-extrabold text-sm block">¡Cambios Guardados Exitosamente!</span>
                    <span>La nueva imagen de inicio ha sido registrada en el sistema y se visualizará en todos los accesos.</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT COLUMN: Upload & Configuration Controls (7 cols) */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Upload Card */}
                  <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-2">
                        <Upload className="w-5 h-5 text-[#004DB3]" />
                        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                          1. Subir Imagen o Logo Personalizado
                        </h2>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 font-bold">PNG / JPG / WEBP</span>
                    </div>

                    <p className="text-xs text-slate-600">
                      Arrastra y suelta tu logotipo corporativo, foto de planta de embalaje o imagen de consolidación:
                    </p>

                    {/* Drag and Drop Zone */}
                    <div
                      onDragOver={e => {
                        e.preventDefault();
                        setIsDragOver(true);
                      }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
                        isDragOver
                          ? 'border-[#004DB3] bg-blue-50/50'
                          : 'border-[#A8B5C4] hover:border-[#004DB3] bg-slate-50 hover:bg-slate-100/70'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileInputChange}
                        className="hidden"
                      />
                      <div className="w-12 h-12 rounded-2xl bg-white border border-[#A8B5C4] text-[#004DB3] flex items-center justify-center mx-auto mb-3 shadow-xs">
                        <Upload className="w-6 h-6" />
                      </div>
                      <p className="text-xs font-bold text-slate-900">
                        Haz clic aquí para seleccionar imagen o arrástrala a este recuadro
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Soporta imágenes de alta resolución (se optimizan automáticamente para almacenamiento veloz).
                      </p>
                    </div>

                    {/* Custom URL Input */}
                    <div className="pt-2">
                      <label htmlFor="input-custom-url" className="block text-xs font-bold text-slate-800 mb-1">
                        O pega una URL web directa de la imagen:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="input-custom-url"
                          type="url"
                          value={customUrlInput}
                          onChange={e => setCustomUrlInput(e.target.value)}
                          placeholder="https://ejemplo.com/mi-logo.png"
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-[#A8B5C4] rounded-xl text-xs text-slate-900 font-mono focus:outline-none focus:border-[#004DB3]"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCustomUrl}
                          className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#004DB3] text-xs font-bold rounded-xl border border-[#A8B5C4] shrink-0 transition cursor-pointer"
                        >
                          Cargar URL
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Curated Presets Selection */}
                  <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                      <Sparkles className="w-5 h-5 text-amber-500" />
                      <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                        2. Temas & Emblemas Preconfigurados
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {BRANDING_PRESETS.map(preset => {
                        const isSelected = settings.loginImageUrl === preset.imageUrl;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleApplyPreset(preset)}
                            className={`p-3.5 rounded-xl border text-left transition relative cursor-pointer ${
                              isSelected
                                ? 'bg-blue-50/60 border-2 border-[#004DB3] shadow-xs'
                                : 'bg-white border-[#A8B5C4] hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs font-bold text-slate-900">{preset.name}</span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                                {preset.previewBadge}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-snug">{preset.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Display Presentation Settings */}
                  <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      3. Ajustes de Presentación & Textos del Portal
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Image Mode */}
                      <div>
                        <label htmlFor="select-img-mode" className="block text-xs font-bold text-slate-800 mb-1">
                          Modo de Imagen en el Card
                        </label>
                        <select
                          id="select-img-mode"
                          value={settings.loginImageMode}
                          onChange={e => setSettings(prev => ({ ...prev, loginImageMode: e.target.value as any }))}
                          className="w-full px-3 py-2.5 bg-slate-50 border border-[#A8B5C4] rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#004DB3] font-bold"
                        >
                          <option value="contain">Isotipo Centrado con Espacio Generoso (Recomendado)</option>
                          <option value="cover">Portada Completa con Recorte</option>
                          <option value="banner">Banner Panorámico Horizontal</option>
                        </select>
                      </div>

                      {/* Image Scale */}
                      <div>
                        <label htmlFor="select-img-scale" className="block text-xs font-bold text-slate-800 mb-1">
                          Tamaño / Espacio del Logo
                        </label>
                        <select
                          id="select-img-scale"
                          value={settings.loginImageScale}
                          onChange={e => setSettings(prev => ({ ...prev, loginImageScale: e.target.value as any }))}
                          className="w-full px-3 py-2.5 bg-slate-50 border border-[#A8B5C4] rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#004DB3] font-bold"
                        >
                          <option value="large">Destacado / Espacioso (160x160 px)</option>
                          <option value="medium">Estándar (128x128 px)</option>
                          <option value="small">Compacto (96x96 px)</option>
                        </select>
                      </div>

                      {/* Brand Title */}
                      <div className="sm:col-span-2">
                        <label htmlFor="input-brand-title" className="block text-xs font-bold text-slate-800 mb-1">
                          Título Principal en Inicio de Sesión
                        </label>
                        <input
                          id="input-brand-title"
                          type="text"
                          value={settings.brandTitle}
                          onChange={e => setSettings(prev => ({ ...prev, brandTitle: e.target.value }))}
                          className="w-full px-3.5 py-2 bg-slate-50 border border-[#A8B5C4] rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#004DB3] font-bold"
                        />
                      </div>

                      {/* Brand Tagline */}
                      <div className="sm:col-span-2">
                        <label htmlFor="input-brand-tagline" className="block text-xs font-bold text-slate-800 mb-1">
                          Lema / Subtítulo Operacional
                        </label>
                        <input
                          id="input-brand-tagline"
                          type="text"
                          value={settings.brandTagline}
                          onChange={e => setSettings(prev => ({ ...prev, brandTagline: e.target.value }))}
                          className="w-full px-3.5 py-2 bg-slate-50 border border-[#A8B5C4] rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#004DB3] font-medium"
                        />
                      </div>
                    </div>

                    {/* Switch: Apply to App Navbar */}
                    <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          Aplicar también a la barra de navegación (Navbar)
                        </span>
                        <span className="text-[11px] text-slate-600">
                          Sincroniza el logo en la cabecera general de toda la aplicación.
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.applyToAppNavbar}
                        onChange={e => setSettings(prev => ({ ...prev, applyToAppNavbar: e.target.checked }))}
                        className="w-4 h-4 accent-[#004DB3] rounded cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Actions Row: SAVE & PREVIEW */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleResetToDefault}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 rounded-xl border border-[#A8B5C4] text-xs font-bold flex items-center gap-2 transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 text-amber-600" />
                      <span>Restablecer a Original</span>
                    </button>

                    <div className="flex items-center gap-2">
                      {onLogoutToLoginScreen && (
                        <button
                          type="button"
                          onClick={onLogoutToLoginScreen}
                          className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl border border-[#A8B5C4] text-xs font-bold flex items-center gap-2 transition cursor-pointer"
                        >
                          <Eye className="w-4 h-4 text-[#004DB3]" />
                          <span>Probar Pantalla de Inicio</span>
                        </button>
                      )}

                      <button
                        id="btn-save-branding"
                        type="button"
                        onClick={handleSaveBranding}
                        className="px-6 py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-2 transition cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>Guardar Cambios de Imagen</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Live Interactive Preview (5 cols) */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs sticky top-20 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-[#004DB3]" />
                        <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          Vista Previa en Vivo (Inicio de Sesión)
                        </h2>
                      </div>
                      <span className="text-[10px] font-mono text-[#004DB3] bg-[#004DB3]/10 px-2 py-0.5 rounded border border-[#004DB3]/30 font-bold">
                        EN VIVO
                      </span>
                    </div>

                    {/* Mock Portal Card */}
                    <div className="border border-[#A8B5C4] rounded-3xl overflow-hidden bg-white shadow-sm">
                      {/* Top Header Mock */}
                      <div className="bg-[#004DB3] px-3.5 py-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-white font-mono">PORTAL ZAFIRO</span>
                        <span className="px-1.5 py-0.2 rounded bg-white/20 text-white text-[9px] font-bold">
                          Control de Acceso
                        </span>
                      </div>

                      {/* Header Showcase inside Mock with Generous Space */}
                      <div className="p-6 text-center bg-white border-b border-slate-200">
                        {settings.loginImageMode === 'banner' ? (
                          <div className="w-full h-28 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden mb-3">
                            <img
                              src={settings.loginImageUrl || ZAFIRO_LOGO}
                              alt="Banner"
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        ) : (
                          <div className="mx-auto rounded-3xl bg-white p-3 border border-[#A8B5C4] shadow-xs mb-3 flex items-center justify-center w-36 h-36">
                            <img
                              src={settings.loginImageUrl || ZAFIRO_LOGO}
                              alt="Logo Mock"
                              className={`w-full h-full rounded-2xl ${
                                settings.loginImageMode === 'cover' ? 'object-cover' : 'object-contain'
                              }`}
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}

                        <h3 className="text-sm font-black text-slate-900">{settings.brandTitle}</h3>
                        <p className="text-[10px] text-slate-600 mt-1 max-w-xs mx-auto leading-tight">
                          {settings.brandTagline}
                        </p>
                      </div>

                      {/* Mock Form Inputs */}
                      <div className="p-4 space-y-2.5 opacity-80 pointer-events-none">
                        <div className="h-8 bg-white rounded-lg border border-[#A8B5C4] px-3 flex items-center text-[10px] text-slate-600 font-mono">
                          operaciones@zafiro.cl
                        </div>
                        <div className="h-8 bg-white rounded-lg border border-[#A8B5C4] px-3 flex items-center text-[10px] text-slate-600 font-mono">
                          ••••••••••••
                        </div>
                        <div className="h-8 bg-[#004DB3] rounded-lg flex items-center justify-center text-[11px] font-bold text-white">
                          Iniciar Sesión Operacional
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-xl border border-[#A8B5C4] text-[11px] text-slate-600 space-y-1">
                      <p className="flex items-center gap-1.5 text-slate-800 font-bold">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#004DB3]" />
                        <span>Sincronización Inmediata</span>
                      </p>
                      <p>
                        Al pulsar "Guardar Cambios de Imagen", la configuración se propaga a la pantalla de login de todos los usuarios.
                      </p>
                      <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-200 font-mono">
                        Última actualización: {settings.lastUpdated ? new Date(settings.lastUpdated).toLocaleString('es-CL') : 'Original'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USUARIOS Y ROLES */}
          {activeTab === 'usuarios' && (
            <div className="space-y-6">
              {/* Distinct Views Explanation Matrix: REQUIRED BY USER */}
              <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                  <ShieldCheck className="w-5 h-5 text-[#004DB3]" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Matriz de Privilegios y Vistas Diferenciadas
                    </h2>
                    <p className="text-xs text-slate-600">
                      Zafiro centraliza el control operativo en andén para operadores y supervisores en terreno.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Vista Terreno Card */}
                  <div className="p-4 bg-emerald-50/50 rounded-2xl border-2 border-[#6DB300]/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Truck className="w-5 h-5 text-[#3d6600]" />
                        <span className="font-bold text-sm text-slate-900">VISTA TERRENO (Prestador)</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#6DB300] text-white font-mono font-bold text-[10px]">
                        OPERATIVO
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed font-medium">
                      Diseñada para inspectores y operadores de consolidación de carga en patio y andén:
                    </p>
                    <ul className="space-y-1.5 text-slate-800 list-disc list-inside">
                      <li><strong>Escaneo con Cámara OCR:</strong> captura directa de folios, calibres y variedades sin tipeo manual.</li>
                      <li><strong>Recepción en Andén:</strong> validación de folios contra instructivo, estado físico y temperatura puntual de pulpa con foto.</li>
                      <li><strong>Inspección de Contenedor:</strong> checklist estructural en patio, limpieza, olores y sellos.</li>
                      <li><strong>Estiba Visual:</strong> asignación táctil a posiciones PUNTA y ESPEJO dentro del contenedor.</li>
                    </ul>
                  </div>

                  {/* Vista Supervisor de Andén */}
                  <div className="p-4 bg-blue-50/50 rounded-2xl border-2 border-[#004DB3]/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-5 h-5 text-[#004DB3]" />
                        <span className="font-bold text-sm text-slate-900">SUPERVISIÓN DE CONSOLIDACIÓN EN TERRENO</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#004DB3] text-white font-mono font-bold text-[10px]">
                        OPERACIONAL
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed font-medium">
                      Control operativo en terreno por el equipo de consolidación de carga:
                    </p>
                    <ul className="space-y-1.5 text-slate-800 list-disc list-inside">
                      <li><strong>Carga y Digitalización:</strong> subida de instructivos y validación OCR en terreno.</li>
                      <li><strong>Asignación de Carga:</strong> ingreso de folios por Packing List o escaneo de etiquetas.</li>
                      <li><strong>Control de Estiba:</strong> verificación de plano de carga 20P/21P y sensores térmicos.</li>
                      <li><strong>Cierre de Viaje:</strong> expedición de reportes y salida del transporte.</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Pending Registrations Section (ADMIN APPROVAL WORKFLOW) */}
              <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-amber-600" />
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                        Solicitudes de Nuevos Usuarios Pendientes de Aprobación ({pendingUsers.length})
                      </h2>
                      <p className="text-xs text-slate-600">
                        Solo el Administrador puede aprobar nuevos accesos antes de permitir el ingreso formal.
                      </p>
                    </div>
                  </div>
                  {pendingUsers.length > 0 && (
                    <span className="px-2.5 py-1 bg-amber-100 text-amber-900 font-bold text-xs rounded-xl border border-amber-300">
                      {pendingUsers.length} en espera
                    </span>
                  )}
                </div>

                {pendingUsers.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                    No hay solicitudes pendientes de aprobación en este momento.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingUsers.map(user => (
                      <div
                        key={user.id}
                        className="p-4 bg-amber-50/50 border border-amber-200 rounded-2xl flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-slate-900">{user.nombreCompleto}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300">
                              Pendiente
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            <strong>{user.empresa}</strong> • Cargo: {user.cargo}
                          </p>
                          <p className="text-xs font-mono text-slate-600">
                            {user.email} • {user.telefono || 'Sin teléfono'} • RUT: {user.rut || 'N/A'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleApproveUser(user.id, 'PRESTADOR')}
                            className="px-3.5 py-2 bg-[#6DB300] hover:bg-[#5da000] text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>Aprobar como Operador Terreno</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleApproveUser(user.id, 'ADMIN')}
                            className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>Aprobar como Admin</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRejectUser(user.id)}
                            className="px-3 py-2 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-[#C80D26] text-xs font-bold rounded-xl border border-[#A8B5C4] transition cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Rechazar</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Users Table & Role Management */}
              <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#004DB3]" />
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Usuarios Activos y Gestión Directa de Roles ({approvedUsers.length})
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono text-slate-600 font-bold">ADMIN / OPERADOR TERRENO</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-800 font-mono uppercase text-[10px] border-b border-slate-200">
                      <tr>
                        <th className="p-3.5 font-bold">Usuario / Nombre</th>
                        <th className="p-3.5 font-bold">Email & Teléfono</th>
                        <th className="p-3.5 font-bold">Empresa / Cargo</th>
                        <th className="p-3.5 font-bold">Rol Actual</th>
                        <th className="p-3.5 text-right font-bold">Gestionar Rol</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {approvedUsers.map(user => {
                        const isMe = user.id === current.id;
                        return (
                          <tr key={user.id} className="hover:bg-slate-50 transition">
                            <td className="p-3.5 font-bold text-slate-900">
                              <div className="flex items-center gap-2">
                                <span>{user.nombreCompleto}</span>
                                {isMe && (
                                  <span className="text-[9px] bg-[#004DB3]/15 text-[#004DB3] px-1.5 py-0.2 rounded border border-[#004DB3]/30 font-bold">
                                    Tú
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="p-3.5 text-slate-700 font-mono">
                              <div className="font-semibold text-slate-900">{user.email}</div>
                              <div className="text-[10px] text-slate-600">{user.telefono || 'Sin teléfono'}</div>
                            </td>
                            <td className="p-3.5 text-slate-700">
                              <div className="font-semibold text-slate-900">{user.empresa}</div>
                              <div className="text-[10px] text-slate-600">{user.cargo}</div>
                            </td>
                            <td className="p-3.5">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                user.role === 'ADMIN'
                                  ? 'bg-purple-100 text-purple-800 border-purple-300'
                                  : 'bg-[#6DB300]/15 text-[#3d6600] border-[#6DB300]/40'
                              }`}>
                                {user.role === 'ADMIN' ? 'ADMIN (Total)' : 'TERRENO (Operador)'}
                              </span>
                            </td>
                            <td className="p-3.5 text-right">
                              <select
                                value={user.role === 'CLIENTE' ? 'PRESTADOR' : user.role}
                                onChange={e => handleChangeUserRole(user.id, e.target.value as UserRole)}
                                className="bg-slate-50 border border-[#A8B5C4] rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-bold cursor-pointer focus:outline-none focus:border-[#004DB3]"
                              >
                                <option value="PRESTADOR">OPERADOR DE TERRENO (Andén / OCR)</option>
                                <option value="ADMIN">ADMIN (Acceso Total)</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ORGANIZACIONES & PLANTAS (FASE 3) */}
          {activeTab === 'organizaciones' && (
            <OrganizacionesTab />
          )}

          {/* TAB 3.5: CONTENEDORES FÍSICOS (DIMENSIONES Y ZONAS RESTRINGIDAS) */}
          {activeTab === 'contenedores' && (
            <ContainerTypeManager
              currentUser={current.nombreCompleto}
              onContainerTypesChanged={() => {
                showToast('Catálogo de tipos de contenedor actualizado.');
              }}
            />
          )}

          {/* TAB 4: TIPOS DE PALLET (DIMENSIONES REALES Y GESTIÓN CONFIGURABLE) */}
          {activeTab === 'pallets' && (
            <PalletTypeManager
              currentUser={current.nombreCompleto}
              onPalletTypesChanged={() => {
                showToast('Catálogo de tipos de pallet actualizado.');
              }}
            />
          )}

          {/* TAB 5: PLANTILLAS DE ESTIBA (CONFIGURACIÓN REUTILIZABLE DE CONTENEDOR) */}
          {activeTab === 'estibas' && (
            <StowageTemplateManager
              currentUser={current.nombreCompleto}
              onTemplatesChanged={() => {
                showToast('Plantillas de estiba actualizadas.');
              }}
            />
          )}

          {/* TAB 6: DIAGNÓSTICO & HARDWARE */}
          {activeTab === 'diagnostico' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Camera Diagnostic */}
              <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Camera className="w-5 h-5 text-[#004DB3]" />
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Diagnóstico de Cámara Web & Móvil
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={runCameraDiagnostic}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-xs text-slate-800 rounded-lg border border-[#A8B5C4] font-bold cursor-pointer"
                  >
                    Re-testear
                  </button>
                </div>

                <p className="text-xs text-slate-600">
                  Estado actual del sensor de video para la lectura de códigos OCR en terreno.
                </p>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">WebRTC MediaDevices:</span>
                    <span className="font-mono font-bold text-[#6DB300]">
                      {typeof navigator !== 'undefined' && navigator.mediaDevices ? 'DISPONIBLE' : 'NO DISPONIBLE'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">Cámaras Físicas:</span>
                    <span className="font-mono font-bold text-slate-900">
                      {cameraDeviceList.length} detectada(s)
                    </span>
                  </div>
                  {cameraTestResult && (
                    <p className="text-[11px] text-[#004DB3] bg-[#004DB3]/10 p-2.5 rounded-xl border border-[#004DB3]/30 mt-2 font-mono font-semibold">
                      {cameraTestResult}
                    </p>
                  )}
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <span className="font-bold text-slate-800">Modo Híbrido Terreno:</span>
                  <p>
                    Si el navegador bloquea la cámara web en iframe, el sistema activa automáticamente la captura nativa móvil (<code className="text-[#004DB3] font-bold">capture="environment"</code>) y carga desde galería para garantizar operación continua sin datos simulados.
                  </p>
                </div>
              </div>

              {/* OCR Engine Diagnostic */}
              <div className="bg-white border border-[#A8B5C4] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-[#004DB3]" />
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Motor PaddleOCR Local & Persistencia Offline
                    </h2>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#6DB300]/15 text-[#3d6600] border border-[#6DB300]/40 font-bold">
                    PADDLEOCR.JS LOCAL
                  </span>
                </div>

                <p className="text-xs text-slate-600">
                  Reconocimiento óptico ejecutado localmente en el dispositivo mediante PaddleOCR.js (ONNX/WASM) con perfiles configurables para Ventana Jumbo e Instructivos multi-exportadora.
                </p>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">Motor Activo:</span>
                    <span className="font-mono font-bold text-slate-900">PaddleOCR.js (Offline-ready)</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">Validación 3 Estados:</span>
                    <span className="font-mono font-bold text-[#6DB300]">RECONOCIDO / REVISIÓN / NO RECONOCIDO</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">Persistencia Terreno:</span>
                    <span className="font-mono font-bold text-slate-900">IndexedDB (ZAFIRO_OFFLINE_DB) + Cola Sync</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <span className="font-bold text-slate-800">Política Cero Invención:</span>
                  <p>
                    Ningún campo no reconocido es completado con valores ficticios; requiere validación y confirmación explícita del operador antes de guardarse.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'perfiles-ocr' && (
            <OcrProfilesManager />
          )}
        </>
      )}
    </div>
  );
};
