// ============================================================================
// ZAFIRO 2.0 — PERSISTENCIA LOCAL ROBUSTA CON INDEXEDDB (OFFLINE-FIRST)
// Almacena operaciones, fotografías en blobs, cola de sincronización y conflictos.
// Incluye migración automática NO destructiva desde localStorage.
// ============================================================================

export const IDB_NAME = 'ZAFIRO_OFFLINE_DB';
export const IDB_VERSION = 1;

export const IDB_STORES = {
  KV: 'kv_store',
  PHOTOS: 'photo_blobs',
  SYNC_QUEUE: 'sync_queue',
  CONFLICTS: 'conflicts'
} as const;

export interface StoredPhotoRecord {
  id: string;
  dispatchId: string;
  stage: string;
  label: string;
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'DISPATCHES_SNAPSHOT' | 'DISPATCH' | 'ALERT' | 'PHOTO';
  entityId: string;
  operation: 'UPSERT' | 'DELETE';
  payload: any;
  baseVersion?: string;
  createdAt: string;
  retries: number;
  status: 'PENDING' | 'SYNCING' | 'FAILED' | 'CONFLICT';
  lastError?: string;
}

export interface SyncConflictRecord {
  id: string;
  entityId: string;
  dispatchCorrelativo?: string;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  localPayload: any;
  remotePayload: any;
  detectedAt: string;
  resolved: boolean;
  resolution?: 'KEEP_LOCAL' | 'USE_REMOTE' | 'MERGED';
}

const MIGRATION_FLAG_KEY = 'zafiro_idb_migrated_v1';

class IndexedDbService {
  private static instance: IndexedDbService;
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  private constructor() {}

  public static getInstance(): IndexedDbService {
    if (!IndexedDbService.instance) {
      IndexedDbService.instance = new IndexedDbService();
    }
    return IndexedDbService.instance;
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  }

  public open(): Promise<IDBDatabase | null> {
    if (!this.isSupported()) return Promise.resolve(null);
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise(resolve => {
      try {
        const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(IDB_STORES.KV)) {
            db.createObjectStore(IDB_STORES.KV, { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains(IDB_STORES.PHOTOS)) {
            const photoStore = db.createObjectStore(IDB_STORES.PHOTOS, { keyPath: 'id' });
            photoStore.createIndex('dispatchId', 'dispatchId', { unique: false });
          }
          if (!db.objectStoreNames.contains(IDB_STORES.SYNC_QUEUE)) {
            const queueStore = db.createObjectStore(IDB_STORES.SYNC_QUEUE, { keyPath: 'id' });
            queueStore.createIndex('status', 'status', { unique: false });
          }
          if (!db.objectStoreNames.contains(IDB_STORES.CONFLICTS)) {
            db.createObjectStore(IDB_STORES.CONFLICTS, { keyPath: 'id' });
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
          console.warn('[IndexedDbService] No se pudo abrir IndexedDB:', request.error);
          resolve(null);
        };
      } catch (err) {
        console.warn('[IndexedDbService] Error abriendo IndexedDB:', err);
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  // --------------------------------------------------------------------------
  // KV STORE (Colecciones principales)
  // --------------------------------------------------------------------------
  public async setKv<T>(key: string, value: T): Promise<boolean> {
    const db = await this.open();
    if (!db) return false;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.KV, 'readwrite');
        tx.objectStore(IDB_STORES.KV).put({
          key,
          value,
          updatedAt: new Date().toISOString()
        });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  public async getKv<T>(key: string): Promise<T | null> {
    const db = await this.open();
    if (!db) return null;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.KV, 'readonly');
        const req = tx.objectStore(IDB_STORES.KV).get(key);
        req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  /**
   * Migración automática y NO DESTRUCTIVA desde localStorage hacia IndexedDB.
   * Conserva intactos los datos en localStorage para evitar cualquier pérdida.
   */
  public async migrateFromLocalStorage(): Promise<{ migratedKeys: number; alreadyMigrated: boolean }> {
    if (!this.isSupported() || typeof localStorage === 'undefined') {
      return { migratedKeys: 0, alreadyMigrated: false };
    }

    const already = await this.getKv<string>(MIGRATION_FLAG_KEY);
    if (already) {
      return { migratedKeys: 0, alreadyMigrated: true };
    }

    let count = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('zafiro_')) continue;
        const raw = localStorage.getItem(key);
        if (raw === null) continue;
        try {
          const parsed = JSON.parse(raw);
          const existingInIdb = await this.getKv(key);
          if (existingInIdb === null) {
            await this.setKv(key, parsed);
            count++;
          }
        } catch {
          await this.setKv(key, raw);
          count++;
        }
      }
      await this.setKv(MIGRATION_FLAG_KEY, new Date().toISOString());
    } catch (err) {
      console.warn('[IndexedDbService] Error durante migración desde localStorage:', err);
    }

    return { migratedKeys: count, alreadyMigrated: false };
  }

  // --------------------------------------------------------------------------
  // PHOTO BLOBS (Almacenamiento eficiente de fotografías en terreno)
  // --------------------------------------------------------------------------
  public async savePhotoDataUrl(
    dispatchId: string,
    stage: string,
    label: string,
    dataUrl: string
  ): Promise<string | null> {
    const db = await this.open();
    if (!db) return null;

    try {
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const id = `photo-${dispatchId}-${stage}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const record: StoredPhotoRecord = {
        id,
        dispatchId,
        stage,
        label,
        blob,
        mimeType: blob.type || 'image/jpeg',
        sizeBytes: blob.size,
        createdAt: new Date().toISOString()
      };

      const ok = await new Promise<boolean>(resolve => {
        const tx = db.transaction(IDB_STORES.PHOTOS, 'readwrite');
        tx.objectStore(IDB_STORES.PHOTOS).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });

      return ok ? id : null;
    } catch (err) {
      console.warn('[IndexedDbService] Error guardando foto en IndexedDB:', err);
      return null;
    }
  }

  public async getPhotosCount(): Promise<number> {
    const db = await this.open();
    if (!db) return 0;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.PHOTOS, 'readonly');
        const req = tx.objectStore(IDB_STORES.PHOTOS).count();
        req.onsuccess = () => resolve(req.result || 0);
        req.onerror = () => resolve(0);
      } catch {
        resolve(0);
      }
    });
  }

  // --------------------------------------------------------------------------
  // SYNC QUEUE (Cola persistente de sincronización offline)
  // --------------------------------------------------------------------------
  public async enqueueSync(item: SyncQueueItem): Promise<boolean> {
    const db = await this.open();
    if (!db) return false;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.SYNC_QUEUE, 'readwrite');
        tx.objectStore(IDB_STORES.SYNC_QUEUE).put(item);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  public async getSyncQueue(): Promise<SyncQueueItem[]> {
    const db = await this.open();
    if (!db) return [];
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.SYNC_QUEUE, 'readonly');
        const req = tx.objectStore(IDB_STORES.SYNC_QUEUE).getAll();
        req.onsuccess = () => resolve((req.result as SyncQueueItem[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  public async removeSyncItem(id: string): Promise<boolean> {
    const db = await this.open();
    if (!db) return false;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.SYNC_QUEUE, 'readwrite');
        tx.objectStore(IDB_STORES.SYNC_QUEUE).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  // --------------------------------------------------------------------------
  // CONFLICTS STORE (Control de conflictos de sincronización)
  // --------------------------------------------------------------------------
  public async saveConflict(conflict: SyncConflictRecord): Promise<boolean> {
    const db = await this.open();
    if (!db) return false;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.CONFLICTS, 'readwrite');
        tx.objectStore(IDB_STORES.CONFLICTS).put(conflict);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  public async getConflicts(): Promise<SyncConflictRecord[]> {
    const db = await this.open();
    if (!db) return [];
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORES.CONFLICTS, 'readonly');
        const req = tx.objectStore(IDB_STORES.CONFLICTS).getAll();
        req.onsuccess = () => resolve((req.result as SyncConflictRecord[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  public async resolveConflict(
    id: string,
    resolution: 'KEEP_LOCAL' | 'USE_REMOTE' | 'MERGED'
  ): Promise<boolean> {
    const conflicts = await this.getConflicts();
    const target = conflicts.find(c => c.id === id);
    if (!target) return false;
    target.resolved = true;
    target.resolution = resolution;
    return this.saveConflict(target);
  }
}

export const indexedDbService = IndexedDbService.getInstance();
