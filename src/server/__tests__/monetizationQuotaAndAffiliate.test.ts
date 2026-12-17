// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { createBillingService, signHs256Jwt } from '../billingService.ts';
import { createGardenAdvisorQuotaStore } from '../gardenAdvisorQuota.ts';
import { createAffiliateService } from '../affiliateService.ts';
import type { GardenAdvisorResponse } from '../../types/gardenAdvisor.ts';

const MOCK_ADVICE: GardenAdvisorResponse = {
  summary: 'Kata tomatid täna ööseks kattelooriga ja tuuluta kasvuhoonet hommikul.',
  actions: [
    {
      title: 'Kata tomatipeenar kattelooriga',
      rationale: 'Öine temperatuur langeb alla +2 °C.',
      dueInDays: 0,
      category: 'general',
      bedName: 'Kasvuhoone'
    }
  ],
  cautions: ['Väldi õhtust kastmist lehtedele.'],
  followUpSuggestions: ['Millal tomatid uuesti väetada?'],
  analyzedAt: '2026-05-15T10:00:00.000Z'
};

describe('Round 54: AI Garden Advisor Quota & Affiliate Redirect Gateway', () => {
  it('enforces 3 monthly Free AI Garden Advisor questions, returns 429 on 4th, and unlocks 50/month for verified Pro tokens', async () => {
    const fixedNow = () => Date.UTC(2026, 4, 15, 10, 0, 0);
    const sharedSecret = 'kulv-round54-entitlement-secret-key';
    const adviseGarden = vi.fn().mockResolvedValue(MOCK_ADVICE);

    const billingService = createBillingService({
      env: { KULV_ENTITLEMENT_SECRET: sharedSecret },
      now: fixedNow
    });

    const app = createApp({
      now: fixedNow,
      billingService,
      gardenAdvisorQuota: createGardenAdvisorQuotaStore({ now: fixedNow }),
      adviseGarden
    });

    const initialQuota = await request(app).get('/api/garden-advisor/quota');
    expect(initialQuota.status).toBe(200);
    expect(initialQuota.headers['cache-control']).toBe('no-store');
    expect(initialQuota.body).toEqual({
      plan: 'free',
      used: 0,
      limit: 3,
      remaining: 3,
      monthKey: '2026-05',
      resetAt: '2026-06-01T00:00:00.000Z'
    });

    for (let i = 1; i <= 3; i += 1) {
      const res = await request(app).post('/api/garden-advisor').send({
        question: `Kas peaksin täna kastma peenart #${i}?`,
        language: 'et'
      });
      expect(res.status).toBe(200);
      expect(res.headers['x-kulv-advisor-plan']).toBe('free');
      expect(res.headers['x-kulv-advisor-used']).toBe(String(i));
      expect(res.headers['x-kulv-advisor-limit']).toBe('3');
      expect(res.headers['x-kulv-advisor-remaining']).toBe(String(3 - i));
    }

    expect(adviseGarden).toHaveBeenCalledTimes(3);

    // 4th question must be blocked BEFORE invoking Gemini
    const blocked = await request(app).post('/api/garden-advisor').send({
      question: 'Neljas küsimus samal kuul?',
      language: 'et'
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('ADVISOR_QUOTA_EXCEEDED');
    expect(blocked.body.quota.used).toBe(3);
    expect(blocked.body.quota.remaining).toBe(0);
    expect(adviseGarden).toHaveBeenCalledTimes(3);

    // Forged token must stay on Free (limit: 3)
    const forgedToken = signHs256Jwt(
      { typ: 'kulv_pro_v1', ref: 'KULV-FORGED-1', planId: 'pro_annual' },
      'wrong-secret-key',
      86400,
      Math.floor(fixedNow() / 1000)
    );
    const forgedQuota = await request(app)
      .get('/api/garden-advisor/quota')
      .set('X-Kulv-Entitlement-Token', forgedToken);
    expect(forgedQuota.status).toBe(200);
    expect(forgedQuota.body.plan).toBe('free');
    expect(forgedQuota.body.limit).toBe(3);

    // Server-signed Pro entitlement token unlocks 50 questions/month
    const validProToken = signHs256Jwt(
      { typ: 'kulv_pro_v1', ref: 'KULV-2026-SEASON1', planId: 'pro_annual' },
      sharedSecret,
      86400 * 365,
      Math.floor(fixedNow() / 1000)
    );
    const proQuota = await request(app)
      .get('/api/garden-advisor/quota')
      .set('X-Kulv-Entitlement-Token', validProToken);
    expect(proQuota.status).toBe(200);
    expect(proQuota.body.plan).toBe('pro');
    expect(proQuota.body.limit).toBe(50);
    expect(proQuota.body.remaining).toBe(50);

    const proAsk = await request(app)
      .post('/api/garden-advisor')
      .set('X-Kulv-Entitlement-Token', validProToken)
      .send({
        question: 'Millal alustada tomati ettekasvatust?',
        language: 'et'
      });
    expect(proAsk.status).toBe(200);
    expect(proAsk.headers['x-kulv-advisor-plan']).toBe('pro');
    expect(proAsk.headers['x-kulv-advisor-limit']).toBe('50');
    expect(proAsk.headers['x-kulv-advisor-remaining']).toBe('49');
  });

  it('redirects strictly allowlisted Estonian stores via /go/store/:storeId, blocks open redirects, and tracks non-PII metrics', async () => {
    const affiliateService = createAffiliateService({
      env: {
        AFFILIATE_TAG_BAUHOF: 'kulv_bauhof_partner_secret',
        AFFILIATE_TAG_GARDEST: 'kulv_gardest_partner_secret'
      }
    });
    const app = createApp({ affiliateService });

    const bauhofRedirect = await request(app).get(
      '/go/store/bauhof?q=kasvumuld+kompost&category=materials&medium=yard_bom'
    );
    expect(bauhofRedirect.status).toBe(302);
    expect(bauhofRedirect.headers['cache-control']).toBe('no-store');
    expect(bauhofRedirect.headers['referrer-policy']).toBe('strict-origin');
    expect(bauhofRedirect.headers.location).toContain('https://www.bauhof.ee/');
    expect(bauhofRedirect.headers.location).toContain('utm_source=kulv');
    expect(bauhofRedirect.headers.location).toContain('utm_medium=yard_bom');
    expect(bauhofRedirect.headers.location).toContain('ref=kulv_bauhof_partner_secret');

    const gardestRedirect = await request(app).get(
      '/go/store/gardest?q=neemi%C3%B5li&category=remedies&medium=plant_clinic'
    );
    expect(gardestRedirect.status).toBe(302);
    expect(gardestRedirect.headers.location).toContain('https://gardest.ee/');
    expect(gardestRedirect.headers.location).toContain('utm_medium=plant_clinic');
    expect(gardestRedirect.headers.location).toContain('ref=kulv_gardest_partner_secret');

    // Unknown or open-redirect payloads must be rejected with 404 (never 302 to untrusted host)
    const unknownStore = await request(app).get('/go/store/evil-store?q=https://evil.example');
    expect(unknownStore.status).toBe(404);
    expect(unknownStore.headers.location).toBeUndefined();

    const encodedAttack = await request(app).get('/go/store/https%3A%2F%2Fevil.com?q=test');
    expect(encodedAttack.status).toBe(404);
    expect(encodedAttack.headers.location).toBeUndefined();

    // Non-PII metrics endpoint is strictly admin-gated in all environments
    const unauthMetrics = await request(app).get('/api/affiliate/metrics');
    expect(unauthMetrics.status).toBe(403);
    expect(unauthMetrics.body.code).toBe('ADMIN_REQUIRED');

    const prevAdminToken = process.env.ADMIN_METRICS_TOKEN;
    process.env.ADMIN_METRICS_TOKEN = 'test-affiliate-admin-token-012345';
    try {
      const metricsRes = await request(app)
        .get('/api/affiliate/metrics')
        .set('X-Kulv-Admin-Token', 'test-affiliate-admin-token-012345');
      expect(metricsRes.status).toBe(200);
      expect(metricsRes.headers['cache-control']).toBe('no-store');
      expect(metricsRes.body.totalClicks).toBe(2);
      expect(metricsRes.body.byStore.bauhof).toBe(1);
      expect(metricsRes.body.byStore.gardest).toBe(1);
      expect(metricsRes.body.byCategory.materials).toBe(1);
      expect(metricsRes.body.byCategory.remedies).toBe(1);
      expect(metricsRes.body.byMedium.yard_bom).toBe(1);
      expect(metricsRes.body.byMedium.plant_clinic).toBe(1);
      expect(metricsRes.body.partnerTagsConfigured).toEqual({
        seemnemaailm: false,
        hansaplant: false,
        gardest: true,
        bauhof: true,
        krauta: false
      });
      expect(JSON.stringify(metricsRes.body)).not.toContain('kulv_bauhof_partner_secret');
    } finally {
      if (prevAdminToken === undefined) delete process.env.ADMIN_METRICS_TOKEN;
      else process.env.ADMIN_METRICS_TOKEN = prevAdminToken;
    }
  });
});
