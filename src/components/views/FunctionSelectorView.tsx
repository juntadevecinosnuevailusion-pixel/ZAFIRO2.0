/**
 * ZAFIRO 2.0 — SELECTOR DE TRES FUNCIONES OPERATIVAS
 */

import React from 'react';
import { Warehouse, QrCode, Box, ShieldCheck, ArrowRight, Building2 } from 'lucide-react';
import { UserAccount, Plant } from '../../types';

interface FunctionSelectorViewProps {
  currentUser?: UserAccount | null;
  activePlant?: Plant;
  onSelectFunction: (funcId: 'PATIO_RECEPTION' | 'ANDEN_VALIDATION' | 'CARGA_ESTIBA') => void;
}

export const FunctionSelectorView: React.FC<FunctionSelectorViewProps> = ({
  currentUser,
  activePlant,
  onSelectFunction
}) => {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-[#004DB3] to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-80 h-80 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
                <ShieldCheck className="w-6 h-6 text-[#19A9D5]" />
              </div>
              <div>
                <span className="text-[10px] font-mono tracking-widest text-[#19A9D5] uppercase font-bold">
                  ZAFIRO 2.0 — UN PASO ADELANTE
                </span>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  Reorganización Operacional de Planta
                </h1>
              </div>
            </div>

            {/* User & Plant Badge */}
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3 flex items-center gap-3 text-xs">
              <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-white">
                {currentUser?.nombreCompleto?.[0] || 'U'}
              </div>
              <div>
                <p className="font-bold">{currentUser?.nombreCompleto || 'Operador Autorizado'}</p>
                <div className="flex items-center gap-1.5 text-blue-200 text-[11px]">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{activePlant?.name || 'Planta General'}</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-slate-200 text-sm max-w-2xl leading-relaxed">
            Selecciona una de las tres funciones operativas independientes. El sistema cuenta con bloqueo inteligente temporal para evitar ediciones simultáneas conflictivas y validación estricta por planta.
          </p>
        </div>
      </div>

      {/* 3 Operational Functions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* FUNCIÓN 1: PATIO */}
        <div 
          onClick={() => onSelectFunction('PATIO_RECEPTION')}
          className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-slate-200 hover:border-[#004DB3] shadow-lg hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-bl-full pointer-events-none group-hover:bg-blue-100 transition" />
          
          <div className="space-y-4 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-[#004DB3]/10 text-[#004DB3] flex items-center justify-center border border-[#004DB3]/20 shadow-xs group-hover:scale-110 transition">
              <Warehouse className="w-7 h-7" />
            </div>

            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                Función 01
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-2">
                Patio – Recepción
              </h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Registro de llegada de camiones, patentes, contenedores, transportistas, sellos y condiciones de inspección física antes de ingresar a andén.
              </p>
            </div>

            <ul className="space-y-2 text-xs text-slate-700 font-medium pt-2">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                <span>Control de duplicidad de contenedores</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                <span>Bloqueo temporal contra edición simultánea</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                <span>Fotografías y estado de set-point</span>
              </li>
            </ul>
          </div>

          <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#004DB3] group-hover:translate-x-1 transition relative z-10">
            <span>Iniciar Recepción de Patio</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>

        {/* FUNCIÓN 2: ANDÉN */}
        <div 
          onClick={() => onSelectFunction('ANDEN_VALIDATION')}
          className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-slate-200 hover:border-emerald-600 shadow-lg hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-bl-full pointer-events-none group-hover:bg-emerald-100 transition" />
          
          <div className="space-y-4 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600/10 text-emerald-700 flex items-center justify-center border border-emerald-600/20 shadow-xs group-hover:scale-110 transition">
              <QrCode className="w-7 h-7" />
            </div>

            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                Función 02
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-2">
                Andén – Validación
              </h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Escaneo OCR de etiquetas Jumbo (folio, especie, variedad, calibre), registro de temperatura de pulpa individual y validación física de pallets.
              </p>
            </div>

            <ul className="space-y-2 text-xs text-slate-700 font-medium pt-2">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Lectura óptica PaddleOCR optimizada</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Temperatura de pulpa y foto de termómetro</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <span>Independiente del instructivo de carga</span>
              </li>
            </ul>
          </div>

          <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-700 group-hover:translate-x-1 transition relative z-10">
            <span>Iniciar Validación en Andén</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>

        {/* FUNCIÓN 3: CARGA Y ESTIBA */}
        <div 
          onClick={() => onSelectFunction('CARGA_ESTIBA')}
          className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-slate-200 hover:border-purple-600 shadow-lg hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between group relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-purple-50 rounded-bl-full pointer-events-none group-hover:bg-purple-100 transition" />
          
          <div className="space-y-4 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-purple-600/10 text-purple-700 flex items-center justify-center border border-purple-600/20 shadow-xs group-hover:scale-110 transition">
              <Box className="w-7 h-7" />
            </div>

            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md">
                Función 03
              </span>
              <h3 className="text-xl font-black text-slate-900 mt-2">
                Carga & Consolidación
              </h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Asignación de posición física dentro del contenedor (PUNTA o ESPEJO), orden de carga, registro de termógrafos, sellos de cierre y validación documental.
              </p>
            </div>

            <ul className="space-y-2 text-xs text-slate-700 font-medium pt-2">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                <span>Planimetría 3D interactiva de estiba</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                <span>Prevención de doble asignación de posición</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                <span>Cierre de contenedor y reporte final</span>
              </li>
            </ul>
          </div>

          <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-purple-700 group-hover:translate-x-1 transition relative z-10">
            <span>Iniciar Consolidación de Carga</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
};
