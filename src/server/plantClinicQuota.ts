/**
 * Server-side monthly quota enforcement for KÜLV AI Plant Clinic.
 * Protects Gemini API spend by enforcing 2 diagnoses/month on Free tier
 * and 30 diagnoses/month only for server-verified paid KÜLV Pro orders.
 */

import type { PlantClinicQuotaSnapshot } from '../types/plantDiagnosis.ts';
import {
  createMonthlyQuotaStore,
  getMonthWindow,
  type MonthlyQuotaReservation,
  type ResolvedMonthlyQuotaSubject
} from './monthlyQuotaStore.ts';

export const FREE_MONTHLY_CLINIC_LIMIT = 2;
export const PRO_MONTHLY_CLINIC_LIMIT = 30;

export { getMonthWindow };
export type ResolvedQuotaSubject = ResolvedMonthlyQuotaSubject;
export type PlantClinicQuotaReservation = MonthlyQuotaReservation;

export function parseBoundedCloudUsedFloor(raw: string | undefined): number {
  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return 0;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(parsed) || parsed < 0) return 0;
  return Math.min(PRO_MONTHLY_CLINIC_LIMIT, parsed);
}

export function createPlantClinicQuotaStore(options: { now?: () => number } = {}) {
  return createMonthlyQuotaStore({
    freeLimit: FREE_MONTHLY_CLINIC_LIMIT,
    proLimit: PRO_MONTHLY_CLINIC_LIMIT,
    now: options.now
  }) as {
    resolveSubject: ReturnType<typeof createMonthlyQuotaStore>['resolveSubject'];
    peek: (subject: ResolvedQuotaSubject, cloudUsedFloor?: number) => PlantClinicQuotaSnapshot;
    recordUsage: (subject: ResolvedQuotaSubject, cloudUsedFloor?: number) => PlantClinicQuotaSnapshot;
    tryReserve: (subject: ResolvedQuotaSubject, cloudUsedFloor?: number) => PlantClinicQuotaReservation;
  };
}

export type PlantClinicQuotaStore = ReturnType<typeof createPlantClinicQuotaStore>;
