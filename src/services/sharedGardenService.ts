import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  type Timestamp
} from 'firebase/firestore';
import type { BedPlantingCell, GardenBackup, GardenBed, Plant } from '../types';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CLOUD_SCHEMA_VERSION, stripUndefinedDeep, truncateCloudString } from './cloudSyncService';
import { getBedGridDimensions } from '../logic/bedGridMetrics';
import { getLocalTodayDateStr } from '../logic/dateTime';
import {
  buildSharedHealthIssueSnapshots,
  type SharedHealthIssueSnapshot
} from '../logic/bedHealthLogEngine';
export type { SharedHealthIssueSnapshot };

export const SHARE_ID_RE = /^[a-zA-Z0-9_-]{16,64}$/;
export const FAMILY_NOTE_MAX_LENGTH = 400;
export const MAX_SHARED_CARE_TASKS = 40;
export const MAX_SHARED_HEALTH_ISSUES = 20;
const SHARE_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const SHARE_STORAGE_PREFIX = 'kulv_active_share_id_v1_';
const HELPER_CARE_DONE_PREFIX = 'kulv_shared_care_done_v1_';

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

export interface SharedCareTaskSnapshot {
  id: string;
  title: string;
  category: string;
  dueDate?: string;
  bedName?: string;
}

export interface SharedGardenSnapshotPayload {
  yardWidthM: number;
  yardLengthM: number;
  beds: SharedBedSnapshot[];
  careTasks?: SharedCareTaskSnapshot[];
  healthIssues?: SharedHealthIssueSnapshot[];
}

export interface SharedGardenDraft {
  title: string;
  regionLabel?: string;
  familyNote?: string;
  includeCareChecklist?: boolean;
  includeHealthLog?: boolean;
  allowPlanCopy?: boolean;
  seasonYear: number;
  bedCount: number;
  plantCount: number;
  snapshot: SharedGardenSnapshotPayload;
}

export interface SharedGardenRecord extends SharedGardenDraft {
  shareId: string;
  updatedAtIso: string | null;
}

export interface BuildSharedGardenOptions {
  familyNote?: string;
  includeCareChecklist?: boolean;
  includeHealthLog?: boolean;
  allowPlanCopy?: boolean;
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

/**
 * Parses a share ID from either the canonical `#share=<id>` or legacy `#share/<id>` hash format.
 */
export function parseShareIdFromHash(hash: string): string | null {
  if (!hash) return null;
  const normalized = hash.startsWith('#') ? hash.slice(1) : hash;
  let rawSegment: string | null = null;
  if (normalized.startsWith('share=')) {
    rawSegment = normalized.slice('share='.length);
  } else if (normalized.startsWith('share/')) {
    rawSegment = normalized.slice('share/'.length);
  } else {
    return null;
  }

  let decoded = rawSegment;
  try {
    decoded = decodeURIComponent(rawSegment);
  } catch {
    return null;
  }
  const cleanId = decoded.split(/[?&#/]/)[0]?.trim() || '';
  return isValidShareId(cleanId) ? cleanId : null;
}

export function buildShareUrl(shareId: string): string {
  if (typeof window === 'undefined') {
    return `#share=${encodeURIComponent(shareId)}`;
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

export function getHelperCheckedTaskIds(shareId: string): string[] {
  if (typeof window === 'undefined' || !isValidShareId(shareId)) return [];
  try {
    const raw = window.localStorage.getItem(`${HELPER_CARE_DONE_PREFIX}${shareId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length <= 80).slice(0, 60);
  } catch {
    return [];
  }
}

export function setHelperCheckedTaskIds(shareId: string, ids: string[]): void {
  if (typeof window === 'undefined' || !isValidShareId(shareId)) return;
  try {
    const key = `${HELPER_CARE_DONE_PREFIX}${shareId}`;
    const clean = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.length <= 80))).slice(0, 60);
    if (clean.length === 0) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function buildFamilyInviteMessage(params: {
  title: string;
  url: string;
  familyNote?: string;
  bedCount: number;
  plantCount: number;
  careTaskCount?: number;
  language: 'et' | 'en';
}): string {
  const isEn = params.language === 'en';
  const noteTrimmed = params.familyNote?.trim() || '';
  const lines: string[] = [];

  if (isEn) {
    lines.push(`Here is our garden plan "${params.title}" (${params.bedCount} beds, ${params.plantCount} plants):`);
    if (noteTrimmed) {
      lines.push(`Note: ${noteTrimmed}`);
    }
    if (params.careTaskCount && params.careTaskCount > 0) {
      lines.push(`Includes ${params.careTaskCount} upcoming seasonal care tasks.`);
    }
    lines.push(params.url);
  } else {
    lines.push(`Jagan meie aiaplaani „${params.title}“ (${params.bedCount} peenart, ${params.plantCount} taime):`);
    if (noteTrimmed) {
      lines.push(`Märkus: ${noteTrimmed}`);
    }
    if (params.careTaskCount && params.careTaskCount > 0) {
      lines.push(`Kaasas on ${params.careTaskCount} lähiaja aiatööd.`);
    }
    lines.push(params.url);
  }

  return lines.join('\n');
}

export interface ImportedSharedBedDraft {
  name: string;
  type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot';
  width: number;
  length: number;
  coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame';
  notes: string;
  plantings: BedPlantingCell[];
}

function normalizeImportedBedType(raw: string): 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot' {
  if (raw === 'greenhouse') return 'greenhouse';
  if (raw === 'pot') return 'pot';
  if (raw === 'inGroundBed' || raw === 'in_ground') return 'inGroundBed';
  return 'raisedBed';
}

function normalizeImportedCoverType(raw: string): 'none' | 'greenhouse' | 'fleece' | 'coldFrame' {
  if (raw === 'greenhouse') return 'greenhouse';
  if (raw === 'coldFrame' || raw === 'cold_frame') return 'coldFrame';
  if (raw === 'fleece' || raw === 'tunnel') return 'fleece';
  return 'none';
}

/**
 * Converts a read-only shared garden snapshot into clean local bed drafts with placed plantings
 * so a family recipient can copy the layout into their own KÜLV workspace without overwriting existing beds.
 */
export function buildImportedBedsFromSharedSnapshot(
  record: SharedGardenRecord,
  plants: Plant[],
  language: 'et' | 'en'
): ImportedSharedBedDraft[] {
  const isEn = language === 'en';
  const plantMap = new Map<string, Plant>();
  for (const p of plants) {
    plantMap.set(p.id, p);
  }

  const nowDate = getLocalTodayDateStr();
  const originSuffix = isEn ? `Copied from "${record.title}"` : `Kopeeritud plaanist „${record.title}“`;

  return record.snapshot.beds.slice(0, 50).map((bed, bedIdx) => {
    const width = Math.max(0.4, Math.min(20, Number(bed.width) || 1.2));
    const length = Math.max(0.4, Math.min(20, Number(bed.length) || 2.4));
    const { cols, totalSlots } = getBedGridDimensions({ length, width });

    const plantings: BedPlantingCell[] = [];
    let cursor = 0;

    for (const crop of bed.crops) {
      if (cursor >= totalSlots) break;
      const refPlant = plantMap.get(crop.plantId);
      const gridX = cursor % cols;
      const gridY = Math.floor(cursor / cols);
      cursor += 1;
      plantings.push({
        id: `shared_copy_${bedIdx}_${cursor}_${Date.now().toString(36)}`,
        bedId: '',
        plantId: refPlant?.id || crop.plantId,
        plantName: isEn && refPlant?.nameEn ? refPlant.nameEn : refPlant?.name || crop.plantName,
        plantIcon: refPlant?.icon || crop.plantIcon || '🌱',
        gridX,
        gridY,
        year: record.seasonYear || new Date().getFullYear(),
        dateAdded: nowDate,
        count: Math.max(1, Number(crop.count) || 1),
        seasonWave: 'summer'
      });
    }

    return {
      name: truncateCloudString(bed.name, 100, isEn ? `Shared bed ${bedIdx + 1}` : `Jagatud peenar ${bedIdx + 1}`),
      type: normalizeImportedBedType(bed.type),
      width,
      length,
      coverType: normalizeImportedCoverType(bed.coverType),
      notes: originSuffix,
      plantings
    };
  });
}

/**
 * Constructs a strictly PII-free, read-only garden plan snapshot.
 * Deliberately excludes email, displayName, private journal notes, photos, and exact GPS coordinates.
 * Upcoming care tasks are only included when `options.includeCareChecklist` is explicitly true.
 */
export function buildSharedGardenSnapshot(
  backup: GardenBackup,
  plants: Plant[],
  customTitle?: string,
  language: 'et' | 'en' = 'et',
  options?: BuildSharedGardenOptions
): SharedGardenDraft {
  const isEn = language === 'en';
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
      const localizedCropName = isEn
        ? refPlant?.nameEn || planting.plantName || refPlant?.name || 'Plant'
        : planting.plantName || refPlant?.name || 'Taim';
      const cropName = truncateCloudString(
        localizedCropName,
        80,
        isEn ? 'Plant' : 'Taim'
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
      name: truncateCloudString(bed.name, 80, isEn ? `Bed ${idx + 1}` : `Peenar ${idx + 1}`),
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

  const defaultTitle = isEn ? 'My Nordic Garden Plan' : 'Minu põhjamaine aiaplaan';
  const title = truncateCloudString(customTitle, 120, defaultTitle);

  const rawLocation = backup.settings?.locationName?.trim() || '';
  const regionLabel = rawLocation ? rawLocation.slice(0, 80) : undefined;

  const rawFamilyNote = options?.familyNote?.trim() || '';
  const familyNote = rawFamilyNote ? rawFamilyNote.slice(0, FAMILY_NOTE_MAX_LENGTH) : undefined;

  const includeCareChecklist = Boolean(options?.includeCareChecklist);
  const includeHealthLog = Boolean(options?.includeHealthLog);
  const allowPlanCopy = options?.allowPlanCopy !== undefined ? Boolean(options.allowPlanCopy) : true;

  let careTasks: SharedCareTaskSnapshot[] | undefined;
  if (includeCareChecklist) {
    const openTasks = (backup.tasks || [])
      .filter((t) => !t.completed && typeof t.title === 'string' && t.title.trim().length > 0)
      .slice()
      .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99'))
      .slice(0, MAX_SHARED_CARE_TASKS);

    careTasks = openTasks.map((t, idx) => ({
      id: truncateCloudString(t.id, 64, `care_${idx + 1}`),
      title: truncateCloudString(t.title, 140, isEn ? 'Garden care' : 'Aiatöö'),
      category: truncateCloudString(t.category, 32, 'general'),
      ...(t.dueDate ? { dueDate: truncateCloudString(t.dueDate, 32, '') } : {}),
      ...(t.bedName ? { bedName: truncateCloudString(t.bedName, 80, '') } : {})
    }));
  }

  let healthIssues: SharedHealthIssueSnapshot[] | undefined;
  if (includeHealthLog) {
    healthIssues = buildSharedHealthIssueSnapshots({
      journal: backup.journal || [],
      tasks: backup.tasks || [],
      beds: backup.beds || [],
      plants,
      language: isEn ? 'en' : 'et',
      maxItems: MAX_SHARED_HEALTH_ISSUES
    });
  }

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
    ...(familyNote ? { familyNote } : {}),
    includeCareChecklist,
    ...(includeHealthLog ? { includeHealthLog: true } : {}),
    allowPlanCopy,
    seasonYear,
    bedCount: Math.min(200, beds.length),
    plantCount: Math.min(2000, totalPlants),
    snapshot: {
      yardWidthM,
      yardLengthM,
      beds,
      ...(careTasks ? { careTasks } : {}),
      ...(healthIssues && healthIssues.length > 0 ? { healthIssues } : {})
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
  options?: {
    title?: string;
    familyNote?: string;
    includeCareChecklist?: boolean;
    includeHealthLog?: boolean;
    allowPlanCopy?: boolean;
    existingShareId?: string | null;
    language?: 'et' | 'en';
  }
): Promise<PublishSharedGardenResult> {
  if (!db) {
    throw new Error('Cloud sharing is not configured.');
  }

  const draft = buildSharedGardenSnapshot(
    backup,
    plants,
    options?.title,
    options?.language ?? 'et',
    {
      familyNote: options?.familyNote,
      includeCareChecklist: options?.includeCareChecklist,
      includeHealthLog: options?.includeHealthLog,
      allowPlanCopy: options?.allowPlanCopy
    }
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
      familyNote: draft.familyNote ?? '',
      includeCareChecklist: Boolean(draft.includeCareChecklist),
      includeHealthLog: Boolean(draft.includeHealthLog),
      allowPlanCopy: draft.allowPlanCopy !== false,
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
      ...(draft.familyNote ? { familyNote: draft.familyNote } : {}),
      includeCareChecklist: Boolean(draft.includeCareChecklist),
      includeHealthLog: Boolean(draft.includeHealthLog),
      allowPlanCopy: draft.allowPlanCopy !== false,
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

function sanitizeCareTasks(raw: unknown): SharedCareTaskSnapshot[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .slice(0, MAX_SHARED_CARE_TASKS)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.slice(0, 64) : `care_${idx + 1}`,
      title: typeof item.title === 'string' && item.title.trim() ? item.title.slice(0, 140) : 'Aiatöö',
      category: typeof item.category === 'string' && item.category.trim() ? item.category.slice(0, 32) : 'general',
      ...(typeof item.dueDate === 'string' && item.dueDate.trim() ? { dueDate: item.dueDate.slice(0, 32) } : {}),
      ...(typeof item.bedName === 'string' && item.bedName.trim() ? { bedName: item.bedName.slice(0, 80) } : {})
    }));
}

function sanitizeHealthIssues(raw: unknown): SharedHealthIssueSnapshot[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .slice(0, MAX_SHARED_HEALTH_ISSUES)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.slice(0, 64) : `health_${idx + 1}`,
      title: typeof item.title === 'string' && item.title.trim() ? item.title.slice(0, 120) : 'Taimeprobleem',
      date: typeof item.date === 'string' ? item.date.slice(0, 32) : '',
      ...(typeof item.bedName === 'string' && item.bedName.trim() ? { bedName: item.bedName.slice(0, 80) } : {}),
      ...(typeof item.plantName === 'string' && item.plantName.trim() ? { plantName: item.plantName.slice(0, 80) } : {}),
      source: item.source === 'clinic' ? 'clinic' : 'problem',
      treatmentStatus:
        item.treatmentStatus === 'done'
          ? 'done'
          : item.treatmentStatus === 'open'
            ? 'open'
            : 'none',
      ...(typeof item.treatmentNote === 'string' && item.treatmentNote.trim()
        ? { treatmentNote: item.treatmentNote.slice(0, 120) }
        : {})
    }));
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
    const rawFamilyNote = typeof data.familyNote === 'string' ? data.familyNote.trim() : '';
    const parsedCareTasks = sanitizeCareTasks(rawSnapshot.careTasks);
    const parsedHealthIssues = sanitizeHealthIssues(rawSnapshot.healthIssues);

    return {
      shareId,
      title: typeof data.title === 'string' ? data.title : 'KÜLV Aiaplaan',
      regionLabel: typeof data.regionLabel === 'string' ? data.regionLabel : undefined,
      ...(rawFamilyNote ? { familyNote: rawFamilyNote.slice(0, FAMILY_NOTE_MAX_LENGTH) } : {}),
      includeCareChecklist:
        typeof data.includeCareChecklist === 'boolean'
          ? data.includeCareChecklist
          : Boolean(parsedCareTasks && parsedCareTasks.length > 0),
      includeHealthLog:
        typeof data.includeHealthLog === 'boolean'
          ? data.includeHealthLog
          : Boolean(parsedHealthIssues && parsedHealthIssues.length > 0),
      allowPlanCopy: typeof data.allowPlanCopy === 'boolean' ? data.allowPlanCopy : true,
      seasonYear: typeof data.seasonYear === 'number' ? data.seasonYear : new Date().getFullYear(),
      bedCount: typeof data.bedCount === 'number' ? data.bedCount : 0,
      plantCount: typeof data.plantCount === 'number' ? data.plantCount : 0,
      snapshot: {
        yardWidthM: Number(rawSnapshot.yardWidthM) || 14,
        yardLengthM: Number(rawSnapshot.yardLengthM) || 10,
        beds: Array.isArray(rawSnapshot.beds) ? rawSnapshot.beds : [],
        ...(parsedCareTasks ? { careTasks: parsedCareTasks } : {}),
        ...(parsedHealthIssues ? { healthIssues: parsedHealthIssues } : {})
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
