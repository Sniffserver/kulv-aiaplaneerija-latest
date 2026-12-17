// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { isCloudSqlConfigured } from '../../db/index.ts';
import { createAffiliateService, type DurableAffiliateMetricsStore } from '../affiliateService.ts';
import { createBillingService, signHs256Jwt } from '../billingService.ts';
import type { ServerAuthVerifier, VerifiedFirebaseUser } from '../firebaseAdmin.ts';
import type { BillingOrderStore, StoredOrderRecord, StoredSubscriptionRecord } from '../orderStore.ts';

const ALICE: VerifiedFirebaseUser = {
  uid: 'alice-sql-uid-1',
  email: 'alice@kulv.ee',
  emailVerified: true,
  isAdmin: false
};

const ADMIN: VerifiedFirebaseUser = {
  uid: 'admin-sql-uid-9',
  email: 'admin@kulv.ee',
  emailVerified: true,
  isAdmin: true
};

const ALICE_TOKEN = 'alice-sql-firebase-id-token-001';
const ADMIN_TOKEN = 'admin-sql-firebase-id-token-009';

function createMockAuthVerifier(): ServerAuthVerifier {
  const map: Record<string, VerifiedFirebaseUser> = {
    [ALICE_TOKEN]: ALICE,
    [ADMIN_TOKEN]: ADMIN
  };
  return {
    isConfigured: () => true,
    verifyIdToken: async (token: string) => map[token] ?? null
  };
}

describe('Cloud SQL PostgreSQL Integration Layer', () => {
  it('checks discrete SQL_* variables in isCloudSqlConfigured and stays disabled in Vitest', () => {
    expect(isCloudSqlConfigured({ SQL_HOST: '/app/cloudsql/p:r:i', SQL_USER: 'u', SQL_PASSWORD: 'p', SQL_DB_NAME: 'd' })).toBe(
      true
    );
    expect(isCloudSqlConfigured({ SQL_HOST: '/app/cloudsql/p:r:i', SQL_USER: 'u', SQL_DB_NAME: 'd' })).toBe(
      false
    );
    expect(
      isCloudSqlConfigured({
        VITEST: 'true',
        SQL_HOST: '/app/cloudsql/p:r:i',
        SQL_USER: 'u',
        SQL_PASSWORD: 'p',
        SQL_DB_NAME: 'd'
      })
    ).toBe(false);
  });

  it('serves authenticated GET /api/billing/subscription from durable order/subscription store and enforces auth', async () => {
    const orders = new Map<string, StoredOrderRecord>();
    const subscriptions = new Map<string, StoredSubscriptionRecord>();

    const durableOrderStore: BillingOrderStore = {
      isDurable: true,
      get: async (ref) => orders.get(ref) ?? null,
      set: async (record) => {
        orders.set(record.merchantReference, record);
      },
      syncUserSubscription: async (uid, record, entitlementToken) => {
        if (record.status === 'paid' && entitlementToken && record.expiresAt) {
          subscriptions.set(uid, {
            ownerId: uid,
            planId: record.planId,
            merchantReference: record.merchantReference,
            entitlementToken,
            provider: record.provider,
            expiresAt: record.expiresAt,
            receipt: {
              amountCents: record.amountCents,
              originalCents: record.originalCents,
              discountCents: record.discountCents,
              netCents: record.netCents,
              vatCents: record.vatCents,
              vatRatePercent: record.vatRatePercent,
              paymentMethod: record.paymentMethod,
              referralCode: record.referralCode,
              issuedAt: record.updatedAt
            }
          });
        }
      },
      getUserSubscription: async (uid) => subscriptions.get(uid) ?? null
    };

    const billingEnv = {
      KULV_ENTITLEMENT_SECRET: 'sql-test-entitlement-secret-0123456789abcdef',
      MONTONIO_ACCESS_KEY: 'montonio-ak',
      MONTONIO_SECRET_KEY: 'montonio-sk-0123456789abcdef',
      MONTONIO_SANDBOX: 'true',
      APP_URL: 'https://kulv.ee'
    };
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({ paymentUrl: 'https://sandbox-payments.montonio.com/pay/sql-1' })
    })) as unknown as typeof fetch;

    const billingService = createBillingService({
      env: billingEnv,
      orderStore: durableOrderStore,
      fetchImpl: mockFetch
    });

    const app = createApp({
      billingService,
      orderStore: durableOrderStore,
      authVerifier: createMockAuthVerifier()
    });

    // Unauthenticated request rejected with 401
    const unauth = await request(app).get('/api/billing/subscription');
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe('AUTH_REQUIRED');

    // No subscription yet -> returns null
    const emptySub = await request(app)
      .get('/api/billing/subscription')
      .set('Authorization', `Bearer ${ALICE_TOKEN}`);
    expect(emptySub.status).toBe(200);
    expect(emptySub.body.subscription).toBeNull();

    // Checkout + Montonio webhook settles order and writes active subscription
    const checkout = await billingService.initiateCheckout(
      {
        planId: 'pro_annual',
        paymentMethod: 'swedbank',
        customerEmail: 'alice@kulv.ee',
        acceptedTerms: true,
        acceptedWithdrawalWaiver: true,
        language: 'et'
      },
      'kulv.ee',
      { ownerUid: ALICE.uid }
    );

    const webhookJwt = signHs256Jwt(
      {
        merchantReference: checkout.merchantReference,
        paymentStatus: 'PAID',
        grandTotal: 29.0,
        currency: 'EUR'
      },
      billingEnv.MONTONIO_SECRET_KEY
    );
    const webhookRes = await request(app).post('/api/webhooks/montonio').send({ orderToken: webhookJwt });
    expect(webhookRes.status).toBe(200);

    // Authenticated GET /api/billing/subscription now returns Alice's verified active subscription
    const activeSub = await request(app)
      .get('/api/billing/subscription')
      .set('Authorization', `Bearer ${ALICE_TOKEN}`);
    expect(activeSub.status).toBe(200);
    expect(activeSub.body.subscription?.planId).toBe('pro_annual');
    expect(activeSub.body.subscription?.merchantReference).toBe(checkout.merchantReference);
    expect(activeSub.body.subscription?.entitlementToken).toBeTruthy();
  });

  it('persists anonymized affiliate clicks to durable store and aggregates metrics asynchronously', async () => {
    const recorded: Array<{ storeId: string; category: string; medium: string }> = [];
    const durableStore: DurableAffiliateMetricsStore = {
      recordClick: async (storeId, category, medium) => {
        recorded.push({ storeId, category, medium });
      },
      getAggregatedMetrics: async (fallbackSinceIso) => ({
        since: fallbackSinceIso,
        totalClicks: recorded.length,
        byStore: {
          seemnemaailm: recorded.filter((r) => r.storeId === 'seemnemaailm').length,
          hansaplant: 0,
          gardest: 0,
          bauhof: 0,
          krauta: 0
        },
        byCategory: {
          seeds: recorded.filter((r) => r.category === 'seeds').length,
          materials: 0,
          remedies: 0
        },
        byMedium: {
          plant_detail: recorded.filter((r) => r.medium === 'plant_detail').length,
          shopping_list: 0,
          landing: 0,
          yard_bom: 0,
          plant_clinic: 0
        }
      })
    };

    const affiliateService = createAffiliateService({ durableStore });
    const app = createApp({
      billingService: createBillingService({ env: {} }),
      affiliateService,
      authVerifier: createMockAuthVerifier()
    });

    const redirectRes = await request(app).get(
      '/go/store/seemnemaailm?q=tomat&category=seeds&medium=plant_detail'
    );
    expect(redirectRes.status).toBe(302);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toEqual({
      storeId: 'seemnemaailm',
      category: 'seeds',
      medium: 'plant_detail'
    });

    const metricsRes = await request(app)
      .get('/api/affiliate/metrics')
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.body.totalClicks).toBe(1);
    expect(metricsRes.body.byStore.seemnemaailm).toBe(1);
  });
});
