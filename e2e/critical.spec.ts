import { test, expect } from '@playwright/test';
import { mockWeatherApis, navigateToScreen, openSettingsModal } from './helpers';

test.describe('KÜLV Critical Flows', () => {
  test.beforeEach(async ({ page }) => {
    await mockWeatherApis(page);
  });

  test('1. Rakendus käivitub ja pealkiri on nähtav', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/KÜLV/i);
  });

  test('2. Aiapäeviku avamine ja kirje lisamine', async ({ page }) => {
    await page.goto('/');
    await navigateToScreen(page, 'journal');
    await expect(page.locator('text=Uus sissekanne').first()).toBeVisible();
  });

  test('3. Seadete modaali avamine ja sulgemine ESC klahviga', async ({ page }) => {
    await page.goto('/');
    await openSettingsModal(page);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  test('4. 2D aia plaanil on päikese soojuskaart, peenra sahtel ja 3D vaade on eemaldatud', async ({ page }) => {
    await page.goto('/');
    await navigateToScreen(page, 'garden');

    await expect(page.getByTestId('planner_mode_yard_btn')).toBeVisible();
    await expect(page.getByTestId('planner_mode_3d_btn')).toHaveCount(0);

    // Toggle seasonal sun-exposure heatmap
    await page.getByTestId('sun_heatmap_toggle_btn').click();
    await expect(page.getByTestId('sun_heatmap_legend')).toBeVisible();
    await expect(page.getByTestId('sun_heatmap_overlay_layer')).toBeVisible();

    // Open quick Bed Detail Drawer
    await page.getByTestId('planner_mode_bed_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).toBeVisible();
    await page.getByTestId('close_bed_drawer_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).not.toBeVisible();

    // Switch to Beds & Tracker overview and back to 2D Layout
    await page.getByTestId('planner_mode_tracker_btn').click();
    await expect(page.getByTestId('garden_bed_tracker_panel')).toBeVisible();
    await page.getByTestId('planner_mode_yard_btn').click();
    await expect(page.getByTestId('planner_mode_yard_btn')).toHaveAttribute('aria-selected', 'true');
  });

  test('5. Ehitised ja Taristu & Vesi on tavarežiimis peidetud ning avanevad Seadete Täiustatud režiimist', async ({
    page
  }) => {
    await page.goto('/');
    await navigateToScreen(page, 'garden');

    await expect(page.getByTestId('yard_object_dock')).toBeVisible();
    // On mobile (< 768px), YardObjectDock starts collapsed to keep the 2D canvas uncluttered
    const dockToggle = page.getByTestId('dock_collapse_toggle');
    if ((await dockToggle.getAttribute('aria-expanded')) === 'false') {
      await dockToggle.click();
    }

    await expect(page.getByTestId('dock_tab_structures')).toHaveCount(0);
    await expect(page.getByTestId('dock_tab_infrastructure')).toHaveCount(0);
    await expect(page.getByTestId('tool_polygon_btn')).toHaveCount(0);
    await expect(page.getByTestId('tool_polyline_btn')).toHaveCount(0);
    await expect(page.getByTestId('yard_open_cadastral_search_btn')).toHaveCount(0);
    await expect(page.getByTestId('preset_card_preset_greenhouse')).toBeVisible();

    // Open Settings and enable Advanced Mode
    await openSettingsModal(page);
    const toggle = page.getByTestId('settings_advanced_mode_toggle');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('settings_save_btn').click();

    // Dock and toolbar now unlock Advanced pro tools
    if ((await dockToggle.getAttribute('aria-expanded')) === 'false') {
      await dockToggle.click();
    }
    await expect(page.getByTestId('dock_tab_structures')).toBeVisible();
    await expect(page.getByTestId('dock_tab_infrastructure')).toBeVisible();
    await expect(page.getByTestId('tool_polygon_btn')).toBeVisible();
    await expect(page.getByTestId('tool_polyline_btn')).toBeVisible();
    await expect(page.getByTestId('yard_open_cadastral_search_btn')).toBeVisible();
    await page.getByTestId('dock_tab_structures').click();
    await expect(page.getByTestId('preset_card_preset_house')).toBeVisible();
  });
});
