import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { DurableQuotaBackend } from '../server/firestoreQuotaBackend.ts';
import type { BillingOrderStore, StoredOrderRecord } from '../server/orderStore.ts';
import type {
  AffiliateCategory,
  AffiliateMedium,
  AffiliateStoreId
} from '../server/affiliateService.ts';
import type { EstonianPaymentMethodId, PaidBillingPlanId, VerifiedOrderStatus } from '../types/billing.ts';
import { getSqlDb, type SqlDatabase } from './index.ts';
import { affiliateMetrics, aiQuotas, billingOrders, users, userSubscriptions } from './schema.ts';

export interface ActiveSqlSubscription {
  ownerId: string;
  planId: PaidBillingPlanId;
  merchantReference: string;
  entitlementToken: string;
  provider: 'montonio' | 'makecommerce';
  expiresAt: string;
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

export interface SqlAffiliateMetricsStore {
  recordClick: (
    storeId: AffiliateStoreId,
    category: AffiliateCategory,
    medium: AffiliateMedium
  ) => Promise<void>;
  getAggregatedMetrics: (fallbackSinceIso: string) => Promise<{
    since: string;
    totalClicks: number;
    byStore: Record<AffiliateStoreId, number>;
    byCategory: Record<AffiliateCategory, number>;
    byMedium: Record<AffiliateMedium, number>;
  }>;
}

const VALID_STORES: ReadonlyArray<AffiliateStoreId> = [
  'seemnemaailm',
  'hansaplant',
  'gardest',
  'bauhof',
  'krauta'
];
const VALID_CATEGORIES: ReadonlyArray<AffiliateCategory> = ['seeds', 'materials', 'remedies'];
const VALID_MEDIUMS: ReadonlyArray<AffiliateMedium> = [
  'plant_detail',
  'shopping_list',
  'landing',
  'yard_bom',
  'plant_clinic'
];

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`[KÜLV SQL] ${context}:`, error);
  return new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function upsertSqlUser(
  uid: string,
  email: string = '',
  sqlDb: SqlDatabase = getSqlDb()
) {
  const cleanUid = uid.trim();
  const cleanEmail = email.trim().slice(0, 254);
  if (!cleanUid) {
    throw new Error('User identifier is required.');
  }
  try {
    const now = new Date();
    const result = await sqlDb
      .insert(users)
      .values({
        uid: cleanUid,
        email: cleanEmail,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          ...(cleanEmail ? { email: cleanEmail } : {}),
          updatedAt: now
        }
      })
      .returning();
    return result[0] ?? null;
  } catch (error) {
    throw sanitizeDbError('User upsert failed', error);
  }
}

async function ensureSqlUserExists(
  uid: string,
  sqlDb: Pick<SqlDatabase, 'insert'>
): Promise<void> {
  const cleanUid = uid.trim();
  if (!cleanUid) return;
  await sqlDb
    .insert(users)
    .values({
      uid: cleanUid,
      email: '',
      updatedAt: new Date()
    })
    .onConflictDoNothing({ target: users.uid });
}

function mapOrderRowToRecord(row: typeof billingOrders.$inferSelect): StoredOrderRecord {
  return {
    merchantReference: row.merchantReference,
    planId: row.planId as PaidBillingPlanId,
    paymentMethod: row.paymentMethod as EstonianPaymentMethodId,
    amountCents: row.amountCents,
    originalCents: row.originalCents,
    discountCents: row.discountCents,
    netCents: row.netCents,
    vatCents: row.vatCents,
    vatRatePercent: row.vatRatePercent,
    currency: 'EUR',
    provider: row.provider as 'montonio' | 'makecommerce',
    status: row.status as VerifiedOrderStatus,
    ...(row.ownerUid ? { ownerUid: row.ownerUid } : {}),
    ...(row.referralCode ? { referralCode: row.referralCode } : {}),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...(row.expiresAt ? { expiresAt: row.expiresAt } : {})
  };
}

export function createSqlOrderStore(
  sqlDb: SqlDatabase = getSqlDb()
): BillingOrderStore & {
  getUserSubscription: (uid: string) => Promise<ActiveSqlSubscription | null>;
} {
  return {
    isDurable: true,
    get: async (merchantReference) => {
      try {
        const rows = await sqlDb
          .select()
          .from(billingOrders)
          .where(eq(billingOrders.merchantReference, merchantReference))
          .limit(1);
        const row = rows[0];
        return row ? mapOrderRowToRecord(row) : null;
      } catch (error) {
        throw sanitizeDbError('Order lookup failed', error);
      }
    },
    set: async (record) => {
      try {
        await sqlDb.transaction(async (tx) => {
          if (record.ownerUid) {
            await ensureSqlUserExists(record.ownerUid, tx);
          }
          await tx
            .insert(billingOrders)
            .values({
              merchantReference: record.merchantReference,
              ownerUid: record.ownerUid ?? null,
              planId: record.planId,
              paymentMethod: record.paymentMethod,
              amountCents: record.amountCents,
              originalCents: record.originalCents,
              discountCents: record.discountCents,
              netCents: record.netCents,
              vatCents: record.vatCents,
              vatRatePercent: record.vatRatePercent,
              currency: record.currency,
              provider: record.provider,
              status: record.status,
              referralCode: record.referralCode ?? null,
              expiresAt: record.expiresAt ?? null,
              createdAt: record.createdAt,
              updatedAt: record.updatedAt
            })
            .onConflictDoUpdate({
              target: billingOrders.merchantReference,
              set: {
                ownerUid: record.ownerUid ?? null,
                planId: record.planId,
                paymentMethod: record.paymentMethod,
                amountCents: record.amountCents,
                originalCents: record.originalCents,
                discountCents: record.discountCents,
                netCents: record.netCents,
                vatCents: record.vatCents,
                vatRatePercent: record.vatRatePercent,
                provider: record.provider,
                status: record.status,
                referralCode: record.referralCode ?? null,
                expiresAt: record.expiresAt ?? null,
                updatedAt: record.updatedAt
              }
            });
        });
      } catch (error) {
        throw sanitizeDbError('Order persistence failed', error);
      }
    },
    syncUserSubscription: async (uid, record, entitlementToken) => {
      const cleanUid = uid.trim();
      if (!cleanUid) return;
      try {
        await sqlDb.transaction(async (tx) => {
          if (record.status === 'voided') {
            await tx
              .delete(userSubscriptions)
              .where(
                and(
                  eq(userSubscriptions.uid, cleanUid),
                  eq(userSubscriptions.merchantReference, record.merchantReference)
                )
              );
            return;
          }

          if (record.status !== 'paid' || !entitlementToken || !record.expiresAt) {
            return;
          }

          await ensureSqlUserExists(cleanUid, tx);

          const now = new Date();
          await tx
            .insert(userSubscriptions)
            .values({
              uid: cleanUid,
              planId: record.planId,
              merchantReference: record.merchantReference,
              entitlementToken,
              provider: record.provider,
              status: 'active',
              expiresAt: record.expiresAt,
              amountCents: record.amountCents,
              originalCents: record.originalCents,
              discountCents: record.discountCents,
              netCents: record.netCents,
              vatCents: record.vatCents,
              vatRatePercent: record.vatRatePercent,
              paymentMethod: record.paymentMethod,
              referralCode: record.referralCode ?? null,
              issuedAt: record.updatedAt,
              updatedAt: now
            })
            .onConflictDoUpdate({
              target: userSubscriptions.uid,
              set: {
                planId: record.planId,
                merchantReference: record.merchantReference,
                entitlementToken,
                provider: record.provider,
                status: 'active',
                expiresAt: record.expiresAt,
                amountCents: record.amountCents,
                originalCents: record.originalCents,
                discountCents: record.discountCents,
                netCents: record.netCents,
                vatCents: record.vatCents,
                vatRatePercent: record.vatRatePercent,
                paymentMethod: record.paymentMethod,
                referralCode: record.referralCode ?? null,
                issuedAt: record.updatedAt,
                updatedAt: now
              }
            });
        });
      } catch (error) {
        throw sanitizeDbError('Subscription sync failed', error);
      }
    },
    getUserSubscription: async (uid) => {
      const cleanUid = uid.trim();
      if (!cleanUid) return null;
      try {
        const rows = await sqlDb
          .select()
          .from(userSubscriptions)
          .where(and(eq(userSubscriptions.uid, cleanUid), eq(userSubscriptions.status, 'active')))
          .limit(1);
        const row = rows[0];
        if (!row) return null;
        return {
          ownerId: row.uid,
          planId: row.planId as PaidBillingPlanId,
          merchantReference: row.merchantReference,
          entitlementToken: row.entitlementToken,
          provider: row.provider as 'montonio' | 'makecommerce',
          expiresAt: row.expiresAt,
          receipt: {
            amountCents: row.amountCents,
            ...(row.originalCents !== null ? { originalCents: row.originalCents } : {}),
            ...(row.discountCents !== null ? { discountCents: row.discountCents } : {}),
            netCents: row.netCents,
            vatCents: row.vatCents,
            vatRatePercent: row.vatRatePercent,
            ...(row.paymentMethod
              ? { paymentMethod: row.paymentMethod as EstonianPaymentMethodId }
              : {}),
            ...(row.referralCode ? { referralCode: row.referralCode } : {}),
            issuedAt: row.issuedAt
          }
        };
      } catch (error) {
        throw sanitizeDbError('Subscription lookup failed', error);
      }
    }
  };
}

export function createSqlQuotaBackend(
  namespace: 'clinic' | 'advisor',
  sqlDb: SqlDatabase = getSqlDb()
): DurableQuotaBackend {
  return {
    isDurable: true,
    peek: async (bucketKey) => {
      try {
        const rows = await sqlDb
          .select({ used: aiQuotas.used })
          .from(aiQuotas)
          .where(and(eq(aiQuotas.namespace, namespace), eq(aiQuotas.bucketKey, bucketKey)))
          .limit(1);
        const used = rows[0]?.used ?? 0;
        return Number.isFinite(used) && used > 0 ? Math.floor(used) : 0;
      } catch (error) {
        throw sanitizeDbError('Quota peek failed', error);
      }
    },
    tryReserveAndIncrement: async (bucketKey, limit) => {
      const safeLimit = Math.max(0, Math.floor(limit));
      try {
        return await sqlDb.transaction(async (tx) => {
          const now = new Date();
          await tx
            .insert(aiQuotas)
            .values({
              namespace,
              bucketKey,
              used: 0,
              updatedAt: now
            })
            .onConflictDoNothing({ target: [aiQuotas.namespace, aiQuotas.bucketKey] });

          const updated = await tx
            .update(aiQuotas)
            .set({
              used: sql`${aiQuotas.used} + 1`,
              updatedAt: now
            })
            .where(
              and(
                eq(aiQuotas.namespace, namespace),
                eq(aiQuotas.bucketKey, bucketKey),
                lt(aiQuotas.used, safeLimit)
              )
            )
            .returning({ used: aiQuotas.used });

          if (updated[0]) {
            return { allowed: true, used: updated[0].used };
          }

          const currentRows = await tx
            .select({ used: aiQuotas.used })
            .from(aiQuotas)
            .where(and(eq(aiQuotas.namespace, namespace), eq(aiQuotas.bucketKey, bucketKey)))
            .limit(1);

          return {
            allowed: false,
            used: Math.min(safeLimit, currentRows[0]?.used ?? safeLimit)
          };
        });
      } catch (error) {
        throw sanitizeDbError('Quota reservation failed', error);
      }
    },
    rollback: async (bucketKey) => {
      try {
        await sqlDb
          .update(aiQuotas)
          .set({
            used: sql`GREATEST(${aiQuotas.used} - 1, 0)`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(aiQuotas.namespace, namespace),
              eq(aiQuotas.bucketKey, bucketKey),
              gt(aiQuotas.used, 0)
            )
          );
      } catch (error) {
        console.warn('[KÜLV SQL] Quota rollback failed:', error);
      }
    }
  };
}

export function createSqlAffiliateMetricsStore(
  sqlDb: SqlDatabase = getSqlDb()
): SqlAffiliateMetricsStore {
  return {
    recordClick: async (storeId, category, medium) => {
      try {
        const now = new Date();
        await sqlDb
          .insert(affiliateMetrics)
          .values({
            storeId,
            category,
            medium,
            clickCount: 1,
            firstClickAt: now,
            updatedAt: now
          })
          .onConflictDoUpdate({
            target: [affiliateMetrics.storeId, affiliateMetrics.category, affiliateMetrics.medium],
            set: {
              clickCount: sql`${affiliateMetrics.clickCount} + 1`,
              updatedAt: now
            }
          });
      } catch (error) {
        console.warn('[KÜLV SQL] Affiliate click persistence failed:', error);
      }
    },
    getAggregatedMetrics: async (fallbackSinceIso) => {
      try {
        const rows = await sqlDb.select().from(affiliateMetrics);
        const byStore: Record<AffiliateStoreId, number> = {
          seemnemaailm: 0,
          hansaplant: 0,
          gardest: 0,
          bauhof: 0,
          krauta: 0
        };
        const byCategory: Record<AffiliateCategory, number> = {
          seeds: 0,
          materials: 0,
          remedies: 0
        };
        const byMedium: Record<AffiliateMedium, number> = {
          plant_detail: 0,
          shopping_list: 0,
          landing: 0,
          yard_bom: 0,
          plant_clinic: 0
        };

        let totalClicks = 0;
        let earliestMs = Number.POSITIVE_INFINITY;

        for (const row of rows) {
          const count = Math.max(0, Math.floor(row.clickCount));
          totalClicks += count;
          if (VALID_STORES.includes(row.storeId as AffiliateStoreId)) {
            byStore[row.storeId as AffiliateStoreId] += count;
          }
          if (VALID_CATEGORIES.includes(row.category as AffiliateCategory)) {
            byCategory[row.category as AffiliateCategory] += count;
          }
          if (VALID_MEDIUMS.includes(row.medium as AffiliateMedium)) {
            byMedium[row.medium as AffiliateMedium] += count;
          }
          const firstMs = row.firstClickAt instanceof Date ? row.firstClickAt.getTime() : Date.parse(String(row.firstClickAt));
          if (Number.isFinite(firstMs) && firstMs < earliestMs) {
            earliestMs = firstMs;
          }
        }

        return {
          since: Number.isFinite(earliestMs) ? new Date(earliestMs).toISOString() : fallbackSinceIso,
          totalClicks,
          byStore,
          byCategory,
          byMedium
        };
      } catch (error) {
        throw sanitizeDbError('Affiliate metrics query failed', error);
      }
    }
  };
}
