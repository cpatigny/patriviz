import { expect, test } from '@playwright/test';

import { signInWithSeededSession } from './auth-helpers';
import { resetTestAuthState } from '../support/test-auth-db';

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('signed-in pages show the original footer groups and useful links', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'private-footer@example.com',
  });
  await page.goto('/dashboard');

  for (const group of [
    'Guides',
    'Comptes',
    'Outils',
    'Conditions',
    'Entreprise',
  ]) {
    await expect(
      page.getByRole('contentinfo').getByRole('navigation', { name: group }),
    ).toBeVisible();
  }
  await expect(
    page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Import CSV portefeuille' }),
  ).toHaveAttribute('href', '/import-csv-portefeuille');
  await expect(
    page.getByRole('contentinfo').getByRole('link', { name: 'Support' }),
  ).toHaveAttribute('href', '/support');
  await expect(
    page
      .getByRole('contentinfo')
      .getByRole('link', { name: /vente|mentions légales|cookies/i }),
  ).toHaveCount(0);

  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Tous les outils' })
    .click();
  await expect(page).toHaveURL(/\/outils$/u);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(
    page.getByRole('contentinfo').getByRole('navigation', { name: 'Guides' }),
  ).toBeVisible();
});
