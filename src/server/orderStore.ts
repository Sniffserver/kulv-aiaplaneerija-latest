import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { EstonianPaymentMethodId, PaidBillingPlanId, VerifiedOrderStatus } from '../types/billing.ts';

export interface StoredOrderRecord {
  merchantReference: string;
  planId: PaidBillingPlanId;
  paymentMethod: EstonianPaymentMethodId;
  amountCents: number;
  originalCents: number;
  discountCents: number;
  netCents: number;
  vatCents: number;
  vatRatePercent: number;
  currency: 'EUR';
  provider: 'montonio' | 'makecommerce';
  status: VerifiedOrderStatus;
  ownerUid?: string;
  referralCode?: string;
  region?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

export interface StoredSubscriptionRecord {
  ownerId: string;
  planId: PaidBillingPlanId;
  merchantReference: string;
  entitlementToken: string;
  provider: 'montonio' | 'makecommerce';
  expiresAt: string;
  region?: string;
  receipt?: {
    amountCents: number;
    originalCents?: number;
    discountCents?: number;
    netCents: number;
    vatCents: number;
    vatRatePercent: number;
    paymentMethod?: EstonianPaymentMethodId;
    referralCode?: string;
    issuedAt: string;
  };
}

export interface BillingOrderStore {
  isDurable: boolean;
  get: (merchantReference: string) => Promise<StoredOrderRecord | null>;
  getSync?: (merchantReference: string) => StoredOrderRecord | null;
  set: (record: StoredOrderRecord) => Promise<void>;
  setSync?: (record: StoredOrderRecord) => void;
  syncUserSubscription?: (
    uid: string,
    record: StoredOrderRecord,
    entitlementToken?: string
  ) => Promise<void>;
  getUserSubscription?: (uid: string) => Promise<StoredSubscriptionRecord | null>;
}

export function createInMemoryOrderStore(maxOrders: number = 2_000): BillingOrderStore {
  const orders = new Map<string, StoredOrderRecord>();

  const setSync = (record: StoredOrderRecord) => {
    if (orders.size >= maxOrders && !orders.has(record.merchantReference)) {
      const oldestKey = orders.keys().next().value;
      if (oldestKey) orders.delete(oldestKey);
    }
    orders.set(record.merchantReference, record);
  };

  const getSync = (merchantReference: string): StoredOrderRecord | null => {
    return orders.get(merchantReference) ?? null;
  };

  return {
    isDurable: false,
    getSync,
    setSync,
    get: async (merchantReference) => getSync(merchantReference),
    set: async (record) => {
      setSync(record);
    }
  };
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Durable Firestore-backed order store + server-authoritative subscription writer.
 * Orders live in server-only `billingOrders/{merchantReference}` (denied to clients by firestore.rules).
 */
export function createFirestoreOrderStore(db: Firestore): BillingOrderStore {
  const ordersCollection = db.collection('billingOrders');

  return {
    isDurable: true,
    get: async (merchantReference) => {
      const snap = await ordersCollection.doc(merchantReference).get();
      if (!snap.exists) return null;
      return snap.data() as StoredOrderRecord;
    },
    set: async (record) => {
      await ordersCollection.doc(record.merchantReference).set(stripUndefined({ ...record }));
    },
    syncUserSubscription: async (uid, record, entitlementToken) => {
      if (!uid) return;
      const userRef = db.collection('users').doc(uid);
      const subRef = userRef.collection('subscription').doc('active');

      if (record.status === 'voided') {
        await db.runTransaction(async (tx) => {
          const subSnap = await tx.get(subRef);
          if (subSnap.exists && subSnap.data()?.merchantReference === record.merchantReference) {
            tx.delete(subRef);
          }
        });
        return;
      }

      if (record.status !== 'paid' || !entitlementToken || !record.expiresAt) {
        return;
      }

      const batch = db.batch();
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        batch.set(userRef, {
          ownerId: uid,
          schemaVersion: 1,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
      }

      const subSnap = await subRef.get();
      const payload = stripUndefined({
        ownerId: uid,
        planId: record.planId,
        merchantReference: record.merchantReference,
        entitlementToken,
        provider: record.provider,
        expiresAt: record.expiresAt,
        amountCents: record.amountCents,
        originalCents: record.originalCents,
        discountCents: record.discountCents,
        netCents: record.netCents,
        vatCents: record.vatCents,
        vatRatePercent: record.vatRatePercent,
        paymentMethod: record.paymentMethod,
        referralCode: record.referralCode,
        issuedAt: record.updatedAt,
        updatedAt: FieldValue.serverTimestamp()
      });

      if (subSnap.exists) {
        batch.update(subRef, payload);
      } else {
        batch.set(subRef, {
          ...payload,
          createdAt: FieldValue.serverTimestamp()
        });
      }

      await batch.commit();
    }
  };
}
