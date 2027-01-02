// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { createBillingService, signHs256Jwt } from '../billingService.ts';
import {
  isValidCspFrameAncestor,
  logServerEnvValidation,
  validateServerEnv
} from '../envValidation.ts';
import type { ServerAuthVerifier, VerifiedFirebaseUser } from '../firebaseAdmin.ts';
import type { BillingOrderStore, StoredSubscriptionRecord } from '../orderStore.ts';

const ALICE: VerifiedFirebaseUser = {
  uid: 'alice-int-uid-001',
  email: 'alice@kulv.ee',
  emailVerified: true,
  isAdmin: false
};

const UNVERIFIED_OWNER: VerifiedFirebaseUser = {
  uid: 'owner-unverified-002',
  email: 'owner@kulv.ee',
  emailVerified: false,
  isAdmin: false
};

const VERIFIED_OWNER: VerifiedFirebaseUser = {
  uid: 'owner-verified-003',
  email: 'owner@kulv.ee',
  emailVerified: true,
  isAdmin: false
};

const ADMIN_CLAIM_USER: VerifiedFirebaseUser = {
  uid: 'admin-claim-004',
  email: 'staff@kulv.ee',
  emailVerified: true,
  isAdmin: true
};

const TOKENS = {
  alice: 'alice-integration-valid-token-0001',
  unverifiedOwner: 'unverified-owner-valid-token-0002',
  verifiedOwner: 'verified-owner-valid-token-0003',
  adminClaim: 'admin-claim-valid-token-0004'
};

function createMockVerifier(usersByToken: Record<string, VerifiedFirebaseUser>): ServerAuthVerifier {
  return {
    isConfigured: () => true,
    verifyIdToken: async (token: string) => usersByToken[token] ?? null
  };
}

function createUnconfiguredVerifier(): ServerAuthVerifier {
  return {
    isConfigured: () => false,
    verifyIdToken: async () => null
  };
}

function withEnv(overrides: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const previous: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    previous[key] = process.env[key];
    const value = overrides[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  const restore = () => {
    for (const key of Object.keys(overrides)) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  };
  try {
    const result = fn();
    if (result && typeof (result as Promise<void>).finally === 'function') {
      return (result as Promise<void>).finally(restore);
    }
    restore();
    return result;
  } catch (error) {
    restore();
    throw error;
  }
}

describe('Startup environment variable validation', () => {
  it('accepts minimal development env with warnings and zero structural errors', () => {
    const result = validateServerEnv({ NODE_ENV: 'development' });
    expect(result.ok).toBe(true);
    expect(result.isProduction).toBe(false);
    expect(result.errors).toEqual([]);
    expect(result.checkedVars).toBeGreaterThanOrEqual(35);
    expect(result.warnings.some((w) => w.variable === 'OPENWEATHER_API_KEY')).toBe(true);
    expect(result.warnings.some((w) => w.variable === 'GEMINI_API_KEY')).toBe(true);
  });

  it('validates a complete production configuration with zero errors and zero warnings', () => {
    const result = validateServerEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      HOST: '0.0.0.0',
      TRUST_PROXY_HOPS: '1',
      TRUST_RFC7239_FORWARDED: 'false',
      REQUIRE_FIREBASE_AUTH: 'true',
      APP_URL: 'https://kulv.ee',
      CORS_ORIGINS: 'https://kulv.ee,https://www.kulv.ee',
      CSP_FRAME_ANCESTORS: "'none'",
      OPENWEATHER_API_KEY: 'owm-configured-key',
      GEMINI_API_KEY: 'gemini-configured-key',
      BILLING_PROVIDER: 'montonio',
      MONTONIO_ACCESS_KEY: 'montonio-access',
      MONTONIO_SECRET_KEY: 'montonio-secret',
      MONTONIO_SANDBOX: 'false',
      KULV_ENTITLEMENT_SECRET: 'a'.repeat(32),
      BILLING_SELLER_NAME: 'KULV OU',
      BILLING_SELLER_REG_CODE: '12345678',
      BILLING_SELLER_VAT_NUMBER: 'EE123456789',
      BILLING_SELLER_ADDRESS: 'Tallinn, Estonia',
      BILLING_SUPPORT_EMAIL: 'tugi@kulv.ee',
      ADMIN_METRICS_TOKEN: 'b'.repeat(24),
      ADMIN_SNAPSHOT_SIGNING_SECRET: 'c'.repeat(32),
      ADMIN_OWNER_EMAIL: 'owner@kulv.ee'
    });
    expect(result.ok).toBe(true);
    expect(result.isProduction).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('rejects malformed structural variables, wildcard CORS, and unsafe CSP frame-ancestors', () => {
    const result = validateServerEnv({
      NODE_ENV: 'staging',
      PORT: '99999',
      HOST: 'not-an-ip-host',
      TRUST_PROXY_HOPS: '42',
      TRUST_RFC7239_FORWARDED: 'yes',
      REQUIRE_FIREBASE_AUTH: 'maybe',
      MONTONIO_SANDBOX: '1',
      MAKECOMMERCE_TEST_MODE: '0',
      APP_URL: 'javascript:alert(1)',
      CORS_ORIGINS: '*',
      CSP_FRAME_ANCESTORS: "https://*. http://insecure.example 'unsafe-inline'",
      BILLING_PROVIDER: 'stripe',
      BILLING_SUPPORT_EMAIL: 'not-an-email',
      ADMIN_OWNER_EMAIL: 'owner@kulv.ee,bad-email'
    });

    expect(result.ok).toBe(false);
    const errorVars = new Set(result.errors.map((e) => e.variable));
    expect(errorVars).toEqual(
      new Set([
        'NODE_ENV',
        'PORT',
        'HOST',
        'TRUST_PROXY_HOPS',
        'TRUST_RFC7239_FORWARDED',
        'REQUIRE_FIREBASE_AUTH',
        'MONTONIO_SANDBOX',
        'MAKECOMMERCE_TEST_MODE',
        'APP_URL',
        'CORS_ORIGINS',
        'CSP_FRAME_ANCESTORS',
        'BILLING_PROVIDER',
        'BILLING_SUPPORT_EMAIL',
        'ADMIN_OWNER_EMAIL'
      ])
    );

    expect(isValidCspFrameAncestor("'none'")).toBe(true);
    expect(isValidCspFrameAncestor("'self'")).toBe(true);
    expect(isValidCspFrameAncestor('https://aistudio.google.com')).toBe(true);
    expect(isValidCspFrameAncestor('https://*.googleusercontent.com')).toBe(true);
    expect(isValidCspFrameAncestor('https://*.')).toBe(false);
    expect(isValidCspFrameAncestor('https://***')).toBe(false);
    expect(isValidCspFrameAncestor('https://example.com:99999')).toBe(false);
    expect(isValidCspFrameAncestor('http://example.com')).toBe(false);
  });

  it('warns on partial configs, short secrets, and invalid service account JSON without leaking secret values', () => {
    const shortEntitlement = 'short-secret-must-not-leak';
    const shortAdmin = 'admin-secret-no';
    const badServiceAccount = 'not-json-secret-payload-xyz';

    const result = validateServerEnv({
      NODE_ENV: 'production',
      REQUIRE_FIREBASE_AUTH: 'false',
      APP_URL: 'http://kulv.ee',
      KULV_ENTITLEMENT_SECRET: shortEntitlement,
      ADMIN_METRICS_TOKEN: shortAdmin,
      ADMIN_SNAPSHOT_SIGNING_SECRET: 'tiny-snap',
      MONTONIO_ACCESS_KEY: 'only-access-key',
      MAKECOMMERCE_SHOP_ID: 'only-shop-id',
      SQL_HOST: '127.0.0.1',
      BILLING_SELLER_NAME: 'Partial Seller',
      FIREBASE_SERVICE_ACCOUNT_JSON: badServiceAccount
    });

    const warnings = new Set(result.warnings.map((w) => w.variable));
    expect(warnings.has('REQUIRE_FIREBASE_AUTH')).toBe(true);
    expect(warnings.has('APP_URL')).toBe(true);
    expect(warnings.has('KULV_ENTITLEMENT_SECRET')).toBe(true);
    expect(warnings.has('ADMIN_METRICS_TOKEN')).toBe(true);
    expect(warnings.has('ADMIN_SNAPSHOT_SIGNING_SECRET')).toBe(true);
    expect(warnings.has('MONTONIO_ACCESS_KEY')).toBe(true);
    expect(warnings.has('MAKECOMMERCE_SHOP_ID')).toBe(true);
    expect(warnings.has('SQL_HOST')).toBe(true);
    expect(warnings.has('BILLING_SELLER_NAME')).toBe(true);
    expect(warnings.has('FIREBASE_SERVICE_ACCOUNT_JSON')).toBe(true);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      logServerEnvValidation(result);
      const allOutput = [...warnSpy.mock.calls, ...errSpy.mock.calls].flat().join('\n');
      expect(allOutput).not.toContain(shortEntitlement);
      expect(allOutput).not.toContain(shortAdmin);
      expect(allOutput).not.toContain(badServiceAccount);
      expect(allOutput).not.toContain('only-access-key');
      expect(allOutput).not.toContain('only-shop-id');
    } finally {
      warnSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it('logs malformed env vars as warnings in development and errors in production', () => {
    const devResult = validateServerEnv({
      NODE_ENV: 'development',
      TRUST_PROXY_HOPS: 'f',
      BILLING_SUPPORT_EMAIL: 'x'
    });
    expect(devResult.ok).toBe(false);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      logServerEnvValidation(devResult);
      expect(errSpy).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalled();

      warnSpy.mockClear();
      errSpy.mockClear();

      const prodResult = validateServerEnv({
        NODE_ENV: 'production',
        TRUST_PROXY_HOPS: 'f'
      });
      logServerEnvValidation(prodResult);
      expect(errSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      errSpy.mockRestore();
    }
  });
});

describe('API endpoint & authentication integration tests', () => {
  it('returns 503 AUTH_NOT_CONFIGURED on required protected routes when auth verifier is unavailable', async () => {
    await withEnv({ REQUIRE_FIREBASE_AUTH: 'true' }, async () => {
      const app = createApp({
        billingService: createBillingService({ env: {} }),
        authVerifier: createUnconfiguredVerifier()
      });

      const routes = [
        () => request(app).get('/api/billing/subscription').set('Authorization', `Bearer ${TOKENS.alice}`),
        () =>
          request(app)
            .post('/api/billing/sync-subscription')
            .set('Authorization', `Bearer ${TOKENS.alice}`)
            .send({ entitlementToken: 'tok-1234567890' }),
        () =>
          request(app)
            .post('/api/diagnose-plant')
            .set('Authorization', `Bearer ${TOKENS.alice}`)
            .send({ imageBase64: Buffer.alloc(120, 1).toString('base64'), mimeType: 'image/jpeg' }),
        () =>
          request(app)
            .post('/api/garden-advisor')
            .set('Authorization', `Bearer ${TOKENS.alice}`)
            .send({ question: 'Millal külvata redist?' }),
        () =>
          request(app)
            .post('/api/billing/checkout')
            .set('Authorization', `Bearer ${TOKENS.alice}`)
            .send({
              planId: 'pro_annual',
              paymentMethod: 'swedbank',
              customerEmail: 'alice@kulv.ee',
              acceptedTerms: true,
              acceptedWithdrawalWaiver: true,
              language: 'et'
            })
      ];

      for (const invoke of routes) {
        const res = await invoke();
        expect(res.status).toBe(503);
        expect(res.body.code).toBe('AUTH_NOT_CONFIGURED');
        expect(res.headers['cache-control']).toBe('no-store');
      }
    });
  });

  it('rejects malformed Authorization headers with 401 INVALID_AUTH_TOKEN', async () => {
    const app = createApp({
      billingService: createBillingService({ env: {} }),
      authVerifier: createMockVerifier({ [TOKENS.alice]: ALICE })
    });

    for (const header of ['Basic dXNlcjpwYXNz', 'Bearer short', 'Bearer    ']) {
      const subRes = await request(app).get('/api/billing/subscription').set('Authorization', header);
      expect(subRes.status).toBe(401);
      expect(subRes.body.code).toBe('INVALID_AUTH_TOKEN');

      const quotaRes = await request(app).get('/api/diagnose-plant/quota').set('Authorization', header);
      expect(quotaRes.status).toBe(401);
      expect(quotaRes.body.code).toBe('INVALID_AUTH_TOKEN');
    }
  });

  it('enforces auth, email verification, and UID binding on /api/billing/subscription and /api/billing/sync-subscription', async () => {
    const secret = 'integration-billing-secret-0123456789abcdef';
    const billingService = createBillingService({
      env: { KULV_ENTITLEMENT_SECRET: secret }
    });
    const aliceToken = signHs256Jwt(
      {
        typ: 'kulv_pro_v1',
        ref: 'KULV-2026-INT00001',
        planId: 'pro_annual',
        sub: ALICE.uid
      },
      secret,
      86_400
    );
    const otherUidToken = signHs256Jwt(
      {
        typ: 'kulv_pro_v1',
        ref: 'KULV-2026-INT00002',
        planId: 'pro_annual',
        sub: 'someone-else-uid'
      },
      secret,
      86_400
    );

    const subs = new Map<string, StoredSubscriptionRecord>();
    const orderStore: BillingOrderStore = {
      isDurable: true,
      get: async () => null,
      set: async () => {},
      getUserSubscription: async (uid) => subs.get(uid) ?? null
    };

    const app = createApp({
      billingService,
      orderStore,
      authVerifier: createMockVerifier({
        [TOKENS.alice]: ALICE,
        [TOKENS.unverifiedOwner]: UNVERIFIED_OWNER
      })
    });

    const unauthSub = await request(app).get('/api/billing/subscription');
    expect(unauthSub.status).toBe(401);
    expect(unauthSub.body.code).toBe('AUTH_REQUIRED');

    const emptySub = await request(app)
      .get('/api/billing/subscription')
      .set('Authorization', `Bearer ${TOKENS.alice}`);
    expect(emptySub.status).toBe(200);
    expect(emptySub.body).toEqual({ subscription: null });

    // Cross-UID stored subscription must be suppressed
    subs.set(ALICE.uid, {
      ownerId: ALICE.uid,
      merchantReference: 'KULV-2026-INT00002',
      planId: 'pro_annual',
      provider: 'montonio',
      entitlementToken: otherUidToken,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString()
    });
    const mismatchedSub = await request(app)
      .get('/api/billing/subscription')
      .set('Authorization', `Bearer ${TOKENS.alice}`);
    expect(mismatchedSub.status).toBe(200);
    expect(mismatchedSub.body).toEqual({ subscription: null });

    // Valid UID-bound stored subscription returns cleanly
    subs.set(ALICE.uid, {
      ownerId: ALICE.uid,
      merchantReference: 'KULV-2026-INT00001',
      planId: 'pro_annual',
      provider: 'montonio',
      entitlementToken: aliceToken,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString()
    });
    const validSub = await request(app)
      .get('/api/billing/subscription')
      .set('Authorization', `Bearer ${TOKENS.alice}`);
    expect(validSub.status).toBe(200);
    expect(validSub.body.subscription?.merchantReference).toBe('KULV-2026-INT00001');

    // Sync endpoint enforces auth + emailVerified + input validation
    const unauthSync = await request(app).post('/api/billing/sync-subscription').send({});
    expect(unauthSync.status).toBe(401);
    expect(unauthSync.body.code).toBe('AUTH_REQUIRED');

    const unverifiedSync = await request(app)
      .post('/api/billing/sync-subscription')
      .set('Authorization', `Bearer ${TOKENS.unverifiedOwner}`)
      .send({ entitlementToken: aliceToken });
    expect(unverifiedSync.status).toBe(403);
    expect(unverifiedSync.body.reason).toBe('EMAIL_NOT_VERIFIED');

    const badBodySync = await request(app)
      .post('/api/billing/sync-subscription')
      .set('Authorization', `Bearer ${TOKENS.alice}`)
      .send({});
    expect(badBodySync.status).toBe(400);
    expect(badBodySync.body.reason).toBe('INVALID_INPUT');
  });

  it('enforces admin checks across /api/admin/* and /api/billing/readiness including emailVerified owner rule', async () => {
    await withEnv(
      {
        ADMIN_OWNER_EMAIL: 'owner@kulv.ee',
        ADMIN_METRICS_TOKEN: 'strong-admin-token-0123456789'
      },
      async () => {
        const app = createApp({
          billingService: createBillingService({ env: {} }),
          authVerifier: createMockVerifier({
            [TOKENS.alice]: ALICE,
            [TOKENS.unverifiedOwner]: UNVERIFIED_OWNER,
            [TOKENS.verifiedOwner]: VERIFIED_OWNER,
            [TOKENS.adminClaim]: ADMIN_CLAIM_USER
          })
        });

        // /api/admin/status checks
        expect((await request(app).get('/api/admin/status')).body).toEqual({ isAdmin: false });
        expect(
          (await request(app).get('/api/admin/status').set('Authorization', `Bearer ${TOKENS.alice}`)).body
        ).toEqual({ isAdmin: false });
        expect(
          (
            await request(app)
              .get('/api/admin/status')
              .set('Authorization', `Bearer ${TOKENS.unverifiedOwner}`)
          ).body
        ).toEqual({ isAdmin: false });
        expect(
          (await request(app).get('/api/admin/status').set('X-Kulv-Admin-Token', 'wrong-token-value')).body
        ).toEqual({ isAdmin: false });
        expect(
          (
            await request(app)
              .get('/api/admin/status')
              .set('Authorization', `Bearer ${TOKENS.verifiedOwner}`)
          ).body
        ).toEqual({ isAdmin: true });
        expect(
          (
            await request(app)
              .get('/api/admin/status')
              .set('Authorization', `Bearer ${TOKENS.adminClaim}`)
          ).body
        ).toEqual({ isAdmin: true });
        expect(
          (
            await request(app)
              .get('/api/admin/status')
              .set('X-Kulv-Admin-Token', 'strong-admin-token-0123456789')
          ).body
        ).toEqual({ isAdmin: true });

        // Protected admin routes deny unverified owner & non-admin callers
        const protectedCalls = [
          () => request(app).get('/api/billing/readiness'),
          () => request(app).get('/api/admin/metrics'),
          () => request(app).get('/api/admin/metrics/snapshot'),
          () => request(app).post('/api/admin/metrics/snapshot/verify').send({})
        ];
        for (const call of protectedCalls) {
          const anon = await call();
          expect(anon.status).toBe(403);
          expect(anon.body.code).toBe('ADMIN_REQUIRED');
        }
        const unverifiedReadiness = await request(app)
          .get('/api/billing/readiness')
          .set('Authorization', `Bearer ${TOKENS.unverifiedOwner}`);
        expect(unverifiedReadiness.status).toBe(403);

        const adminReadiness = await request(app)
          .get('/api/billing/readiness')
          .set('X-Kulv-Admin-Token', 'strong-admin-token-0123456789');
        expect(adminReadiness.status).toBe(200);
        expect(adminReadiness.body.checks).toBeDefined();
      }
    );
  });

  it('validates /api/weather, /go/store/:storeId, /readyz, /api/* 404, CORS, and hardened headers', async () => {
    await withEnv(
      {
        NODE_ENV: 'production',
        OPENWEATHER_API_KEY: undefined,
        CORS_ORIGINS: 'https://kulv.ee',
        CSP_FRAME_ANCESTORS: 'https://*.'
      },
      async () => {
        const app = createApp({ billingService: createBillingService({ env: { NODE_ENV: 'production' } }) });

        const ready = await request(app).get('/readyz');
        expect(ready.status).toBe(503);
        expect(ready.body.status).toBe('not_ready');
        expect(ready.body.checks.weatherConfigured).toBe(false);
        expect(ready.headers['cache-control']).toBe('no-store');

        const badWeather = await request(app).get('/api/weather?lat=999&lon=24.75');
        expect(badWeather.status).toBe(400);

        const missingWeather = await request(app).get('/api/weather');
        expect(missingWeather.status).toBe(400);

        const badStore = await request(app).get('/go/store/evil.com');
        expect(badStore.status).toBe(404);
        expect(badStore.body.code).toBe('UNKNOWN_STORE');

        const goodStore = await request(app).get('/go/store/seemnemaailm?q=tomat');
        expect(goodStore.status).toBe(302);
        expect(goodStore.headers['cache-control']).toBe('no-store');
        expect(goodStore.headers['referrer-policy']).toBe('strict-origin');
        expect(goodStore.headers.location).toContain('https://');

        // Unknown /api/* route returns JSON 404 and hardened security headers
        const notFound = await request(app).get('/api/nonexistent-endpoint');
        expect(notFound.status).toBe(404);
        expect(notFound.body).toEqual({ error: 'Not found' });
        expect(notFound.headers['x-powered-by']).toBeUndefined();
        expect(notFound.headers['x-content-type-options']).toBe('nosniff');
        expect(notFound.headers['x-frame-options']).toBe('DENY');
        expect(notFound.headers['content-security-policy']).toContain("frame-ancestors 'none'");
        expect(notFound.headers['permissions-policy']).toContain('camera=(self)');

        // CORS allowlist blocks untrusted origins and reflects only exact allowed origins
        const allowedCors = await request(app)
          .get('/health')
          .set('Origin', 'https://kulv.ee');
        expect(allowedCors.headers['access-control-allow-origin']).toBe('https://kulv.ee');

        const blockedCors = await request(app)
          .get('/health')
          .set('Origin', 'https://evil.example');
        expect(blockedCors.headers['access-control-allow-origin']).toBeUndefined();

        const preflight = await request(app)
          .options('/api/billing/plans')
          .set('Origin', 'https://kulv.ee');
        expect(preflight.status).toBe(204);
        expect(preflight.headers['access-control-allow-origin']).toBe('https://kulv.ee');
      }
    );
  });
});
