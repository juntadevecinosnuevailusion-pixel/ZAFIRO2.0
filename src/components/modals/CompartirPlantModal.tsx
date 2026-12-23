import React, { useState, useEffect } from 'react';
import {
  Share2,
  Copy,
  Check,
  X,
  ShieldCheck,
  Calendar,
  Truck,
  CheckCircle2,
  ThermometerSnowflake,
  AlertTriangle,
  Lock,
  Trash2,
  ExternalLink
} from 'lucide-react';
import { Dispatch } from '../../types';

interface CompartirPlantModalProps {
  isOpen: boolean;
  onClose: () => void;
  dispatches: Dispatch[];
}

export interface PlantLink {
  id: string;
  plantName: string;
  plantCode: string;
  token: string;
  permissions: {
    calendar: boolean;
    transport: boolean;
    loadingStatus: boolean;
    temperatures: boolean;
    alertsAndCorrections: boolean; // Always false (never shared)
  };
  expiresAt: string;
  createdAt: string;
  revoked: boolean;
  createdBy: string;
}

export const CompartirPlantModal: React.FC<CompartirPlantModalProps> = ({
  isOpen,
  onClose,
  dispatches
}) => {
  // Extract unique plants from dispatches
  const plantsList = React.useMemo(() => {
    const map = new Map<string, { plantName: string; plantCode: string }>();
    dispatches.forEach(d => {
      const code = d.plantCode || d.plantName || 'PLT-1102';
      const name = d.plantName || 'PLANTA FRIGORÍFICA CENTRAL';
      if (!map.has(code)) {
        map.set(code, { plantName: name, plantCode: code });
      }
    });
    return Array.from(map.values());
  }, [dispatches]);

  const [selectedPlantCode, setSelectedPlantCode] = useState<string>(plantsList[0]?.plantCode || 'PLT-1102');
  const [permCalendar, setPermCalendar] = useState<boolean>(true);
  const [permTransport, setPermTransport] = useState<boolean>(true);
  const [permLoading, setPermLoading] = useState<boolean>(true);
  const [permTemp, setPermTemp] = useState<boolean>(false);
  const [validityDays, setValidityDays] = useState<number>(30); // 7, 30, 365 (season)

  const [plantLinks, setPlantLinks] = useState<PlantLink[]>(() => {
    try {
      const saved = localStorage.getItem('zafiro_plant_links');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('zafiro_plant_links', JSON.stringify(plantLinks));
    } catch {}
  }, [plantLinks]);

  if (!isOpen) return null;

  const handleGenerateLink = (e: React.FormEvent) => {
    e.preventDefault();
    const plant = plantsList.find(p => p.plantCode === selectedPlantCode) || plantsList[0];
    if (!plant) return;

    const randomToken = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
    const token = `zf_plant_${randomToken}`;

    const expDate = new Date();
    expDate.setDate(expDate.getDate() + validityDays);

    const newLink: PlantLink = {
      id: `link-${Date.now()}`,
      plantName: plant.plantName,
      plantCode: plant.plantCode,
      token,
      permissions: {
        calendar: permCalendar,
        transport: permTransport,
        loadingStatus: permLoading,
        temperatures: permTemp,
        alertsAndCorrections: false // LOCKED / NEVER SHARED
      },
      expiresAt: expDate.toISOString(),
      createdAt: new Date().toISOString(),
      revoked: false,
      createdBy: 'Supervisor Zafiro'
    };

    setPlantLinks(prev => [newLink, ...prev]);
  };

  const handleRevoke = (id: string) => {
    setPlantLinks(prev => prev.map(l => l.id === id ? { ...l, revoked: true } : l));
  };

  const handleCopyLink = (token: string) => {
    const url = `${window.location.origin}/planta/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  const handleWhatsAppShare = (token: string, plantName: string) => {
    const url = `${window.location.origin}/planta/${token}`;
    const text = encodeURIComponent(`Hola, aquí tienes el enlace de seguimiento seguro para la planta ${plantName}: ${url}`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleEmailShare = (token: string, plantName: string) => {
    const url = `${window.location.origin}/planta/${token}`;
    const subject = encodeURIComponent(`Portal de Despachos Planta - ${plantName}`);
    const body = encodeURIComponent(`Estimado equipo de planta,\n\nPueden revisar la programación de despachos y estado de carga en el siguiente enlace seguro:\n${url}\n\nAtentamente,\nZAFIRO Logistic & Cargo`);
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#A8B5C4] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-5 border-b border-[#A8B5C4] bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#004DB3] flex items-center justify-center font-bold">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#004DB3]">Compartir Enlace con Planta</h3>
              <p className="text-xs text-slate-600 font-medium">
                Genera un acceso público seguro y de solo lectura para plantas frigoríficas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-200 text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Generator Form */}
          <form onSubmit={handleGenerateLink} className="space-y-4 bg-slate-50 p-4 rounded-xl border border-[#A8B5C4]">
            <h4 className="text-xs font-bold text-[#004DB3] uppercase tracking-wider">
              1. Seleccionar Planta y Permisos de Visualización
            </h4>

            <div>
              <label className="text-[10px] font-mono font-bold text-slate-600 uppercase block mb-1">Planta Destino</label>
              <select
                value={selectedPlantCode}
                onChange={e => setSelectedPlantCode(e.target.value)}
                className="w-full bg-white border border-[#A8B5C4] rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
              >
                {plantsList.map(p => (
                  <option key={p.plantCode} value={p.plantCode}>{p.plantName} ({p.plantCode})</option>
                ))}
              </select>
            </div>

            {/* Permission Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permCalendar}
                  onChange={e => setPermCalendar(e.target.checked)}
                  className="rounded text-[#004DB3] focus:ring-[#004DB3]"
                />
                <Calendar className="w-3.5 h-3.5 text-[#004DB3]" />
                <span>Calendario de sus despachos</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permTransport}
                  onChange={e => setPermTransport(e.target.checked)}
                  className="rounded text-[#004DB3] focus:ring-[#004DB3]"
                />
                <Truck className="w-3.5 h-3.5 text-[#004DB3]" />
                <span>Datos de transportista y patentes</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permLoading}
                  onChange={e => setPermLoading(e.target.checked)}
                  className="rounded text-[#004DB3] focus:ring-[#004DB3]"
                />
                <CheckCircle2 className="w-3.5 h-3.5 text-[#004DB3]" />
                <span>Estado del proceso de carga</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={permTemp}
                  onChange={e => setPermTemp(e.target.checked)}
                  className="rounded text-[#004DB3] focus:ring-[#004DB3]"
                />
                <ThermometerSnowflake className="w-3.5 h-3.5 text-cyan-600" />
                <span>Temperaturas registradas</span>
              </label>

              {/* Locked permission: Alertas y correcciones */}
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-400 cursor-not-allowed col-span-full bg-slate-100 p-2 rounded-lg border border-slate-200">
                <input
                  type="checkbox"
                  checked={false}
                  disabled
                  className="rounded text-slate-400 cursor-not-allowed"
                />
                <Lock className="w-3.5 h-3.5 text-rose-600" />
                <span className="line-through text-slate-500">Alertas internas y correcciones</span>
                <span className="text-[10px] font-mono text-rose-600 font-bold ml-auto bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                  NUNCA SE COMPARTEN (Bloqueado por seguridad)
                </span>
              </label>
            </div>

            <div className="pt-2">
              <label className="text-[10px] font-mono font-bold text-slate-600 uppercase block mb-1">Vigencia del Enlace</label>
              <select
                value={validityDays}
                onChange={e => setValidityDays(Number(e.target.value))}
                className="w-full bg-white border border-[#A8B5C4] rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#004DB3]"
              >
                <option value={7}>7 días</option>
                <option value={30}>30 días</option>
                <option value={365}>Hasta fin de temporada (1 año)</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-2 mt-2"
            >
              <Share2 className="w-4 h-4" />
              <span>Generar Enlace Seguro para Planta</span>
            </button>
          </form>

          {/* Active Links List */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Enlaces Activos ({plantLinks.filter(l => !l.revoked).length})
            </h4>

            {plantLinks.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4 italic">No hay enlaces generados todavía.</p>
            ) : (
              <div className="space-y-2.5">
                {plantLinks.map(link => {
                  const isExpired = new Date(link.expiresAt) < new Date();
                  const isInvalid = link.revoked || isExpired;

                  return (
                    <div
                      key={link.id}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                        isInvalid ? 'bg-slate-100 border-slate-300 opacity-75' : 'bg-white border-[#A8B5C4]'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-xs truncate">{link.plantName}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            link.revoked ? 'bg-rose-100 text-rose-800' : isExpired ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {link.revoked ? 'REVOCADO' : isExpired ? 'EXPIRADO' : 'ACTIVO'}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono text-slate-500 truncate">
                          Vence: {new Date(link.expiresAt).toLocaleDateString('es-CL')} • Creado por {link.createdBy}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                        {!isInvalid && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(link.token)}
                              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#004DB3] rounded-lg text-xs font-bold transition border border-blue-200 cursor-pointer flex items-center gap-1"
                              title="Copiar enlace"
                            >
                              {copiedToken === link.token ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedToken === link.token ? 'Copiado!' : 'Copiar'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleWhatsAppShare(link.token, link.plantName)}
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-bold transition border border-emerald-200 cursor-pointer"
                              title="Compartir por WhatsApp"
                            >
                              WhatsApp
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEmailShare(link.token, link.plantName)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition border border-slate-200 cursor-pointer"
                              title="Enviar por Correo"
                            >
                              Correo
                            </button>
                          </>
                        )}

                        {!link.revoked && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(link.id)}
                            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold transition border border-rose-200 cursor-pointer ml-1"
                            title="Revocar acceso instantáneamente"
                          >
                            Revocar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
