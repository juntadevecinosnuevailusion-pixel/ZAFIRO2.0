// ============================================================================
// ZAFIRO — POSITION DETAIL & PALLET ASSIGNMENT MODAL
// ============================================================================

import React, { useState } from 'react';
import { CameraElement, PositionStatus } from '../../types/planimetria';
import { ProductivePallet } from '../../types/GestionFrio';
import { PlanimetriaService } from '../../services/planimetriaService';
import { Box, X, CheckCircle, AlertOctagon, Lock, UserCheck, ShieldAlert, ArrowRight } from 'lucide-react';

interface PositionDetailModalProps {
  position: CameraElement;
  onClose: () => void;
  onUpdatePosition: (updated: CameraElement) => void;
  productivePallets: ProductivePallet[];
  onAssignPallet: (positionId: string, palletId: string) => void;
  onWithdrawPallet: (positionId: string, palletId: string) => void;
  isAdminMode: boolean;
}

export const PositionDetailModal: React.FC<PositionDetailModalProps> = ({
  position,
  onClose,
  onUpdatePosition,
  productivePallets,
  onAssignPallet,
  onWithdrawPallet,
  isAdminMode
}) => {
  const [selectedPalletId, setSelectedPalletId] = useState<string>('');
  const [newCapacity, setNewCapacity] = useState<number>(position.maxCapacity);
  const [newStatus, setNewStatus] = useState<PositionStatus>(position.status);
  const [observation, setObservation] = useState<string>(position.observation || '');

  // Get associated productive pallets
  const associatedPallets = productivePallets.filter(p => position.assignedPalletIds.includes(p.id));

  // Get unassigned valid pallets available for assignment
  const availablePallets = productivePallets.filter(p => p.status === 'VALIDADO' || p.status === 'RECEPCIONADO');

  const handleSaveConfig = () => {
    const check = PlanimetriaService.validateCapacityChange(position, newCapacity);
    if (!check.success) {
      alert(check.message);
      return;
    }

    onUpdatePosition({
      ...position,
      maxCapacity: newCapacity,
      status: newStatus,
      observation,
      updatedAt: new Date().toISOString()
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE4ED] w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B3B5C] text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/10">
              <Box className="w-5 h-5 text-[#16B8B0]" />
            </div>
            <div>
              <h3 className="text-base font-bold">Detalle de Posición: {position.code || position.name}</h3>
              <p className="text-xs text-slate-300 font-mono">Capacidad Máxima: {position.maxCapacity} Pallets | Estado: {position.status}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status & Occupancy Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4ED]">
              <span className="text-xs text-[#526577] block font-medium">Capacidad Configurada</span>
              <span className="text-lg font-black text-[#172B3A]">{position.maxCapacity} Pallets</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4ED]">
              <span className="text-xs text-[#526577] block font-medium">Ocupación Actual</span>
              <span className="text-lg font-black text-[#218653]">{position.assignedPalletIds.length} / {position.maxCapacity}</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4ED]">
              <span className="text-xs text-[#526577] block font-medium">Estado Operacional</span>
              <span className="text-xs font-bold px-2 py-1 rounded-md inline-block mt-1 bg-emerald-100 text-emerald-800">
                {position.status}
              </span>
            </div>
          </div>

          {/* Associated Pallets List */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#172B3A] flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-[#218653]" />
              <span>Pallets Almacenados en esta Posición ({associatedPallets.length})</span>
            </h4>

            {associatedPallets.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-sm text-[#526577]">
                Posición actualmente libre. Sin pallets asignados.
              </div>
            ) : (
              <div className="space-y-2">
                {associatedPallets.map(pallet => (
                  <div key={pallet.id} className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#DCE4ED] shadow-2xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-[#1765D1]">Folio: #{pallet.folio}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{pallet.status}</span>
                      </div>
                      <p className="text-xs text-[#526577] mt-0.5">
                        {pallet.speciesName} - {pallet.varietyName} | Cajas: {pallet.cajas} | Calibre: {pallet.calibre}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onWithdrawPallet(position.id, pallet.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#C94343] text-xs font-bold transition cursor-pointer border border-rose-200"
                    >
                      Retirar Pallet
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assign New Pallet (if capacity allows) */}
          {position.assignedPalletIds.length < position.maxCapacity && position.status !== 'BLOQUEADA' && (
            <div className="p-4 rounded-xl bg-[#EBF3FC] border border-[#1765D1]/30 space-y-3">
              <h4 className="text-xs font-bold text-[#1765D1] uppercase tracking-wider">Asignar Pallet a Posición</h4>
              <div className="flex items-center gap-3">
                <select
                  value={selectedPalletId}
                  onChange={e => setSelectedPalletId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-[#DCE4ED] bg-white text-xs font-medium text-[#172B3A] focus:outline-none focus:ring-2 focus:ring-[#1765D1]"
                >
                  <option value="">-- Seleccionar Pallet Disponible --</option>
                  {availablePallets.map(p => (
                    <option key={p.id} value={p.id}>
                      Folio #{p.folio} - {p.speciesName} ({p.varietyName}) - {p.cajas} cajas
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedPalletId}
                  onClick={() => {
                    if (selectedPalletId) {
                      onAssignPallet(position.id, selectedPalletId);
                      setSelectedPalletId('');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1765D1] hover:bg-[#1250a8] disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer shadow-2xs flex items-center gap-1.5"
                >
                  <span>Asignar</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Admin Configuration Section */}
          {isAdminMode && (
            <div className="p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4ED] space-y-4">
              <h4 className="text-xs font-bold text-[#172B3A] uppercase tracking-wider">Configuración de Posición (Administrador)</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Capacidad Máxima (1 - 4 Pallets)</label>
                  <select
                    value={newCapacity}
                    onChange={e => setNewCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] bg-white text-xs font-medium text-[#172B3A]"
                  >
                    <option value={1}>1 Pallet</option>
                    <option value={2}>2 Pallets</option>
                    <option value={3}>3 Pallets</option>
                    <option value={4}>4 Pallets</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#526577] block mb-1">Estado Operacional</label>
                  <select
                    value={newStatus}
                    onChange={e => setNewStatus(e.target.value as PositionStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] bg-white text-xs font-medium text-[#172B3A]"
                  >
                    <option value="LIBRE">Libre</option>
                    <option value="PARCIAL">Parcial</option>
                    <option value="COMPLETA">Completa</option>
                    <option value="BLOQUEADA">Bloqueada</option>
                    <option value="MANTENIMIENTO">Mantenimiento</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#526577] block mb-1">Observaciones / Motivo de Bloqueo</label>
                <input
                  type="text"
                  value={observation}
                  onChange={e => setObservation(e.target.value)}
                  placeholder="Ej. Revisión estructural o mantenimiento preventivo"
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE4ED] bg-white text-xs text-[#172B3A]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="px-4 py-2 rounded-xl bg-[#218653] hover:bg-[#196942] text-white text-xs font-bold transition cursor-pointer shadow-2xs"
                >
                  Guardar Cambios
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
