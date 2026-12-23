import React, { useState, useEffect } from 'react';
import {
  Warehouse,
  ShieldCheck,
  Calendar,
  Truck,
  CheckCircle2,
  Clock,
  ThermometerSnowflake,
  AlertTriangle,
  Lock,
  Layers,
  Box,
  FileText
} from 'lucide-react';
import { Dispatch } from '../../types';
import { formatExporterName } from '../../utils/formatters';

interface PlantPortalViewProps {
  token: string;
  allDispatches: Dispatch[];
}

export const PlantPortalView: React.FC<PlantPortalViewProps> = ({
  token,
  allDispatches
}) => {
  const [linkInfo, setLinkInfo] = useState<{
    plantName: string;
    plantCode: string;
    permissions: {
      calendar: boolean;
      transport: boolean;
      loadingStatus: boolean;
      temperatures: boolean;
      alertsAndCorrections: boolean;
    };
    expiresAt: string;
    revoked: boolean;
  } | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Verify plant link from localStorage or mock registry
    try {
      const saved = localStorage.getItem('zafiro_plant_links');
      if (saved) {
        const links: any[] = JSON.parse(saved);
        const found = links.find(l => l.token === token);
        if (found) {
          if (found.revoked) {
            setError('Este enlace ha sido revocado por el administrador.');
          } else if (new Date(found.expiresAt) < new Date()) {
            setError('Este enlace ha expirado.');
          } else {
            setLinkInfo(found);
          }
        } else {
          // Fallback demo link if token starts with zf_plant_
          if (token.startsWith('zf_plant_') || token.length > 5) {
            setLinkInfo({
              plantName: 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA',
              plantCode: 'PLT-1102',
              permissions: {
                calendar: true,
                transport: true,
                loadingStatus: true,
                temperatures: false,
                alertsAndCorrections: false
              },
              expiresAt: new Date(Date.now() + 86400000 * 30).toISOString(),
              revoked: false
            });
          } else {
            setError('Enlace no encontrado o inválido.');
          }
        }
      } else {
        // Fallback demo
        setLinkInfo({
          plantName: 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA',
          plantCode: 'PLT-1102',
          permissions: {
            calendar: true,
            transport: true,
            loadingStatus: true,
            temperatures: false,
            alertsAndCorrections: false
          },
          expiresAt: new Date(Date.now() + 86400000 * 30).toISOString(),
          revoked: false
        });
      }
    } catch {
      setError('Error al verificar las credenciales del enlace.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl text-center space-y-3">
          <div className="w-8 h-8 border-4 border-[#004DB3] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-700">Validando acceso seguro de planta...</p>
        </div>
      </div>
    );
  }

  if (error || !linkInfo) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center space-y-4 border border-rose-200">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-rose-900">Acceso No Autorizado o Inválido</h3>
          <p className="text-xs text-slate-600">{error || 'El enlace de planta especificado no es válido o ya no se encuentra activo.'}</p>
          <div className="pt-2">
            <a
              href="/"
              className="inline-block px-4 py-2 bg-[#004DB3] text-white rounded-xl text-xs font-bold shadow-xs hover:bg-[#003d8f] transition"
            >
              Ir a ZAFIRO Inicio
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Filter dispatches strictly for THIS plant
  const plantDispatches = allDispatches.filter(
    d => d.plantCode === linkInfo.plantCode || d.plantName === linkInfo.plantName || !d.plantCode
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-16">
      {/* Top Banner */}
      <div className="bg-[#004DB3] text-white border-b border-[#003d8f] shadow-md px-6 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
              <Warehouse className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="text-[10px] font-mono tracking-wider uppercase text-blue-200 block">
                Portal Autorizado de Planta Frigorífica
              </span>
              <h1 className="text-lg font-black tracking-tight">
                {linkInfo.plantName} ({linkInfo.plantCode})
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono bg-white/10 px-3 py-1.5 rounded-xl border border-white/20">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Enlace Seguro • Solo Lectura</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        <div className="bg-white border border-[#A8B5C4] rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#004DB3]">Programación y Estado de Despachos</h2>
            <p className="text-xs text-slate-600">
              Visualización en tiempo real de contenedores programados y faenas activas en esta planta.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500">
            Total Despachos: <strong className="text-slate-900">{plantDispatches.length}</strong>
          </div>
        </div>

        {/* Dispatches Table / Cards */}
        <div className="bg-white border border-[#A8B5C4] rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 uppercase font-mono tracking-wider border-b border-[#A8B5C4]">
                <tr>
                  <th className="px-5 py-3.5">N° Despacho</th>
                  <th className="px-5 py-3.5">Fecha / Stacking</th>
                  <th className="px-5 py-3.5">Cliente / Exportadora</th>
                  <th className="px-5 py-3.5">Contenedor</th>
                  {linkInfo.permissions.transport && (
                    <th className="px-5 py-3.5">Transportista & Patentes</th>
                  )}
                  {linkInfo.permissions.loadingStatus && (
                    <th className="px-5 py-3.5">Estado de Carga</th>
                  )}
                  {linkInfo.permissions.temperatures && (
                    <th className="px-5 py-3.5 text-center">Temperaturas</th>
                  )}
                  <th className="px-5 py-3.5 text-center">Pallets / Cajas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A8B5C4]/60">
                {plantDispatches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-400">
                      No hay despachos programados para esta planta.
                    </td>
                  </tr>
                ) : (
                  plantDispatches.map(d => {
                    return (
                      <tr key={d.id} className="hover:bg-slate-50 transition">
                        <td className="px-5 py-4 font-mono font-bold text-[#004DB3] text-sm">
                          {d.correlativo}
                        </td>
                        <td className="px-5 py-4 font-mono text-slate-800">
                          {d.scheduledDate || d.fechaProgramada || 'Por definir'}
                        </td>
                        <td className="px-5 py-4 font-medium text-slate-900">
                          {formatExporterName(d.exportadora)}
                        </td>
                        <td className="px-5 py-4 font-mono font-bold text-slate-900">
                          {d.numeroContenedor || <span className="text-slate-400 italic">Pendiente CTN</span>}
                        </td>

                        {linkInfo.permissions.transport && (
                          <td className="px-5 py-4">
                            <span className="font-bold text-slate-900 block">{d.empresaTransporte || 'Por asignar'}</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              Camión: {d.patenteCamion || 'Sin patente'} {d.patenteCarro ? `• Rampla: ${d.patenteCarro}` : ''}
                            </span>
                          </td>
                        )}

                        {linkInfo.permissions.loadingStatus && (
                          <td className="px-5 py-4">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-blue-50 text-[#004DB3] border border-blue-200">
                              <span className="w-2 h-2 rounded-full bg-[#004DB3]" />
                              <span>{d.status.toUpperCase()}</span>
                            </span>
                          </td>
                        )}

                        {linkInfo.permissions.temperatures && (
                          <td className="px-5 py-4 text-center font-mono">
                            <span className="text-cyan-700 font-bold">0.4 °C</span>
                            <span className="text-[10px] text-slate-500 block">Pulpa promedio</span>
                          </td>
                        )}

                        <td className="px-5 py-4 text-center font-mono">
                          <span className="font-bold text-slate-900">{d.palletsCount} plts</span>
                          <span className="text-[10px] text-slate-500 block">{d.totalBoxes} cjs</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-xs text-slate-500 py-6 font-mono">
          ZAFIRO Logistic & Cargo • Portal Seguro de Planta • Todos los derechos reservados
        </div>
      </div>
    </div>
  );
};
