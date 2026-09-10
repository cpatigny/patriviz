import { expect, test } from '@playwright/test';

import {
  APP_ROUTES,
  resetPortfolioAccountsE2EState,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

test('account creation waits for hydration before accepting the first click', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'account-dialog-hydration@example.com',
  });

  let releaseScripts!: () => void;
  const scriptsReady = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/**/*.js', async (route) => {
    await scriptsReady;
    await route.continue();
  });

  try {
    await page.goto(APP_ROUTES.accounts, { waitUntil: 'commit' });
    const addAccountButton = page
      .getByRole('button', { name: 'Ajouter un compte' })
      .first();
    await expect(addAccountButton).toBeVisible();
    await expect(addAccountButton).toBeDisabled();

    releaseScripts();
    await expect(addAccountButton).toBeEnabled();
    await addAccountButton.click();

    const dialog = page.getByRole('dialog', { name: 'Ajouter un compte' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Nom du compte')).toBeEditable();
  } finally {
    releaseScripts();
    await page.unrouteAll({ behavior: 'wait' });
  }
});
