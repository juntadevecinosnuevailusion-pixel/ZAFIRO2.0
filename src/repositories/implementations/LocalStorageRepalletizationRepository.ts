/**
 * ZAFIRO GESTIÓN DE FRÍO — LOCAL STORAGE REPALLETIZATION REPOSITORY
 * Adaptador de almacenamiento para operaciones de repaletizaje, fusión y división de folios.
 */

import { IRepalletizationRepository } from '../interfaces/IRepositories';
import { RepalletizationRecord } from '../../types/GestionFrio';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_REPALLETIZATIONS } from '../../data/initialGestionFrioData';

export class LocalStorageRepalletizationRepository implements IRepalletizationRepository {
  private getStorage(): RepalletizationRecord[] {
    const data = storageService.getItem<RepalletizationRecord[]>(
      STORAGE_KEYS.REPALLETIZATIONS,
      []
    );
    return Array.isArray(data) ? data : [];
  }

  public async getAll(filter?: { clientId?: string; plantId?: string }): Promise<RepalletizationRecord[]> {
    let items = this.getStorage();
    if (filter?.clientId && filter.clientId !== 'ALL') {
      items = items.filter(r => r.clientId === filter.clientId);
    }
    if (filter?.plantId && filter.plantId !== 'ALL') {
      items = items.filter(r => r.plantId === filter.plantId);
    }
    return items;
  }

  public async getById(id: string): Promise<RepalletizationRecord | null> {
    const items = this.getStorage();
    return items.find(r => r.id === id) || null;
  }

  public async getByFolio(folio: string): Promise<RepalletizationRecord[]> {
    const cleanFolio = String(folio).trim().toUpperCase();
    const items = this.getStorage();
    return items.filter(
      r =>
        r.foliosOrigen.some(f => String(f).trim().toUpperCase() === cleanFolio) ||
        r.foliosGenerados.some(f => String(f).trim().toUpperCase() === cleanFolio)
    );
  }

  public async create(record: RepalletizationRecord): Promise<RepalletizationRecord> {
    const items = this.getStorage();
    const newItem: RepalletizationRecord = {
      ...record,
      id: record.id || `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: record.createdAt || new Date().toISOString()
    };
    items.unshift(newItem);
    await this.saveAll(items);
    return newItem;
  }

  public async saveAll(records: RepalletizationRecord[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.REPALLETIZATIONS, records);
  }
}

export const repalletizationRepository = new LocalStorageRepalletizationRepository();
