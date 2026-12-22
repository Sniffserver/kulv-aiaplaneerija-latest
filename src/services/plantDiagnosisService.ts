/**
 * Client-side photo preparation and API bridge for KÜLV's AI Plant Clinic.
 * Never imports @google/genai or touches API keys — communicates solely with POST /api/diagnose-plant.
 */

import { compressImageFile, type CompressionResult } from '../logic/imageCompressor';
import { getAuthHeaders } from './authTokenHelper';
import { loadStoredVerifiedPlan } from './billingClient';
import { addCalendarDays, getLocalTodayDateStr } from '../logic/dateTime';
import type {
  BedEnvironmentContext,
  DiagnosisImageMimeType,
  PlantClinicQuotaSnapshot,
  PlantDiagnosisApiError,
  PlantDiagnosisRequest,
  PlantDiagnosisResult
} from '../types/plantDiagnosis';

export interface PreparedPlantPhoto {
  dataUrl: string;
  imageBase64: string;
  mimeType: DiagnosisImageMimeType;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

export class PlantDiagnosisClientError extends Error {
  readonly code?: PlantDiagnosisApiError['code'];
  readonly status?: number;
  readonly quota?: PlantClinicQuotaSnapshot;

  constructor(
    message: string,
    code?: PlantDiagnosisApiError['code'],
    status?: number,
    quota?: PlantClinicQuotaSnapshot
  ) {
    super(message);
    this.name = 'PlantDiagnosisClientError';
    this.code = code;
    this.status = status;
    this.quota = quota;
  }
}

function getClinicRequestHeaders(cloudUsedFloor?: number): Record<string, string> {
  const headers: Record<string, string> = {};
  const verifiedPlan = loadStoredVerifiedPlan();
  if (verifiedPlan?.merchantReference) {
    headers['X-Kulv-Order-Ref'] = verifiedPlan.merchantReference;
  }
  if (verifiedPlan?.entitlementToken) {
    headers['X-Kulv-Entitlement-Token'] = verifiedPlan.entitlementToken;
  }
  if (typeof cloudUsedFloor === 'number' && Number.isFinite(cloudUsedFloor) && cloudUsedFloor > 0) {
    headers['X-Kulv-Cloud-Used'] = String(Math.min(30, Math.floor(cloudUsedFloor)));
  }
  return headers;
}

export function parseClinicQuotaFromHeaders(headers: Headers): PlantClinicQuotaSnapshot | null {
  const plan = headers.get('X-Kulv-Clinic-Plan');
  const usedRaw = headers.get('X-Kulv-Clinic-Used');
  const limitRaw = headers.get('X-Kulv-Clinic-Limit');
  const remainingRaw = headers.get('X-Kulv-Clinic-Remaining');
  const monthKey = headers.get('X-Kulv-Clinic-Month');
  const resetAt = headers.get('X-Kulv-Clinic-Reset');

  if (
    (plan !== 'free' && plan !== 'pro') ||
    usedRaw === null ||
    limitRaw === null ||
    remainingRaw === null ||
    !monthKey ||
    !resetAt
  ) {
    return null;
  }

  const used = Number.parseInt(usedRaw, 10);
  const limit = Number.parseInt(limitRaw, 10);
  const remaining = Number.parseInt(remainingRaw, 10);
  if (!Number.isFinite(used) || !Number.isFinite(limit) || !Number.isFinite(remaining)) {
    return null;
  }

  return {
    plan,
    used,
    limit,
    remaining,
    monthKey,
    resetAt
  };
}

export async function fetchPlantClinicQuota(
  signal?: AbortSignal,
  options?: { cloudUsedFloor?: number }
): Promise<PlantClinicQuotaSnapshot> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch('/api/diagnose-plant/quota', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...authHeaders,
      ...getClinicRequestHeaders(options?.cloudUsedFloor)
    },
    signal
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Plant Clinic quota (HTTP ${response.status})`);
  }

  const raw: unknown = await response.json();
  if (
    !raw ||
    typeof raw !== 'object' ||
    ((raw as Record<string, unknown>).plan !== 'free' &&
      (raw as Record<string, unknown>).plan !== 'pro') ||
    typeof (raw as Record<string, unknown>).used !== 'number' ||
    typeof (raw as Record<string, unknown>).limit !== 'number' ||
    typeof (raw as Record<string, unknown>).remaining !== 'number' ||
    typeof (raw as Record<string, unknown>).resetAt !== 'string'
  ) {
    throw new Error('Invalid Plant Clinic quota payload');
  }

  return raw as PlantClinicQuotaSnapshot;
}

export async function preparePlantPhotoForDiagnosis(
  file: File | Blob
): Promise<PreparedPlantPhoto> {
  const compressed: CompressionResult = await compressImageFile(file, 1024, 1024, 0.8);
  const commaIdx = compressed.dataUrl.indexOf(',');
  if (commaIdx < 0) {
    throw new PlantDiagnosisClientError('Could not encode image for diagnosis.', 'INVALID_INPUT');
  }

  return {
    dataUrl: compressed.dataUrl,
    imageBase64: compressed.dataUrl.slice(commaIdx + 1),
    mimeType: compressed.mimeType,
    originalSize: compressed.originalSize,
    compressedSize: compressed.compressedSize,
    width: compressed.width,
    height: compressed.height
  };
}

export async function requestPlantPhotoDiagnosis(
  payload: PlantDiagnosisRequest,
  signal?: AbortSignal,
  onQuotaUpdate?: (quota: PlantClinicQuotaSnapshot) => void,
  options?: { cloudUsedFloor?: number }
): Promise<PlantDiagnosisResult> {
  let response: Response;
  try {
    const authHeaders = await getAuthHeaders();
    response = await fetch('/api/diagnose-plant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...getClinicRequestHeaders(options?.cloudUsedFloor)
      },
      body: JSON.stringify(payload),
      signal
    });
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new PlantDiagnosisClientError(
      payload.language === 'en'
        ? 'Network connection unavailable. Check your internet connection and try again.'
        : 'Võrguühendus puudub. Kontrolli internetiühendust ja proovi uuesti.',
      'UPSTREAM_ERROR'
    );
  }

  const headerQuota = response.headers ? parseClinicQuotaFromHeaders(response.headers) : null;
  if (headerQuota && onQuotaUpdate) {
    onQuotaUpdate(headerQuota);
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errPayload = (data && typeof data === 'object' ? data : {}) as Partial<PlantDiagnosisApiError>;
    const resolvedQuota = errPayload.quota ?? headerQuota ?? undefined;
    if (resolvedQuota && onQuotaUpdate) {
      onQuotaUpdate(resolvedQuota);
    }
    const fallbackMessage =
      payload.language === 'en'
        ? `Plant diagnosis failed (HTTP ${response.status}). Please try again.`
        : `Taimefoto analüüs ebaõnnestus (HTTP ${response.status}). Palun proovi uuesti.`;
    throw new PlantDiagnosisClientError(
      typeof errPayload.error === 'string' && errPayload.error.trim().length > 0
        ? errPayload.error
        : fallbackMessage,
      errPayload.code,
      response.status,
      resolvedQuota
    );
  }

  return data as PlantDiagnosisResult;
}

export function inferBedEnvironment(bedType?: string, coverType?: string): BedEnvironmentContext {
  if (bedType === 'greenhouse' || coverType === 'greenhouse') {
    return 'greenhouse';
  }
  if (bedType === 'pot') {
    return 'indoor_seedling';
  }
  if (bedType) {
    return 'open_bed';
  }
  return 'unknown';
}

export function formatDiagnosisJournalContent(
  result: PlantDiagnosisResult,
  meta: {
    bedName?: string | null;
    symptomsNote?: string;
    language: 'et' | 'en';
  }
): string {
  const isEn = meta.language === 'en';
  const lines: string[] = [];

  if (result.scientificName) {
    lines.push(`${result.conditionName} (${result.scientificName})`);
  } else {
    lines.push(result.conditionName);
  }

  if (meta.bedName) {
    lines.push(`${isEn ? 'Location' : 'Asukoht'}: ${meta.bedName}`);
  }
  if (meta.symptomsNote?.trim()) {
    lines.push(`${isEn ? 'Field note' : 'Vaatlusmärge'}: ${meta.symptomsNote.trim()}`);
  }

  lines.push('');
  lines.push(result.summary);

  if (result.observedSigns.length > 0) {
    lines.push('');
    lines.push(isEn ? 'Observed signs:' : 'Tuvastatud tunnused:');
    for (const sign of result.observedSigns) {
      lines.push(`- ${sign}`);
    }
  }

  if (result.organicTreatments.length > 0) {
    lines.push('');
    lines.push(isEn ? 'Organic treatment steps:' : 'Mahedad hooldussammud:');
    result.organicTreatments.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step.title} (${step.timing}) — ${step.instructions}`);
    });
  }

  if (result.preventionAndRotationNote) {
    lines.push('');
    lines.push(
      `${isEn ? 'Prevention & rotation' : 'Ennetus ja külvikord'}: ${result.preventionAndRotationNote}`
    );
  }

  if (result.safetyNote) {
    lines.push(`${isEn ? 'Safety note' : 'Ohutusmärkus'}: ${result.safetyNote}`);
  }

  return lines.join('\n');
}

export function computeDueDateOffset(daysFromToday: number, baseDate: Date = new Date()): string {
  const safeDays = Math.min(30, Math.max(0, Math.round(daysFromToday)));
  return addCalendarDays(getLocalTodayDateStr(undefined, baseDate), safeDays);
}
