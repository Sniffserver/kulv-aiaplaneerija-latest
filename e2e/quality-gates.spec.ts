import { test, expect } from '@playwright/test';
import { mockWeatherApis, navigateToScreen, openSettingsModal } from './helpers';

test.describe('Phase 7 — Offline PWA, Mobile Responsiveness & Phase 6 UX Gates', () => {
  test.beforeEach(async ({ page }) => {
    await mockWeatherApis(page);
  });

  test('PWA manifest, precache manifest, stamped service worker, and offline reload work end-to-end', async ({
    page,
    context
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 1. Validate Web App Manifest compliance
    const manifestResp = await page.request.get('/manifest.json');
    expect(manifestResp.status()).toBe(200);
    const manifest = await manifestResp.json();
    expect(manifest.id).toBeTruthy();
    expect(manifest.name).toBeTruthy();
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.display).toBe('standalone');
    expect(Array.isArray(manifest.icons)).toBe(true);
    const has192 = manifest.icons.some((i: { sizes: string }) => i.sizes === '192x192');
    const has512Any = manifest.icons.some(
      (i: { sizes: string; purpose?: string }) => i.sizes === '512x512' && i.purpose === 'any'
    );
    const has512Maskable = manifest.icons.some(
      (i: { sizes: string; purpose?: string }) => i.sizes === '512x512' && i.purpose === 'maskable'
    );
    expect(has192).toBe(true);
    expect(has512Any).toBe(true);
    expect(has512Maskable).toBe(true);

    // 2. Validate production precache-manifest.json and stamped sw.js
    const precacheResp = await page.request.get('/precache-manifest.json');
    expect(precacheResp.status()).toBe(200);
    const precacheEntries = await precacheResp.json();
    expect(Array.isArray(precacheEntries)).toBe(true);
    expect(precacheEntries.length).toBeGreaterThan(5);

    const swResp = await page.request.get('/sw.js');
    expect(swResp.status()).toBe(200);
    const swText = await swResp.text();
    expect(swText).not.toContain('__KULV_BUILD_ID__');

    // 3. Wait for Service Worker registration & control on preview server
    await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return;
      await navigator.serviceWorker.ready;
    });

    // Reload once so the activated SW takes control of the client
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const swControlled = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swControlled).toBe(true);

    // 4. Switch browser context offline and verify app shell still loads and works
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await navigateToScreen(page, 'plants');
      await expect(page.getByTestId('plant_search_field')).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });

  test('Mobile viewport enforces 5-tab bar, More sheet, touch targets, and zero horizontal overflow', async ({
    page,
    browserName: _browserName
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-mobile', 'Mobile responsiveness check');

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Desktop sidebar and desktop-only header buttons are hidden on mobile
    await expect(page.getByTestId('desktop_sidebar')).toBeHidden();
    await expect(page.getByTestId('action_settings')).toBeHidden();

    // Mobile bottom bar has exactly 5 tabs with >= 44px height
    const bottomBar = page.getByTestId('bottom_nav_bar');
    await expect(bottomBar).toBeVisible();
    const tabs = bottomBar.locator('button');
    await expect(tabs).toHaveCount(5);

    for (let i = 0; i < 5; i++) {
      const box = await tabs.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }

    // Open and close the More bottom sheet
    await page.getByTestId('nav_item_more').click();
    await expect(page.getByTestId('mobile_more_sheet')).toBeVisible();
    await page.getByTestId('mobile_more_sheet_close_btn').click();
    await expect(page.getByTestId('mobile_more_sheet')).toBeHidden();

    // Check zero horizontal overflow across core screens on Pixel 7 viewport
    const screens: Array<'home' | 'garden' | 'plants' | 'calendar' | 'journal'> = [
      'home',
      'garden',
      'plants',
      'calendar',
      'journal'
    ];
    for (const screenId of screens) {
      await navigateToScreen(page, screenId);
      const overflowPx = await page.evaluate(() => {
        return Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      });
      expect(overflowPx, `Expected no horizontal overflow on mobile screen "${screenId}"`).toBeLessThanOrEqual(2);
    }
  });

  test('Phase 6 onboarding checklist, 3-step guided tour, and Settings restore flow work cleanly', async ({
    page
  }) => {
    await page.goto('/');

    // Home onboarding checklist visible on fresh session
    const checklist = page.getByTestId('home_onboarding_checklist');
    await expect(checklist).toBeVisible();

    // Launch 3-step guided tour and step through all 3 steps
    await page.getByTestId('onboarding_start_tour_btn').click();
    await expect(page.getByTestId('guided_tour_modal')).toBeVisible();
    await expect(page.getByTestId('guided_tour_step_indicator')).toContainText('1');
    await page.getByTestId('guided_tour_next_btn').click();
    await expect(page.getByTestId('guided_tour_step_indicator')).toContainText('2');
    await page.getByTestId('guided_tour_next_btn').click();
    await expect(page.getByTestId('guided_tour_step_indicator')).toContainText('3');
    await page.getByTestId('guided_tour_finish_btn').click();
    await expect(page.getByTestId('guided_tour_modal')).toBeHidden();

    // Dismiss checklist and verify persistence across reload
    await page.getByTestId('onboarding_dismiss_btn').click();
    await expect(checklist).toBeHidden();

    await page.reload();
    await expect(page.getByTestId('home_onboarding_checklist')).toBeHidden();

    // Restore checklist from Settings
    await openSettingsModal(page);
    await page.getByTestId('settings_restore_checklist_btn').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('home_onboarding_checklist')).toBeVisible();
  });
});
