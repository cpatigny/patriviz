import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  APP_ROUTES,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  getAccountRoute,
  openAccountDetailTab,
  resetPortfolioAccountsE2EState,
  seedActiveBillingSubscription,
  seedCheckoutLegalAcceptance,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTaxLot,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  signInWithSeededSession,
} from './portfolio-accounts-helpers';
import { PORTFOLIO_TAX_LOT_KINDS } from '../../lib/constants/portfolio';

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

  const dialog = page.getByRole('dialog', {
    name: 'Limite de comptes suivis atteinte',
  });
  await expect(async () => {
    await page
      .getByRole('button', { name: 'Ajouter un compte' })
      .first()
      .click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await expect(dialog.getByText('Votre plan gratuit inclut')).toBeVisible();
  await expect(
    dialog.getByRole('link', { name: 'Choisir Essentiel' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL&interval=annual');
  await expect(
    dialog.getByRole('link', { name: 'Choisir Pro' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=PRO&interval=annual');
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

  const dialog = page.getByRole('dialog', {
    name: 'Limite de comptes suivis atteinte',
  });
  await expect(async () => {
    await page
      .getByRole('button', { name: 'Ajouter un compte' })
      .first()
      .click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await expect(
    dialog.getByText('Vous avez atteint la limite de comptes suivis'),
  ).toBeVisible();
  await expect(
    dialog.getByRole('link', { name: 'Passer à Pro' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=PRO&interval=annual');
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

  const dialog = page.getByRole('dialog', { name: 'Ajouter un compte' });
  await expect(async () => {
    await page
      .getByRole('button', { name: 'Ajouter un compte' })
      .first()
      .click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await expect(dialog.getByLabel('Nom du compte')).toBeVisible();
  await expect(dialog.getByRole('link', { name: /Choisir/ })).toHaveCount(0);
});

test('free users see an upgrade dialog when their support limit is reached', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'free-position-quota@example.com',
    name: 'Free Position Quota',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie supports gratuits',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
  });
  await seedSupportsAtLimit(account.id, 10);

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Supports');
  await page
    .getByRole('button', { name: 'Ajouter un support' })
    .first()
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Limite de supports atteinte',
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Nom du support')).toHaveCount(0);
  await expect(
    dialog.getByRole('link', { name: 'Choisir Essentiel' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=ESSENTIAL&interval=annual');
  await expect(
    dialog.getByRole('link', { name: 'Choisir Pro' }),
  ).toHaveAttribute('href', '/checkout/plan?plan=PRO&interval=annual');
  await expectQuotaDialogClosesOnOutsideClick(page, dialog);
});

test('free users see an upgrade dialog when their operation limit is reached', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'free-operation-quota@example.com',
    name: 'Free Operation Quota',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA opérations gratuites',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });
  await seedTransactionsAtLimit(account.id, 50);

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('button', { name: 'Ajouter une opération' })
    .first()
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Limite d’opérations atteinte',
  });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('combobox', { name: 'Type d’opération' }),
  ).toHaveCount(0);
  await expectQuotaDialogClosesOnOutsideClick(page, dialog);
});

test('free users see an upgrade dialog when their valuation limit is reached', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'free-valuation-quota@example.com',
    name: 'Free Valuation Quota',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA valorisations gratuites',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'ETF quota valorisations',
    symbol: 'EQV',
  });
  await seedValuationsAtLimit(position.id, 10);

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');
  await page
    .getByRole('button', { name: 'Ajouter des valorisations' })
    .first()
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Limite de valorisations atteinte',
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/Valeur totale/)).toHaveCount(0);
  await expectQuotaDialogClosesOnOutsideClick(page, dialog);
});

test('free users see an upgrade dialog when their manual fiscal history limit is reached', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'free-tax-history-quota@example.com',
    name: 'Free Tax History Quota',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto fiscal gratuit',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
  });
  await seedTaxLotsAtLimit(account.id, 100);

  await page.goto(`${getAccountRoute(account.id)}?tab=fiscal`);
  await page
    .getByRole('button', { name: /Compléter l’historique fiscal/ })
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Limite de données fiscales atteinte',
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/Prix de revient/)).toHaveCount(0);
  await expectQuotaDialogClosesOnOutsideClick(page, dialog);
});

test('free users attempting a fiscal CSV import see the upgrade dialog', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'free-tax-import-quota@example.com',
    name: 'Free Tax Import Quota',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import gratuit',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
  });

  await page.goto(`${getAccountRoute(account.id)}?tab=fiscal`);
  await page.getByRole('button', { name: /Importer un fichier/ }).click();
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;achat;1000,00;20,00;BTC',
      ].join('\n'),
    );
  await page.getByRole('button', { name: 'Préparer l’import' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Importer un CSV fiscal' }),
  ).toBeVisible();
});

test('essential users can exceed free-only limits and use fiscal CSV imports', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'essential-free-limits@example.com',
    name: 'Essential Free Limits',
  });
  await seedActiveBillingSubscription({
    plan: 'ESSENTIAL',
    profileId: user.profileId,
  });
  await seedCheckoutLegalAcceptance({
    profileId: user.profileId,
    userId: user.id,
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto essentiel quotas',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
  });
  await seedSupportsAtLimit(account.id, 10);
  await seedTransactionsAtLimit(account.id, 50);
  await seedTaxLotsAtLimit(account.id, 100);

  await page.goto(`${getAccountRoute(account.id)}?tab=fiscal`);
  await page.getByRole('button', { name: /Importer un fichier/ }).click();
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;achat;1000,00;20,00;BTC',
      ].join('\n'),
    );
  await page.getByRole('button', { name: 'Préparer l’import' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Importer un CSV fiscal' }),
  ).toHaveCount(0);
  await expect(page.getByText(/CSV sans nom|crypto/i).first()).toBeVisible({
    timeout: 15_000,
  });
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

async function expectQuotaDialogClosesOnOutsideClick(
  page: Page,
  dialog: Locator,
) {
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
}

async function seedSupportsAtLimit(accountId: string, count: number) {
  for (let index = 1; index <= count; index += 1) {
    await seedPortfolioPosition({
      accountId,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      label: `Support limite ${index}`,
      symbol: `SL${index}`,
    });
  }
}

async function seedTransactionsAtLimit(accountId: string, count: number) {
  for (let index = 1; index <= count; index += 1) {
    await seedPortfolioTransaction({
      accountId,
      amount: '10.00',
      executedAt: new Date(
        `2026-01-${String((index % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
      ),
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    });
  }
}

async function seedValuationsAtLimit(positionId: string, count: number) {
  for (let index = 1; index <= count; index += 1) {
    await seedPortfolioValuationSnapshot({
      positionId,
      valuedAt: new Date(
        `2026-03-${String((index % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
      ),
      value: '100.00',
    });
  }
}

async function seedTaxLotsAtLimit(accountId: string, count: number) {
  for (let index = 1; index <= count; index += 1) {
    await seedPortfolioTaxLot({
      accountId,
      acquiredAt: new Date(
        `2026-02-${String((index % 28) + 1).padStart(2, '0')}T00:00:00.000Z`,
      ),
      amount: '10.00',
      kind: PORTFOLIO_TAX_LOT_KINDS.cryptoAcquisition,
    });
  }
}
