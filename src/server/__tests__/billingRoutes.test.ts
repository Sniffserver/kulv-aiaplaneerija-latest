// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import {
  computeMakeCommerceMac,
  createBillingService,
  signHs256Jwt
} from '../billingService.ts';

describe('Estonia Billing & Webhook Express Endpoints', () => {
  it('returns authoritative EUR plans, 24% VAT, and Estonian bank links with Cache-Control: no-store', async () => {
    const billingService = createBillingService({ env: {} });
    const app = createApp({ billingService });

    const res = await request(app).get('/api/billing/plans');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.currency).toBe('EUR');
    expect(res.body.vatRatePercent).toBe(24);
    expect(res.body.gatewayConfigured).toBe(false);
    expect(res.body.plans.map((p: { id: string }) => p.id)).toEqual([
      'free',
      'pro_monthly',
      'pro_annual'
    ]);
    expect(res.body.paymentMethods.map((m: { id: string }) => m.id)).toContain('swedbank');
    expect(res.body.paymentMethods.map((m: { id: string }) => m.id)).toContain('lhv');
  });

  it('validates partner referral codes server-side and enforces plan restrictions', async () => {
    const billingService = createBillingService({ env: {} });
    const app = createApp({ billingService });

    const validRes = await request(app).post('/api/billing/validate-code').send({
      planId: 'pro_annual',
      referralCode: 'maakodu20'
    });
    expect(validRes.status).toBe(200);
    expect(validRes.body.valid).toBe(true);
    expect(validRes.body.discountPercent).toBe(20);
    expect(validRes.body.finalCents).toBe(2320);

    const annualOnlyOnMonthly = await request(app).post('/api/billing/validate-code').send({
      planId: 'pro_monthly',
      referralCode: 'KEVAD2026'
    });
    expect(annualOnlyOnMonthly.status).toBe(200);
    expect(annualOnlyOnMonthly.body.valid).toBe(false);
    expect(annualOnlyOnMonthly.body.finalCents).toBe(590);

    const trialCodeRes = await request(app).post('/api/billing/validate-code').send({
      planId: 'pro_annual',
      referralCode: 'TRIAL15'
    });
    expect(trialCodeRes.status).toBe(200);
    expect(trialCodeRes.body.valid).toBe(true);
    expect(trialCodeRes.body.discountPercent).toBe(15);
    expect(trialCodeRes.body.finalCents).toBe(2465);
  });

  it('rejects incomplete checkout payloads with 400 and returns honest 503 when merchant keys are unset', async () => {
    const billingService = createBillingService({ env: {} });
    const app = createApp({ billingService });

    const invalidRes = await request(app).post('/api/billing/checkout').send({
      planId: 'pro_annual',
      paymentMethod: 'swedbank',
      customerEmail: 'not-an-email',
      acceptedTerms: false,
      acceptedWithdrawalWaiver: true,
      language: 'et'
    });
    expect(invalidRes.status).toBe(400);

    const unconfiguredRes = await request(app).post('/api/billing/checkout').send({
      planId: 'pro_annual',
      paymentMethod: 'lhv',
      customerEmail: 'aednik@naide.ee',
      acceptedTerms: true,
      acceptedWithdrawalWaiver: true,
      language: 'et'
    });
    expect(unconfiguredRes.status).toBe(503);
    expect(unconfiguredRes.body.code).toBe('GATEWAY_NOT_CONFIGURED');
  });

  it('creates signed Montonio bank-link session, verifies HS256 webhook, and rejects forged signatures', async () => {
    const secret = 'test-montonio-secret-key-0123456789abcdef';
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({ paymentUrl: 'https://sandbox-payments.montonio.com/pay/test-123' })
    })) as unknown as typeof fetch;

    const billingService = createBillingService({
      env: {
        MONTONIO_ACCESS_KEY: 'test-access-key',
        MONTONIO_SECRET_KEY: secret,
        MONTONIO_SANDBOX: 'true',
        APP_URL: 'https://kulv.ee'
      },
      fetchImpl: mockFetch,
      now: () => 1_780_000_000_000
    });
    const app = createApp({ billingService });

    const initRes = await request(app).post('/api/billing/checkout').send({
      planId: 'pro_annual',
      paymentMethod: 'swedbank',
      customerEmail: 'mari@kulv.ee',
      referralCode: 'MAAKODU20',
      acceptedTerms: true,
      acceptedWithdrawalWaiver: true,
      language: 'et'
    });

    expect(initRes.status).toBe(201);
    expect(initRes.body.provider).toBe('montonio');
    expect(initRes.body.amountCents).toBe(2320);
    expect(initRes.body.paymentUrl).toBe('https://sandbox-payments.montonio.com/pay/test-123');
    const merchantReference = initRes.body.merchantReference as string;

    // Forged webhook with wrong secret must fail with 401
    const forgedJwt = signHs256Jwt(
      { merchantReference, paymentStatus: 'PAID', grandTotal: 23.2 },
      'wrong-secret',
      600,
      1_780_000_000
    );
    const forgedRes = await request(app)
      .post('/api/webhooks/montonio')
      .send({ orderToken: forgedJwt });
    expect(forgedRes.status).toBe(401);

    // Valid HS256 webhook updates verified order status to paid
    const validJwt = signHs256Jwt(
      { merchantReference, paymentStatus: 'PAID', grandTotal: 23.2 },
      secret,
      600,
      1_780_000_000
    );
    const webhookRes = await request(app)
      .post('/api/webhooks/montonio')
      .send({ orderToken: validJwt });
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.body.status).toBe('paid');

    // Order status verification route confirms paid status
    const statusRes = await request(app).get(`/api/billing/order/${merchantReference}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status).toBe('paid');
    expect(statusRes.body.planId).toBe('pro_annual');
  });

  it('verifies MakeCommerce SHA-512 MAC webhooks and rejects tampered bodies', async () => {
    const mcSecret = 'test-makecommerce-secret-987654321';
    const billingService = createBillingService({
      env: {
        MAKECOMMERCE_SHOP_ID: 'shop-ee-1',
        MAKECOMMERCE_SECRET_KEY: mcSecret,
        MAKECOMMERCE_TEST_MODE: 'true'
      }
    });
    const app = createApp({ billingService });

    const payloadJson = JSON.stringify({
      reference: 'KULV-TESTORDER-1234',
      status: 'COMPLETED',
      amount: '29.00',
      merchant_data: 'pro_annual'
    });
    const validMac = computeMakeCommerceMac(payloadJson, mcSecret);

    const tamperedRes = await request(app).post('/api/webhooks/makecommerce').send({
      json: payloadJson.replace('29.00', '0.01'),
      mac: validMac
    });
    expect(tamperedRes.status).toBe(401);

    const okRes = await request(app).post('/api/webhooks/makecommerce').send({
      json: payloadJson,
      mac: validMac
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.status).toBe('paid');
  });
});
