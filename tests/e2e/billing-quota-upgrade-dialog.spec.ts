import { expect, test } from '@playwright/test';

import {
  APP_ROUTES,
  PORTFOLIO_ACCOUNT_KINDS,
  resetPortfolioAccountsE2EState,
  seedActiveBillingSubscription,
  seedCheckoutLegalAcceptance,
  seedPortfolioAccount,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

test('free users see Essentiel and Pro when their portfolio account limit is reached', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'free-quota-upgrade@example.com',
    name: 'Free Quota Upgrade',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA gratuit',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });

  await page.goto(APP_ROUTES.accounts);
  await page.getByRole('button', { name: 'Ajouter un compte' }).first().click();

  const dialog = page.getByRole('dialog', {
    name: 'Limite de portefeuilles atteinte',
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Votre plan gratuit inclut')).toBeVisible();
  await expect(
    dialog.getByRole('link', { name: 'Choisir Essentiel' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL');
  await expect(
    dialog.getByRole('link', { name: 'Choisir Pro' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=PRO');
});

test('essential users only see Pro when their portfolio account limit is reached', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'essential-quota-upgrade@example.com',
    name: 'Essential Quota Upgrade',
  });
  await seedActiveBillingSubscription({
    plan: 'ESSENTIAL',
    profileId: user.profileId,
  });
  await seedCheckoutLegalAcceptance({
    profileId: user.profileId,
    userId: user.id,
  });
  await seedPortfolioAccountsAtLimit(user.profileId, 5);

  await page.goto(APP_ROUTES.accounts);
  await page.getByRole('button', { name: 'Ajouter un compte' }).first().click();

  const dialog = page.getByRole('dialog', {
    name: 'Limite de portefeuilles atteinte',
  });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText('Vous avez atteint la limite de portefeuilles'),
  ).toBeVisible();
  await expect(
    dialog.getByRole('link', { name: 'Passer à Pro' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=PRO');
  await expect(
    dialog.getByRole('link', { name: 'Choisir Essentiel' }),
  ).toHaveCount(0);
});

test('pro users can still open the account creation form above the essential account limit', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'pro-quota-upgrade@example.com',
    name: 'Pro Quota Upgrade',
  });
  await seedActiveBillingSubscription({
    plan: 'PRO',
    profileId: user.profileId,
  });
  await seedCheckoutLegalAcceptance({
    profileId: user.profileId,
    userId: user.id,
  });
  await seedPortfolioAccountsAtLimit(user.profileId, 5);

  await page.goto(APP_ROUTES.accounts);
  await page.getByRole('button', { name: 'Ajouter un compte' }).first().click();

  const dialog = page.getByRole('dialog', { name: 'Ajouter un compte' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Nom du compte')).toBeVisible();
  await expect(dialog.getByRole('link', { name: /Choisir/ })).toHaveCount(0);
});

async function seedPortfolioAccountsAtLimit(profileId: string, count: number) {
  for (let index = 1; index <= count; index += 1) {
    await seedPortfolioAccount({
      profileId,
      name: `Compte limite ${index}`,
      kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    });
  }
}
