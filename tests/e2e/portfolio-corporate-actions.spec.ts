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
      valuedAt: new Date('2026-02-11T00:00:00.000Z'),
      value: '1200.00',
    });

    await page.goto(getAccountRoute(account.id));
    await openAccountDetailTab(page, 'Supports');
    const positionRow = page
      .getByRole('row')
      .filter({ hasText: 'Action Test' });
    await expect(positionRow).toContainText(scenario.expectedHolding);
    await positionRow.getByRole('button', { name: 'Détails' }).click();
    const detailsRow = page
      .locator('tr[aria-hidden="false"]')
      .filter({ hasText: 'PRU' });
    await expect(detailsRow).toContainText(scenario.expectedPru);

    await openAccountDetailTab(page, 'Opérations');
    await expect(page.getByText(scenario.historyLabel)).toBeVisible();
    await expect(
      page.getByText(
        new RegExp(
          `ratio ${scenario.ratioNumerator}/${scenario.ratioDenominator}.*quantité finale ${scenario.expectedHistoryQuantity}`,
        ),
      ),
    ).toBeVisible();
    await expect(page.getByText('Calculée à partir du ratio')).toBeVisible();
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
  const dialog = page.getByRole('dialog', {
    name: 'Ajouter un fractionnement',
  });
  await expect(dialog.getByText('Quantité calculée après')).toBeVisible();
  await expect(dialog.getByText('20')).toBeVisible();
  await dialog.getByLabel('Date d’effet').fill('2026-02-10');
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
});
