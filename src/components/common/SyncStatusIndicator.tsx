// ============================================================================
// ZAFIRO 2.0 — INDICADOR DE CONEXIÓN, OFFLINE Y SINCRONIZACIÓN
// Visible en teléfonos, tablets y escritorio. Permite sincronización manual y
// resolución de conflictos detectados en IndexedDB.
// ============================================================================

import React, { useEffect, useState } from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Database,
  X
} from 'lucide-react';
import { offlineSyncService, OfflineSyncStatus } from '../../services/storage/offlineSyncService';
import { SyncConflictRecord } from '../../services/storage/indexedDbService';

interface SyncStatusIndicatorProps {
  compact?: boolean;
}

export const SyncStatusIndicator: React.FC<SyncStatusIndicatorProps> = ({ compact = false }) => {
  const [syncStatus, setSyncStatus] = useState<OfflineSyncStatus>(() => offlineSyncService.getStatus());
  const [modalOpen, setModalOpen] = useState(false);
  const [conflicts, setConflicts] = useState<SyncConflictRecord[]>([]);

  useEffect(() => {
    const unsub = offlineSyncService.subscribe(setSyncStatus);
    return unsub;
  }, []);

  const openDetails = async () => {
    const activeConflicts = await offlineSyncService.getActiveConflicts();
    setConflicts(activeConflicts);
    setModalOpen(true);
  };

  const handleManualSync = async () => {
    await offlineSyncService.syncNow();
    const activeConflicts = await offlineSyncService.getActiveConflicts();
    setConflicts(activeConflicts);
  };

  const handleResolve = async (id: string, resolution: 'KEEP_LOCAL' | 'USE_REMOTE') => {
    await offlineSyncService.resolveConflict(id, resolution);
    const activeConflicts = await offlineSyncService.getActiveConflicts();
    setConflicts(activeConflicts);
  };

  const hasConflict = syncStatus.conflictCount > 0;
  const hasPending = syncStatus.pendingCount > 0;

  const badgeStyle = !syncStatus.isOnline
    ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
    : hasConflict
    ? 'bg-rose-600/90 text-white border-rose-300'
    : syncStatus.isSyncing
    ? 'bg-blue-500/25 text-blue-100 border-blue-300/50'
    : hasPending
    ? 'bg-amber-500/20 text-amber-100 border-amber-300/50'
    : 'bg-emerald-500/20 text-emerald-100 border-emerald-400/40';

  const statusText = !syncStatus.isOnline
    ? `Offline${hasPending ? ` (${syncStatus.pendingCount})` : ''}`
    : hasConflict
    ? `${syncStatus.conflictCount} Conflicto`
    : syncStatus.isSyncing
    ? 'Sincronizando...'
    : hasPending
    ? `${syncStatus.pendingCount} Pend.`
    : 'Online';

  return (
    <>
      <button
        type="button"
        onClick={openDetails}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono font-bold transition cursor-pointer shrink-0 ${badgeStyle}`}
        title="Estado de conexión, persistencia IndexedDB y cola de sincronización"
      >
        {!syncStatus.isOnline ? (
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
        ) : syncStatus.isSyncing ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : hasConflict ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Wifi className="w-3.5 h-3.5 shrink-0" />
        )}
        {!compact && <span className="hidden sm:inline">{statusText}</span>}
        {compact && <span>{statusText}</span>}
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs text-slate-900"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#004DB3] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-blue-200" />
                <div>
                  <h3 className="text-sm font-black">Modo Offline & Sincronización</h3>
                  <p className="text-[11px] text-blue-100">Persistencia local IndexedDB (ZAFIRO 2.0)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-mono text-slate-500 block">CONECTIVIDAD</span>
                  <strong className={`text-sm font-black ${syncStatus.isOnline ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {syncStatus.isOnline ? 'EN LÍNEA' : 'SIN INTERNET'}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-mono text-slate-500 block">COLA PENDIENTE</span>
                  <strong className="text-sm font-mono font-black text-slate-900">
                    {syncStatus.pendingCount} op.
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-mono text-slate-500 block">CONFLICTOS</span>
                  <strong className={`text-sm font-mono font-black ${hasConflict ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {syncStatus.conflictCount}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-mono text-slate-500 block">FOTOS EN IDB</span>
                  <strong className="text-sm font-mono font-black text-slate-900">
                    {syncStatus.storedPhotosCount}
                  </strong>
                </div>
              </div>

              {syncStatus.lastSyncAt && (
                <p className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Última sincronización: {syncStatus.lastSyncAt.replace('T', ' ').substring(0, 19)}
                </p>
              )}

              {syncStatus.lastError && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
                  {syncStatus.lastError}
                </div>
              )}

              {conflicts.length > 0 && (
                <div className="space-y-2 border-t border-slate-200 pt-3">
                  <strong className="text-rose-800 uppercase block">
                    Resolución de Conflictos ({conflicts.length})
                  </strong>
                  {conflicts.map(c => (
                    <div key={c.id} className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                      <div className="font-mono font-bold text-rose-950">
                        Operación: {c.dispatchCorrelativo || c.entityId}
                      </div>
                      <p className="text-[11px] text-rose-800">
                        Local: {c.localUpdatedAt.substring(0, 19)} vs Servidor: {c.remoteUpdatedAt.substring(0, 19)}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolve(c.id, 'KEEP_LOCAL')}
                          className="flex-1 py-1.5 bg-[#004DB3] text-white font-bold rounded-lg cursor-pointer"
                        >
                          Conservar Datos Terreno
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolve(c.id, 'USE_REMOTE')}
                          className="flex-1 py-1.5 bg-white border border-slate-300 text-slate-800 font-bold rounded-lg cursor-pointer"
                        >
                          Aceptar Servidor
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={!syncStatus.isOnline || syncStatus.isSyncing}
                onClick={handleManualSync}
                className="w-full min-h-[46px] py-2.5 bg-[#004DB3] hover:bg-[#003d8f] disabled:bg-slate-200 text-white disabled:text-slate-400 font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${syncStatus.isSyncing ? 'animate-spin' : ''}`} />
                <span>{syncStatus.isSyncing ? 'Sincronizando...' : 'Sincronizar Ahora'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
