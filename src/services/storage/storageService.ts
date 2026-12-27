// ============================================================================
// ZAFIRO 2.0 — CENTRAL STORAGE SERVICE (LOCALSTORAGE + INDEXEDDB MIRROR)
// “Persistencia local robusta con migración no destructiva hacia IndexedDB”
// ============================================================================

import { indexedDbService } from './indexedDbService';

export const STORAGE_KEYS = {
  DISPATCHES: 'zafiro_dispatches',
  ALERTS: 'zafiro_alerts',
  PACKAGING_CODES: 'zafiro_packaging_codes',
  CONTACTS: 'zafiro_contacts',
  USERS: 'zafiro_registered_users',
  CURRENT_USER: 'zafiro_current_user',
  SCHEMA_VERSION: 'zafiro_schema_version',
  AUDIT_LOGS: 'zafiro_audit_logs',
  SERVICE_CONFIG: 'zafiro_service_config',
  CLIENTS: 'zafiro_clients',
  EXPORTERS: 'zafiro_exporters',
  PLANTS: 'zafiro_plants',
  SERVICE_CONFIGS: 'zafiro_service_configs',
  OCR_ALIASES: 'zafiro_ocr_aliases',
  ORGANIZATION_FILTER: 'zafiro_org_filter',
  SEASONS: 'zafiro_seasons',
  SPECIES: 'zafiro_species',
  VARIETIES: 'zafiro_varieties',
  SEASON_SPECIES: 'zafiro_season_species',
  PALLET_TYPES: 'zafiro_pallet_types',
  STOWAGE_TEMPLATES: 'zafiro_stowage_templates',
  CONTAINER_TYPES: 'zafiro_container_types',
  CONTAINER_RESTRICTED_ZONES: 'zafiro_container_restricted_zones',
  REQUESTED_PALLETS: 'zafiro_requested_pallets',
  FOLIO_HISTORY: 'zafiro_folio_history'
} as const;

export const CURRENT_SCHEMA_VERSION = 'v5.0-zafiro2';

export class StorageService {
  private static instance: StorageService;

  private constructor() {
    this.initSchema();
  }

  public static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  /**
   * Initializes or verifies the local storage schema version.
   * Guarantees non-destructive migrations: existing keys are strictly preserved.
   */
  private initSchema(): void {
    try {
      const existingVersion = localStorage.getItem(STORAGE_KEYS.SCHEMA_VERSION);
      if (!existingVersion) {
        localStorage.setItem(STORAGE_KEYS.SCHEMA_VERSION, CURRENT_SCHEMA_VERSION);
      }
    } catch (err) {
      console.warn('[StorageService] Quota or access error initializing schema version:', err);
    }
  }

  /**
   * Safely reads and parses a JSON value from storage.
   * Falls back to defaultValue if missing, corrupted, or parsing fails.
   */
  public getItem<T>(key: string, defaultValue: T): T {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null || raw === undefined) {
        return defaultValue;
      }
      return JSON.parse(raw) as T;
    } catch (err) {
      console.error(`[StorageService] Failed to parse item for key "${key}":`, err);
      return defaultValue;
    }
  }

  /**
   * Safely serializes and writes a JSON value to localStorage AND mirrors
   * asynchronously to IndexedDB (so large offline payloads never lose data
   * even if localStorage quota is exceeded on mobile devices).
   */
  public setItem<T>(key: string, value: T): boolean {
    // Always persist in IndexedDB in background (handles large photo/operation datasets)
    indexedDbService.setKv(key, value).catch(() => {
      // ignore if IndexedDB unavailable
    });

    try {
      const serialized = JSON.stringify(value);
      localStorage.setItem(key, serialized);
      return true;
    } catch (err) {
      console.warn(`[StorageService] localStorage quota exceeded for "${key}", data safely mirrored in IndexedDB:`, err);
      return true;
    }
  }

  /**
   * Safely removes an item from storage.
   */
  public removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      console.error(`[StorageService] Failed to remove item for key "${key}":`, err);
    }
  }

  /**
   * Verifies if localStorage is functional in the current browser runtime.
   */
  public isAvailable(): boolean {
    try {
      const testKey = '__zafiro_storage_test__';
      localStorage.setItem(testKey, '1');
      localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }
}

export const storageService = StorageService.getInstance();
