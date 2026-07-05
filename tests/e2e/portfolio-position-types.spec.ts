import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import { APP_ROUTES, getAccountRoute } from '../../lib/constants/routes';
import type { PortfolioPositionAssetType } from '../../lib/types/portfolio';
import { openAccountDetailTab } from './account-detail-helpers';
import { signInWithSeededSession } from './auth-helpers';
import {
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
} from '../support/test-auth-db';

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('users can create representative position families with their specific fields', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'position-types@example.com',
    name: 'Position Types',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO multi-actifs',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Fortuneo',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Supports');

  await createPosition(page, {
    label: 'SCPI Corum Origin',
    typeLabel: 'SCPI',
    fields: [
      ['Prix de souscription', '1135'],
      ['Prix de retrait', '1021.50'],
    ],
    requiredLabels: ['Prix de souscription', 'Prix de retrait'],
  });
  await createPosition(page, {
    label: 'OAT 2032',
    typeLabel: 'Obligation',
    fields: [
      ['Émetteur', 'État français'],
      ['Nominal', '1000'],
      ['Coupon annuel (%)', '3.25'],
      ['Échéance', '2032-05-25'],
    ],
    requiredLabels: ['Émetteur', 'Nominal', 'Coupon annuel (%)', 'Échéance'],
  });
  await createPosition(page, {
    label: 'OPCVM Monde',
    typeLabel: 'OPCVM',
    fields: [
      ['Société de gestion', 'Carmignac'],
      ['Classe / support', 'Part A'],
    ],
  });

  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Compte crypto',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await openAccountDetailTab(page, 'Actifs');

  await createPosition(page, {
    label: 'Bitcoin',
    typeLabel: 'Crypto',
    fields: [
      ['Réseau', 'Bitcoin'],
      ['Plateforme', 'Ledger'],
    ],
  });

  await expect(
    page.getByRole('row').filter({ hasText: 'Bitcoin' }),
  ).toContainText('Crypto');

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Supports');

  await expect(
    page.getByRole('row').filter({ hasText: 'SCPI Corum Origin' }),
  ).toContainText('SCPI');
  await expect(
    page.getByRole('row').filter({ hasText: 'OAT 2032' }),
  ).toContainText('Obligation');
  await expect(
    page.getByRole('row').filter({ hasText: 'OPCVM Monde' }),
  ).toContainText('OPCVM');
});

test('transaction dialogs adapt income options and trade inputs by asset family', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'transaction-types@example.com',
    name: 'Transaction Types',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO revenus',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie UC',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
  });
  await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'OAT 2032',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
    symbol: 'OAT2032',
  });
  await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'SCPI Corum Origin',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
  });
  await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'Bitcoin',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
    symbol: 'BTC',
  });
  await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'OPCVM Monde',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('button', { name: 'Ajouter une opération' })
    .first()
    .click();
  const brokerageDialog = page.getByRole('dialog', {
    name: 'Ajouter une opération',
  });

  await selectTransactionPosition(page, brokerageDialog, /OAT 2032/);
  await brokerageDialog
    .getByRole('combobox', { name: 'Type d’opération' })
    .click();
  await expect(page.getByRole('option', { name: 'Coupon' })).toBeVisible();
  await page.keyboard.press('Escape');

  await selectTransactionPosition(page, brokerageDialog, /SCPI Corum Origin/);
  await brokerageDialog
    .getByRole('combobox', { name: 'Type d’opération' })
    .click();
  await expect(page.getByRole('option', { name: 'Revenu SCPI' })).toBeVisible();
  await page.keyboard.press('Escape');

  await selectTransactionPosition(page, brokerageDialog, /Bitcoin/);
  await brokerageDialog
    .getByRole('combobox', { name: 'Type d’opération' })
    .click();
  await expect(page.getByRole('option', { name: 'Dividende' })).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'Coupon' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('button', { name: 'Ajouter une opération' })
    .first()
    .click();
  const lifeInsuranceDialog = page.getByRole('dialog', {
    name: 'Ajouter une opération',
  });

  await selectTransactionPosition(page, lifeInsuranceDialog, /OPCVM Monde/);
  await expect(lifeInsuranceDialog.getByLabel('Montant')).toBeVisible();
  await expect(lifeInsuranceDialog.getByLabel('Quantité')).toHaveCount(0);
  await expect(lifeInsuranceDialog.getByLabel('Prix unitaire')).toHaveCount(0);
});

test('valuation dialogs expose the right valuation meaning for each asset family', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-types@example.com',
    name: 'Valuation Types',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO valorisations',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
  });

  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'SCPI Corum Origin',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'OAT 2032',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Bitcoin',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
    symbol: 'BTC',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');
  await page
    .getByRole('button', { name: 'Ajouter des valorisations' })
    .first()
    .click();
  const valuationDialog = page.getByRole('dialog', {
    name: 'Ajouter des valorisations',
  });

  await expect(
    valuationDialog.getByText('Valeur de marché totale.', { exact: true }),
  ).toBeVisible();
  await expect(
    valuationDialog.getByText('Valeur totale des parts.', { exact: true }),
  ).toBeVisible();
  await expect(
    valuationDialog.getByText('Valeur de marché hors coupon couru.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    valuationDialog.getByText('Contre-valeur totale en euros.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    valuationDialog.getByLabel('Valeur totale de la ligne pour Air Liquide'),
  ).toBeVisible();
  await expect(
    valuationDialog.getByLabel(
      'Valeur totale des parts pour SCPI Corum Origin',
    ),
  ).toBeVisible();
  await expect(
    valuationDialog.getByLabel('Valeur de marché de la ligne pour OAT 2032'),
  ).toBeVisible();
  await expect(
    valuationDialog.getByLabel('Valeur actuelle totale pour Bitcoin'),
  ).toBeVisible();
});

test('dashboard reflects type-specific income buckets and ignores archived current values', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'dashboard-types@example.com',
    name: 'Dashboard Types',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO dashboard',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
  });
  const stock = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  const bond = await seedPortfolioPosition({
    accountId: account.id,
    label: 'OAT 2032',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.bond,
  });
  const scpi = await seedPortfolioPosition({
    accountId: account.id,
    label: 'SCPI Corum Origin',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.scpi,
  });
  const archivedPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Support archivé',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    isArchived: true,
  });

  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    amount: '6000.00',
    description: 'Versement initial',
    executedAt: new Date('2026-04-01T00:00:00.000Z'),
  });
  await seedPositionTransaction(account.id, stock, '2000.00', 'Dividende test');
  await seedPositionTransaction(account.id, bond, '2000.00', 'Coupon test');
  await seedPositionTransaction(
    account.id,
    scpi,
    '2000.00',
    'Revenu SCPI test',
  );
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
    amount: '40.00',
    description: 'Dividende Air Liquide',
    executedAt: new Date('2026-04-20T00:00:00.000Z'),
    portfolioPositionId: stock.id,
    assetLabel: stock.label,
    assetType: stock.assetType,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
    amount: '30.00',
    description: 'Coupon OAT',
    executedAt: new Date('2026-04-21T00:00:00.000Z'),
    portfolioPositionId: bond.id,
    assetLabel: bond.label,
    assetType: bond.assetType,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.dividend,
    amount: '50.00',
    description: 'Distribution SCPI',
    executedAt: new Date('2026-04-22T00:00:00.000Z'),
    portfolioPositionId: scpi.id,
    assetLabel: scpi.label,
    assetType: scpi.assetType,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.fee,
    amount: '10.00',
    description: 'Frais courtage',
    executedAt: new Date('2026-04-23T00:00:00.000Z'),
  });
  await seedPortfolioValuationSnapshot({
    positionId: stock.id,
    valuedAt: new Date('2026-05-06T00:00:00.000Z'),
    value: '2100.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: bond.id,
    valuedAt: new Date('2026-05-06T00:00:00.000Z'),
    value: '2050.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: scpi.id,
    valuedAt: new Date('2026-05-06T00:00:00.000Z'),
    value: '2150.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: archivedPosition.id,
    valuedAt: new Date('2026-05-06T00:00:00.000Z'),
    value: '999999.00',
  });

  await page.goto(APP_ROUTES.dashboard);

  const incomeCard = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Revenus et frais', { exact: true }),
  });

  await expect(page.getByText(/6.?410,00/).first()).toBeVisible();
  await expect(page.getByText(/999.?999/)).toHaveCount(0);
  await expect(incomeCard).toContainText('120,00 €');
  await expect(incomeCard).toContainText('Dividendes');
  await expect(incomeCard).toContainText('40,00 €');
  await expect(incomeCard).toContainText('Coupons');
  await expect(incomeCard).toContainText('30,00 €');
  await expect(incomeCard).toContainText('Distributions');
  await expect(incomeCard).toContainText('50,00 €');
  await expect(incomeCard).toContainText('Frais');
  await expect(incomeCard).toContainText('10,00 €');

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto(APP_ROUTES.dashboard);
  const wealthChartRangeSelector = page.getByRole('group', {
    name: 'Période du graphique patrimoine',
  });

  for (const scrollTop of [600, 1200, 1800, 2400]) {
    await page.evaluate((top) => {
      window.scrollTo(0, top);
    }, scrollTop);

    if ((await wealthChartRangeSelector.count()) > 0) {
      break;
    }
  }

  await wealthChartRangeSelector.scrollIntoViewIfNeeded();
  await expect(wealthChartRangeSelector).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      })),
    )
    .toEqual({ clientWidth: 390, scrollWidth: 390 });
});

async function createPosition(
  page: Page,
  input: {
    fields?: Array<[label: string, value: string]>;
    label: string;
    requiredLabels?: string[];
    typeLabel: string;
  },
) {
  const isCrypto = input.typeLabel === 'Crypto';
  const dialog = page.getByRole('dialog', {
    name: isCrypto ? 'Ajouter un actif' : 'Ajouter un support',
  });

  await expect(dialog).toBeHidden();
  await page
    .getByRole('button', {
      name: isCrypto ? 'Ajouter un actif' : 'Ajouter un support',
    })
    .first()
    .click();
  await expect(dialog).toBeVisible();
  await dialog
    .getByLabel(isCrypto ? 'Nom de l’actif' : 'Nom du support')
    .fill(input.label);

  if (isCrypto) {
    await expect(dialog.getByRole('combobox')).toHaveCount(0);
  } else {
    await dialog.getByRole('combobox', { name: 'Type de support' }).click();
    await page
      .getByRole('option', { name: input.typeLabel, exact: true })
      .click();
  }

  for (const label of input.requiredLabels ?? []) {
    await expect(dialog.getByLabel(label)).toHaveAttribute('required', '');
  }

  for (const [label, value] of input.fields ?? []) {
    await dialog.getByLabel(label).fill(value);
  }

  await dialog.getByRole('button', { name: 'Ajouter' }).click();
  await expect(
    page.getByText(
      `${isCrypto ? 'Actif' : 'Support'} ajouté : ${input.label}.`,
    ),
  ).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('row').filter({ hasText: input.label }),
  ).toBeVisible();
}

async function selectTransactionPosition(
  page: Page,
  dialog: Locator,
  optionName: RegExp,
) {
  await dialog
    .getByRole('combobox', { name: /Support concerné|Support concerné/ })
    .click();
  await page.getByRole('option', { name: optionName }).click();
}

async function seedPositionTransaction(
  accountId: string,
  position: {
    id: string;
    label: string;
    assetType: PortfolioPositionAssetType;
  },
  amount: string,
  description: string,
) {
  await seedPortfolioTransaction({
    accountId,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    amount,
    description,
    executedAt: new Date('2026-04-10T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    quantity: '2.00000000',
    unitPrice: '1000.00000000',
  });
}
