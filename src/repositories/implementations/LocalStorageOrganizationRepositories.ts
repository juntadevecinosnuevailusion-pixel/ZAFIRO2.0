// ============================================================================
// ZAFIRO LOGISTIC & CARGO - LOCAL STORAGE ORGANIZATION REPOSITORIES (FASE 3)
// Clients, Exporters, Plants, Service Configurations, OCR Aliases
// ============================================================================

import {
  IClientRepository,
  IExporterRepository,
  IPlantRepository,
  IServiceConfigRepository,
  IOcrAliasRepository
} from '../interfaces/IRepositories';
import {
  Client,
  Exporter,
  Plant,
  ServiceConfiguration,
  OcrFieldAlias
} from '../../types';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import {
  INITIAL_CLIENTS,
  INITIAL_EXPORTERS,
  INITIAL_PLANTS,
  INITIAL_SERVICE_CONFIGURATIONS,
  INITIAL_OCR_ALIASES
} from '../../data/initialOrganizations';

// ----------------------------------------------------------------------------
// 1. CLIENT REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageClientRepository implements IClientRepository {
  public async getAll(): Promise<Client[]> {
    const data = storageService.getItem<Client[]>(STORAGE_KEYS.CLIENTS, INITIAL_CLIENTS);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_CLIENTS;
  }

  public async getById(id: string): Promise<Client | null> {
    const all = await this.getAll();
    return all.find(c => c.id === id) || null;
  }

  public async create(client: Client): Promise<Client> {
    const all = await this.getAll();
    const updated = [client, ...all.filter(c => c.id !== client.id)];
    await this.saveAll(updated);
    return client;
  }

  public async update(id: string, updates: Partial<Client>): Promise<Client> {
    const all = await this.getAll();
    const existing = all.find(c => c.id === id);
    if (!existing) {
      throw new Error(`[ClientRepository] Client "${id}" not found.`);
    }
    const updated: Client = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    const list = all.map(c => (c.id === id ? updated : c));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(c => c.id !== id);
    if (filtered.length !== all.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(clients: Client[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.CLIENTS, clients);
  }
}

// ----------------------------------------------------------------------------
// 2. EXPORTER REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageExporterRepository implements IExporterRepository {
  public async getAll(): Promise<Exporter[]> {
    const data = storageService.getItem<Exporter[]>(STORAGE_KEYS.EXPORTERS, INITIAL_EXPORTERS);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_EXPORTERS;
  }

  public async getById(id: string): Promise<Exporter | null> {
    const all = await this.getAll();
    return all.find(e => e && e.id === id) || null;
  }

  public async getByClientId(clientId: string): Promise<Exporter[]> {
    const all = await this.getAll();
    return all.filter(e => e && e.clientId === clientId);
  }

  public async create(exporter: Exporter): Promise<Exporter> {
    const all = await this.getAll();
    const updated = [exporter, ...all.filter(e => e.id !== exporter.id)];
    await this.saveAll(updated);
    return exporter;
  }

  public async update(id: string, updates: Partial<Exporter>): Promise<Exporter> {
    const all = await this.getAll();
    const existing = all.find(e => e.id === id);
    if (!existing) {
      throw new Error(`[ExporterRepository] Exporter "${id}" not found.`);
    }
    const updated: Exporter = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    const list = all.map(e => (e.id === id ? updated : e));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(e => e.id !== id);
    if (filtered.length !== all.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(exporters: Exporter[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.EXPORTERS, exporters);
  }
}

// ----------------------------------------------------------------------------
// 3. PLANT REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStoragePlantRepository implements IPlantRepository {
  public async getAll(): Promise<Plant[]> {
    const data = storageService.getItem<Plant[]>(STORAGE_KEYS.PLANTS, INITIAL_PLANTS);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_PLANTS;
  }

  public async getById(id: string): Promise<Plant | null> {
    const all = await this.getAll();
    return all.find(p => p && p.id === id) || null;
  }

  public async getByExporterId(exporterId: string): Promise<Plant[]> {
    const all = await this.getAll();
    return all.filter(p => p && p.exporterId === exporterId);
  }

  public async getByClientId(clientId: string): Promise<Plant[]> {
    const all = await this.getAll();
    return all.filter(p => p && p.clientId === clientId);
  }

  public async create(plant: Plant): Promise<Plant> {
    const all = await this.getAll();
    const updated = [plant, ...all.filter(p => p.id !== plant.id)];
    await this.saveAll(updated);
    return plant;
  }

  public async update(id: string, updates: Partial<Plant>): Promise<Plant> {
    const all = await this.getAll();
    const existing = all.find(p => p.id === id);
    if (!existing) {
      throw new Error(`[PlantRepository] Plant "${id}" not found.`);
    }
    const updated: Plant = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    const list = all.map(p => (p.id === id ? updated : p));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(p => p.id !== id);
    if (filtered.length !== all.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(plants: Plant[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.PLANTS, plants);
  }
}

// ----------------------------------------------------------------------------
// 4. SERVICE CONFIGURATION REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageServiceConfigRepository implements IServiceConfigRepository {
  public async getAll(): Promise<ServiceConfiguration[]> {
    const data = storageService.getItem<ServiceConfiguration[]>(
      STORAGE_KEYS.SERVICE_CONFIGS,
      INITIAL_SERVICE_CONFIGURATIONS
    );
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_SERVICE_CONFIGURATIONS;
  }

  public async getById(id: string): Promise<ServiceConfiguration | null> {
    const all = await this.getAll();
    return all.find(s => s.id === id) || null;
  }

  public async getByPlantId(plantId: string): Promise<ServiceConfiguration | null> {
    const all = await this.getAll();
    return all.find(s => s.plantId === plantId && s.active) || all.find(s => s.plantId === plantId) || null;
  }

  public async create(config: ServiceConfiguration): Promise<ServiceConfiguration> {
    const all = await this.getAll();
    const updated = [config, ...all.filter(s => s.id !== config.id)];
    await this.saveAll(updated);
    return config;
  }

  public async update(id: string, updates: Partial<ServiceConfiguration>): Promise<ServiceConfiguration> {
    const all = await this.getAll();
    const existing = all.find(s => s.id === id);
    if (!existing) {
      throw new Error(`[ServiceConfigRepository] Configuration "${id}" not found.`);
    }
    const updated: ServiceConfiguration = { ...existing, ...updates };
    const list = all.map(s => (s.id === id ? updated : s));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(s => s.id !== id);
    if (filtered.length !== all.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(configs: ServiceConfiguration[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.SERVICE_CONFIGS, configs);
  }
}

// ----------------------------------------------------------------------------
// 5. OCR FIELD ALIAS REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageOcrAliasRepository implements IOcrAliasRepository {
  public async getAll(): Promise<OcrFieldAlias[]> {
    const data = storageService.getItem<OcrFieldAlias[]>(STORAGE_KEYS.OCR_ALIASES, INITIAL_OCR_ALIASES);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_OCR_ALIASES;
  }

  public async getByPlantId(plantId: string): Promise<OcrFieldAlias[]> {
    const all = await this.getAll();
    return all.filter(a => a.plantId === plantId && a.active);
  }

  public async create(alias: OcrFieldAlias): Promise<OcrFieldAlias> {
    const all = await this.getAll();
    const updated = [alias, ...all.filter(a => a.id !== alias.id)];
    await this.saveAll(updated);
    return alias;
  }

  public async update(id: string, updates: Partial<OcrFieldAlias>): Promise<OcrFieldAlias> {
    const all = await this.getAll();
    const existing = all.find(a => a.id === id);
    if (!existing) {
      throw new Error(`[OcrAliasRepository] Alias "${id}" not found.`);
    }
    const updated: OcrFieldAlias = { ...existing, ...updates };
    const list = all.map(a => (a.id === id ? updated : a));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(a => a.id !== id);
    if (filtered.length !== all.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(aliases: OcrFieldAlias[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.OCR_ALIASES, aliases);
  }
}
