// ============================================================================
// ZAFIRO LOGISTIC & CARGO - LOCAL STORAGE ALERT REPOSITORY (FASE 2)
// ============================================================================

import { IAlertRepository } from '../interfaces/IRepositories';
import { AlertItem } from '../../types';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_ALERTS } from '../../data/initialData';

export class LocalStorageAlertRepository implements IAlertRepository {
  public async getAll(): Promise<AlertItem[]> {
    const data = storageService.getItem<AlertItem[]>(STORAGE_KEYS.ALERTS, INITIAL_ALERTS);
    const list = Array.isArray(data) ? data : INITIAL_ALERTS;

    let migrated = false;
    const verified = list
      .filter((a): a is AlertItem => Boolean(a))
      .map(a => {
        if (!a.plantId || !a.clientId) {
          migrated = true;
          const isHuaquen = a.dispatchId === 'dsp-0007';
          return {
            ...a,
            clientId: a.clientId || 'cli-01',
            exporterId: a.exporterId || (isHuaquen ? 'exp-02' : 'exp-01'),
            plantId: a.plantId || (isHuaquen ? 'plt-sanfernando' : 'plt-romeral')
          };
        }
        return a;
      });

    if (migrated) {
      storageService.setItem(STORAGE_KEYS.ALERTS, verified);
    }
    return verified;
  }

  public async getById(id: string): Promise<AlertItem | null> {
    const all = await this.getAll();
    return all.find(a => a && a.id === id) || null;
  }

  public async getByDispatchId(dispatchId: string): Promise<AlertItem[]> {
    const all = await this.getAll();
    return all.filter(a => a && a.dispatchId === dispatchId);
  }

  public async getByPlant(plantId: string): Promise<AlertItem[]> {
    const all = await this.getAll();
    return all.filter(a => a && a.plantId === plantId);
  }

  public async getByExporter(exporterId: string): Promise<AlertItem[]> {
    const all = await this.getAll();
    return all.filter(a => a && a.exporterId === exporterId);
  }

  public async create(alert: AlertItem): Promise<AlertItem> {
    const all = await this.getAll();
    const updated = [alert, ...all];
    await this.saveAll(updated);
    return alert;
  }

  public async update(id: string, updates: Partial<AlertItem>): Promise<AlertItem> {
    const all = await this.getAll();
    const existing = all.find(a => a.id === id);
    if (!existing) {
      throw new Error(`[AlertRepository] Alert with id "${id}" not found.`);
    }
    const updatedRecord: AlertItem = { ...existing, ...updates };
    const updatedList = all.map(a => (a.id === id ? updatedRecord : a));
    await this.saveAll(updatedList);
    return updatedRecord;
  }

  public async resolve(id: string, resolutionNotes?: string): Promise<AlertItem> {
    return this.update(id, {
      status: 'Resuelta',
      resolutionNotes: resolutionNotes || 'Alerta resuelta operacionalmente'
    });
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

  public async saveAll(alerts: AlertItem[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.ALERTS, alerts);
  }
}

export const alertRepository = new LocalStorageAlertRepository();
