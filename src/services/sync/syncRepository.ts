import { GardenStateSnapshot, replaceGardenState } from '../gardenState';
import { getStoredItem, setStoredItem } from '../../logic/storageDb';
import { CURRENT_SCHEMA_VERSION } from '../../lib/migrations';
import type {
  CropRotationSnapshot,
  MicroclimateProfileSnapshot,
  Plant,
  SoilCareSnapshot
} from '../../types';
import {
  INITIAL_BEDS,
  INITIAL_TASKS,
  INITIAL_JOURNAL,
  INITIAL_SETTINGS,
  INITIAL_YARD_PLAN
} from '../../data/defaultData';

export class SyncRepository {
  /**
   * Reads complete local state snapshot from durable storage.
   */
  async getLocalSnapshot(): Promise<GardenStateSnapshot> {
    const beds = await getStoredItem('beds', INITIAL_BEDS);
    const tasks = await getStoredItem('tasks', INITIAL_TASKS);
    const journal = await getStoredItem('journal', INITIAL_JOURNAL);
    const settings = await getStoredItem('settings', INITIAL_SETTINGS);
    const yardPlan = await getStoredItem('yard_plan', INITIAL_YARD_PLAN);
    const storedPlants = await getStoredItem<Plant[]>('plants', []);
    const customPlants = storedPlants.filter((p) => p?.isCustom);
    const cropRotation = await getStoredItem<CropRotationSnapshot | undefined>('crop_rotation', undefined);
    const microclimateProfile = await getStoredItem<MicroclimateProfileSnapshot | undefined>(
      'microclimate_profile',
      undefined
    );
    const soilCare = await getStoredItem<SoilCareSnapshot | undefined>('soil_care', undefined);

    return {
      beds,
      gardenItems: beds,
      tasks,
      journal,
      journalPages: journal,
      customPlants,
      settings,
      yardPlan,
      cropRotation,
      microclimateProfile,
      soilCare,
      schemaVersion: CURRENT_SCHEMA_VERSION
    };
  }

  /**
   * Writes the state snapshot atomically via replaceGardenState contract.
   */
  async saveLocalSnapshot(
    snapshot: unknown,
    source: 'import' | 'sync-pull' | 'restore'
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await replaceGardenState(snapshot, { source });
    if (res.ok) {
      return { ok: true };
    }
    return { ok: false, error: res.error.message };
  }

  /**
   * Gets the last known server revision number.
   */
  async getLocalRevision(): Promise<number> {
    return getStoredItem<number>('sync_revision', 0);
  }

  /**
   * Persists the current server revision number.
   */
  async setLocalRevision(revision: number): Promise<void> {
    await setStoredItem('sync_revision', revision);
  }
}
