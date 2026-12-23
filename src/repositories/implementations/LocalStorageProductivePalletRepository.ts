/**
 * ZAFIRO GESTIÓN DE FRÍO — LOCAL STORAGE PRODUCTIVE PALLET REPOSITORY
 * Adaptador de almacenamiento local para pallets productivos en frío.
 * Diseñado con interfaces idénticas a la futura integración con Microsoft SQL Server.
 */

import { IProductivePalletRepository } from '../interfaces/IRepositories';
import { ProductivePallet, GestionFrioSummary } from '../../types/GestionFrio';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_PRODUCTIVE_PALLETS } from '../../data/initialGestionFrioData';

export class LocalStorageProductivePalletRepository implements IProductivePalletRepository {
  private getStorage(): ProductivePallet[] {
    const data = storageService.getItem<ProductivePallet[]>(
      STORAGE_KEYS.PRODUCTIVE_PALLETS,
      []
    );
    return Array.isArray(data) ? data : [];
  }

  public async getAll(filter?: {
    clientId?: string;
    plantId?: string;
    status?: string;
    seasonId?: string;
  }): Promise<ProductivePallet[]> {
    let items = this.getStorage();

    if (filter?.clientId && filter.clientId !== 'ALL') {
      items = items.filter(p => p.clientId === filter.clientId);
    }
    if (filter?.plantId && filter.plantId !== 'ALL') {
      items = items.filter(p => p.plantId === filter.plantId);
    }
    if (filter?.status && filter.status !== 'ALL') {
      items = items.filter(p => p.status === filter.status);
    }
    if (filter?.seasonId && filter.seasonId !== 'ALL') {
      items = items.filter(p => p.seasonId === filter.seasonId);
    }

    return items;
  }

  public async getById(id: string): Promise<ProductivePallet | null> {
    const items = this.getStorage();
    return items.find(p => p.id === id) || null;
  }

  public async getByFolio(folio: string, clientId?: string, plantId?: string): Promise<ProductivePallet | null> {
    const cleanFolio = String(folio).trim().toUpperCase();
    const items = this.getStorage();
    return (
      items.find(p => {
        const matchFolio = String(p.folio).trim().toUpperCase() === cleanFolio;
        if (!matchFolio) return false;
        if (clientId && clientId !== 'ALL' && p.clientId !== clientId) return false;
        if (plantId && plantId !== 'ALL' && p.plantId !== plantId) return false;
        return true;
      }) || null
    );
  }

  public async getByPlant(plantId: string): Promise<ProductivePallet[]> {
    const items = this.getStorage();
    return items.filter(p => p.plantId === plantId);
  }

  public async getByCamara(camaraId: string, plantId?: string): Promise<ProductivePallet[]> {
    const items = this.getStorage();
    return items.filter(p => {
      const matchCam = p.camaraId === camaraId;
      if (!matchCam) return false;
      if (plantId && plantId !== 'ALL') return p.plantId === plantId;
      return true;
    });
  }

  public async getBySesionPrefrio(sesionId: string): Promise<ProductivePallet[]> {
    const items = this.getStorage();
    return items.filter(p => p.sesionPrefrioId === sesionId);
  }

  public async create(pallet: ProductivePallet): Promise<ProductivePallet> {
    const items = this.getStorage();
    // Inmutabilidad de folio: verificar si ya existe el folio
    const cleanFolio = String(pallet.folio).trim().toUpperCase();
    const existing = items.find(p => String(p.folio).trim().toUpperCase() === cleanFolio);
    if (existing) {
      throw new Error(`El folio ${pallet.folio} ya existe en el registro productivo.`);
    }

    const newItem: ProductivePallet = {
      ...pallet,
      folio: String(pallet.folio).trim(),
      createdAt: pallet.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    items.push(newItem);
    await this.saveAll(items);
    return newItem;
  }

  public async update(id: string, updates: Partial<ProductivePallet>): Promise<ProductivePallet> {
    const items = this.getStorage();
    const idx = items.findIndex(p => p.id === id);
    if (idx === -1) {
      throw new Error(`Pallet con ID ${id} no encontrado.`);
    }

    // Regla de inmutabilidad: no permitir cambiar el folio original del pallet
    const { folio, ...allowedUpdates } = updates;

    const updated: ProductivePallet = {
      ...items[idx],
      ...allowedUpdates,
      updatedAt: new Date().toISOString()
    };

    items[idx] = updated;
    await this.saveAll(items);
    return updated;
  }

  public async updateByFolio(folio: string, updates: Partial<ProductivePallet>): Promise<ProductivePallet | null> {
    const cleanFolio = String(folio).trim().toUpperCase();
    const items = this.getStorage();
    const idx = items.findIndex(p => String(p.folio).trim().toUpperCase() === cleanFolio);
    if (idx === -1) return null;

    const { folio: _, ...allowedUpdates } = updates;
    const updated: ProductivePallet = {
      ...items[idx],
      ...allowedUpdates,
      updatedAt: new Date().toISOString()
    };

    items[idx] = updated;
    await this.saveAll(items);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    const items = this.getStorage();
    const filtered = items.filter(p => p.id !== id);
    if (filtered.length !== items.length) {
      await this.saveAll(filtered);
      return true;
    }
    return false;
  }

  public async saveAll(pallets: ProductivePallet[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.PRODUCTIVE_PALLETS, pallets);
  }

  public async getSummary(plantId?: string, clientId?: string): Promise<GestionFrioSummary> {
    let items = this.getStorage();
    if (plantId && plantId !== 'ALL') {
      items = items.filter(p => p.plantId === plantId);
    }
    if (clientId && clientId !== 'ALL') {
      items = items.filter(p => p.clientId === clientId);
    }

    const totalPalletsEnPlanta = items.filter(p => p.status !== 'DESPACHADO').length;
    const palletsEnCamara = items.filter(p => p.status === 'EN_CAMARA' || p.status === 'VALIDADO').length;
    const palletsEnPrefrio = items.filter(p => p.status === 'EN_PREFRIO').length;
    const palletsPendientesValidacion = items.filter(p => p.estadoValidacion === 'PENDIENTE' && p.status !== 'DESPACHADO').length;
    const palletsValidadosDisponibles = items.filter(p => p.status === 'VALIDADO' && !p.dispatchId).length;
    const palletsReservadosDespacho = items.filter(p => p.status === 'RESERVADO_DESPACHO' || Boolean(p.dispatchId)).length;

    // Suposición de capacidad de cámaras estándar para KPIs
    const capacidadMaximaEstimada = 1500;
    const capacidadCamarasPct = Math.min(100, Math.round((palletsEnCamara / capacidadMaximaEstimada) * 100));

    return {
      totalPalletsEnPlanta,
      palletsEnCamara,
      palletsEnPrefrio,
      palletsPendientesValidacion,
      palletsValidadosDisponibles,
      palletsReservadosDespacho,
      tunelesActivos: palletsEnPrefrio > 0 ? 1 : 0,
      capacidadCamarasPct
    };
  }
}

export const productivePalletRepository = new LocalStorageProductivePalletRepository();
