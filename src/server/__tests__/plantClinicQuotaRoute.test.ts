// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { createBillingService, signHs256Jwt } from '../billingService.ts';
import { createPlantClinicQuotaStore } from '../plantClinicQuota.ts';
import { PlantDiagnosisServiceError } from '../plantDiagnosisService.ts';
import type { PlantDiagnosisResult } from '../../types/plantDiagnosis.ts';

const VALID_SAMPLE_IMAGE = Buffer.alloc(180, 0xab).toString('base64');

const SAMPLE_DIAGNOSIS: PlantDiagnosisResult = {
  status: 'diagnosed',
  conditionName: 'Tomati lehemädanik',
  scientificName: 'Phytophthora infestans',
  category: 'fungal',
  severity: 'high',
  confidence: 'high',
  summary: 'Pruunikad laigud alumistel lehtedel viitavad lehemädanikule.',
  observedSigns: ['Tumedad laigud leheservadel'],
  differentialCauses: ['Kuivlaiksus (Alternaria)'],
  organicTreatments: [
    {
      title: 'Eemalda kahjustatud lehed',
      instructions: 'Lõika nakatunud alumised lehed ära ja tuuluta kasvuhoonet.',
      timing: 'Täna'
    }
  ],
  preventionAndRotationNote: 'Väldi maavitsaliste istutamist samasse peenrasse 4 aastat.',
  safetyNote: 'Ära komposteeri haigeid lehti.',
  recommendedTask: {
    title: 'Kontrolli tomatitaimi ja tuuluta kasvuhoonet',
    dueInDays: 1,
    category: 'general'
  },
  analyzedAt: '2026-05-15T10:00:00.000Z'
};

const VALID_BODY = {
  imageBase64: VALID_SAMPLE_IMAGE,
  mimeType: 'image/jpeg',
  language: 'et',
  plantName: 'Tomat',
  bedEnvironment: 'greenhouse'
};

describe('AI Plant Clinic Server-Side Monthly Quota Enforcement', () => {
  it('enforces 3 monthly scans on Free tier and returns 429 CLINIC_QUOTA_EXCEEDED on the 4th scan', async () => {
    const fixedNow = () => Date.UTC(2026, 4, 15, 10, 0, 0);
    const diagnosePlant = vi.fn().mockResolvedValue(SAMPLE_DIAGNOSIS);
    const app = createApp({
      now: fixedNow,
      diagnosePlant,
      plantClinicQuota: createPlantClinicQuotaStore({ now: fixedNow })
    });

    const initialQuota = await request(app).get('/api/diagnose-plant/quota');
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
      const res = await request(app).post('/api/diagnose-plant').send(VALID_BODY);
      expect(res.status).toBe(200);
      expect(res.headers['x-kulv-clinic-plan']).toBe('free');
      expect(res.headers['x-kulv-clinic-used']).toBe(String(i));
      expect(res.headers['x-kulv-clinic-limit']).toBe('3');
      expect(res.headers['x-kulv-clinic-remaining']).toBe(String(3 - i));
    }

    expect(diagnosePlant).toHaveBeenCalledTimes(3);

    // 4th scan must be blocked BEFORE calling Gemini
    const blocked = await request(app).post('/api/diagnose-plant').send(VALID_BODY);
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('CLINIC_QUOTA_EXCEEDED');
    expect(blocked.body.quota).toEqual({
      plan: 'free',
      used: 3,
      limit: 3,
      remaining: 0,
      monthKey: '2026-05',
      resetAt: '2026-06-01T00:00:00.000Z'
    });
    expect(diagnosePlant).toHaveBeenCalledTimes(3);
  });

  it('ignores forged X-Kulv-Order-Ref headers and only unlocks 30/month for server-verified paid Pro orders', async () => {
    const fixedNow = () => Date.UTC(2026, 5, 10, 12, 0, 0);
    const montonioSecret = 'test-montonio-secret-key-2026';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        uuid: 'order-uuid-123',
        paymentUrl: 'https://sandbox-stargate.montonio.com/pay/order-uuid-123'
      })
    });

    const billingService = createBillingService({
      env: {
        MONTONIO_ACCESS_KEY: 'test-access-key',
        MONTONIO_SECRET_KEY: montonioSecret,
        MONTONIO_SANDBOX: 'true',
        APP_URL: 'https://kulv.ee'
      },
      fetchImpl: fetchMock as unknown as typeof fetch,
      now: fixedNow
    });

    const diagnosePlant = vi.fn().mockResolvedValue(SAMPLE_DIAGNOSIS);
    const app = createApp({
      now: fixedNow,
      billingService,
      diagnosePlant,
      plantClinicQuota: createPlantClinicQuotaStore({ now: fixedNow })
    });

    // Forged order ref stays on Free tier (limit: 3)
    const forgedRes = await request(app)
      .get('/api/diagnose-plant/quota')
      .set('X-Kulv-Order-Ref', 'KULV-FORGED-999999');
    expect(forgedRes.status).toBe(200);
    expect(forgedRes.body.plan).toBe('free');
    expect(forgedRes.body.limit).toBe(3);

    // Create a real checkout session (still pending -> must remain Free tier!)
    const checkoutRes = await request(app).post('/api/billing/checkout').send({
      planId: 'pro_annual',
      paymentMethod: 'swedbank',
      customerEmail: 'aednik@naide.ee',
      acceptedTerms: true,
      acceptedWithdrawalWaiver: true,
      language: 'et'
    });
    expect(checkoutRes.status).toBe(201);
    const merchantReference: string = checkoutRes.body.merchantReference;

    const pendingQuota = await request(app)
      .get('/api/diagnose-plant/quota')
      .set('X-Kulv-Order-Ref', merchantReference);
    expect(pendingQuota.body.plan).toBe('free');
    expect(pendingQuota.body.limit).toBe(3);

    // Confirm order via signed Montonio webhook
    const orderToken = signHs256Jwt(
      {
        accessKey: 'test-access-key',
        merchantReference,
        paymentStatus: 'PAID',
        grandTotal: 29.0,
        currency: 'EUR',
        exp: Math.floor(fixedNow() / 1000) + 600
      },
      montonioSecret
    );
    const webhookRes = await request(app)
      .post('/api/webhooks/montonio')
      .send({ orderToken });
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.body.status).toBe('paid');

    // Now verified paid order ref gets Pro quota (30/month)
    const proQuota = await request(app)
      .get('/api/diagnose-plant/quota')
      .set('X-Kulv-Order-Ref', merchantReference);
    expect(proQuota.status).toBe(200);
    expect(proQuota.body.plan).toBe('pro');
    expect(proQuota.body.limit).toBe(30);
    expect(proQuota.body.remaining).toBe(30);

    // Verify 4 consecutive scans succeed on Pro without hitting the Free 3-scan cap
    for (let i = 1; i <= 4; i += 1) {
      const scanRes = await request(app)
        .post('/api/diagnose-plant')
        .set('X-Kulv-Order-Ref', merchantReference)
        .send(VALID_BODY);
      expect(scanRes.status).toBe(200);
      expect(scanRes.headers['x-kulv-clinic-plan']).toBe('pro');
      expect(scanRes.headers['x-kulv-clinic-used']).toBe(String(i));
      expect(scanRes.headers['x-kulv-clinic-remaining']).toBe(String(30 - i));
    }
  });

  it('does not consume monthly quota when upstream Gemini diagnosis fails with 503', async () => {
    const fixedNow = () => Date.UTC(2026, 6, 1, 9, 0, 0);
    const diagnosePlant = vi
      .fn()
      .mockRejectedValueOnce(
        new PlantDiagnosisServiceError('AI service temporarily unavailable', 503, 'API_KEY_MISSING')
      )
      .mockResolvedValueOnce(SAMPLE_DIAGNOSIS);

    const app = createApp({
      now: fixedNow,
      diagnosePlant,
      plantClinicQuota: createPlantClinicQuotaStore({ now: fixedNow })
    });

    const failedRes = await request(app).post('/api/diagnose-plant').send(VALID_BODY);
    expect(failedRes.status).toBe(503);

    const quotaAfterFailure = await request(app).get('/api/diagnose-plant/quota');
    expect(quotaAfterFailure.body.used).toBe(0);
    expect(quotaAfterFailure.body.remaining).toBe(3);

    const okRes = await request(app).post('/api/diagnose-plant').send(VALID_BODY);
    expect(okRes.status).toBe(200);
    expect(okRes.headers['x-kulv-clinic-used']).toBe('1');
    expect(okRes.headers['x-kulv-clinic-remaining']).toBe('2');
  });
});
