// ============================================================================
// ZAFIRO LOGISTIC & CARGO - CENTRAL STORAGE SERVICE (FASE 2)
// “Logística y trazabilidad de fruta fresca”
// ============================================================================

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
  FOLIO_HISTORY: 'zafiro_folio_history',
  // GESTIÓN DE FRÍO (FASE 1)
  PRODUCTIVE_PALLETS: 'zafiro_productive_pallets',
  PALLET_VALIDATIONS: 'zafiro_pallet_validations',
  REPALLETIZATIONS: 'zafiro_repalletizations',
  PRECOOL_SESSIONS: 'zafiro_precool_sessions',
  PALLET_EVENTS: 'zafiro_pallet_events',
  // PLANIMETRÍA Y GESTIÓN DE CÁMARAS
  FRIGO_CAMERAS: 'zafiro_frigo_cameras',
  CAMERA_FLOORS: 'zafiro_camera_floors',
  CAMERA_SECTORS: 'zafiro_camera_sectors',
  CAMERA_ELEMENTS: 'zafiro_camera_elements',
  CAMERA_MOVEMENTS: 'zafiro_camera_movements'
} as const;

export const CURRENT_SCHEMA_VERSION = 'v4.1';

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
      if (typeof localStorage === 'undefined') return;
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
      if (typeof localStorage === 'undefined') return defaultValue;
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
   * Safely serializes and writes a JSON value to storage.
   * Traps QuotaExceededError and returns boolean status.
   */
  public setItem<T>(key: string, value: T): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      const serialized = JSON.stringify(value);
      localStorage.setItem(key, serialized);
      return true;
    } catch (err) {
      console.error(`[StorageService] Failed to write item for key "${key}":`, err);
      return false;
    }
  }

  /**
   * Safely removes an item from storage.
   */
  public removeItem(key: string): void {
    try {
      if (typeof localStorage === 'undefined') return;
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
      if (typeof localStorage === 'undefined') return false;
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
