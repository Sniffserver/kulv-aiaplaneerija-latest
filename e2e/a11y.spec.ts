import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  bypassFirstVisitLanding,
  expandPlantsSecondaryViews,
  navigateToScreen as navigateToTab,
  openHomeMoreDrawerTab
} from './helpers';

const MOCK_OPEN_METEO_RESPONSE = {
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

async function assertNoCriticalOrSeriousViolations(page: Page, viewLabel: string) {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((a) => a.effect?.getTiming().iterations !== Infinity);
    await Promise.race([
      Promise.all(finite.map((a) => a.finished.catch(() => {}))),
      new Promise((resolve) => setTimeout(resolve, 400))
    ]);
  });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();

  const violations = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  );

  if (violations.length > 0) {
    console.warn(
      `Axe Accessibility Violations on "${viewLabel}":`,
      JSON.stringify(
        violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes.map((n) => ({ target: n.target, failureSummary: n.failureSummary }))
        })),
        null,
        2
      )
    );
  }

  expect(violations, `Expected 0 critical/serious axe violations on "${viewLabel}"`).toHaveLength(0);
}

async function assertAllVisibleImagesLoaded(page: Page, viewLabel: string) {
  const brokenImages = await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll('img'));
    const broken: string[] = [];
    for (const img of imgs) {
      const style = window.getComputedStyle(img);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      img.scrollIntoView({ block: 'nearest' });
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 2500);
          img.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
          img.addEventListener('error', () => { clearTimeout(timer); resolve(); }, { once: true });
        });
      }
      if (!img.complete || img.naturalWidth === 0) {
        broken.push(img.getAttribute('src') || 'unknown-src');
      }
    }
    return broken;
  });

  expect(brokenImages, `Expected 0 broken images on "${viewLabel}"`).toHaveLength(0);
}



test.describe('KÜLV Accessibility Audit (axe-core WCAG 2.1 AA)', () => {
  test.beforeEach(async ({ page }) => {
    await bypassFirstVisitLanding(page);
    await page.context().route(/api\.open-meteo\.com/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_OPEN_METEO_RESPONSE)
      });
    });
  });

  test('avalik maandumisleht ja hinnakiri on ligipääsetavad', async ({ page }) => {
    await page.goto('/#landing');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'landing');
    await assertNoCriticalOrSeriousViolations(page, 'landing');
  });

  test('avaleht ja pildid on ligipääsetavad', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'home');
    await assertNoCriticalOrSeriousViolations(page, 'home');

    await openHomeMoreDrawerTab(page, 'tools');
    await page.getByTestId('home_deep_dive_tab_climate').click();
    const frostCalBtn = page.getByTestId('frost_toggle_calibrator_btn');
    await expect(frostCalBtn).toBeVisible();
    await frostCalBtn.click();
    await expect(page.getByTestId('frost_inline_calibrator')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'home-frost-microclimate-calibrator');
    await frostCalBtn.click();

    const bulkToggle = page.getByTestId('home_bulk_toggle_btn');
    if (await bulkToggle.isVisible()) {
      await bulkToggle.click();
      await expect(page.getByTestId('home_bulk_action_bar')).toBeVisible();
      await assertNoCriticalOrSeriousViolations(page, 'home-bulk-selection');
      await page.getByTestId('home_bulk_cancel_btn').click();
    }
  });

  test('2D aiakrundiplaan, soojuskaart ja peenra sahtel on ligipääsetavad', async ({ page }) => {
    await page.goto('/');
    await navigateToTab(page, 'garden');
    await expect(page.getByTestId('planner_mode_yard_btn')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'garden-yard-plan');

    await page.getByTestId('yard_tools_drawer_toggle').click();
    await page.getByTestId('sun_heatmap_toggle_btn').click();
    await expect(page.getByTestId('sun_heatmap_legend')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'garden-sun-heatmap');

    await page.getByTestId('planner_mode_bed_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'garden-bed-detail-drawer');
    await page.getByTestId('close_bed_drawer_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).not.toBeVisible();
  });

  test('taimede kataloog ja kalender on ligipääsetavad', async ({ page }) => {
    await page.goto('/');
    await navigateToTab(page, 'plants');
    await expect(page.getByTestId('plant_search_field')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'plants');

    await page.getByTestId('toggle_advanced_filters').click();
    await expect(page.locator('#plant-filter-sun')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'plants-advanced-filters');

    await expandPlantsSecondaryViews(page);
    await page.getByTestId('plants_tab_companion_matrix').click();
    await expect(page.getByTestId('companion_matrix_explorer')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'plants-companion-matrix');

    await expandPlantsSecondaryViews(page);
    await page.getByTestId('plants_tab_nordic_guilds').click();
    await expect(page.getByTestId('nordic_guilds_explorer')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'plants-nordic-guilds');

    await page.getByTestId('guild_preview_apply_btn_root-allium-shield').click();
    await expect(page.getByTestId('guild_apply_dialog')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'plants-guild-apply-dialog');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('guild_apply_dialog')).not.toBeVisible();

    await navigateToTab(page, 'calendar');
    await expect(page.getByTestId('weather_calendar_section')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'calendar-gantt');

    await page.getByTestId('calendar_tab_weekly').click();
    await expect(page.getByTestId('weekly_task_scheduler')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'calendar-weekly-tasks');

    await page.getByTestId('calendar_tab_cards').click();
    await assertNoCriticalOrSeriousViolations(page, 'calendar-cards');

    await page.getByTestId('calendar_tab_seeds').click();
    await expect(page.getByTestId('seed_shopping_list_view')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'calendar-seed-shopping');

    await page.getByTestId('seed_tab_vault').click();
    await expect(page.getByTestId('seed_vault_view')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await assertNoCriticalOrSeriousViolations(page, 'calendar-seed-vault');
  });

  test('aiapäevik ja blogi on ligipääsetavad', async ({ page }) => {
    await page.goto('/');
    await navigateToTab(page, 'journal');
    await expect(page.getByTestId('fab_add_journal')).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'journal');
    await assertNoCriticalOrSeriousViolations(page, 'journal');

    await navigateToTab(page, 'blog');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'blog-list');
    await assertNoCriticalOrSeriousViolations(page, 'blog-list');

    await page.getByTestId('blog_filter_folk_wisdom').click();
    await assertAllVisibleImagesLoaded(page, 'blog-folk-list');
    await assertNoCriticalOrSeriousViolations(page, 'blog-folk-list');

    await page.locator('button:has-text("Loe edasi"), button:has-text("Read article")').first().click();
    await expect(page.locator('article')).toBeVisible();
    await page.waitForTimeout(250);
    await assertAllVisibleImagesLoaded(page, 'blog-article');
    await assertNoCriticalOrSeriousViolations(page, 'blog-article');
  });

  test('tume režiim ja pildid on ligipääsetavad kõigis põhivaadetes', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.documentElement.classList.add('dark'));

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'home-dark');
    await assertNoCriticalOrSeriousViolations(page, 'home-dark');

    await openHomeMoreDrawerTab(page, 'tools');
    await page.getByTestId('home_deep_dive_tab_climate').click();
    const frostCalBtnDark = page.getByTestId('frost_toggle_calibrator_btn');
    await expect(frostCalBtnDark).toBeVisible();
    await frostCalBtnDark.click();
    await expect(page.getByTestId('frost_inline_calibrator')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'home-frost-microclimate-calibrator-dark');
    await frostCalBtnDark.click();

    const bulkToggleDark = page.getByTestId('home_bulk_toggle_btn');
    if (await bulkToggleDark.isVisible()) {
      await bulkToggleDark.click();
      await expect(page.getByTestId('home_bulk_action_bar')).toBeVisible();
      await assertNoCriticalOrSeriousViolations(page, 'home-bulk-selection-dark');
      await page.getByTestId('home_bulk_cancel_btn').click();
    }

    await navigateToTab(page, 'garden');
    await expect(page.getByTestId('planner_mode_yard_btn')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'garden-dark');

    await page.getByTestId('planner_mode_bed_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).toBeVisible();
    await page.getByTestId('bed_designer_mode_growing').click();
    await page.getByTestId('bed_designer_tab_arrange').click();
    await expect(page.getByTestId('bed_auto_arrange_panel')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'garden-bed-optimizer-dark');
    await page.getByTestId('close_bed_drawer_btn').click();

    await navigateToTab(page, 'plants');
    await expect(page.getByTestId('plant_search_field')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'plants-dark');

    await expandPlantsSecondaryViews(page);
    await page.getByTestId('plants_tab_companion_matrix').click();
    await expect(page.getByTestId('companion_matrix_explorer')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'plants-companion-matrix-dark');

    await expandPlantsSecondaryViews(page);
    await page.getByTestId('plants_tab_nordic_guilds').click();
    await expect(page.getByTestId('nordic_guilds_explorer')).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'plants-nordic-guilds-dark');
    await assertNoCriticalOrSeriousViolations(page, 'plants-nordic-guilds-dark');

    await navigateToTab(page, 'calendar');
    await page.getByTestId('calendar_tab_weekly').click();
    await expect(page.getByTestId('weekly_task_scheduler')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'calendar-weekly-tasks-dark');

    await page.getByTestId('calendar_tab_seeds').click();
    await expect(page.getByTestId('seed_shopping_list_view')).toBeVisible();
    await assertNoCriticalOrSeriousViolations(page, 'calendar-seed-shopping-dark');

    await navigateToTab(page, 'blog');
    await expect(page.getByTestId('blog_screen_title')).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'blog-list-dark');
    await assertNoCriticalOrSeriousViolations(page, 'blog-list-dark');

    await page.getByTestId('blog_card_folk-moon-wind-bird-cherry-lore').click();
    await expect(page.locator('article')).toBeVisible();
    await assertAllVisibleImagesLoaded(page, 'blog-article-dark');
    await assertNoCriticalOrSeriousViolations(page, 'blog-article-dark');
  });
});
