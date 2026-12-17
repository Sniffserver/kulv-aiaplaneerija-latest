/**
 * Server-side monthly quota enforcement for KÜLV AI Garden Advisor.
 * Protects Gemini API spend by enforcing 3 questions/month on Free tier
 * and 50 questions/month only for server-verified paid KÜLV Pro / Season Pass orders.
 */

import type { GardenAdvisorQuotaSnapshot } from '../types/gardenAdvisor.ts';
import {
  createMonthlyQuotaStore,
  type MonthlyQuotaReservation,
  type ResolvedMonthlyQuotaSubject
} from './monthlyQuotaStore.ts';

export const FREE_MONTHLY_ADVISOR_LIMIT = 3;
export const PRO_MONTHLY_ADVISOR_LIMIT = 50;

export type ResolvedAdvisorQuotaSubject = ResolvedMonthlyQuotaSubject;
export type GardenAdvisorQuotaReservation = MonthlyQuotaReservation;

export function createGardenAdvisorQuotaStore(options: { now?: () => number } = {}) {
  return createMonthlyQuotaStore({
    freeLimit: FREE_MONTHLY_ADVISOR_LIMIT,
    proLimit: PRO_MONTHLY_ADVISOR_LIMIT,
    now: options.now
  }) as {
    resolveSubject: ReturnType<typeof createMonthlyQuotaStore>['resolveSubject'];
    peek: (subject: ResolvedAdvisorQuotaSubject) => GardenAdvisorQuotaSnapshot;
    recordUsage: (subject: ResolvedAdvisorQuotaSubject) => GardenAdvisorQuotaSnapshot;
    tryReserve: (subject: ResolvedAdvisorQuotaSubject) => GardenAdvisorQuotaReservation;
  };
}

export type GardenAdvisorQuotaStore = ReturnType<typeof createGardenAdvisorQuotaStore>;
