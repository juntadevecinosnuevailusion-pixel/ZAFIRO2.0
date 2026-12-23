// ============================================================================
// ZAFIRO LOGISTIC & CARGO - PACKAGING & CONTACT REPOSITORIES (FASE 2)
// ============================================================================

import { IPackagingCodeRepository, IContactRepository } from '../interfaces/IRepositories';
import { PackagingCodeMaster, WhatsAppContact } from '../../types';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_PACKAGING_CODES, INITIAL_WHATSAPP_CONTACTS } from '../../data/initialData';

export class LocalStoragePackagingCodeRepository implements IPackagingCodeRepository {
  public async getAll(): Promise<PackagingCodeMaster[]> {
    const data = storageService.getItem<PackagingCodeMaster[]>(
      STORAGE_KEYS.PACKAGING_CODES,
      INITIAL_PACKAGING_CODES
    );
    return Array.isArray(data) ? data : INITIAL_PACKAGING_CODES;
  }

  public async getByCodigo(codigo: string): Promise<PackagingCodeMaster | null> {
    const all = await this.getAll();
    return all.find(c => c.codigo === codigo) || null;
  }

  public async create(code: PackagingCodeMaster): Promise<PackagingCodeMaster> {
    const all = await this.getAll();
    const updated = [code, ...all];
    await this.saveAll(updated);
    return code;
  }

  public async update(codigo: string, updates: Partial<PackagingCodeMaster>): Promise<PackagingCodeMaster> {
    const all = await this.getAll();
    const existing = all.find(c => c.codigo === codigo);
    if (!existing) {
      throw new Error(`[PackagingCodeRepository] Code "${codigo}" not found.`);
    }
    const updatedRecord = { ...existing, ...updates };
    const updatedList = all.map(c => (c.codigo === codigo ? updatedRecord : c));
    await this.saveAll(updatedList);
    return updatedRecord;
  }

  public async saveAll(codes: PackagingCodeMaster[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.PACKAGING_CODES, codes);
  }
}

export class LocalStorageContactRepository implements IContactRepository {
  public async getAll(): Promise<WhatsAppContact[]> {
    const data = storageService.getItem<WhatsAppContact[]>(
      STORAGE_KEYS.CONTACTS,
      INITIAL_WHATSAPP_CONTACTS
    );
    return Array.isArray(data) ? data : INITIAL_WHATSAPP_CONTACTS;
  }

  public async getById(id: string): Promise<WhatsAppContact | null> {
    const all = await this.getAll();
    return all.find(c => c.id === id) || null;
  }

  public async create(contact: WhatsAppContact): Promise<WhatsAppContact> {
    const all = await this.getAll();
    const updated = [contact, ...all];
    await this.saveAll(updated);
    return contact;
  }

  public async update(id: string, updates: Partial<WhatsAppContact>): Promise<WhatsAppContact> {
    const all = await this.getAll();
    const existing = all.find(c => c.id === id);
    if (!existing) {
      throw new Error(`[ContactRepository] Contact with id "${id}" not found.`);
    }
    const updatedRecord = { ...existing, ...updates };
    const updatedList = all.map(c => (c.id === id ? updatedRecord : c));
    await this.saveAll(updatedList);
    return updatedRecord;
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

  public async saveAll(contacts: WhatsAppContact[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.CONTACTS, contacts);
  }
}

export const packagingCodeRepository = new LocalStoragePackagingCodeRepository();
export const contactRepository = new LocalStorageContactRepository();
