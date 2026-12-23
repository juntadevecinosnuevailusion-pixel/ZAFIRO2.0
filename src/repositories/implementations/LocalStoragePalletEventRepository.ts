/**
 * ZAFIRO GESTIÓN DE FRÍO — LOCAL STORAGE PALLET EVENT REPOSITORY
 * Adaptador de almacenamiento para trazabilidad e historial inmutable de eventos por folio.
 */

import { IPalletEventRepository } from '../interfaces/IRepositories';
import { PalletColdEvent } from '../../types/GestionFrio';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_PALLET_EVENTS } from '../../data/initialGestionFrioData';

export class LocalStoragePalletEventRepository implements IPalletEventRepository {
  private getStorage(): PalletColdEvent[] {
    const data = storageService.getItem<PalletColdEvent[]>(
      STORAGE_KEYS.PALLET_EVENTS,
      []
    );
    return Array.isArray(data) ? data : [];
  }

  public async getAll(filter?: {
    clientId?: string;
    plantId?: string;
    folio?: string;
  }): Promise<PalletColdEvent[]> {
    let items = this.getStorage();
    if (filter?.clientId && filter.clientId !== 'ALL') {
      items = items.filter(e => e.clientId === filter.clientId);
    }
    if (filter?.plantId && filter.plantId !== 'ALL') {
      items = items.filter(e => e.plantId === filter.plantId);
    }
    if (filter?.folio) {
      const clean = String(filter.folio).trim().toUpperCase();
      items = items.filter(e => String(e.folio).trim().toUpperCase() === clean);
    }
    return items;
  }

  public async getByFolio(folio: string): Promise<PalletColdEvent[]> {
    const clean = String(folio).trim().toUpperCase();
    const items = this.getStorage();
    return items
      .filter(e => String(e.folio).trim().toUpperCase() === clean)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  public async create(event: PalletColdEvent): Promise<PalletColdEvent> {
    const items = this.getStorage();
    const newEvent: PalletColdEvent = {
      ...event,
      folio: String(event.folio).trim(),
      id: event.id || `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: event.timestamp || new Date().toISOString()
    };
    items.unshift(newEvent);
    await this.saveAll(items);
    return newEvent;
  }

  public async saveAll(events: PalletColdEvent[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.PALLET_EVENTS, events);
  }
}

export const palletEventRepository = new LocalStoragePalletEventRepository();
