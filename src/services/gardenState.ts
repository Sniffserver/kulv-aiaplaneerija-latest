import {
  GardenBed,
  Task,
  JournalEntry,
  Plant,
  AppSettings,
  YardPlan,
  CropRotationSnapshot,
  MicroclimateProfileSnapshot,
  SeedInventorySnapshot,
  SoilCareSnapshot,
  GrowingCycle
} from '../types';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
import { validateGardenBackup, validateGardenBackupObject } from '../lib/validation/backupSchema';
import { importPlan, CURRENT_SCHEMA_VERSION } from '../lib/migrations';
import { replaceAllStoresTransactionally, readStoredEntry } from '../logic/storageDb';
import { persistenceCoordinator } from './persistenceCoordinator';

export interface GardenStateSnapshot {
  gardenItems?: GardenBed[];
  beds: GardenBed[];
  tasks: Task[];
  journalPages?: JournalEntry[];
  journal: JournalEntry[];
  customPlants?: Plant[];
  structures?: unknown[];
  devices?: unknown[];
  observations?: unknown[];
  settings: AppSettings;
  yardPlan: YardPlan;
  cropRotation?: CropRotationSnapshot;
  microclimateProfile?: MicroclimateProfileSnapshot;
  seedInventory?: SeedInventorySnapshot;
  soilCare?: SoilCareSnapshot;
  growingCycles?: GrowingCycle[];
  schemaVersion: number;
}

export type ReplaceError =
  | { type: 'VALIDATION_FAILED'; message: string; details?: unknown }
  | { type: 'MIGRATION_FAILED'; message: string; details?: unknown }
  | { type: 'STORAGE_FAILED'; message: string; details?: unknown }
  | { type: 'CONCURRENCY_CONFLICT'; message: string };

export type ReplaceGardenStateResult = { ok: true; snapshot: GardenStateSnapshot } | { ok: false; error: ReplaceError };

const MANAGED_STORE_KEYS = [
  'beds',
  'tasks',
  'journal',
  'settings',
  'yard_plan',
  'plants',
  'crop_rotation',
  'microclimate_profile',
  'seed_inventory',
  'soil_care',
  'growing_cycles'
] as const;

// In-memory mutex to prevent concurrent replacement race conditions
let isReplacing = false;

export function mergeCustomWithDefaultPlants(customPlants: Plant[]): Plant[] {
  const normalizedCustom = customPlants.map((p) => ({ ...p, isCustom: true }));
  const customIds = new Set(normalizedCustom.map((p) => p.id));
  return [...normalizedCustom, ...DEFAULT_PLANTS.filter((dp) => !customIds.has(dp.id))];
}

/**
 * Replaces the ENTIRE garden state atomically.
 *
 * Contract:
 * - Validation and migration happen BEFORE any persistence barrier or write.
 * - Quiesces ALL queued AND in-flight debounced writes so no stale save can
 *   finish after the replacement commits and clobber restored data.
 * - Either ALL stores commit in a single IndexedDB transaction, or NONE are mutated
 *   (with full snapshot rollback if storage throws).
 * - Emits exactly one event ('garden:replaced') and notifies sibling tabs after commit.
 */
export async function replaceGardenState(
  raw: unknown,
  options: { source: 'import' | 'sync-pull' | 'restore'; language?: 'et' | 'en' }
): Promise<ReplaceGardenStateResult> {
  const isEn = options.language === 'en';
  if (isReplacing) {
    return {
      ok: false,
      error: {
        type: 'CONCURRENCY_CONFLICT',
        message: isEn
          ? 'Another garden restore is already in progress. Please wait a moment.'
          : 'Teine aiaandmete taastamine on juba pooleli. Palun oota hetk.'
      }
    };
  }

  isReplacing = true;

  try {
    // 1. Parse string if needed
    let parsed: unknown = raw;
    if (typeof raw === 'string') {
      try {
        parsed = JSON.parse(raw);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : isEn
              ? 'could not parse JSON'
              : 'faili ei õnnestunud lugeda';
        return {
          ok: false,
          error: {
            type: 'VALIDATION_FAILED',
            message: isEn ? `Invalid JSON format: ${message}` : `Vigane JSON-vorming: ${message}`
          }
        };
      }
    }

    if (!parsed || typeof parsed !== 'object') {
      return {
        ok: false,
        error: {
          type: 'VALIDATION_FAILED',
          message: isEn
            ? 'Backup data must be a valid JSON object.'
            : 'Varukoopia andmed peavad olema JSON-objekt.'
        }
      };
    }

    // 2. Validate against schema BEFORE cancelling any pending saves
    const validation =
      typeof raw === 'string'
        ? validateGardenBackup(raw)
        : validateGardenBackupObject(parsed);
    if (!validation.success || !validation.data) {
      return {
        ok: false,
        error: {
          type: 'VALIDATION_FAILED',
          message:
            (isEn
              ? 'This file does not match the KÜLV backup format.'
              : validation.errorMessage || 'Andmed ei vasta KÜLV varukoopia vormingule.'),
          details: validation.errorMessage
        }
      };
    }

    const data = validation.data;

    // 3. Migrate and validate YardPlan FIRST before any persistence write
    let migratedYardPlan: YardPlan;
    try {
      if (data.yardPlan) {
        migratedYardPlan = importPlan(data.yardPlan);
      } else if (data.beds && data.beds.length > 0) {
        migratedYardPlan = importPlan(data.beds);
      } else {
        migratedYardPlan = importPlan({
          id: 'yard-plan-default',
          name: isEn ? 'My yard plan' : 'Minu aia krundiplaan',
          schemaVersion: CURRENT_SCHEMA_VERSION,
          units: 'metric',
          widthM: data.settings?.yardWidthM || 20,
          lengthM: data.settings?.yardLengthM || 30,
          northAngleDeg: data.settings?.northAngle || 0,
          entities: [],
          trash: [],
          layers: []
        });
      }
    } catch (migErr: unknown) {
      const message =
        migErr instanceof Error
          ? migErr.message
          : isEn
            ? 'unknown migration error'
            : 'tundmatu migratsiooniviga';
      return {
        ok: false,
        error: {
          type: 'MIGRATION_FAILED',
          message: isEn
            ? `Could not update yard plan data: ${message}`
            : `Krundiplaani uuendamine ebaõnnestus: ${message}`
        }
      };
    }

    // 4. Construct complete validated snapshot
    const customPlants = Array.isArray(data.customPlants) ? (data.customPlants as Plant[]) : [];
    const mergedPlants = mergeCustomWithDefaultPlants(customPlants);
    const snapshot: GardenStateSnapshot = {
      beds: data.beds || [],
      gardenItems: data.beds || [],
      tasks: data.tasks || [],
      journal: data.journal || [],
      journalPages: data.journal || [],
      customPlants,
      settings: data.settings,
      yardPlan: migratedYardPlan,
      cropRotation: data.cropRotation,
      microclimateProfile: data.microclimateProfile,
      seedInventory: data.seedInventory,
      soilCare: data.soilCare,
      growingCycles: Array.isArray(data.growingCycles) ? data.growingCycles : [],
      schemaVersion: CURRENT_SCHEMA_VERSION
    };

    // 5. Barrier: cancel queued debounced writes AND drain all in-flight transactions
    await persistenceCoordinator.quiesceAndCancelPending();

    // Capture exact pre-write snapshot for rollback guarantee
    const previousEntries: Record<string, unknown> = {};
    const previouslyAbsentKeys: string[] = [];
    try {
      const reads = await Promise.all(
        MANAGED_STORE_KEYS.map(async (key) => ({ key, entry: await readStoredEntry(key) }))
      );
      for (const { key, entry } of reads) {
        if (entry.found) {
          previousEntries[key] = entry.value;
        } else {
          previouslyAbsentKeys.push(key);
        }
      }
    } catch {
      // Best-effort snapshot if storage read fails
    }

    // 6. Single atomic transaction across all keys
    const entriesToPersist: Record<string, unknown> = {
      beds: snapshot.beds,
      tasks: snapshot.tasks,
      journal: snapshot.journal,
      settings: snapshot.settings,
      yard_plan: snapshot.yardPlan,
      plants: mergedPlants
    };
    const keysToDelete: string[] = [];

    if (snapshot.cropRotation) {
      entriesToPersist.crop_rotation = snapshot.cropRotation;
    } else if (options.source === 'restore') {
      keysToDelete.push('crop_rotation');
    }

    if (snapshot.microclimateProfile) {
      entriesToPersist.microclimate_profile = snapshot.microclimateProfile;
    } else if (options.source === 'restore') {
      keysToDelete.push('microclimate_profile');
    }

    if (snapshot.seedInventory) {
      entriesToPersist.seed_inventory = snapshot.seedInventory;
    } else if (options.source === 'restore') {
      keysToDelete.push('seed_inventory');
    }

    if (snapshot.soilCare) {
      entriesToPersist.soil_care = snapshot.soilCare;
    } else if (options.source === 'restore') {
      keysToDelete.push('soil_care');
    }

    if (Array.isArray(snapshot.growingCycles)) {
      entriesToPersist.growing_cycles = snapshot.growingCycles;
    } else if (options.source === 'restore') {
      keysToDelete.push('growing_cycles');
    }

    let commitResult;
    try {
      commitResult = await replaceAllStoresTransactionally(entriesToPersist, keysToDelete);
    } catch (storageErr: unknown) {
      // Rollback attempt if storage write failed
      try {
        if (Object.keys(previousEntries).length > 0 || previouslyAbsentKeys.length > 0) {
          await replaceAllStoresTransactionally(previousEntries, previouslyAbsentKeys);
        }
      } catch {
        // Rollback failed
      }
      const message =
        storageErr instanceof Error
          ? storageErr.message
          : isEn
            ? 'storage transaction error'
            : 'salvestusviga';
      return {
        ok: false,
        error: {
          type: 'STORAGE_FAILED',
          message: isEn
            ? `Could not save to local storage: ${message}`
            : `Kohalikku mällu salvestamine ebaõnnestus: ${message}`
        }
      };
    }

    // Update coordinator durability state and broadcast to sibling tabs
    persistenceCoordinator.recordExternalAtomicCommit(
      commitResult,
      [...Object.keys(entriesToPersist), ...keysToDelete],
      true
    );

    // 7. Emit exactly one event ('garden:replaced') after successful atomic transaction
    const event = new CustomEvent('garden:replaced', {
      detail: {
        snapshot,
        source: options.source
      }
    });
    gardenEventTarget.dispatchEvent(event);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(event);
    }

    return {
      ok: true,
      snapshot
    };
  } finally {
    isReplacing = false;
  }
}

// Universal event emitter supporting both Node.js (Vitest) and Browser environments
const gardenEventTarget = new EventTarget();

export function subscribeGardenReplaced(
  callback: (detail: { snapshot: GardenStateSnapshot; source: 'import' | 'sync-pull' | 'restore' }) => void
): () => void {
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ snapshot: GardenStateSnapshot; source: 'import' | 'sync-pull' | 'restore' }>;
    if (custom.detail) {
      callback(custom.detail);
    }
  };
  gardenEventTarget.addEventListener('garden:replaced', handler);
  return () => {
    gardenEventTarget.removeEventListener('garden:replaced', handler);
  };
}
