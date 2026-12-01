import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as storageDb from './storageDb';
import {
  getStoredItem,
  setStoredItem,
  replaceAllStoresTransactionally,
  removeStoredItem,
  resetDatabaseConnection
} from './storageDb';
import {
  resolveSrcModulePath,
  createRequestSessionNonceStore
} from '../../vite.helpers';

// Ensure localStorage is polyfilled for Node.js test environment
class MockLocalStorage {
  private store: Record<string, string> = {};
  getItem(key: string) {
    return this.store[key] || null;
  }
  setItem(key: string, value: string) {
    this.store[key] = String(value);
  }
  removeItem(key: string) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = new MockLocalStorage();
}

describe('StorageDb & LocalStorage Migration', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    localStorage.clear();
    resetDatabaseConnection();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetDatabaseConnection();
  });

  it('migrates existing data from localStorage when IndexedDB does not have it yet', async () => {
    const legacyGardenData = [{ id: 'bed_1', name: 'Porgandipeenar', width: 1.2, length: 3.0 }];
    localStorage.setItem('kulv_beds', JSON.stringify(legacyGardenData));

    const loaded = await getStoredItem('beds', []);
    expect(loaded).toEqual(legacyGardenData);
  });

  it('returns default value when neither IndexedDB nor localStorage have data', async () => {
    const loaded = await getStoredItem('non_existent_key', { test: true });
    expect(loaded).toEqual({ test: true });
  });

  it('saves and reads data properly', async () => {
    const testTask = [{ id: 'task_1', title: 'Kasta kasvuhoonet', completed: false }];
    await setStoredItem('test_tasks', testTask);

    const loaded = await getStoredItem('test_tasks', []);
    expect(loaded).toEqual(testTask);
  });

  it('cleans up data with removeStoredItem from both IndexedDB and localStorage', async () => {
    await setStoredItem('temp_item', { val: 42 });
    expect(localStorage.getItem('kulv_temp_item')).toBe(JSON.stringify({ val: 42 }));

    await removeStoredItem('temp_item');

    const loaded = await getStoredItem('temp_item', null);
    expect(loaded).toBeNull();
    expect(localStorage.getItem('kulv_temp_item')).toBeNull();
  });

  it('skips localStorage mirror for oversized payloads >= 2MB while keeping IndexedDB persistence', async () => {
    const largeValue = 'a'.repeat(2 * 1024 * 1024 + 64);
    await setStoredItem('large_plan', largeValue);

    expect(localStorage.getItem('kulv_large_plan')).toBeNull();
    const loaded = await getStoredItem('large_plan', '');
    expect(loaded).toBe(largeValue);
  });

  it('falls back to defaultValue when IndexedDB is unavailable and localStorage JSON is invalid', async () => {
    vi.stubGlobal('indexedDB', undefined);
    resetDatabaseConnection();
    localStorage.setItem('kulv_corrupt', '{not-valid-json');

    const loaded = await getStoredItem('corrupt', { ok: true });
    expect(loaded).toEqual({ ok: true });
  });

  it('throws localized error when both IndexedDB and localStorage fail on write', async () => {
    vi.stubGlobal('indexedDB', undefined);
    resetDatabaseConnection();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    await expect(setStoredItem('fail_key', { x: 1 })).rejects.toThrow(
      /Salvestamine ebaõnnestus/i
    );
  });

  it('atomically persists multiple keys via replaceAllStoresTransactionally and mirrors to localStorage', async () => {
    const batch = {
      tx_plan: { widthM: 12, lengthM: 18 },
      tx_settings: { language: 'et', frostZone: 'Tartu' }
    };

    await replaceAllStoresTransactionally(batch);

    expect(await getStoredItem('tx_plan', null)).toEqual(batch.tx_plan);
    expect(await getStoredItem('tx_settings', null)).toEqual(batch.tx_settings);
    expect(localStorage.getItem('kulv_tx_plan')).toBe(JSON.stringify(batch.tx_plan));
    expect(localStorage.getItem('kulv_tx_settings')).toBe(JSON.stringify(batch.tx_settings));
  });

  it('reopens IndexedDB cleanly after resetDatabaseConnection', async () => {
    await setStoredItem('reconnect_key', { count: 1 });
    resetDatabaseConnection();
    await setStoredItem('reconnect_key', { count: 2 });

    const loaded = await getStoredItem('reconnect_key', { count: 0 });
    expect(loaded).toEqual({ count: 2 });
  });

  it('distinguishes intentionally empty arrays from missing keys via readStoredEntry', async () => {
    const missing = await storageDb.readStoredEntry<string[]>('never_saved_beds');
    expect(missing.found).toBe(false);

    await setStoredItem('beds', []);
    const storedEmpty = await storageDb.readStoredEntry<string[]>('beds');
    expect(storedEmpty.found).toBe(true);
    expect(storedEmpty.value).toEqual([]);
  });

  it('recovers cleanly on subsequent calls after a transient indexedDB.open failure', async () => {
    const realIdb = new IDBFactory();
    let failNextOpen = true;
    const flakyIdb = {
      open: (...args: Parameters<IDBFactory['open']>) => {
        if (failNextOpen) {
          failNextOpen = false;
          throw new Error('Transient IndexedDB open failure');
        }
        return realIdb.open(...args);
      }
    };
    vi.stubGlobal('indexedDB', flakyIdb);
    resetDatabaseConnection();

    // First call falls back to localStorage without permanently poisoning dbPromise
    await setStoredItem('flaky_key', { step: 1 });
    expect(await getStoredItem('flaky_key', null)).toEqual({ step: 1 });

    // Second call succeeds against IndexedDB directly
    await setStoredItem('flaky_key', { step: 2 });
    localStorage.removeItem('kulv_flaky_key');
    expect(await getStoredItem('flaky_key', null)).toEqual({ step: 2 });
  });

  it('supports localStorage-only transactional replace and rolls back on mid-batch quota failure', async () => {
    vi.stubGlobal('indexedDB', undefined);
    resetDatabaseConnection();

    await replaceAllStoresTransactionally({
      alpha: { v: 1 },
      beta: { v: 2 }
    });
    expect(JSON.parse(localStorage.getItem('kulv_alpha') || 'null')).toEqual({ v: 1 });
    expect(JSON.parse(localStorage.getItem('kulv_beta') || 'null')).toEqual({ v: 2 });

    // Simulate quota error on second key write — first key must roll back to { v: 1 }
    const origSetItem = Storage.prototype.setItem;
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string
    ) {
      if (key === 'kulv_beta' && value.includes('"v":99')) {
        throw new Error('QuotaExceededError');
      }
      return origSetItem.call(this, key, value);
    });

    await expect(
      replaceAllStoresTransactionally({
        alpha: { v: 99 },
        beta: { v: 99 }
      })
    ).rejects.toThrow();

    setItemSpy.mockRestore();
    expect(JSON.parse(localStorage.getItem('kulv_alpha') || 'null')).toEqual({ v: 1 });
    expect(JSON.parse(localStorage.getItem('kulv_beta') || 'null')).toEqual({ v: 2 });
  });
});

describe('Module Imports & Extension Resolution', () => {
  it('resolves module imports cleanly across extensionless, .ts, .js, and barrel paths', async () => {
    const specifiers: string[] = ['./storageDb', './storageDb.ts', './storageDb.js'];
    const importedModules = await Promise.all(
      specifiers.map((spec) => import(/* @vite-ignore */ spec))
    );
    const typesBarrel = await import('../types');

    for (const mod of [storageDb, ...importedModules]) {
      expect(typeof mod.getStoredItem).toBe('function');
      expect(typeof mod.setStoredItem).toBe('function');
      expect(typeof mod.replaceAllStoresTransactionally).toBe('function');
      expect(typeof mod.removeStoredItem).toBe('function');
      expect(typeof mod.resetDatabaseConnection).toBe('function');
    }

    expect(typesBarrel).toBeDefined();
  });

  it('resolves /src/ and src/logic/ physical paths across .ts, .tsx, index barrels, and blocks invalid paths', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');

    expect(resolveSrcModulePath(srcRoot, '/src/logic/storageDb.ts')).toEqual({
      status: 'ok',
      resolvedPathname: '/src/logic/storageDb.ts'
    });
    expect(resolveSrcModulePath(srcRoot, '/src/logic/storageDb')).toEqual({
      status: 'ok',
      resolvedPathname: '/src/logic/storageDb.ts'
    });
    expect(resolveSrcModulePath(srcRoot, '/src/App')).toEqual({
      status: 'ok',
      resolvedPathname: '/src/App.tsx'
    });
    expect(resolveSrcModulePath(srcRoot, '/src/types')).toEqual({
      status: 'ok',
      resolvedPathname: '/src/types/index.ts'
    });
    expect(resolveSrcModulePath(srcRoot, '/src/types/index')).toEqual({
      status: 'ok',
      resolvedPathname: '/src/types/index.ts'
    });

    expect(resolveSrcModulePath(srcRoot, '/src/logic/nonexistent')).toEqual({
      status: 'missing'
    });
    expect(resolveSrcModulePath(srcRoot, '/src/logic/nonexistent.ts')).toEqual({
      status: 'missing'
    });
    expect(resolveSrcModulePath(srcRoot, '/src/../package.json')).toEqual({
      status: 'missing'
    });
    expect(resolveSrcModulePath(srcRoot, '/src/%E0%A4%A')).toEqual({
      status: 'malformed'
    });
  });

  it('caches CSP nonces per request via WeakMap and across nested navigation session loads', () => {
    const store = createRequestSessionNonceStore();

    const headersWritten: Record<string, string | string[]> = {};
    const mockRes = {
      headersSent: false,
      getHeader: (name: string) => headersWritten[name.toLowerCase()],
      setHeader: (name: string, val: string | string[]) => {
        headersWritten[name.toLowerCase()] = val;
      }
    } as unknown as ServerResponse;

    const docReq = {
      headers: {},
      socket: {}
    } as unknown as IncomingMessage;

    const nonce1 = store.getOrCreate(docReq, mockRes, { isDocumentRequest: true, nowMs: 1_000 });
    expect(store.hasCachedRequest(docReq)).toBe(true);
    // Middleware re-execution on the same IncomingMessage must return identical cached nonce
    const nonceReused = store.getOrCreate(docReq, mockRes, { isDocumentRequest: true, nowMs: 1_005 });
    expect(nonceReused).toBe(nonce1);

    // Nested module request carrying the minted session cookie reuses the session nonce
    const cookieHeader = String(headersWritten['set-cookie']).split(';')[0];
    const nestedReq = {
      headers: { cookie: cookieHeader },
      socket: {}
    } as unknown as IncomingMessage;

    const nestedNonce = store.getOrCreate(nestedReq, undefined, {
      isDocumentRequest: false,
      nowMs: 1_050
    });
    expect(nestedNonce).toBe(nonce1);

    // Separate independent document navigation gets a fresh nonce
    const secondDocReq = {
      headers: {},
      socket: {}
    } as unknown as IncomingMessage;
    const nonce2 = store.getOrCreate(secondDocReq, undefined, {
      isDocumentRequest: true,
      nowMs: 1_100
    });
    expect(nonce2).not.toBe(nonce1);
  });
});
