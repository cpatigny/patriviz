import { expect, test } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import { getAccountRoute } from '../../lib/constants/routes';
import { openAccountDetailTab } from './account-detail-helpers';
import { signInWithSeededSession } from './auth-helpers';
import {
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioCorporateAction,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
} from '../support/test-auth-db';

test.beforeEach(async () => {
  await resetTestAuthState();
});

for (const scenario of [
  {
    email: 'split-display@example.com',
    expectedHolding: '20 titres',
    expectedHistoryQuantity: '20',
    expectedPru: /50,00\s*€/,
    historyLabel: 'Fractionnement · Action Test',
    kind: 'SPLIT' as const,
    ratioDenominator: 1,
    ratioNumerator: 2,
    resultingQuantity: '20.00000000',
  },
  {
    email: 'reverse-split-display@example.com',
    expectedHolding: '1 titre',
    expectedHistoryQuantity: '1',
    expectedPru: /1\s*000,00\s*€/,
    historyLabel: 'Regroupement · Action Test',
    kind: 'REVERSE_SPLIT' as const,
    ratioDenominator: 10,
    ratioNumerator: 1,
    resultingQuantity: '1.00000000',
  },
]) {
  test(`keeps displayed quantity and PRU coherent after ${scenario.kind}`, async ({
    context,
    page,
  }) => {
    const { user } = await signInWithSeededSession(context, {
      email: scenario.email,
      name: 'Corporate Action User',
    });
    const account = await seedPortfolioAccount({
      institution: 'Courtier Test',
      kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      name: `CTO ${scenario.kind}`,
      profileId: user.profileId,
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
      label: 'Action Test',
      symbol: 'TEST',
    });
    await seedPortfolioTransaction({
      accountId: account.id,
      amount: '1000.00',
      assetLabel: position.label,
      assetSymbol: 'TEST',
      assetType: position.assetType,
      executedAt: new Date('2026-01-10T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      portfolioPositionId: position.id,
      quantity: '10.00000000',
      unitPrice: '100.00000000',
    });
    await seedPortfolioCorporateAction({
      accountId: account.id,
      effectiveAt: new Date('2026-02-10T00:00:00.000Z'),
      kind: scenario.kind,
      positionId: position.id,
      ratioDenominator: scenario.ratioDenominator,
      ratioNumerator: scenario.ratioNumerator,
      resultingQuantity: scenario.resultingQuantity,
    });
    await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: new Date('2026-01-15T00:00:00.000Z'),
      value: '1200.00',
    });

    await page.goto(getAccountRoute(account.id));
    await openAccountDetailTab(page, 'Supports');
    const positionRow = page
      .getByRole('row')
      .filter({ hasText: 'Action Test' });
    await expect(positionRow).toContainText(scenario.expectedHolding);
    await expect(positionRow).not.toContainText(
      'Opération enregistrée depuis la dernière valorisation',
    );
    await positionRow.getByRole('button', { name: 'Détails' }).click();
    const detailsRow = page
      .locator('tr[aria-hidden="false"]')
      .filter({ hasText: 'PRU' });
    await expect(detailsRow).toContainText(scenario.expectedPru);

    await openAccountDetailTab(page, 'Opérations');
    const operationTable = page.locator('tbody');
    const historyKind = scenario.historyLabel.split(' · ')[0]!;
    const actionRow = operationTable
      .getByRole('row')
      .filter({ hasText: historyKind });
    await expect(
      actionRow.getByText(historyKind, { exact: true }),
    ).toBeVisible();
    await expect(
      actionRow.getByText('Action Test', { exact: true }),
    ).toBeVisible();
    await expect(
      actionRow.getByText(
        new RegExp(
          `Ratio ${scenario.ratioNumerator}/${scenario.ratioDenominator}.*Quantité finale ${scenario.expectedHistoryQuantity}`,
        ),
      ),
    ).toBeVisible();
    await expect(
      actionRow.getByText('Calculée à partir du ratio'),
    ).toBeVisible();
  });
}

test('creates a calculated split from the account UI and refreshes displayed holdings', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'split-create@example.com',
    name: 'Split Creator',
  });
  const account = await seedPortfolioAccount({
    institution: 'Courtier Test',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    name: 'CTO split manuel',
    profileId: user.profileId,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    label: 'Action Manuelle',
    symbol: 'MAN',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '1000.00',
    assetLabel: position.label,
    assetSymbol: 'MAN',
    assetType: position.assetType,
    executedAt: new Date('2026-01-10T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: position.id,
    quantity: '10.00000000',
    unitPrice: '100.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2026-01-11T00:00:00.000Z'),
    value: '1000.00',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');
  await page.getByRole('button', { name: 'Ajouter une opération' }).click();
  const transactionDialog = page.getByRole('dialog', {
    name: 'Ajouter une opération',
  });
  await transactionDialog
    .getByRole('combobox', { name: 'Type d’opération' })
    .click();
  await page.getByRole('option', { name: 'Fractionnement' }).click();
  let dialog = page.getByRole('dialog', {
    name: 'Ajouter un fractionnement',
  });
  await dialog.getByRole('combobox', { name: 'Type d’opération' }).click();
  await page.getByRole('option', { name: 'Achat' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Ajouter une opération' }),
  ).toBeVisible();
  await page
    .getByRole('dialog', { name: 'Ajouter une opération' })
    .getByRole('combobox', { name: 'Type d’opération' })
    .click();
  await page.getByRole('option', { name: 'Fractionnement' }).click();
  dialog = page.getByRole('dialog', {
    name: 'Ajouter un fractionnement',
  });
  await expect(dialog.getByText('Quantité calculée après')).toBeVisible();
  await expect(dialog.getByText('20')).toBeVisible();
  await dialog
    .getByRole('textbox', { name: 'Date d’effet (requis)' })
    .fill('10/02/2026');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();

  await openAccountDetailTab(page, 'Supports');
  const positionRow = page
    .getByRole('row')
    .filter({ hasText: 'Action Manuelle' });
  await expect(positionRow).toContainText('20 titres');
  await positionRow.getByRole('button', { name: 'Détails' }).click();
  await expect(
    page.locator('tr[aria-hidden="false"]').filter({ hasText: 'PRU' }),
  ).toContainText(/50,00\s*€/);

  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('button', { name: /Ouvrir les actions pour fractionnement/i })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();
  const editDialog = page.getByRole('dialog', {
    name: 'Modifier l’opération sur titres',
  });
  await editDialog.getByLabel(/Nouvelles parts dans le ratio/).fill('3');
  await expect(editDialog.getByText('30', { exact: true })).toBeVisible();
  await editDialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(editDialog).toBeHidden();

  await openAccountDetailTab(page, 'Supports');
  await expect(positionRow).toContainText('30 titres');
  await positionRow.getByRole('button', { name: 'Détails' }).click();
  await expect(
    page.locator('tr[aria-hidden="false"]').filter({ hasText: 'PRU' }),
  ).toContainText(/33,33\s*€/);

  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('button', { name: /Ouvrir les actions pour fractionnement/i })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  const deleteDialog = page.getByRole('alertdialog', {
    name: 'Supprimer ce fractionnement ?',
  });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Confirmer' }).click();
  await expect(page.getByText('Opération sur titres supprimée.')).toBeVisible();

  await openAccountDetailTab(page, 'Supports');
  await expect(positionRow).toContainText('10 titres');
  await positionRow.getByRole('button', { name: 'Détails' }).click();
  await expect(
    page.locator('tr[aria-hidden="false"]').filter({ hasText: 'PRU' }),
  ).toContainText(/100,00\s*€/);
  await openAccountDetailTab(page, 'Opérations');
  await expect(
    page.getByRole('cell', { name: 'Fractionnement', exact: true }),
  ).toHaveCount(0);
});

test('records reverse-split cash in lieu without deducting the fraction twice', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'reverse-split-cash-in-lieu@example.com',
    name: 'Cash In Lieu User',
  });
  const account = await seedPortfolioAccount({
    institution: 'Courtier Test',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    name: 'CTO soulte',
    profileId: user.profileId,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    label: 'Action Soulte',
    symbol: 'SLT',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '370.00',
    assetLabel: position.label,
    assetSymbol: 'SLT',
    assetType: position.assetType,
    executedAt: new Date('2026-01-10T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: position.id,
    quantity: '37.00000000',
    unitPrice: '10.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');
  await page.getByRole('button', { name: 'Ajouter une opération' }).click();
  await page.getByRole('combobox', { name: 'Type d’opération' }).click();
  await page.getByRole('option', { name: 'Regroupement' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ajouter un regroupement' });
  await dialog
    .getByRole('textbox', { name: 'Date d’effet (requis)' })
    .fill('10/02/2026');
  await dialog.getByLabel(/Quantité réellement créditée/).fill('3');
  await dialog
    .getByRole('checkbox', { name: /J’ai reçu une compensation en espèces/i })
    .check();
  await expect(
    dialog.getByText('Fraction compensée par la soulte'),
  ).toBeVisible();
  await expect(dialog.getByText('0,7 part', { exact: true })).toBeVisible();
  await dialog.getByLabel(/Montant net reçu/).fill('7');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page
      .getByRole('region', { name: 'Résumé financier du compte' })
      .getByText('Liquidités', { exact: true })
      .locator('..'),
  ).toContainText('7,00 €');

  await openAccountDetailTab(page, 'Supports');
  await expect(
    page.getByRole('row').filter({ hasText: 'Action Soulte' }),
  ).toContainText('3 titres');
  await openAccountDetailTab(page, 'Opérations');
  const operationTable = page.locator('tbody');
  await expect(operationTable.getByText(/Soulte pour 0,7 part/)).toBeVisible();
  await expect(operationTable.getByText(/\+7,00\s*€/)).toBeVisible();
  await expect(operationTable.getByText(/Quantité finale 3/)).toBeVisible();

  await page
    .getByRole('button', { name: /Ouvrir les actions pour regroupement/i })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();
  let editDialog = page.getByRole('dialog', {
    name: 'Modifier l’opération sur titres',
  });
  await editDialog.getByLabel(/Montant net reçu/).fill('8');
  await editDialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(editDialog).toBeHidden();
  await expect(
    page
      .getByRole('region', { name: 'Résumé financier du compte' })
      .getByText('Liquidités', { exact: true })
      .locator('..'),
  ).toContainText('8,00 €');
  await expect(operationTable.getByText(/Soulte pour 0,7 part/)).toBeVisible();
  await expect(operationTable.getByText(/\+8,00\s*€/)).toBeVisible();

  await page.reload();
  await openAccountDetailTab(page, 'Opérations');
  await page
    .getByRole('button', { name: /Ouvrir les actions pour regroupement/i })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();
  editDialog = page.getByRole('dialog', {
    name: 'Modifier l’opération sur titres',
  });
  await expect(editDialog).toBeVisible();
  await editDialog
    .getByRole('checkbox', { name: /J’ai reçu une compensation en espèces/i })
    .uncheck();
  await editDialog.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(
    page
      .getByRole('region', { name: 'Résumé financier du compte' })
      .getByText('Liquidités', { exact: true })
      .locator('..'),
  ).toContainText('0,00 €');
  await expect(page.getByText(/Soulte pour/)).toHaveCount(0);

  await page
    .getByRole('button', { name: /Ouvrir les actions pour regroupement/i })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  const deleteDialog = page.getByRole('alertdialog', {
    name: 'Supprimer ce regroupement ?',
  });
  await expect(deleteDialog).toBeVisible();
  await expect(
    deleteDialog.getByText(/quantités, le prix de revient et les analyses/i),
  ).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(deleteDialog).toBeHidden();

  await page
    .getByRole('button', { name: /Ouvrir les actions pour regroupement/i })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  const confirmedDeleteDialog = page.getByRole('alertdialog', {
    name: 'Supprimer ce regroupement ?',
  });
  await confirmedDeleteDialog
    .getByRole('button', { name: 'Confirmer' })
    .click();
  await expect(page.getByText('Opération sur titres supprimée.')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Regroupement', exact: true }),
  ).toHaveCount(0);

  await openAccountDetailTab(page, 'Supports');
  await expect(
    page.getByRole('row').filter({ hasText: 'Action Soulte' }),
  ).toContainText('37 titres');
});

test('refuses to delete a split required by a later sale', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'split-protected-delete@example.com',
    name: 'Protected Split User',
  });
  const account = await seedPortfolioAccount({
    institution: 'Courtier Test',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    name: 'CTO split protégé',
    profileId: user.profileId,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    label: 'Action Protégée',
    symbol: 'PRT',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '1000.00',
    assetLabel: position.label,
    assetSymbol: 'PRT',
    assetType: position.assetType,
    executedAt: new Date('2026-01-10T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: position.id,
    quantity: '10.00000000',
    unitPrice: '100.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Opérations');
  await page.getByRole('button', { name: 'Ajouter une opération' }).click();
  await page.getByRole('combobox', { name: 'Type d’opération' }).click();
  await page.getByRole('option', { name: 'Fractionnement' }).click();
  const createDialog = page.getByRole('dialog', {
    name: 'Ajouter un fractionnement',
  });
  await createDialog
    .getByRole('textbox', { name: 'Date d’effet (requis)' })
    .fill('10/02/2026');
  await createDialog.getByRole('button', { name: 'Enregistrer' }).click();

  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '900.00',
    assetLabel: position.label,
    assetSymbol: 'PRT',
    assetType: position.assetType,
    executedAt: new Date('2026-03-10T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.sell,
    portfolioPositionId: position.id,
    quantity: '15.00000000',
    unitPrice: '60.00000000',
  });
  await page.reload();
  await openAccountDetailTab(page, 'Opérations');

  await page
    .getByRole('button', { name: /Ouvrir les actions pour fractionnement/i })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  const deleteDialog = page.getByRole('alertdialog', {
    name: 'Supprimer ce fractionnement ?',
  });
  await deleteDialog.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByText(
      'Cette modification rendrait une détention ultérieure négative.',
    ),
  ).toBeVisible();
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Annuler' }).click();
  await page.reload();
  await openAccountDetailTab(page, 'Opérations');
  await expect(
    page.getByRole('cell', { name: 'Fractionnement', exact: true }),
  ).toBeVisible();
  await openAccountDetailTab(page, 'Supports');
  await expect(
    page.getByRole('row').filter({ hasText: 'Action Protégée' }),
  ).toContainText('5 titres');
});
