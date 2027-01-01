import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

import { ACCOUNT_DELETION_CONFIRMATION_TEXT } from '../../lib/auth/account-deletion-policy';
import { APP_ROUTES } from '../../lib/constants/routes';
import { SETTINGS_ACCOUNT_DELETION_SENSITIVE_ACTION } from '../../lib/constants/sensitive-actions';
import { signInWithSeededSession } from './auth-helpers';
import {
  getUserProfileLinkByEmail,
  resetTestAuthState,
  seedSensitiveAuthReadiness,
  seedPortfolioAccount,
} from '../support/test-auth-db';

const PUBLIC_HERO_HEADING = 'Votre patrimoine, enfin lisible.';

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('authenticated users can download their personal data export', async ({
  context,
  page,
}) => {
  const email = 'settings-export@example.com';
  const { user, sessionToken } = await signInWithSeededSession(context, {
    email,
    name: 'Export User',
  });

  await seedPortfolioAccount({
    kind: 'PEA',
    name: 'PEA export',
    profileId: user.profileId,
  });
  await seedSensitiveAuthReadiness({
    purpose: 'data-export',
    sessionToken,
    userId: user.id,
  });

  await page.goto(APP_ROUTES.settings);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger mes données' }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();

  expect(download.suggestedFilename()).toMatch(
    /^patriviz-export-\d{4}-\d{2}-\d{2}\.json$/,
  );
  expect(downloadPath).not.toBeNull();

  const exportBody = JSON.parse(await readFile(downloadPath!, 'utf8')) as {
    schemaVersion: number;
    profile: { portfolioAccounts: Array<{ name: string }> };
    user: { email: string };
  };

  expect(exportBody.schemaVersion).toBe(2);
  expect(exportBody.user.email).toBe(email);
  expect(exportBody.profile.portfolioAccounts).toEqual(
    expect.arrayContaining([expect.objectContaining({ name: 'PEA export' })]),
  );
});

test('verified users can permanently delete their account from settings', async ({
  context,
  page,
}) => {
  const email = 'settings-delete@example.com';

  await signInWithSeededSession(context, {
    email,
    name: 'Delete User',
    sensitiveAuthVerifiedAt: new Date(),
  });

  await page.goto(
    `${APP_ROUTES.settings}?sensitiveAction=${encodeURIComponent(
      SETTINGS_ACCOUNT_DELETION_SENSITIVE_ACTION,
    )}`,
  );

  await expect(
    page.getByRole('heading', {
      name: 'Supprimer définitivement votre compte ?',
    }),
  ).toBeVisible();

  const confirmButton = page.getByRole('button', {
    name: 'Supprimer définitivement',
  });

  await expect(confirmButton).toBeDisabled();
  await page
    .getByLabel('Confirmation')
    .fill(ACCOUNT_DELETION_CONFIRMATION_TEXT);
  await expect(confirmButton).toBeEnabled();
  await confirmButton.click();

  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
  await expect(
    page.getByRole('heading', { level: 1, name: PUBLIC_HERO_HEADING }),
  ).toBeVisible();
  await expect(getUserProfileLinkByEmail(email)).resolves.toBeNull();
});
