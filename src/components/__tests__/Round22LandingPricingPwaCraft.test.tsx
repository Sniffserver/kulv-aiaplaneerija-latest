import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { PublicLandingPricingScreen } from '../../screens/PublicLandingPricingScreen';
import { EstonianSeedStoreLinks } from '../monetization/EstonianSeedStoreLinks';
import { SocialSharePreviewCard } from '../monetization/SocialSharePreviewCard';
import { PwaInstallButton } from '../pwa/PwaInstallButton';
import { PwaLifecycleBanner } from '../pwa/PwaLifecycleBanner';
import type { PwaLifecycleState } from '../../lib/pwa/registerSw';

const mockPwaState: PwaLifecycleState = {
  isStandalone: false,
  isOnline: true,
  canInstall: false,
  isIOS: false,
  updateAvailable: false,
  isUpdating: false
};

vi.mock('../../lib/pwa/registerSw', () => ({
  pwaLifecycle: {
    getState: () => ({ ...mockPwaState }),
    subscribe: () => () => {},
    triggerInstall: vi.fn().mockResolvedValue('accepted'),
    applyUpdate: vi.fn().mockResolvedValue(undefined),
    dismissInstallPrompt: vi.fn()
  }
}));

describe('Round 22 — Public Landing, Pricing Cards, Seed/Share Cards & PWA Herbarium Craft', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.assign(mockPwaState, {
      isStandalone: false,
      isOnline: true,
      canInstall: false,
      isIOS: false,
      updateAvailable: false,
      isUpdating: false
    });
  });

  it('PublicLandingPricingScreen supports one-tap partner code pre-fill into checkout, crop clear, accessible FAQ, and passes axe', async () => {
    const { container } = render(
      <PublicLandingPricingScreen
        language="en"
        isDarkMode={false}
        onEnterApp={vi.fn()}
        onOpenLegal={vi.fn()}
        onToggleLanguage={vi.fn()}
        onToggleDarkMode={vi.fn()}
      />
    );

    // Monthly/Annual segmented toggle uses 44px touch targets & syncs EUR price
    const monthlyBtn = screen.getByTestId('pricing_toggle_monthly');
    expect(monthlyBtn.className).toContain('min-h-[44px]');
    fireEvent.click(monthlyBtn);
    expect(screen.getByTestId('pricing_pro_price_display').textContent).toContain('4.90');

    // Crop search input supports one-tap clear
    const cropInput = screen.getByTestId('landing_partner_crop_input') as HTMLInputElement;
    expect(cropInput.value).toBe('Tomat');
    fireEvent.click(screen.getByTestId('landing_partner_crop_clear_btn'));
    expect(cropInput.value).toBe('');

    // FAQ accordion has proper aria-controls linkage & organic reveal
    const paymentsFaqTrigger = screen.getByTestId('landing_faq_trigger_payments');
    expect(paymentsFaqTrigger.getAttribute('aria-controls')).toBe('faq-panel-payments');
    fireEvent.click(paymentsFaqTrigger);
    expect(paymentsFaqTrigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById('faq-panel-payments')?.className).toContain('kulv-organic-enter');

    // One-tap partner code button opens checkout sheet with code pre-filled
    fireEvent.click(screen.getByTestId('landing_partner_code_KEVAD2026'));
    const referralInput = screen.getByTestId('checkout_referral_input') as HTMLInputElement;
    expect(referralInput.value).toBe('KEVAD2026');
    fireEvent.click(screen.getByTestId('checkout_close_btn'));

    // Footer uses herbarium surface and 44px spring preference controls
    expect(container.querySelector('footer')?.className).toContain('kulv-herbarium-surface');
    expect(screen.getByTestId('landing_footer_language_btn').className).toContain('kulv-spring-press');
    expect(screen.getByTestId('landing_footer_theme_btn').className).toContain('kulv-spring-press');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('EstonianSeedStoreLinks and SocialSharePreviewCard apply herbarium surfaces, 44px spring tiles, dark-mode pairings, and pass axe', async () => {
    const { container: storeContainer } = render(
      <EstonianSeedStoreLinks cropQuery="Tomat" language="en" medium="landing" />
    );
    const storeWrapper = within(storeContainer).getByTestId('estonian_seed_store_links_landing');
    expect(storeWrapper.className).toContain('kulv-herbarium-surface');
    const firstLink = storeContainer.querySelector('a');
    expect(firstLink?.className).toContain('min-h-[44px]');
    expect(firstLink?.className).toContain('kulv-spring-press');
    expect((await axe(storeContainer)).violations).toHaveLength(0);

    const { container: shareContainer } = render(
      <SocialSharePreviewCard language="en" sharePath="/?pricing=1" />
    );
    const shareCard = within(shareContainer).getByTestId('social_share_preview_card');
    expect(shareCard.className).toContain('kulv-spring-card');
    expect(shareCard.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect(within(shareContainer).getByTestId('social_share_native_btn').className).toContain('kulv-spring-press');
    expect(within(shareContainer).getByTestId('social_share_copy_link_btn').className).toContain('kulv-spring-press');
    expect((await axe(shareContainer)).violations).toHaveLength(0);
  });

  it('PwaInstallButton renders herbarium iOS guide sheet with Escape dismissal and passes axe', async () => {
    mockPwaState.isIOS = true;
    const { container } = render(<PwaInstallButton language="en" variant="card" />);

    expect(screen.getByTestId('pwa_install_card').className).toContain('kulv-herbarium-surface');
    const installBtn = screen.getByTestId('pwa_install_inline_btn');
    expect(installBtn.className).toContain('kulv-spring-press');

    fireEvent.click(installBtn);
    const modal = screen.getByTestId('pwa_ios_guide_modal');
    const panel = screen.getByTestId('pwa_ios_guide_panel');
    expect(modal.className).toContain('kulv-backdrop-enter');
    expect(panel.className).toContain('kulv-modal-enter');
    expect(panel.querySelector('.kulv-herbarium-surface')).not.toBeNull();
    expect((await axe(container)).violations).toHaveLength(0);

    // Escape dismisses iOS guide modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('pwa_ios_guide_modal')).toBeNull();
  });

  it('PwaLifecycleBanner renders organic herbarium banners for update, offline, install, and iOS states with zero axe violations', async () => {
    // 1. Update available banner
    mockPwaState.updateAvailable = true;
    const { container: updateContainer, unmount: unmountUpdate } = render(
      <PwaLifecycleBanner language="en" />
    );
    expect(screen.getByTestId('pwa_update_banner').className).toContain('kulv-herbarium-surface');
    expect(screen.getByTestId('pwa_apply_update_btn').className).toContain('kulv-spring-press');
    expect((await axe(updateContainer)).violations).toHaveLength(0);
    unmountUpdate();

    // 2. Offline banner
    mockPwaState.updateAvailable = false;
    mockPwaState.isOnline = false;
    const { container: offlineContainer, unmount: unmountOffline } = render(
      <PwaLifecycleBanner language="en" />
    );
    expect(screen.getByTestId('pwa_offline_banner').className).toContain('kulv-organic-enter');
    expect((await axe(offlineContainer)).violations).toHaveLength(0);
    unmountOffline();

    // 3. Install banner
    mockPwaState.isOnline = true;
    mockPwaState.canInstall = true;
    const { container: installContainer, unmount: unmountInstall } = render(
      <PwaLifecycleBanner language="en" />
    );
    expect(screen.getByTestId('pwa_install_banner').className).toContain('kulv-herbarium-surface');
    expect(screen.getByTestId('pwa_install_btn').className).toContain('kulv-spring-press');
    expect((await axe(installContainer)).violations).toHaveLength(0);
    unmountInstall();

    // 4. iOS install banner with aria-expanded steps toggle
    mockPwaState.canInstall = false;
    mockPwaState.isIOS = true;
    const { container: iosContainer } = render(<PwaLifecycleBanner language="en" />);
    expect(screen.getByTestId('pwa_ios_install_banner').className).toContain('kulv-herbarium-surface');
    const toggleBtn = screen.getByTestId('pwa_ios_guide_toggle_btn');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect((await axe(iosContainer)).violations).toHaveLength(0);
  });
});
