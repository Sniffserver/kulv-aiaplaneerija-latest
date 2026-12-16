// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import {
  createBillingService,
  merchantReferenceParamSchema,
  resolveSafePublicBaseUrl
} from '../billingService.ts';
import { createPlantClinicQuotaStore } from '../plantClinicQuota.ts';
import { createGardenAdvisorQuotaStore } from '../gardenAdvisorQuota.ts';
import { PlantDiagnosisServiceError } from '../plantDiagnosisService.ts';
import { GardenAdvisorServiceError } from '../gardenAdvisorService.ts';
import { resolvePublicOrigin } from '../seoService.ts';
import type { PlantDiagnosisResult } from '../../types/plantDiagnosis.ts';
import type { GardenAdvisorResponse } from '../../types/gardenAdvisor.ts';

const VALID_SAMPLE_IMAGE = Buffer.alloc(180, 0xcd).toString('base64');

const SAMPLE_DIAGNOSIS: PlantDiagnosisResult = {
  status: 'diagnosed',
  conditionName: 'Tomati lehemädanik',
  scientificName: 'Phytophthora infestans',
  category: 'fungal',
  severity: 'high',
  confidence: 'high',
  summary: 'Pruunikad laigud alumistel lehtedel viitavad lehemädanikule.',
  observedSigns: ['Tumedad laigud leheservadel'],
  differentialCauses: ['Kuivlaiksus'],
  organicTreatments: [
    {
      title: 'Eemalda kahjustatud lehed',
      instructions: 'Lõika nakatunud alumised lehed ära ja tuuluta kasvuhoonet.',
      timing: 'Täna'
    }
  ],
  preventionAndRotationNote: 'Väldi maavitsaliste istutamist samasse peenrasse 4 aastat.',
  analyzedAt: '2026-05-15T10:00:00.000Z'
};

const SAMPLE_ADVICE: GardenAdvisorResponse = {
  summary: 'Kata noored tomatitaimed öökülma vastu kattelooriga ja kasta hommikul.',
  actions: [
    {
      title: 'Pane ööseks katteloor',
      rationale: 'Öine temperatuur langeb 1°C-ni.',
      category: 'general',
      dueInDays: 0
    }
  ],
  cautions: ['Väldi õhtust kastmist enne külma ööd.'],
  followUpSuggestions: ['Millal tomatid toestada?'],
  analyzedAt: '2026-05-15T10:00:00.000Z'
};

describe('Security Hardening Regression & PoC Verification', () => {
  describe('PoC 1: Host-Header and Forwarded-Host Poisoning Resistance', () => {
    it('ignores spoofed X-Forwarded-Host and untrusted external Host headers in SEO origin resolution', () => {
      expect(
        resolvePublicOrigin(
          {},
          {
            headers: {
              host: 'evil.attacker.com',
              'x-forwarded-host': 'phish.attacker.com',
              'x-forwarded-proto': 'https'
            }
          }
        )
      ).toBe('https://kulv.ee');

      // Even with forwarded headers disabled, untrusted forwarded host cannot override localhost
      expect(
        resolvePublicOrigin(
          {},
          {
            headers: {
              host: 'localhost:3000',
              'x-forwarded-host': 'evil.attacker.com'
            }
          },
          { trustForwardedHeaders: false }
        )
      ).toBe('http://localhost:3000');

      // Trusted kulv.ee subdomain and explicitly configured CORS origin host are accepted
      expect(
        resolvePublicOrigin(
          {},
          {
            headers: {
              host: 'app.kulv.ee',
              'x-forwarded-proto': 'https'
            }
          },
          { trustForwardedHeaders: true }
        )
      ).toBe('https://app.kulv.ee');

      expect(
        resolvePublicOrigin(
          { CORS_ORIGINS: 'https://staging.example.ee' },
          {
            headers: {
              host: 'staging.example.ee',
              'x-forwarded-proto': 'https'
            }
          },
          { trustForwardedHeaders: true }
        )
      ).toBe('https://staging.example.ee');
    });

    it('never leaks spoofed Host or X-Forwarded-Host into /robots.txt, /sitemap.xml, or /api/billing/readiness', async () => {
      const billingService = createBillingService({ env: { NODE_ENV: 'production' } });
      const app = createApp({ billingService });
      const expectedSeoOrigin = resolvePublicOrigin(process.env);

      const robotsRes = await request(app)
        .get('/robots.txt')
        .set('Host', 'evil.attacker.com')
        .set('X-Forwarded-Host', 'evil.attacker.com')
        .set('X-Forwarded-Proto', 'https');
      expect(robotsRes.status).toBe(200);
      expect(robotsRes.text).not.toContain('evil.attacker.com');
      expect(robotsRes.text).toContain(`Sitemap: ${expectedSeoOrigin}/sitemap.xml`);

      const sitemapRes = await request(app)
        .get('/sitemap.xml')
        .set('Host', 'evil.attacker.com')
        .set('X-Forwarded-Host', 'evil.attacker.com')
        .set('X-Forwarded-Proto', 'https');
      expect(sitemapRes.status).toBe(200);
      expect(sitemapRes.text).not.toContain('evil.attacker.com');
      expect(sitemapRes.text).toContain(`<loc>${expectedSeoOrigin}/</loc>`);

      const readinessRes = await request(app)
        .get('/api/billing/readiness')
        .set('Host', 'evil.attacker.com')
        .set('X-Forwarded-Host', 'evil.attacker.com');
      expect(readinessRes.status).toBe(200);
      expect(readinessRes.body.callbacks.montonioWebhookUrl).toBe(
        'https://kulv.ee/api/webhooks/montonio'
      );
      expect(readinessRes.body.callbacks.makeCommerceWebhookUrl).toBe(
        'https://kulv.ee/api/webhooks/makecommerce'
      );
      expect(JSON.stringify(readinessRes.body)).not.toContain('evil.attacker.com');
    });

    it('falls back to safe origin in resolveSafePublicBaseUrl when Host header is untrusted', () => {
      expect(resolveSafePublicBaseUrl({ NODE_ENV: 'production' }, 'evil.attacker.com')).toBe(
        'https://kulv.ee'
      );
      expect(resolveSafePublicBaseUrl({ NODE_ENV: 'development' }, 'evil.attacker.com')).toBe(
        'http://localhost:3000'
      );
      expect(resolveSafePublicBaseUrl({ NODE_ENV: 'production' }, 'kulv.ee')).toBe(
        'https://kulv.ee'
      );
    });
  });

  describe('PoC 2: Atomic Concurrent AI Quota Enforcement', () => {
    it('prevents concurrent race-condition bypass on POST /api/diagnose-plant and releases slots on failure', async () => {
      const fixedNow = () => Date.UTC(2026, 4, 20, 12, 0, 0);
      const diagnosePlant = vi.fn(async () => {
        await new Promise((resolve) => setTimeout(resolve, 25));
        return SAMPLE_DIAGNOSIS;
      });

      const app = createApp({
        now: fixedNow,
        diagnosePlant,
        plantClinicQuota: createPlantClinicQuotaStore({ now: fixedNow })
      });

      const payload = {
        imageBase64: VALID_SAMPLE_IMAGE,
        mimeType: 'image/jpeg',
        language: 'et',
        plantName: 'Tomat',
        bedEnvironment: 'greenhouse'
      };

      // Fire 5 parallel requests against the Free tier monthly cap of 2
      const responses = await Promise.all(
        Array.from({ length: 5 }, () => request(app).post('/api/diagnose-plant').send(payload))
      );

      const okResponses = responses.filter((r) => r.status === 200);
      const blockedResponses = responses.filter((r) => r.status === 429);

      expect(okResponses).toHaveLength(2);
      expect(blockedResponses).toHaveLength(3);
      for (const blocked of blockedResponses) {
        expect(blocked.body.code).toBe('CLINIC_QUOTA_EXCEEDED');
      }
      expect(diagnosePlant).toHaveBeenCalledTimes(2);

      // Verify a failed upstream diagnosis releases the reserved slot cleanly
      const failingDiagnose = vi
        .fn()
        .mockRejectedValueOnce(
          new PlantDiagnosisServiceError('Upstream timeout', 504, 'TIMEOUT')
        )
        .mockResolvedValueOnce(SAMPLE_DIAGNOSIS);

      const retryApp = createApp({
        now: fixedNow,
        diagnosePlant: failingDiagnose,
        plantClinicQuota: createPlantClinicQuotaStore({ now: fixedNow })
      });

      const firstAttempt = await request(retryApp).post('/api/diagnose-plant').send(payload);
      expect(firstAttempt.status).toBe(504);

      const quotaAfterFailure = await request(retryApp).get('/api/diagnose-plant/quota');
      expect(quotaAfterFailure.body.used).toBe(0);
      expect(quotaAfterFailure.body.remaining).toBe(2);

      const secondAttempt = await request(retryApp).post('/api/diagnose-plant').send(payload);
      expect(secondAttempt.status).toBe(200);
      expect(secondAttempt.headers['x-kulv-clinic-used']).toBe('1');
    });

    it('prevents concurrent race-condition bypass on POST /api/garden-advisor and releases slots on failure', async () => {
      const fixedNow = () => Date.UTC(2026, 4, 20, 12, 0, 0);
      const adviseGarden = vi.fn(async () => {
        await new Promise((resolve) => setTimeout(resolve, 25));
        return SAMPLE_ADVICE;
      });

      const app = createApp({
        now: fixedNow,
        adviseGarden,
        gardenAdvisorQuota: createGardenAdvisorQuotaStore({ now: fixedNow })
      });

      const payload = {
        question: 'Millal tomatid kasvuhoones öökülma eest katta?',
        language: 'et',
        context: {
          locationName: 'Tallinn',
          hardinessZone: '5b',
          monthIndex: 4,
          beds: []
        }
      };

      // Fire 5 parallel requests against the Free tier monthly cap of 3
      const responses = await Promise.all(
        Array.from({ length: 5 }, () => request(app).post('/api/garden-advisor').send(payload))
      );

      const okResponses = responses.filter((r) => r.status === 200);
      const blockedResponses = responses.filter((r) => r.status === 429);

      expect(okResponses).toHaveLength(3);
      expect(blockedResponses).toHaveLength(2);
      for (const blocked of blockedResponses) {
        expect(blocked.body.code).toBe('ADVISOR_QUOTA_EXCEEDED');
      }
      expect(adviseGarden).toHaveBeenCalledTimes(3);

      // Verify a failed advisor request releases the reserved slot cleanly
      const failingAdvisor = vi
        .fn()
        .mockRejectedValueOnce(
          new GardenAdvisorServiceError('Temporary AI error', 503, 'UPSTREAM_ERROR')
        )
        .mockResolvedValueOnce(SAMPLE_ADVICE);

      const retryApp = createApp({
        now: fixedNow,
        adviseGarden: failingAdvisor,
        gardenAdvisorQuota: createGardenAdvisorQuotaStore({ now: fixedNow })
      });

      const failedRes = await request(retryApp).post('/api/garden-advisor').send(payload);
      expect(failedRes.status).toBe(503);

      const quotaAfterFailure = await request(retryApp).get('/api/garden-advisor/quota');
      expect(quotaAfterFailure.body.used).toBe(0);
      expect(quotaAfterFailure.body.remaining).toBe(3);

      const retryRes = await request(retryApp).post('/api/garden-advisor').send(payload);
      expect(retryRes.status).toBe(200);
      expect(retryRes.headers['x-kulv-advisor-used']).toBe('1');
      expect(retryRes.headers['x-kulv-advisor-remaining']).toBe('2');
    });
  });

  describe('PoC 3: Order Reference Entropy & Format Validation', () => {
    it('generates 64-bit random suffixes in merchant references compatible with Firestore rules', async () => {
      const mockFetch = vi.fn(async () => ({
        ok: true,
        status: 201,
        json: async () => ({ paymentUrl: 'https://sandbox-payments.montonio.com/pay/entropy-test' })
      })) as unknown as typeof fetch;

      const billingService = createBillingService({
        env: {
          MONTONIO_ACCESS_KEY: 'test-access-key',
          MONTONIO_SECRET_KEY: 'test-montonio-secret-key-0123456789abcdef',
          MONTONIO_SANDBOX: 'true',
          APP_URL: 'https://kulv.ee'
        },
        fetchImpl: mockFetch,
        now: () => 1_780_000_000_000
      });

      const app = createApp({ billingService });
      const res = await request(app).post('/api/billing/checkout').send({
        planId: 'pro_annual',
        paymentMethod: 'swedbank',
        customerEmail: 'aednik@kulv.ee',
        acceptedTerms: true,
        acceptedWithdrawalWaiver: true,
        language: 'et'
      });

      expect(res.status).toBe(201);
      const ref: string = res.body.merchantReference;
      expect(ref).toMatch(/^KULV-[A-Z0-9]+-[0-9A-F]{16}$/);
      expect(ref.length).toBeGreaterThanOrEqual(11);
      expect(ref.length).toBeLessThanOrEqual(54);
      expect(merchantReferenceParamSchema.safeParse(ref).success).toBe(true);
    });
  });

  describe('PoC 4: Cloud Run Production Environment Parity', () => {
    it('treats K_SERVICE Cloud Run deployments as production for /health and CORS origins', async () => {
      const prevNodeEnv = process.env.NODE_ENV;
      const prevKService = process.env.K_SERVICE;
      const prevCors = process.env.CORS_ORIGINS;
      try {
        delete process.env.NODE_ENV;
        process.env.K_SERVICE = 'kulv-prod';
        process.env.CORS_ORIGINS = 'https://kulv.ee';

        const app = createApp();
        const healthRes = await request(app).get('/health');
        expect(healthRes.status).toBe(200);
        expect(healthRes.body.environment).toBe('production');

        // Localhost development origin must NOT receive CORS allow header in Cloud Run production
        const devOriginRes = await request(app)
          .get('/api/billing/plans')
          .set('Origin', 'http://localhost:3000');
        expect(devOriginRes.headers['access-control-allow-origin']).toBeUndefined();

        // Configured production origin IS allowed
        const prodOriginRes = await request(app)
          .get('/api/billing/plans')
          .set('Origin', 'https://kulv.ee');
        expect(prodOriginRes.headers['access-control-allow-origin']).toBe('https://kulv.ee');
      } finally {
        if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = prevNodeEnv;
        if (prevKService === undefined) delete process.env.K_SERVICE;
        else process.env.K_SERVICE = prevKService;
        if (prevCors === undefined) delete process.env.CORS_ORIGINS;
        else process.env.CORS_ORIGINS = prevCors;
      }
    });
  });
});
