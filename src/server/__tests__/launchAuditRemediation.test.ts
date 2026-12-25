// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { createBillingService } from '../billingService.ts';
import { isAuthorizedAdminUser, type ServerAuthVerifier } from '../firebaseAdmin.ts';
import { diagnosePlantPhoto } from '../plantDiagnosisService.ts';
import { adviseGarden } from '../gardenAdvisorService.ts';

function createMockVerifier(
  tokens: Record<
    string,
    { uid: string; email?: string; emailVerified?: boolean; isAdmin?: boolean }
  >
): ServerAuthVerifier {
  return {
    isConfigured: () => true,
    verifyIdToken: async (token: string) => {
      const entry = tokens[token];
      if (!entry) return null;
      return {
        uid: entry.uid,
        email: entry.email,
        emailVerified: Boolean(entry.emailVerified),
        isAdmin: Boolean(entry.isAdmin)
      };
    }
  };
}

describe('Launch-Readiness Audit Remediation — Security & API Contracts', () => {
  const savedEnv = {
    ADMIN_OWNER_EMAIL: process.env.ADMIN_OWNER_EMAIL,
    ADMIN_METRICS_TOKEN: process.env.ADMIN_METRICS_TOKEN,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    NODE_ENV: process.env.NODE_ENV,
    CSP_FRAME_ANCESTORS: process.env.CSP_FRAME_ANCESTORS
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('denies implicit admin access when ADMIN_OWNER_EMAIL is unset (no hardcoded personal email fallback)', () => {
    expect(
      isAuthorizedAdminUser(
        {
          uid: 'uid-test',
          email: 'owner@example.com',
          emailVerified: true,
          isAdmin: false
        },
        {}
      )
    ).toBe(false);

    expect(
      isAuthorizedAdminUser(
        {
          uid: 'uid-test-2',
          email: 'owner@example.com',
          emailVerified: true,
          isAdmin: false
        },
        { ADMIN_OWNER_EMAIL: 'owner@example.com' }
      )
    ).toBe(true);
  });

  it('blocks unauthenticated and regular authenticated users on GET /api/billing/readiness while allowing verified admins', async () => {
    delete process.env.ADMIN_OWNER_EMAIL;
    process.env.ADMIN_METRICS_TOKEN = 'audit-remediation-admin-token-2026';

    const REGULAR_TOKEN = 'mock-firebase-id-token-regular-gardener-001';
    const ADMIN_TOKEN = 'mock-firebase-id-token-admin-claim-verified-002';

    const authVerifier = createMockVerifier({
      [REGULAR_TOKEN]: {
        uid: 'u-regular',
        email: 'gardener@kulv.ee',
        emailVerified: true,
        isAdmin: false
      },
      [ADMIN_TOKEN]: {
        uid: 'u-admin',
        email: 'ops@kulv.ee',
        emailVerified: true,
        isAdmin: true
      }
    });

    const app = createApp({
      authVerifier,
      billingService: createBillingService({ env: {} })
    });

    const anonRes = await request(app).get('/api/billing/readiness');
    expect(anonRes.status).toBe(403);
    expect(anonRes.body.code).toBe('ADMIN_REQUIRED');
    expect(JSON.stringify(anonRes.body)).not.toContain('entitlementSecretConfigured');

    const regularRes = await request(app)
      .get('/api/billing/readiness')
      .set('Authorization', `Bearer ${REGULAR_TOKEN}`);
    expect(regularRes.status).toBe(403);
    expect(regularRes.body.code).toBe('ADMIN_REQUIRED');

    const adminRes = await request(app)
      .get('/api/billing/readiness')
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.checks).toBeDefined();
  });

  it('never leaks GEMINI_API_KEY or Settings > Secrets in AI Plant Clinic or Garden Advisor error messages', async () => {
    delete process.env.GEMINI_API_KEY;

    await expect(
      diagnosePlantPhoto({
        imageBase64: 'ZmFrZQ==',
        mimeType: 'image/jpeg',
        language: 'en'
      })
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'API_KEY_MISSING'
    });

    try {
      await diagnosePlantPhoto({
        imageBase64: 'ZmFrZQ==',
        mimeType: 'image/jpeg',
        language: 'et'
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      expect(msg).not.toContain('GEMINI_API_KEY');
      expect(msg).not.toContain('Settings > Secrets');
    }

    try {
      await adviseGarden({
        question: 'Millal tomat kasvuhoonesse istutada?',
        language: 'et',
        locationName: 'Tartu',
        beds: []
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      expect(msg).not.toContain('GEMINI_API_KEY');
      expect(msg).not.toContain('Settings > Secrets');
    }
  });

  it('enforces frame-ancestors none and X-Frame-Options DENY by default in production and supports explicit CSP_FRAME_ANCESTORS', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.CSP_FRAME_ANCESTORS;

    const strictApp = createApp({ billingService: createBillingService({ env: {} }) });
    const strictRes = await request(strictApp).get('/api/billing/plans');
    expect(strictRes.headers['x-frame-options']).toBe('DENY');
    expect(strictRes.headers['content-security-policy']).toContain("frame-ancestors 'none'");

    process.env.CSP_FRAME_ANCESTORS = 'https://aistudio.google.com https://*.googleusercontent.com';
    const previewApp = createApp({ billingService: createBillingService({ env: {} }) });
    const previewRes = await request(previewApp).get('/api/billing/plans');
    expect(previewRes.headers['x-frame-options']).toBeUndefined();
    expect(previewRes.headers['content-security-policy']).toContain(
      'frame-ancestors https://aistudio.google.com https://*.googleusercontent.com'
    );
  });
});
