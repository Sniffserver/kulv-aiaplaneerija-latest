// @vitest-environment node
import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createBillingService, isValidEntitlementSecret } from '../billingService.ts';

function signMontonioPaidJwt(secret: string, merchantReference: string, nowMs: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      accessKey: 'montonio-access-key',
      merchantReference,
      paymentStatus: 'PAID',
      grandTotal: 29.0,
      currency: 'EUR',
      exp: Math.floor(nowMs / 1000) + 600
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function makeMockMontonioFetch() {
  return vi.fn(async () => ({
    ok: true,
    status: 201,
    json: async () => ({ paymentUrl: 'https://sandbox-payments.montonio.com/pay/secret-test' })
  })) as unknown as typeof fetch;
}

const VALID_CHECKOUT_INPUT = {
  planId: 'pro_annual' as const,
  paymentMethod: 'swedbank' as const,
  customerEmail: 'gardener@kulv.ee',
  acceptedTerms: true,
  acceptedWithdrawalWaiver: true,
  language: 'en' as const
};

const FIXED_NOW = 1_780_000_000_000;
const MONTONIO_SECRET = 'montonio-webhook-secret-0123456789abcdef';
const VALID_32_PLUS_SECRET = 'kulv-prod-entitlement-secret-32chars-min';
const SHORT_20_CHAR_SECRET = 'too-short-20-char-xy';

describe('F-03: KULV_ENTITLEMENT_SECRET fail-closed enforcement in production', () => {
  it('requires at least 32 characters in isValidEntitlementSecret', () => {
    expect(isValidEntitlementSecret(undefined)).toBe(false);
    expect(isValidEntitlementSecret('')).toBe(false);
    expect(isValidEntitlementSecret(SHORT_20_CHAR_SECRET)).toBe(false);
    expect(isValidEntitlementSecret('a'.repeat(31))).toBe(false);
    expect(isValidEntitlementSecret('a'.repeat(32))).toBe(true);
    expect(isValidEntitlementSecret(VALID_32_PLUS_SECRET)).toBe(true);
  });

  it('fails closed with 503 on checkout and entitlement signing when prod secret is unset', async () => {
    const warnSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const service = createBillingService({
        env: {
          NODE_ENV: 'production',
          MONTONIO_ACCESS_KEY: 'montonio-access-key',
          MONTONIO_SECRET_KEY: MONTONIO_SECRET,
          MONTONIO_SANDBOX: 'true',
          APP_URL: 'https://kulv.ee'
        },
        fetchImpl: makeMockMontonioFetch(),
        now: () => FIXED_NOW
      });

      await expect(service.initiateCheckout(VALID_CHECKOUT_INPUT)).rejects.toMatchObject({
        status: 503,
        code: 'ENTITLEMENT_SECRET_MISSING'
      });

      expect(() =>
        service.processMontonioWebhook(
          signMontonioPaidJwt(MONTONIO_SECRET, 'KULV-PROD-UNSET0001', FIXED_NOW)
        )
      ).toThrow(/missing or shorter than 32 characters in production/i);

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('KULV_ENTITLEMENT_SECRET')
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('fails closed with 503 on checkout and entitlement signing when prod secret is < 32 chars', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const service = createBillingService({
        env: {
          NODE_ENV: 'production',
          KULV_ENTITLEMENT_SECRET: SHORT_20_CHAR_SECRET,
          MONTONIO_ACCESS_KEY: 'montonio-access-key',
          MONTONIO_SECRET_KEY: MONTONIO_SECRET,
          MONTONIO_SANDBOX: 'true',
          APP_URL: 'https://kulv.ee'
        },
        fetchImpl: makeMockMontonioFetch(),
        now: () => FIXED_NOW
      });

      await expect(service.initiateCheckout(VALID_CHECKOUT_INPUT)).rejects.toMatchObject({
        status: 503,
        code: 'ENTITLEMENT_SECRET_MISSING'
      });

      expect(() =>
        service.processMontonioWebhook(
          signMontonioPaidJwt(MONTONIO_SECRET, 'KULV-PROD-SHORT0001', FIXED_NOW)
        )
      ).toThrow(/missing or shorter than 32 characters in production/i);

      expect(service.getReadiness().checks.entitlementSecretConfigured).toBe(false);
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('32')
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('allows checkout and entitlement signing when prod secret is >= 32 chars', async () => {
    const service = createBillingService({
      env: {
        NODE_ENV: 'production',
        KULV_ENTITLEMENT_SECRET: VALID_32_PLUS_SECRET,
        MONTONIO_ACCESS_KEY: 'montonio-access-key',
        MONTONIO_SECRET_KEY: MONTONIO_SECRET,
        MONTONIO_SANDBOX: 'true',
        APP_URL: 'https://kulv.ee'
      },
      fetchImpl: makeMockMontonioFetch(),
      now: () => FIXED_NOW
    });

    const checkout = await service.initiateCheckout(VALID_CHECKOUT_INPUT);
    expect(checkout.status).toBe('pending');
    expect(checkout.paymentUrl).toContain('https://');

    const paid = service.processMontonioWebhook(
      signMontonioPaidJwt(MONTONIO_SECRET, checkout.merchantReference, FIXED_NOW)
    );
    expect(paid.status).toBe('paid');
    expect(typeof paid.entitlementToken).toBe('string');
    expect(service.verifyEntitlementToken(paid.entitlementToken!).valid).toBe(true);
  });

  it('keeps ephemeral fallback in development/test when secret is unset', async () => {
    const service = createBillingService({
      env: {
        NODE_ENV: 'development',
        MONTONIO_ACCESS_KEY: 'montonio-access-key',
        MONTONIO_SECRET_KEY: MONTONIO_SECRET,
        MONTONIO_SANDBOX: 'true',
        APP_URL: 'http://localhost:3000'
      },
      fetchImpl: makeMockMontonioFetch(),
      now: () => FIXED_NOW
    });

    const checkout = await service.initiateCheckout(VALID_CHECKOUT_INPUT);
    expect(checkout.status).toBe('pending');

    const paid = service.processMontonioWebhook(
      signMontonioPaidJwt(MONTONIO_SECRET, checkout.merchantReference, FIXED_NOW)
    );
    expect(paid.status).toBe('paid');
    expect(typeof paid.entitlementToken).toBe('string');
    expect(service.verifyEntitlementToken(paid.entitlementToken!).valid).toBe(true);
  });
});
