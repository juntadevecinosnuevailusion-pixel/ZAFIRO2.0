// ============================================================================
// ZAFIRO LOGISTIC & CARGO - LOCAL STORAGE SEASON & MULTI-SPECIES REPOSITORIES (FASE 4.1)
// SeasonCycles, Species, Varieties, SeasonSpecies
// ============================================================================

import {
  ISeasonCycleRepository,
  ISpeciesRepository,
  IVarietyRepository,
  ISeasonSpeciesRepository
} from '../interfaces/IRepositories';
import {
  SeasonCycle,
  Species,
  Variety,
  SeasonSpecies
} from '../../types';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import {
  INITIAL_SEASON_CYCLES,
  INITIAL_SPECIES,
  INITIAL_VARIETIES,
  INITIAL_SEASON_SPECIES
} from '../../data/initialSeasonsAndSpecies';

// ----------------------------------------------------------------------------
// 1. SEASON CYCLE REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageSeasonCycleRepository implements ISeasonCycleRepository {
  public async getAll(): Promise<SeasonCycle[]> {
    const data = storageService.getItem<SeasonCycle[]>(STORAGE_KEYS.SEASONS, INITIAL_SEASON_CYCLES);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_SEASON_CYCLES;
  }

  public async getById(id: string): Promise<SeasonCycle | null> {
    const all = await this.getAll();
    return all.find(s => s.id === id) || null;
  }

  public async getActive(): Promise<SeasonCycle | null> {
    const all = await this.getAll();
    return all.find(s => s.status === 'ACTIVA') || all[0] || null;
  }

  public async getByClient(clientId: string): Promise<SeasonCycle[]> {
    const all = await this.getAll();
    return all.filter(s => s && (!s.clientId || s.clientId === clientId));
  }

  public async create(season: SeasonCycle): Promise<SeasonCycle> {
    const all = await this.getAll();
    const updated = [season, ...all.filter(s => s.id !== season.id)];
    await this.saveAll(updated);
    return season;
  }

  public async update(id: string, updates: Partial<SeasonCycle>): Promise<SeasonCycle> {
    const all = await this.getAll();
    const existing = all.find(s => s.id === id);
    if (!existing) {
      throw new Error(`[SeasonCycleRepository] Season cycle "${id}" not found.`);
    }
    const updated: SeasonCycle = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    const list = all.map(s => (s.id === id ? updated : s));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(s => s.id !== id);
    await this.saveAll(filtered);
    return true;
  }

  public async saveAll(seasons: SeasonCycle[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.SEASONS, seasons);
  }
}

// ----------------------------------------------------------------------------
// 2. SPECIES REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageSpeciesRepository implements ISpeciesRepository {
  public async getAll(): Promise<Species[]> {
    const data = storageService.getItem<Species[]>(STORAGE_KEYS.SPECIES, INITIAL_SPECIES);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_SPECIES;
  }

  public async getById(id: string): Promise<Species | null> {
    const all = await this.getAll();
    return all.find(s => s.id === id) || null;
  }

  public async getByCode(code: string): Promise<Species | null> {
    const all = await this.getAll();
    const upper = code.trim().toUpperCase();
    return all.find(s => s.code.toUpperCase() === upper) || null;
  }

  public async create(species: Species): Promise<Species> {
    const all = await this.getAll();
    const updated = [species, ...all.filter(s => s.id !== species.id)];
    await this.saveAll(updated);
    return species;
  }

  public async update(id: string, updates: Partial<Species>): Promise<Species> {
    const all = await this.getAll();
    const existing = all.find(s => s.id === id);
    if (!existing) {
      throw new Error(`[SpeciesRepository] Species "${id}" not found.`);
    }
    const updated: Species = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    const list = all.map(s => (s.id === id ? updated : s));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(s => s.id !== id);
    await this.saveAll(filtered);
    return true;
  }

  public async saveAll(speciesList: Species[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.SPECIES, speciesList);
  }
}

// ----------------------------------------------------------------------------
// 3. VARIETY REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageVarietyRepository implements IVarietyRepository {
  public async getAll(): Promise<Variety[]> {
    const data = storageService.getItem<Variety[]>(STORAGE_KEYS.VARIETIES, INITIAL_VARIETIES);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_VARIETIES;
  }

  public async getById(id: string): Promise<Variety | null> {
    const all = await this.getAll();
    return all.find(v => v.id === id) || null;
  }

  public async getBySpeciesId(speciesId: string): Promise<Variety[]> {
    const all = await this.getAll();
    return all.filter(v => v.speciesId === speciesId && v.active);
  }

  public async create(variety: Variety): Promise<Variety> {
    const all = await this.getAll();
    const updated = [variety, ...all.filter(v => v.id !== variety.id)];
    await this.saveAll(updated);
    return variety;
  }

  public async update(id: string, updates: Partial<Variety>): Promise<Variety> {
    const all = await this.getAll();
    const existing = all.find(v => v.id === id);
    if (!existing) {
      throw new Error(`[VarietyRepository] Variety "${id}" not found.`);
    }
    const updated: Variety = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    const list = all.map(v => (v.id === id ? updated : v));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(v => v.id !== id);
    await this.saveAll(filtered);
    return true;
  }

  public async saveAll(varieties: Variety[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.VARIETIES, varieties);
  }
}

// ----------------------------------------------------------------------------
// 4. SEASON-SPECIES REPOSITORY
// ----------------------------------------------------------------------------
export class LocalStorageSeasonSpeciesRepository implements ISeasonSpeciesRepository {
  public async getAll(): Promise<SeasonSpecies[]> {
    const data = storageService.getItem<SeasonSpecies[]>(STORAGE_KEYS.SEASON_SPECIES, INITIAL_SEASON_SPECIES);
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_SEASON_SPECIES;
  }

  public async getBySeasonCycleId(seasonCycleId: string): Promise<SeasonSpecies[]> {
    const all = await this.getAll();
    return all.filter(ss => ss.seasonCycleId === seasonCycleId && ss.active);
  }

  public async getBySpeciesId(speciesId: string): Promise<SeasonSpecies[]> {
    const all = await this.getAll();
    return all.filter(ss => ss.speciesId === speciesId && ss.active);
  }

  public async create(seasonSpecies: SeasonSpecies): Promise<SeasonSpecies> {
    const all = await this.getAll();
    const updated = [seasonSpecies, ...all.filter(ss => ss.id !== seasonSpecies.id)];
    await this.saveAll(updated);
    return seasonSpecies;
  }

  public async update(id: string, updates: Partial<SeasonSpecies>): Promise<SeasonSpecies> {
    const all = await this.getAll();
    const existing = all.find(ss => ss.id === id);
    if (!existing) {
      throw new Error(`[SeasonSpeciesRepository] Item "${id}" not found.`);
    }
    const updated: SeasonSpecies = { ...existing, ...updates };
    const list = all.map(ss => (ss.id === id ? updated : ss));
    await this.saveAll(list);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(ss => ss.id !== id);
    await this.saveAll(filtered);
    return true;
  }

  public async saveAll(items: SeasonSpecies[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.SEASON_SPECIES, items);
  }
}
