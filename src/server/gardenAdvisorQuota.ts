/**
 * Server-side monthly quota enforcement for KÜLV AI Garden Advisor.
 * Protects Gemini API spend by enforcing 3 questions/month on Free tier
 * and 50 questions/month only for server-verified paid KÜLV Pro / Season Pass orders.
 */

import type { GardenAdvisorQuotaSnapshot } from '../types/gardenAdvisor.ts';
import { merchantReferenceParamSchema, type BillingService } from './billingService.ts';
import { getMonthWindow } from './plantClinicQuota.ts';

export const FREE_MONTHLY_ADVISOR_LIMIT = 3;
export const PRO_MONTHLY_ADVISOR_LIMIT = 50;
const MAX_QUOTA_ENTRIES = 5_000;

export interface ResolvedAdvisorQuotaSubject {
  bucketKey: string;
  plan: 'free' | 'pro';
  limit: number;
  monthKey: string;
  resetAt: string;
}

export type GardenAdvisorQuotaReservation =
  | {
      allowed: false;
      snapshot: GardenAdvisorQuotaSnapshot;
    }
  | {
      allowed: true;
      commit: () => GardenAdvisorQuotaSnapshot;
      release: () => void;
    };

export function createGardenAdvisorQuotaStore(options: { now?: () => number } = {}) {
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
  ): ResolvedAdvisorQuotaSubject => {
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
          limit: PRO_MONTHLY_ADVISOR_LIMIT,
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
            limit: PRO_MONTHLY_ADVISOR_LIMIT,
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
      limit: FREE_MONTHLY_ADVISOR_LIMIT,
      monthKey,
      resetAt
    };
  };

  const peek = (subject: ResolvedAdvisorQuotaSubject): GardenAdvisorQuotaSnapshot => {
    const used = usageMap.get(subject.bucketKey) ?? 0;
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

  const recordUsage = (subject: ResolvedAdvisorQuotaSubject): GardenAdvisorQuotaSnapshot => {
    pruneIfNeeded(subject.monthKey);
    const nextUsed = (usageMap.get(subject.bucketKey) ?? 0) + 1;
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

  const tryReserve = (subject: ResolvedAdvisorQuotaSubject): GardenAdvisorQuotaReservation => {
    const serverUsed = usageMap.get(subject.bucketKey) ?? 0;
    const inFlight = inFlightMap.get(subject.bucketKey) ?? 0;
    const effectiveUsed = serverUsed + inFlight;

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
          return recordUsage(subject);
        }
        return peek(subject);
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

export type GardenAdvisorQuotaStore = ReturnType<typeof createGardenAdvisorQuotaStore>;
