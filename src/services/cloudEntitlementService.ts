/**
 * Client-side Firestore persistence for KÜLV Pro signed entitlement tokens
 * and monotonic monthly AI Plant Clinic diagnosis usage counters.
 *
 * Security model:
 * - Client writes only under /users/{uid}/subscription/active and /users/{uid}/clinicUsage/{YYYY-MM}
 *   enforced by hardened Firestore Security Rules.
 * - Server NEVER trusts raw planId strings from Firestore; it cryptographically verifies
 *   the HS256 entitlementToken via POST /api/billing/verify-entitlement and API headers.
 */

import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { StoredReceiptMetadata, StoredVerifiedPlan } from './billingClient';
import type { EstonianPaymentMethodId, PaidBillingPlanId } from '../types/billing';
import type { PlantClinicQuotaSnapshot } from '../types/plantDiagnosis';

export const SUBSCRIPTION_DOC_ID = 'active';
export const MAX_MONTHLY_CLINIC_COUNT = 30;
const PROFILE_SCHEMA_VERSION = 1;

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

function buildUserProfileSeed(userId: string, userMeta: CloudUserMeta): Record<string, unknown> {
  const profile: Record<string, unknown> = {
    ownerId: userId,
    schemaVersion: PROFILE_SCHEMA_VERSION,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  if (userMeta.displayName && userMeta.displayName.trim().length > 0) {
    profile.displayName = userMeta.displayName.trim().slice(0, 120);
  }
  if (userMeta.email && userMeta.email.trim().length > 0) {
    profile.email = userMeta.email.trim().slice(0, 254);
  }
  return profile;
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

function buildOptionalReceiptFields(receipt?: StoredReceiptMetadata): Record<string, unknown> {
  if (!receipt) return {};
  const clampCents = (value: number) => Math.max(0, Math.min(100000, Math.round(value)));
  const fields: Record<string, unknown> = {
    amountCents: clampCents(receipt.amountCents),
    netCents: clampCents(receipt.netCents),
    vatCents: clampCents(receipt.vatCents),
    vatRatePercent: Math.max(0, Math.min(50, Math.round(receipt.vatRatePercent)))
  };
  if (typeof receipt.originalCents === 'number' && Number.isFinite(receipt.originalCents)) {
    fields.originalCents = clampCents(receipt.originalCents);
  }
  if (typeof receipt.discountCents === 'number' && Number.isFinite(receipt.discountCents)) {
    fields.discountCents = clampCents(receipt.discountCents);
  }
  if (receipt.paymentMethod && VALID_PAYMENT_METHODS.has(receipt.paymentMethod)) {
    fields.paymentMethod = receipt.paymentMethod;
  }
  if (receipt.referralCode && receipt.referralCode.trim().length > 0) {
    fields.referralCode = receipt.referralCode.trim().slice(0, 32);
  }
  if (receipt.issuedAt && receipt.issuedAt.length >= 10 && receipt.issuedAt.length <= 40) {
    fields.issuedAt = receipt.issuedAt;
  }
  return fields;
}

export async function saveCloudSubscription(
  userId: string,
  userMeta: CloudUserMeta,
  plan: StoredVerifiedPlan
): Promise<boolean> {
  if (!db || !userId) return false;
  if (
    !plan.entitlementToken ||
    !isCompactJwtFormat(plan.entitlementToken) ||
    !isValidOrderReferenceFormat(plan.merchantReference) ||
    !plan.expiresAt ||
    plan.expiresAt.length < 10 ||
    plan.expiresAt.length > 40
  ) {
    return false;
  }

  const provider: 'montonio' | 'makecommerce' =
    plan.provider === 'makecommerce' ? 'makecommerce' : 'montonio';

  const userRef = doc(db, 'users', userId);
  const subRef = doc(db, 'users', userId, 'subscription', SUBSCRIPTION_DOC_ID);
  const subPath = `users/${userId}/subscription/${SUBSCRIPTION_DOC_ID}`;
  const receiptFields = buildOptionalReceiptFields(plan.receipt);

  try {
    const [userSnap, subSnap] = await Promise.all([getDoc(userRef), getDoc(subRef)]);
    const batch = writeBatch(db);

    if (!userSnap.exists()) {
      batch.set(userRef, buildUserProfileSeed(userId, userMeta));
    }

    if (subSnap.exists()) {
      batch.update(subRef, {
        planId: plan.planId,
        merchantReference: plan.merchantReference.trim(),
        entitlementToken: plan.entitlementToken.trim(),
        provider,
        expiresAt: plan.expiresAt,
        ...receiptFields,
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(subRef, {
        ownerId: userId,
        planId: plan.planId,
        merchantReference: plan.merchantReference.trim(),
        entitlementToken: plan.entitlementToken.trim(),
        provider,
        expiresAt: plan.expiresAt,
        ...receiptFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subPath);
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

export async function recordCloudClinicDiagnosis(
  userId: string,
  userMeta: CloudUserMeta,
  snapshot: PlantClinicQuotaSnapshot
): Promise<number | null> {
  if (!db || !userId) return null;
  const monthKey = isValidMonthKeyFormat(snapshot.monthKey)
    ? snapshot.monthKey
    : getCurrentUtcMonthKey();
  const usagePath = `users/${userId}/clinicUsage/${monthKey}`;
  const userRef = doc(db, 'users', userId);
  const usageRef = doc(db, 'users', userId, 'clinicUsage', monthKey);

  try {
    const [userSnap, usageSnap] = await Promise.all([getDoc(userRef), getDoc(usageRef)]);
    const batch = writeBatch(db);

    if (!userSnap.exists()) {
      batch.set(userRef, buildUserProfileSeed(userId, userMeta));
    }

    const planSnapshot: 'free' | 'pro' = snapshot.plan === 'pro' ? 'pro' : 'free';

    if (usageSnap.exists()) {
      const existingRaw = usageSnap.data().usedCount;
      const existingCount =
        typeof existingRaw === 'number' && Number.isInteger(existingRaw) ? existingRaw : 0;
      const nextCount = Math.min(
        MAX_MONTHLY_CLINIC_COUNT,
        Math.max(existingCount + 1, Math.round(snapshot.used))
      );

      // Strictly monotonic rule: only commit if count actually advances
      if (nextCount <= existingCount) {
        return existingCount;
      }

      batch.update(usageRef, {
        usedCount: nextCount,
        planSnapshot,
        updatedAt: serverTimestamp()
      });
      await batch.commit();
      return nextCount;
    }

    const initialCount = Math.max(1, Math.min(MAX_MONTHLY_CLINIC_COUNT, Math.round(snapshot.used || 1)));
    batch.set(usageRef, {
      ownerId: userId,
      monthKey,
      usedCount: initialCount,
      planSnapshot,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await batch.commit();
    return initialCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, usagePath);
  }
}
