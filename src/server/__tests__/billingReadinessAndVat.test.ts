// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../server.ts';
import {
  computeEstonianVatBreakdown,
  createBillingService,
  signHs256Jwt
} from '../billingService.ts';

describe('Estonian 24% VAT Breakdown & Live Payment Readiness API', () => {
  it('computes exact 24% Estonian VAT breakdowns where netCents + vatCents === grossCents', () => {
    const annual = computeEstonianVatBreakdown(2900);
    expect(annual.grossCents).toBe(2900);
    expect(annual.netCents + annual.vatCents).toBe(2900);
    expect(annual.netCents).toBe(2339);
    expect(annual.vatCents).toBe(561);

    const discountedAnnual = computeEstonianVatBreakdown(2320);
    expect(discountedAnnual.netCents + discountedAnnual.vatCents).toBe(2320);
    expect(discountedAnnual.netCents).toBe(1871);
    expect(discountedAnnual.vatCents).toBe(449);

    const monthly = computeEstonianVatBreakdown(490);
    expect(monthly.netCents + monthly.vatCents).toBe(490);
    expect(monthly.netCents).toBe(395);
    expect(monthly.vatCents).toBe(95);

    const zero = computeEstonianVatBreakdown(0);
    expect(zero).toEqual({ netCents: 0, vatCents: 0, grossCents: 0 });
  });

  it('rejects unauthenticated /api/billing/readiness with 403 ADMIN_REQUIRED and exposes public seller on /api/billing/plans', async () => {
    const billingService = createBillingService({
      env: {
        BILLING_SELLER_NAME: 'KÜLV Aiandus OÜ',
        BILLING_SELLER_REG_CODE: '16999888',
        BILLING_SELLER_VAT_NUMBER: 'EE102777888',
        BILLING_SELLER_ADDRESS: 'Telliskivi 60a, 10412 Tallinn, Eesti',
        BILLING_SUPPORT_EMAIL: 'arved@kulv.ee'
      }
    });
    const app = createApp({ billingService });

    const unauthRes = await request(app).get('/api/billing/readiness');
    expect(unauthRes.status).toBe(403);
    expect(unauthRes.body.code).toBe('ADMIN_REQUIRED');
    expect(unauthRes.body.checks).toBeUndefined();
    expect(unauthRes.body.callbacks).toBeUndefined();

    const catalogRes = await request(app).get('/api/billing/plans');
    expect(catalogRes.status).toBe(200);
    expect(catalogRes.body.seller).toEqual({
      name: 'KÜLV Aiandus OÜ',
      regCode: '16999888',
      vatNumber: 'EE102777888',
      address: 'Telliskivi 60a, 10412 Tallinn, Eesti',
      supportEmail: 'arved@kulv.ee',
      configured: true
    });
    expect(catalogRes.body.checks).toBeUndefined();
    expect(catalogRes.body.platformChecks).toBeUndefined();
  });

  it('reports unconfigured live payment readiness honestly to authorized admins with Cache-Control: no-store', async () => {
    const prevToken = process.env.ADMIN_METRICS_TOKEN;
    process.env.ADMIN_METRICS_TOKEN = 'test-admin-readiness-token-2026';
    try {
      const billingService = createBillingService({ env: {} });
      const app = createApp({ billingService });

      const res = await request(app)
        .get('/api/billing/readiness')
        .set('X-Kulv-Admin-Token', 'test-admin-readiness-token-2026');
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body.activeProvider).toBe('unconfigured');
      expect(res.body.gatewayConfigured).toBe(false);
      expect(res.body.liveReady).toBe(false);
      expect(res.body.checks.montonioConfigured).toBe(false);
      expect(res.body.checks.makeCommerceConfigured).toBe(false);
      expect(res.body.checks.appUrlHttps).toBe(false);
      expect(res.body.checks.entitlementSecretConfigured).toBe(false);
      expect(res.body.checks.sellerProfileConfigured).toBe(false);
      expect(res.body.callbacks.montonioWebhookUrl).toContain('/api/webhooks/montonio');
      expect(res.body.callbacks.makeCommerceWebhookUrl).toContain('/api/webhooks/makecommerce');
    } finally {
      if (prevToken === undefined) delete process.env.ADMIN_METRICS_TOKEN;
      else process.env.ADMIN_METRICS_TOKEN = prevToken;
    }
  });

  it('never leaks any secret values or key prefixes from /api/billing/readiness', async () => {
    const prevToken = process.env.ADMIN_METRICS_TOKEN;
    process.env.ADMIN_METRICS_TOKEN = 'test-admin-readiness-token-2026';
    try {
      const montonioAccess = 'MONTONIO_ACCESS_SUPER_SECRET_9911';
      const montonioSecret = 'MONTONIO_SECRET_VALUE_8822';
      const mcShopId = 'MC_SHOP_ID_7733';
      const mcSecret = 'MC_SECRET_KEY_6644';
      const entitlementSecret = 'ENTITLEMENT_HMAC_SECRET_5555_0123456';
      const geminiSecret = 'AIzaSySUPER_SECRET_GEMINI_KEY_12345';
      const weatherSecret = 'OPENWEATHER_SUPER_SECRET_67890';

      const billingService = createBillingService({
        env: {
          MONTONIO_ACCESS_KEY: montonioAccess,
          MONTONIO_SECRET_KEY: montonioSecret,
          MONTONIO_SANDBOX: 'false',
          MAKECOMMERCE_SHOP_ID: mcShopId,
          MAKECOMMERCE_SECRET_KEY: mcSecret,
          KULV_ENTITLEMENT_SECRET: entitlementSecret,
          GEMINI_API_KEY: geminiSecret,
          OPENWEATHER_API_KEY: weatherSecret,
          CORS_ORIGINS: 'https://kulv.ee',
          APP_URL: 'https://kulv.ee',
          BILLING_SELLER_NAME: 'KÜLV Aiandus OÜ',
          BILLING_SELLER_REG_CODE: '16999888',
          BILLING_SELLER_VAT_NUMBER: 'EE102777888',
          BILLING_SELLER_ADDRESS: 'Telliskivi 60a, 10412 Tallinn, Eesti',
          BILLING_SUPPORT_EMAIL: 'arved@kulv.ee'
        }
      });
      const app = createApp({ billingService });

      const res = await request(app)
        .get('/api/billing/readiness')
        .set('X-Kulv-Admin-Token', 'test-admin-readiness-token-2026');
      expect(res.status).toBe(200);
      expect(res.body.activeProvider).toBe('montonio');
      expect(res.body.sandboxMode).toBe(false);
      expect(res.body.gatewayConfigured).toBe(true);
      expect(res.body.liveReady).toBe(true);
      expect(res.body.checks.montonioConfigured).toBe(true);
      expect(res.body.checks.makeCommerceConfigured).toBe(true);
      expect(res.body.checks.appUrlHttps).toBe(true);
      expect(res.body.checks.entitlementSecretConfigured).toBe(true);
      expect(res.body.checks.sellerProfileConfigured).toBe(true);
      expect(res.body.platformChecks).toEqual({
        geminiConfigured: true,
        weatherConfigured: true,
        corsConfigured: true,
        sellerVatComplete: true
      });
      expect(res.body.seller.name).toBe('KÜLV Aiandus OÜ');
      expect(res.body.seller.vatNumber).toBe('EE102777888');
      expect(res.body.callbacks.montonioWebhookUrl).toBe('https://kulv.ee/api/webhooks/montonio');

      const serialized = JSON.stringify(res.body);
      expect(serialized).not.toContain(montonioAccess);
      expect(serialized).not.toContain(montonioSecret);
      expect(serialized).not.toContain(mcShopId);
      expect(serialized).not.toContain(mcSecret);
      expect(serialized).not.toContain(entitlementSecret);
      expect(serialized).not.toContain(geminiSecret);
      expect(serialized).not.toContain(weatherSecret);
      expect(serialized).not.toContain('SUPER_SECRET');
      expect(serialized).not.toContain('HMAC_SECRET');
    } finally {
      if (prevToken === undefined) delete process.env.ADMIN_METRICS_TOKEN;
      else process.env.ADMIN_METRICS_TOKEN = prevToken;
    }
  });

  it('sanitizes invalid BILLING_SUPPORT_EMAIL and marks partial seller metadata cleanly', async () => {
    const prevToken = process.env.ADMIN_METRICS_TOKEN;
    process.env.ADMIN_METRICS_TOKEN = 'test-admin-readiness-token-2026';
    try {
      const billingService = createBillingService({
        env: {
          BILLING_SELLER_NAME: 'Roheline Peenar OÜ',
          BILLING_SELLER_REG_CODE: '16444222',
          BILLING_SUPPORT_EMAIL: 'javascript:alert(1)'
        }
      });
      const app = createApp({ billingService });

      const res = await request(app)
        .get('/api/billing/readiness')
        .set('X-Kulv-Admin-Token', 'test-admin-readiness-token-2026');
      expect(res.status).toBe(200);
      expect(res.body.checks.sellerProfileConfigured).toBe(true);
      expect(res.body.platformChecks.sellerVatComplete).toBe(false);
      expect(res.body.platformChecks.geminiConfigured).toBe(false);
      expect(res.body.seller.supportEmail).toBe('abi@kulv.ee');
    } finally {
      if (prevToken === undefined) delete process.env.ADMIN_METRICS_TOKEN;
      else process.env.ADMIN_METRICS_TOKEN = prevToken;
    }
  });

  it('returns full 24% VAT receipt fields from GET /api/billing/order/:ref after verified webhook', async () => {
    const secret = 'test-montonio-secret-key-0123456789abcdef';
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({ paymentUrl: 'https://sandbox-payments.montonio.com/pay/vat-check' })
    })) as unknown as typeof fetch;

    const billingService = createBillingService({
      env: {
        MONTONIO_ACCESS_KEY: 'test-access-key',
        MONTONIO_SECRET_KEY: secret,
        MONTONIO_SANDBOX: 'true',
        APP_URL: 'https://kulv.ee',
        BILLING_SELLER_NAME: 'KÜLV OÜ',
        BILLING_SELLER_REG_CODE: '16555444',
        BILLING_SELLER_VAT_NUMBER: 'EE102555444'
      },
      fetchImpl: mockFetch,
      now: () => 1_780_000_000_000
    });
    const app = createApp({ billingService });

    const initRes = await request(app).post('/api/billing/checkout').send({
      planId: 'pro_annual',
      paymentMethod: 'lhv',
      customerEmail: 'kati@kulv.ee',
      referralCode: 'MAAKODU20',
      acceptedTerms: true,
      acceptedWithdrawalWaiver: true,
      language: 'et'
    });
    expect(initRes.status).toBe(201);
    const merchantReference = initRes.body.merchantReference as string;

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

    const orderRes = await request(app).get(`/api/billing/order/${merchantReference}`);
    expect(orderRes.status).toBe(200);
    expect(orderRes.body.status).toBe('paid');
    expect(orderRes.body.originalCents).toBe(2900);
    expect(orderRes.body.discountCents).toBe(580);
    expect(orderRes.body.amountCents).toBe(2320);
    expect(orderRes.body.netCents).toBe(1871);
    expect(orderRes.body.vatCents).toBe(449);
    expect(orderRes.body.vatRatePercent).toBe(24);
    expect(orderRes.body.paymentMethod).toBe('lhv');
    expect(orderRes.body.issuedAt).toBeTruthy();
    expect(orderRes.body.seller.name).toBe('KÜLV OÜ');
    expect(orderRes.body.seller.vatNumber).toBe('EE102555444');
  });
});
