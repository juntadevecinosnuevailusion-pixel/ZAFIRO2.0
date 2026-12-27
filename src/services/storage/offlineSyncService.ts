// ============================================================================
// ZAFIRO 2.0 — SERVICIO DE SINCRONIZACIÓN OFFLINE & CONTROL DE CONFLICTOS
// Permite operar sin internet en patios/andenes, encola cambios en IndexedDB
// y sincroniza automáticamente al recuperar conectividad.
// ============================================================================

import { Dispatch } from '../../types';
import {
  indexedDbService,
  SyncQueueItem,
  SyncConflictRecord
} from './indexedDbService';

export interface OfflineSyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  conflictCount: number;
  storedPhotosCount: number;
  lastSyncAt: string | null;
  lastError: string | null;
  migratedKeysCount: number;
}

type StatusListener = (status: OfflineSyncStatus) => void;

class OfflineSyncService {
  private static instance: OfflineSyncService;
  private listeners = new Set<StatusListener>();
  private initialized = false;
  private status: OfflineSyncStatus = {
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isSyncing: false,
    pendingCount: 0,
    conflictCount: 0,
    storedPhotosCount: 0,
    lastSyncAt: null,
    lastError: null,
    migratedKeysCount: 0
  };

  private constructor() {}

  public static getInstance(): OfflineSyncService {
    if (!OfflineSyncService.instance) {
      OfflineSyncService.instance = new OfflineSyncService();
    }
    return OfflineSyncService.instance;
  }

  public getStatus(): OfflineSyncStatus {
    return { ...this.status };
  }

  public subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getStatus();
    this.listeners.forEach(fn => {
      try {
        fn(snap);
      } catch {
        // ignore listener errors
      }
    });
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    // 1. Migración no destructiva desde localStorage hacia IndexedDB
    const mig = await indexedDbService.migrateFromLocalStorage();
    this.status.migratedKeysCount = mig.migratedKeys;

    // 2. Recuperar contadores de operaciones pendientes, conflictos y fotos locales
    await this.refreshCounters();

    // 3. Escuchar cambios de conectividad del dispositivo móvil/tablet
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.status.isOnline = true;
        this.status.lastError = null;
        this.emit();
        this.syncNow();
      });

      window.addEventListener('offline', () => {
        this.status.isOnline = false;
        this.emit();
      });
    }

    // 4. Si hay conexión y pendientes recuperados, intentar sincronización inicial
    if (this.status.isOnline && this.status.pendingCount > 0) {
      this.syncNow();
    }
  }

  public async refreshCounters(): Promise<void> {
    const [queue, conflicts, photosCount] = await Promise.all([
      indexedDbService.getSyncQueue(),
      indexedDbService.getConflicts(),
      indexedDbService.getPhotosCount()
    ]);

    this.status.pendingCount = queue.length;
    this.status.conflictCount = conflicts.filter(c => !c.resolved).length;
    this.status.storedPhotosCount = photosCount;
    this.emit();
  }

  /**
   * Registra una actualización de operaciones en IndexedDB y en la cola de sincronización.
   */
  public async enqueueDispatchesSync(dispatches: Dispatch[], targetDispatchId?: string): Promise<void> {
    await indexedDbService.setKv('zafiro_dispatches', dispatches);

    const target = targetDispatchId
      ? dispatches.find(d => d.id === targetDispatchId)
      : dispatches[0];

    const item: SyncQueueItem = {
      id: `sync-dispatches-${targetDispatchId || 'all'}`,
      entityType: 'DISPATCHES_SNAPSHOT',
      entityId: targetDispatchId || 'ALL',
      operation: 'UPSERT',
      payload: { dispatches },
      baseVersion: target?.updatedAt,
      createdAt: new Date().toISOString(),
      retries: 0,
      status: 'PENDING'
    };

    await indexedDbService.enqueueSync(item);
    await this.refreshCounters();

    if (this.status.isOnline) {
      this.syncNow();
    }
  }

  /**
   * Sincroniza la cola pendiente con el servidor `/api/db` aplicando control de conflictos.
   */
  public async syncNow(): Promise<{ synced: number; conflicts: number; failed: number }> {
    if (this.status.isSyncing) return { synced: 0, conflicts: 0, failed: 0 };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.status.isOnline = false;
      this.emit();
      return { synced: 0, conflicts: 0, failed: 0 };
    }

    this.status.isSyncing = true;
    this.status.lastError = null;
    this.emit();

    let synced = 0;
    let conflicts = 0;
    let failed = 0;

    try {
      const queue = await indexedDbService.getSyncQueue();
      if (queue.length === 0) {
        this.status.isSyncing = false;
        this.emit();
        return { synced: 0, conflicts: 0, failed: 0 };
      }

      // Verificar estado remoto para detección conservadora de conflictos por updatedAt
      let remoteDispatches: Dispatch[] = [];
      try {
        const remoteResp = await fetch('/api/db', { method: 'GET' });
        if (remoteResp.ok) {
          const remoteJson = await remoteResp.json();
          if (Array.isArray(remoteJson?.data?.dispatches)) {
            remoteDispatches = remoteJson.data.dispatches;
          }
        }
      } catch {
        // Servidor no accesible en modo offline / preview
      }

      for (const item of queue) {
        try {
          if (item.entityType === 'DISPATCHES_SNAPSHOT' && Array.isArray(item.payload?.dispatches)) {
            // Detectar conflictos sin sobrescribir silenciosamente versiones remotas más recientes
            const localList: Dispatch[] = item.payload.dispatches;
            for (const localDisp of localList) {
              const remoteMatch = remoteDispatches.find(r => r && r.id === localDisp.id);
              if (
                remoteMatch?.updatedAt &&
                localDisp.updatedAt &&
                remoteMatch.updatedAt > localDisp.updatedAt &&
                remoteMatch.status !== localDisp.status
              ) {
                const conflictRecord: SyncConflictRecord = {
                  id: `conflict-${localDisp.id}-${Date.now()}`,
                  entityId: localDisp.id,
                  dispatchCorrelativo: localDisp.correlativo || localDisp.numeroInstructivo,
                  localUpdatedAt: localDisp.updatedAt,
                  remoteUpdatedAt: remoteMatch.updatedAt,
                  localPayload: localDisp,
                  remotePayload: remoteMatch,
                  detectedAt: new Date().toISOString(),
                  resolved: false
                };
                await indexedDbService.saveConflict(conflictRecord);
                conflicts++;
              }
            }
          }

          const resp = await fetch('/api/db', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item.payload)
          });

          if (resp.ok) {
            await indexedDbService.removeSyncItem(item.id);
            synced++;
          } else {
            throw new Error(`HTTP ${resp.status}`);
          }
        } catch (err: any) {
          failed++;
          await indexedDbService.enqueueSync({
            ...item,
            retries: (item.retries || 0) + 1,
            status: 'FAILED',
            lastError: err?.message || 'Sin acceso al servidor'
          });
          this.status.lastError = 'Operaciones guardadas localmente en IndexedDB; se sincronizarán al reconectar.';
        }
      }

      if (synced > 0) {
        this.status.lastSyncAt = new Date().toISOString();
      }
    } finally {
      this.status.isSyncing = false;
      await this.refreshCounters();
    }

    return { synced, conflicts, failed };
  }

  public async getActiveConflicts(): Promise<SyncConflictRecord[]> {
    const all = await indexedDbService.getConflicts();
    return all.filter(c => !c.resolved);
  }

  public async resolveConflict(
    conflictId: string,
    resolution: 'KEEP_LOCAL' | 'USE_REMOTE' | 'MERGED'
  ): Promise<void> {
    await indexedDbService.resolveConflict(conflictId, resolution);
    await this.refreshCounters();
  }
}

export const offlineSyncService = OfflineSyncService.getInstance();
