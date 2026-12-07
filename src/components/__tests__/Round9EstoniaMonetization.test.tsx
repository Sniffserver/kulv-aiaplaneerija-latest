import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import { EstonianLegalCenterModal } from '../legal/EstonianLegalCenterModal';
import { buildEstonianStoreSearchUrl, ESTONIAN_SEED_STORES } from '../../data/estonianSeedStores';

describe('Round 9: Estonia Monetization, Seed Partners & GDPR Legal QA', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/billing/plans')) {
          return new Response(
            JSON.stringify({
              currency: 'EUR',
              vatRatePercent: 24,
              activeProvider: 'unconfigured',
              sandboxMode: true,
              gatewayConfigured: false,
              plans: [
                {
                  id: 'free',
                  nameEt: 'KÜLV Tasuta',
                  nameEn: 'KÜLV Free',
                  priceCents: 0,
                  currency: 'EUR',
                  vatRatePercent: 24,
                  interval: 'forever',
                  monthlyEquivalentCents: 0,
                  aiClinicMonthlyLimit: 3,
                  maxBeds: 2
                },
                {
                  id: 'pro_monthly',
                  nameEt: 'KÜLV Pro Kuumakse',
                  nameEn: 'KÜLV Pro Monthly',
                  priceCents: 490,
                  currency: 'EUR',
                  vatRatePercent: 24,
                  interval: 'month',
                  monthlyEquivalentCents: 490,
                  aiClinicMonthlyLimit: 30,
                  maxBeds: null
                },
                {
                  id: 'pro_annual',
                  nameEt: 'KÜLV Pro Aastapass',
                  nameEn: 'KÜLV Pro Annual',
                  priceCents: 2900,
                  currency: 'EUR',
                  vatRatePercent: 24,
                  interval: 'year',
                  monthlyEquivalentCents: 242,
                  aiClinicMonthlyLimit: 30,
                  maxBeds: null
                }
              ],
              paymentMethods: [
                {
                  id: 'swedbank',
                  label: 'Swedbank',
                  labelEn: 'Swedbank',
                  montonioProviderCode: 'HABAEE2X',
                  makeCommerceMethod: 'swedbank',
                  kind: 'bank_link'
                },
                {
                  id: 'lhv',
                  label: 'LHV',
                  labelEn: 'LHV',
                  montonioProviderCode: 'LHVBEE22',
                  makeCommerceMethod: 'lhv',
                  kind: 'bank_link'
                },
                {
                  id: 'card',
                  label: 'Pangakaart / Apple Pay / Google Pay',
                  labelEn: 'Card / Apple Pay / Google Pay',
                  montonioProviderCode: null,
                  makeCommerceMethod: 'visa',
                  kind: 'card'
                }
              ]
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }

        if (url.includes('/api/billing/validate-code')) {
          return new Response(
            JSON.stringify({
              valid: true,
              code: 'MAAKODU20',
              partnerName: 'Maakodu lugejasoodustus',
              discountPercent: 20,
              planId: 'pro_annual',
              originalCents: 2900,
              discountCents: 580,
              finalCents: 2320,
              vatCents: 449,
              netCents: 1871,
              currency: 'EUR',
              messageEt: 'Maakodu lugejasoodustus: -20% rakendatud!',
              messageEn: 'Maakodu lugejasoodustus: 20% discount applied!'
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }

        if (url.includes('/api/billing/checkout')) {
          return new Response(
            JSON.stringify({
              error: 'Gateway not configured yet.',
              code: 'GATEWAY_NOT_CONFIGURED'
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        }

        return new Response(JSON.stringify({}), { status: 404 });
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds safe HTTPS UTM search links for all curated Estonian seed & garden retailers', () => {
    expect(ESTONIAN_SEED_STORES).toHaveLength(5);
    for (const store of ESTONIAN_SEED_STORES) {
      const urlStr = buildEstonianStoreSearchUrl(store.id, 'Kirsstomat', 'shopping_list');
      const parsed = new URL(urlStr);
      expect(parsed.protocol).toBe('https:');
      expect(parsed.origin).toBe(store.origin);
      expect(parsed.searchParams.get('utm_source')).toBe('kulv');
      expect(parsed.searchParams.get('utm_medium')).toBe('shopping_list');
      expect(parsed.searchParams.get(store.queryParam)).toBe('Kirsstomat');
    }
  });

  it('renders PublicLandingPricingScreen in Estonian with zero axe violations and completes referral + bank checkout flow', async () => {
    const onEnterApp = vi.fn();
    const onOpenLegal = vi.fn();
    const { container } = render(
      <PublicLandingPricingScreen
        language="et"
        isDarkMode={false}
        onEnterApp={onEnterApp}
        onOpenLegal={onOpenLegal}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );

    expect(screen.getByTestId('public_landing_screen')).toBeInTheDocument();
    expect(screen.getByTestId('pricing_pro_price_display')).toHaveTextContent('29,00 €');

    // Switch to monthly pricing
    fireEvent.click(screen.getByTestId('pricing_toggle_monthly'));
    expect(screen.getByTestId('pricing_pro_price_display')).toHaveTextContent('4,90 €');

    // Switch back to annual and open Estonian checkout modal
    fireEvent.click(screen.getByTestId('pricing_toggle_annual'));
    fireEvent.click(screen.getByTestId('pricing_pro_cta_btn'));
    expect(screen.getByTestId('estonian_checkout_modal')).toBeInTheDocument();

    // Apply MAAKODU20 referral code
    fireEvent.change(screen.getByTestId('checkout_referral_input'), {
      target: { value: 'MAAKODU20' }
    });
    fireEvent.click(screen.getByTestId('checkout_apply_referral_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('checkout_referral_success')).toBeInTheDocument();
    });
    expect(screen.getByTestId('checkout_total_eur')).toHaveTextContent('23,20 €');

    // Select LHV bank, fill email, accept Estonian legal checkboxes, submit
    fireEvent.click(screen.getByTestId('checkout_bank_lhv'));
    fireEvent.change(screen.getByTestId('checkout_email_input'), {
      target: { value: 'aednik@naide.ee' }
    });
    fireEvent.click(screen.getByTestId('checkout_accept_terms'));
    fireEvent.click(screen.getByTestId('checkout_accept_withdrawal'));
    fireEvent.click(screen.getByTestId('checkout_submit_btn'));

    await waitFor(() => {
      expect(screen.getByTestId('checkout_error_banner')).toBeInTheDocument();
    });
    expect(screen.getByTestId('checkout_error_banner').textContent).toContain('Montonio');

    fireEvent.click(screen.getByTestId('checkout_close_btn'));
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('renders EstonianLegalCenterModal across GDPR, Terms, Cookies, and Contact tabs with zero axe violations', async () => {
    const Wrapper: React.FC = () => {
      const [tab, setTab] = React.useState<'privacy' | 'terms' | 'cookies' | 'contact'>('privacy');
      return (
        <EstonianLegalCenterModal
          isOpen
          activeTab={tab}
          language="et"
          onSelectTab={setTab}
          onClose={vi.fn()}
        />
      );
    };

    const { container } = render(<Wrapper />);
    expect(screen.getByTestId('legal_panel_privacy')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('legal_tab_terms'));
    expect(screen.getByTestId('legal_panel_terms')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('legal_tab_cookies'));
    expect(screen.getByTestId('legal_panel_cookies')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('legal_tab_contact'));
    expect(screen.getByTestId('legal_panel_contact')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
