/**
 * IndexedDB storage engine for KÜLV with strict transaction-commit durability,
 * idempotent legacy migration, corruption quarantine, and durable offline weather cache.
 *
 * CRITICAL INVARIANT:
 * No write or delete resolves as committed to IndexedDB until `transaction.oncomplete` fires.
 * `request.onsuccess` alone only indicates the operation was queued in the transaction.
 */

const DB_NAME = 'kulv_indexed_db';
const DB_VERSION = 1;
const STORE_NAME = 'garden_store';

export const STORAGE_SCHEMA_VERSION = 2;
const STORAGE_META_KEY = '__kulv_storage_meta__';
const WEATHER_CACHE_PREFIX = '__kulv_weather_cache__:';
const QUARANTINE_PREFIX = '__kulv_quarantine__:';
const LOCAL_STORAGE_MIRROR_LIMIT = 2 * 1024 * 1024;

export type StorageBackendMode = 'indexeddb' | 'fallback';

export interface StorageCommitResult {
  storageMode: StorageBackendMode;
  committedAt: string;
  fallbackReason?: string;
}

export interface StorageMetaRecord {
  schemaVersion: number;
  migratedAt: string;
  migratedKeys: string[];
  quarantinedKeys: string[];
}

export interface StorageRecoveryReport {
  storageMode: StorageBackendMode;
  schemaVersion: number;
  migratedKeys: string[];
  quarantinedKeys: string[];
}

const LEGACY_MIGRATION_KEYS = [
  'plants',
  'beds',
  'tasks',
  'journal',
  'settings',
  'yard_plan',
  'crop_rotation',
  'microclimate_profile',
  'seed_inventory',
  'soil_care',
  'growing_cycles',
  'automation_log'
] as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function getIndexedDB(): IDBFactory | undefined {
  if (typeof indexedDB !== 'undefined') return indexedDB;
  if (typeof window !== 'undefined' && window.indexedDB) return window.indexedDB;
  if (typeof globalThis !== 'undefined' && (globalThis as { indexedDB?: IDBFactory }).indexedDB) {
    return (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  }
  return undefined;
}

function toErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err.trim().length > 0) return err;
  return fallback;
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  const tracked: Promise<IDBDatabase> = new Promise<IDBDatabase>((resolve, reject) => {
    const idb = getIndexedDB();
    if (!idb) {
      return reject(new Error('IndexedDB is not supported in this environment'));
    }

    let request: IDBOpenDBRequest;
    try {
      request = idb.open(DB_NAME, DB_VERSION);
    } catch (err) {
      return reject(err instanceof Error ? err : new Error('Failed to open IndexedDB'));
    }

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        if (dbPromise === tracked) dbPromise = null;
      };
      db.onclose = () => {
        if (dbPromise === tracked) dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to open IndexedDB'));
    };

    request.onblocked = () => {
      reject(new Error('IndexedDB open request was blocked'));
    };
  }).catch((err) => {
    // Never poison the session with a permanently cached rejected Promise
    if (dbPromise === tracked) {
      dbPromise = null;
    }
    throw err;
  });

  dbPromise = tracked;
  return dbPromise;
}

async function readKeyFromIndexedDB<T>(key: string): Promise<{ found: boolean; value?: T }> {
  const db = await openDatabase();
  const value = await new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(key);
    let settled = false;

    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err instanceof Error ? err : new Error(toErrorMessage(err, 'IndexedDB read failed')));
    };

    request.onerror = () => fail(request.error);
    transaction.onerror = () => fail(transaction.error);
    transaction.onabort = () => fail(transaction.error || new Error('IndexedDB read transaction aborted'));
    transaction.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve(request.result as T | undefined);
    };
  });

  if (value !== undefined && value !== null) {
    return { found: true, value };
  }
  return { found: false };
}

/**
 * Executes a single IndexedDB readwrite batch and resolves ONLY when `transaction.oncomplete` fires.
 */
async function commitBatchToIndexedDB(
  entries: Array<[string, unknown]>,
  deleteKeys: string[] = []
): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    let settled = false;

    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err instanceof Error ? err : new Error(toErrorMessage(err, 'IndexedDB transaction failed')));
    };

    tx.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    tx.onerror = () => fail(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => fail(tx.error || new Error('IndexedDB transaction aborted'));

    try {
      for (const [key, value] of entries) {
        const req = store.put(value, key);
        req.onerror = () => fail(req.error || new Error(`IndexedDB put failed for "${key}"`));
      }
      for (const delKey of deleteKeys) {
        const req = store.delete(delKey);
        req.onerror = () => fail(req.error || new Error(`IndexedDB delete failed for "${delKey}"`));
      }
    } catch (syncErr) {
      try {
        tx.abort();
      } catch {
        // Ignore abort error if transaction already closed
      }
      fail(syncErr);
    }
  });
}

function mirrorToLocalStorage(entries: Array<[string, unknown]>, deleteKeys: string[] = []): void {
  try {
    if (typeof localStorage === 'undefined') return;
    for (const [key, value] of entries) {
      const serialized = JSON.stringify(value);
      if (serialized.length < LOCAL_STORAGE_MIRROR_LIMIT) {
        localStorage.setItem(`kulv_${key}`, serialized);
      }
    }
    for (const delKey of deleteKeys) {
      localStorage.removeItem(`kulv_${delKey}`);
    }
  } catch {
    // localStorage mirror is strictly optional when IndexedDB already committed durably
  }
}

async function quarantineCorruptLegacyRecord(key: string, rawPayload: string): Promise<void> {
  const quarantineKey = `${QUARANTINE_PREFIX}${key}:${Date.now()}`;
  const record = {
    key,
    rawPayload,
    quarantinedAt: new Date().toISOString()
  };

  try {
    await commitBatchToIndexedDB([[quarantineKey, record]]);
  } catch {
    try {
      if (typeof localStorage !== 'undefined' && rawPayload.length < 128 * 1024) {
        localStorage.setItem(`kulv_quarantine_${key}`, JSON.stringify(record));
      }
    } catch {
      // Best-effort quarantine only
    }
  }
}

/**
 * Runs an idempotent startup migration & corruption quarantine pass.
 * Migrates legacy localStorage keys into IndexedDB in a single atomic transaction
 * before regular reads or writes begin, preventing read-time write races.
 */
export async function runStorageMigrationAndRecovery(): Promise<StorageRecoveryReport> {
  const migratedKeys: string[] = [];
  const quarantinedKeys: string[] = [];

  let existingMeta: StorageMetaRecord | undefined;
  let idbAvailable = true;

  try {
    const metaEntry = await readKeyFromIndexedDB<StorageMetaRecord>(STORAGE_META_KEY);
    if (metaEntry.found && metaEntry.value) {
      existingMeta = metaEntry.value;
    }
  } catch {
    idbAvailable = false;
  }

  if (!idbAvailable) {
    return {
      storageMode: 'fallback',
      schemaVersion: STORAGE_SCHEMA_VERSION,
      migratedKeys,
      quarantinedKeys
    };
  }

  const batchToMigrate: Array<[string, unknown]> = [];

  if (typeof localStorage !== 'undefined') {
    for (const key of LEGACY_MIGRATION_KEYS) {
      try {
        const existingInIdb = await readKeyFromIndexedDB(key);
        if (existingInIdb.found) continue;

        const raw = localStorage.getItem(`kulv_${key}`);
        if (raw === null) continue;

        try {
          const parsed = JSON.parse(raw);
          if (parsed !== undefined && parsed !== null) {
            batchToMigrate.push([key, parsed]);
            migratedKeys.push(key);
          }
        } catch {
          await quarantineCorruptLegacyRecord(key, raw);
          localStorage.removeItem(`kulv_${key}`);
          quarantinedKeys.push(key);
        }
      } catch {
        // Continue checking remaining keys
      }
    }
  }

  const needsMetaUpdate =
    !existingMeta ||
    existingMeta.schemaVersion < STORAGE_SCHEMA_VERSION ||
    batchToMigrate.length > 0 ||
    quarantinedKeys.length > 0;

  if (needsMetaUpdate) {
    const nextMeta: StorageMetaRecord = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      migratedAt: new Date().toISOString(),
      migratedKeys: Array.from(new Set([...(existingMeta?.migratedKeys || []), ...migratedKeys])),
      quarantinedKeys: Array.from(new Set([...(existingMeta?.quarantinedKeys || []), ...quarantinedKeys]))
    };

    try {
      await commitBatchToIndexedDB([...batchToMigrate, [STORAGE_META_KEY, nextMeta]]);
    } catch {
      return {
        storageMode: 'fallback',
        schemaVersion: existingMeta?.schemaVersion || 1,
        migratedKeys: [],
        quarantinedKeys
      };
    }
  }

  return {
    storageMode: 'indexeddb',
    schemaVersion: STORAGE_SCHEMA_VERSION,
    migratedKeys,
    quarantinedKeys
  };
}

/**
 * Reads an entry from IndexedDB (falling back to localStorage) and reports whether
 * a stored value was actually present — distinguishing missing keys from empty arrays.
 */
export async function readStoredEntry<T>(key: string): Promise<{ found: boolean; value?: T }> {
  try {
    const idbEntry = await readKeyFromIndexedDB<T>(key);
    if (idbEntry.found) {
      return idbEntry;
    }
  } catch {
    // If IndexedDB fails (e.g. security block or private mode), continue to localStorage fallback
  }

  // Fallback read from localStorage (migrates cleanly if IndexedDB is reachable)
  try {
    if (typeof localStorage !== 'undefined') {
      const legacyItem = localStorage.getItem(`kulv_${key}`);
      if (legacyItem !== null) {
        try {
          const parsed = JSON.parse(legacyItem) as T;
          if (parsed !== undefined && parsed !== null) {
            return { found: true, value: parsed };
          }
        } catch {
          // Quarantine corrupt legacy record instead of silently crashing
          await quarantineCorruptLegacyRecord(key, legacyItem);
          localStorage.removeItem(`kulv_${key}`);
        }
      }
    }
  } catch {
    // Blocked localStorage — fall through as not found
  }

  return { found: false };
}

/**
 * Retrieves a key from IndexedDB, falling back to localStorage if missing in IndexedDB.
 */
export async function getStoredItem<T>(key: string, defaultValue: T): Promise<T> {
  const entry = await readStoredEntry<T>(key);
  return entry.found ? (entry.value as T) : defaultValue;
}

/**
 * Stores a value in IndexedDB, awaiting full `transaction.oncomplete` durability before resolving.
 * Keeps a best-effort localStorage mirror for small payloads. If IndexedDB fails, falls back
 * explicitly to localStorage and reports `storageMode: 'fallback'` with the underlying error reason.
 */
export async function setStoredItem<T>(key: string, value: T): Promise<StorageCommitResult> {
  let idbErrorMessage: string | undefined;

  try {
    await commitBatchToIndexedDB([[key, value]]);
    mirrorToLocalStorage([[key, value]]);
    return {
      storageMode: 'indexeddb',
      committedAt: new Date().toISOString()
    };
  } catch (err) {
    idbErrorMessage = toErrorMessage(err, 'IndexedDB commit failed');
  }

  // IndexedDB failed or is unavailable — attempt safe localStorage fallback
  try {
    if (typeof localStorage === 'undefined') {
      throw new Error('localStorage is unavailable');
    }
    const serialized = JSON.stringify(value);
    if (serialized.length >= LOCAL_STORAGE_MIRROR_LIMIT) {
      throw new Error(`Kirje "${key}" ületab localStorage varumälu 2 MB piiri`);
    }
    localStorage.setItem(`kulv_${key}`, serialized);
    return {
      storageMode: 'fallback',
      committedAt: new Date().toISOString(),
      fallbackReason: idbErrorMessage
    };
  } catch {
    throw new Error('Salvestamine ebaõnnestus (nii IndexedDB kui localStorage limiit täis)');
  }
}

/**
 * Atomically replaces multiple stores/keys in IndexedDB within a single readwrite transaction,
 * resolving ONLY after `transaction.oncomplete`.
 * If IndexedDB is unavailable, falls back to rollback-safe localStorage batching and reports
 * `storageMode: 'fallback'`.
 */
export async function replaceAllStoresTransactionally(
  entries: Record<string, unknown>,
  deleteKeys: string[] = []
): Promise<StorageCommitResult> {
  const validEntries = Object.entries(entries).filter(([, value]) => value !== undefined);

  try {
    await commitBatchToIndexedDB(validEntries, deleteKeys);
    mirrorToLocalStorage(validEntries, deleteKeys);
    return {
      storageMode: 'indexeddb',
      committedAt: new Date().toISOString()
    };
  } catch (idbError) {
    // Fallback to localStorage-only atomic batch with rollback when IndexedDB is unavailable
    if (typeof localStorage === 'undefined') {
      throw idbError;
    }

    const previousValues = new Map<string, string | null>();
    try {
      for (const [key] of validEntries) {
        previousValues.set(`kulv_${key}`, localStorage.getItem(`kulv_${key}`));
      }
      for (const delKey of deleteKeys) {
        previousValues.set(`kulv_${delKey}`, localStorage.getItem(`kulv_${delKey}`));
      }
      for (const [key, value] of validEntries) {
        const serialized = JSON.stringify(value);
        if (serialized.length >= LOCAL_STORAGE_MIRROR_LIMIT) {
          throw new Error(`Kirje "${key}" ületab localStorage varumälu 2 MB piiri`);
        }
        localStorage.setItem(`kulv_${key}`, serialized);
      }
      for (const delKey of deleteKeys) {
        localStorage.removeItem(`kulv_${delKey}`);
      }
      return {
        storageMode: 'fallback',
        committedAt: new Date().toISOString(),
        fallbackReason: toErrorMessage(idbError, 'IndexedDB transaction failed')
      };
    } catch (lsError) {
      // Rollback any partially written localStorage keys
      for (const [storageKey, prevVal] of previousValues.entries()) {
        try {
          if (prevVal === null) {
            localStorage.removeItem(storageKey);
          } else {
            localStorage.setItem(storageKey, prevVal);
          }
        } catch {
          // Ignore rollback failure
        }
      }
      throw lsError instanceof Error ? lsError : idbError;
    }
  }
}

/**
 * Deletes a key from IndexedDB (strictly awaiting `transaction.oncomplete`) and localStorage.
 */
export async function removeStoredItem(key: string): Promise<void> {
  try {
    await commitBatchToIndexedDB([], [key]);
  } catch {
    // Ignore IndexedDB delete error if unavailable
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`kulv_${key}`);
    }
  } catch {
    // Ignore localStorage delete error
  }
}

/**
 * Reads a durable offline weather snapshot from IndexedDB.
 */
export async function readWeatherCacheEntry<T>(cacheKey: string): Promise<T | null> {
  try {
    const entry = await readKeyFromIndexedDB<T>(`${WEATHER_CACHE_PREFIX}${cacheKey}`);
    return entry.found ? (entry.value as T) : null;
  } catch {
    return null;
  }
}

/**
 * Persists an offline weather snapshot durably in IndexedDB (never bloats localStorage).
 */
export async function writeWeatherCacheEntry<T>(cacheKey: string, value: T): Promise<boolean> {
  try {
    await commitBatchToIndexedDB([[`${WEATHER_CACHE_PREFIX}${cacheKey}`, value]]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resets the cached IndexedDB database connection promise (for testing and migrations).
 */
export function resetDatabaseConnection(): void {
  dbPromise = null;
}
