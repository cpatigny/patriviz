import { expect, test } from '@playwright/test';

test('an anonymous visitor explores fictional accounts without entering the private app', async ({
  page,
}) => {
  await page.goto('/demo');
  await expect(
    page.getByRole('heading', { name: 'Vue d’ensemble' }),
  ).toBeVisible();
  await expect(page.getByText(/Données fictives/u).first()).toBeVisible();

  await page.getByRole('link', { name: 'Comptes' }).click();
  await expect(page).toHaveURL(/\/demo\/comptes$/u);
  await page.getByRole('link', { name: /Ouvrir PEA Bourse Direct/u }).click();
  await expect(page).toHaveURL(/\/demo\/comptes\/demo-pea$/u);
  await expect(page.getByRole('tab', { name: 'Opérations' })).toBeVisible();
  await page.getByRole('tab', { name: 'Valorisations' }).click();
  await expect(
    page.getByRole('heading', { name: /historique des valorisations/i }),
  ).toBeVisible();

  await page.goto('/accounts');
  await expect(page).toHaveURL(/\/$/u);
});

test('account analysis stays within the mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/demo/comptes/demo-pea');
  await expect(page.getByText('Répartition du compte')).toBeVisible();
  await expect(page.locator('.recharts-surface')).toHaveCount(2);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
