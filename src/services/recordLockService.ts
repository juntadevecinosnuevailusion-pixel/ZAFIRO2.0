/**
 * ZAFIRO 2.0 — SERVICIO DE BLOQUEO INTELIGENTE DE REGISTROS Y CONTROL DE CONCURRENCIA
 */

export interface RecordLock {
  resourceId: string;
  resourceType: 'RECEPCION' | 'VALIDACION_PALLET' | 'CARGA_ESTIBA' | 'DISPATCH';
  plantId: string;
  userId: string;
  userName: string;
  lockedAt: string;
  expiresAt: number;
}

const LOCKS_STORAGE_KEY = 'zafiro_active_record_locks_v1';
const LOCK_TTL_MS = 5 * 60 * 1000;

export const recordLockService = {
  acquireLock(
    resourceId: string,
    resourceType: 'RECEPCION' | 'VALIDACION_PALLET' | 'CARGA_ESTIBA' | 'DISPATCH',
    plantId: string,
    user: { id: string; name: string }
  ): { success: boolean; activeLock?: RecordLock; message?: string } {
    const locks = this.getAllLocks();
    const now = Date.now();

    const validLocks = locks.filter((l: RecordLock) => l.expiresAt > now);
    const existingLock = validLocks.find((l: RecordLock) => l.resourceId === resourceId);

    if (existingLock) {
      if (existingLock.userId === user.id) {
        existingLock.expiresAt = now + LOCK_TTL_MS;
        this.saveAllLocks(validLocks);
        return { success: true, activeLock: existingLock };
      } else {
        return {
          success: false,
          activeLock: existingLock,
          message: `Este registro está siendo editado por ${existingLock.userName}. Puedes consultar la información, pero no modificarla mientras permanezca bloqueado.`
        };
      }
    }

    const newLock: RecordLock = {
      resourceId,
      resourceType,
      plantId,
      userId: user.id,
      userName: user.name,
      lockedAt: new Date().toISOString(),
      expiresAt: now + LOCK_TTL_MS
    };

    validLocks.push(newLock);
    this.saveAllLocks(validLocks);
    return { success: true, activeLock: newLock };
  },

  renewLock(resourceId: string, userId: string): boolean {
    const locks = this.getAllLocks();
    const now = Date.now();
    const validLocks = locks.filter((l: RecordLock) => l.expiresAt > now);
    const lock = validLocks.find((l: RecordLock) => l.resourceId === resourceId && l.userId === userId);

    if (lock) {
      lock.expiresAt = now + LOCK_TTL_MS;
      this.saveAllLocks(validLocks);
      return true;
    }
    return false;
  },

  releaseLock(resourceId: string, userId?: string): void {
    const locks = this.getAllLocks();
    const now = Date.now();
    const validLocks = locks.filter((l: RecordLock) => {
      if (l.resourceId !== resourceId) return true;
      if (userId && l.userId !== userId) return true;
      return false;
    });
    this.saveAllLocks(validLocks);
  },

  getLockStatus(resourceId: string, currentUserId: string): { isLocked: boolean; lockedBy?: string; lockInfo?: RecordLock } {
    const locks = this.getAllLocks();
    const now = Date.now();
    const validLocks = locks.filter((l: RecordLock) => l.expiresAt > now);
    const lock = validLocks.find((l: RecordLock) => l.resourceId === resourceId);

    if (!lock) return { isLocked: false };
    if (lock.userId === currentUserId) return { isLocked: false, lockInfo: lock };

    return {
      isLocked: true,
      lockedBy: lock.userName,
      lockInfo: lock
    };
  },

  getAllLocks(): RecordLock[] {
    try {
      const raw = localStorage.getItem(LOCKS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const now = Date.now();
      return Array.isArray(parsed) ? parsed.filter((l: RecordLock) => l.expiresAt > now) : [];
    } catch {
      return [];
    }
  },

  saveAllLocks(locks: RecordLock[]): void {
    try {
      localStorage.setItem(LOCKS_STORAGE_KEY, JSON.stringify(locks));
    } catch (e) {
      console.error('Error saving record locks:', e);
    }
  }
};
