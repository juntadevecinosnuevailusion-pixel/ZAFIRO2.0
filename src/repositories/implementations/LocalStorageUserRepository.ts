// ============================================================================
// ZAFIRO LOGISTIC & CARGO - LOCAL STORAGE USER REPOSITORY (FASE 2)
// ============================================================================

import { IUserRepository } from '../interfaces/IRepositories';
import { UserAccount } from '../../types';
import { storageService, STORAGE_KEYS } from '../../services/storage/storageService';
import { INITIAL_USERS } from '../../data/initialData';

export class LocalStorageUserRepository implements IUserRepository {
  public async getAll(): Promise<UserAccount[]> {
    const data = storageService.getItem<UserAccount[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
    const list = Array.isArray(data) ? data : INITIAL_USERS;

    // Merge default organizational permissions for known users if missing
    let migrated = false;
    const verified = list
      .filter((u): u is UserAccount => Boolean(u))
      .map(u => {
        const initial = INITIAL_USERS.find(iu => iu && iu.id === u.id);
        if (initial && ((!u.clientId && initial.clientId) || (!u.authorizedPlantIds && initial.authorizedPlantIds))) {
          migrated = true;
          return {
            ...u,
            clientId: u.clientId || initial.clientId,
            exporterId: u.exporterId || initial.exporterId,
            plantId: u.plantId || initial.plantId,
            authorizedPlantIds: u.authorizedPlantIds || initial.authorizedPlantIds
          };
        }
        return u;
      });

    // Also include any new initial users (like usr-3, usr-4) if not present
    for (const initUser of INITIAL_USERS) {
      if (!verified.some(u => u.id === initUser.id)) {
        verified.push(initUser);
        migrated = true;
      }
    }

    if (migrated) {
      storageService.setItem(STORAGE_KEYS.USERS, verified);
    }
    return verified;
  }

  public async getById(id: string): Promise<UserAccount | null> {
    const all = await this.getAll();
    return all.find(u => u.id === id) || null;
  }

  public async getByEmail(email: string): Promise<UserAccount | null> {
    const all = await this.getAll();
    return all.find(u => u.email.toLowerCase() === email.toLowerCase().trim()) || null;
  }

  public async create(user: UserAccount): Promise<UserAccount> {
    const all = await this.getAll();
    const updated = [user, ...all];
    await this.saveAll(updated);
    return user;
  }

  public async update(id: string, updates: Partial<UserAccount>): Promise<UserAccount> {
    const all = await this.getAll();
    const existing = all.find(u => u.id === id);
    if (!existing) {
      throw new Error(`[UserRepository] User with id "${id}" not found.`);
    }
    const updatedRecord: UserAccount = { ...existing, ...updates };
    const updatedList = all.map(u => (u.id === id ? updatedRecord : u));
    await this.saveAll(updatedList);
    return updatedRecord;
  }

  public async getCurrentUser(): Promise<UserAccount | null> {
    return storageService.getItem<UserAccount | null>(STORAGE_KEYS.CURRENT_USER, null);
  }

  public async setCurrentUser(user: UserAccount | null): Promise<void> {
    if (user) {
      storageService.setItem(STORAGE_KEYS.CURRENT_USER, user);
    } else {
      storageService.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  }

  public async saveAll(users: UserAccount[]): Promise<void> {
    storageService.setItem(STORAGE_KEYS.USERS, users);
  }
}

export const userRepository = new LocalStorageUserRepository();
