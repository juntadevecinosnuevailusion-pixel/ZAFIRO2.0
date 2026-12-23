import React, { useState } from 'react';
import {
  Sliders,
  X,
  Thermometer,
  Radio,
  Check,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { ContainerPreparationAdminConfig } from '../../types/ContainerPreparation';
import { containerPreparationService } from '../../services/containerPreparationService';

interface ContainerPreparationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigSaved?: () => void;
  onSaveConfig?: (config: any) => void;
}

export const ContainerPreparationModal: React.FC<ContainerPreparationModalProps> = ({
  isOpen,
  onClose,
  onConfigSaved,
  onSaveConfig
}) => {
  const [config, setConfig] = useState<ContainerPreparationAdminConfig>(() =>
    containerPreparationService.getAdminConfig()
  );
  const [activeTab, setActiveTab] = useState<'carton' | 'termografos' | 'obligatoriedad'>('carton');
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSaveAll = () => {
    containerPreparationService.saveAdminConfig(config);
    setSavedSuccess(true);
    if (onConfigSaved) onConfigSaved();
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in select-none">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/40 text-blue-400 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-100 font-mono">
                Configuración de Preparación de Contenedores
              </h3>
              <p className="text-[10px] text-slate-400 font-sans">
                Parámetros operacionales de Cartón de Piso y Termógrafos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-200 bg-slate-100 px-4 pt-2 gap-1 text-xs font-mono font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('carton')}
            className={`px-3 py-2 rounded-t-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'carton'
                ? 'bg-white text-[#004DB3] border-t-2 border-[#004DB3] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-3 h-3 rounded bg-amber-400 border border-amber-600 inline-block" />
            <span>1. Cartón de Piso</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('termografos')}
            className={`px-3 py-2 rounded-t-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'termografos'
                ? 'bg-white text-[#004DB3] border-t-2 border-[#004DB3] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-indigo-600" />
            <span>2. Termógrafos</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('obligatoriedad')}
            className={`px-3 py-2 rounded-t-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'obligatoriedad'
                ? 'bg-white text-[#004DB3] border-t-2 border-[#004DB3] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>3. Reglas & Criterios</span>
          </button>
        </div>

        {/* Tab contents */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4 text-xs font-mono">
          {activeTab === 'carton' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Configuración de Cartón de Piso</h4>
                <p className="text-[11px] text-slate-500 font-sans">
                  Define si el contenedor requiere cobertura de piso aislante sobre los rieles T-Floor y su superficie por defecto.
                </p>
              </div>

              <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.defaultCardboardRequired}
                    onChange={e => setConfig(prev => ({ ...prev, defaultCardboardRequired: e.target.checked }))}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span className="font-bold text-slate-800">
                    Requerir Cartón de Piso de manera predeterminada en nuevos despachos
                  </span>
                </label>

                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700 block">Tipo de Cobertura Predeterminada:</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfig(prev => ({ ...prev, defaultCardboardCoverage: 'COMPLETA' }))}
                      className={`p-3 rounded-xl border font-bold text-left cursor-pointer transition ${
                        config.defaultCardboardCoverage === 'COMPLETA'
                          ? 'bg-amber-100/70 border-amber-500 text-amber-950 ring-2 ring-amber-300'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block text-xs font-black">COBERTURA COMPLETA (100%)</span>
                      <span className="text-[10px] text-slate-500 font-normal font-sans">
                        Cubre la totalidad de los rieles T-Bar desde el frente del motor hasta las puertas.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfig(prev => ({ ...prev, defaultCardboardCoverage: 'PARCIAL' }))}
                      className={`p-3 rounded-xl border font-bold text-left cursor-pointer transition ${
                        config.defaultCardboardCoverage === 'PARCIAL'
                          ? 'bg-amber-100/70 border-amber-500 text-amber-950 ring-2 ring-amber-300'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block text-xs font-black">COBERTURA POR SECTORES / PARCIAL</span>
                      <span className="text-[10px] text-slate-500 font-normal font-sans">
                        Permite activar o desactivar zonas específicas (Cabecera, Centro, Remate).
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'termografos' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Posicionamiento Predeterminado de Termógrafos</h4>
                <p className="text-[11px] text-slate-500 font-sans">
                  Configure las coordenadas de fábrica para los equipos Sensitech y Convencionales según la exigencia del recibidor.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Sensitech */}
                <div className="p-3.5 bg-cyan-50/60 rounded-xl border border-cyan-300 space-y-2">
                  <div className="flex items-center gap-1.5 text-cyan-900 font-bold">
                    <Radio className="w-4 h-4 text-cyan-600" />
                    <span>SENSITECH DIGITAL (Punta / Motor)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 block">Coord X (m):</span>
                      <input
                        type="number"
                        step={0.05}
                        value={config.thermographConfigs.sensitechDefaultLocation.x}
                        onChange={e =>
                          setConfig(prev => ({
                            ...prev,
                            thermographConfigs: {
                              ...prev.thermographConfigs,
                              sensitechDefaultLocation: {
                                ...prev.thermographConfigs.sensitechDefaultLocation,
                                x: Number(e.target.value) || 1.17
                              }
                            }
                          }))
                        }
                        className="w-full px-2 py-1 bg-white border border-cyan-200 rounded-lg text-center"
                      />
                    </div>
                    <div>
                      <span className="text-slate-500 block">Coord Y (m):</span>
                      <input
                        type="number"
                        step={0.05}
                        value={config.thermographConfigs.sensitechDefaultLocation.y}
                        onChange={e =>
                          setConfig(prev => ({
                            ...prev,
                            thermographConfigs: {
                              ...prev.thermographConfigs,
                              sensitechDefaultLocation: {
                                ...prev.thermographConfigs.sensitechDefaultLocation,
                                y: Number(e.target.value) || 0.60
                              }
                            }
                          }))
                        }
                        className="w-full px-2 py-1 bg-white border border-cyan-200 rounded-lg text-center"
                      />
                    </div>
                  </div>
                  <span className="text-[10px] text-cyan-800 font-sans block">
                    Ubicación recomendada: Próximo al evaporador frontal (Y = 0.50m a 0.80m)
                  </span>
                </div>

                {/* Convencional */}
                <div className="p-3.5 bg-purple-50/60 rounded-xl border border-purple-300 space-y-2">
                  <div className="flex items-center gap-1.5 text-purple-900 font-bold">
                    <Thermometer className="w-4 h-4 text-purple-600" />
                    <span>CONVENCIONAL (Espejo / Puertas)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 block">Coord X (m):</span>
                      <input
                        type="number"
                        step={0.05}
                        value={config.thermographConfigs.convencionalDefaultLocation.x}
                        onChange={e =>
                          setConfig(prev => ({
                            ...prev,
                            thermographConfigs: {
                              ...prev.thermographConfigs,
                              convencionalDefaultLocation: {
                                ...prev.thermographConfigs.convencionalDefaultLocation,
                                x: Number(e.target.value) || 1.17
                              }
                            }
                          }))
                        }
                        className="w-full px-2 py-1 bg-white border border-purple-200 rounded-lg text-center"
                      />
                    </div>
                    <div>
                      <span className="text-slate-500 block">Coord Y (m):</span>
                      <input
                        type="number"
                        step={0.05}
                        value={config.thermographConfigs.convencionalDefaultLocation.y}
                        onChange={e =>
                          setConfig(prev => ({
                            ...prev,
                            thermographConfigs: {
                              ...prev.thermographConfigs,
                              convencionalDefaultLocation: {
                                ...prev.thermographConfigs.convencionalDefaultLocation,
                                y: Number(e.target.value) || 11.20
                              }
                            }
                          }))
                        }
                        className="w-full px-2 py-1 bg-white border border-purple-200 rounded-lg text-center"
                      />
                    </div>
                  </div>
                  <span className="text-[10px] text-purple-800 font-sans block">
                    Ubicación recomendada: Remate de puertas traseras (Y = 10.50m a 11.50m)
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'obligatoriedad' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Criterios de Obligatoriedad para Despacho</h4>
                <p className="text-[11px] text-slate-500 font-sans">
                  Marque los elementos que el sistema exigirá como obligatorios antes de permitir declarar terminada la preparación.
                </p>
              </div>

              <div className="space-y-2.5 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.thermographConfigs.sensitechMandatory}
                    onChange={e =>
                      setConfig(prev => ({
                        ...prev,
                        thermographConfigs: {
                          ...prev.thermographConfigs,
                          sensitechMandatory: e.target.checked
                        }
                      }))
                    }
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span className="font-bold text-slate-800">
                    Termógrafo Digital Sensitech obligatorio en Punta/Motor
                  </span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.thermographConfigs.convencionalMandatory}
                    onChange={e =>
                      setConfig(prev => ({
                        ...prev,
                        thermographConfigs: {
                          ...prev.thermographConfigs,
                          convencionalMandatory: e.target.checked
                        }
                      }))
                    }
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span className="font-bold text-slate-800">
                    Termógrafo Convencional obligatorio en Espejo/Puertas
                  </span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.thermographConfigs.cardboardMandatory}
                    onChange={e =>
                      setConfig(prev => ({
                        ...prev,
                        thermographConfigs: {
                          ...prev.thermographConfigs,
                          cardboardMandatory: e.target.checked
                        }
                      }))
                    }
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span className="font-bold text-slate-800">
                    Cartón de Piso verificado obligatorio si está configurado en el despacho
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          {savedSuccess ? (
            <span className="text-emerald-700 font-bold flex items-center gap-1.5 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ¡Configuración guardada exitosamente!
            </span>
          ) : (
            <span className="text-[10px] text-slate-500 font-sans">
              Las reglas configuradas aplican a la planificación de preparación de estiba.
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              className="px-5 py-2 bg-[#004DB3] hover:bg-[#003d8f] text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer flex items-center gap-1.5 active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>Guardar Configuración</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
