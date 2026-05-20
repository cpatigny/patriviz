import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
} from '../../lib/constants/portfolio';
import { getAccountRoute } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  countPortfolioPositionsForAccount,
  countPortfolioTransactionsForAccount,
  resetTestAuthState,
  seedAuthenticatedSession,
  seedPortfolioAccount,
  seedPortfolioPosition,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';

test.beforeEach(async () => {
  await resetTestAuthState();
});

async function signInWithSeededSession(
  context: BrowserContext,
  input: { email: string; name?: string; role?: UserRole },
) {
  const seededSession = await seedAuthenticatedSession(input);

  await context.addCookies([
    {
      name: sessionCookieName,
      value: seededSession.sessionToken,
      url: testBaseUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  return seededSession;
}

async function openAccountDetailTab(
  page: Page,
  tabName: 'Opérations' | 'Positions',
) {
  const tabValues = {
    Opérations: 'transactions',
    Positions: 'positions',
  } as const;

  await page
    .locator(`[data-account-detail-tab="${tabValues[tabName]}"]`)
    .click();
}

async function expectActiveAccountDetailTab(
  page: Page,
  tabName: 'Opérations' | 'Positions',
) {
  const tabValues = {
    Opérations: 'transactions',
    Positions: 'positions',
  } as const;

  await expect(
    page.locator(`[data-account-detail-tab="${tabValues[tabName]}"]`),
  ).toHaveAttribute('aria-selected', 'true');
}

test('authenticated users can import positions from a CSV preview', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'position-importer@example.com',
    name: 'Position Importer',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import positions',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Fortuneo',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');
  await page.getByRole('button', { name: 'Importer des positions' }).click();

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

  await expect(dialog.getByText(/Pr.tes 1/)).toBeVisible();
  await expect(dialog.getByText(/Erreurs 0/)).toBeVisible();
  await dialog
    .getByRole('button', { name: /Appliquer les lignes pr.tes/ })
    .click();
  await expect
    .poll(() => countPortfolioPositionsForAccount(account.id), {
      timeout: 15_000,
    })
    .toBe(1);

  await page.goto(
    `${getAccountRoute(account.id)}?e2eRefresh=${Date.now()}#account-tab-positions`,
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
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie import positions',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');
  await page.getByRole('button', { name: 'Importer des positions' }).click();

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

  await expect(dialog.getByText(/Erreurs 1/)).toBeVisible();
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
  await page.getByRole('button', { name: 'Importer des opérations' }).click();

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

  await expect(dialog.getByText(/Pr.tes 1/)).toBeVisible();
  await expect(dialog.getByText(/Erreurs 0/)).toBeVisible();
  await dialog
    .getByRole('button', { name: /Appliquer les lignes pr.tes/ })
    .click();
  await expect
    .poll(() => countPortfolioTransactionsForAccount(account.id), {
      timeout: 15_000,
    })
    .toBe(1);

  await page.goto(
    `${getAccountRoute(account.id)}?e2eRefresh=${Date.now()}#account-tab-transactions`,
  );
  await expectActiveAccountDetailTab(page, 'Opérations');
  await expect(
    page.getByRole('cell', { name: 'Achat CSV', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: /ETF Import Transactions/ }),
  ).toBeVisible();
});
