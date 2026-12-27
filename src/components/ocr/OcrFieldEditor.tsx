/**
 * ZAFIRO 2.0 CONSOLIDACIÓN - OCR FIELD EDITOR COMPONENT
 * Edición y corrección manual de campos extraídos antes de guardar
 */

import React from 'react';
import {
  Hash,
  AlertTriangle,
  AlertCircle,
  Box,
  Layers,
  Thermometer,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { Dispatch, PackagingCodeMaster } from '../../types';

export interface EditableFolioFields {
  folio: string;
  especie: string;
  variedad: string;
  calibre: string;
  color: string;
  cajas: number;
  codigoEmbalaje: string;
  nombreEtiqueta: string;
  temperatura: number;
  slotNumber: number;
}

interface OcrFieldEditorProps {
  fields: EditableFolioFields;
  onChangeField: <K extends keyof EditableFolioFields>(key: K, value: EditableFolioFields[K]) => void;
  duplicateWarning?: string | null;
  dispatch?: Dispatch;
  packagingCodes?: PackagingCodeMaster[];
  camposPendientes?: string[];
}

export const OcrFieldEditor: React.FC<OcrFieldEditorProps> = ({
  fields,
  onChangeField,
  duplicateWarning,
  dispatch,
  packagingCodes = [],
  camposPendientes = []
}) => {
  const isPreRegistered = dispatch?.requestedPallets?.some(
    (rp) => rp.folio && rp.folio.trim().toUpperCase() === fields.folio.trim().toUpperCase()
  );

  return (
    <div className="space-y-4">
      {/* Duplicate warning notification */}
      {duplicateWarning && (
        <div className="p-3.5 bg-red-50 border border-red-300 rounded-2xl flex items-start gap-3 text-xs text-red-900">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold block text-red-700">Validación de Duplicidad:</strong>
            {duplicateWarning}
          </div>
        </div>
      )}

      {/* Primary Field: Folio Number */}
      <div className="bg-slate-50 border-2 border-[#004DB3]/40 rounded-2xl p-4 space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="input-ocr-folio" className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Hash className="w-4 h-4 text-[#004DB3]" />
            <span>NÚMERO DE FOLIO (ID DE PALLET) *</span>
          </label>
          <span className="text-[10px] font-mono font-semibold text-slate-500">
            TEXTO · PRESERVA CEROS INICIALES
          </span>
        </div>

        <div className="relative">
          <input
            id="input-ocr-folio"
            type="text"
            value={fields.folio}
            onChange={(e) => onChangeField('folio', e.target.value)}
            placeholder="Ej: 004829"
            className={`w-full px-4 py-3 text-lg font-mono font-black tracking-wider rounded-xl border-2 bg-white transition focus:outline-hidden ${
              !fields.folio.trim()
                ? 'border-amber-400 focus:border-amber-500 ring-2 ring-amber-400/20'
                : duplicateWarning
                ? 'border-red-400 focus:border-red-500 ring-2 ring-red-400/20 text-red-900'
                : 'border-[#004DB3] focus:border-[#003d8f] ring-2 ring-[#004DB3]/20 text-[#004DB3]'
            }`}
          />
          {fields.folio.trim() && (
            <div className="absolute right-3 top-3.5 flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                {fields.folio.length} DÍGITOS
              </span>
            </div>
          )}
        </div>

        {/* Status pill under folio */}
        {fields.folio.trim() && (
          <div className="pt-1 flex items-center gap-2">
            {isPreRegistered ? (
              <span className="text-[10px] font-bold bg-blue-100 text-blue-900 px-2.5 py-0.5 rounded-full border border-blue-300 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-blue-600" />
                ✓ Pre-registrado en Instructivo
              </span>
            ) : (
              <span className="text-[10px] font-bold bg-purple-100 text-purple-900 px-2.5 py-0.5 rounded-full border border-purple-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-purple-600" />
                ★ Folio Nuevo en Terreno (Auto-rellenado desde Etiqueta)
              </span>
            )}
          </div>
        )}

        {!fields.folio.trim() && (
          <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            Campo requerido. Ingrese el folio antes de traspasar al contenedor.
          </p>
        )}
      </div>

      {/* Complementary Attributes Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#004DB3]" />
            <span>Datos Operacionales del Pallet</span>
          </h4>
          <span className="text-[10px] text-slate-400">
            {camposPendientes.length > 0
              ? `${camposPendientes.length} campos complementados`
              : 'Auto-rellenado completo'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {/* Posición / Slot */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Posición / Slot *
            </label>
            <select
              value={fields.slotNumber}
              onChange={(e) => onChangeField('slotNumber', Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border-2 border-[#004DB3] bg-blue-50/60 text-[#004DB3] focus:outline-hidden"
            >
              {Array.from({ length: dispatch?.palletsCount || 20 }, (_, idx) => {
                const sNum = idx + 1;
                const existingP = dispatch?.pallets?.find((p) => p.slotNumber === sNum);
                const isOccupied = Boolean(existingP?.folio && existingP.folio.trim() !== '');
                return (
                  <option key={sNum} value={sNum}>
                    Slot #{sNum} {isOccupied ? `(Ocupado: ${existingP!.folio})` : '(Disponible)'}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Especie */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Especie
            </label>
            <input
              type="text"
              value={fields.especie}
              onChange={(e) => onChangeField('especie', e.target.value.toUpperCase())}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {/* Variedad */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Variedad
            </label>
            <input
              type="text"
              value={fields.variedad}
              onChange={(e) => onChangeField('variedad', e.target.value.toUpperCase())}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {/* Calibre */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Calibre
            </label>
            <input
              type="text"
              value={fields.calibre}
              onChange={(e) => onChangeField('calibre', e.target.value.toUpperCase())}
              className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {/* Color */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Coloración
            </label>
            <input
              type="text"
              value={fields.color}
              onChange={(e) => onChangeField('color', e.target.value.toUpperCase())}
              className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {/* Cajas */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Cantidad Cajas
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={fields.cajas}
              onChange={(e) => onChangeField('cajas', Number(e.target.value) || 160)}
              className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {/* Código Embalaje */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Código Embalaje
            </label>
            <input
              type="text"
              value={fields.codigoEmbalaje}
              onChange={(e) => {
                const val = e.target.value;
                onChangeField('codigoEmbalaje', val);
                const match = packagingCodes.find((c) => String(c.codigo) === String(val));
                if (match) {
                  onChangeField('nombreEtiqueta', match.nombreEtiqueta);
                }
              }}
              className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {/* Formato / Etiqueta */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
              Nombre Formato
            </label>
            <input
              type="text"
              value={fields.nombreEtiqueta}
              onChange={(e) => onChangeField('nombreEtiqueta', e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-300 bg-white"
            />
          </div>

          {/* Temperatura */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1 flex items-center gap-1">
              <Thermometer className="w-3 h-3 text-cyan-600" />
              <span>Temperatura (°C)</span>
            </label>
            <input
              type="number"
              step="0.1"
              value={fields.temperatura}
              onChange={(e) => onChangeField('temperatura', parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-300 bg-white text-cyan-700"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
