import type { BedPlantingCell, Plant } from '../types';
import type { SharedHealthIssueSnapshot } from './bedHealthLogEngine';
import { getBedGridDimensions } from './bedGridMetrics';
import { getLocalTodayDateStr } from './dateTime';

export const SHARE_ID_RE = /^[a-zA-Z0-9_-]{16,64}$/;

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

export type { SharedHealthIssueSnapshot };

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

export interface ImportedSharedBedDraft {
  name: string;
  type: 'raisedBed' | 'inGroundBed' | 'greenhouse' | 'pot';
  width: number;
  length: number;
  coverType: 'none' | 'greenhouse' | 'fleece' | 'coldFrame';
  notes: string;
  plantings: BedPlantingCell[];
}

export function isValidShareId(value: unknown): value is string {
  return typeof value === 'string' && SHARE_ID_RE.test(value);
}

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

function truncateSafeString(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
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
      name: truncateSafeString(bed.name, 100, isEn ? `Shared bed ${bedIdx + 1}` : `Jagatud peenar ${bedIdx + 1}`),
      type: normalizeImportedBedType(bed.type),
      width,
      length,
      coverType: normalizeImportedCoverType(bed.coverType),
      notes: originSuffix,
      plantings
    };
  });
}
