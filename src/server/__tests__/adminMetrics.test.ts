import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { computeBillingAnalyticsFromRecords } from '../../db/repositories.ts';
import { formatRegionLabel, normalizeEstonianCounty, UNSPECIFIED_REGION } from '../../logic/estonianRegions.ts';
import type { ServerAuthVerifier, VerifiedFirebaseUser } from '../firebaseAdmin.ts';
import type { AdminMetricsResponse } from '../../types/adminMetrics.ts';

function createMockAuthVerifier(usersByToken: Record<string, VerifiedFirebaseUser | null>): ServerAuthVerifier {
  return {
    isConfigured: () => true,
    verifyIdToken: async (token: string) => usersByToken[token] ?? null
  };
}

const SAMPLE_ADMIN_METRICS: AdminMetricsResponse = {
  generatedAt: '2026-06-15T10:00:00.000Z',
  billing: {
    currency: 'EUR',
    vatRatePercent: 24,
    activeSeasonPasses: 14,
    activeMonthlyPasses: 6,
    totalActiveSubscribers: 20,
    mrrCents: 6928,
    netMrrCents: 5587,
    arrCents: 83080,
    paidOrdersCount: 24,
    totalRevenueCents: 54120,
    totalRegisteredUsers: 85,
    byRegion: [
      {
        region: 'Harju maakond',
        activeSubscribers: 9,
        seasonPasses: 7,
        monthlyPasses: 2,
        mrrCents: 2874
      },
      {
        region: 'Tartu maakond',
        activeSubscribers: 6,
        seasonPasses: 4,
        monthlyPasses: 2,
        mrrCents: 2148
      }
    ],
    byPaymentMethod: [
      { paymentMethod: 'swedbank', subscribers: 11, mrrCents: 3820 },
      { paymentMethod: 'lhv', subscribers: 9, mrrCents: 3108 }
    ],
    dataSource: 'cloud_sql'
  },
  cloudSql: {
    configured: true,
    status: 'healthy',
    latencyMs: 8.4,
    checkedAt: '2026-06-15T10:00:00.000Z',
    pool: {
      initialized: true,
      totalCount: 3,
      idleCount: 2,
      waitingCount: 0,
      activeCount: 1,
      maxConnections: 10
    }
  },
  firestore: {
    configured: true,
    syncArchitecture: 'hybrid_firestore_garden_sql_billing',
    authVerifierReady: true,
    clientGardenSyncEnabled: true,
    databaseMode: 'named'
  }
};

describe('Estonian region normalization', () => {
  it('maps major Estonian cities and county aliases to canonical maakond names', () => {
    expect(normalizeEstonianCounty('Tallinn')).toBe('Harjumaa');
    expect(normalizeEstonianCounty('Tartu')).toBe('Tartumaa');
    expect(normalizeEstonianCounty('Pärnu')).toBe('Pärnumaa');
    expect(normalizeEstonianCounty('Kuressaare')).toBe('Saaremaa');
    expect(normalizeEstonianCounty('Paide')).toBe('Järvamaa');
    expect(normalizeEstonianCounty('Harju maakond')).toBe('Harjumaa');
    expect(normalizeEstonianCounty('Saare maakond')).toBe('Saaremaa');
    expect(normalizeEstonianCounty('Unknown Place')).toBeNull();
    expect(normalizeEstonianCounty('')).toBeNull();
  });

  it('formats Unspecified region label in Estonian and English', () => {
    expect(formatRegionLabel(UNSPECIFIED_REGION, 'et')).toBe('Eesti (määramata)');
    expect(formatRegionLabel(UNSPECIFIED_REGION, 'en')).toBe('Estonia (Unspecified)');
    expect(formatRegionLabel('Tartumaa', 'et')).toBe('Tartumaa');
  });
});

describe('computeBillingAnalyticsFromRecords', () => {
  it('aggregates active Season Passes, MRR, Net MRR, ARR, and Estonian regional breakdown accurately', () => {
    const nowMs = Date.parse('2026-06-15T12:00:00.000Z');
    const summary = computeBillingAnalyticsFromRecords({
      nowMs,
      totalRegisteredUsers: 42,
      subscriptions: [
        {
          planId: 'pro_annual',
          status: 'active',
          expiresAt: '2027-05-01T00:00:00.000Z',
          amountCents: 2900,
          netCents: 2339,
          paymentMethod: 'swedbank',
          region: 'Tallinn'
        },
        {
          planId: 'pro_annual',
          status: 'active',
          expiresAt: '2027-04-01T00:00:00.000Z',
          amountCents: 2900,
          netCents: 2339,
          paymentMethod: 'lhv',
          region: null,
          orderRegion: 'Tartu'
        },
        {
          planId: 'pro_monthly',
          status: 'active',
          expiresAt: '2026-07-10T00:00:00.000Z',
          amountCents: 590,
          netCents: 476,
          paymentMethod: 'swedbank',
          region: null,
          orderRegion: null,
          userRegion: 'Harju maakond'
        },
        {
          planId: 'pro_monthly',
          status: 'active',
          expiresAt: '2026-07-05T00:00:00.000Z',
          amountCents: 590,
          netCents: 476,
          paymentMethod: 'card',
          region: null
        },
        // Expired subscription — must be excluded
        {
          planId: 'pro_annual',
          status: 'active',
          expiresAt: '2026-06-01T00:00:00.000Z',
          amountCents: 2900,
          netCents: 2339,
          paymentMethod: 'seb',
          region: 'Pärnu maakond'
        },
        // Voided subscription — must be excluded
        {
          planId: 'pro_monthly',
          status: 'voided',
          expiresAt: '2027-01-01T00:00:00.000Z',
          amountCents: 590,
          netCents: 476,
          paymentMethod: 'seb',
          region: 'Pärnu maakond'
        }
      ],
      orders: [
        { status: 'paid', amountCents: 2900 },
        { status: 'paid', amountCents: 2900 },
        { status: 'paid', amountCents: 590 },
        { status: 'pending', amountCents: 2900 }
      ]
    });

    expect(summary.activeSeasonPasses).toBe(2);
    expect(summary.activeMonthlyPasses).toBe(2);
    expect(summary.totalActiveSubscribers).toBe(4);
    // 2 * round(2900/12=242) + 2 * 590 = 484 + 1180 = 1664
    expect(summary.mrrCents).toBe(1664);
    // 2 * round(2339/12=195) + 2 * 476 = 390 + 952 = 1342
    expect(summary.netMrrCents).toBe(1342);
    // 2 * 2900 + 2 * (590*12=7080) = 5800 + 14160 = 19960
    expect(summary.arrCents).toBe(19960);
    expect(summary.paidOrdersCount).toBe(3);
    expect(summary.totalRevenueCents).toBe(6390);
    expect(summary.totalRegisteredUsers).toBe(42);

    expect(summary.byRegion).toEqual([
      {
        region: 'Harjumaa',
        activeSubscribers: 2,
        seasonPasses: 1,
        monthlyPasses: 1,
        mrrCents: 832
      },
      {
        region: UNSPECIFIED_REGION,
        activeSubscribers: 1,
        seasonPasses: 0,
        monthlyPasses: 1,
        mrrCents: 590
      },
      {
        region: 'Tartumaa',
        activeSubscribers: 1,
        seasonPasses: 1,
        monthlyPasses: 0,
        mrrCents: 242
      }
    ]);

    expect(summary.byPaymentMethod[0]).toEqual({
      paymentMethod: 'swedbank',
      subscribers: 2,
      mrrCents: 832
    });
  });
});

describe('GET /api/admin/metrics authorization & response', () => {
  const originalAdminToken = process.env.ADMIN_METRICS_TOKEN;
  const originalAdminOwnerEmail = process.env.ADMIN_OWNER_EMAIL;

  afterEach(() => {
    if (originalAdminToken === undefined) {
      delete process.env.ADMIN_METRICS_TOKEN;
    } else {
      process.env.ADMIN_METRICS_TOKEN = originalAdminToken;
    }
    if (originalAdminOwnerEmail === undefined) {
      delete process.env.ADMIN_OWNER_EMAIL;
    } else {
      process.env.ADMIN_OWNER_EMAIL = originalAdminOwnerEmail;
    }
  });

  const OWNER_VERIFIED_TOKEN = 'mock-firebase-id-token-owner-verified-001';
  const OWNER_UNVERIFIED_TOKEN = 'mock-firebase-id-token-owner-unverified-002';
  const ADMIN_CLAIM_TOKEN = 'mock-firebase-id-token-admin-claim-003';
  const REGULAR_USER_TOKEN = 'mock-firebase-id-token-regular-user-004';

  const authVerifier = createMockAuthVerifier({
    [OWNER_VERIFIED_TOKEN]: {
      uid: 'uid-owner',
      email: 'owner@kulv.ee',
      emailVerified: true,
      isAdmin: false
    },
    [OWNER_UNVERIFIED_TOKEN]: {
      uid: 'uid-owner-unverified',
      email: 'owner@kulv.ee',
      emailVerified: false,
      isAdmin: false
    },
    [ADMIN_CLAIM_TOKEN]: {
      uid: 'uid-admin-claim',
      email: 'ops@kulv.ee',
      emailVerified: true,
      isAdmin: true
    },
    [REGULAR_USER_TOKEN]: {
      uid: 'uid-gardener',
      email: 'gardener@example.ee',
      emailVerified: true,
      isAdmin: false
    }
  });

  it('rejects unauthenticated, non-admin, and unconfigured owner callers with 403 ADMIN_REQUIRED', async () => {
    delete process.env.ADMIN_OWNER_EMAIL;
    const app = createApp({
      authVerifier,
      getAdminMetrics: async () => SAMPLE_ADMIN_METRICS
    });

    const unauth = await request(app).get('/api/admin/metrics');
    expect(unauth.status).toBe(403);
    expect(unauth.body.code).toBe('ADMIN_REQUIRED');

    const regular = await request(app)
      .get('/api/admin/metrics')
      .set('Authorization', `Bearer ${REGULAR_USER_TOKEN}`);
    expect(regular.status).toBe(403);
    expect(regular.body.code).toBe('ADMIN_REQUIRED');

    // Without ADMIN_OWNER_EMAIL configured, non-claim emails are denied (no hardcoded owner email)
    const unsetOwner = await request(app)
      .get('/api/admin/metrics')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`);
    expect(unsetOwner.status).toBe(403);
    expect(unsetOwner.body.code).toBe('ADMIN_REQUIRED');

    process.env.ADMIN_OWNER_EMAIL = 'owner@kulv.ee';
    const unverifiedOwner = await request(app)
      .get('/api/admin/metrics')
      .set('Authorization', `Bearer ${OWNER_UNVERIFIED_TOKEN}`);
    expect(unverifiedOwner.status).toBe(403);
    expect(unverifiedOwner.body.code).toBe('ADMIN_REQUIRED');

    const regularStatus = await request(app)
      .get('/api/admin/status')
      .set('Authorization', `Bearer ${REGULAR_USER_TOKEN}`);
    expect(regularStatus.status).toBe(200);
    expect(regularStatus.body).toEqual({ isAdmin: false });
  });

  it('allows env-configured verified owner email, Firebase admin claim, and X-Kulv-Admin-Token', async () => {
    process.env.ADMIN_OWNER_EMAIL = 'owner@kulv.ee';
    process.env.ADMIN_METRICS_TOKEN = 'secret-admin-metrics-token-123';
    const app = createApp({
      authVerifier,
      getAdminMetrics: async () => SAMPLE_ADMIN_METRICS
    });

    const ownerStatus = await request(app)
      .get('/api/admin/status')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`);
    expect(ownerStatus.status).toBe(200);
    expect(ownerStatus.body).toEqual({ isAdmin: true });

    const byOwner = await request(app)
      .get('/api/admin/metrics')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`);
    expect(byOwner.status).toBe(200);
    expect(byOwner.headers['cache-control']).toBe('no-store');
    expect(byOwner.body.billing.activeSeasonPasses).toBe(14);
    expect(byOwner.body.billing.mrrCents).toBe(6928);
    expect(byOwner.body.cloudSql.status).toBe('healthy');
    expect(byOwner.body.cloudSql.pool.maxConnections).toBe(10);
    expect(byOwner.body.firestore.syncArchitecture).toBe('hybrid_firestore_garden_sql_billing');

    const byClaim = await request(app)
      .get('/api/admin/metrics')
      .set('Authorization', `Bearer ${ADMIN_CLAIM_TOKEN}`);
    expect(byClaim.status).toBe(200);
    expect(byClaim.body.billing.byRegion).toHaveLength(2);

    const byToken = await request(app)
      .get('/api/admin/metrics')
      .set('X-Kulv-Admin-Token', 'secret-admin-metrics-token-123');
    expect(byToken.status).toBe(200);
    expect(byToken.body.billing.totalActiveSubscribers).toBe(20);
  });

  it('signs, exports, verifies, and detects tampering on /api/admin/metrics/snapshot endpoints', async () => {
    process.env.ADMIN_OWNER_EMAIL = 'owner@kulv.ee';
    const testSecret = 'kulv-snapshot-hmac-signing-secret-2026';
    const app = createApp({
      authVerifier,
      getAdminMetrics: async () => SAMPLE_ADMIN_METRICS,
      adminSnapshotSecret: testSecret,
      now: () => Date.parse('2026-06-15T10:30:00.000Z')
    });

    // Reject unauthenticated and regular users on both endpoints
    const unauthExport = await request(app).get('/api/admin/metrics/snapshot');
    expect(unauthExport.status).toBe(403);
    expect(unauthExport.body.code).toBe('ADMIN_REQUIRED');

    const regularVerify = await request(app)
      .post('/api/admin/metrics/snapshot/verify')
      .set('Authorization', `Bearer ${REGULAR_USER_TOKEN}`)
      .send({ snapshot: {} });
    expect(regularVerify.status).toBe(403);
    expect(regularVerify.body.code).toBe('ADMIN_REQUIRED');

    // Export signed snapshot as verified owner with download header
    const exported = await request(app)
      .get('/api/admin/metrics/snapshot?download=1')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`);
    expect(exported.status).toBe(200);
    expect(exported.headers['cache-control']).toBe('no-store');
    expect(exported.headers['content-disposition']).toContain(
      'attachment; filename="kulv-admin-snapshot-2026-06-15T10-30-00Z.json"'
    );
    expect(exported.body.schemaVersion).toBe('kulv-admin-snapshot-v1');
    expect(exported.body.integrity.algorithm).toBe('HMAC-SHA256');
    expect(exported.body.integrity.ephemeralKey).toBe(false);
    expect(JSON.stringify(exported.body)).not.toContain(testSecret);

    // Reorder keys in payload to verify canonical sorted-key invariance
    const reorderedSnapshot = {
      ...exported.body,
      payload: {
        firestore: exported.body.payload.firestore,
        cloudSql: exported.body.payload.cloudSql,
        generatedAt: exported.body.payload.generatedAt,
        billing: exported.body.payload.billing
      }
    };

    const verified = await request(app)
      .post('/api/admin/metrics/snapshot/verify')
      .set('Authorization', `Bearer ${ADMIN_CLAIM_TOKEN}`)
      .send({ snapshot: reorderedSnapshot });
    expect(verified.status).toBe(200);
    expect(verified.headers['cache-control']).toBe('no-store');
    expect(verified.body.valid).toBe(true);
    expect(verified.body.reason).toBe('VALID');
    expect(verified.body.digestMatched).toBe(true);
    expect(verified.body.signatureMatched).toBe(true);

    // Tamper with MRR metric -> must fail digest check
    const tamperedPayload = structuredClone(exported.body);
    tamperedPayload.payload.billing.mrrCents += 100;
    const tamperedRes = await request(app)
      .post('/api/admin/metrics/snapshot/verify')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`)
      .send({ snapshot: tamperedPayload });
    expect(tamperedRes.status).toBe(200);
    expect(tamperedRes.body.valid).toBe(false);
    expect(tamperedRes.body.reason).toBe('DIGEST_MISMATCH');
    expect(tamperedRes.body.digestMatched).toBe(false);

    // Tamper with metadata issuedAt -> must fail HMAC signature check
    const tamperedMeta = structuredClone(exported.body);
    tamperedMeta.issuedAt = '2026-06-15T11:00:00.000Z';
    const tamperedMetaRes = await request(app)
      .post('/api/admin/metrics/snapshot/verify')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`)
      .send({ snapshot: tamperedMeta });
    expect(tamperedMetaRes.status).toBe(200);
    expect(tamperedMetaRes.body.valid).toBe(false);
    expect(tamperedMetaRes.body.reason).toBe('SIGNATURE_MISMATCH');
    expect(tamperedMetaRes.body.digestMatched).toBe(true);
    expect(tamperedMetaRes.body.signatureMatched).toBe(false);

    // Verify with a different server key -> KEY_MISMATCH
    const otherKeyApp = createApp({
      authVerifier,
      getAdminMetrics: async () => SAMPLE_ADMIN_METRICS,
      adminSnapshotSecret: 'different-server-hmac-secret-99999'
    });
    const wrongKeyRes = await request(otherKeyApp)
      .post('/api/admin/metrics/snapshot/verify')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`)
      .send({ snapshot: exported.body });
    expect(wrongKeyRes.status).toBe(200);
    expect(wrongKeyRes.body.valid).toBe(false);
    expect(wrongKeyRes.body.reason).toBe('KEY_MISMATCH');

    // Invalid schema returns INVALID_SCHEMA
    const invalidSchemaRes = await request(app)
      .post('/api/admin/metrics/snapshot/verify')
      .set('Authorization', `Bearer ${OWNER_VERIFIED_TOKEN}`)
      .send({ snapshot: { schemaVersion: 'wrong' } });
    expect(invalidSchemaRes.status).toBe(200);
    expect(invalidSchemaRes.body.valid).toBe(false);
    expect(invalidSchemaRes.body.reason).toBe('INVALID_SCHEMA');
  });
});

