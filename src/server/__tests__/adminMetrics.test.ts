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

  afterEach(() => {
    if (originalAdminToken === undefined) {
      delete process.env.ADMIN_METRICS_TOKEN;
    } else {
      process.env.ADMIN_METRICS_TOKEN = originalAdminToken;
    }
  });

  const OWNER_VERIFIED_TOKEN = 'mock-firebase-id-token-owner-verified-001';
  const OWNER_UNVERIFIED_TOKEN = 'mock-firebase-id-token-owner-unverified-002';
  const ADMIN_CLAIM_TOKEN = 'mock-firebase-id-token-admin-claim-003';
  const REGULAR_USER_TOKEN = 'mock-firebase-id-token-regular-user-004';

  const authVerifier = createMockAuthVerifier({
    [OWNER_VERIFIED_TOKEN]: {
      uid: 'uid-owner',
      email: 'sniffserver@gmail.com',
      emailVerified: true,
      isAdmin: false
    },
    [OWNER_UNVERIFIED_TOKEN]: {
      uid: 'uid-owner-unverified',
      email: 'sniffserver@gmail.com',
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

  it('rejects unauthenticated and non-admin callers with 403 ADMIN_REQUIRED', async () => {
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

    const unverifiedOwner = await request(app)
      .get('/api/admin/metrics')
      .set('Authorization', `Bearer ${OWNER_UNVERIFIED_TOKEN}`);
    expect(unverifiedOwner.status).toBe(403);
    expect(unverifiedOwner.body.code).toBe('ADMIN_REQUIRED');
  });

  it('allows verified owner email, Firebase admin claim, and X-Kulv-Admin-Token', async () => {
    process.env.ADMIN_METRICS_TOKEN = 'secret-admin-metrics-token-123';
    const app = createApp({
      authVerifier,
      getAdminMetrics: async () => SAMPLE_ADMIN_METRICS
    });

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
});
