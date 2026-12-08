// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import { createBillingService, signHs256Jwt } from '../billingService.ts';
import { createPlantClinicQuotaStore } from '../plantClinicQuota.ts';
import type { PlantDiagnosisResult } from '../../types/plantDiagnosis.ts';

const MOCK_DIAGNOSIS: PlantDiagnosisResult = {
  status: 'diagnosed',
  conditionName: 'Kartuli-lehemädanik',
  scientificName: 'Phytophthora infestans',
  category: 'fungal',
  severity: 'high',
  confidence: 'high',
  summary: 'Tüüpilised tumedad laigud tomati alumistel lehtedel.',
  observedSigns: ['Tumedad laigud leheservadel'],
  differentialCauses: ['Kuivlaiksus'],
  organicTreatments: [
    {
      title: 'Eemalda kahjustunud lehed',
      timing: 'Kohe',
      instructions: 'Lõika alumised lehed kuiva ilmaga ja pane olmejäätmetesse.'
    }
  ],
  preventionAndRotationNote: 'Tuuluta kasvuhoonet hommikuti.',
  recommendedTask: {
    title: 'Kontrolli tomatilehti uuesti',
    dueInDays: 2,
    category: 'general'
  },
  analyzedAt: '2026-05-12T10:00:00.000Z'
};

const VALID_IMAGE_BODY = {
  imageBase64: Buffer.alloc(180, 0xab).toString('base64'),
  mimeType: 'image/jpeg',
  language: 'et'
};

describe('Round 11: Server-signed Pro entitlement tokens & persistent clinic quota floor', () => {
  const SHARED_SECRET = 'kulv_test_entitlement_secret_32bytes_min';
  const MONTONIO_SECRET = 'montonio_test_secret_key_for_webhook';
  const FIXED_NOW = Date.parse('2026-05-12T10:00:00.000Z');

  it('issues an HS256 entitlementToken on paid order and verifies it across a fresh server restart', async () => {
    const env = {
      KULV_ENTITLEMENT_SECRET: SHARED_SECRET,
      MONTONIO_ACCESS_KEY: 'montonio_access_test',
      MONTONIO_SECRET_KEY: MONTONIO_SECRET,
      MONTONIO_SANDBOX: 'true'
    };

    const billingA = createBillingService({ env, now: () => FIXED_NOW });
    const appA = createApp({
      billingService: billingA,
      plantClinicQuota: createPlantClinicQuotaStore({ now: () => FIXED_NOW }),
      diagnosePlant: vi.fn(async () => MOCK_DIAGNOSIS),
      now: () => FIXED_NOW
    });

    const webhookToken = signHs256Jwt(
      {
        merchantReference: 'KULV-2026-SYNC99',
        paymentStatus: 'PAID',
        grandTotal: 29
      },
      MONTONIO_SECRET,
      600,
      Math.floor(FIXED_NOW / 1000)
    );

    const whRes = await request(appA)
      .post('/api/webhooks/montonio')
      .send({ orderToken: webhookToken });
    expect(whRes.status).toBe(200);
    expect(whRes.body.status).toBe('paid');

    const orderRes = await request(appA).get('/api/billing/order/KULV-2026-SYNC99');
    expect(orderRes.status).toBe(200);
    expect(orderRes.body.status).toBe('paid');
    expect(typeof orderRes.body.entitlementToken).toBe('string');
    expect(orderRes.body.entitlementToken.split('.')).toHaveLength(3);

    const entitlementToken: string = orderRes.body.entitlementToken;

    // Simulate a cold server restart: brand-new BillingService with EMPTY in-memory orders map
    const billingB = createBillingService({ env, now: () => FIXED_NOW + 60_000 });
    const appB = createApp({
      billingService: billingB,
      plantClinicQuota: createPlantClinicQuotaStore({ now: () => FIXED_NOW + 60_000 }),
      diagnosePlant: vi.fn(async () => MOCK_DIAGNOSIS),
      now: () => FIXED_NOW + 60_000
    });

    // In-memory order lookup is gone after restart, but cryptographic token still verifies cleanly!
    expect(billingB.getOrderStatus('KULV-2026-SYNC99')).toBeNull();

    const verifyRes = await request(appB)
      .post('/api/billing/verify-entitlement')
      .send({ entitlementToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body).toMatchObject({
      valid: true,
      planId: 'pro_annual',
      merchantReference: 'KULV-2026-SYNC99'
    });

    // Passing X-Kulv-Entitlement-Token unlocks Pro 30/mo Plant Clinic quota even after restart
    const quotaRes = await request(appB)
      .get('/api/diagnose-plant/quota')
      .set('X-Kulv-Entitlement-Token', entitlementToken);
    expect(quotaRes.status).toBe(200);
    expect(quotaRes.body.plan).toBe('pro');
    expect(quotaRes.body.limit).toBe(30);
    expect(quotaRes.body.remaining).toBe(30);
  });

  it('rejects tampered, wrong-secret, and expired entitlement tokens cleanly', async () => {
    const env = { KULV_ENTITLEMENT_SECRET: SHARED_SECRET };
    const app = createApp({
      billingService: createBillingService({ env, now: () => FIXED_NOW }),
      plantClinicQuota: createPlantClinicQuotaStore({ now: () => FIXED_NOW }),
      now: () => FIXED_NOW
    });

    // Wrong signing secret
    const forgedToken = signHs256Jwt(
      { typ: 'kulv_pro_v1', ref: 'KULV-2026-FORGED1', planId: 'pro_annual' },
      'wrong_attacker_secret',
      3600,
      Math.floor(FIXED_NOW / 1000)
    );
    const forgedRes = await request(app)
      .post('/api/billing/verify-entitlement')
      .send({ entitlementToken: forgedToken });
    expect(forgedRes.status).toBe(200);
    expect(forgedRes.body.valid).toBe(false);
    expect(forgedRes.body.reason).toBe('INVALID_SIGNATURE');

    // Forged token falls back to Free tier (limit 3) on Plant Clinic quota
    const forgedQuota = await request(app)
      .get('/api/diagnose-plant/quota')
      .set('X-Kulv-Entitlement-Token', forgedToken);
    expect(forgedQuota.status).toBe(200);
    expect(forgedQuota.body.plan).toBe('free');
    expect(forgedQuota.body.limit).toBe(3);

    // Expired token signed with real secret
    const expiredToken = signHs256Jwt(
      { typ: 'kulv_pro_v1', ref: 'KULV-2026-EXPIRED1', planId: 'pro_monthly' },
      SHARED_SECRET,
      60,
      Math.floor(FIXED_NOW / 1000) - 3600
    );
    const expiredRes = await request(app)
      .post('/api/billing/verify-entitlement')
      .send({ entitlementToken: expiredToken });
    expect(expiredRes.status).toBe(200);
    expect(expiredRes.body.valid).toBe(false);
    expect(expiredRes.body.reason).toBe('TOKEN_EXPIRED');
  });

  it('enforces monotonic X-Kulv-Cloud-Used floor across restarts and never allows lowering server count', async () => {
    const diagnoseMock = vi.fn(async () => MOCK_DIAGNOSIS);
    const app = createApp({
      billingService: createBillingService({ env: { KULV_ENTITLEMENT_SECRET: SHARED_SECRET }, now: () => FIXED_NOW }),
      plantClinicQuota: createPlantClinicQuotaStore({ now: () => FIXED_NOW }),
      diagnosePlant: diagnoseMock,
      now: () => FIXED_NOW
    });

    // Fresh server instance with cloud floor = 2 -> peek shows 2/3 used (1 remaining)
    const peek1 = await request(app)
      .get('/api/diagnose-plant/quota')
      .set('X-Kulv-Cloud-Used', '2');
    expect(peek1.status).toBe(200);
    expect(peek1.body.used).toBe(2);
    expect(peek1.body.remaining).toBe(1);

    // Execute 3rd scan -> server records used = 3, remaining = 0
    const diag1 = await request(app)
      .post('/api/diagnose-plant')
      .set('X-Kulv-Cloud-Used', '2')
      .send(VALID_IMAGE_BODY);
    expect(diag1.status).toBe(200);
    expect(diag1.headers['x-kulv-clinic-used']).toBe('3');
    expect(diag1.headers['x-kulv-clinic-remaining']).toBe('0');

    // Client tries to send X-Kulv-Cloud-Used: 0 -> server MUST ignore lower value and block with 429!
    const diagBlocked = await request(app)
      .post('/api/diagnose-plant')
      .set('X-Kulv-Cloud-Used', '0')
      .send(VALID_IMAGE_BODY);
    expect(diagBlocked.status).toBe(429);
    expect(diagBlocked.body.code).toBe('CLINIC_QUOTA_EXCEEDED');
    expect(diagBlocked.body.quota.used).toBe(3);
    expect(diagnoseMock).toHaveBeenCalledTimes(1);
  });
});
