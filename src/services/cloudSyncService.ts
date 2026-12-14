import {
  collection,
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
  JournalEntry,
  MicroclimateProfileSnapshot,
  Plant,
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
const FIRESTORE_BATCH_LIMIT = 400;

export interface CloudExistingIndex {
  profileExists: boolean;
  coreExists: boolean;
  bedIds: Set<string>;
  taskIds: Set<string>;
  journalIds: Set<string>;
  customPlantIds: Set<string>;
  journalPhotoIds?: Set<string>;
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
  const cropRotationMap = asPlainMap(backup.cropRotation);
  const microclimateMap = asPlainMap(backup.microclimateProfile);
  const soilCareMap = asPlainMap(backup.soilCare);

  const core: CloudCorePayload = {
    ownerId,
    schemaVersion: CLOUD_SCHEMA_VERSION,
    settings: settingsMap,
    ...(yardPlanMap ? { yardPlan: yardPlanMap } : {}),
    ...(cropRotationMap ? { cropRotation: cropRotationMap } : {}),
    ...(microclimateMap ? { microclimateProfile: microclimateMap } : {}),
    ...(soilCareMap ? { soilCare: soilCareMap } : {})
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

  return { core, beds, tasks, journal, customPlants, journalPhotos };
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
  journalPhotoDocs: DocumentData[] = []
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

  return {
    version: '2.0.0',
    exportedAt: timestampToIso(coreDoc.updatedAt) || new Date().toISOString(),
    appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
    settings: (coreDoc.settings || {}) as AppSettings,
    beds,
    tasks,
    journal,
    customPlants,
    ...(coreDoc.yardPlan ? { yardPlan: coreDoc.yardPlan as YardPlan } : {}),
    ...(coreDoc.cropRotation ? { cropRotation: coreDoc.cropRotation as CropRotationSnapshot } : {}),
    ...(coreDoc.microclimateProfile
      ? { microclimateProfile: coreDoc.microclimateProfile as MicroclimateProfileSnapshot }
      : {}),
    ...(coreDoc.soilCare
      ? { soilCare: coreDoc.soilCare as SoilCareSnapshot }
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
  const photosPath = `users/${uid}/journalPhotos`;

  let profileExists = false;
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    profileExists = profileSnap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  let coreData: DocumentData | null = null;
  try {
    const coreSnap = await getDoc(doc(db, 'users', uid, 'gardenState', 'core'));
    if (coreSnap.exists()) {
      coreData = coreSnap.data();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, corePath);
  }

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

  const [bedRows, taskRows, journalRows, plantRows, photoRows] = await Promise.all([
    fetchCollection('beds', bedsPath),
    fetchCollection('tasks', tasksPath),
    fetchCollection('journal', journalPath),
    fetchCollection('customPlants', plantsPath),
    fetchCollection('journalPhotos', photosPath, CLOUD_PHOTO_QUERY_LIMIT)
  ]);

  const existing: CloudExistingIndex = {
    profileExists,
    coreExists: Boolean(coreData),
    bedIds: new Set(bedRows.map((r) => r.id)),
    taskIds: new Set(taskRows.map((r) => r.id)),
    journalIds: new Set(journalRows.map((r) => r.id)),
    customPlantIds: new Set(plantRows.map((r) => r.id)),
    journalPhotoIds: new Set(photoRows.map((r) => r.id))
  };

  const hasCloudGarden = Boolean(coreData);
  const backup = hasCloudGarden
    ? reconstructBackupFromCloudDocs(
        coreData!,
        bedRows.map((r) => r.data),
        taskRows.map((r) => r.data),
        journalRows.map((r) => r.data),
        plantRows.map((r) => r.data),
        localJournal,
        photoRows.map((r) => r.data)
      )
    : null;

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
      photos: photoRows.length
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
  const ops: PendingBatchOp[] = [];

  // 1. User Profile MUST be written first so `existsAfter(/users/{uid})` Master Gate passes
  const profileRef = doc(db, 'users', uid);
  const displayName = userProfile.displayName?.trim().slice(0, 120);
  const email = userProfile.email?.trim().slice(0, 254);

  if (existing.profileExists) {
    ops.push({
      kind: 'update',
      path: `users/${uid}`,
      ref: profileRef,
      data: {
        ...(displayName ? { displayName } : {}),
        ...(email ? { email } : {}),
        schemaVersion: CLOUD_SCHEMA_VERSION,
        updatedAt: serverTimestamp()
      }
    });
  } else {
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
  }

  // 2. Core Garden State (`users/{uid}/gardenState/core`)
  const coreRef = doc(db, 'users', uid, 'gardenState', 'core');
  if (existing.coreExists) {
    const coreUpdate: Record<string, unknown> = {
      schemaVersion: bundle.core.schemaVersion,
      settings: bundle.core.settings,
      updatedAt: serverTimestamp()
    };
    if (bundle.core.yardPlan) coreUpdate.yardPlan = bundle.core.yardPlan;
    if (bundle.core.cropRotation) coreUpdate.cropRotation = bundle.core.cropRotation;
    if (bundle.core.microclimateProfile) {
      coreUpdate.microclimateProfile = bundle.core.microclimateProfile;
    }
    if (bundle.core.soilCare) {
      coreUpdate.soilCare = bundle.core.soilCare;
    }
    ops.push({
      kind: 'update',
      path: `users/${uid}/gardenState/core`,
      ref: coreRef,
      data: coreUpdate
    });
  } else {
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

  // 3. Beds
  const nextBedIds = new Set<string>();
  for (const item of bundle.beds) {
    nextBedIds.add(item.docId);
    const ref = doc(db, 'users', uid, 'beds', item.docId);
    if (existing.bedIds.has(item.docId)) {
      ops.push({
        kind: 'update',
        path: `users/${uid}/beds/${item.docId}`,
        ref,
        data: {
          name: item.data.name,
          payload: item.data.payload,
          updatedAt: serverTimestamp()
        }
      });
    } else {
      ops.push({
        kind: 'set',
        path: `users/${uid}/beds/${item.docId}`,
        ref,
        data: {
          ...item.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }
  }
  for (const oldId of existing.bedIds) {
    if (!nextBedIds.has(oldId)) {
      ops.push({
        kind: 'delete',
        path: `users/${uid}/beds/${oldId}`,
        ref: doc(db, 'users', uid, 'beds', oldId)
      });
    }
  }

  // 4. Tasks
  const nextTaskIds = new Set<string>();
  for (const item of bundle.tasks) {
    nextTaskIds.add(item.docId);
    const ref = doc(db, 'users', uid, 'tasks', item.docId);
    if (existing.taskIds.has(item.docId)) {
      const taskUpdate: Record<string, unknown> = {
        title: item.data.title,
        isCompleted: item.data.isCompleted,
        payload: item.data.payload,
        updatedAt: serverTimestamp()
      };
      if (item.data.dueDate !== undefined) taskUpdate.dueDate = item.data.dueDate;
      if (item.data.category !== undefined) taskUpdate.category = item.data.category;
      ops.push({
        kind: 'update',
        path: `users/${uid}/tasks/${item.docId}`,
        ref,
        data: taskUpdate
      });
    } else {
      ops.push({
        kind: 'set',
        path: `users/${uid}/tasks/${item.docId}`,
        ref,
        data: {
          ...item.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }
  }
  for (const oldId of existing.taskIds) {
    if (!nextTaskIds.has(oldId)) {
      ops.push({
        kind: 'delete',
        path: `users/${uid}/tasks/${oldId}`,
        ref: doc(db, 'users', uid, 'tasks', oldId)
      });
    }
  }

  // 5. Journal Entries
  const nextJournalIds = new Set<string>();
  for (const item of bundle.journal) {
    nextJournalIds.add(item.docId);
    const ref = doc(db, 'users', uid, 'journal', item.docId);
    if (existing.journalIds.has(item.docId)) {
      ops.push({
        kind: 'update',
        path: `users/${uid}/journal/${item.docId}`,
        ref,
        data: {
          title: item.data.title,
          date: item.data.date,
          category: item.data.category,
          payload: item.data.payload,
          updatedAt: serverTimestamp()
        }
      });
    } else {
      ops.push({
        kind: 'set',
        path: `users/${uid}/journal/${item.docId}`,
        ref,
        data: {
          ...item.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }
  }
  for (const oldId of existing.journalIds) {
    if (!nextJournalIds.has(oldId)) {
      ops.push({
        kind: 'delete',
        path: `users/${uid}/journal/${oldId}`,
        ref: doc(db, 'users', uid, 'journal', oldId)
      });
    }
  }

  // 6. Custom Plants
  const nextPlantIds = new Set<string>();
  for (const item of bundle.customPlants) {
    nextPlantIds.add(item.docId);
    const ref = doc(db, 'users', uid, 'customPlants', item.docId);
    if (existing.customPlantIds.has(item.docId)) {
      ops.push({
        kind: 'update',
        path: `users/${uid}/customPlants/${item.docId}`,
        ref,
        data: {
          name: item.data.name,
          payload: item.data.payload,
          updatedAt: serverTimestamp()
        }
      });
    } else {
      ops.push({
        kind: 'set',
        path: `users/${uid}/customPlants/${item.docId}`,
        ref,
        data: {
          ...item.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }
  }
  for (const oldId of existing.customPlantIds) {
    if (!nextPlantIds.has(oldId)) {
      ops.push({
        kind: 'delete',
        path: `users/${uid}/customPlants/${oldId}`,
        ref: doc(db, 'users', uid, 'customPlants', oldId)
      });
    }
  }

  // 7. Compressed Journal Photos (`users/{uid}/journalPhotos/{entryId}`)
  const existingPhotoIds = existing.journalPhotoIds ?? new Set<string>();
  const nextPhotoIds = new Set<string>();
  for (const item of bundle.journalPhotos) {
    nextPhotoIds.add(item.docId);
    const ref = doc(db, 'users', uid, 'journalPhotos', item.docId);
    if (existingPhotoIds.has(item.docId)) {
      ops.push({
        kind: 'update',
        path: `users/${uid}/journalPhotos/${item.docId}`,
        ref,
        data: {
          photoData: item.data.photoData,
          mimeType: item.data.mimeType,
          updatedAt: serverTimestamp()
        }
      });
    } else {
      ops.push({
        kind: 'set',
        path: `users/${uid}/journalPhotos/${item.docId}`,
        ref,
        data: {
          ...item.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      });
    }
  }
  for (const oldId of existingPhotoIds) {
    if (!nextPhotoIds.has(oldId)) {
      ops.push({
        kind: 'delete',
        path: `users/${uid}/journalPhotos/${oldId}`,
        ref: doc(db, 'users', uid, 'journalPhotos', oldId)
      });
    }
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
    coreExists: true,
    bedIds: nextBedIds,
    taskIds: nextTaskIds,
    journalIds: nextJournalIds,
    customPlantIds: nextPlantIds,
    journalPhotoIds: nextPhotoIds
  };
}
