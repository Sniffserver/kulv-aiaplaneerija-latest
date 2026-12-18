import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
  type Timestamp
} from 'firebase/firestore';
import type {
  AppSettings,
  CropRotationSnapshot,
  GardenBackup,
  GardenBed,
  GrowingCycle,
  JournalEntry,
  MicroclimateProfileSnapshot,
  Plant,
  SeedInventorySnapshot,
  SoilCareSnapshot,
  Task,
  YardPlan
} from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  extractCloudPhotoMimeType,
  isValidCloudPhotoDataUrl,
  type CloudPhotoMimeType
} from '../logic/imageCompressor';

export const CLOUD_SCHEMA_VERSION = 1;
export const CLOUD_QUERY_LIMIT = 200;
export const CLOUD_PHOTO_QUERY_LIMIT = 100;
export const MAX_CLOUD_SEED_PACKETS = 400;
export const MAX_CLOUD_CUSTOM_SHOPPING_ITEMS = 200;
export const MAX_CLOUD_SHOPPING_CHECKS = 400;
export const MAX_CLOUD_SUCCESSION_SLOTS = 400;
export const MAX_CLOUD_ROTATION_HISTORY = 400;
const FIRESTORE_BATCH_LIMIT = 400;

export interface CloudDocHashes {
  core?: string;
  beds: Record<string, string>;
  tasks: Record<string, string>;
  journal: Record<string, string>;
  customPlants: Record<string, string>;
  growingCycles?: Record<string, string>;
  journalPhotos: Record<string, string>;
}

export interface CloudExistingIndex {
  profileExists: boolean;
  profileHash?: string;
  coreExists: boolean;
  bedIds: Set<string>;
  taskIds: Set<string>;
  journalIds: Set<string>;
  customPlantIds: Set<string>;
  growingCycleIds?: Set<string>;
  journalPhotoIds?: Set<string>;
  docHashes?: CloudDocHashes;
}

function computeProfileHash(displayName?: string | null, email?: string | null): string {
  const safeName = displayName?.trim().slice(0, 120) || '';
  const safeEmail = email?.trim().slice(0, 254) || '';
  return JSON.stringify([safeName, safeEmail, CLOUD_SCHEMA_VERSION]);
}

export interface GardenDomainCounts {
  beds: number;
  tasks: number;
  journal: number;
  customPlants: number;
  photos: number;
  seedPackets: number;
  shoppingItems: number;
  rotationRecords: number;
  soilRecords: number;
  growingCycles: number;
}

export interface CloudGardenFetchResult {
  exists: boolean;
  existing: CloudExistingIndex;
  backup: GardenBackup | null;
  updatedAtIso: string | null;
  counts: {
    beds: number;
    tasks: number;
    journal: number;
    customPlants: number;
    photos?: number;
    seedPackets?: number;
    shoppingItems?: number;
    rotationRecords?: number;
    soilRecords?: number;
    growingCycles?: number;
  };
}

export interface CloudCorePayload {
  ownerId: string;
  schemaVersion: number;
  settings: Record<string, unknown>;
  yardPlan?: Record<string, unknown>;
  cropRotation?: Record<string, unknown>;
  microclimateProfile?: Record<string, unknown>;
  soilCare?: Record<string, unknown>;
  seedInventory?: Record<string, unknown>;
}

export interface CloudBedPayload {
  docId: string;
  data: {
    ownerId: string;
    bedId: string;
    name: string;
    payload: Record<string, unknown>;
  };
}

export interface CloudTaskPayload {
  docId: string;
  data: {
    ownerId: string;
    taskId: string;
    title: string;
    dueDate?: string;
    category?: string;
    isCompleted: boolean;
    payload: Record<string, unknown>;
  };
}

export interface CloudJournalPayload {
  docId: string;
  data: {
    ownerId: string;
    entryId: string;
    title: string;
    date: string;
    category: string;
    payload: Record<string, unknown>;
  };
}

export interface CloudCustomPlantPayload {
  docId: string;
  data: {
    ownerId: string;
    plantId: string;
    name: string;
    payload: Record<string, unknown>;
  };
}

export interface CloudGrowingCyclePayload {
  docId: string;
  data: {
    ownerId: string;
    cycleId: string;
    plantName: string;
    seasonYear: number;
    stage: GrowingCycle['stage'];
    method: GrowingCycle['method'];
    payload: Record<string, unknown>;
  };
}

export interface CloudJournalPhotoPayload {
  docId: string;
  data: {
    ownerId: string;
    entryId: string;
    photoData: string;
    mimeType: CloudPhotoMimeType;
  };
}

export interface CloudPayloadBundle {
  core: CloudCorePayload;
  beds: CloudBedPayload[];
  tasks: CloudTaskPayload[];
  journal: CloudJournalPayload[];
  customPlants: CloudCustomPlantPayload[];
  growingCycles: CloudGrowingCyclePayload[];
  journalPhotos: CloudJournalPhotoPayload[];
}

/**
 * Ensures any document ID strictly conforms to `^[a-zA-Z0-9_\-]{1,128}$`
 * as enforced by firestore.rules `isValidId`.
 */
export function sanitizeFirestoreId(rawId: unknown, fallbackPrefix = 'item'): string {
  const safePrefix = fallbackPrefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'item';
  const raw = typeof rawId === 'string' ? rawId.trim() : '';
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 128);
  if (cleaned.length >= 1) {
    return cleaned;
  }
  return `${safePrefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function truncateCloudString(
  value: unknown,
  maxLen: number,
  fallback: string
): string {
  const str = typeof value === 'string' ? value.trim() : '';
  if (!str) return fallback.slice(0, maxLen);
  return str.slice(0, maxLen);
}

/**
 * Recursively removes `undefined` fields so Firestore map validation never rejects payloads.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : stripUndefinedDeep(item))) as unknown as T;
  }
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (val !== undefined) {
      result[key] = stripUndefinedDeep(val);
    }
  }
  return result as T;
}

/**
 * Strips inline base64 data-URI images before cloud sync so Firestore documents
 * never bloat toward the 1 MiB document limit. Local state keeps the original photo.
 */
export function stripInlinePhotoForCloud(entry: JournalEntry): JournalEntry {
  if (typeof entry.photoUrl === 'string' && entry.photoUrl.trim().startsWith('data:image/')) {
    return {
      ...entry,
      photoUrl: null
    };
  }
  return entry;
}

/**
 * When restoring from cloud, preserves any local inline base64 photo for matching journal entries
 * whose cloud copy had its inline blob stripped.
 */
export function mergeLocalInlinePhotos(
  cloudJournal: JournalEntry[],
  localJournal: JournalEntry[] = []
): JournalEntry[] {
  if (!localJournal.length) return cloudJournal;
  const localPhotoMap = new Map<string, string>();
  for (const entry of localJournal) {
    if (
      entry?.id &&
      typeof entry.photoUrl === 'string' &&
      entry.photoUrl.trim().startsWith('data:image/')
    ) {
      localPhotoMap.set(entry.id, entry.photoUrl);
      localPhotoMap.set(sanitizeFirestoreId(entry.id, 'journal'), entry.photoUrl);
    }
  }
  if (localPhotoMap.size === 0) return cloudJournal;
  return cloudJournal.map((entry) => {
    if (!entry.photoUrl) {
      const localPhoto =
        localPhotoMap.get(entry.id) ||
        localPhotoMap.get(sanitizeFirestoreId(entry.id, 'journal'));
      if (localPhoto) {
        return { ...entry, photoUrl: localPhoto };
      }
    }
    return entry;
  });
}

function asPlainMap(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  return stripUndefinedDeep(value as Record<string, unknown>);
}

/**
 * Keeps Seed Vault & Shopping List safely bounded below Firestore's 1 MiB core doc limit.
 */
export function sanitizeSeedInventoryForCloud(
  snapshot: SeedInventorySnapshot | undefined
): Record<string, unknown> | undefined {
  const plain = asPlainMap(snapshot);
  if (!plain) return undefined;

  const packets = Array.isArray(plain.packets)
    ? plain.packets.slice(0, MAX_CLOUD_SEED_PACKETS)
    : [];
  const customItems = Array.isArray(plain.customItems)
    ? plain.customItems.slice(0, MAX_CLOUD_CUSTOM_SHOPPING_ITEMS)
    : [];

  const boundedChecks: Record<string, unknown> = {};
  if (plain.shoppingChecks && typeof plain.shoppingChecks === 'object' && !Array.isArray(plain.shoppingChecks)) {
    const entries = Object.entries(plain.shoppingChecks as Record<string, unknown>).slice(
      0,
      MAX_CLOUD_SHOPPING_CHECKS
    );
    for (const [key, val] of entries) {
      if (val !== undefined) {
        boundedChecks[key.slice(0, 128)] = val;
      }
    }
  }

  return stripUndefinedDeep({
    packets,
    shoppingChecks: boundedChecks,
    customItems,
    ...(typeof plain.preferredEstonianStore === 'string'
      ? { preferredEstonianStore: plain.preferredEstonianStore.slice(0, 40) }
      : {})
  });
}

/**
 * Keeps Crop Rotation succession slots & multi-year history safely bounded for Firestore.
 */
export function sanitizeCropRotationForCloud(
  snapshot: CropRotationSnapshot | undefined
): Record<string, unknown> | undefined {
  const plain = asPlainMap(snapshot);
  if (!plain) return undefined;

  return stripUndefinedDeep({
    ...plain,
    ...(Array.isArray(plain.successionSlots)
      ? { successionSlots: plain.successionSlots.slice(0, MAX_CLOUD_SUCCESSION_SLOTS) }
      : {}),
    ...(Array.isArray(plain.historyRecords)
      ? { historyRecords: plain.historyRecords.slice(0, MAX_CLOUD_ROTATION_HISTORY) }
      : {})
  });
}

/**
 * Computes consistent per-domain record counts for any GardenBackup snapshot
 * (used by Cloud Sync summaries, conflict comparisons, and JSON restore previews).
 */
export function computeGardenDomainCounts(
  backup: Partial<GardenBackup> | null | undefined
): GardenDomainCounts {
  if (!backup) {
    return {
      beds: 0,
      tasks: 0,
      journal: 0,
      customPlants: 0,
      photos: 0,
      seedPackets: 0,
      shoppingItems: 0,
      rotationRecords: 0,
      soilRecords: 0,
      growingCycles: 0
    };
  }

  const beds = Array.isArray(backup.beds) ? backup.beds.length : 0;
  const tasks = Array.isArray(backup.tasks) ? backup.tasks.length : 0;
  const journalArr = Array.isArray(backup.journal) ? backup.journal : [];
  const journal = journalArr.length;
  const photos = journalArr.filter(
    (entry) => typeof entry?.photoUrl === 'string' && entry.photoUrl.trim().length > 0
  ).length;
  const customPlants = Array.isArray(backup.customPlants) ? backup.customPlants.length : 0;

  const seedPackets = Array.isArray(backup.seedInventory?.packets)
    ? backup.seedInventory.packets.length
    : 0;
  const shoppingItems = Array.isArray(backup.seedInventory?.customItems)
    ? backup.seedInventory.customItems.length
    : 0;

  const successionCount = Array.isArray(backup.cropRotation?.successionSlots)
    ? backup.cropRotation.successionSlots.length
    : 0;
  const historyCount = Array.isArray(backup.cropRotation?.historyRecords)
    ? backup.cropRotation.historyRecords.length
    : 0;

  const soilChecksCount = Array.isArray(backup.soilCare?.soilChecks)
    ? backup.soilCare.soilChecks.length
    : 0;
  const compostCount = Array.isArray(backup.soilCare?.compostBatches)
    ? backup.soilCare.compostBatches.length
    : 0;
  const feedLogsCount = Array.isArray(backup.soilCare?.feedLogs)
    ? backup.soilCare.feedLogs.length
    : 0;

  const growingCyclesCount = Array.isArray(backup.growingCycles)
    ? backup.growingCycles.length
    : 0;

  return {
    beds,
    tasks,
    journal,
    customPlants,
    photos,
    seedPackets,
    shoppingItems,
    rotationRecords: successionCount + historyCount,
    soilRecords: soilChecksCount + compostCount + feedLogsCount,
    growingCycles: growingCyclesCount
  };
}

/**
 * Converts a local GardenBackup snapshot into schema-validated Firestore documents
 * that strictly satisfy every rule in `firestore.rules`.
 */
export function buildCloudPayloadBundle(
  uid: string,
  backup: GardenBackup
): CloudPayloadBundle {
  const ownerId = sanitizeFirestoreId(uid, 'user');
  const settingsMap = asPlainMap(backup.settings) ?? {};
  const yardPlanMap = asPlainMap(backup.yardPlan);
  const cropRotationMap = sanitizeCropRotationForCloud(backup.cropRotation);
  const microclimateMap = asPlainMap(backup.microclimateProfile);
  const soilCareMap = asPlainMap(backup.soilCare);
  const seedInventoryMap = sanitizeSeedInventoryForCloud(backup.seedInventory);

  const core: CloudCorePayload = {
    ownerId,
    schemaVersion: CLOUD_SCHEMA_VERSION,
    settings: settingsMap,
    ...(yardPlanMap ? { yardPlan: yardPlanMap } : {}),
    ...(cropRotationMap ? { cropRotation: cropRotationMap } : {}),
    ...(microclimateMap ? { microclimateProfile: microclimateMap } : {}),
    ...(soilCareMap ? { soilCare: soilCareMap } : {}),
    ...(seedInventoryMap ? { seedInventory: seedInventoryMap } : {})
  };

  const seenBedIds = new Set<string>();
  const beds: CloudBedPayload[] = (backup.beds || []).slice(0, CLOUD_QUERY_LIMIT).map((bed, idx) => {
    let docId = sanitizeFirestoreId(bed.id, `bed_${idx}`);
    while (seenBedIds.has(docId)) {
      docId = sanitizeFirestoreId(`${docId}_${idx}`, 'bed');
    }
    seenBedIds.add(docId);
    const normalizedBed = stripUndefinedDeep({ ...bed, id: docId });
    return {
      docId,
      data: {
        ownerId,
        bedId: docId,
        name: truncateCloudString(bed.name, 120, 'Peenar'),
        payload: normalizedBed as unknown as Record<string, unknown>
      }
    };
  });

  const seenTaskIds = new Set<string>();
  const tasks: CloudTaskPayload[] = (backup.tasks || []).slice(0, CLOUD_QUERY_LIMIT).map((task, idx) => {
    let docId = sanitizeFirestoreId(task.id, `task_${idx}`);
    while (seenTaskIds.has(docId)) {
      docId = sanitizeFirestoreId(`${docId}_${idx}`, 'task');
    }
    seenTaskIds.add(docId);
    const normalizedTask = stripUndefinedDeep({ ...task, id: docId });
    const dueDate =
      typeof task.dueDate === 'string' && task.dueDate.trim().length > 0
        ? task.dueDate.trim().slice(0, 32)
        : undefined;
    const category =
      typeof task.category === 'string' && task.category.trim().length > 0
        ? task.category.trim().slice(0, 40)
        : undefined;
    return {
      docId,
      data: {
        ownerId,
        taskId: docId,
        title: truncateCloudString(task.title, 200, 'Aiatöö'),
        ...(dueDate ? { dueDate } : {}),
        ...(category ? { category } : {}),
        isCompleted: Boolean(task.completed),
        payload: normalizedTask as unknown as Record<string, unknown>
      }
    };
  });

  const seenJournalIds = new Set<string>();
  const journalPhotos: CloudJournalPhotoPayload[] = [];
  const journal: CloudJournalPayload[] = (backup.journal || [])
    .slice(0, CLOUD_QUERY_LIMIT)
    .map((entry, idx) => {
      let docId = sanitizeFirestoreId(entry.id, `journal_${idx}`);
      while (seenJournalIds.has(docId)) {
        docId = sanitizeFirestoreId(`${docId}_${idx}`, 'journal');
      }
      seenJournalIds.add(docId);

      // Extract compressed cloud-valid journal photo into its dedicated subcollection
      if (
        journalPhotos.length < CLOUD_PHOTO_QUERY_LIMIT &&
        isValidCloudPhotoDataUrl(entry.photoUrl)
      ) {
        const trimmedPhoto = entry.photoUrl.trim();
        const mimeType = extractCloudPhotoMimeType(trimmedPhoto);
        if (mimeType) {
          journalPhotos.push({
            docId,
            data: {
              ownerId,
              entryId: docId,
              photoData: trimmedPhoto,
              mimeType
            }
          });
        }
      }

      const stripped = stripInlinePhotoForCloud({ ...entry, id: docId });
      const normalizedEntry = stripUndefinedDeep(stripped);
      return {
        docId,
        data: {
          ownerId,
          entryId: docId,
          title: truncateCloudString(entry.title, 200, 'Märge'),
          date: truncateCloudString(entry.date, 32, new Date().toISOString().slice(0, 10)),
          category: truncateCloudString(entry.category, 40, 'observation'),
          payload: normalizedEntry as unknown as Record<string, unknown>
        }
      };
    });

  const seenPlantIds = new Set<string>();
  const customPlants: CloudCustomPlantPayload[] = (backup.customPlants || [])
    .filter((p) => p && (p.isCustom ?? true))
    .slice(0, CLOUD_QUERY_LIMIT)
    .map((plant, idx) => {
      let docId = sanitizeFirestoreId(plant.id, `plant_${idx}`);
      while (seenPlantIds.has(docId)) {
        docId = sanitizeFirestoreId(`${docId}_${idx}`, 'plant');
      }
      seenPlantIds.add(docId);
      const normalizedPlant = stripUndefinedDeep({ ...plant, id: docId, isCustom: true });
      return {
        docId,
        data: {
          ownerId,
          plantId: docId,
          name: truncateCloudString(plant.name, 120, 'Taim'),
          payload: normalizedPlant as unknown as Record<string, unknown>
        }
      };
    });

  const VALID_CYCLE_STAGES = new Set<GrowingCycle['stage']>([
    'planned',
    'sown',
    'germinated',
    'transplanted',
    'harvesting',
    'completed'
  ]);
  const VALID_CYCLE_METHODS = new Set<GrowingCycle['method']>([
    'indoor_start',
    'direct_sow',
    'purchased_seedling'
  ]);
  const seenCycleIds = new Set<string>();
  const growingCycles: CloudGrowingCyclePayload[] = (backup.growingCycles || [])
    .slice(0, CLOUD_QUERY_LIMIT)
    .map((cycle, idx) => {
      let docId = sanitizeFirestoreId(cycle.id, `cycle_${idx}`);
      while (seenCycleIds.has(docId)) {
        docId = sanitizeFirestoreId(`${docId}_${idx}`, 'cycle');
      }
      seenCycleIds.add(docId);
      const safeStage: GrowingCycle['stage'] = VALID_CYCLE_STAGES.has(cycle.stage)
        ? cycle.stage
        : 'planned';
      const safeMethod: GrowingCycle['method'] = VALID_CYCLE_METHODS.has(cycle.method)
        ? cycle.method
        : 'indoor_start';
      const rawYear = Math.trunc(Number(cycle.seasonYear));
      const safeYear =
        Number.isFinite(rawYear) && rawYear >= 2000 && rawYear <= 2100
          ? rawYear
          : new Date().getFullYear();
      const safePlantName = truncateCloudString(cycle.plantName, 120, 'Kultuur');
      const normalizedCycle = stripUndefinedDeep({
        ...cycle,
        id: docId,
        plantName: safePlantName,
        seasonYear: safeYear,
        stage: safeStage,
        method: safeMethod
      });
      return {
        docId,
        data: {
          ownerId,
          cycleId: docId,
          plantName: safePlantName,
          seasonYear: safeYear,
          stage: safeStage,
          method: safeMethod,
          payload: normalizedCycle as unknown as Record<string, unknown>
        }
      };
    });

  return { core, beds, tasks, journal, customPlants, growingCycles, journalPhotos };
}

function canonicalSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerialize(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalSerialize(obj[k])}`).join(',')}}`;
}

/**
 * Fast, deterministic content digest for per-document diff-aware Firestore syncing.
 * Combines two independent 32-bit hashes + canonical byte length to prevent collisions.
 */
export function computeStableDocHash(value: unknown): string {
  const str = canonicalSerialize(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}-${(h2 >>> 0).toString(16).padStart(8, '0')}-${str.length}`;
}

export function computeBundleDocHashes(bundle: CloudPayloadBundle): CloudDocHashes {
  const beds: Record<string, string> = {};
  for (const item of bundle.beds) {
    beds[item.docId] = computeStableDocHash(item.data);
  }
  const tasks: Record<string, string> = {};
  for (const item of bundle.tasks) {
    tasks[item.docId] = computeStableDocHash(item.data);
  }
  const journal: Record<string, string> = {};
  for (const item of bundle.journal) {
    journal[item.docId] = computeStableDocHash(item.data);
  }
  const customPlants: Record<string, string> = {};
  for (const item of bundle.customPlants) {
    customPlants[item.docId] = computeStableDocHash(item.data);
  }
  const growingCycles: Record<string, string> = {};
  for (const item of bundle.growingCycles) {
    growingCycles[item.docId] = computeStableDocHash(item.data);
  }
  const journalPhotos: Record<string, string> = {};
  for (const item of bundle.journalPhotos) {
    journalPhotos[item.docId] = computeStableDocHash({
      mimeType: item.data.mimeType,
      len: item.data.photoData.length,
      head: item.data.photoData.slice(0, 48),
      tail: item.data.photoData.slice(-48)
    });
  }
  return {
    core: computeStableDocHash(bundle.core),
    beds,
    tasks,
    journal,
    customPlants,
    growingCycles,
    journalPhotos
  };
}

export interface CloudSyncDiffPlan {
  nextHashes: CloudDocHashes;
  coreAction: 'set' | 'update' | 'skip';
  bedsToSet: CloudBedPayload[];
  bedsToUpdate: CloudBedPayload[];
  bedsToDelete: string[];
  tasksToSet: CloudTaskPayload[];
  tasksToUpdate: CloudTaskPayload[];
  tasksToDelete: string[];
  journalToSet: CloudJournalPayload[];
  journalToUpdate: CloudJournalPayload[];
  journalToDelete: string[];
  customPlantsToSet: CloudCustomPlantPayload[];
  customPlantsToUpdate: CloudCustomPlantPayload[];
  customPlantsToDelete: string[];
  growingCyclesToSet: CloudGrowingCyclePayload[];
  growingCyclesToUpdate: CloudGrowingCyclePayload[];
  growingCyclesToDelete: string[];
  photosToSet: CloudJournalPhotoPayload[];
  photosToUpdate: CloudJournalPhotoPayload[];
  photosToDelete: string[];
  totalGardenOps: number;
  skippedUnchangedCount: number;
}

/**
 * Pure diff planner: determines the exact minimal set of Firestore sets/updates/deletes
 * required to converge cloud state to `bundle`, skipping unchanged documents to save quota.
 */
export function planCloudSyncDiff(
  bundle: CloudPayloadBundle,
  existing: CloudExistingIndex
): CloudSyncDiffPlan {
  const nextHashes = computeBundleDocHashes(bundle);
  const prevHashes = existing.docHashes;
  let skippedUnchangedCount = 0;

  let coreAction: 'set' | 'update' | 'skip';
  if (!existing.coreExists) {
    coreAction = 'set';
  } else if (prevHashes?.core && prevHashes.core === nextHashes.core) {
    coreAction = 'skip';
    skippedUnchangedCount += 1;
  } else {
    coreAction = 'update';
  }

  const diffCollection = <T extends { docId: string }>(
    items: T[],
    existingIds: Set<string>,
    prevMap: Record<string, string> | undefined,
    nextMap: Record<string, string>
  ) => {
    const toSet: T[] = [];
    const toUpdate: T[] = [];
    const nextIds = new Set<string>();
    for (const item of items) {
      nextIds.add(item.docId);
      if (!existingIds.has(item.docId)) {
        toSet.push(item);
      } else if (prevMap && prevMap[item.docId] === nextMap[item.docId]) {
        skippedUnchangedCount += 1;
      } else {
        toUpdate.push(item);
      }
    }
    const toDelete: string[] = [];
    for (const oldId of existingIds) {
      if (!nextIds.has(oldId)) {
        toDelete.push(oldId);
      }
    }
    return { toSet, toUpdate, toDelete };
  };

  const bedsDiff = diffCollection(bundle.beds, existing.bedIds, prevHashes?.beds, nextHashes.beds);
  const tasksDiff = diffCollection(bundle.tasks, existing.taskIds, prevHashes?.tasks, nextHashes.tasks);
  const journalDiff = diffCollection(
    bundle.journal,
    existing.journalIds,
    prevHashes?.journal,
    nextHashes.journal
  );
  const plantsDiff = diffCollection(
    bundle.customPlants,
    existing.customPlantIds,
    prevHashes?.customPlants,
    nextHashes.customPlants
  );
  const cyclesDiff = diffCollection(
    bundle.growingCycles,
    existing.growingCycleIds ?? new Set<string>(),
    prevHashes?.growingCycles,
    nextHashes.growingCycles ?? {}
  );
  const photosDiff = diffCollection(
    bundle.journalPhotos,
    existing.journalPhotoIds ?? new Set<string>(),
    prevHashes?.journalPhotos,
    nextHashes.journalPhotos
  );

  const totalGardenOps =
    (coreAction === 'skip' ? 0 : 1) +
    bedsDiff.toSet.length +
    bedsDiff.toUpdate.length +
    bedsDiff.toDelete.length +
    tasksDiff.toSet.length +
    tasksDiff.toUpdate.length +
    tasksDiff.toDelete.length +
    journalDiff.toSet.length +
    journalDiff.toUpdate.length +
    journalDiff.toDelete.length +
    plantsDiff.toSet.length +
    plantsDiff.toUpdate.length +
    plantsDiff.toDelete.length +
    cyclesDiff.toSet.length +
    cyclesDiff.toUpdate.length +
    cyclesDiff.toDelete.length +
    photosDiff.toSet.length +
    photosDiff.toUpdate.length +
    photosDiff.toDelete.length;

  return {
    nextHashes,
    coreAction,
    bedsToSet: bedsDiff.toSet,
    bedsToUpdate: bedsDiff.toUpdate,
    bedsToDelete: bedsDiff.toDelete,
    tasksToSet: tasksDiff.toSet,
    tasksToUpdate: tasksDiff.toUpdate,
    tasksToDelete: tasksDiff.toDelete,
    journalToSet: journalDiff.toSet,
    journalToUpdate: journalDiff.toUpdate,
    journalToDelete: journalDiff.toDelete,
    customPlantsToSet: plantsDiff.toSet,
    customPlantsToUpdate: plantsDiff.toUpdate,
    customPlantsToDelete: plantsDiff.toDelete,
    growingCyclesToSet: cyclesDiff.toSet,
    growingCyclesToUpdate: cyclesDiff.toUpdate,
    growingCyclesToDelete: cyclesDiff.toDelete,
    photosToSet: photosDiff.toSet,
    photosToUpdate: photosDiff.toUpdate,
    photosToDelete: photosDiff.toDelete,
    totalGardenOps,
    skippedUnchangedCount
  };
}

/**
 * Computes a deterministic fingerprint of a GardenBackup (after cloud normalization)
 * so identical states never trigger unnecessary Firestore writes or merge prompts.
 */
export function computeGardenSyncFingerprint(backup: GardenBackup): string {
  const normalized = buildCloudPayloadBundle('fingerprint', backup);
  const sortById = <T extends { docId: string }>(arr: T[]) =>
    [...arr].sort((a, b) => a.docId.localeCompare(b.docId));

  const photoSignatures = sortById(normalized.journalPhotos).map((p) => ({
    docId: p.docId,
    len: p.data.photoData.length,
    tail: p.data.photoData.slice(-24)
  }));

  return JSON.stringify({
    core: normalized.core,
    beds: sortById(normalized.beds),
    tasks: sortById(normalized.tasks),
    journal: sortById(normalized.journal),
    customPlants: sortById(normalized.customPlants),
    growingCycles: sortById(normalized.growingCycles),
    journalPhotos: photoSignatures
  });
}

function timestampToIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const ts = value as Timestamp;
    try {
      return ts.toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (typeof value === 'string') return value;
  return null;
}

export function reconstructBackupFromCloudDocs(
  coreDoc: DocumentData,
  bedDocs: DocumentData[],
  taskDocs: DocumentData[],
  journalDocs: DocumentData[],
  customPlantDocs: DocumentData[],
  localJournal: JournalEntry[] = [],
  journalPhotoDocs: DocumentData[] = [],
  growingCycleDocs: DocumentData[] = []
): GardenBackup {
  const beds = bedDocs
    .map((d) => d.payload as GardenBed | undefined)
    .filter((item): item is GardenBed => Boolean(item && typeof item === 'object'));

  const tasks = taskDocs
    .map((d) => d.payload as Task | undefined)
    .filter((item): item is Task => Boolean(item && typeof item === 'object'));

  const cloudPhotoMap = new Map<string, string>();
  for (const docItem of journalPhotoDocs) {
    if (
      typeof docItem?.entryId === 'string' &&
      isValidCloudPhotoDataUrl(docItem?.photoData)
    ) {
      cloudPhotoMap.set(docItem.entryId, docItem.photoData);
    }
  }

  const rawJournal = journalDocs
    .map((d) => d.payload as JournalEntry | undefined)
    .filter((item): item is JournalEntry => Boolean(item && typeof item === 'object'))
    .map((entry) => {
      if (!entry.photoUrl) {
        const cloudPhoto =
          cloudPhotoMap.get(entry.id) ||
          cloudPhotoMap.get(sanitizeFirestoreId(entry.id, 'journal'));
        if (cloudPhoto) {
          return { ...entry, photoUrl: cloudPhoto };
        }
      }
      return entry;
    });

  const journal = mergeLocalInlinePhotos(rawJournal, localJournal);

  const customPlants = customPlantDocs
    .map((d) => d.payload as Plant | undefined)
    .filter((item): item is Plant => Boolean(item && typeof item === 'object'))
    .map((p) => ({ ...p, isCustom: true }));

  const growingCycles = growingCycleDocs
    .map((d) => d.payload as GrowingCycle | undefined)
    .filter((item): item is GrowingCycle => Boolean(item && typeof item === 'object'));

  return {
    version: '2.0.0',
    exportedAt: timestampToIso(coreDoc.updatedAt) || new Date().toISOString(),
    appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
    settings: (coreDoc.settings || {}) as AppSettings,
    beds,
    tasks,
    journal,
    customPlants,
    growingCycles,
    ...(coreDoc.yardPlan ? { yardPlan: coreDoc.yardPlan as YardPlan } : {}),
    ...(coreDoc.cropRotation ? { cropRotation: coreDoc.cropRotation as CropRotationSnapshot } : {}),
    ...(coreDoc.microclimateProfile
      ? { microclimateProfile: coreDoc.microclimateProfile as MicroclimateProfileSnapshot }
      : {}),
    ...(coreDoc.soilCare
      ? { soilCare: coreDoc.soilCare as SoilCareSnapshot }
      : {}),
    ...(coreDoc.seedInventory
      ? { seedInventory: coreDoc.seedInventory as SeedInventorySnapshot }
      : {})
  };
}

/**
 * Fetches the signed-in user's owner-isolated cloud garden using bounded queries (`limit(200)`).
 */
export async function fetchCloudGarden(
  uid: string,
  localJournal: JournalEntry[] = []
): Promise<CloudGardenFetchResult> {
  if (!db) {
    throw new Error('Cloud sync is not configured.');
  }

  const profilePath = `users/${uid}`;
  const corePath = `users/${uid}/gardenState/core`;
  const bedsPath = `users/${uid}/beds`;
  const tasksPath = `users/${uid}/tasks`;
  const journalPath = `users/${uid}/journal`;
  const plantsPath = `users/${uid}/customPlants`;
  const cyclesPath = `users/${uid}/growingCycles`;
  const photosPath = `users/${uid}/journalPhotos`;

  const fetchCollection = async (
    subcollection: string,
    fullPath: string,
    maxDocs = CLOUD_QUERY_LIMIT
  ) => {
    try {
      const q = query(
        collection(db!, 'users', uid, subcollection),
        where('ownerId', '==', uid),
        limit(maxDocs)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, fullPath);
    }
  };

  const [
    profileSnapResult,
    coreSnapResult,
    bedRows,
    taskRows,
    journalRows,
    plantRows,
    cycleRows,
    photoRows
  ] = await Promise.all([
    getDoc(doc(db, 'users', uid)).catch((err) => handleFirestoreError(err, OperationType.GET, profilePath)),
    getDoc(doc(db, 'users', uid, 'gardenState', 'core')).catch((err) =>
      handleFirestoreError(err, OperationType.GET, corePath)
    ),
    fetchCollection('beds', bedsPath),
    fetchCollection('tasks', tasksPath),
    fetchCollection('journal', journalPath),
    fetchCollection('customPlants', plantsPath),
    fetchCollection('growingCycles', cyclesPath),
    fetchCollection('journalPhotos', photosPath, CLOUD_PHOTO_QUERY_LIMIT)
  ]);

  const profileExists = profileSnapResult.exists();
  let profileHash: string | undefined;
  if (profileExists) {
    const profileData = profileSnapResult.data() ?? {};
    profileHash = computeProfileHash(
      typeof profileData.displayName === 'string' ? profileData.displayName : null,
      typeof profileData.email === 'string' ? profileData.email : null
    );
  }

  const coreData: DocumentData | null = coreSnapResult.exists() ? coreSnapResult.data() : null;

  const hasCloudGarden = Boolean(coreData);
  const backup = hasCloudGarden
    ? reconstructBackupFromCloudDocs(
        coreData!,
        bedRows.map((r) => r.data),
        taskRows.map((r) => r.data),
        journalRows.map((r) => r.data),
        plantRows.map((r) => r.data),
        localJournal,
        photoRows.map((r) => r.data),
        cycleRows.map((r) => r.data)
      )
    : null;

  const docHashes = backup ? computeBundleDocHashes(buildCloudPayloadBundle(uid, backup)) : undefined;

  const existing: CloudExistingIndex = {
    profileExists,
    ...(profileHash !== undefined ? { profileHash } : {}),
    coreExists: Boolean(coreData),
    bedIds: new Set(bedRows.map((r) => r.id)),
    taskIds: new Set(taskRows.map((r) => r.id)),
    journalIds: new Set(journalRows.map((r) => r.id)),
    customPlantIds: new Set(plantRows.map((r) => r.id)),
    growingCycleIds: new Set(cycleRows.map((r) => r.id)),
    journalPhotoIds: new Set(photoRows.map((r) => r.id)),
    ...(docHashes ? { docHashes } : {})
  };

  const domainCounts = computeGardenDomainCounts(backup);

  return {
    exists: hasCloudGarden,
    existing,
    backup,
    updatedAtIso: coreData ? timestampToIso(coreData.updatedAt) : null,
    counts: {
      beds: bedRows.length,
      tasks: taskRows.length,
      journal: journalRows.length,
      customPlants: plantRows.length,
      growingCycles: cycleRows.length,
      photos: photoRows.length,
      seedPackets: domainCounts.seedPackets,
      shoppingItems: domainCounts.shoppingItems,
      rotationRecords: domainCounts.rotationRecords,
      soilRecords: domainCounts.soilRecords
    }
  };
}

interface PendingBatchOp {
  kind: 'set' | 'update' | 'delete';
  path: string;
  ref: ReturnType<typeof doc>;
  data?: Record<string, unknown>;
}

/**
 * Atomically syncs the user's local garden snapshot to Firestore while strictly obeying
 * every create/update immutability and Master Gate rule in `firestore.rules`.
 * Uses diff-aware per-document hashing to skip unchanged documents and preserve write quota.
 */
export async function pushGardenToCloud(
  uid: string,
  userProfile: { displayName?: string | null; email?: string | null },
  backup: GardenBackup,
  knownExisting?: CloudExistingIndex
): Promise<CloudExistingIndex> {
  if (!db) {
    throw new Error('Cloud sync is not configured.');
  }

  const existing = knownExisting ?? (await fetchCloudGarden(uid, backup.journal)).existing;
  const bundle = buildCloudPayloadBundle(uid, backup);
  const diff = planCloudSyncDiff(bundle, existing);

  const nextBedIds = new Set(bundle.beds.map((item) => item.docId));
  const nextTaskIds = new Set(bundle.tasks.map((item) => item.docId));
  const nextJournalIds = new Set(bundle.journal.map((item) => item.docId));
  const nextPlantIds = new Set(bundle.customPlants.map((item) => item.docId));
  const nextCycleIds = new Set(bundle.growingCycles.map((item) => item.docId));
  const nextPhotoIds = new Set(bundle.journalPhotos.map((item) => item.docId));

  const displayName = userProfile.displayName?.trim().slice(0, 120);
  const email = userProfile.email?.trim().slice(0, 254);
  const nextProfileHash = computeProfileHash(displayName, email);
  const profileChanged = !existing.profileExists || existing.profileHash !== nextProfileHash;

  // If the profile is unchanged and zero garden documents changed, skip Firestore writes completely
  if (!profileChanged && diff.totalGardenOps === 0) {
    return {
      profileExists: true,
      profileHash: nextProfileHash,
      coreExists: existing.coreExists,
      bedIds: nextBedIds,
      taskIds: nextTaskIds,
      journalIds: nextJournalIds,
      customPlantIds: nextPlantIds,
      growingCycleIds: nextCycleIds,
      journalPhotoIds: nextPhotoIds,
      docHashes: diff.nextHashes
    };
  }

  const ops: PendingBatchOp[] = [];

  // 1. User Profile MUST be written first on create so `existsAfter(/users/{uid})` Master Gate passes;
  //    on subsequent syncs only update when profile attributes actually changed to preserve write quota.
  const profileRef = doc(db, 'users', uid);

  if (!existing.profileExists) {
    ops.push({
      kind: 'set',
      path: `users/${uid}`,
      ref: profileRef,
      data: {
        ownerId: uid,
        ...(displayName ? { displayName } : {}),
        ...(email ? { email } : {}),
        schemaVersion: CLOUD_SCHEMA_VERSION,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  } else if (profileChanged) {
    ops.push({
      kind: 'update',
      path: `users/${uid}`,
      ref: profileRef,
      data: {
        displayName: displayName ? displayName : deleteField(),
        email: email ? email : deleteField(),
        schemaVersion: CLOUD_SCHEMA_VERSION,
        updatedAt: serverTimestamp()
      }
    });
  }

  // 2. Core Garden State (`users/{uid}/gardenState/core`)
  const coreRef = doc(db, 'users', uid, 'gardenState', 'core');
  if (diff.coreAction === 'update') {
    const coreUpdate: Record<string, unknown> = {
      schemaVersion: bundle.core.schemaVersion,
      settings: bundle.core.settings,
      yardPlan: bundle.core.yardPlan ?? deleteField(),
      cropRotation: bundle.core.cropRotation ?? deleteField(),
      microclimateProfile: bundle.core.microclimateProfile ?? deleteField(),
      soilCare: bundle.core.soilCare ?? deleteField(),
      seedInventory: bundle.core.seedInventory ?? deleteField(),
      updatedAt: serverTimestamp()
    };
    ops.push({
      kind: 'update',
      path: `users/${uid}/gardenState/core`,
      ref: coreRef,
      data: coreUpdate
    });
  } else if (diff.coreAction === 'set') {
    ops.push({
      kind: 'set',
      path: `users/${uid}/gardenState/core`,
      ref: coreRef,
      data: {
        ...bundle.core,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }

  // 3. Beds (diff-aware)
  for (const item of diff.bedsToUpdate) {
    ops.push({
      kind: 'update',
      path: `users/${uid}/beds/${item.docId}`,
      ref: doc(db, 'users', uid, 'beds', item.docId),
      data: {
        name: item.data.name,
        payload: item.data.payload,
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const item of diff.bedsToSet) {
    ops.push({
      kind: 'set',
      path: `users/${uid}/beds/${item.docId}`,
      ref: doc(db, 'users', uid, 'beds', item.docId),
      data: {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const oldId of diff.bedsToDelete) {
    ops.push({
      kind: 'delete',
      path: `users/${uid}/beds/${oldId}`,
      ref: doc(db, 'users', uid, 'beds', oldId)
    });
  }

  // 4. Tasks (diff-aware)
  for (const item of diff.tasksToUpdate) {
    const taskUpdate: Record<string, unknown> = {
      title: item.data.title,
      dueDate: item.data.dueDate !== undefined ? item.data.dueDate : deleteField(),
      category: item.data.category !== undefined ? item.data.category : deleteField(),
      isCompleted: item.data.isCompleted,
      payload: item.data.payload,
      updatedAt: serverTimestamp()
    };
    ops.push({
      kind: 'update',
      path: `users/${uid}/tasks/${item.docId}`,
      ref: doc(db, 'users', uid, 'tasks', item.docId),
      data: taskUpdate
    });
  }
  for (const item of diff.tasksToSet) {
    ops.push({
      kind: 'set',
      path: `users/${uid}/tasks/${item.docId}`,
      ref: doc(db, 'users', uid, 'tasks', item.docId),
      data: {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const oldId of diff.tasksToDelete) {
    ops.push({
      kind: 'delete',
      path: `users/${uid}/tasks/${oldId}`,
      ref: doc(db, 'users', uid, 'tasks', oldId)
    });
  }

  // 5. Journal Entries (diff-aware)
  for (const item of diff.journalToUpdate) {
    ops.push({
      kind: 'update',
      path: `users/${uid}/journal/${item.docId}`,
      ref: doc(db, 'users', uid, 'journal', item.docId),
      data: {
        title: item.data.title,
        date: item.data.date,
        category: item.data.category,
        payload: item.data.payload,
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const item of diff.journalToSet) {
    ops.push({
      kind: 'set',
      path: `users/${uid}/journal/${item.docId}`,
      ref: doc(db, 'users', uid, 'journal', item.docId),
      data: {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const oldId of diff.journalToDelete) {
    ops.push({
      kind: 'delete',
      path: `users/${uid}/journal/${oldId}`,
      ref: doc(db, 'users', uid, 'journal', oldId)
    });
  }

  // 6. Custom Plants (diff-aware)
  for (const item of diff.customPlantsToUpdate) {
    ops.push({
      kind: 'update',
      path: `users/${uid}/customPlants/${item.docId}`,
      ref: doc(db, 'users', uid, 'customPlants', item.docId),
      data: {
        name: item.data.name,
        payload: item.data.payload,
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const item of diff.customPlantsToSet) {
    ops.push({
      kind: 'set',
      path: `users/${uid}/customPlants/${item.docId}`,
      ref: doc(db, 'users', uid, 'customPlants', item.docId),
      data: {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const oldId of diff.customPlantsToDelete) {
    ops.push({
      kind: 'delete',
      path: `users/${uid}/customPlants/${oldId}`,
      ref: doc(db, 'users', uid, 'customPlants', oldId)
    });
  }

  // 6b. Crop Growing Cycles (`users/{uid}/growingCycles/{cycleId}`, diff-aware)
  for (const item of diff.growingCyclesToUpdate) {
    ops.push({
      kind: 'update',
      path: `users/${uid}/growingCycles/${item.docId}`,
      ref: doc(db, 'users', uid, 'growingCycles', item.docId),
      data: {
        plantName: item.data.plantName,
        seasonYear: item.data.seasonYear,
        stage: item.data.stage,
        method: item.data.method,
        payload: item.data.payload,
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const item of diff.growingCyclesToSet) {
    ops.push({
      kind: 'set',
      path: `users/${uid}/growingCycles/${item.docId}`,
      ref: doc(db, 'users', uid, 'growingCycles', item.docId),
      data: {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const oldId of diff.growingCyclesToDelete) {
    ops.push({
      kind: 'delete',
      path: `users/${uid}/growingCycles/${oldId}`,
      ref: doc(db, 'users', uid, 'growingCycles', oldId)
    });
  }

  // 7. Compressed Journal Photos (`users/{uid}/journalPhotos/{entryId}`, diff-aware)
  for (const item of diff.photosToUpdate) {
    ops.push({
      kind: 'update',
      path: `users/${uid}/journalPhotos/${item.docId}`,
      ref: doc(db, 'users', uid, 'journalPhotos', item.docId),
      data: {
        photoData: item.data.photoData,
        mimeType: item.data.mimeType,
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const item of diff.photosToSet) {
    ops.push({
      kind: 'set',
      path: `users/${uid}/journalPhotos/${item.docId}`,
      ref: doc(db, 'users', uid, 'journalPhotos', item.docId),
      data: {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    });
  }
  for (const oldId of diff.photosToDelete) {
    ops.push({
      kind: 'delete',
      path: `users/${uid}/journalPhotos/${oldId}`,
      ref: doc(db, 'users', uid, 'journalPhotos', oldId)
    });
  }

  // Commit in bounded chunks (<= 400 writes per batch, keeping profile write in chunk 0)
  for (let i = 0; i < ops.length; i += FIRESTORE_BATCH_LIMIT) {
    const chunk = ops.slice(i, i + FIRESTORE_BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.kind === 'set' && op.data) {
        batch.set(op.ref, op.data);
      } else if (op.kind === 'update' && op.data) {
        batch.update(op.ref, op.data);
      } else if (op.kind === 'delete') {
        batch.delete(op.ref);
      }
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, chunk[0]?.path ?? `users/${uid}`);
    }
  }

  return {
    profileExists: true,
    profileHash: nextProfileHash,
    coreExists: true,
    bedIds: nextBedIds,
    taskIds: nextTaskIds,
    journalIds: nextJournalIds,
    customPlantIds: nextPlantIds,
    growingCycleIds: nextCycleIds,
    journalPhotoIds: nextPhotoIds,
    docHashes: diff.nextHashes
  };
}
