// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { computeMakeCommerceMac, createBillingService, signHs256Jwt } from '../billingService.ts';
import {
  getFirebaseAdminServices,
  parseServiceAccountJson,
  type ServerAuthVerifier,
  type VerifiedFirebaseUser
} from '../firebaseAdmin.ts';
import type { BillingOrderStore, StoredOrderRecord } from '../orderStore.ts';
import type { DurableQuotaBackend } from '../firestoreQuotaBackend.ts';
import { createPlantClinicQuotaStore } from '../plantClinicQuota.ts';

function createMockAuthVerifier(usersByToken: Record<string, VerifiedFirebaseUser>): ServerAuthVerifier {
  return {
    isConfigured: () => true,
    verifyIdToken: async (token: string) => usersByToken[token] ?? null
  };
}

function createSharedDurableOrderStore(): {
  store: BillingOrderStore;
  synced: Array<{ uid: string; merchantReference: string; entitlementToken?: string }>;
} {
  const map = new Map<string, StoredOrderRecord>();
  const synced: Array<{ uid: string; merchantReference: string; entitlementToken?: string }> = [];
  return {
    synced,
    store: {
      isDurable: true,
      get: async (ref) => map.get(ref) ?? null,
      set: async (record) => {
        map.set(record.merchantReference, record);
      },
      syncUserSubscription: async (uid, record, entitlementToken) => {
        synced.push({ uid, merchantReference: record.merchantReference, entitlementToken });
      }
    }
  };
}

function createSharedDurableQuotaBackend(): DurableQuotaBackend {
  const counts = new Map<string, number>();
  return {
    isDurable: true,
    peek: async (bucketKey) => counts.get(bucketKey) ?? 0,
    tryReserveAndIncrement: async (bucketKey, limit) => {
      const current = counts.get(bucketKey) ?? 0;
      if (current >= limit) {
        return { allowed: false, used: current };
      }
      const next = current + 1;
      counts.set(bucketKey, next);
      return { allowed: true, used: next };
    },
    rollback: async (bucketKey) => {
      const current = counts.get(bucketKey) ?? 0;
      if (current > 0) {
        counts.set(bucketKey, current - 1);
      }
    }
  };
}

const ALICE: VerifiedFirebaseUser = {
  uid: 'alice-uid-123',
  email: 'alice@example.com',
  emailVerified: true,
  isAdmin: false
};

const BOB: VerifiedFirebaseUser = {
  uid: 'bob-uid-456',
  email: 'bob@example.com',
  emailVerified: true,
  isAdmin: false
};

const ADMIN: VerifiedFirebaseUser = {
  uid: 'admin-uid-999',
  email: 'admin@kulv.ee',
  emailVerified: true,
  isAdmin: true
};

const ALICE_TOKEN = 'alice-firebase-id-token-001';
const BOB_TOKEN = 'bob-firebase-id-token-002';
const ADMIN_TOKEN = 'admin-firebase-id-token-003';

describe('Phase 5: Server-Side Firebase Auth, UID-Bound Entitlements & Durable Persistence', () => {
  it('rejects invalid Bearer tokens with 401 INVALID_AUTH_TOKEN and enforces REQUIRE_FIREBASE_AUTH=true', async () => {
    const prevRequireAuth = process.env.REQUIRE_FIREBASE_AUTH;
    process.env.REQUIRE_FIREBASE_AUTH = 'true';
    try {
      const authVerifier = createMockAuthVerifier({
        [ALICE_TOKEN]: ALICE
      });
      const billingService = createBillingService({ env: {} });
      const app = createApp({
        billingService,
        authVerifier
      });

      // Missing token when REQUIRE_FIREBASE_AUTH=true
      const unauthQuota = await request(app).get('/api/diagnose-plant/quota');
      expect(unauthQuota.status).toBe(401);
      expect(unauthQuota.body.code).toBe('AUTH_REQUIRED');

      const unauthCheckout = await request(app).post('/api/billing/checkout').send({
        planId: 'pro_annual',
        paymentMethod: 'swedbank',
        customerEmail: 'alice@example.com',
        acceptedTerms: true,
        acceptedWithdrawalWaiver: true,
        language: 'et'
      });
      expect(unauthCheckout.status).toBe(401);
      expect(unauthCheckout.body.code).toBe('AUTH_REQUIRED');

      // Invalid Bearer token
      const invalidToken = await request(app)
        .get('/api/diagnose-plant/quota')
        .set('Authorization', 'Bearer forged-firebase-id-token-999');
      expect(invalidToken.status).toBe(401);
      expect(invalidToken.body.code).toBe('INVALID_AUTH_TOKEN');

      // Valid Bearer token succeeds
      const validQuota = await request(app)
        .get('/api/diagnose-plant/quota')
        .set('Authorization', `Bearer ${ALICE_TOKEN}`);
      expect(validQuota.status).toBe(200);
      expect(validQuota.body.plan).toBe('free');
    } finally {
      if (prevRequireAuth === undefined) {
        delete process.env.REQUIRE_FIREBASE_AUTH;
      } else {
        process.env.REQUIRE_FIREBASE_AUTH = prevRequireAuth;
      }
    }
  });

  it('defaults REQUIRE_FIREBASE_AUTH to true in production across diagnose-plant, garden-advisor, and checkout', async () => {
    const prevRequireAuth = process.env.REQUIRE_FIREBASE_AUTH;
    const prevNodeEnv = process.env.NODE_ENV;
    delete process.env.REQUIRE_FIREBASE_AUTH;
    process.env.NODE_ENV = 'production';
    try {
      const authVerifier = createMockAuthVerifier({
        [ALICE_TOKEN]: ALICE
      });
      const billingService = createBillingService({ env: { NODE_ENV: 'production' } });
      const app = createApp({
        billingService,
        authVerifier
      });

      const unauthDiagnose = await request(app).post('/api/diagnose-plant').send({
        imageBase64: Buffer.alloc(120, 0xab).toString('base64'),
        mimeType: 'image/jpeg',
        language: 'et'
      });
      expect(unauthDiagnose.status).toBe(401);
      expect(unauthDiagnose.body.code).toBe('AUTH_REQUIRED');

      const unauthAdvisor = await request(app).post('/api/garden-advisor').send({
        question: 'Millal tomat kasvuhoonesse istutada?',
        language: 'et'
      });
      expect(unauthAdvisor.status).toBe(401);
      expect(unauthAdvisor.body.code).toBe('AUTH_REQUIRED');

      const unauthCheckout = await request(app).post('/api/billing/checkout').send({
        planId: 'pro_annual',
        paymentMethod: 'swedbank',
        customerEmail: 'alice@example.com',
        acceptedTerms: true,
        acceptedWithdrawalWaiver: true,
        language: 'et'
      });
      expect(unauthCheckout.status).toBe(401);
      expect(unauthCheckout.body.code).toBe('AUTH_REQUIRED');
    } finally {
      if (prevRequireAuth === undefined) {
        delete process.env.REQUIRE_FIREBASE_AUTH;
      } else {
        process.env.REQUIRE_FIREBASE_AUTH = prevRequireAuth;
      }
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
    }
  });

  it('binds checkout orders and entitlement tokens to ownerUid and blocks cross-account IDOR', async () => {
    const { store, synced } = createSharedDurableOrderStore();
    const billingEnv = {
      KULV_ENTITLEMENT_SECRET: 'phase5-test-secret-key-0123456789abcdef',
      MONTONIO_ACCESS_KEY: 'montonio-access',
      MONTONIO_SECRET_KEY: 'montonio-secret-0123456789abcdef',
      MONTONIO_SANDBOX: 'true',
      APP_URL: 'https://kulv.ee'
    };
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({ paymentUrl: 'https://sandbox-payments.montonio.com/pay/test-123' })
    })) as unknown as typeof fetch;

    // Simulate two separate server instances sharing the durable BillingOrderStore
    const instanceA = createBillingService({ env: billingEnv, orderStore: store, fetchImpl: mockFetch });
    const instanceB = createBillingService({ env: billingEnv, orderStore: store, fetchImpl: mockFetch });

    const authVerifier = createMockAuthVerifier({
      [ALICE_TOKEN]: ALICE,
      [BOB_TOKEN]: BOB
    });

    const appA = createApp({ billingService: instanceA, authVerifier, orderStore: store });
    const appB = createApp({ billingService: instanceB, authVerifier, orderStore: store });

    // Alice creates an order on Instance A
    const checkout = await instanceA.initiateCheckout(
      {
        planId: 'pro_annual',
        paymentMethod: 'swedbank',
        customerEmail: 'alice@example.com',
        acceptedTerms: true,
        acceptedWithdrawalWaiver: true,
        language: 'et'
      },
      'kulv.ee',
      { ownerUid: ALICE.uid }
    );
    expect(checkout.merchantReference).toMatch(/^KULV-/);

    // Unauthenticated lookup on Instance B -> 401 AUTH_REQUIRED
    const unauthLookup = await request(appB).get(`/api/billing/order/${checkout.merchantReference}`);
    expect(unauthLookup.status).toBe(401);
    expect(unauthLookup.body.code).toBe('AUTH_REQUIRED');

    // Bob's lookup of Alice's order on Instance B -> 403 ORDER_OWNERSHIP_MISMATCH
    const bobLookup = await request(appB)
      .get(`/api/billing/order/${checkout.merchantReference}`)
      .set('Authorization', `Bearer ${BOB_TOKEN}`);
    expect(bobLookup.status).toBe(403);
    expect(bobLookup.body.code).toBe('ORDER_OWNERSHIP_MISMATCH');

    // Simulate Montonio webhook marking order paid on Instance B
    const webhookJwt = signHs256Jwt(
      {
        merchantReference: checkout.merchantReference,
        paymentStatus: 'PAID',
        grandTotal: 29.0,
        currency: 'EUR'
      },
      billingEnv.MONTONIO_SECRET_KEY
    );
    const webhookRes = await request(appB)
      .post('/api/webhooks/montonio')
      .send({ orderToken: webhookJwt });
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.body.status).toBe('paid');

    // Webhook should have synced Alice's subscription to the durable store
    expect(synced.some((entry) => entry.uid === ALICE.uid && entry.merchantReference === checkout.merchantReference)).toBe(
      true
    );

    // Alice fetches her paid order on Instance A
    const aliceLookup = await request(appA)
      .get(`/api/billing/order/${checkout.merchantReference}`)
      .set('Authorization', `Bearer ${ALICE_TOKEN}`);
    expect(aliceLookup.status).toBe(200);
    expect(aliceLookup.body.status).toBe('paid');
    expect(aliceLookup.body.entitlementToken).toBeTruthy();

    const aliceToken = aliceLookup.body.entitlementToken as string;

    // Alice verifies her entitlement token -> valid
    const aliceVerify = await request(appA)
      .post('/api/billing/verify-entitlement')
      .set('Authorization', `Bearer ${ALICE_TOKEN}`)
      .send({ entitlementToken: aliceToken });
    expect(aliceVerify.status).toBe(200);
    expect(aliceVerify.body.valid).toBe(true);
    expect(aliceVerify.body.ownerUid).toBe(ALICE.uid);

    // Bob tries to verify/use Alice's entitlement token -> rejected (TOKEN_UID_MISMATCH)
    const bobVerify = await request(appB)
      .post('/api/billing/verify-entitlement')
      .set('Authorization', `Bearer ${BOB_TOKEN}`)
      .send({ entitlementToken: aliceToken });
    expect(bobVerify.status).toBe(200);
    expect(bobVerify.body.valid).toBe(false);
    expect(bobVerify.body.reason).toBe('TOKEN_UID_MISMATCH');

    // Bob tries to sync Alice's entitlement token via /api/billing/sync-subscription -> 403
    const bobSync = await request(appB)
      .post('/api/billing/sync-subscription')
      .set('Authorization', `Bearer ${BOB_TOKEN}`)
      .send({ entitlementToken: aliceToken });
    expect(bobSync.status).toBe(403);

    // Alice syncs her own entitlement token via /api/billing/sync-subscription -> 200
    const aliceSync = await request(appA)
      .post('/api/billing/sync-subscription')
      .set('Authorization', `Bearer ${ALICE_TOKEN}`)
      .send({ entitlementToken: aliceToken });
    expect(aliceSync.status).toBe(200);
    expect(aliceSync.body.valid).toBe(true);

    // Unauthenticated caller with Alice's UID-bound token must NOT bypass UID binding
    const unauthVerify = await request(appA)
      .post('/api/billing/verify-entitlement')
      .send({ entitlementToken: aliceToken });
    expect(unauthVerify.status).toBe(200);
    expect(unauthVerify.body.valid).toBe(false);
    expect(unauthVerify.body.reason).toBe('AUTH_REQUIRED');

    const unauthQuotaWithToken = await request(appA)
      .get('/api/diagnose-plant/quota')
      .set('X-Kulv-Entitlement-Token', aliceToken);
    expect(unauthQuotaWithToken.status).toBe(200);
    expect(unauthQuotaWithToken.body.plan).toBe('free');
  });

  it('persists AI quota reservations across independent instances via DurableQuotaBackend', async () => {
    const sharedBackend = createSharedDurableQuotaBackend();
    const storeInstanceA = createPlantClinicQuotaStore({ durableBackend: sharedBackend });
    const storeInstanceB = createPlantClinicQuotaStore({ durableBackend: sharedBackend });

    const authVerifier = createMockAuthVerifier({
      [ALICE_TOKEN]: ALICE
    });
    const billingService = createBillingService({ env: {} });

    const appA = createApp({
      billingService,
      plantClinicQuota: storeInstanceA,
      authVerifier
    });
    const appB = createApp({
      billingService,
      plantClinicQuota: storeInstanceB,
      authVerifier
    });

    // Reserve 2 diagnoses on Instance A
    const subjectA = await storeInstanceA.resolveSubjectAsync('10.0.0.1', undefined, billingService, {
      authenticatedUid: ALICE.uid
    });
    const r1 = await storeInstanceA.tryReserveAsync(subjectA);
    const r2 = await storeInstanceA.tryReserveAsync(subjectA);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r2.snapshot.used).toBe(2);

    // Instance B should immediately observe used=2 for Alice even from a different IP
    const quotaOnB = await request(appB)
      .get('/api/diagnose-plant/quota')
      .set('Authorization', `Bearer ${ALICE_TOKEN}`);
    expect(quotaOnB.status).toBe(200);
    expect(quotaOnB.body.used).toBe(2);
    expect(quotaOnB.body.remaining).toBe(0);

    // Instance A also sees used=2
    const quotaOnA = await request(appA)
      .get('/api/diagnose-plant/quota')
      .set('Authorization', `Bearer ${ALICE_TOKEN}`);
    expect(quotaOnA.status).toBe(200);
    expect(quotaOnA.body.used).toBe(2);
  });

  it('gates /api/affiliate/metrics behind admin claim or X-Kulv-Admin-Token', async () => {
    const prevAdminToken = process.env.ADMIN_METRICS_TOKEN;
    process.env.ADMIN_METRICS_TOKEN = 'super-secret-admin-header';
    try {
      const authVerifier = createMockAuthVerifier({
        [ALICE_TOKEN]: ALICE,
        [ADMIN_TOKEN]: ADMIN
      });
      const billingService = createBillingService({ env: {} });
      const app = createApp({
        billingService,
        authVerifier
      });

      const unauth = await request(app).get('/api/affiliate/metrics');
      expect(unauth.status).toBe(403);
      expect(unauth.body.code).toBe('ADMIN_REQUIRED');

      const nonAdmin = await request(app)
        .get('/api/affiliate/metrics')
        .set('Authorization', `Bearer ${ALICE_TOKEN}`);
      expect(nonAdmin.status).toBe(403);

      const adminClaim = await request(app)
        .get('/api/affiliate/metrics')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
      expect(adminClaim.status).toBe(200);
      expect(typeof adminClaim.body.totalClicks).toBe('number');

      const adminHeader = await request(app)
        .get('/api/affiliate/metrics')
        .set('X-Kulv-Admin-Token', 'super-secret-admin-header');
      expect(adminHeader.status).toBe(200);
      expect(typeof adminHeader.body.totalClicks).toBe('number');
    } finally {
      if (prevAdminToken === undefined) {
        delete process.env.ADMIN_METRICS_TOKEN;
      } else {
        process.env.ADMIN_METRICS_TOKEN = prevAdminToken;
      }
    }
  });

  it('rejects MakeCommerce unknown orders with tiny amounts and returns 503 on webhook storage failures', async () => {
    const mcSecret = 'mc-test-secret-0123456789abcdef';
    const billingService = createBillingService({
      env: {
        MAKECOMMERCE_SHOP_ID: 'shop-123',
        MAKECOMMERCE_SECRET_KEY: mcSecret
      }
    });
    const app = createApp({ billingService });

    const tinyPayload = JSON.stringify({
      merchant_data: 'pro_annual',
      reference: 'KULV-2026-TINY01',
      amount: '0.01',
      currency: 'EUR',
      status: 'COMPLETED',
      shop: 'shop-123'
    });
    const tinyMac = computeMakeCommerceMac(tinyPayload, mcSecret);
    const tinyRes = await request(app)
      .post('/api/webhooks/makecommerce')
      .type('form')
      .send({ json: tinyPayload, mac: tinyMac });
    expect(tinyRes.status).toBe(400);
    expect(tinyRes.body.code).toBe('AMOUNT_MISMATCH');

    const failingStore: BillingOrderStore = {
      isDurable: true,
      get: async () => {
        throw new Error('Firestore temporarily unavailable');
      },
      set: async () => {}
    };
    const montonioSecret = 'montonio-secret-0123456789abcdef';
    const failingService = createBillingService({
      env: { MONTONIO_ACCESS_KEY: 'ak', MONTONIO_SECRET_KEY: montonioSecret },
      orderStore: failingStore
    });
    const failingApp = createApp({ billingService: failingService, orderStore: failingStore });
    const jwt = signHs256Jwt(
      { merchantReference: 'KULV-2026-ERR001', paymentStatus: 'PAID', grandTotal: 29.0 },
      montonioSecret
    );
    const errRes = await request(failingApp).post('/api/webhooks/montonio').send({ orderToken: jwt });
    expect(errRes.status).toBe(503);
    expect(errRes.body.code).toBe('WEBHOOK_STORAGE_ERROR');
  });

  it('safely ignores non-JSON FIREBASE_SERVICE_ACCOUNT_JSON values like "S" and avoids IAM Firestore calls in AI Studio preview', () => {
    expect(parseServiceAccountJson(undefined)).toBeNull();
    expect(parseServiceAccountJson('')).toBeNull();
    expect(parseServiceAccountJson('S')).toBeNull();
    expect(parseServiceAccountJson('{not-valid-json')).toBeNull();

    const validJson = JSON.stringify({
      project_id: 'demo-proj',
      client_email: 'svc@demo-proj.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n'
    });
    const parsedDirect = parseServiceAccountJson(validJson);
    expect(parsedDirect?.clientEmail).toBe('svc@demo-proj.iam.gserviceaccount.com');
    expect(parsedDirect?.privateKey).toContain('\nABC\n');

    const encoded = Buffer.from(validJson, 'utf8').toString('base64');
    const parsedB64 = parseServiceAccountJson(encoded);
    expect(parsedB64?.clientEmail).toBe('svc@demo-proj.iam.gserviceaccount.com');

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const previewServices = getFirebaseAdminServices({
        FIREBASE_SERVICE_ACCOUNT_JSON: 'S',
        K_SERVICE: 'ais-dev-preview-123'
      });
      expect(warnSpy).not.toHaveBeenCalled();
      expect(previewServices).not.toBeNull();
      expect(previewServices?.auth).toBeDefined();
      expect(previewServices?.db).toBeNull();
      expect(previewServices?.hasIamCredentials).toBe(false);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
