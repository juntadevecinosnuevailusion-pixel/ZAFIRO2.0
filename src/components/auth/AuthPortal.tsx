import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  LogIn,
  Building2,
  UserCheck,
  Lock,
  Mail,
  User,
  Phone,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Eye,
  EyeOff,
  Truck,
  ArrowRight,
  Clock,
  Check
} from 'lucide-react';
import { UserAccount, UserRole, BrandingSettings } from '../../types';
import { ZAFIRO_LOGO } from '../../assets/logo';
import { getBrandingSettings } from '../../utils/brandingConfig';
import { setMemoryAccessToken } from '../../utils/authFetch';

interface AuthPortalProps {
  onLogin: (user: UserAccount) => void;
  registeredUsers: UserAccount[];
  onRegisterUser: (newUser: UserAccount) => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  onLogin,
  registeredUsers,
  onRegisterUser
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [branding, setBranding] = useState<BrandingSettings>(() => getBrandingSettings());

  // Listen for real-time branding updates from admin changes
  useEffect(() => {
    const handleBrandingChange = (e: any) => {
      if (e.detail) {
        setBranding(e.detail);
      } else {
        setBranding(getBrandingSettings());
      }
    };
    window.addEventListener('zafiro_branding_changed', handleBrandingChange);
    return () => {
      window.removeEventListener('zafiro_branding_changed', handleBrandingChange);
    };
  }, []);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [rut, setRut] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [cargo, setCargo] = useState('');
  const [role, setRole] = useState<UserRole>('PRESTADOR');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  // Success registered notice modal state
  const [registeredPendingNotice, setRegisteredPendingNotice] = useState<UserAccount | null>(null);

  // Filter test users for quick access
  const testUsers = registeredUsers.filter(u => u.status !== 'PENDIENTE' || u.id === 'usr-admin').slice(0, 3);

  // Handle User Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const identifier = loginIdentifier.trim();
    if (!identifier || !loginPassword) {
      setLoginError('Por favor ingrese su correo o RUT y contraseña.');
      return;
    }

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password: loginPassword })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        if (response.status === 403) {
          setLoginError('Tu cuenta espera aprobación por el Administrador.');
        } else {
          setLoginError(data.error || 'Credenciales inválidas o error de acceso.');
        }
        return;
      }

      setMemoryAccessToken(data.token);
      onLogin({
        ...data.user,
        lastLogin: new Date().toISOString()
      });
    } catch (err: any) {
      setLoginError('Error de conexión con el servidor de autenticación.');
    }
  };

  // Handle Quick Demo Login for instant testing
  const handleQuickDemoLogin = async (demoUser: UserAccount) => {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: demoUser.email, password: demoUser.email.includes('admin') ? 'ZafiroSecureAdminPassword2026!' : 'ZafiroSecureOperationsPassword2026!' })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setMemoryAccessToken(data.token);
        onLogin({ ...data.user, lastLogin: new Date().toISOString() });
        return;
      }
    } catch {}

    onLogin({
      ...demoUser,
      lastLogin: new Date().toISOString()
    });
  };

  // Handle User Registration
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError(null);

    // Validation
    if (!nombreCompleto.trim()) {
      setRegisterError('Ingrese su nombre y apellido completo.');
      return;
    }
    if (!email.trim() || !email.includes('@') || !email.includes('.')) {
      setRegisterError('Ingrese un correo electrónico válido.');
      return;
    }
    if (!empresa.trim()) {
      setRegisterError('Ingrese el frigorífico, planta o empresa operativa.');
      return;
    }
    if (!cargo.trim()) {
      setRegisterError('Especifique su cargo o función operativa.');
      return;
    }
    if (password.length < 6) {
      setRegisterError('La contraseña debe tener un mínimo de 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setRegisterError('Las contraseñas no coinciden. Verifíquelas.');
      return;
    }
    if (!termsAccepted) {
      setRegisterError('Debe confirmar la aceptación del protocolo de registro y trazabilidad.');
      return;
    }

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombreCompleto: nombreCompleto.trim(),
          email: email.trim().toLowerCase(),
          rut: rut.trim() || undefined,
          telefono: telefono.trim() || undefined,
          empresa: empresa.trim(),
          cargo: cargo.trim(),
          role,
          password
        })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setRegisterError(data.error || 'Error al registrar usuario en el servidor.');
        return;
      }

      const newUser: UserAccount = {
        id: `usr-${Date.now()}`,
        nombreCompleto: nombreCompleto.trim(),
        email: email.trim().toLowerCase(),
        rut: rut.trim() || undefined,
        telefono: telefono.trim() || undefined,
        empresa: empresa.trim(),
        role: role,
        cargo: cargo.trim(),
        status: 'PENDIENTE',
        createdAt: new Date().toISOString()
      };

      onRegisterUser(newUser);
      setRegisteredPendingNotice(newUser);
    } catch (err: any) {
      setRegisterError('Error de conexión al registrar usuario.');
    }
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] text-slate-900 flex flex-col justify-between selection:bg-[#004DB3] selection:text-white">
      {/* Main card container: Centrado en pantalla con protagonismo absoluto en el logo visual masivo */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div
          id="auth-central-card"
          className="w-full max-w-lg bg-white border border-[#A8B5C4] rounded-3xl shadow-sm overflow-hidden"
        >
          {/* Exhibición Visual Pura: Logo Masivo Maximizado y Centrado sin textos ni bordes visibles */}
          <div className="pt-8 sm:pt-10 pb-3 px-6 flex items-center justify-center">
            <img
              src={branding.loginImageUrl || ZAFIRO_LOGO}
              alt="ZAFIRO Logistic & Cargo"
              className="w-[220px] h-[220px] sm:w-[260px] sm:h-[260px] max-w-full object-contain select-none transition-transform hover:scale-[1.01]"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Form Content: Ubicado inmediatamente debajo de la imagen maximizada */}
          <div className="px-6 sm:px-8 pb-8 pt-2 space-y-4">
            {/* LOGIN TAB */}
            {activeTab === 'login' && (
              <>
                {/* Login Form: Card Blanca con Sombra Suave */}
                <form
                  id="login-form-card"
                  onSubmit={handleLoginSubmit}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
                >
                  {loginError && (
                    <div className="p-3.5 bg-red-50 border border-[#C80D26]/40 rounded-xl text-[#C80D26] text-xs flex items-center gap-2.5 font-bold">
                      <AlertCircle className="w-4 h-4 text-[#C80D26] shrink-0" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="login-input-identifier" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Correo Electrónico o RUT
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="login-input-identifier"
                        type="text"
                        value={loginIdentifier}
                        onChange={e => setLoginIdentifier(e.target.value)}
                        placeholder="ejemplo@exportadora.cl o 16.429.815-K"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-input-password" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="login-input-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={e => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-9 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-3 top-3 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-700 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none font-medium">
                      <input
                        id="login-checkbox-remember"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={e => setRememberMe(e.target.checked)}
                        className="rounded border-[#A8B5C4] text-[#004DB3] focus:ring-[#004DB3] w-4 h-4 cursor-pointer"
                      />
                      <span>Recordar sesión</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('register');
                        setRegisterError(null);
                      }}
                      className="text-[#004DB3] hover:text-[#003d8f] font-bold hover:underline cursor-pointer"
                    >
                      ¿No tiene cuenta? Crear una
                    </button>
                  </div>

                  <button
                    id="btn-submit-login"
                    type="submit"
                    className="w-full py-3.5 px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-sm rounded-xl transition shadow-xs flex items-center justify-center gap-2 mt-3 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Iniciar Sesión en ZAFIRO</span>
                  </button>
                </form>

                {/* Quick Demo Accounts Banner: Situada DEBAJO del formulario de login */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>Usuarios de Prueba (Acceso Inmediato 1-Clic)</span>
                    </span>
                    <span className="text-[10px] font-mono text-[#004DB3] font-bold bg-[#004DB3]/10 px-2 py-0.5 rounded">
                      Sin Espera
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mb-3">
                    Selecciona un perfil para ingresar directamente y evaluar las diferentes vistas:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {testUsers.map(user => (
                      <button
                        key={user.id}
                        type="button"
                        id={`btn-quick-demo-${user.id}`}
                        onClick={() => handleQuickDemoLogin(user)}
                        className="p-2.5 bg-slate-50 hover:bg-blue-50/50 border border-[#A8B5C4] hover:border-[#004DB3] rounded-xl text-left transition flex items-center justify-between group cursor-pointer shadow-2xs"
                      >
                        <div className="min-w-0 pr-1">
                          <div className="font-bold text-xs text-slate-900 group-hover:text-[#004DB3] truncate">
                            {user.nombreCompleto}
                          </div>
                          <span className={`inline-block mt-0.5 px-1.5 py-0.2 text-[9px] font-bold rounded ${
                            user.role === 'ADMIN'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-[#6DB300]/15 text-[#3d6600]'
                          }`}>
                            {user.role === 'ADMIN' ? 'Admin' : 'Operador Terreno'}
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#004DB3] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* REGISTER TAB */}
            {activeTab === 'register' && (
              <form
                id="register-form-card"
                onSubmit={handleRegisterSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
              >
                {loginError && (
                  <div className="p-3.5 bg-red-50 border border-[#C80D26]/40 rounded-xl text-[#C80D26] text-xs flex items-center gap-2.5 font-bold">
                    <AlertCircle className="w-4 h-4 text-[#C80D26] shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="login-input-identifier" className="block text-xs font-bold text-slate-900 mb-1.5">
                    Correo Electrónico o RUT
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                    <input
                      id="login-input-identifier"
                      type="text"
                      value={loginIdentifier}
                      onChange={e => setLoginIdentifier(e.target.value)}
                      placeholder="ejemplo@exportadora.cl o 16.429.815-K"
                      required
                      className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-input-password" className="block text-xs font-bold text-slate-900 mb-1.5">
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                    <input
                      id="login-input-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={e => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-9 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3 top-3 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-700 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none font-medium">
                    <input
                      id="login-checkbox-remember"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={e => setRememberMe(e.target.checked)}
                      className="rounded border-[#A8B5C4] text-[#004DB3] focus:ring-[#004DB3] w-4 h-4 cursor-pointer"
                    />
                    <span>Recordar sesión</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveTab('register')}
                    className="text-[#004DB3] hover:text-[#003d8f] font-bold hover:underline cursor-pointer"
                  >
                    ¿No tiene cuenta? Crear una
                  </button>
                </div>

                <button
                  id="btn-submit-login"
                  type="submit"
                  className="w-full py-3.5 px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-sm rounded-xl transition shadow-xs flex items-center justify-center gap-2 mt-3 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Iniciar Sesión en ZAFIRO</span>
                </button>
              </form>
            )}

            {/* REGISTER TAB */}
            {activeTab === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                {registerError && (
                  <div className="p-3.5 bg-red-50 border border-[#C80D26]/40 rounded-xl text-[#C80D26] text-xs flex items-center gap-2.5 font-bold">
                    <AlertCircle className="w-4 h-4 text-[#C80D26] shrink-0" />
                    <span>{registerError}</span>
                  </div>
                )}

                {/* Role selection card */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                    Función en Terreno <span className="text-[#C80D26]">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      id="register-role-prestador"
                      onClick={() => setRole('PRESTADOR')}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        role === 'PRESTADOR'
                          ? 'bg-emerald-50/70 border-2 border-[#6DB300] shadow-xs'
                          : 'bg-white border-[#A8B5C4] hover:border-slate-400 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Truck className={`w-4 h-4 ${role === 'PRESTADOR' ? 'text-[#3d6600]' : 'text-slate-500'}`} />
                        <span className="text-xs font-bold text-slate-900">
                          Operador de Terreno (Andén / OCR)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                        Subida de instructivos, escaneo de pallets, asignación de carga, termógrafos y estiba en contenedor.
                      </p>
                    </button>

                    <button
                      type="button"
                      id="register-role-supervisor"
                      onClick={() => setRole('PRESTADOR')}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        role === 'PRESTADOR'
                          ? 'bg-blue-50/70 border-2 border-[#004DB3] shadow-xs'
                          : 'bg-white border-[#A8B5C4] hover:border-slate-400 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-[#004DB3]" />
                        <span className="text-xs font-bold text-slate-900">
                          Supervisor de Despacho en Andén
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                        Control de faena, validación de tolerancias térmicas, verificación de sellos y cierre de viaje.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Personal Information */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="register-input-nombre" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Nombre y Apellidos <span className="text-[#C80D26]">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="register-input-nombre"
                        type="text"
                        value={nombreCompleto}
                        onChange={e => setNombreCompleto(e.target.value)}
                        placeholder="Ej. Rodrigo Tapia Soto"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="register-input-rut" className="block text-xs font-bold text-slate-900 mb-1.5">
                      RUT (Opcional)
                    </label>
                    <input
                      id="register-input-rut"
                      type="text"
                      value={rut}
                      onChange={e => setRut(e.target.value)}
                      placeholder="15.678.912-3"
                      className="w-full bg-white border border-[#A8B5C4] rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                    />
                  </div>
                </div>

                {/* Email and Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="register-input-email" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Correo Electrónico <span className="text-[#C80D26]">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="register-input-email"
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="ejemplo@exportadora.cl"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="register-input-phone" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Teléfono / WhatsApp
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="register-input-phone"
                        type="tel"
                        value={telefono}
                        onChange={e => setTelefono(e.target.value)}
                        placeholder="+56 9 8765 4321"
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                    </div>
                  </div>
                </div>

                {/* Empresa and Cargo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="register-input-empresa" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Empresa / Planta <span className="text-[#C80D26]">*</span>
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="register-input-empresa"
                        type="text"
                        value={empresa}
                        onChange={e => setEmpresa(e.target.value)}
                        placeholder="Ej. Frutícola del Valle"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="register-input-cargo" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Cargo / Función <span className="text-[#C80D26]">*</span>
                    </label>
                    <div className="relative">
                      <Briefcase className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="register-input-cargo"
                        type="text"
                        value={cargo}
                        onChange={e => setCargo(e.target.value)}
                        placeholder="Ej. Encargado de Frío"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                    </div>
                  </div>
                </div>

                {/* Password fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="register-input-password" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Contraseña <span className="text-slate-600 font-normal">(mínimo 6 caracteres)</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="register-input-password"
                        type={showRegisterPassword ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-9 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                        className="absolute right-3 top-3 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showRegisterPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="register-input-confirm-password" className="block text-xs font-bold text-slate-900 mb-1.5">
                      Confirmar Contraseña <span className="text-[#C80D26]">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#004DB3] absolute left-3 top-3.5" />
                      <input
                        id="register-input-confirm-password"
                        type={showRegisterPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className="w-full bg-white border border-[#A8B5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#004DB3] font-semibold"
                      />
                    </div>
                  </div>
                </div>

                {/* Admin Approval Notice Banner */}
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-300 text-xs text-amber-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Aprobación Requerida por el Administrador</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-snug">
                    Por protocolo de seguridad agroexportadora, las cuentas nuevas quedan en revisión hasta que el Administrador las autorice formalmente.
                  </p>
                </div>

                {/* Terms and compliance check */}
                <div>
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-800 select-none font-medium">
                    <input
                      id="register-checkbox-terms"
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={e => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-[#A8B5C4] text-[#004DB3] focus:ring-[#004DB3] w-4 h-4 cursor-pointer"
                    />
                    <span>
                      Confirmo la veracidad de los datos y acepto operar bajo las normas de trazabilidad de fruta fresca de exportación.
                    </span>
                  </label>
                </div>

                {/* Submit button */}
                <button
                  id="btn-submit-register"
                  type="submit"
                  className="w-full py-3.5 px-4 bg-[#004DB3] hover:bg-[#003d8f] text-white font-bold text-sm rounded-xl transition shadow-xs flex items-center justify-center gap-2 mt-4 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Enviar Solicitud de Registro</span>
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('login');
                      setLoginError(null);
                    }}
                    className="text-xs text-[#004DB3] hover:text-[#003d8f] font-bold hover:underline cursor-pointer"
                  >
                    ← Ya tengo cuenta, volver a Iniciar Sesión
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Footer note */}
          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 text-center">
            <p className="text-[11px] text-slate-600 font-medium">
              ZAFIRO DESPACHO v2.4 • Conectado con Cámara OCR y Matriz de Privilegios
            </p>
          </div>
        </div>
      </main>

      {/* Security & Protocol Footer */}
      <footer className="py-4 text-center text-xs text-slate-600">
        <p>Sistema de trazabilidad con registro inmutable de faenas e integridad de cadena de frío.</p>
      </footer>

      {/* Registration Pending Notice Modal */}
      {registeredPendingNotice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#A8B5C4] shadow-2xl max-w-md w-full p-6 space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
              <Clock className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900">¡Solicitud de Registro Recibida!</h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Estimado/a <strong>{registeredPendingNotice.nombreCompleto}</strong>, tu cuenta ha sido enviada al Administrador General para su aprobación.
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Correo:</span>
                <span className="font-mono font-bold text-slate-900">{registeredPendingNotice.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Empresa:</span>
                <span className="font-bold text-slate-900">{registeredPendingNotice.empresa}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Estado:</span>
                <span className="font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded text-[10px]">
                  Pendiente de Aprobación
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs text-slate-600 font-medium">
                ¿Deseas explorar la aplicación ahora mismo mientras el administrador revisa tu cuenta?
              </p>

              <button
                type="button"
                onClick={() => {
                  const demo = testUsers[0];
                  if (demo) handleQuickDemoLogin(demo);
                }}
                className="w-full py-3 bg-[#004DB3] hover:bg-[#003d8f] text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Entrar con Usuario de Prueba (Terreno)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRegisteredPendingNotice(null);
                  setActiveTab('login');
                }}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Volver a la Pantalla de Inicio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
