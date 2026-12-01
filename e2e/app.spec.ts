import { expect, test } from '@playwright/test';
import { mockWeatherApis, navigateToScreen, openSettingsModal } from './helpers';

test.beforeEach(async ({ page }) => {
  await mockWeatherApis(page);
});

test('loads home and navigates to garden', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await navigateToScreen(page, 'garden');

  await expect(page).toHaveURL(/#garden/);
});

test('opens and closes settings dialog', async ({ page }) => {
  await page.goto('/');

  await openSettingsModal(page);

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(dialog).toBeHidden();
});
