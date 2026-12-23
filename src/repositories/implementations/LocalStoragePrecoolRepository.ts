/**
 * ZAFIRO GESTIÓN DE FRÍO — LOCAL STORAGE PRECOOL REPOSITORY
 * Adaptador de almacenamiento para sesiones de túneles de pre-frío (californianos y aire forzado).
 */

import { IPrecoolRepository } from '../interfaces/IRepositories';
import { PrecoolTunnelSession } from '../../types/GestionFrio';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_PRECOOL_SESSIONS } from '../../data/initialGestionFrioData';

export class LocalStoragePrecoolRepository implements IPrecoolRepository {
  private getStorage(): PrecoolTunnelSession[] {
    const data = storageService.getItem<PrecoolTunnelSession[]>(
      STORAGE_KEYS.PRECOOL_SESSIONS,
      []
    );
    return Array.isArray(data) ? data : [];
  }

  public async getAll(filter?: {
    clientId?: string;
    plantId?: string;
    estado?: string;
  }): Promise<PrecoolTunnelSession[]> {
    let items = this.getStorage();
    if (filter?.clientId && filter.clientId !== 'ALL') {
      items = items.filter(s => s.clientId === filter.clientId);
    }
    if (filter?.plantId && filter.plantId !== 'ALL') {
      items = items.filter(s => s.plantId === filter.plantId);
    }
    if (filter?.estado && filter.estado !== 'ALL') {
      items = items.filter(s => s.estado === filter.estado);
    }
    return items;
  }

  public async getById(id: string): Promise<PrecoolTunnelSession | null> {
    const items = this.getStorage();
    return items.find(s => s.id === id) || null;
  }

  public async getActiveSessions(plantId?: string): Promise<PrecoolTunnelSession[]> {
    const items = this.getStorage();
    return items.filter(s => {
      const isActive = s.estado === 'EN_PROCESO';
      if (!isActive) return false;
      if (plantId && plantId !== 'ALL') return s.plantId === plantId;
      return true;
    });
  }

  public async create(session: PrecoolTunnelSession): Promise<PrecoolTunnelSession> {
    const items = this.getStorage();
    const newItem: PrecoolTunnelSession = {
      ...session,
      id: session.id || `sess-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: session.createdAt || new Date().toISOString()
    };
    items.unshift(newItem);
    await this.saveAll(items);
    return newItem;
  }

  public async update(id: string, updates: Partial<PrecoolTunnelSession>): Promise<PrecoolTunnelSession> {
    const items = this.getStorage();
    const idx = items.findIndex(s => s.id === id);
    if (idx === -1) {
      throw new Error(`Sesión de prefrío ${id} no encontrada.`);
    }
    items[idx] = { ...items[idx], ...updates };
    await this.saveAll(items);
    return items[idx];
  }

  public async delete(id: string): Promise<boolean> {
    const items = this.getStorage();
    const filtered = items.filter(s => s.id !== id);
    if (filtered.length !== items.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(sessions: PrecoolTunnelSession[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.PRECOOL_SESSIONS, sessions);
  }
}

export const precoolRepository = new LocalStoragePrecoolRepository();
