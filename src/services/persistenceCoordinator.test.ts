import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GardenPersistenceCoordinator } from './persistenceCoordinator';
import * as storageDb from '../logic/storageDb';

describe('GardenPersistenceCoordinator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const mockCommitResult: storageDb.StorageCommitResult = {
    storageMode: 'indexeddb',
    committedAt: '2026-05-15T10:00:00.000Z'
  };

  it('debounces rapid mutations to the same key into a single storage write', async () => {
    const setSpy = vi.spyOn(storageDb, 'setStoredItem').mockResolvedValue(mockCommitResult);
    const coordinator = new GardenPersistenceCoordinator();

    coordinator.schedulePersist('beds', [{ id: '1' }], 200);
    coordinator.schedulePersist('beds', [{ id: '1' }, { id: '2' }], 200);
    coordinator.schedulePersist('beds', [{ id: '1' }, { id: '2' }, { id: '3' }], 200);

    expect(setSpy).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(200);
    expect(setSpy).toHaveBeenCalledTimes(1);
    expect(setSpy).toHaveBeenCalledWith('beds', [{ id: '1' }, { id: '2' }, { id: '3' }]);
  });

  it('cancels pending writes when cancelAllPending is called before atomic replace', async () => {
    const setSpy = vi.spyOn(storageDb, 'setStoredItem').mockResolvedValue(mockCommitResult);
    const coordinator = new GardenPersistenceCoordinator();

    coordinator.schedulePersist('tasks', [{ id: 'stale' }], 300);
    coordinator.cancelAllPending();

    await vi.advanceTimersByTimeAsync(500);
    expect(setSpy).not.toHaveBeenCalled();
  });

  it('flushes all pending keys immediately via flushAll and emits saved status', async () => {
    const setSpy = vi.spyOn(storageDb, 'setStoredItem').mockResolvedValue(mockCommitResult);
    const coordinator = new GardenPersistenceCoordinator();
    const statuses: string[] = [];
    const unsubscribe = coordinator.subscribeStatus((s) => statuses.push(s));

    coordinator.schedulePersist('beds', [], 350);
    coordinator.schedulePersist('journal', [], 350);

    await coordinator.flushAll();
    expect(setSpy).toHaveBeenCalledTimes(2);
    expect(statuses).toContain('saving');
    expect(statuses[statuses.length - 1]).toBe('saved');

    unsubscribe();
  });
});

describe('PWA Precache Manifest & Service Worker Build Stamping', () => {
  it('generates dist/precache-manifest.json and stamps deterministic BUILD_ID into dist/sw.js', async () => {
    const tempDist = mkdtempSync(join(tmpdir(), 'kulv-pwa-test-'));
    try {
      mkdirSync(join(tempDist, 'assets'), { recursive: true });
      mkdirSync(join(tempDist, 'fonts'), { recursive: true });

      writeFileSync(join(tempDist, 'index.html'), '<!doctype html><html><body>KÜLV</body></html>', 'utf8');
      writeFileSync(join(tempDist, 'assets', 'index-abc123.js'), 'console.log("ok");', 'utf8');
      writeFileSync(join(tempDist, 'assets', 'style-def456.css'), 'body {}', 'utf8');
      writeFileSync(join(tempDist, 'assets', 'ignore.map'), '{}', 'utf8');
      writeFileSync(join(tempDist, 'fonts', 'fraunces.woff2'), 'font-bytes', 'utf8');
      writeFileSync(
        join(tempDist, 'sw.js'),
        "const BUILD_ID_TOKEN = '__KULV_BUILD_ID__';\nconst BUILD_ID = BUILD_ID_TOKEN;",
        'utf8'
      );

      // @ts-expect-error ESM build script without .d.ts
      const { generatePrecacheArtifacts } = await import('../../scripts/generate-precache-manifest.mjs');
      const result = generatePrecacheArtifacts(tempDist);

      expect(result.stampedSw).toBe(true);
      expect(result.buildId).toMatch(/^[a-f0-9]{12}$/);
      expect(result.assetFiles).toEqual([
        'assets/index-abc123.js',
        'assets/style-def456.css',
        'fonts/fraunces.woff2'
      ]);

      const manifest = JSON.parse(readFileSync(join(tempDist, 'precache-manifest.json'), 'utf8'));
      expect(manifest).toEqual(result.assetFiles);

      const stampedSw = readFileSync(join(tempDist, 'sw.js'), 'utf8');
      expect(stampedSw).toContain(result.buildId);
      expect(stampedSw).not.toContain('__KULV_BUILD_ID__');
    } finally {
      rmSync(tempDist, { recursive: true, force: true });
    }
  });
});
