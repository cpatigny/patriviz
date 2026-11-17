import { expect, test } from '@playwright/test';

import { APP_ROUTES } from '../../lib/constants/routes';
import { resetTestAuthState } from '../support/test-auth-db';
import { signInWithSeededSession } from './auth-helpers';

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('configured owner invites and immediately revokes a Google address', async ({
  browser,
  context,
  page,
}) => {
  const ownerEmail = process.env.ADMIN_EMAIL ?? 'owner@example.test';
  await signInWithSeededSession(context, { email: ownerEmail, role: 'OWNER' });
  await page.goto(APP_ROUTES.adminAllowedEmails);
  await expect(
    page.getByRole('heading', { name: 'Adresses Google autorisées' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('list', { name: 'Adresses Google autorisées' })
      .getByText(ownerEmail),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /retirer/i })).toHaveCount(0);

  await page
    .getByRole('textbox', { name: 'Adresse Google à autoriser' })
    .fill('invited@example.test');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await expect(
    page.getByRole('button', { name: 'Retirer invited@example.test' }),
  ).toBeVisible();

  const guestContext = await browser.newContext();
  try {
    await signInWithSeededSession(guestContext, {
      email: 'invited@example.test',
    });
    const guestPage = await guestContext.newPage();
    await guestPage.goto(APP_ROUTES.dashboard);
    await expect(guestPage).toHaveURL(/\/dashboard$/u);

    page.once('dialog', (dialog) => dialog.accept());
    await page
      .getByRole('button', { name: 'Retirer invited@example.test' })
      .click();
    await expect(
      page.getByRole('button', { name: 'Retirer invited@example.test' }),
    ).toHaveCount(0);
    await guestPage.reload();
    await expect(guestPage).toHaveURL(/\/$/u);
  } finally {
    await guestContext.close();
  }
});
