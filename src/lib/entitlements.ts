/**
 * Client-side 14-day Trial, 1-Bed Free, and KÜLV Season Pass (Pro) entitlement helpers,
 * plus renewal reminder detection and first-visit landing funnel rules.
 * Note: Server-side AI quotas are always authoritatively verified on the backend
 * via X-Kulv-Entitlement-Token / X-Kulv-Order-Ref; client entitlements guide calm UX.
 */

import { loadStoredVerifiedPlan, type StoredVerifiedPlan } from '../services/billingClient';
import type { BillingPlanId } from '../types/billing';

export const FREE_MAX_BEDS = 1;
export const TRIAL_DURATION_DAYS = 14;
export const RENEWAL_REMINDER_DAYS = 30;
export const GRACE_PERIOD_DAYS = 7;

export const FREE_MONTHLY_CLINIC_SCANS = 2;
export const TRIAL_MONTHLY_CLINIC_SCANS = FREE_MONTHLY_CLINIC_SCANS;
export const PRO_MONTHLY_CLINIC_SCANS = 30;

export const FREE_MONTHLY_ADVISOR_QUERIES = 3;
export const TRIAL_MONTHLY_ADVISOR_QUERIES = FREE_MONTHLY_ADVISOR_QUERIES;
export const PRO_MONTHLY_ADVISOR_QUERIES = 50;

export const LANDING_SEEN_KEY = 'kulv_landing_seen_v1';
export const TRIAL_STARTED_AT_KEY = 'kulv_trial_started_at_v1';

const DAY_MS = 24 * 60 * 60 * 1000;

const EXISTING_GARDEN_STORAGE_KEYS = [
  'kulv_beds',
  'kulv_tasks',
  'kulv_journal',
  'kulv_settings',
  'kulv_onboarding_prefs_v1',
  'kulv_verified_plan_v1'
] as const;

export interface TrialStatus {
  active: boolean;
  expired: boolean;
  startedAt: string | null;
  endsAt: string | null;
  daysRemaining: number;
  isUrgentWindow: boolean;
}

export interface ClientEntitlements {
  tier: 'free' | 'trial' | 'pro';
  planId: BillingPlanId;
  maxBeds: number | null;
  monthlyClinicLimit: number;
  monthlyAdvisorLimit: number;
  orderReference: string | null;
  expiresAt: string | null;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  trialDaysRemaining: number;
  isTrialUrgent: boolean;
  isRenewalSoon: boolean;
  daysUntilRenewal: number | null;
  isInGracePeriod: boolean;
}

export function loadTrialStartedAt(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TRIAL_STARTED_AT_KEY);
    if (!raw) return null;
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
  } catch {
    return null;
  }
}

export function ensureTrialStarted(nowMs: number = Date.now()): string | null {
  const existing = loadTrialStartedAt();
  if (existing) return existing;
  const iso = new Date(nowMs).toISOString();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TRIAL_STARTED_AT_KEY, iso);
    } catch {
      // Ignore storage quota or private mode restrictions
    }
  }
  return iso;
}

export function clearTrialStartedAt(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TRIAL_STARTED_AT_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function getTrialStatus(
  trialStartedAt: string | null = loadTrialStartedAt(),
  nowMs: number = Date.now()
): TrialStatus {
  if (!trialStartedAt) {
    return {
      active: false,
      expired: false,
      startedAt: null,
      endsAt: null,
      daysRemaining: 0,
      isUrgentWindow: false
    };
  }

  const startMs = Date.parse(trialStartedAt);
  if (!Number.isFinite(startMs)) {
    return {
      active: false,
      expired: false,
      startedAt: null,
      endsAt: null,
      daysRemaining: 0,
      isUrgentWindow: false
    };
  }

  const endMs = startMs + TRIAL_DURATION_DAYS * DAY_MS;
  const remainingMs = endMs - nowMs;
  const active = remainingMs > 0;
  const daysRemaining = active ? Math.max(1, Math.ceil(remainingMs / DAY_MS)) : 0;

  return {
    active,
    expired: !active,
    startedAt: new Date(startMs).toISOString(),
    endsAt: new Date(endMs).toISOString(),
    daysRemaining,
    isUrgentWindow: active && daysRemaining <= 4
  };
}

export function getClientEntitlements(
  storedPlan?: StoredVerifiedPlan | null,
  nowMs: number = Date.now(),
  trialStartedAtOverride?: string | null
): ClientEntitlements {
  const resolvedPlan =
    storedPlan === undefined
      ? loadStoredVerifiedPlan({ includeRecentlyExpiredMs: GRACE_PERIOD_DAYS * DAY_MS })
      : storedPlan;
  const resolvedTrialStart =
    trialStartedAtOverride !== undefined
      ? trialStartedAtOverride
      : storedPlan === undefined
        ? loadTrialStartedAt()
        : null;

  if (resolvedPlan && resolvedPlan.merchantReference) {
    const expiresAt = typeof resolvedPlan.expiresAt === 'string' ? resolvedPlan.expiresAt : null;
    const expiryMs = expiresAt !== null ? Date.parse(expiresAt) : Number.NaN;
    const hasValidExpiry = Number.isFinite(expiryMs);
    const isExpired = hasValidExpiry && expiryMs <= nowMs;

    if (!isExpired) {
      const daysUntilRenewal = hasValidExpiry
        ? Math.max(0, Math.ceil((expiryMs - nowMs) / DAY_MS))
        : null;
      const isRenewalSoon =
        daysUntilRenewal !== null && daysUntilRenewal <= RENEWAL_REMINDER_DAYS;

      return {
        tier: 'pro',
        planId: resolvedPlan.planId,
        maxBeds: null,
        monthlyClinicLimit: PRO_MONTHLY_CLINIC_SCANS,
        monthlyAdvisorLimit: PRO_MONTHLY_ADVISOR_QUERIES,
        orderReference: resolvedPlan.merchantReference,
        expiresAt,
        trialStartedAt: null,
        trialEndsAt: null,
        trialDaysRemaining: 0,
        isTrialUrgent: false,
        isRenewalSoon,
        daysUntilRenewal,
        isInGracePeriod: false
      };
    }

    const graceEndMs = expiryMs + GRACE_PERIOD_DAYS * DAY_MS;
    const isInGracePeriod = hasValidExpiry && nowMs > expiryMs && nowMs <= graceEndMs;
    return {
      tier: 'free',
      planId: 'free',
      maxBeds: FREE_MAX_BEDS,
      monthlyClinicLimit: FREE_MONTHLY_CLINIC_SCANS,
      monthlyAdvisorLimit: FREE_MONTHLY_ADVISOR_QUERIES,
      orderReference: resolvedPlan.merchantReference,
      expiresAt,
      trialStartedAt: null,
      trialEndsAt: null,
      trialDaysRemaining: 0,
      isTrialUrgent: false,
      isRenewalSoon: true,
      daysUntilRenewal: 0,
      isInGracePeriod
    };
  }

  const trial = getTrialStatus(resolvedTrialStart, nowMs);
  if (trial.active) {
    return {
      tier: 'trial',
      planId: 'free',
      maxBeds: null,
      monthlyClinicLimit: TRIAL_MONTHLY_CLINIC_SCANS,
      monthlyAdvisorLimit: TRIAL_MONTHLY_ADVISOR_QUERIES,
      orderReference: null,
      expiresAt: null,
      trialStartedAt: trial.startedAt,
      trialEndsAt: trial.endsAt,
      trialDaysRemaining: trial.daysRemaining,
      isTrialUrgent: trial.isUrgentWindow,
      isRenewalSoon: false,
      daysUntilRenewal: null,
      isInGracePeriod: false
    };
  }

  return {
    tier: 'free',
    planId: 'free',
    maxBeds: FREE_MAX_BEDS,
    monthlyClinicLimit: FREE_MONTHLY_CLINIC_SCANS,
    monthlyAdvisorLimit: FREE_MONTHLY_ADVISOR_QUERIES,
    orderReference: null,
    expiresAt: null,
    trialStartedAt: trial.startedAt,
    trialEndsAt: trial.endsAt,
    trialDaysRemaining: 0,
    isTrialUrgent: false,
    isRenewalSoon: false,
    daysUntilRenewal: null,
    isInGracePeriod: false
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
