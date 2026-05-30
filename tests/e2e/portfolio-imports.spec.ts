import { expect, test } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '../../lib/constants/portfolio';
import { getAccountRoute } from '../../lib/constants/routes';
import {
  expectActiveAccountDetailTab,
  openAccountDetailTab,
} from './account-detail-helpers';
import { signInWithSeededSession } from './auth-helpers';
import {
  countPortfolioPositionsForAccount,
  countPortfolioTransactionsForAccount,
  resetTestAuthState,
  seedActiveBillingSubscription,
  seedCheckoutLegalAcceptance,
  seedPortfolioAccount,
  seedPortfolioPosition,
} from '../support/test-auth-db';

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('authenticated users can import positions from a CSV preview', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'position-importer@example.com',
    name: 'Position Importer',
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
    name: 'CTO import positions',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Fortuneo',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');
  await page
    .getByRole('tabpanel', { name: 'Positions' })
    .getByRole('button', { name: 'Importer des positions' })
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Importer des positions',
  });
  await expect(dialog).toBeVisible();
  const csvText = [
    'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
    'ETF Import Positions;ETF;EIP;FR001400EIP1;Amundi;C;Import E2E;;;;;;;;',
  ].join('\n');

  await dialog.getByLabel('Fichier CSV').setInputFiles({
    buffer: Buffer.from(csvText, 'utf8'),
    mimeType: 'text/csv',
    name: 'positions-e2e.csv',
  });
  await expect(dialog.getByLabel(/Contenu CSV/)).toHaveValue(csvText);
  await dialog.getByRole('button', { name: /Pr.visualiser/ }).click();

  await expect(dialog.getByLabel(/Pr.*tes 1/)).toBeVisible();
  await expect(dialog.getByLabel(/Erreurs 0/)).toBeVisible();
  await dialog.getByRole('button', { name: /Appliquer/ }).click();
  await expect
    .poll(() => countPortfolioPositionsForAccount(account.id), {
      timeout: 15_000,
    })
    .toBe(1);

  await page.goto(
    `${getAccountRoute(account.id)}?e2eRefresh=${Date.now()}&tab=positions`,
  );
  await expectActiveAccountDetailTab(page, 'Positions');
  await expect(
    page.getByRole('table').getByText('ETF Import Positions'),
  ).toBeVisible();
  await expect(page.getByRole('table').getByText('FR001400EIP1')).toBeVisible();
});

test('position import preview rejects types incompatible with the account wrapper', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'position-import-policy@example.com',
    name: 'Position Import Policy',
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
    name: 'Assurance-vie import positions',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');
  await page
    .getByRole('tabpanel', { name: 'Positions' })
    .getByRole('button', { name: 'Importer des positions' })
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Importer des positions',
  });
  await expect(dialog).toBeVisible();
  const csvText = [
    'position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes;scpi_share_price;scpi_withdrawal_price;bond_issuer;bond_nominal_value;bond_coupon_rate;bond_maturity_date;crypto_network;crypto_custody',
    'Bitcoin;CRYPTO;BTC;;;;Wallet;;;;;;;Bitcoin network;Ledger',
  ].join('\n');

  await dialog.getByLabel('Fichier CSV').setInputFiles({
    buffer: Buffer.from(csvText, 'utf8'),
    mimeType: 'text/csv',
    name: 'positions-incompatible-account.csv',
  });
  await dialog.getByRole('button', { name: /Pr.visualiser/ }).click();

  await expect(dialog.getByLabel(/Erreurs 1/)).toBeVisible();
  await expect(
    dialog.getByText(
      'Ce type de position n’est pas disponible pour ce compte.',
    ),
  ).toBeVisible();
});

test('authenticated users can import transactions from a CSV preview', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'transaction-importer@example.com',
    name: 'Transaction Importer',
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
    name: 'PEA import opérations',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'ETF Import Transactions',
    symbol: 'EIT',
    isin: 'FR001400EIT1',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('tabpanel', { name: 'Opérations' })
    .getByRole('button', { name: 'Importer des opérations' })
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Importer des opérations',
  });
  await expect(dialog).toBeVisible();
  const csvText = [
    'date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id',
    '2026-05-12;ACHAT;ETF Import Transactions;FR001400EIT1;EIT;2;50,00;;1,00;EUR;Achat CSV;transaction-import-e2e-1',
  ].join('\n');

  await dialog.getByLabel('Fichier CSV').setInputFiles({
    buffer: Buffer.from(csvText, 'utf8'),
    mimeType: 'text/csv',
    name: 'operations-e2e.csv',
  });
  await expect(dialog.getByLabel(/Contenu CSV/)).toHaveValue(csvText);
  await dialog.getByRole('button', { name: /Pr.visualiser/ }).click();

  await expect(dialog.getByLabel(/Pr.*tes 1/)).toBeVisible();
  await expect(dialog.getByLabel(/Erreurs 0/)).toBeVisible();
  await dialog.getByRole('button', { name: /Appliquer/ }).click();
  await expect
    .poll(() => countPortfolioTransactionsForAccount(account.id), {
      timeout: 15_000,
    })
    .toBe(1);

  await page.goto(
    `${getAccountRoute(account.id)}?e2eRefresh=${Date.now()}&tab=transactions`,
  );
  await expectActiveAccountDetailTab(page, 'Opérations');
  await expect(
    page.getByRole('cell', { name: 'Achat CSV', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: /ETF Import Transactions/ }),
  ).toBeVisible();
});
