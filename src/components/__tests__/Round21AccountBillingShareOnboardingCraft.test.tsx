import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { EstonianCheckoutSheet } from '../monetization/EstonianCheckoutSheet';
import { EstonianVatReceiptModal } from '../monetization/EstonianVatReceiptModal';
import { CheckoutReturnBanner } from '../monetization/CheckoutReturnBanner';
import { LivePaymentSetupKit } from '../monetization/LivePaymentSetupKit';
import { CloudSyncPanel } from '../account/CloudSyncPanel';
import { ShareGardenModal } from '../garden/ShareGardenModal';
import { SharedGardenViewer } from '../garden/SharedGardenViewer';
import { GuidedTourModal } from '../onboarding/GuidedTourModal';
import { HomeOnboardingChecklist } from '../onboarding/HomeOnboardingChecklist';
import { EstonianLegalCenterModal } from '../legal/EstonianLegalCenterModal';
import { PrivacyStorageNoticeBar } from '../legal/PrivacyStorageNoticeBar';
import { DEFAULT_BILLING_CATALOG } from '../../services/billingClient';
import type { BillingReceiptSummary, BillingReadinessResponse } from '../../types/billing';
import type { SharedGardenRecord } from '../../services/sharedGardenService';
import type { OnboardingProgressSummary } from '../../logic/onboardingPreferences';

const mockUseAuth = vi.fn();
const mockUseCloudSync = vi.fn();
const mockUseGarden = vi.fn();
const mockFetchBillingReadiness = vi.fn();
const mockVerifyCheckoutOrder = vi.fn();
const mockValidateReferralCode = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth()
}));

vi.mock('../../context/CloudSyncContext', () => ({
  useCloudSync: () => mockUseCloudSync()
}));

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => mockUseGarden()
}));

vi.mock('../../services/billingClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/billingClient')>();
  return {
    ...actual,
    fetchBillingReadiness: (...args: unknown[]) => mockFetchBillingReadiness(...args),
    verifyCheckoutOrder: (...args: unknown[]) => mockVerifyCheckoutOrder(...args),
    validateReferralCode: (...args: unknown[]) => mockValidateReferralCode(...args)
  };
});

const SAMPLE_RECEIPT: BillingReceiptSummary = {
  merchantReference: 'KULV-2026-TEST01',
  planId: 'pro_annual',
  currency: 'EUR',
  vatRatePercent: 24,
  originalCents: 2900,
  discountCents: 0,
  netCents: 2339,
  vatCents: 561,
  grossCents: 2900,
  provider: 'montonio',
  paymentMethod: 'swedbank',
  issuedAt: '2026-04-12T10:00:00.000Z',
  expiresAt: '2027-04-12T10:00:00.000Z',
  seller: {
    name: 'KÜLV Aiandus OÜ',
    regCode: '12345678',
    vatNumber: 'EE100000000',
    address: 'Tallinn, Eesti',
    supportEmail: 'tugi@kulv.ee',
    configured: true
  }
};

const SAMPLE_READINESS: BillingReadinessResponse = {
  activeProvider: 'montonio',
  sandboxMode: true,
  gatewayConfigured: true,
  liveReady: false,
  checks: {
    appUrlHttps: true,
    entitlementSecretConfigured: true,
    montonioConfigured: true,
    makeCommerceConfigured: false,
    sellerProfileConfigured: true
  },
  callbacks: {
    publicBaseUrl: 'https://kulv.ee',
    returnUrlTemplate: 'https://kulv.ee/?checkout_order={merchantReference}',
    montonioWebhookUrl: 'https://kulv.ee/api/billing/webhook/montonio',
    makeCommerceWebhookUrl: 'https://kulv.ee/api/billing/webhook/makecommerce'
  },
  seller: SAMPLE_RECEIPT.seller
};

const SAMPLE_SHARED_RECORD: SharedGardenRecord = {
  shareId: 'AbCdEfGh12345678JkLmNpQr',
  title: 'Tartu kevadpeenrad',
  regionLabel: 'Tartu',
  seasonYear: 2026,
  bedCount: 2,
  plantCount: 5,
  updatedAtIso: '2026-04-12T08:00:00.000Z',
  snapshot: {
    yardWidthM: 12,
    yardLengthM: 10,
    beds: [
      {
        id: 'bed-1',
        name: 'Kasvuhoone',
        type: 'greenhouse',
        width: 3,
        length: 4,
        x: 1,
        y: 1,
        rotation: 0,
        coverType: 'greenhouse',
        crops: [
          { plantId: 'tomato', plantName: 'Tomat', plantIcon: '🍅', count: 3 }
        ]
      },
      {
        id: 'bed-2',
        name: 'Ürdipeenar',
        type: 'raised',
        width: 2,
        length: 3,
        x: 6,
        y: 2,
        rotation: 0,
        coverType: 'open',
        crops: [
          { plantId: 'dill', plantName: 'Till', plantIcon: '🌿', count: 2 }
        ]
      }
    ]
  }
};

const SAMPLE_ONBOARDING: OnboardingProgressSummary = {
  completedCount: 1,
  totalCount: 3,
  isAllComplete: false,
  milestones: [
    {
      id: 'bed',
      completed: true,
      titleEt: 'Loo esimene peenar',
      titleEn: 'Create your first bed',
      descriptionEt: 'Lisa aeda peenar või kasvuhoone.',
      descriptionEn: 'Add a bed or greenhouse to your yard.',
      actionEt: 'Ava Aed',
      actionEn: 'Open Garden'
    },
    {
      id: 'location',
      completed: false,
      titleEt: 'Määra asukoht',
      titleEn: 'Set garden location',
      descriptionEt: 'Vaata öökülma aknaid kalendris.',
      descriptionEn: 'Check frost windows in the calendar.',
      actionEt: 'Ava Seaded',
      actionEn: 'Open Settings'
    },
    {
      id: 'activity',
      completed: false,
      titleEt: 'Lisa esimene märge',
      titleEn: 'Log your first note',
      descriptionEt: 'Salvesta aiapäeviku tähelepanek.',
      descriptionEn: 'Save a field journal observation.',
      actionEt: 'Ava Päevik',
      actionEn: 'Open Journal'
    }
  ]
};

describe('Round 21 — Account, Billing, Sharing & Onboarding Herbarium Craft', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockFetchBillingReadiness.mockResolvedValue(SAMPLE_READINESS);
    mockVerifyCheckoutOrder.mockResolvedValue({
      merchantReference: 'KULV-2026-TEST01',
      planId: 'pro_annual',
      status: 'paid',
      amountCents: 2900,
      netCents: 2339,
      vatCents: 561,
      vatRatePercent: 24,
      currency: 'EUR',
      provider: 'montonio',
      paymentMethod: 'swedbank',
      updatedAt: '2026-04-12T10:00:00.000Z',
      seller: SAMPLE_RECEIPT.seller
    });
    mockValidateReferralCode.mockResolvedValue({
      valid: true,
      code: 'KEVAD20',
      partnerName: 'Tallinna Aiaklubi',
      discountPercent: 20,
      planId: 'pro_annual',
      originalCents: 2900,
      discountCents: 580,
      finalCents: 2320,
      vatCents: 449,
      netCents: 1871,
      currency: 'EUR',
      messageEt: 'Sooduskood rakendatud (-20%).',
      messageEn: 'Referral code applied (-20%).'
    });

    mockUseAuth.mockReturnValue({
      user: {
        uid: 'user-1',
        email: 'aednik@kulv.ee',
        displayName: 'Mari Aednik',
        photoURL: null
      },
      isAvailable: true,
      loading: false,
      error: null,
      signInWithGoogle: vi.fn(),
      signOut: vi.fn(),
      clearError: vi.fn()
    });

    mockUseCloudSync.mockReturnValue({
      status: 'synced',
      lastSyncedAt: '2026-04-12T09:15:00.000Z',
      error: null,
      pendingConflict: null,
      cloudPlan: null,
      planSyncStatus: 'idle',
      syncNow: vi.fn(),
      restoreFromCloud: vi.fn(),
      resolveConflictKeepLocal: vi.fn(),
      resolveConflictUseCloud: vi.fn(),
      restoreProByOrderRef: vi.fn().mockResolvedValue({ ok: true, message: 'OK' }),
      syncVerifiedPlanToCloud: vi.fn().mockResolvedValue(true)
    });

    mockUseGarden.mockReturnValue({
      beds: [{ id: 'b1', name: 'Tomatipeenar', type: 'raised', width: 2, length: 3, x: 0, y: 0, rotation: 0, plants: [{ id: 'p1', plantId: 'tomato', x: 0.5, y: 0.5 }] }],
      tasks: [],
      journal: [],
      plants: [{ id: 'tomato', name: 'Tomat', nameEn: 'Tomato', icon: '🍅' }],
      settings: { locationName: 'Tartu', language: 'et' },
      yardPlan: { width: 10, length: 12 },
      language: 'et'
    });
  });

  it('EstonianCheckoutSheet renders herbarium modal shell, synced sticky footer, one-tap referral clear, and passes axe', async () => {
    const { container } = render(
      <EstonianCheckoutSheet
        isOpen
        initialPlanId="pro_annual"
        initialEmail="aednik@kulv.ee"
        language="en"
        catalog={{ ...DEFAULT_BILLING_CATALOG, gatewayConfigured: true, activeProvider: 'montonio' }}
        onClose={vi.fn()}
        onOpenLegal={vi.fn()}
      />
    );

    const backdrop = screen.getByTestId('estonian_checkout_modal');
    const panel = screen.getByTestId('estonian_checkout_panel');
    expect(backdrop.className).toContain('kulv-backdrop-enter');
    expect(panel.className).toContain('kulv-modal-enter');
    expect(panel.querySelector('.kulv-herbarium-surface')).not.toBeNull();

    // Sticky footer syncs with plan selection
    const footerTotal = screen.getByTestId('checkout_footer_total_eur');
    expect(footerTotal.textContent).toContain('29');
    fireEvent.click(screen.getByTestId('checkout_select_monthly'));
    expect(footerTotal.textContent).toContain('5.90');
    fireEvent.click(screen.getByTestId('checkout_select_annual'));
    expect(footerTotal.textContent).toContain('29');

    // Apply and clear referral code with one tap
    fireEvent.change(screen.getByTestId('checkout_referral_input'), { target: { value: 'KEVAD20' } });
    fireEvent.click(screen.getByTestId('checkout_apply_referral_btn'));
    await waitFor(() => {
      expect(screen.getByTestId('checkout_referral_success')).toBeInTheDocument();
    });
    expect(screen.getByTestId('checkout_footer_total_eur').textContent).toContain('23.20');

    fireEvent.click(screen.getByTestId('checkout_clear_referral_btn'));
    expect(screen.queryByTestId('checkout_referral_success')).toBeNull();
    expect(screen.getByTestId('checkout_footer_total_eur').textContent).toContain('29');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('EstonianVatReceiptModal and CheckoutReturnBanner use herbarium craft tokens and pass axe', async () => {
    const { container: receiptContainer } = render(
      <EstonianVatReceiptModal receipt={SAMPLE_RECEIPT} language="en" onClose={vi.fn()} />
    );

    expect(screen.getByTestId('estonian_vat_receipt_modal').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('estonian_vat_receipt_panel').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('vat_receipt_print_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('vat_receipt_gross_amount').className).toContain('text-[var(--kulv-primary-strong,#243D2B)]');

    const receiptResults = await axe(receiptContainer);
    expect(receiptResults.violations).toHaveLength(0);

    const { container: bannerContainer } = render(
      <CheckoutReturnBanner
        merchantReference="KULV-2026-TEST01"
        language="en"
        onDismiss={vi.fn()}
      />
    );
    await waitFor(() => {
      expect(screen.getByTestId('checkout_return_open_receipt_btn')).toBeInTheDocument();
    });
    expect(bannerContainer.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId('checkout_return_open_receipt_btn').className).toContain('kulv-spring-press');

    const bannerResults = await axe(bannerContainer);
    expect(bannerResults.violations).toHaveLength(0);
  });

  it('CloudSyncPanel normalizes order reference input, provides quick clear, and passes axe with LivePaymentSetupKit', async () => {
    const { container } = render(
      <CloudSyncPanel
        language="en"
        localCounts={{ beds: 3, tasks: 5, journal: 2 }}
        onOpenPricing={vi.fn()}
      />
    );

    expect(screen.getByTestId('cloud_sync_panel').className).toContain('kulv-herbarium-surface');
    fireEvent.click(screen.getByTestId('cloud_restore_order_toggle'));
    const refInput = screen.getByTestId('cloud_restore_order_input') as HTMLInputElement;
    fireEvent.change(refInput, { target: { value: '  kulv-2026-ab12  ' } });
    expect(refInput.value).toBe('KULV-2026-AB12');

    fireEvent.click(screen.getByTestId('cloud_restore_order_clear_btn'));
    expect(refInput.value).toBe('');

    const panelResults = await axe(container);
    expect(panelResults.violations).toHaveLength(0);

    const { container: kitContainer } = render(<LivePaymentSetupKit language="en" defaultOpen />);
    await waitFor(() => {
      expect(within(kitContainer).getByTestId('live_payment_setup_body')).toBeInTheDocument();
    });
    expect(within(kitContainer).getByTestId('live_payment_setup_toggle').className).toContain('kulv-spring-press');
    expect(within(kitContainer).getByTestId('live_payment_setup_body').className).toContain('kulv-organic-enter');

    const kitResults = await axe(kitContainer);
    expect(kitResults.violations).toHaveLength(0);
  });

  it('ShareGardenModal and SharedGardenViewer support herbarium craft + bidirectional interactive bed highlight and pass axe', async () => {
    const { container: shareContainer } = render(
      <ShareGardenModal isOpen onClose={vi.fn()} onPreviewShare={vi.fn()} />
    );
    expect(screen.getByTestId('share_garden_modal').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('share_garden_panel').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('share_garden_panel').querySelector('.kulv-herbarium-surface')).not.toBeNull();

    const shareResults = await axe(shareContainer);
    expect(shareResults.violations).toHaveLength(0);

    const { container: viewerContainer } = render(
      <SharedGardenViewer
        shareId={SAMPLE_SHARED_RECORD.shareId}
        language="en"
        onExitShare={vi.fn()}
        initialRecord={SAMPLE_SHARED_RECORD}
      />
    );
    expect(screen.getByTestId('shared_garden_header').className).toContain('kulv-herbarium-surface');

    // Click SVG bed -> highlights matching bed card and reveals clear selection button
    fireEvent.click(screen.getByTestId('shared_map_bed_bed-1'));
    expect(screen.getByTestId('shared_bed_card_bed-1').getAttribute('data-selected')).toBe('true');
    expect(screen.getByTestId('shared_clear_bed_selection_btn')).toBeInTheDocument();

    // Clear selection restores neutral state
    fireEvent.click(screen.getByTestId('shared_clear_bed_selection_btn'));
    expect(screen.getByTestId('shared_bed_card_bed-1').getAttribute('data-selected')).toBe('false');
    expect(screen.queryByTestId('shared_clear_bed_selection_btn')).toBeNull();

    const viewerResults = await axe(viewerContainer);
    expect(viewerResults.violations).toHaveLength(0);
  });

  it('GuidedTourModal, HomeOnboardingChecklist, EstonianLegalCenterModal, and PrivacyStorageNoticeBar share herbarium craft and pass axe', async () => {
    const { container: tourContainer } = render(
      <GuidedTourModal isOpen language="en" onClose={vi.fn()} onComplete={vi.fn()} />
    );
    expect(screen.getByTestId('guided_tour_backdrop').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('guided_tour_modal').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('guided_tour_modal').querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(screen.getByTestId('guided_tour_next_btn').className).toContain('kulv-spring-press');
    fireEvent.click(screen.getByTestId('guided_tour_next_btn'));
    expect(screen.getByTestId('guided_tour_step_indicator').textContent).toContain('Step 2 of 3');
    expect((await axe(tourContainer)).violations).toHaveLength(0);

    const { container: checklistContainer } = render(
      <HomeOnboardingChecklist
        progress={SAMPLE_ONBOARDING}
        language="en"
        onAction={vi.fn()}
        onStartTour={vi.fn()}
        onDismiss={vi.fn()}
      />
    );
    const checklist = screen.getByTestId('home_onboarding_checklist');
    expect(checklist.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(checklist.querySelector('.kulv-check-bloom')).not.toBeNull();
    expect(screen.getByTestId('onboarding_step_bed').className).toContain('kulv-spring-card');
    expect((await axe(checklistContainer)).violations).toHaveLength(0);

    const onSelectTab = vi.fn();
    const { container: legalContainer } = render(
      <EstonianLegalCenterModal
        isOpen
        activeTab="privacy"
        language="en"
        onSelectTab={onSelectTab}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByTestId('estonian_legal_modal').className).toContain('kulv-backdrop-enter');
    expect(screen.getByTestId('estonian_legal_panel').className).toContain('kulv-modal-enter');
    expect(screen.getByTestId('legal_tab_privacy').className).toContain('min-h-[44px]');
    fireEvent.keyDown(within(legalContainer).getByRole('tablist'), { key: 'ArrowRight' });
    expect(onSelectTab).toHaveBeenCalledWith('terms');
    expect((await axe(legalContainer)).violations).toHaveLength(0);

    const { container: noticeContainer } = render(
      <PrivacyStorageNoticeBar language="en" onOpenLegal={vi.fn()} />
    );
    expect(screen.getByTestId('gdpr_storage_notice_bar').className).toContain('kulv-herbarium-surface');
    expect(screen.getByTestId('gdpr_notice_accept_btn').className).toContain('min-h-[44px]');
    expect(screen.getByTestId('gdpr_notice_accept_btn').className).toContain('kulv-spring-press');
    expect((await axe(noticeContainer)).violations).toHaveLength(0);
  });
});
