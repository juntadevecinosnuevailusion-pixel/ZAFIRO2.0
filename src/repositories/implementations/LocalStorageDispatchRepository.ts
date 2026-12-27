// ============================================================================
// ZAFIRO LOGISTIC & CARGO - LOCAL STORAGE DISPATCH REPOSITORY (FASE 2)
// Prepared for seamless future switch to DatabaseDispatchRepository
// ============================================================================

import { IDispatchRepository } from '../interfaces/IRepositories';
import { Dispatch } from '../../types';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_DISPATCHES } from '../../data/initialData';

export class LocalStorageDispatchRepository implements IDispatchRepository {
  public async getAll(): Promise<Dispatch[]> {
    const data = storageService.getItem<Dispatch[]>(STORAGE_KEYS.DISPATCHES, INITIAL_DISPATCHES);
    const list = Array.isArray(data) && data.length > 0 ? data : INITIAL_DISPATCHES;

    // Non-destructive auto-migration for FASE 3: ensure clientId, exporterId, plantId exist
    let migrated = false;
    const verified = list
      .filter((d): d is Dispatch => Boolean(d))
      .map(d => {
        if (!d.clientId || !d.plantId || !d.exporterId) {
          migrated = true;
          const isHuaquen = (d.exportadora || '').toUpperCase().includes('HUAQUEN') || d.id === 'dsp-0007';
          const isRomeral = d.id === 'dsp-0008';
          return {
            ...d,
            clientId: d.clientId || 'cli-01',
            clientName: d.clientName || 'FRUTAS DEL VALLE S.A.',
            exporterId: d.exporterId || (isHuaquen ? 'exp-02' : 'exp-01'),
            exporterName: d.exporterName || (isHuaquen ? 'HUAQUÉN EXPORT SPA' : 'EXPORTADORA SAN FRANCISCO S.A.'),
            plantId: d.plantId || (isHuaquen ? 'plt-sanfernando' : isRomeral ? 'plt-romeral' : 'plt-curico'),
            plantName: d.plantName || (isHuaquen ? 'PLANTA SAN FERNANDO - PACKING EL TAMBO' : isRomeral ? 'PLANTA ROMERAL - PACKING SUR' : 'PLANTA CURICÓ - CENTRAL FRUTÍCOLA'),
            plantCode: d.plantCode || (isHuaquen ? 'CSG-2204' : isRomeral ? 'CSG-1108' : 'CSG-1102'),
            serviceConfigurationId: d.serviceConfigurationId || (isHuaquen ? 'srv-sanfernando-maritimo' : isRomeral ? 'srv-romeral-multimodal' : 'srv-curico-maritimo')
          };
        }
        return d;
      });

    if (migrated) {
      storageService.setItem(STORAGE_KEYS.DISPATCHES, verified);
    }
    return verified;
  }

  public async getById(id: string): Promise<Dispatch | null> {
    const all = await this.getAll();
    return all.find(d => d && d.id === id) || null;
  }

  public async getByCorrelativo(correlativo: string): Promise<Dispatch | null> {
    const all = await this.getAll();
    return all.find(d => d && d.correlativo === correlativo) || null;
  }

  public async getByClient(clientId: string): Promise<Dispatch[]> {
    const all = await this.getAll();
    return all.filter(d => d && d.clientId === clientId);
  }

  public async getByExporter(exporterId: string): Promise<Dispatch[]> {
    const all = await this.getAll();
    return all.filter(d => d && d.exporterId === exporterId);
  }

  public async getByPlant(plantId: string): Promise<Dispatch[]> {
    const all = await this.getAll();
    return all.filter(d => d && d.plantId === plantId);
  }

  public async create(dispatch: Dispatch): Promise<Dispatch> {
    const all = await this.getAll();
    const existingIndex = all.findIndex(d => d.id === dispatch.id);
    let updated: Dispatch[];
    if (existingIndex >= 0) {
      updated = all.map(d => (d.id === dispatch.id ? dispatch : d));
    } else {
      updated = [dispatch, ...all];
    }
    await this.saveAll(updated);
    return dispatch;
  }

  public async update(id: string, updates: Partial<Dispatch>): Promise<Dispatch> {
    const all = await this.getAll();
    const existing = all.find(d => d.id === id);
    if (!existing) {
      throw new Error(`[DispatchRepository] Dispatch with id "${id}" not found.`);
    }
    const updatedRecord: Dispatch = { ...existing, ...updates };
    const updatedList = all.map(d => (d.id === id ? updatedRecord : d));
    await this.saveAll(updatedList);
    return updatedRecord;
  }

  public async delete(id: string): Promise<boolean> {
    const all = await this.getAll();
    const filtered = all.filter(d => d.id !== id);
    if (filtered.length !== all.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(dispatches: Dispatch[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.DISPATCHES, dispatches);
  }
}

export const dispatchRepository = new LocalStorageDispatchRepository();
