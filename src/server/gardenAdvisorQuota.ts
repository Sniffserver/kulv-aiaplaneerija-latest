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

export function createGardenAdvisorQuotaStore(options: { now?: () => number } = {}) {
  const getNow = options.now ?? (() => Date.now());
  const usageMap = new Map<string, number>();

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

  return {
    resolveSubject,
    peek,
    recordUsage
  };
}

export type GardenAdvisorQuotaStore = ReturnType<typeof createGardenAdvisorQuotaStore>;
