/**
 * Shared server-side monthly quota store with atomic in-flight reservation
 * and bounded LRU/month pruning.
 */

import { merchantReferenceParamSchema, type BillingService } from './billingService.ts';

const MAX_QUOTA_ENTRIES = 5_000;

export interface MonthlyQuotaSnapshot {
  plan: 'free' | 'pro';
  used: number;
  limit: number;
  remaining: number;
  monthKey: string;
  resetAt: string;
}

export interface ResolvedMonthlyQuotaSubject {
  bucketKey: string;
  plan: 'free' | 'pro';
  limit: number;
  monthKey: string;
  resetAt: string;
}

export type MonthlyQuotaReservation =
  | {
      allowed: false;
      snapshot: MonthlyQuotaSnapshot;
    }
  | {
      allowed: true;
      commit: () => MonthlyQuotaSnapshot;
      release: () => void;
    };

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

export interface CreateMonthlyQuotaStoreOptions {
  freeLimit: number;
  proLimit: number;
  now?: () => number;
}

export function createMonthlyQuotaStore(options: CreateMonthlyQuotaStoreOptions) {
  const { freeLimit, proLimit } = options;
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
  ): ResolvedMonthlyQuotaSubject => {
    const nowMs = getNow();
    const { monthKey, resetAt } = getMonthWindow(nowMs);

    if (
      typeof subjectOptions.rawEntitlementToken === 'string' &&
      subjectOptions.rawEntitlementToken.trim().length > 0
    ) {
      const verifiedToken = billingService.verifyEntitlementToken(subjectOptions.rawEntitlementToken);
      if (verifiedToken.valid && verifiedToken.merchantReference) {
        return {
          bucketKey: `${monthKey}:order:${verifiedToken.merchantReference}`,
          plan: 'pro',
          limit: proLimit,
          monthKey,
          resetAt
        };
      }
    }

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
            limit: proLimit,
            monthKey,
            resetAt
          };
        }
      }
    }

    const safeIp = clientIp.trim() || '127.0.0.1';
    return {
      bucketKey: `${monthKey}:ip:${safeIp}`,
      plan: 'free',
      limit: freeLimit,
      monthKey,
      resetAt
    };
  };

  const normalizeFloor = (subject: ResolvedMonthlyQuotaSubject, cloudUsedFloor?: number): number => {
    if (typeof cloudUsedFloor !== 'number' || !Number.isFinite(cloudUsedFloor)) return 0;
    const floored = Math.floor(cloudUsedFloor);
    if (floored <= 0) return 0;
    return Math.min(subject.limit, floored);
  };

  const peek = (
    subject: ResolvedMonthlyQuotaSubject,
    cloudUsedFloor?: number
  ): MonthlyQuotaSnapshot => {
    const serverUsed = usageMap.get(subject.bucketKey) ?? 0;
    const floor = normalizeFloor(subject, cloudUsedFloor);
    const used = Math.max(serverUsed, floor);
    return {
      plan: subject.plan,
      used,
      limit: subject.limit,
      remaining: Math.max(0, subject.limit - used),
      monthKey: subject.monthKey,
      resetAt: subject.resetAt
    };
  };

  const recordUsage = (
    subject: ResolvedMonthlyQuotaSubject,
    cloudUsedFloor?: number
  ): MonthlyQuotaSnapshot => {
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
    subject: ResolvedMonthlyQuotaSubject,
    cloudUsedFloor?: number
  ): MonthlyQuotaReservation => {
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
