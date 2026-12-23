import React, { useState } from 'react';
import {
  StowagePosition,
  StowagePlan,
  PalletRecord,
  StowageOrientation,
  Dispatch
} from '../../types';
import {
  X,
  ArrowRightLeft,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Thermometer,
  Layers,
  Sparkles,
  Move,
  History,
  Camera,
  RotateCw
} from 'lucide-react';

interface StowagePalletDetailProps {
  position: StowagePosition;
  plan: StowagePlan;
  dispatch: Dispatch;
  pallet?: PalletRecord;
  onClose: () => void;
  onAssignPallet: (positionCode: string, pallet: PalletRecord, reason?: string) => void;
  onRemovePallet: (positionCode: string, reason?: string) => void;
  onUpdateOrientation: (positionCode: string, orientation: StowageOrientation) => void;
  onAttachThermograph: (positionCode: string, type: 'SENSITECH' | 'CONVENCIONAL', code: string) => void;
  canEdit?: boolean;
}

export const StowagePalletDetail: React.FC<StowagePalletDetailProps> = ({
  position,
  plan,
  dispatch,
  pallet,
  onClose,
  onAssignPallet,
  onRemovePallet,
  onUpdateOrientation,
  onAttachThermograph,
  canEdit = true
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'reubicar' | 'termografo'>('info');
  const [targetPosCode, setTargetPosCode] = useState<string>('');
  const [reassignReason, setReassignReason] = useState<string>('');
  const [thermographType, setThermographType] = useState<'SENSITECH' | 'CONVENCIONAL'>('SENSITECH');
  const [thermographCode, setThermographCode] = useState<string>('');
  const [selectedPalletId, setSelectedPalletId] = useState<string>('');

  const pallets = dispatch.pallets || [];
  const assignedFoliosInPlan = new Set(
    plan.positions.filter(p => p.palletFolio && p.positionCode !== position.positionCode).map(p => p.palletFolio)
  );

  // Available pallets from dispatch that are not placed in other positions
  const availablePallets = pallets.filter(
    p => p.folio && !assignedFoliosInPlan.has(p.folio) && (!pallet || p.folio !== pallet.folio)
  );

  const handleToggleOrientation = () => {
    if (!canEdit) return;
    const newOrientation: StowageOrientation = position.orientation === 'PUNTA' ? 'ESPEJO' : 'PUNTA';
    onUpdateOrientation(position.positionCode, newOrientation);
  };

  const handleExecuteMove = () => {
    if (!canEdit || !targetPosCode || !pallet) return;
    onAssignPallet(targetPosCode, pallet, reassignReason || 'Reubicación en faena');
    onClose();
  };

  const handleAssignSelectedPallet = () => {
    if (!canEdit || !selectedPalletId) return;
    const chosen = pallets.find(p => p.id === selectedPalletId);
    if (chosen) {
      onAssignPallet(position.positionCode, chosen, 'Asignación a posición');
      onClose();
    }
  };

  const handleSaveThermograph = () => {
    if (!canEdit || !thermographCode.trim()) return;
    onAttachThermograph(position.positionCode, thermographType, thermographCode.trim().toUpperCase());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-lg w-full border border-[#A8B5C4] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#004DB3] flex items-center justify-center font-mono font-black text-sm text-white">
              {position.positionCode}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold">Detalle de Posición Física</h3>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider ${
                    position.orientation === 'PUNTA' ? 'bg-indigo-500/20 text-indigo-300' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {position.orientation}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Fila {position.row} • Columna {position.column === 1 ? 'Izquierda (1)' : 'Derecha (2)'} • {position.width}m × {position.length}m
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-semibold px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`px-3 py-2 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'info'
                ? 'border-[#004DB3] text-[#004DB3] font-bold bg-white rounded-t-lg'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Información de Pallet</span>
          </button>

          {pallet && canEdit && (
            <button
              type="button"
              onClick={() => setActiveTab('reubicar')}
              className={`px-3 py-2 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'reubicar'
                  ? 'border-[#004DB3] text-[#004DB3] font-bold bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Mover / Reubicar</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={() => setActiveTab('termografo')}
              className={`px-3 py-2 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'termografo'
                  ? 'border-[#004DB3] text-[#004DB3] font-bold bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Termógrafo</span>
            </button>
          )}
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'info' && (
            <div className="space-y-4">
              {/* Orientation Switcher Card */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
                    Orientación de Estiba
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-extrabold text-sm text-slate-900 font-mono">
                      {position.orientation}
                    </span>
                    <span className="text-xs text-slate-600">
                      ({position.width} m × {position.length} m)
                    </span>
                  </div>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    onClick={handleToggleOrientation}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#004DB3]" />
                    <span>Cambiar a {position.orientation === 'PUNTA' ? 'ESPEJO' : 'PUNTA'}</span>
                  </button>
                )}
              </div>

              {/* Pallet Information */}
              {pallet ? (
                <div className="space-y-3 p-4 bg-blue-50/50 rounded-xl border border-blue-200">
                  <div className="flex items-center justify-between border-b border-blue-200/60 pb-2">
                    <div>
                      <span className="text-[10px] font-bold text-blue-800 font-mono uppercase">
                        Pallet Asignado #{pallet.slotNumber}
                      </span>
                      <h4 className="text-base font-black text-slate-900 font-mono tracking-tight">
                        Folio: {pallet.folio}
                      </h4>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                        position.status === 'CARGADA'
                          ? 'bg-emerald-100 text-emerald-800'
                          : position.status === 'VALIDADA'
                            ? 'bg-emerald-200 text-emerald-900'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {position.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block">Especie</span>
                      <strong className="text-slate-900">{pallet.especie || dispatch.speciesName || 'CEREZA'}</strong>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block">Variedad</span>
                      <strong className="text-slate-900">{pallet.variedad || dispatch.varietyName || 'LAPINS'}</strong>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block">Calibre</span>
                      <strong className="text-slate-900 font-mono">{pallet.calibre || 'JUMBO'}</strong>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block">Total Cajas</span>
                      <strong className="text-slate-900 font-mono">{pallet.cajas || 160} cajas</strong>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block">Temperatura</span>
                      <strong className="text-blue-700 font-mono font-bold">
                        {pallet.temperatura !== undefined ? `${pallet.temperatura.toFixed(1)}°C` : 'S/R'}
                      </strong>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block">Captura OCR</span>
                      <span className="font-mono text-emerald-700 font-bold">
                        {pallet.ocrConfidence ? `${(pallet.ocrConfidence * 100).toFixed(0)}% OK` : 'Verificado'}
                      </span>
                    </div>
                  </div>

                  {canEdit && (
                    <div className="pt-2 border-t border-blue-200 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`¿Desvincular el pallet Folio ${pallet.folio} de la posición ${position.positionCode}?`)) {
                            onRemovePallet(position.positionCode, 'Desvinculación manual');
                            onClose();
                          }
                        }}
                        className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Desvincular Pallet de esta Posición</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-3">
                  <div className="text-center py-2">
                    <span className="text-xs font-bold text-slate-700 block">
                      Posición física actualmente VACÍA
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Puede asociar un pallet disponible de este despacho a la posición {position.positionCode}.
                    </p>
                  </div>

                  {canEdit && availablePallets.length > 0 ? (
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wide block">
                        Seleccionar Pallet del Despacho:
                      </label>
                      <select
                        value={selectedPalletId}
                        onChange={e => setSelectedPalletId(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#A8B5C4] rounded-lg text-xs font-mono font-bold text-slate-900 focus:border-[#004DB3] focus:outline-none"
                      >
                        <option value="">-- Seleccionar pallet pendiente --</option>
                        {availablePallets.map(p => (
                          <option key={p.id} value={p.id}>
                            Pallet #{p.slotNumber} • Folio: {p.folio} ({p.variedad} • {p.cajas} cj)
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={handleAssignSelectedPallet}
                        disabled={!selectedPalletId}
                        className="w-full py-2 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-300 text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Asignar a {position.positionCode}</span>
                      </button>
                    </div>
                  ) : canEdit ? (
                    <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                      Todos los pallets registrados ya tienen una posición asignada en el plano.
                    </p>
                  ) : null}
                </div>
              )}

              {/* Thermograph info on position */}
              {position.thermographCode && position.thermographCode !== 'NO REGISTRADO' && (
                <div className="p-3 bg-cyan-50/70 rounded-xl border border-cyan-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-cyan-700 shrink-0" />
                    <div>
                      <span className="text-[10px] font-bold uppercase font-mono text-cyan-900 block">
                        Termógrafo {position.thermographType}
                      </span>
                      <strong className="text-xs font-mono text-cyan-950 font-bold">
                        N° {position.thermographCode}
                      </strong>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-800 bg-cyan-100 px-2 py-0.5 rounded font-bold">
                    VINCULADO
                  </span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'reubicar' && pallet && canEdit && (
            <div className="space-y-4">
              <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-1">
                <strong>Reubicación de Pallet en Contenedor</strong>
                <p className="text-[11px] text-amber-800">
                  Esta acción moverá el pallet Folio <strong>{pallet.folio}</strong> desde la posición{' '}
                  <strong>{position.positionCode}</strong> hacia la nueva posición seleccionada. Se generará un registro
                  de auditoría inmutable.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-800 uppercase block">
                  Nueva Posición de Destino
                </label>
                <select
                  value={targetPosCode}
                  onChange={e => setTargetPosCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#A8B5C4] rounded-xl text-xs font-mono font-bold text-slate-900 focus:border-[#004DB3] focus:outline-none"
                >
                  <option value="">-- Seleccionar posición destino --</option>
                  {plan.positions
                    .filter(p => p.positionCode !== position.positionCode)
                    .map(p => (
                      <option key={p.id} value={p.positionCode}>
                        Posición {p.positionCode} ({p.orientation}) - {p.palletFolio ? `Ocupada (Folio ${p.palletFolio})` : 'Vacía'}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-800 uppercase block">
                  Motivo de Reubicación (Auditoría)
                </label>
                <input
                  type="text"
                  value={reassignReason}
                  onChange={e => setReassignReason(e.target.value)}
                  placeholder="Ej: Distribución de peso por tara, ajuste de orden de estiba..."
                  className="w-full px-3.5 py-2 bg-white border border-[#A8B5C4] rounded-xl text-xs text-slate-900 focus:border-[#004DB3] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleExecuteMove}
                disabled={!targetPosCode}
                className="w-full py-2.5 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>Confirmar Reubicación a {targetPosCode || '...'}</span>
              </button>
            </div>
          )}

          {activeTab === 'termografo' && canEdit && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-800 uppercase block">
                  Tipo de Termógrafo
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setThermographType('SENSITECH')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      thermographType === 'SENSITECH'
                        ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Sensitech (Digital)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setThermographType('CONVENCIONAL')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      thermographType === 'CONVENCIONAL'
                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Thermometer className="w-3.5 h-3.5" />
                    <span>Convencional</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-800 uppercase block">
                  N° de Serie / Código de Termógrafo
                </label>
                <input
                  type="text"
                  value={thermographCode}
                  onChange={e => setThermographCode(e.target.value)}
                  placeholder={thermographType === 'SENSITECH' ? 'Ej: ST-440912' : 'Ej: TG-882310'}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#A8B5C4] rounded-xl text-xs font-mono font-bold text-slate-900 focus:border-[#004DB3] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveThermograph}
                disabled={!thermographCode.trim()}
                className="w-full py-2.5 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <Radio className="w-4 h-4" />
                <span>Asociar a Posición {position.positionCode}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-lg transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
