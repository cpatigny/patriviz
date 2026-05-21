import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import { getAccountRoute } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  resetTestAuthState,
  seedAuthenticatedSession,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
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
  tabName: 'Opérations' | 'Positions' | 'Valorisations',
) {
  await page.getByRole('tab', { name: new RegExp(`^${tabName}`) }).click();
}

async function expectActiveAccountDetailTab(
  page: Page,
  tabName: 'Opérations' | 'Positions' | 'Valorisations',
) {
  await expect(
    page.getByRole('tab', { name: new RegExp(`^${tabName}`) }),
  ).toHaveAttribute('aria-selected', 'true');
}

async function selectFilterDateRange(
  page: Page,
  input: { fromDay: string; toDay: string },
) {
  await page.getByRole('button', { name: /^Période/ }).click();
  await page.getByRole('gridcell', { name: input.fromDay }).first().click();
  await page.getByRole('gridcell', { name: input.toDay }).first().click();
}

test('authenticated users can add a cash movement from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');

  await expect(page.getByText('Aucune opération pour le moment')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter une opération' }).first(),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Ajouter une opération' })
    .first()
    .click();
  await page.getByRole('combobox', { name: 'Type d’opération' }).click();
  await page.getByRole('option', { name: 'Versement' }).click();
  await page.getByLabel('Montant').fill('500');
  await page.getByLabel('Libellé').fill('Virement entrant');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await openAccountDetailTab(page, 'Opérations');

  const depositRow = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'Versement', exact: true }),
  });

  await expect(page.getByText('Opération ajoutée : Versement')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Versement', exact: true }),
  ).toBeVisible();
  await expect(depositRow).toContainText('Virement entrant');
  await expect(depositRow).toContainText('+500,00 €');
  await expect(
    page.locator('[data-slot="card"]').filter({
      has: page.getByText('Liquidités', { exact: true }),
    }),
  ).toContainText('500,00 €');
});

test('authenticated users can add a buy operation from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'trader@example.com',
    name: 'Trader',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'Amundi MSCI World ETF',
    symbol: 'CW8',
    isin: 'LU1681043599',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');

  await page
    .getByRole('button', { name: 'Ajouter une opération' })
    .first()
    .click();
  const addOperationDialog = page.getByRole('dialog', {
    name: 'Ajouter une opération',
  });
  await expect(addOperationDialog).toBeVisible();
  await addOperationDialog
    .getByRole('combobox', { name: 'Position concernée' })
    .click();
  const positionOption = page
    .locator('[data-slot="combobox-content"]')
    .getByRole('option', {
      name: 'Amundi MSCI World ETF ETF · CW8 · LU1681043599',
    });
  await expect(positionOption).toBeVisible();
  await positionOption.click();
  await expect(
    addOperationDialog
      .locator('p')
      .filter({ hasText: 'ETF · CW8 · LU1681043599' }),
  ).toBeVisible();
  await addOperationDialog
    .getByRole('spinbutton', { name: /Quantité de titres/ })
    .fill('2');
  await addOperationDialog.getByLabel('Prix unitaire').fill('512.30');
  await addOperationDialog.getByLabel('Frais').fill('1.99');
  await addOperationDialog.getByLabel('Note').fill('Ordre CTO');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await expectActiveAccountDetailTab(page, 'Opérations');

  await expect(page.getByText('Opération ajoutée : Achat')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Achat', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Achat', exact: true }),
    }),
  ).toContainText('Amundi MSCI World ETF');
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Achat', exact: true }),
    }),
  ).toContainText('Quantité2');
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Achat', exact: true }),
    }),
  ).toContainText('Prix unitaire512,30');
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Achat', exact: true }),
    }),
  ).toContainText('Frais1,99');
  await expect(
    page.getByRole('cell', { name: 'Ordre CTO', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: '-1 026,59 €', exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('[data-slot="card"]').filter({
      has: page.getByText('Liquidités', { exact: true }),
    }),
  ).toContainText('-1 026,59 €');
  await expect(page.getByText('Liquidités négatives')).toBeVisible();
  await expect(
    page.getByText(
      'Certaines opérations ont probablement été saisies avant les versements correspondants.',
    ),
  ).toBeVisible();
});

test('assurance-vie users can add a paired arbitrage while PEA users cannot', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'arbitrage@example.com',
    name: 'Arbitrage User',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie arbitrage',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Suravenir',
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
    label: 'Fonds euros Suravenir',
    isin: 'FR001400XYZ1',
  });
  await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.opcvm,
    label: 'OPCVM Monde',
    isin: 'FR001400XYZ2',
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '1500.00',
    description: 'Solde initial support',
    executedAt: new Date('2026-04-01T00:00:00.000Z'),
    portfolioPositionId: lifeInsurancePosition.id,
    assetLabel: lifeInsurancePosition.label,
    assetIsin: 'FR001400XYZ1',
    assetType: lifeInsurancePosition.assetType,
  });
  const peaAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA sans arbitrage',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: peaAccount.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'Amundi MSCI World ETF',
    symbol: 'CW8',
    isin: 'LU1681043599',
  });

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('button', { name: 'Ajouter un arbitrage' })
    .first()
    .click();
  const lifeInsuranceDialog = page.getByRole('dialog', {
    name: 'Ajouter un arbitrage',
  });
  await expect(
    lifeInsuranceDialog.getByRole('button', {
      name: /Date de l.op.ration/,
    }),
  ).toBeVisible();
  await lifeInsuranceDialog
    .getByRole('combobox', { name: 'Support source' })
    .click();
  await page.getByRole('option', { name: /Fonds euros Suravenir/ }).click();
  const arbitrageAmountInput = lifeInsuranceDialog.getByRole('spinbutton', {
    name: /Montant arbitr/,
  });
  await expect(arbitrageAmountInput).toHaveAttribute('max', '1500.00');
  await arbitrageAmountInput.fill('1600');
  await expect(
    lifeInsuranceDialog.getByText(/Vous essayez de sortir plus que le montant/),
  ).toBeVisible();
  await lifeInsuranceDialog
    .getByRole('combobox', { name: 'Support cible' })
    .click();
  await page.getByRole('option', { name: /OPCVM Monde/ }).click();
  await arbitrageAmountInput.fill('300');
  await expect(
    lifeInsuranceDialog.getByRole('spinbutton', { name: /Frais/ }),
  ).toHaveAttribute('max', '299.99');
  await lifeInsuranceDialog
    .getByRole('spinbutton', { name: /Frais/ })
    .fill('5');
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page.getByText('Arbitrage ajouté')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Arbitrage sortant', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Arbitrage entrant', exact: true }),
  ).toBeVisible();

  await page.goto(getAccountRoute(peaAccount.id));
  await openAccountDetailTab(page, 'Opérations');
  await expect(
    page.getByRole('button', { name: 'Ajouter un arbitrage' }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Ajouter une opération' })
    .first()
    .click();
  const peaDialog = page.getByRole('dialog', {
    name: 'Ajouter une opération',
  });
  await peaDialog.getByRole('combobox', { name: /Type d.op.ration/ }).click();

  await expect(
    page.getByRole('option', { name: 'Arbitrage entrant' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('option', { name: 'Arbitrage sortant' }),
  ).toHaveCount(0);
});

test('authenticated users cannot sell more than the current position quantity', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'oversell@example.com',
    name: 'Oversell User',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    symbol: 'CW8',
    isin: 'LU1681043599',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '0.00',
    description: 'Solde initial position',
    executedAt: new Date('2026-04-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetSymbol: 'CW8',
    assetIsin: 'LU1681043599',
    assetType: position.assetType,
    quantity: '2.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');
  await page
    .getByRole('button', { name: 'Vendre Amundi MSCI World ETF' })
    .click();

  const sellDialog = page.getByRole('dialog', {
    name: 'Ajouter une opération',
  });
  await expect(sellDialog).toBeVisible();
  const quantityInput = sellDialog.getByRole('spinbutton', {
    name: /Quantité de titres/,
  });

  await expect(quantityInput).toHaveAttribute('max', '2.00000000');

  await sellDialog
    .locator('form')
    .evaluate((form) => form.setAttribute('novalidate', 'true'));
  await quantityInput.fill('3');
  await sellDialog.getByLabel('Prix unitaire').fill('100');

  await expect(
    sellDialog.getByText('Vente supérieure à la position détenue'),
  ).toBeVisible();
  await expect(
    sellDialog.getByText(
      "Vous essayez de vendre plus que la quantité actuellement détenue sur cette position : 2. Diminuez la vente ou corrigez d'abord les opérations d'achat et de vente enregistrées.",
    ),
  ).toBeVisible();
});

test('authenticated users can open a prefilled buy dialog from a position row shortcut', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'shortcut@example.com',
    name: 'Shortcut User',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'Amundi MSCI World ETF',
    symbol: 'CW8',
    isin: 'LU1681043599',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Acheter Amundi MSCI World ETF' })
    .click();

  const addOperationDialog = page.getByRole('dialog', {
    name: 'Ajouter une opération',
  });

  await expect(addOperationDialog).toBeVisible();
  await expect(
    addOperationDialog.getByRole('combobox', { name: 'Type d’opération' }),
  ).toContainText('Achat');
  await expect(
    addOperationDialog
      .locator('p')
      .filter({ hasText: 'ETF · CW8 · LU1681043599' }),
  ).toBeVisible();
});

test('authenticated users can edit a transaction from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'editor@example.com',
    name: 'Editor',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    amount: '500.00',
    description: 'Virement entrant',
    executedAt: new Date('2025-12-06T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');

  const activeTabPanel = page.locator('[data-slot="tabs-content"]:visible');
  const operationGroup = activeTabPanel
    .locator('section')
    .filter({ hasText: 'décembre 2025' })
    .first();
  await expect(operationGroup).toContainText('décembre 2025');
  await expect(operationGroup).toContainText('1 opération');
  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'Versement', exact: true }),
  });

  await row.getByRole('button', { name: /Ouvrir les actions/ }).click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();
  await expect(
    page.getByRole('heading', { name: 'Modifier l’opération' }),
  ).toBeVisible();
  await page.getByLabel('Montant').fill('600');
  await page.getByLabel('Libellé').fill('Versement mensuel');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByText('Opération mise à jour : Versement'),
  ).toBeVisible();
  await expectActiveAccountDetailTab(page, 'Opérations');
  await expect(row).toContainText('Versement mensuel');
  await expect(row).toContainText('+600,00 €');
  await expect(
    page.locator('[data-slot="card"]').filter({
      has: page.getByText('Liquidités', { exact: true }),
    }),
  ).toContainText('600,00 €');
});

test('authenticated users can delete a transaction from an account detail page', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'deleter@example.com',
    name: 'Deleter',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    amount: '500.00',
    description: 'Virement entrant',
    executedAt: new Date('2025-12-06T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'Versement', exact: true }),
  });

  await row.getByRole('button', { name: /Ouvrir les actions/ }).click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  await expect(
    page.getByRole('heading', { name: 'Supprimer cette opération ?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(page.getByText('Aucune opération pour le moment')).toBeVisible();
  await expectActiveAccountDetailTab(page, 'Opérations');
  await expect(
    page.getByRole('cell', { name: 'Versement', exact: true }),
  ).toHaveCount(0);
});

test('authenticated users can filter account operations by search, kind and period', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'operation-filters@example.com',
    name: 'Operation Filters',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO filtrable',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });

  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    amount: '1026.59',
    description: 'Ordre CW8 long terme',
    executedAt: new Date('2026-05-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    ...(position.symbol ? { assetSymbol: position.symbol } : {}),
    ...(position.isin ? { assetIsin: position.isin } : {}),
    quantity: '2.00000000',
    unitPrice: '512.30',
    feeAmount: '1.99',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    amount: '500.00',
    description: 'Virement mensuel',
    executedAt: new Date('2026-05-10T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');

  await page.getByRole('searchbox', { name: 'Recherche' }).fill('cw8');
  await expect(
    page.getByRole('cell', { name: 'Ordre CW8 long terme' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Virement mensuel' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(page.getByRole('searchbox', { name: 'Recherche' })).toHaveValue(
    '',
  );
  const operationFilter = page.getByRole('combobox', { name: 'Opération' });
  await expect(async () => {
    await operationFilter.click();
    await page.getByRole('option', { name: 'Versement', exact: true }).click();
    await expect(operationFilter).toContainText('Versement', {
      timeout: 1_000,
    });
  }).toPass({ timeout: 5_000 });
  await expect(
    page.getByRole('cell', { name: 'Virement mensuel' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Ordre CW8 long terme' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(operationFilter).toContainText('Toutes les opérations');
  await selectFilterDateRange(page, { fromDay: '1', toDay: '5' });
  await expect(
    page.getByRole('cell', { name: 'Ordre CW8 long terme' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Virement mensuel' }),
  ).toHaveCount(0);
});

test('authenticated users can paginate account operations', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'operation-pagination@example.com',
    name: 'Operation Pagination',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA pagination',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await Promise.all(
    Array.from({ length: 11 }, (_, index) =>
      seedPortfolioTransaction({
        accountId: account.id,
        kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
        amount: String(100 + index),
        description: `Versement pagination ${index + 1}`,
        executedAt: new Date(Date.UTC(2026, 4, index + 1)),
      }),
    ),
  );

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');

  await expect(page.getByText('11 opérations')).toBeVisible();
  await expect(
    page
      .getByRole('cell', { name: 'Versement pagination 11', exact: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Versement pagination 1', exact: true }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Page 2' }).click();

  await expect(
    page
      .getByRole('cell', { name: 'Versement pagination 1', exact: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Versement pagination 11', exact: true }),
  ).toHaveCount(0);
});

test('account detail pages list existing account movements', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    amount: '500.00',
    description: 'Virement entrant',
    executedAt: new Date('2025-12-06T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'Versement', exact: true }),
  });

  await expect(row).toContainText('06/12/2025');
  await expect(row).toContainText('Versement');
  await expect(row).toContainText('Virement entrant');
  await expect(row).toContainText('+500,00 €');
});

test('account detail pages expose stacked positions and operations on mobile', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'mobile@example.com',
    name: 'Mobile User',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    amount: '1026.59',
    description: 'Ordre CTO',
    executedAt: new Date('2025-12-08T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    ...(position.symbol ? { assetSymbol: position.symbol } : {}),
    ...(position.isin ? { assetIsin: position.isin } : {}),
    quantity: '2.00000000',
    unitPrice: '512.30',
    feeAmount: '1.99',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2025-12-15T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await expect(
    page.getByRole('button', { name: 'Acheter Amundi MSCI World ETF' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Vendre Amundi MSCI World ETF' }),
  ).toBeVisible();
  await openAccountDetailTab(page, 'Opérations');
  const activeTabPanel = page.locator('[data-slot="tabs-content"]:visible');
  const mobileOperationGroup = activeTabPanel
    .locator('section')
    .filter({ hasText: 'décembre 2025' })
    .first();
  await expect(mobileOperationGroup).toContainText('décembre 2025');
  await expect(mobileOperationGroup).toContainText('1 opération');
  await expect(mobileOperationGroup).toContainText('-1 026,59 €');
  await expect(
    activeTabPanel.locator('[data-slot="accordion-item"]').first(),
  ).toContainText('Achat · Amundi MSCI World ETF');

  await page.getByRole('button', { name: 'Détails de l’opération' }).click();
  const mobileOperationItem = activeTabPanel
    .locator('[data-slot="accordion-item"]')
    .first();
  await expect(
    mobileOperationItem.locator('dt').filter({ hasText: 'Symbole' }),
  ).toBeVisible();
  await expect(
    mobileOperationItem.locator('dt').filter({ hasText: 'Note' }),
  ).toBeVisible();
  await expect(mobileOperationItem.getByText('Ordre CTO')).toBeVisible();
  await expect(mobileOperationItem.getByText('CW8')).toBeVisible();

  await openAccountDetailTab(page, 'Positions');
  await page.getByRole('button', { name: 'Détails de la position' }).click();
  const mobilePositionItem = activeTabPanel
    .locator('[data-slot="accordion-item"]')
    .first();
  await expect(mobilePositionItem.getByText('ISIN')).toBeVisible();
  await expect(mobilePositionItem.getByText('LU1681043599')).toBeVisible();
  await openAccountDetailTab(page, 'Valorisations');
  const mobileValuationGroup = page
    .locator('section')
    .filter({ hasText: 'Valorisation du 15/12/2025' })
    .first();
  await expect(mobileValuationGroup).toContainText(
    'Valorisation du 15/12/2025',
  );
  await expect(mobileValuationGroup).toContainText('1 position');
  await expect(mobileValuationGroup).toContainText('Amundi MSCI World ETF');
  await expect(mobileValuationGroup).toContainText('1 200,00 €');
});
