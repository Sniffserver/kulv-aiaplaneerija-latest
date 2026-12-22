import { setStoredItem, StorageBackendMode, StorageCommitResult } from '../logic/storageDb';

export type SaveStatus = 'saved' | 'saving' | 'degraded' | 'error';

export interface SaveStateSnapshot {
  status: SaveStatus;
  storageMode: StorageBackendMode;
  pendingCount: number;
  failedKeys: string[];
  degradedKeys: string[];
  lastCommittedAt: string | null;
  lastError: string | null;
}

export interface ExternalCommitMessage {
  type: 'keys-committed' | 'garden-replaced';
  tabId: string;
  keys: string[];
  committedAt: string;
}

type SaveStatusListener = (status: SaveStatus) => void;
type SaveStateListener = (snapshot: SaveStateSnapshot) => void;
type ExternalCommitListener = (message: ExternalCommitMessage) => void;

interface PendingWrite {
  value: unknown;
  timer: ReturnType<typeof setTimeout> | null;
}

const DEFAULT_DEBOUNCE_MS = 350;
const BROADCAST_CHANNEL_NAME = 'kulv-garden-sync-v2';

function createTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeCommitResult(result: StorageCommitResult | void): StorageCommitResult {
  if (result && typeof result === 'object' && 'storageMode' in result) {
    return result;
  }
  return {
    storageMode: 'indexeddb',
    committedAt: new Date().toISOString()
  };
}

export class GardenPersistenceCoordinator {
  private readonly tabId = createTabId();
  private pending = new Map<string, PendingWrite>();
  private inFlightByKey = new Map<string, Promise<void>>();
  private failedWrites = new Map<string, unknown>();
  private degradedWrites = new Map<string, unknown>();
  private statusListeners = new Set<SaveStatusListener>();
  private snapshotListeners = new Set<SaveStateListener>();
  private externalListeners = new Set<ExternalCommitListener>();

  private status: SaveStatus = 'saved';
  private storageMode: StorageBackendMode = 'indexeddb';
  private lastCommittedAt: string | null = null;
  private lastError: string | null = null;
  private writeEpoch = 0;
  private lifecycleBound = false;
  private channel: BroadcastChannel | null = null;
  private onPageHide: (() => void) | null = null;
  private onVisibilityChange: (() => void) | null = null;
  private onOnline: (() => void) | null = null;
  private lastEmittedSnapshot: SaveStateSnapshot | null = null;

  public bindLifecycle(): void {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;

    const flush = () => {
      void this.flushAll();
    };
    const retryIfNeeded = () => {
      if (this.failedWrites.size > 0 || this.degradedWrites.size > 0) {
        void this.retryFailed();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      } else if (document.visibilityState === 'visible') {
        retryIfNeeded();
      }
    };

    this.onPageHide = flush;
    this.onVisibilityChange = onVisibility;
    this.onOnline = retryIfNeeded;

    window.addEventListener('pagehide', flush);
    window.addEventListener('online', retryIfNeeded);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    this.ensureBroadcastChannel();
  }

  private ensureBroadcastChannel(): void {
    if (this.channel || typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.onmessage = (event: MessageEvent<ExternalCommitMessage>) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object' || msg.tabId === this.tabId) return;
        if (msg.type !== 'keys-committed' && msg.type !== 'garden-replaced') return;
        for (const listener of this.externalListeners) {
          listener(msg);
        }
      };
      this.channel = ch;
    } catch {
      // BroadcastChannel may be blocked in restricted browser contexts
      this.channel = null;
    }
  }

  private broadcastCommit(type: 'keys-committed' | 'garden-replaced', keys: string[], committedAt: string): void {
    this.ensureBroadcastChannel();
    if (!this.channel || keys.length === 0) return;
    try {
      const msg: ExternalCommitMessage = {
        type,
        tabId: this.tabId,
        keys,
        committedAt
      };
      this.channel.postMessage(msg);
    } catch {
      // Ignore broadcast errors on closing tabs
    }
  }

  public getStatus(): SaveStatus {
    return this.status;
  }

  public getSnapshot(): SaveStateSnapshot {
    return {
      status: this.status,
      storageMode: this.storageMode,
      pendingCount: this.pending.size + this.inFlightByKey.size,
      failedKeys: Array.from(this.failedWrites.keys()),
      degradedKeys: Array.from(this.degradedWrites.keys()),
      lastCommittedAt: this.lastCommittedAt,
      lastError: this.lastError
    };
  }

  public subscribeStatus(listener: SaveStatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public subscribeSnapshot(listener: SaveStateListener): () => void {
    this.snapshotListeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.snapshotListeners.delete(listener);
    };
  }

  public subscribeExternalCommit(listener: ExternalCommitListener): () => void {
    this.ensureBroadcastChannel();
    this.externalListeners.add(listener);
    return () => {
      this.externalListeners.delete(listener);
    };
  }

  private emitState(prevStatus: SaveStatus): void {
    const snapshot = this.getSnapshot();
    const prev = this.lastEmittedSnapshot;
    const isUnchanged =
      prev !== null &&
      prev.status === snapshot.status &&
      prev.pendingCount === snapshot.pendingCount &&
      prev.failedKeys.length === snapshot.failedKeys.length &&
      prev.degradedKeys.length === snapshot.degradedKeys.length &&
      prev.lastCommittedAt === snapshot.lastCommittedAt &&
      prev.lastError === snapshot.lastError &&
      prev.storageMode === snapshot.storageMode;
    if (isUnchanged) {
      return;
    }
    this.lastEmittedSnapshot = snapshot;
    if (prevStatus !== this.status) {
      for (const listener of this.statusListeners) {
        listener(this.status);
      }
    }
    for (const listener of this.snapshotListeners) {
      listener(snapshot);
    }
  }

  private recomputeAndEmit(): void {
    const prevStatus = this.status;
    if (this.pending.size > 0 || this.inFlightByKey.size > 0) {
      this.status = 'saving';
    } else if (this.failedWrites.size > 0) {
      this.status = 'error';
    } else if (this.degradedWrites.size > 0) {
      this.status = 'degraded';
      this.storageMode = 'fallback';
    } else {
      this.status = 'saved';
      this.storageMode = 'indexeddb';
      this.lastError = null;
    }
    this.emitState(prevStatus);
  }

  /**
   * Schedules a debounced durable write to IndexedDB.
   * Writes for the same key are strictly serialized so an older in-flight write
   * can never overwrite a newer state revision.
   */
  public schedulePersist<T>(key: string, value: T, delayMs: number = DEFAULT_DEBOUNCE_MS): void {
    this.bindLifecycle();

    const existing = this.pending.get(key);
    if (existing?.timer) {
      clearTimeout(existing.timer);
    }

    const timer = setTimeout(() => {
      void this.triggerCommitForKey(key);
    }, delayMs);

    this.pending.set(key, { value, timer });
    this.recomputeAndEmit();
  }

  /**
   * Cancels all queued debounced timers immediately and invalidates the current write epoch.
   */
  public cancelAllPending(): void {
    this.writeEpoch += 1;
    for (const entry of this.pending.values()) {
      if (entry.timer) {
        clearTimeout(entry.timer);
      }
    }
    this.pending.clear();
    this.failedWrites.clear();
    this.degradedWrites.clear();
    this.recomputeAndEmit();
  }

  /**
   * Barrier for atomic restore/reset operations:
   * 1. Cancels all queued debounced timers and advances the write epoch.
   * 2. Awaits every already in-flight IndexedDB transaction so no stale write
   *    can complete after the replacement transaction commits.
   */
  public async quiesceAndCancelPending(): Promise<void> {
    this.cancelAllPending();

    while (this.inFlightByKey.size > 0) {
      const running = Array.from(this.inFlightByKey.values());
      await Promise.allSettled(running);
    }

    // Re-clear anything that could have been queued during drain
    this.cancelAllPending();
  }

  /**
   * Records a completed external atomic transaction (e.g. backup restore or reset)
   * and notifies sibling browser tabs.
   */
  public recordExternalAtomicCommit(
    result: StorageCommitResult | void,
    keys: string[],
    isFullReplace = false
  ): void {
    const normalized = normalizeCommitResult(result);
    const prevStatus = this.status;

    this.lastCommittedAt = normalized.committedAt;
    this.failedWrites.clear();

    if (normalized.storageMode === 'fallback') {
      this.storageMode = 'fallback';
      this.lastError = normalized.fallbackReason || 'IndexedDB on ajutiselt kättesaamatu';
      for (const key of keys) {
        this.degradedWrites.set(key, undefined);
      }
      this.status = 'degraded';
    } else {
      this.storageMode = 'indexeddb';
      this.lastError = null;
      this.degradedWrites.clear();
      this.status = this.pending.size > 0 || this.inFlightByKey.size > 0 ? 'saving' : 'saved';
    }

    this.emitState(prevStatus);

    if (normalized.storageMode === 'indexeddb') {
      this.broadcastCommit(isFullReplace ? 'garden-replaced' : 'keys-committed', keys, normalized.committedAt);
    }
  }

  /**
   * Immediately flushes all pending debounced writes AND waits for every in-flight
   * IndexedDB transaction to commit before resolving.
   */
  public async flushAll(): Promise<void> {
    while (this.pending.size > 0 || this.inFlightByKey.size > 0) {
      const pendingKeys = Array.from(this.pending.keys());
      for (const key of pendingKeys) {
        this.triggerCommitForKey(key);
      }

      const activePromises = Array.from(this.inFlightByKey.values());
      if (activePromises.length === 0) break;
      await Promise.allSettled(activePromises);
    }
  }

  /**
   * Retries committing any failed or fallback-degraded keys back to IndexedDB.
   * Returns true only when all retried keys commit durably to IndexedDB.
   */
  public async retryFailed(): Promise<boolean> {
    const keysToRetry = new Map<string, unknown>();
    for (const [key, val] of this.failedWrites.entries()) {
      keysToRetry.set(key, val);
    }
    for (const [key, val] of this.degradedWrites.entries()) {
      if (!keysToRetry.has(key) && val !== undefined) {
        keysToRetry.set(key, val);
      }
    }

    if (keysToRetry.size === 0) {
      return this.status === 'saved';
    }

    for (const [key, val] of keysToRetry.entries()) {
      this.failedWrites.delete(key);
      this.degradedWrites.delete(key);
      this.schedulePersist(key, val, 0);
    }

    await this.flushAll();
    return this.status === 'saved';
  }

  private triggerCommitForKey(key: string): Promise<void> {
    const existingInFlight = this.inFlightByKey.get(key);
    if (existingInFlight) {
      // A serialized worker loop for this key is already active and will pick up the latest pending entry
      return existingInFlight;
    }

    if (!this.pending.has(key)) {
      return Promise.resolve();
    }

    const runner = this.drainKeyQueue(key);
    this.inFlightByKey.set(key, runner);
    this.recomputeAndEmit();

    void runner.finally(() => {
      if (this.inFlightByKey.get(key) === runner) {
        this.inFlightByKey.delete(key);
      }
      this.recomputeAndEmit();
    });

    return runner;
  }

  private async drainKeyQueue(key: string): Promise<void> {
    while (true) {
      const entry = this.pending.get(key);
      if (!entry) break;

      if (entry.timer) {
        clearTimeout(entry.timer);
      }
      this.pending.delete(key);

      const epoch = this.writeEpoch;
      const valueToCommit = entry.value;

      try {
        const rawResult = await setStoredItem(key, valueToCommit);
        if (epoch !== this.writeEpoch) {
          // A barrier/cancel occurred while this write was in flight; discard stale completion state
          continue;
        }

        const result = normalizeCommitResult(rawResult);
        this.lastCommittedAt = result.committedAt;
        this.failedWrites.delete(key);

        if (result.storageMode === 'fallback') {
          this.degradedWrites.set(key, valueToCommit);
          this.storageMode = 'fallback';
          this.lastError = result.fallbackReason || 'IndexedDB on kättesaamatu — kasutusel varumälu';
        } else {
          this.degradedWrites.delete(key);
          if (this.degradedWrites.size === 0) {
            this.storageMode = 'indexeddb';
          }
          if (this.failedWrites.size === 0 && this.degradedWrites.size === 0) {
            this.lastError = null;
          }
          this.broadcastCommit('keys-committed', [key], result.committedAt);
        }
      } catch (err) {
        if (epoch !== this.writeEpoch) {
          continue;
        }
        this.failedWrites.set(key, valueToCommit);
        this.lastError = err instanceof Error ? err.message : 'Andmete salvestamine ebaõnnestus';
      }
    }
  }

  public dispose(): void {
    this.cancelAllPending();
    if (typeof window !== 'undefined' && this.onPageHide) {
      window.removeEventListener('pagehide', this.onPageHide);
      this.onPageHide = null;
    }
    if (typeof window !== 'undefined' && this.onOnline) {
      window.removeEventListener('online', this.onOnline);
      this.onOnline = null;
    }
    if (typeof document !== 'undefined' && this.onVisibilityChange) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.onVisibilityChange = null;
    }
    this.lifecycleBound = false;
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // ignore
      }
      this.channel = null;
    }
  }
}

export const persistenceCoordinator = new GardenPersistenceCoordinator();
