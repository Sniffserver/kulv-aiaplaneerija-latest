/**
 * Server-side monthly quota enforcement for KÜLV AI Garden Advisor.
 * Protects Gemini API spend by enforcing 3 questions/month on Free tier
 * and 50 questions/month only for server-verified paid KÜLV Pro / Season Pass orders.
 */

import type { GardenAdvisorQuotaSnapshot } from '../types/gardenAdvisor.ts';
import type { DurableQuotaBackend } from './firestoreQuotaBackend.ts';
import {
  createMonthlyQuotaStore,
  type MonthlyQuotaReservation,
  type MonthlyQuotaReservationAsync,
  type ResolvedMonthlyQuotaSubject
} from './monthlyQuotaStore.ts';

export const FREE_MONTHLY_ADVISOR_LIMIT = 3;
export const PRO_MONTHLY_ADVISOR_LIMIT = 50;

export type ResolvedAdvisorQuotaSubject = ResolvedMonthlyQuotaSubject;
export type GardenAdvisorQuotaReservation = MonthlyQuotaReservation;

export function createGardenAdvisorQuotaStore(
  options: { now?: () => number; durableBackend?: DurableQuotaBackend } = {}
) {
  return createMonthlyQuotaStore({
    freeLimit: FREE_MONTHLY_ADVISOR_LIMIT,
    proLimit: PRO_MONTHLY_ADVISOR_LIMIT,
    now: options.now,
    durableBackend: options.durableBackend
  }) as {
    resolveSubject: ReturnType<typeof createMonthlyQuotaStore>['resolveSubject'];
    resolveSubjectAsync: ReturnType<typeof createMonthlyQuotaStore>['resolveSubjectAsync'];
    peek: (subject: ResolvedAdvisorQuotaSubject) => GardenAdvisorQuotaSnapshot;
    peekAsync: (subject: ResolvedAdvisorQuotaSubject) => Promise<GardenAdvisorQuotaSnapshot>;
    recordUsage: (subject: ResolvedAdvisorQuotaSubject) => GardenAdvisorQuotaSnapshot;
    tryReserve: (subject: ResolvedAdvisorQuotaSubject) => GardenAdvisorQuotaReservation;
    tryReserveAsync: (subject: ResolvedAdvisorQuotaSubject) => Promise<MonthlyQuotaReservationAsync>;
  };
}

export type GardenAdvisorQuotaStore = ReturnType<typeof createGardenAdvisorQuotaStore>;
