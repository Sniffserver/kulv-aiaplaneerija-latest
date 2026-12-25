import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { EstonianLegalCenterModal } from '../legal/EstonianLegalCenterModal';
import { EstonianCheckoutSheet } from '../monetization/EstonianCheckoutSheet';
import { CheckoutReturnBanner } from '../monetization/CheckoutReturnBanner';
import { LivePaymentSetupKit } from '../monetization/LivePaymentSetupKit';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import {
  clearBillingReadinessCache,
  DEFAULT_BILLING_CATALOG
} from '../../services/billingClient';
import type { BillingReadinessResponse, BillingSellerProfile } from '../../types/billing';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    authReady: true,
    isAvailable: false,
    isSigningIn: false,
    authError: null,
    signInWithGoogle: vi.fn(),
    signOutUser: vi.fn(),
    clearAuthError: vi.fn()
  })
}));

const mockSyncVerifiedPlanToCloud = vi.fn(async () => false);

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => ({
    syncVerifiedPlanToCloud: mockSyncVerifiedPlanToCloud
  })
}));

const CONFIGURED_SELLER: BillingSellerProfile = {
  name: 'KÜLV Aiandus OÜ',
  regCode: '16999888',
  vatNumber: 'EE102777888',
  address: 'Telliskivi 60a, 10412 Tallinn, Eesti',
  supportEmail: 'arved@kulv.ee',
  configured: true
};

const FULL_READINESS_PAYLOAD: BillingReadinessResponse = {
  activeProvider: 'montonio',
  sandboxMode: false,
  gatewayConfigured: true,
  liveReady: true,
  checks: {
    appUrlHttps: true,
    entitlementSecretConfigured: true,
    montonioConfigured: true,
    makeCommerceConfigured: false,
    sellerProfileConfigured: true
  },
  platformChecks: {
    geminiConfigured: true,
    weatherConfigured: false,
    corsConfigured: true,
    sellerVatComplete: true
  },
  callbacks: {
    publicBaseUrl: 'https://kulv.ee',
    returnUrlTemplate: 'https://kulv.ee/#checkout-return?ref={merchantReference}',
    montonioWebhookUrl: 'https://kulv.ee/api/webhooks/montonio',
    makeCommerceWebhookUrl: 'https://kulv.ee/api/webhooks/makecommerce'
  },
  seller: CONFIGURED_SELLER
};

describe('Round 49 — Launch Readiness: Billing, Legal & Operator Setup', () => {
  beforeEach(() => {
    clearBillingReadinessCache();
    mockSyncVerifiedPlanToCloud.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    clearBillingReadinessCache();
  });

  it('hydrates EstonianLegalCenterModal with live Estonian OÜ metadata, KMKR, GDPR jump, and 14-day withdrawal tools with zero axe violations', async () => {
    const onOpenDataSettings = vi.fn();
    const onClose = vi.fn();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText }
    });

    const { container, rerender } = render(
      <EstonianLegalCenterModal
        isOpen
        activeTab="contact"
        language="et"
        seller={CONFIGURED_SELLER}
        onSelectTab={vi.fn()}
        onOpenDataSettings={onOpenDataSettings}
        onClose={onClose}
      />
    );

    expect(screen.getByTestId('legal_merchant_verified')).toBeTruthy();
    expect(screen.getByTestId('legal_seller_name').textContent).toBe('KÜLV Aiandus OÜ');
    expect(screen.getByTestId('legal_seller_reg_code').textContent).toBe('16999888');
    expect(screen.getByTestId('legal_seller_vat_number').textContent).toBe('EE102777888');
    expect(screen.getByTestId('legal_seller_address').textContent).toContain('Telliskivi 60a');
    expect(screen.getByTestId('legal_seller_support_email').getAttribute('href')).toBe(
      'mailto:arved@kulv.ee'
    );
    expect((await axe(container)).violations).toHaveLength(0);

    rerender(
      <EstonianLegalCenterModal
        isOpen
        activeTab="privacy"
        language="et"
        seller={CONFIGURED_SELLER}
        onSelectTab={vi.fn()}
        onOpenDataSettings={onOpenDataSettings}
        onClose={onClose}
      />
    );

    const dataBtn = screen.getByTestId('legal_open_data_settings_btn');
    fireEvent.click(dataBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenDataSettings).toHaveBeenCalledTimes(1);

    rerender(
      <EstonianLegalCenterModal
        isOpen
        activeTab="terms"
        language="en"
        seller={CONFIGURED_SELLER}
        onSelectTab={vi.fn()}
        onClose={onClose}
      />
    );

    expect(screen.getByTestId('legal_withdrawal_mailto_link').getAttribute('href')).toContain(
      'mailto:arved@kulv.ee?'
    );
    fireEvent.click(screen.getByTestId('legal_copy_withdrawal_btn'));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining('KÜLV Aiandus OÜ'));
    });
    expect((await axe(container)).violations).toHaveLength(0);
  });

  it('shows calm preview/sandbox disclosures in EstonianCheckoutSheet and hides them when live', async () => {
    const { container, rerender } = render(
      <EstonianCheckoutSheet
        isOpen
        initialPlanId="pro_annual"
        language="en"
        catalog={{ ...DEFAULT_BILLING_CATALOG, gatewayConfigured: false, sandboxMode: true }}
        seller={CONFIGURED_SELLER}
        onClose={vi.fn()}
        onOpenLegal={vi.fn()}
      />
    );

    expect(screen.getByTestId('checkout_mode_notice').textContent).toMatch(/Checkout preview/i);
    expect(screen.getByTestId('checkout_vat_assurance').textContent).toContain('KÜLV Aiandus OÜ');
    expect((await axe(container)).violations).toHaveLength(0);

    rerender(
      <EstonianCheckoutSheet
        isOpen
        initialPlanId="pro_annual"
        language="et"
        catalog={{
          ...DEFAULT_BILLING_CATALOG,
          activeProvider: 'montonio',
          gatewayConfigured: true,
          sandboxMode: true
        }}
        seller={CONFIGURED_SELLER}
        onClose={vi.fn()}
        onOpenLegal={vi.fn()}
      />
    );

    expect(screen.getByTestId('checkout_mode_notice').textContent).toMatch(/Testrežiim/i);

    rerender(
      <EstonianCheckoutSheet
        isOpen
        initialPlanId="pro_annual"
        language="et"
        catalog={{
          ...DEFAULT_BILLING_CATALOG,
          activeProvider: 'montonio',
          gatewayConfigured: true,
          sandboxMode: false
        }}
        seller={CONFIGURED_SELLER}
        onClose={vi.fn()}
        onOpenLegal={vi.fn()}
      />
    );

    expect(screen.queryByTestId('checkout_mode_notice')).toBeNull();
  });

  it('supports pending auto-polling, manual re-check, and copy/support controls in CheckoutReturnBanner', async () => {
    let callCount = 0;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      callCount += 1;
      if (callCount === 1) {
        return new Response(
          JSON.stringify({
            merchantReference: 'KULV-2026-POLL01',
            planId: 'pro_annual',
            status: 'pending',
            amountCents: 2900,
            currency: 'EUR',
            provider: 'montonio',
            updatedAt: '2026-05-01T10:00:00.000Z',
            seller: CONFIGURED_SELLER
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          merchantReference: 'KULV-2026-POLL01',
          planId: 'pro_annual',
          status: 'paid',
          amountCents: 2900,
          netCents: 2339,
          vatCents: 561,
          vatRatePercent: 24,
          currency: 'EUR',
          provider: 'montonio',
          paymentMethod: 'swedbank',
          updatedAt: '2026-05-01T10:00:05.000Z',
          expiresAt: '2027-05-01T10:00:05.000Z',
          seller: CONFIGURED_SELLER
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const onPlanVerified = vi.fn();
    render(
      <CheckoutReturnBanner
        merchantReference="KULV-2026-POLL01"
        language="en"
        pendingPollIntervalMs={40}
        onDismiss={vi.fn()}
        onPlanVerified={onPlanVerified}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('checkout_return_recheck_btn')).toBeTruthy();
    });
    expect(screen.getByTestId('checkout_return_support_link').getAttribute('href')).toContain(
      'mailto:arved@kulv.ee'
    );

    await waitFor(() => {
      expect(screen.getByTestId('checkout_return_open_receipt_btn')).toBeTruthy();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(onPlanVerified).toHaveBeenCalledTimes(1);
  });

  it('renders full 7-check read-only Operator Launch Readiness Kit with zero secret inputs and zero axe violations', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(FULL_READINESS_PAYLOAD), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    const { container } = render(<LivePaymentSetupKit language="en" defaultOpen />);

    await waitFor(() => {
      expect(screen.getByTestId('live_payment_readiness_score').textContent).toContain(
        '6 / 7 launch checks configured'
      );
    });

    expect(screen.getByTestId('readiness_row_gateway')).toBeTruthy();
    expect(screen.getByTestId('readiness_row_seller_vat').textContent).toContain('EE102777888');
    expect(screen.getByTestId('readiness_row_gemini_ai')).toBeTruthy();
    expect(screen.getByTestId('readiness_row_weather_api').textContent).toContain('Fallback');
    expect(screen.getByTestId('readiness_row_cors_origins')).toBeTruthy();
    expect(container.querySelectorAll('input')).toHaveLength(0);
    expect((await axe(container)).violations).toHaveLength(0);
  });

  it('displays live configured Estonian merchant entity and support email in PublicLandingPricingScreen footer from public catalog without calling admin readiness', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/billing/readiness')) {
        return new Response(JSON.stringify({ error: 'Admin privileges required.', code: 'ADMIN_REQUIRED' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return new Response(
        JSON.stringify({
          ...DEFAULT_BILLING_CATALOG,
          seller: FULL_READINESS_PAYLOAD.seller
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    });

    render(
      <PublicLandingPricingScreen
        language="et"
        isDarkMode={false}
        onEnterApp={vi.fn()}
        onOpenLegal={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('landing_footer_merchant_meta').textContent).toContain(
        'KÜLV Aiandus OÜ (reg. 16999888)'
      );
    });
    expect(screen.getByTestId('landing_footer_support_email').getAttribute('href')).toBe(
      'mailto:arved@kulv.ee'
    );
    const calledReadiness = fetchSpy.mock.calls.some(([input]) =>
      String(input).includes('/api/billing/readiness')
    );
    expect(calledReadiness).toBe(false);
  });
});
