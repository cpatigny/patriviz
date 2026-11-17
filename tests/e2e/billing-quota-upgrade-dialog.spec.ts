import { expect, test } from '@playwright/test';

import {
  APP_ROUTES,
  PORTFOLIO_ACCOUNT_KINDS,
  resetPortfolioAccountsE2EState,
  seedPortfolioAccount,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

test('a formerly free account receives private Pro limits without an upgrade prompt', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'private-free-account@example.test',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA existant',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });

  await page.goto(APP_ROUTES.accounts);
  await page.getByRole('button', { name: 'Ajouter un compte' }).first().click();
  await expect(
    page.getByRole('dialog', { name: 'Limite de comptes suivis atteinte' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: /choisir essentiel|choisir pro/i }),
  ).toHaveCount(0);
});

test('billing settings no longer exposes subscription offers', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'private-settings@example.test',
  });
  await page.goto('/settings/billing');
  await expect(page).toHaveURL(/\/settings$/u);
  await expect(page.getByRole('link', { name: /abonnement/i })).toHaveCount(0);
});
