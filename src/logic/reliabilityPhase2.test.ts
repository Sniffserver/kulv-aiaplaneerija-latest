import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as storageDb from './storageDb';
import {
  setStoredItem,
  getStoredItem,
  runStorageMigrationAndRecovery,
  resetDatabaseConnection
} from './storageDb';
import { GardenPersistenceCoordinator, persistenceCoordinator } from '../services/persistenceCoordinator';
import { replaceGardenState } from '../services/gardenState';
import {
  getCalendarWeekday,
  getTodayInTimeZone,
  formatTimeInTimeZone,
  parseWallClockDateTime
} from './dateTime';
import {
  fetchLiveWeather,
  getFallbackWeather,
  getEstonianDayName,
  resetWeatherServiceState
} from './weatherService';
import { PlantingCalendar } from './plantingCalendar';
import { PwaLifecycleController } from '../lib/pwa/registerSw';
import { DEFAULT_PLANTS } from '../data/defaultPlants';

describe('Phase 2 — Transaction-Committed Storage Durability & Recovery', () => {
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

  it('never resolves setStoredItem on request.onsuccess before transaction.oncomplete commits', async () => {
    let fireTxComplete!: () => void;
    let settled = false;

    const fakeDb = {
      onversionchange: null,
      onclose: null,
      transaction: () => {
        const tx: any = {
          oncomplete: null,
          onerror: null,
          onabort: null,
          error: null,
          objectStore: () => ({
            put: () => {
              const req: any = { onsuccess: null, onerror: null };
              queueMicrotask(() => {
                // request.onsuccess fires immediately, BEFORE tx commits
                req.onsuccess?.();
              });
              return req;
            }
          })
        };
        fireTxComplete = () => tx.oncomplete?.();
        return tx;
      }
    };

    const mockFactory = {
      open: () => {
        const openReq: any = { result: fakeDb, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null };
        queueMicrotask(() => openReq.onsuccess?.());
        return openReq;
      }
    };

    vi.stubGlobal('indexedDB', mockFactory);
    resetDatabaseConnection();

    const writePromise = setStoredItem('beds', [{ id: 'tx_test' }]).then((res) => {
      settled = true;
      return res;
    });

    // Flush microtasks — request.onsuccess has fired, but tx.oncomplete has NOT fired yet
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);

    // Now commit the transaction
    fireTxComplete();
    const result = await writePromise;
    expect(settled).toBe(true);
    expect(result.storageMode).toBe('indexeddb');
  });

  it('reports fallback storageMode when IndexedDB transaction aborts after request.onsuccess', async () => {
    const fakeDb = {
      onversionchange: null,
      onclose: null,
      transaction: () => {
        const tx: any = {
          oncomplete: null,
          onerror: null,
          onabort: null,
          error: new Error('Disk quota aborted commit'),
          objectStore: () => ({
            put: () => {
              const req: any = { onsuccess: null, onerror: null };
              queueMicrotask(() => {
                req.onsuccess?.();
                queueMicrotask(() => tx.onabort?.());
              });
              return req;
            }
          })
        };
        return tx;
      }
    };

    vi.stubGlobal('indexedDB', {
      open: () => {
        const openReq: any = { result: fakeDb, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null };
        queueMicrotask(() => openReq.onsuccess?.());
        return openReq;
      }
    });
    resetDatabaseConnection();

    const result = await setStoredItem('tasks', [{ id: 't1' }]);
    expect(result.storageMode).toBe('fallback');
    expect(result.fallbackReason).toContain('Disk quota aborted commit');
    expect(localStorage.getItem('kulv_tasks')).toBe(JSON.stringify([{ id: 't1' }]));
  });

  it('migrates legacy localStorage records atomically and quarantines corrupt JSON during startup recovery', async () => {
    localStorage.setItem(
      'kulv_microclimate_profile',
      JSON.stringify({
        name: 'Külmalohk',
        averageNightOffset: -2.1,
        terrainClassification: 'frost_pocket',
        description: 'Jahe org',
        samplesCount: 4
      })
    );
    localStorage.setItem('kulv_journal', '{corrupt-truncated-json');

    const report = await runStorageMigrationAndRecovery();

    expect(report.storageMode).toBe('indexeddb');
    expect(report.migratedKeys).toContain('microclimate_profile');
    expect(report.quarantinedKeys).toContain('journal');

    // Corrupt localStorage entry was cleaned so boot succeeds cleanly
    expect(localStorage.getItem('kulv_journal')).toBeNull();

    // Migrated microclimate record persists in IndexedDB even after clearing localStorage
    localStorage.removeItem('kulv_microclimate_profile');
    const restored = await getStoredItem<any>('microclimate_profile', null);
    expect(restored?.name).toBe('Külmalohk');
    expect(restored?.averageNightOffset).toBe(-2.1);
  });
});

describe('Phase 2 — Persistence Serialization, Restore Barrier, Degraded Retry & Cross-Tab Sync', () => {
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

  it('serializes overlapping writes for the same key so stale writes never overwrite newer values', async () => {
    const commitOrder: string[] = [];
    let releaseFirst!: () => void;

    const setSpy = vi.spyOn(storageDb, 'setStoredItem').mockImplementation(async (_key, value: any) => {
      if (value.rev === 1) {
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      }
      commitOrder.push(`rev-${value.rev}`);
      return { storageMode: 'indexeddb', committedAt: new Date().toISOString() };
    });

    const coordinator = new GardenPersistenceCoordinator();
    coordinator.schedulePersist('beds', { rev: 1 }, 0);
    await new Promise((r) => setTimeout(r, 10));

    // Write #1 is now in flight; schedule rev 2 and rev 3 before rev 1 completes
    coordinator.schedulePersist('beds', { rev: 2 }, 0);
    coordinator.schedulePersist('beds', { rev: 3 }, 0);

    // Status must stay 'saving' until ALL queued writes commit
    expect(coordinator.getStatus()).toBe('saving');

    releaseFirst();
    await coordinator.flushAll();

    // rev-2 was coalesced into rev-3 while rev-1 was in flight, and rev-3 committed strictly AFTER rev-1
    expect(commitOrder).toEqual(['rev-1', 'rev-3']);
    expect(coordinator.getStatus()).toBe('saved');
    expect(setSpy).toHaveBeenCalledTimes(2);
    coordinator.dispose();
  });

  it('reports degraded fallback mode honestly and recovers to saved via retryFailed()', async () => {
    const setSpy = vi
      .spyOn(storageDb, 'setStoredItem')
      .mockResolvedValueOnce({
        storageMode: 'fallback',
        committedAt: new Date().toISOString(),
        fallbackReason: 'IndexedDB blocked'
      })
      .mockResolvedValueOnce({
        storageMode: 'indexeddb',
        committedAt: new Date().toISOString()
      });

    const coordinator = new GardenPersistenceCoordinator();
    coordinator.schedulePersist('settings', { locationName: 'Tartu' }, 0);
    await coordinator.flushAll();

    expect(coordinator.getStatus()).toBe('degraded');
    expect(coordinator.getSnapshot().storageMode).toBe('fallback');
    expect(coordinator.getSnapshot().lastError).toBe('IndexedDB blocked');

    const recovered = await coordinator.retryFailed();
    expect(recovered).toBe(true);
    expect(coordinator.getStatus()).toBe('saved');
    expect(coordinator.getSnapshot().storageMode).toBe('indexeddb');
    expect(coordinator.getSnapshot().lastError).toBeNull();
    expect(setSpy).toHaveBeenCalledTimes(2);
    coordinator.dispose();
  });

  it('quiesces in-flight debounced writes before backup restore so stale saves never clobber restored data', async () => {
    let releaseSlowWrite!: () => void;
    const origSetStoredItem = storageDb.setStoredItem;

    const slowSpy = vi.spyOn(storageDb, 'setStoredItem').mockImplementation(async (key, val) => {
      if (key === 'beds') {
        await new Promise<void>((resolve) => {
          releaseSlowWrite = resolve;
        });
      }
      return origSetStoredItem(key, val);
    });

    // Kick off a debounced write that becomes in-flight
    persistenceCoordinator.schedulePersist('beds', [{ id: 'stale-bed', name: 'Aegunud peenar' }], 0);
    await new Promise((r) => setTimeout(r, 15));

    const restoreBackup = {
      version: '2.0.0',
      exportedAt: '2026-05-15T10:00:00.000Z',
      appName: 'KÜLV',
      settings: {
        locationName: 'Viljandi',
        lat: 58.3639,
        lng: 25.59,
        springFrostDate: '05-22',
        autumnFrostDate: '09-20',
        yardWidthM: 20,
        yardLengthM: 30,
        northAngle: 0,
        themeMode: 'light'
      },
      beds: [
        {
          id: 'restored-bed-1',
          name: 'Taastatud peenar',
          type: 'raisedBed',
          x: 2,
          y: 2,
          width: 1.2,
          length: 2.4,
          height: 0.3,
          rotation: 0,
          coverType: 'none',
          notes: '',
          plantings: [],
          calculatedSunHours: 8
        }
      ],
      journal: [],
      tasks: []
    };

    const restorePromise = replaceGardenState(restoreBackup, { source: 'restore' });

    // Release the slow earlier write after restore has begun waiting at the barrier
    await new Promise((r) => setTimeout(r, 15));
    releaseSlowWrite();

    const result = await restorePromise;
    expect(result.ok).toBe(true);

    const finalBeds = await getStoredItem<any[]>('beds', []);
    expect(finalBeds).toHaveLength(1);
    expect(finalBeds[0].name).toBe('Taastatud peenar');

    slowSpy.mockRestore();
  });

  it('broadcasts committed keys across tabs via BroadcastChannel without echoing back to sender', async () => {
    const channels = new Set<MockBroadcastChannel>();
    class MockBroadcastChannel {
      onmessage: ((event: MessageEvent) => void) | null = null;
      constructor(public readonly name: string) {
        channels.add(this);
      }
      postMessage(data: unknown) {
        for (const ch of channels) {
          if (ch !== this && ch.name === this.name) {
            ch.onmessage?.({ data } as MessageEvent);
          }
        }
      }
      close() {
        channels.delete(this);
      }
    }

    vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);

    const tabA = new GardenPersistenceCoordinator();
    const tabB = new GardenPersistenceCoordinator();

    const receivedInA: string[][] = [];
    const receivedInB: string[][] = [];

    tabA.subscribeExternalCommit((msg) => receivedInA.push(msg.keys));
    tabB.subscribeExternalCommit((msg) => receivedInB.push(msg.keys));

    tabA.schedulePersist('tasks', [{ id: 'cross-tab-task' }], 0);
    await tabA.flushAll();

    expect(receivedInA).toEqual([]);
    expect(receivedInB).toEqual([['tasks']]);

    tabA.dispose();
    tabB.dispose();
  });
});

describe('Phase 2 — Deterministic Weather, Timezone & Calendar Math', () => {
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    localStorage.clear();
    sessionStorage.clear();
    resetDatabaseConnection();
    resetWeatherServiceState();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetDatabaseConnection();
  });

  it('computes calendar weekdays, wall-clock hourly labels, and timezone-aware today deterministically', () => {
    // 2026-05-15 is a Friday (5) everywhere on Earth
    expect(getCalendarWeekday('2026-05-15')).toBe(5);
    expect(getEstonianDayName('2026-05-15', 2)).toBe('Reede');

    // Open-Meteo wall-clock strings never shift across browser timezones
    expect(parseWallClockDateTime('2026-05-15T12:00')).toEqual({
      date: '2026-05-15',
      hour: '12:00',
      weekdayLetter: 'R'
    });

    // At 2026-05-15T22:30:00Z it is already 01:30 on May 16 in Europe/Tallinn (UTC+3 DST),
    // while still 15:30 on May 15 in America/Los_Angeles (UTC-7 DST)
    const instant = new Date('2026-05-15T22:30:00.000Z');
    expect(getTodayInTimeZone('Europe/Tallinn', instant)).toBe('2026-05-16');
    expect(formatTimeInTimeZone(instant, 'Europe/Tallinn')).toBe('01:30');
    expect(getTodayInTimeZone('America/Los_Angeles', instant)).toBe('2026-05-15');
    expect(formatTimeInTimeZone(instant, 'America/Los_Angeles')).toBe('15:30');
  });

  it('generates date-relative fallback forecasts anchored to the reference instant and garden timezone', () => {
    const fixedInstant = new Date('2027-04-10T22:30:00.000Z'); // 2027-04-11 01:30 in Europe/Tallinn
    const fallback = getFallbackWeather(59.437, 24.754, 'Tallinn', fixedInstant, 'Europe/Tallinn');

    expect(fallback.timezone).toBe('Europe/Tallinn');
    expect(fallback.source).toBe('fallback');
    expect(fallback.lastUpdated).toBe('01:30');
    expect(fallback.dailyForecast?.[0].date).toBe('2027-04-11');
    expect(fallback.dailyForecast?.[6].date).toBe('2027-04-17');
  });

  it('persists live weather durably in IndexedDB and recovers offline after cold restart', async () => {
    const mockPayload = {
      timezone: 'Europe/Tallinn',
      utc_offset_seconds: 10800,
      current: {
        temperature_2m: 19.4,
        relative_humidity_2m: 54,
        apparent_temperature: 18.8,
        precipitation: 0,
        weather_code: 0,
        wind_speed_10m: 2.5
      },
      daily: {
        time: ['2026-05-15', '2026-05-16', '2026-05-17'],
        weather_code: [0, 1, 2],
        temperature_2m_max: [21, 20, 18],
        temperature_2m_min: [9, 8, 6],
        apparent_temperature_min: [8, 7, 5],
        precipitation_sum: [0, 0, 0.2],
        precipitation_probability_max: [5, 10, 20]
      },
      hourly: {
        time: ['2026-05-15T09:00', '2026-05-15T12:00', '2026-05-15T15:00'],
        temperature_2m: [14.0, 19.4, 21.0]
      }
    };

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify(mockPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const live = await fetchLiveWeather(59.44, 24.75, 'Tallinn', true);
    expect(live.isLive).toBe(true);
    expect(live.source).toBe('live');
    expect(live.timezone).toBe('Europe/Tallinn');
    expect(live.hourlyForecast?.[0]).toEqual({ time: 'R 09:00', hour: '09:00', temp: 14 });

    // Simulate cold offline browser restart: clear memory cache AND sessionStorage, fail network
    resetWeatherServiceState();
    sessionStorage.clear();
    fetchMock.mockRejectedValueOnce(new Error('Network offline'));

    const offlineRecovered = await fetchLiveWeather(59.44, 24.75, 'Tallinn', true);
    expect(offlineRecovered.temperature).toBe(19.4);
    expect(offlineRecovered.isLive).toBe(false);
    expect(offlineRecovered.source).toBe('cached');
    expect(offlineRecovered.timezone).toBe('Europe/Tallinn');
  });

  it('computes PlantingCalendar outdoor and harvest dates using pure UTC calendar math without timezone drift', () => {
    const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat') || DEFAULT_PLANTS[0];
    const timeline = PlantingCalendar.calculateTimeline(
      { ...tomato, weeksBeforeFrostSowIndoors: 8, weeksAfterFrostPlantOut: 1, daysToMaturity: 70 },
      '05-20',
      2026,
      'none'
    );

    // 2026-05-20 + 7 days = 2026-05-27; + 70 days = 2026-08-05 (exact across UTC-8, UTC, UTC+3)
    expect(timeline.indoorSowStart).toBe('2026-03-25');
    expect(timeline.outdoorPlantStart).toBe('2026-05-27');
    expect(timeline.harvestStart).toBe('2026-08-05');
  });
});

describe('Phase 2 — Hardened Service Worker Lifecycle', () => {
  it('flushes pending persistence writes BEFORE sending SKIP_WAITING on applyUpdate()', async () => {
    const events: string[] = [];
    const flushSpy = vi.spyOn(persistenceCoordinator, 'flushAll').mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 15));
      events.push('flush-committed');
    });

    const mockWaiting = {
      postMessage: vi.fn((msg: unknown) => {
        events.push(`postMessage:${(msg as { type?: string })?.type}`);
      })
    };

    const mockRegistration = {
      waiting: mockWaiting,
      installing: null,
      addEventListener: vi.fn(),
      update: vi.fn().mockResolvedValue(undefined)
    } as unknown as ServiceWorkerRegistration;

    const controller = new PwaLifecycleController();
    controller.attachRegistration(mockRegistration);
    await controller.applyUpdate();

    expect(flushSpy).toHaveBeenCalledTimes(1);
    expect(events).toEqual(['flush-committed', 'postMessage:SKIP_WAITING']);

    flushSpy.mockRestore();
    controller.dispose();
  });

  it('enforces atomic production precaching and version inspection handshake in public/sw.js', () => {
    const swSource = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');
    expect(swSource).toContain("const isProductionBuild = BUILD_ID !== 'dev';");
    expect(swSource).toContain('throw manifestErr;');
    expect(swSource).toContain("event.data.type === 'GET_VERSION'");
    expect(swSource).toContain("type: 'SW_VERSION'");
  });

  it('ignores initial first-visit controllerchange claim and reloads only on subsequent SW updates', () => {
    const controller = new PwaLifecycleController();
    const reloadSpy = vi.fn();

    // First-ever controller claim (no prior controller): must NOT reload
    const firstReloaded = controller.handleControllerChange(reloadSpy);
    expect(firstReloaded).toBe(false);
    expect(reloadSpy).not.toHaveBeenCalled();

    // Subsequent controller replacement (SW update): MUST reload
    const secondReloaded = controller.handleControllerChange(reloadSpy);
    expect(secondReloaded).toBe(true);
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    controller.dispose();
  });
});
