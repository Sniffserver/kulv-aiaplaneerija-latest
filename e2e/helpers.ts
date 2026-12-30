import { expect, Page } from '@playwright/test';

export type NavScreenId = 'home' | 'garden' | 'plants' | 'calendar' | 'journal' | 'blog';

export const MOCK_OPEN_METEO_RESPONSE = {
  current: {
    temperature_2m: 15.6,
    relative_humidity_2m: 64,
    apparent_temperature: 14.9,
    precipitation: 0,
    weather_code: 2,
    wind_speed_10m: 3.4
  },
  daily: {
    time: [
      '2026-05-15',
      '2026-05-16',
      '2026-05-17',
      '2026-05-18',
      '2026-05-19',
      '2026-05-20',
      '2026-05-21'
    ],
    weather_code: [2, 1, 61, 2, 0, 2, 1],
    temperature_2m_max: [19, 20, 18, 15, 14, 17, 21],
    temperature_2m_min: [8, 9, 7, 2, -1, 4, 10],
    apparent_temperature_min: [7, 8, 6, 1, -2, 3, 9],
    precipitation_sum: [0, 0, 3.2, 0.5, 0, 0, 0],
    precipitation_probability_max: [10, 5, 60, 20, 0, 15, 5]
  },
  hourly: {
    time: ['2026-05-15T09:00', '2026-05-15T12:00', '2026-05-15T15:00'],
    temperature_2m: [13.2, 16.4, 19.0]
  }
};

export async function bypassFirstVisitLanding(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('kulv_landing_seen_v1', '1');
    } catch {
      // Ignore storage errors in restricted contexts
    }
  });
}

export async function mockWeatherApis(page: Page): Promise<void> {
  await bypassFirstVisitLanding(page);
  await page.route('**/api/weather**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        temperature: 14.5,
        humidity: 68,
        description: 'Vahelduv pilvisus',
        windSpeed: 3.2,
        isFrostWarning: false
      })
    });
  });

  await page.context().route(/api\.open-meteo\.com/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_OPEN_METEO_RESPONSE)
    });
  });
}

async function waitForAppShellReady(page: Page): Promise<boolean> {
  await page
    .locator('[data-testid="desktop_sidebar"]:visible, [data-testid="bottom_nav_bar"]:visible')
    .first()
    .waitFor({ state: 'visible', timeout: 10_000 });
  return page.getByTestId('desktop_sidebar').isVisible();
}

/**
 * Navigates to any primary or secondary screen across both desktop (sidebar)
 * and mobile (5-tab bottom bar + slide-up More sheet).
 */
export async function navigateToScreen(page: Page, screenId: NavScreenId): Promise<void> {
  const isDesktop = await waitForAppShellReady(page);

  if (isDesktop) {
    const desktopBtn = page.getByTestId(`desktop_nav_item_${screenId}`);
    await expect(desktopBtn).toBeVisible();
    await desktopBtn.click();
    return;
  }

  // Mobile primary tabs live directly on the 5-tab bottom bar
  if (screenId === 'home' || screenId === 'garden' || screenId === 'plants' || screenId === 'calendar') {
    const mobileBtn = page.getByTestId(`nav_item_${screenId}`);
    await expect(mobileBtn).toBeVisible();
    await mobileBtn.click();
    return;
  }

  // Mobile secondary screens (journal, blog) live inside the slide-up More sheet
  const moreTab = page.getByTestId('nav_item_more');
  await expect(moreTab).toBeVisible();
  await moreTab.click();
  const sheet = page.getByTestId('mobile_more_sheet');
  await expect(sheet).toBeVisible();

  const moreItem = page.getByTestId(`more_nav_${screenId}`);
  await expect(moreItem).toBeVisible();
  await moreItem.click();
  await expect(sheet).toBeHidden();
}

/**
 * Opens SettingsModal across both desktop (top bar icon) and mobile (More bottom sheet).
 */
export async function openSettingsModal(page: Page): Promise<void> {
  const isDesktop = await waitForAppShellReady(page);

  if (isDesktop) {
    const desktopSettingsBtn = page.getByTestId('action_settings');
    await expect(desktopSettingsBtn).toBeVisible();
    await desktopSettingsBtn.click();
    return;
  }

  const moreTab = page.getByTestId('nav_item_more');
  await expect(moreTab).toBeVisible();
  await moreTab.click();
  await expect(page.getByTestId('mobile_more_sheet')).toBeVisible();
  await page.getByTestId('more_action_settings').click();
}

/**
 * Opens the HomeScreen progressive-disclosure "More" drawer (if collapsed)
 * and selects the requested tab.
 */
export async function openHomeMoreDrawerTab(
  page: Page,
  tab: 'overview' | 'season' | 'tools' | 'automation'
): Promise<void> {
  const toggle = page.getByTestId('home_more_drawer_toggle');
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
  const tabBtn = page.getByTestId(`home_more_tab_${tab}`);
  await expect(tabBtn).toBeVisible();
  if ((await tabBtn.getAttribute('aria-selected')) !== 'true') {
    await tabBtn.click();
    await expect(tabBtn).toHaveAttribute('aria-selected', 'true');
  }
}

/**
 * Expands the PlantsCatalogScreen secondary views switcher (if collapsed)
 * so Companion Matrix and Nordic Guilds tabs are visible.
 */
export async function expandPlantsSecondaryViews(page: Page): Promise<void> {
  const toggle = page.getByTestId('plants_secondary_views_toggle');
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
}
