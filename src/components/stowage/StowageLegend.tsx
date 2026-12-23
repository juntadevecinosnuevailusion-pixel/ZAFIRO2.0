import React, { useState } from 'react';
import {
  Radio,
  Thermometer,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Info,
  Square,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface StowageLegendProps {
  defaultOpen?: boolean;
}

export const StowageLegend: React.FC<StowageLegendProps> = ({ defaultOpen = false }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="bg-white border border-[#A8B5C4] rounded-2xl shadow-xs overflow-hidden transition-all duration-200">
      <button
        type="button"
        id="btn-toggle-stowage-guide"
        onClick={() => setIsOpen(prev => !prev)}
        className="w-full flex items-center justify-between p-3.5 hover:bg-slate-50 transition cursor-pointer select-none text-left"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-blue-50 text-[#004DB3] flex items-center justify-center shrink-0">
            <Info className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono flex items-center gap-1.5">
            GUÍA DE ESTIBA <span className="text-[#004DB3] text-sm">ⓘ</span>
          </span>
          <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">
            • Convenciones y normas de estiba reefer
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono font-bold text-[#004DB3] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
            {isOpen ? 'Ocultar' : 'Ver Guía'}
          </span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </div>
      </button>

      {isOpen && (
        <div className="p-4 sm:p-5 pt-1 border-t border-slate-100 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 font-mono">
              Guía Operacional & Convenciones del Plano de Estiba
            </h5>
            <span className="text-[10px] text-slate-500 font-mono font-semibold">
              Norma Reefer 40&apos; HR • T-Floor
            </span>
          </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        {/* 1. Orientaciones Físicas de Pallets */}
        <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-900 uppercase font-mono block">
            1. Orientaciones de Pallet
          </span>

          <div className="space-y-2">
            <div className="flex items-start gap-2.5">
              <div className="w-5 h-7 rounded border-2 border-indigo-500 bg-indigo-50 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[9px] font-black text-indigo-700">P</span>
              </div>
              <div>
                <strong className="text-slate-900 block font-semibold text-[11px]">
                  PUNTA (Longitudinal)
                </strong>
                <p className="text-[10px] text-slate-600">
                  Dimensiones: 1,00 m (ancho) × 1,20 m (largo). Representado como rectángulo vertical.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-7 h-5 rounded border-2 border-amber-500 bg-amber-50 flex items-center justify-center shrink-0 mt-1">
                <span className="text-[9px] font-black text-amber-700">E</span>
              </div>
              <div>
                <strong className="text-slate-900 block font-semibold text-[11px]">
                  ESPEJO (Transversal)
                </strong>
                <p className="text-[10px] text-slate-600">
                  Dimensiones: 1,20 m (ancho) × 1,00 m (largo). Representado como rectángulo horizontal.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Estados Operacionales */}
        <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-900 uppercase font-mono block">
            2. Estados de Posición
          </span>

          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded border border-dashed border-slate-400 bg-white" />
              <span className="text-slate-700">Vacía</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded border border-blue-400 bg-blue-100" />
              <span className="text-blue-900 font-semibold">Asignada</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded border border-emerald-500 bg-emerald-100" />
              <span className="text-emerald-900 font-semibold">Cargada (OK)</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded border border-emerald-700 bg-emerald-300 flex items-center justify-center">
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-950" />
              </span>
              <span className="text-emerald-950 font-bold">Validada</span>
            </div>

            <div className="flex items-center gap-1.5 col-span-2">
              <span className="w-3.5 h-3.5 rounded border border-rose-500 bg-rose-200 flex items-center justify-center">
                <AlertTriangle className="w-2.5 h-2.5 text-rose-700" />
              </span>
              <span className="text-rose-900 font-semibold">Con Alerta / Discrepancia</span>
            </div>
          </div>
        </div>

        {/* 3. Equipamiento y Protección Reefer */}
        <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-900 uppercase font-mono block">
            3. Sensores & Cartón de Piso
          </span>

          <div className="space-y-1.5 text-[10px]">
            <div className="flex items-center gap-2">
              <div className="px-1.5 py-0.5 rounded bg-cyan-600 text-white font-mono font-bold text-[8px] flex items-center gap-1">
                <Radio className="w-2.5 h-2.5" />
                <span>SENSITECH</span>
              </div>
              <span className="text-slate-700">Termógrafo digital punta (Motor)</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="px-1.5 py-0.5 rounded bg-purple-600 text-white font-mono font-bold text-[8px] flex items-center gap-1">
                <Thermometer className="w-2.5 h-2.5" />
                <span>CONVENCIONAL</span>
              </div>
              <span className="text-slate-700">Termógrafo espejo (Centro / Puerta)</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-4 h-3 rounded bg-amber-300 border border-amber-500" />
              <span className="text-slate-800 font-medium">
                Cartón de piso (Aislante sobre rieles T-Floor)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )}
</div>
  );
};

