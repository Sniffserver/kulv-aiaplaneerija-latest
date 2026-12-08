/**
 * Client-side Free vs. KÜLV Pro entitlement helpers and first-visit landing funnel detection.
 * Note: Server-side AI Plant Clinic quotas are always authoritatively verified on the backend
 * via X-Kulv-Order-Ref; client entitlements only reflect verified receipts for calm UX guidance.
 */

import { loadStoredVerifiedPlan, type StoredVerifiedPlan } from '../services/billingClient';
import type { BillingPlanId } from '../types/billing';

export const FREE_MAX_BEDS = 2;
export const FREE_MONTHLY_CLINIC_SCANS = 3;
export const PRO_MONTHLY_CLINIC_SCANS = 30;
export const LANDING_SEEN_KEY = 'kulv_landing_seen_v1';

const EXISTING_GARDEN_STORAGE_KEYS = [
  'kulv_beds',
  'kulv_tasks',
  'kulv_journal',
  'kulv_settings',
  'kulv_onboarding_prefs_v1',
  'kulv_verified_plan_v1'
] as const;

export interface ClientEntitlements {
  tier: 'free' | 'pro';
  planId: BillingPlanId;
  maxBeds: number | null;
  monthlyClinicLimit: number;
  orderReference: string | null;
  expiresAt: string | null;
}

export function getClientEntitlements(
  storedPlan: StoredVerifiedPlan | null = loadStoredVerifiedPlan(),
  nowMs: number = Date.now()
): ClientEntitlements {
  if (storedPlan && storedPlan.merchantReference) {
    const expiresAt = typeof storedPlan.expiresAt === 'string' ? storedPlan.expiresAt : null;
    const isExpired =
      expiresAt !== null &&
      Number.isFinite(Date.parse(expiresAt)) &&
      Date.parse(expiresAt) <= nowMs;

    if (!isExpired) {
      return {
        tier: 'pro',
        planId: storedPlan.planId,
        maxBeds: null,
        monthlyClinicLimit: PRO_MONTHLY_CLINIC_SCANS,
        orderReference: storedPlan.merchantReference,
        expiresAt
      };
    }
  }

  return {
    tier: 'free',
    planId: 'free',
    maxBeds: FREE_MAX_BEDS,
    monthlyClinicLimit: FREE_MONTHLY_CLINIC_SCANS,
    orderReference: null,
    expiresAt: null
  };
}

export function canAddAnotherBed(
  currentBedCount: number,
  entitlements: ClientEntitlements = getClientEntitlements()
): { allowed: boolean; maxBeds: number | null; remainingFreeBeds: number | null } {
  if (entitlements.maxBeds === null) {
    return { allowed: true, maxBeds: null, remainingFreeBeds: null };
  }

  const safeCount = Math.max(0, Math.floor(currentBedCount));
  const remaining = Math.max(0, entitlements.maxBeds - safeCount);
  return {
    allowed: safeCount < entitlements.maxBeds,
    maxBeds: entitlements.maxBeds,
    remainingFreeBeds: remaining
  };
}

export function hasSeenLanding(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(LANDING_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markLandingSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANDING_SEEN_KEY, '1');
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function hasExistingSavedGardenActivity(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return EXISTING_GARDEN_STORAGE_KEYS.some((key) => {
      const value = window.localStorage.getItem(key);
      return value !== null && value.trim().length > 0;
    });
  } catch {
    return false;
  }
}

export interface FirstVisitLandingOptions {
  hash?: string;
  landingSeen?: boolean;
  hasSavedGardenData?: boolean;
}

/**
 * Determines whether a visitor arriving at KÜLV should start on the public Estonian
 * landing page (`PublicLandingPricingScreen`) before entering `#home`.
 *
 * Returns `true` strictly when:
 * 1. No URL hash route is present (deep links like `#home`, `#garden`, `#share=...`,
 *    `#checkout-return?...`, `#pricing`, `#legal` always resolve directly).
 * 2. The visitor has not already entered the planner (`kulv_landing_seen_v1 !== '1'`).
 * 3. No prior saved local garden workspace keys exist in `localStorage`.
 */
export function shouldShowFirstVisitLanding(options: FirstVisitLandingOptions = {}): boolean {
  const rawHash =
    options.hash !== undefined
      ? options.hash
      : typeof window !== 'undefined'
        ? window.location.hash
        : '';

  const normalizedHash = rawHash.trim();
  if (normalizedHash.length > 0 && normalizedHash !== '#') {
    return false;
  }

  const seen = options.landingSeen !== undefined ? options.landingSeen : hasSeenLanding();
  if (seen) {
    return false;
  }

  const hasSaved =
    options.hasSavedGardenData !== undefined
      ? options.hasSavedGardenData
      : hasExistingSavedGardenActivity();
  if (hasSaved) {
    return false;
  }

  return true;
}
