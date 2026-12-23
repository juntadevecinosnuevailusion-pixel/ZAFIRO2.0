/**
 * ZAFIRO GESTIÓN DE FRÍO — LOCAL STORAGE PALLET VALIDATION REPOSITORY
 * Adaptador de almacenamiento para validaciones de calidad, temperatura y condición SAG.
 */

import { IPalletValidationRepository } from '../interfaces/IRepositories';
import { PalletValidation } from '../../types/GestionFrio';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_PALLET_VALIDATIONS } from '../../data/initialGestionFrioData';

export class LocalStoragePalletValidationRepository implements IPalletValidationRepository {
  private getStorage(): PalletValidation[] {
    const data = storageService.getItem<PalletValidation[]>(
      STORAGE_KEYS.PALLET_VALIDATIONS,
      []
    );
    return Array.isArray(data) ? data : [];
  }

  public async getAll(filter?: {
    clientId?: string;
    plantId?: string;
    resultado?: string;
  }): Promise<PalletValidation[]> {
    let items = this.getStorage();
    if (filter?.clientId && filter.clientId !== 'ALL') {
      items = items.filter(v => v.clientId === filter.clientId);
    }
    if (filter?.plantId && filter.plantId !== 'ALL') {
      items = items.filter(v => v.plantId === filter.plantId);
    }
    if (filter?.resultado && filter.resultado !== 'ALL') {
      items = items.filter(v => v.resultado === filter.resultado);
    }
    return items;
  }

  public async getById(id: string): Promise<PalletValidation | null> {
    const items = this.getStorage();
    return items.find(v => v.id === id) || null;
  }

  public async getByFolio(folio: string): Promise<PalletValidation[]> {
    const cleanFolio = String(folio).trim().toUpperCase();
    const items = this.getStorage();
    return items.filter(v => String(v.folio).trim().toUpperCase() === cleanFolio);
  }

  public async getLatestByFolio(folio: string): Promise<PalletValidation | null> {
    const list = await this.getByFolio(folio);
    if (list.length === 0) return null;
    list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return list[0];
  }

  public async create(validation: PalletValidation): Promise<PalletValidation> {
    const items = this.getStorage();
    const newItem: PalletValidation = {
      ...validation,
      folio: String(validation.folio).trim(),
      id: validation.id || `val-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: validation.timestamp || new Date().toISOString()
    };
    items.unshift(newItem);
    await this.saveAll(items);
    return newItem;
  }

  public async update(id: string, updates: Partial<PalletValidation>): Promise<PalletValidation> {
    const items = this.getStorage();
    const idx = items.findIndex(v => v.id === id);
    if (idx === -1) {
      throw new Error(`Validación ${id} no encontrada.`);
    }
    items[idx] = { ...items[idx], ...updates };
    await this.saveAll(items);
    return items[idx];
  }

  public async delete(id: string): Promise<boolean> {
    const items = this.getStorage();
    const filtered = items.filter(v => v.id !== id);
    if (filtered.length !== items.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(validations: PalletValidation[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.PALLET_VALIDATIONS, validations);
  }
}

export const palletValidationRepository = new LocalStoragePalletValidationRepository();
