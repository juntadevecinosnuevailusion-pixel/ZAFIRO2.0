// ============================================================================
// ZAFIRO LOGISTIC & CARGO - REQUESTED PALLETS REPOSITORY
// “Logística y trazabilidad de fruta fresca”
// ============================================================================

import { IRequestedPalletRepository, IFolioHistoryRepository } from '../interfaces/IRepositories';
import { RequestedPallet, FolioHistoryEntry } from '../../types';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';

export class LocalStorageRequestedPalletRepository implements IRequestedPalletRepository {
  async getAll(): Promise<RequestedPallet[]> {
    return storageService.getItem<RequestedPallet[]>(STORAGE_KEYS.REQUESTED_PALLETS, []);
  }

  async getById(id: string): Promise<RequestedPallet | null> {
    const all = await this.getAll();
    return all.find(p => p.id === id) || null;
  }

  async getByDispatchId(dispatchId: string): Promise<RequestedPallet[]> {
    const all = await this.getAll();
    return all.filter(p => p.dispatchId === dispatchId || p.dispatchRequestId === dispatchId);
  }

  async getByFolio(folio: string, clientId?: string): Promise<RequestedPallet[]> {
    const all = await this.getAll();
    const cleanFolio = folio.trim().toUpperCase();
    return all.filter(p => {
      if (!p || !p.folio) return false;
      const match = p.folio.trim().toUpperCase() === cleanFolio;
      const matchClient = !clientId || p.clientId === clientId;
      return match && matchClient;
    });
  }

  async create(pallet: RequestedPallet): Promise<RequestedPallet> {
    const all = await this.getAll();
    all.push(pallet);
    storageService.setItem(STORAGE_KEYS.REQUESTED_PALLETS, all);
    return pallet;
  }

  async update(id: string, updates: Partial<RequestedPallet>): Promise<RequestedPallet> {
    const all = await this.getAll();
    const idx = all.findIndex(p => p.id === id);
    if (idx === -1) {
      throw new Error(`RequestedPallet con id ${id} no encontrado`);
    }
    const updated = {
      ...all[idx],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    all[idx] = updated;
    storageService.setItem(STORAGE_KEYS.REQUESTED_PALLETS, all);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(p => p.id !== id);
    storageService.setItem(STORAGE_KEYS.REQUESTED_PALLETS, filtered);
    return filtered.length !== all.length;
  }

  async saveAll(pallets: RequestedPallet[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.REQUESTED_PALLETS, pallets);
  }
}

export class LocalStorageFolioHistoryRepository implements IFolioHistoryRepository {
  async getAll(): Promise<FolioHistoryEntry[]> {
    return storageService.getItem<FolioHistoryEntry[]>(STORAGE_KEYS.FOLIO_HISTORY, []);
  }

  async getByFolio(folio: string, clientId?: string): Promise<FolioHistoryEntry[]> {
    const all = await this.getAll();
    const clean = folio.trim().toUpperCase();
    return all.filter(h => {
      if (!h || !h.folio) return false;
      const match = h.folio.trim().toUpperCase() === clean;
      const matchClient = !clientId || h.clientId === clientId;
      return match && matchClient;
    });
  }

  async create(entry: FolioHistoryEntry): Promise<FolioHistoryEntry> {
    const all = await this.getAll();
    all.push(entry);
    storageService.setItem(STORAGE_KEYS.FOLIO_HISTORY, all);
    return entry;
  }

  async saveAll(entries: FolioHistoryEntry[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.FOLIO_HISTORY, entries);
  }
}

export const requestedPalletRepository = new LocalStorageRequestedPalletRepository();
export const folioHistoryRepository = new LocalStorageFolioHistoryRepository();
