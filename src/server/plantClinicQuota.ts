/**
 * Server-side monthly quota enforcement for KÜLV AI Plant Clinic.
 * Protects Gemini API spend by enforcing 2 diagnoses/month on Free tier
 * and 30 diagnoses/month only for server-verified paid KÜLV Pro orders.
 */

import type { PlantClinicQuotaSnapshot } from '../types/plantDiagnosis.ts';
import { merchantReferenceParamSchema, type BillingService } from './billingService.ts';

export const FREE_MONTHLY_CLINIC_LIMIT = 2;
export const PRO_MONTHLY_CLINIC_LIMIT = 30;
const MAX_QUOTA_ENTRIES = 5_000;

export interface ResolvedQuotaSubject {
  bucketKey: string;
  plan: 'free' | 'pro';
  limit: number;
  monthKey: string;
  resetAt: string;
}

export function getMonthWindow(nowMs: number): { monthKey: string; resetAt: string } {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth(); // 0..11
  const monthStr = String(month + 1).padStart(2, '0');
  const nextMonthStart = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0));
  return {
    monthKey: `${year}-${monthStr}`,
    resetAt: nextMonthStart.toISOString()
  };
}

export function parseBoundedCloudUsedFloor(raw: string | undefined): number {
  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return 0;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(parsed) || parsed < 0) return 0;
  return Math.min(PRO_MONTHLY_CLINIC_LIMIT, parsed);
}

export type PlantClinicQuotaReservation =
  | {
      allowed: false;
      snapshot: PlantClinicQuotaSnapshot;
    }
  | {
      allowed: true;
      commit: () => PlantClinicQuotaSnapshot;
      release: () => void;
    };

export function createPlantClinicQuotaStore(options: { now?: () => number } = {}) {
  const getNow = options.now ?? (() => Date.now());
  const usageMap = new Map<string, number>();
  const inFlightMap = new Map<string, number>();

  const pruneIfNeeded = (activeMonthKey: string) => {
    if (usageMap.size < MAX_QUOTA_ENTRIES) return;
    for (const key of usageMap.keys()) {
      if (!key.startsWith(`${activeMonthKey}:`)) {
        usageMap.delete(key);
      }
    }
    while (usageMap.size >= MAX_QUOTA_ENTRIES) {
      const oldest = usageMap.keys().next().value;
      if (!oldest) break;
      usageMap.delete(oldest);
    }
  };

  const resolveSubject = (
    clientIp: string,
    rawOrderRef: string | undefined,
    billingService: BillingService,
    subjectOptions: { rawEntitlementToken?: string } = {}
  ): ResolvedQuotaSubject => {
    const nowMs = getNow();
    const { monthKey, resetAt } = getMonthWindow(nowMs);

    // 1. Prefer cryptographically signed HS256 Pro entitlement token (survives server restarts & multi-device sync)
    if (
      typeof subjectOptions.rawEntitlementToken === 'string' &&
      subjectOptions.rawEntitlementToken.trim().length > 0
    ) {
      const verifiedToken = billingService.verifyEntitlementToken(subjectOptions.rawEntitlementToken);
      if (verifiedToken.valid && verifiedToken.merchantReference) {
        return {
          bucketKey: `${monthKey}:order:${verifiedToken.merchantReference}`,
          plan: 'pro',
          limit: PRO_MONTHLY_CLINIC_LIMIT,
          monthKey,
          resetAt
        };
      }
    }

    // 2. Fall back to in-memory paid order reference lookup
    if (typeof rawOrderRef === 'string' && rawOrderRef.trim().length > 0) {
      const parsedRef = merchantReferenceParamSchema.safeParse(rawOrderRef.trim());
      if (parsedRef.success) {
        const verifiedOrder = billingService.getOrderStatus(parsedRef.data);
        const notExpired =
          !verifiedOrder?.expiresAt || Date.parse(verifiedOrder.expiresAt) > nowMs;
        if (verifiedOrder && verifiedOrder.status === 'paid' && notExpired) {
          return {
            bucketKey: `${monthKey}:order:${verifiedOrder.merchantReference}`,
            plan: 'pro',
            limit: PRO_MONTHLY_CLINIC_LIMIT,
            monthKey,
            resetAt
          };
        }
      }
    }

    // 3. Default to Free tier monthly allowance
    const safeIp = clientIp.trim() || '127.0.0.1';
    return {
      bucketKey: `${monthKey}:ip:${safeIp}`,
      plan: 'free',
      limit: FREE_MONTHLY_CLINIC_LIMIT,
      monthKey,
      resetAt
    };
  };

  const normalizeFloor = (subject: ResolvedQuotaSubject, cloudUsedFloor?: number): number => {
    if (typeof cloudUsedFloor !== 'number' || !Number.isFinite(cloudUsedFloor)) return 0;
    const floored = Math.floor(cloudUsedFloor);
    if (floored <= 0) return 0;
    return Math.min(subject.limit, floored);
  };

  const peek = (subject: ResolvedQuotaSubject, cloudUsedFloor?: number): PlantClinicQuotaSnapshot => {
    const serverUsed = usageMap.get(subject.bucketKey) ?? 0;
    const floor = normalizeFloor(subject, cloudUsedFloor);
    const used = Math.max(serverUsed, floor);
    const remaining = Math.max(0, subject.limit - used);
    return {
      plan: subject.plan,
      used,
      limit: subject.limit,
      remaining,
      monthKey: subject.monthKey,
      resetAt: subject.resetAt
    };
  };

  const recordUsage = (
    subject: ResolvedQuotaSubject,
    cloudUsedFloor?: number
  ): PlantClinicQuotaSnapshot => {
    pruneIfNeeded(subject.monthKey);
    const serverUsed = usageMap.get(subject.bucketKey) ?? 0;
    const floor = normalizeFloor(subject, cloudUsedFloor);
    const nextUsed = Math.max(serverUsed, floor) + 1;
    usageMap.set(subject.bucketKey, nextUsed);
    return {
      plan: subject.plan,
      used: nextUsed,
      limit: subject.limit,
      remaining: Math.max(0, subject.limit - nextUsed),
      monthKey: subject.monthKey,
      resetAt: subject.resetAt
    };
  };

  const tryReserve = (
    subject: ResolvedQuotaSubject,
    cloudUsedFloor?: number
  ): PlantClinicQuotaReservation => {
    const serverUsed = usageMap.get(subject.bucketKey) ?? 0;
    const floor = normalizeFloor(subject, cloudUsedFloor);
    const inFlight = inFlightMap.get(subject.bucketKey) ?? 0;
    const effectiveUsed = Math.max(serverUsed, floor) + inFlight;

    if (effectiveUsed >= subject.limit) {
      return {
        allowed: false,
        snapshot: {
          plan: subject.plan,
          used: Math.min(subject.limit, effectiveUsed),
          limit: subject.limit,
          remaining: 0,
          monthKey: subject.monthKey,
          resetAt: subject.resetAt
        }
      };
    }

    inFlightMap.set(subject.bucketKey, inFlight + 1);
    let settled = false;

    const releaseSlot = () => {
      const current = inFlightMap.get(subject.bucketKey) ?? 0;
      if (current <= 1) {
        inFlightMap.delete(subject.bucketKey);
      } else {
        inFlightMap.set(subject.bucketKey, current - 1);
      }
    };

    return {
      allowed: true,
      commit: () => {
        if (!settled) {
          settled = true;
          releaseSlot();
          return recordUsage(subject, cloudUsedFloor);
        }
        return peek(subject, cloudUsedFloor);
      },
      release: () => {
        if (!settled) {
          settled = true;
          releaseSlot();
        }
      }
    };
  };

  return {
    resolveSubject,
    peek,
    recordUsage,
    tryReserve
  };
}

export type PlantClinicQuotaStore = ReturnType<typeof createPlantClinicQuotaStore>;
