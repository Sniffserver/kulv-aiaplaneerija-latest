/**
 * Client-side Firestore readers for server-managed subscriptions and AI Plant Clinic usage.
 *
 * Security model:
 * - `/users/{uid}/subscription/active` is read-only for clients; all writes are performed
 *   server-side by Firebase Admin SDK via `POST /api/billing/sync-subscription` and webhooks.
 * - `/users/{uid}/clinicUsage/{YYYY-MM}` is read-only for clients; authoritative AI quota
 *   accounting lives server-side in `aiQuotas/*` (and Postgres when configured).
 * - Server NEVER trusts raw planId strings from Firestore; it cryptographically verifies
 *   the HS256 entitlementToken via `POST /api/billing/verify-entitlement` and API headers.
 */

import { doc, getDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { StoredReceiptMetadata, StoredVerifiedPlan } from './billingClient';
import type { EstonianPaymentMethodId, PaidBillingPlanId } from '../types/billing';
import type { PlantClinicQuotaSnapshot } from '../types/plantDiagnosis';

export const SUBSCRIPTION_DOC_ID = 'active';
export const MAX_MONTHLY_CLINIC_COUNT = 30;

const ORDER_REF_REGEX = /^KULV-[A-Z0-9-]{6,48}$/;
const MONTH_KEY_REGEX = /^20[2-9][0-9]-(0[1-9]|1[0-2])$/;
const COMPACT_JWT_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const VALID_PAYMENT_METHODS = new Set<EstonianPaymentMethodId>([
  'swedbank',
  'seb',
  'lhv',
  'coop',
  'luminor',
  'card'
]);

export interface CloudSubscriptionRecord {
  ownerId: string;
  planId: PaidBillingPlanId;
  merchantReference: string;
  entitlementToken: string;
  provider: 'montonio' | 'makecommerce';
  expiresAt: string;
  receipt?: StoredReceiptMetadata;
}

export interface CloudClinicUsageRecord {
  ownerId: string;
  monthKey: string;
  usedCount: number;
  planSnapshot: 'free' | 'pro';
}

export interface CloudUserMeta {
  displayName?: string | null;
  email?: string | null;
}

export function getCurrentUtcMonthKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function isValidMonthKeyFormat(monthKey: string): boolean {
  return typeof monthKey === 'string' && MONTH_KEY_REGEX.test(monthKey);
}

export function isValidOrderReferenceFormat(merchantReference: string): boolean {
  return typeof merchantReference === 'string' && ORDER_REF_REGEX.test(merchantReference.trim());
}

export function isCompactJwtFormat(token: string): boolean {
  return (
    typeof token === 'string' &&
    token.length >= 20 &&
    token.length <= 2048 &&
    COMPACT_JWT_REGEX.test(token)
  );
}

export async function fetchCloudSubscription(
  userId: string
): Promise<CloudSubscriptionRecord | null> {
  if (!db || !userId) return null;
  const subPath = `users/${userId}/subscription/${SUBSCRIPTION_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'subscription', SUBSCRIPTION_DOC_ID));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (
      (data.planId !== 'pro_monthly' && data.planId !== 'pro_annual') ||
      typeof data.merchantReference !== 'string' ||
      !isValidOrderReferenceFormat(data.merchantReference) ||
      typeof data.entitlementToken !== 'string' ||
      !isCompactJwtFormat(data.entitlementToken) ||
      (data.provider !== 'montonio' && data.provider !== 'makecommerce') ||
      typeof data.expiresAt !== 'string'
    ) {
      return null;
    }
    const receipt: StoredReceiptMetadata | undefined =
      typeof data.amountCents === 'number' &&
      Number.isInteger(data.amountCents) &&
      typeof data.netCents === 'number' &&
      Number.isInteger(data.netCents) &&
      typeof data.vatCents === 'number' &&
      Number.isInteger(data.vatCents) &&
      typeof data.vatRatePercent === 'number' &&
      Number.isInteger(data.vatRatePercent) &&
      typeof data.issuedAt === 'string'
        ? {
            amountCents: data.amountCents,
            originalCents:
              typeof data.originalCents === 'number' && Number.isInteger(data.originalCents)
                ? data.originalCents
                : undefined,
            discountCents:
              typeof data.discountCents === 'number' && Number.isInteger(data.discountCents)
                ? data.discountCents
                : undefined,
            netCents: data.netCents,
            vatCents: data.vatCents,
            vatRatePercent: data.vatRatePercent,
            paymentMethod:
              typeof data.paymentMethod === 'string' &&
              VALID_PAYMENT_METHODS.has(data.paymentMethod as EstonianPaymentMethodId)
                ? (data.paymentMethod as EstonianPaymentMethodId)
                : undefined,
            referralCode:
              typeof data.referralCode === 'string' && data.referralCode.length <= 32
                ? data.referralCode
                : undefined,
            issuedAt: data.issuedAt
          }
        : undefined;

    return {
      ownerId: userId,
      planId: data.planId,
      merchantReference: data.merchantReference,
      entitlementToken: data.entitlementToken,
      provider: data.provider,
      expiresAt: data.expiresAt,
      receipt
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, subPath);
  }
}

export async function fetchCloudClinicUsage(
  userId: string,
  monthKey: string = getCurrentUtcMonthKey()
): Promise<CloudClinicUsageRecord | null> {
  if (!db || !userId || !isValidMonthKeyFormat(monthKey)) return null;
  const usagePath = `users/${userId}/clinicUsage/${monthKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'clinicUsage', monthKey));
    if (!snap.exists()) return null;
    const data = snap.data();
    const usedCount =
      typeof data.usedCount === 'number' && Number.isInteger(data.usedCount)
        ? Math.max(0, Math.min(MAX_MONTHLY_CLINIC_COUNT, data.usedCount))
        : 0;
    const planSnapshot: 'free' | 'pro' = data.planSnapshot === 'pro' ? 'pro' : 'free';
    return {
      ownerId: userId,
      monthKey,
      usedCount,
      planSnapshot
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, usagePath);
  }
}

/**
 * Authoritative AI Plant Clinic quota tracking is enforced strictly server-side
 * (`/aiQuotas/*` or Postgres). Client writes to `/users/{uid}/clinicUsage/*` are
 * disallowed by Firestore security rules; this helper simply mirrors the sanitized
 * server-returned usage count back to caller state.
 */
export async function recordCloudClinicDiagnosis(
  userId: string,
  _userMeta: CloudUserMeta,
  snapshot: PlantClinicQuotaSnapshot
): Promise<number | null> {
  if (!userId) return null;
  if (typeof snapshot.used !== 'number' || !Number.isFinite(snapshot.used)) {
    return null;
  }
  return Math.max(0, Math.min(MAX_MONTHLY_CLINIC_COUNT, Math.round(snapshot.used)));
}
