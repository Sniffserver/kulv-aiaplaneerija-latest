import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  type Timestamp
} from 'firebase/firestore';
import type { GardenBackup, Plant } from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CLOUD_SCHEMA_VERSION, stripUndefinedDeep, truncateCloudString } from './cloudSyncService';

export const SHARE_ID_RE = /^[a-zA-Z0-9_-]{16,64}$/;
const SHARE_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const SHARE_STORAGE_PREFIX = 'kulv_active_share_id_v1_';

export interface SharedCropSummary {
  plantId: string;
  plantName: string;
  plantIcon: string;
  count: number;
}

export interface SharedBedSnapshot {
  id: string;
  name: string;
  type: string;
  width: number;
  length: number;
  x: number;
  y: number;
  rotation: number;
  coverType: string;
  crops: SharedCropSummary[];
}

export interface SharedGardenSnapshotPayload {
  yardWidthM: number;
  yardLengthM: number;
  beds: SharedBedSnapshot[];
}

export interface SharedGardenDraft {
  title: string;
  regionLabel?: string;
  seasonYear: number;
  bedCount: number;
  plantCount: number;
  snapshot: SharedGardenSnapshotPayload;
}

export interface SharedGardenRecord extends SharedGardenDraft {
  shareId: string;
  updatedAtIso: string | null;
}

export function isValidShareId(value: unknown): value is string {
  return typeof value === 'string' && SHARE_ID_RE.test(value);
}

/**
 * Generates an unguessable 24-character URL-safe share ID matching `firestore.rules` `isValidShareId`.
 */
export function generateShareId(length = 24): string {
  const safeLen = Math.min(64, Math.max(16, length));
  const bytes = new Uint8Array(safeLen);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < safeLen; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let id = '';
  for (let i = 0; i < safeLen; i += 1) {
    id += SHARE_ID_ALPHABET[bytes[i] % SHARE_ID_ALPHABET.length];
  }
  return id;
}

export function parseShareIdFromHash(hash: string): string | null {
  if (!hash) return null;
  const normalized = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!normalized.startsWith('share=')) return null;
  const rawId = decodeURIComponent(normalized.slice('share='.length)).trim();
  return isValidShareId(rawId) ? rawId : null;
}

export function buildShareUrl(shareId: string): string {
  if (typeof window === 'undefined') {
    return `#share=${shareId}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#share=${encodeURIComponent(shareId)}`;
}

export function getStoredShareId(uid: string): string | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${SHARE_STORAGE_PREFIX}${uid}`);
    return isValidShareId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function setStoredShareId(uid: string, shareId: string | null): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const key = `${SHARE_STORAGE_PREFIX}${uid}`;
    if (shareId && isValidShareId(shareId)) {
      window.localStorage.setItem(key, shareId);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/**
 * Constructs a strictly PII-free, read-only garden plan snapshot.
 * Deliberately excludes email, displayName, private journal notes, photos, tasks, and exact GPS coordinates.
 */
export function buildSharedGardenSnapshot(
  backup: GardenBackup,
  plants: Plant[],
  customTitle?: string,
  language: 'et' | 'en' = 'et'
): SharedGardenDraft {
  const plantMap = new Map<string, Plant>();
  for (const p of plants) {
    plantMap.set(p.id, p);
  }

  const rawBeds = (backup.beds || []).slice(0, 200);
  let totalPlants = 0;

  const beds: SharedBedSnapshot[] = rawBeds.map((bed, idx) => {
    const cropAgg = new Map<string, SharedCropSummary>();
    for (const planting of bed.plantings || []) {
      const refPlant = plantMap.get(planting.plantId);
      const cropName = truncateCloudString(
        planting.plantName || refPlant?.name || 'Taim',
        80,
        'Taim'
      );
      const cropIcon = truncateCloudString(planting.plantIcon || refPlant?.icon || '🌱', 8, '🌱');
      const qty = Math.max(1, Number(planting.count) || 1);
      totalPlants += qty;

      const existing = cropAgg.get(planting.plantId);
      if (existing) {
        existing.count += qty;
      } else {
        cropAgg.set(planting.plantId, {
          plantId: truncateCloudString(planting.plantId, 64, `crop_${idx}`),
          plantName: cropName,
          plantIcon: cropIcon,
          count: qty
        });
      }
    }

    return {
      id: truncateCloudString(bed.id, 64, `bed_${idx + 1}`),
      name: truncateCloudString(bed.name, 80, language === 'en' ? `Bed ${idx + 1}` : `Peenar ${idx + 1}`),
      type: truncateCloudString(bed.type, 32, 'raised'),
      width: Math.max(0.2, Math.min(50, Number(bed.width) || 1.2)),
      length: Math.max(0.2, Math.min(50, Number(bed.length) || 2.4)),
      x: Number.isFinite(Number(bed.x)) ? Number(bed.x) : idx * 2,
      y: Number.isFinite(Number(bed.y)) ? Number(bed.y) : 0,
      rotation: Number.isFinite(Number(bed.rotation)) ? Number(bed.rotation) : 0,
      coverType: truncateCloudString(bed.coverType, 32, 'open'),
      crops: Array.from(cropAgg.values()).slice(0, 50)
    };
  });

  const defaultTitle =
    language === 'en' ? 'My Nordic Garden Plan' : 'Minu põhjamaine aiaplaan';
  const title = truncateCloudString(customTitle, 120, defaultTitle);

  const rawLocation = backup.settings?.locationName?.trim() || '';
  const regionLabel = rawLocation ? rawLocation.slice(0, 80) : undefined;

  const yearNow = new Date().getFullYear();
  const seasonYear = Math.min(2100, Math.max(2000, yearNow));

  const yardWidthM = Math.max(
    4,
    Math.min(200, Number(backup.yardPlan?.widthM ?? backup.settings?.yardWidthM) || 14)
  );
  const yardLengthM = Math.max(
    4,
    Math.min(200, Number(backup.yardPlan?.lengthM ?? backup.settings?.yardLengthM) || 10)
  );

  return stripUndefinedDeep({
    title,
    ...(regionLabel ? { regionLabel } : {}),
    seasonYear,
    bedCount: Math.min(200, beds.length),
    plantCount: Math.min(2000, totalPlants),
    snapshot: {
      yardWidthM,
      yardLengthM,
      beds
    }
  });
}

function timestampToIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      return (value as Timestamp).toDate().toISOString();
    } catch {
      return null;
    }
  }
  return typeof value === 'string' ? value : null;
}

export interface PublishSharedGardenResult {
  shareId: string;
  url: string;
  record: SharedGardenRecord;
}

export async function publishSharedGarden(
  uid: string,
  userProfile: { displayName?: string | null; email?: string | null },
  backup: GardenBackup,
  plants: Plant[],
  options?: { title?: string; existingShareId?: string | null; language?: 'et' | 'en' }
): Promise<PublishSharedGardenResult> {
  if (!db) {
    throw new Error('Cloud sharing is not configured.');
  }

  const draft = buildSharedGardenSnapshot(
    backup,
    plants,
    options?.title,
    options?.language ?? 'et'
  );

  // Check parent profile doc so `hasOwnerParentAfter` / `hasOwnerParent` always passes
  const profileRef = doc(db, 'users', uid);
  let profileExists = false;
  try {
    const profileSnap = await getDoc(profileRef);
    profileExists = profileSnap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  let targetShareId =
    options?.existingShareId && isValidShareId(options.existingShareId)
      ? options.existingShareId
      : getStoredShareId(uid);
  let canUpdateExisting = false;

  if (targetShareId && profileExists) {
    try {
      const existingSnap = await getDoc(doc(db, 'sharedGardens', targetShareId));
      if (existingSnap.exists() && existingSnap.data()?.ownerId === uid) {
        canUpdateExisting = true;
      } else {
        targetShareId = null;
      }
    } catch {
      targetShareId = null;
    }
  }

  if (!targetShareId) {
    targetShareId = generateShareId(24);
  }

  const shareRef = doc(db, 'sharedGardens', targetShareId);
  const batch = writeBatch(db);

  if (!profileExists) {
    const displayName = userProfile.displayName?.trim().slice(0, 120);
    const email = userProfile.email?.trim().slice(0, 254);
    batch.set(profileRef, {
      ownerId: uid,
      ...(displayName ? { displayName } : {}),
      ...(email ? { email } : {}),
      schemaVersion: CLOUD_SCHEMA_VERSION,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  if (canUpdateExisting) {
    batch.update(shareRef, {
      title: draft.title,
      ...(draft.regionLabel ? { regionLabel: draft.regionLabel } : {}),
      seasonYear: draft.seasonYear,
      bedCount: draft.bedCount,
      plantCount: draft.plantCount,
      snapshot: draft.snapshot,
      updatedAt: serverTimestamp()
    });
  } else {
    batch.set(shareRef, {
      ownerId: uid,
      shareId: targetShareId,
      title: draft.title,
      ...(draft.regionLabel ? { regionLabel: draft.regionLabel } : {}),
      seasonYear: draft.seasonYear,
      bedCount: draft.bedCount,
      plantCount: draft.plantCount,
      snapshot: draft.snapshot,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `sharedGardens/${targetShareId}`);
  }

  setStoredShareId(uid, targetShareId);

  const record: SharedGardenRecord = {
    ...draft,
    shareId: targetShareId,
    updatedAtIso: new Date().toISOString()
  };

  return {
    shareId: targetShareId,
    url: buildShareUrl(targetShareId),
    record
  };
}

export async function fetchSharedGarden(shareId: string): Promise<SharedGardenRecord | null> {
  if (!db || !isValidShareId(shareId)) {
    return null;
  }

  try {
    const snap = await getDoc(doc(db, 'sharedGardens', shareId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawSnapshot = (data.snapshot || {}) as Partial<SharedGardenSnapshotPayload>;

    return {
      shareId,
      title: typeof data.title === 'string' ? data.title : 'KÜLV Aiaplaan',
      regionLabel: typeof data.regionLabel === 'string' ? data.regionLabel : undefined,
      seasonYear: typeof data.seasonYear === 'number' ? data.seasonYear : new Date().getFullYear(),
      bedCount: typeof data.bedCount === 'number' ? data.bedCount : 0,
      plantCount: typeof data.plantCount === 'number' ? data.plantCount : 0,
      snapshot: {
        yardWidthM: Number(rawSnapshot.yardWidthM) || 14,
        yardLengthM: Number(rawSnapshot.yardLengthM) || 10,
        beds: Array.isArray(rawSnapshot.beds) ? rawSnapshot.beds : []
      },
      updatedAtIso: timestampToIso(data.updatedAt)
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `sharedGardens/${shareId}`);
  }
}

export async function revokeSharedGarden(uid: string, shareId: string): Promise<void> {
  if (!db || !isValidShareId(shareId)) {
    setStoredShareId(uid, null);
    return;
  }

  try {
    await deleteDoc(doc(db, 'sharedGardens', shareId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sharedGardens/${shareId}`);
  }

  setStoredShareId(uid, null);
}
