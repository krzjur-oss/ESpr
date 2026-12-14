export type PersistentStorageStatus = 'persisted' | 'not_persisted' | 'unsupported';

export async function getPersistentStorageStatus(): Promise<PersistentStorageStatus> {
  try {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!storage || typeof storage.persisted !== 'function') {
      return 'unsupported';
    }
    const persisted = await storage.persisted();
    return persisted ? 'persisted' : 'not_persisted';
  } catch {
    return 'unsupported';
  }
}

export async function requestPersistentStorage(): Promise<PersistentStorageStatus> {
  try {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!storage || typeof storage.persist !== 'function') {
      return 'unsupported';
    }
    if (typeof storage.persisted === 'function') {
      const alreadyPersisted = await storage.persisted();
      if (alreadyPersisted) {
        return 'persisted';
      }
    }
    const granted = await storage.persist();
    return granted ? 'persisted' : 'not_persisted';
  } catch {
    return 'not_persisted';
  }
}
