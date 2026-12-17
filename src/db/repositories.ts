import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { DurableQuotaBackend } from '../server/firestoreQuotaBackend.ts';
import type { BillingOrderStore, StoredOrderRecord } from '../server/orderStore.ts';
import type {
  AffiliateCategory,
  AffiliateMedium,
  AffiliateStoreId
} from '../server/affiliateService.ts';
import { normalizeEstonianCounty, UNSPECIFIED_REGION } from '../logic/estonianRegions.ts';
import type {
  BillingAnalyticsSummary,
  CloudSqlHealthTelemetry,
  PaymentMethodMixMetric,
  RegionalSubscriberMetric
} from '../types/adminMetrics.ts';
import type { EstonianPaymentMethodId, PaidBillingPlanId, VerifiedOrderStatus } from '../types/billing.ts';
import { getSqlDb, getSqlPoolStats, isCloudSqlConfigured, type SqlDatabase } from './index.ts';
import { affiliateMetrics, aiQuotas, billingOrders, users, userSubscriptions } from './schema.ts';

export interface ActiveSqlSubscription {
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

function formatSafeSqlError(error: unknown): string {
  if (error instanceof Error) {
    const pgCode =
      'code' in error && typeof (error as { code?: unknown }).code === 'string'
        ? `[${(error as { code: string }).code}] `
        : '';
    return `${pgCode}${error.message.slice(0, 180)}`;
  }
  return 'unknown database error';
}

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`[KÜLV SQL] ${context}:`, formatSafeSqlError(error));
  return new Error('Database operation failed. Please try again later.');
}

export async function upsertSqlUser(
  uid: string,
  email: string = '',
  sqlDb: SqlDatabase = getSqlDb(),
  region?: string
) {
  const cleanUid = uid.trim();
  const cleanEmail = email.trim().slice(0, 254);
  const normalizedRegion = normalizeEstonianCounty(region);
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
        region: normalizedRegion ?? null,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          ...(cleanEmail ? { email: cleanEmail } : {}),
          ...(normalizedRegion ? { region: normalizedRegion } : {}),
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
  sqlDb: Pick<SqlDatabase, 'insert'>,
  region?: string
): Promise<void> {
  const cleanUid = uid.trim();
  if (!cleanUid) return;
  const normalizedRegion = normalizeEstonianCounty(region);
  const now = new Date();
  if (normalizedRegion) {
    await sqlDb
      .insert(users)
      .values({
        uid: cleanUid,
        email: '',
        region: normalizedRegion,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          region: normalizedRegion,
          updatedAt: now
        }
      });
    return;
  }
  await sqlDb
    .insert(users)
    .values({
      uid: cleanUid,
      email: '',
      region: null,
      updatedAt: now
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
    ...(row.region ? { region: row.region } : {}),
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
        const normalizedRegion = normalizeEstonianCounty(record.region);
        await sqlDb.transaction(async (tx) => {
          if (record.ownerUid) {
            await ensureSqlUserExists(record.ownerUid, tx, normalizedRegion ?? undefined);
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
              region: normalizedRegion ?? null,
              expiresAt: record.expiresAt ?? null,
              createdAt: record.createdAt,
              updatedAt: record.updatedAt
            })
            .onConflictDoUpdate({
              target: billingOrders.merchantReference,
              set: {
                // Never clear or reassign an already-bound owner_uid on subsequent upserts
                ownerUid: sql`COALESCE(${billingOrders.ownerUid}, ${record.ownerUid ?? null})`,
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
                referralCode: sql`COALESCE(${billingOrders.referralCode}, ${record.referralCode ?? null})`,
                ...(normalizedRegion ? { region: normalizedRegion } : {}),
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
        const normalizedRegion = normalizeEstonianCounty(record.region);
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

          await ensureSqlUserExists(cleanUid, tx, normalizedRegion ?? undefined);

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
              region: normalizedRegion ?? null,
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
                ...(normalizedRegion ? { region: normalizedRegion } : {}),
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
          ...(row.region ? { region: row.region } : {}),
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
        console.warn('[KÜLV SQL] Quota rollback failed:', formatSafeSqlError(error));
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
        console.warn('[KÜLV SQL] Affiliate click persistence failed:', formatSafeSqlError(error));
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

export interface BillingAnalyticsInputSubscription {
  planId: string;
  status: string;
  expiresAt: string;
  amountCents: number;
  netCents: number;
  paymentMethod?: string | null;
  region?: string | null;
  orderRegion?: string | null;
  userRegion?: string | null;
}

export interface BillingAnalyticsInputOrder {
  status: string;
  amountCents: number;
}

function toSafeInt(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function normalizeMrrCents(planId: string, amountCents: number): number {
  const safeAmount = Math.max(0, Math.round(amountCents));
  return planId === 'pro_annual' ? Math.round(safeAmount / 12) : safeAmount;
}

function normalizeArrCents(planId: string, amountCents: number): number {
  const safeAmount = Math.max(0, Math.round(amountCents));
  return planId === 'pro_annual' ? safeAmount : safeAmount * 12;
}

export function computeBillingAnalyticsFromRecords(input: {
  subscriptions: ReadonlyArray<BillingAnalyticsInputSubscription>;
  orders: ReadonlyArray<BillingAnalyticsInputOrder>;
  totalRegisteredUsers: number;
  nowMs?: number;
  dataSource?: 'cloud_sql' | 'memory_fallback';
}): BillingAnalyticsSummary {
  const nowIso = new Date(input.nowMs ?? Date.now()).toISOString();
  let activeSeasonPasses = 0;
  let activeMonthlyPasses = 0;
  let mrrCents = 0;
  let netMrrCents = 0;
  let arrCents = 0;

  const regionMap = new Map<string, RegionalSubscriberMetric>();
  const paymentMap = new Map<string, PaymentMethodMixMetric>();

  for (const sub of input.subscriptions) {
    if (sub.status !== 'active' || sub.expiresAt <= nowIso) {
      continue;
    }

    const isAnnual = sub.planId === 'pro_annual';
    if (isAnnual) {
      activeSeasonPasses += 1;
    } else {
      activeMonthlyPasses += 1;
    }

    const subMrr = normalizeMrrCents(sub.planId, sub.amountCents);
    const subNetMrr = normalizeMrrCents(sub.planId, sub.netCents);
    const subArr = normalizeArrCents(sub.planId, sub.amountCents);
    mrrCents += subMrr;
    netMrrCents += subNetMrr;
    arrCents += subArr;

    const resolvedRegion =
      normalizeEstonianCounty(sub.region) ??
      normalizeEstonianCounty(sub.orderRegion) ??
      normalizeEstonianCounty(sub.userRegion) ??
      UNSPECIFIED_REGION;

    const currentRegion = regionMap.get(resolvedRegion) ?? {
      region: resolvedRegion,
      activeSubscribers: 0,
      seasonPasses: 0,
      monthlyPasses: 0,
      mrrCents: 0
    };
    currentRegion.activeSubscribers += 1;
    if (isAnnual) {
      currentRegion.seasonPasses += 1;
    } else {
      currentRegion.monthlyPasses += 1;
    }
    currentRegion.mrrCents += subMrr;
    regionMap.set(resolvedRegion, currentRegion);

    const paymentKey = (sub.paymentMethod ?? '').trim() || 'unknown';
    const currentPayment = paymentMap.get(paymentKey) ?? {
      paymentMethod: paymentKey,
      subscribers: 0,
      mrrCents: 0
    };
    currentPayment.subscribers += 1;
    currentPayment.mrrCents += subMrr;
    paymentMap.set(paymentKey, currentPayment);
  }

  let paidOrdersCount = 0;
  let totalRevenueCents = 0;
  for (const order of input.orders) {
    if (order.status === 'paid') {
      paidOrdersCount += 1;
      totalRevenueCents += Math.max(0, Math.round(order.amountCents));
    }
  }

  const byRegion = [...regionMap.values()].sort(
    (a, b) =>
      b.activeSubscribers - a.activeSubscribers ||
      b.mrrCents - a.mrrCents ||
      a.region.localeCompare(b.region)
  );

  const byPaymentMethod = [...paymentMap.values()].sort(
    (a, b) =>
      b.subscribers - a.subscribers ||
      b.mrrCents - a.mrrCents ||
      a.paymentMethod.localeCompare(b.paymentMethod)
  );

  return {
    currency: 'EUR',
    vatRatePercent: 24,
    activeSeasonPasses,
    activeMonthlyPasses,
    totalActiveSubscribers: activeSeasonPasses + activeMonthlyPasses,
    mrrCents,
    netMrrCents,
    arrCents,
    paidOrdersCount,
    totalRevenueCents,
    totalRegisteredUsers: Math.max(0, Math.floor(input.totalRegisteredUsers)),
    byRegion,
    byPaymentMethod,
    dataSource: input.dataSource ?? 'cloud_sql'
  };
}

export async function queryBillingAnalytics(
  sqlDb: SqlDatabase = getSqlDb(),
  nowMs: number = Date.now()
): Promise<BillingAnalyticsSummary> {
  const nowIso = new Date(nowMs).toISOString();
  const activeFilter = and(
    eq(userSubscriptions.status, 'active'),
    gt(userSubscriptions.expiresAt, nowIso)
  );

  const resolvedRegionExpr = sql<string>`COALESCE(${userSubscriptions.region}, ${billingOrders.region}, ${users.region}, ${UNSPECIFIED_REGION})`;
  const paymentMethodExpr = sql<string>`COALESCE(NULLIF(${userSubscriptions.paymentMethod}, ''), 'unknown')`;

  try {
    const [totalsRows, regionalRows, paymentRows, ordersRows, usersRows] = await Promise.all([
      sqlDb
        .select({
          activeSeasonPasses: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_annual' THEN 1 ELSE 0 END), 0)`,
          activeMonthlyPasses: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_monthly' THEN 1 ELSE 0 END), 0)`,
          totalActiveSubscribers: sql<number>`COUNT(*)`,
          mrrCents: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_annual' THEN ROUND(${userSubscriptions.amountCents} / 12.0) ELSE ${userSubscriptions.amountCents} END), 0)`,
          netMrrCents: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_annual' THEN ROUND(${userSubscriptions.netCents} / 12.0) ELSE ${userSubscriptions.netCents} END), 0)`,
          arrCents: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_annual' THEN ${userSubscriptions.amountCents} ELSE ${userSubscriptions.amountCents} * 12 END), 0)`
        })
        .from(userSubscriptions)
        .where(activeFilter),

      sqlDb
        .select({
          region: resolvedRegionExpr,
          activeSubscribers: sql<number>`COUNT(*)`,
          seasonPasses: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_annual' THEN 1 ELSE 0 END), 0)`,
          monthlyPasses: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_monthly' THEN 1 ELSE 0 END), 0)`,
          mrrCents: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_annual' THEN ROUND(${userSubscriptions.amountCents} / 12.0) ELSE ${userSubscriptions.amountCents} END), 0)`
        })
        .from(userSubscriptions)
        .leftJoin(
          billingOrders,
          eq(userSubscriptions.merchantReference, billingOrders.merchantReference)
        )
        .leftJoin(users, eq(userSubscriptions.uid, users.uid))
        .where(activeFilter)
        .groupBy(resolvedRegionExpr),

      sqlDb
        .select({
          paymentMethod: paymentMethodExpr,
          subscribers: sql<number>`COUNT(*)`,
          mrrCents: sql<number>`COALESCE(SUM(CASE WHEN ${userSubscriptions.planId} = 'pro_annual' THEN ROUND(${userSubscriptions.amountCents} / 12.0) ELSE ${userSubscriptions.amountCents} END), 0)`
        })
        .from(userSubscriptions)
        .where(activeFilter)
        .groupBy(paymentMethodExpr),

      sqlDb
        .select({
          paidOrdersCount: sql<number>`COUNT(*)`,
          totalRevenueCents: sql<number>`COALESCE(SUM(${billingOrders.amountCents}), 0)`
        })
        .from(billingOrders)
        .where(eq(billingOrders.status, 'paid')),

      sqlDb
        .select({
          totalRegisteredUsers: sql<number>`COUNT(*)`
        })
        .from(users)
    ]);

    const totals = totalsRows[0];
    const orders = ordersRows[0];
    const userCount = usersRows[0];

    const byRegion: RegionalSubscriberMetric[] = regionalRows
      .map((row) => ({
        region: row.region || UNSPECIFIED_REGION,
        activeSubscribers: toSafeInt(row.activeSubscribers),
        seasonPasses: toSafeInt(row.seasonPasses),
        monthlyPasses: toSafeInt(row.monthlyPasses),
        mrrCents: toSafeInt(row.mrrCents)
      }))
      .sort(
        (a, b) =>
          b.activeSubscribers - a.activeSubscribers ||
          b.mrrCents - a.mrrCents ||
          a.region.localeCompare(b.region)
      );

    const byPaymentMethod: PaymentMethodMixMetric[] = paymentRows
      .map((row) => ({
        paymentMethod: row.paymentMethod || 'unknown',
        subscribers: toSafeInt(row.subscribers),
        mrrCents: toSafeInt(row.mrrCents)
      }))
      .sort(
        (a, b) =>
          b.subscribers - a.subscribers ||
          b.mrrCents - a.mrrCents ||
          a.paymentMethod.localeCompare(b.paymentMethod)
      );

    return {
      currency: 'EUR',
      vatRatePercent: 24,
      activeSeasonPasses: toSafeInt(totals?.activeSeasonPasses),
      activeMonthlyPasses: toSafeInt(totals?.activeMonthlyPasses),
      totalActiveSubscribers: toSafeInt(totals?.totalActiveSubscribers),
      mrrCents: toSafeInt(totals?.mrrCents),
      netMrrCents: toSafeInt(totals?.netMrrCents),
      arrCents: toSafeInt(totals?.arrCents),
      paidOrdersCount: toSafeInt(orders?.paidOrdersCount),
      totalRevenueCents: toSafeInt(orders?.totalRevenueCents),
      totalRegisteredUsers: toSafeInt(userCount?.totalRegisteredUsers),
      byRegion,
      byPaymentMethod,
      dataSource: 'cloud_sql'
    };
  } catch (error) {
    throw sanitizeDbError('Billing analytics query failed', error);
  }
}

export async function probeCloudSqlHealth(
  sqlDb: SqlDatabase = getSqlDb()
): Promise<CloudSqlHealthTelemetry> {
  const checkedAt = new Date().toISOString();
  if (!isCloudSqlConfigured()) {
    return {
      configured: false,
      status: 'unconfigured',
      latencyMs: null,
      checkedAt,
      pool: getSqlPoolStats()
    };
  }

  const startedAt = performance.now();
  try {
    await sqlDb.execute(sql`SELECT 1 AS ok`);
    const latencyMs = Number((performance.now() - startedAt).toFixed(1));
    return {
      configured: true,
      status: 'healthy',
      latencyMs,
      checkedAt,
      pool: getSqlPoolStats()
    };
  } catch (error) {
    console.warn('[KÜLV SQL] On-demand health check failed:', error instanceof Error ? error.message : 'unknown');
    return {
      configured: true,
      status: 'degraded',
      latencyMs: null,
      checkedAt,
      pool: getSqlPoolStats()
    };
  }
}

