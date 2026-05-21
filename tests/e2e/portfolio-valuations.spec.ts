import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import { getAccountRoute } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  countPortfolioValuationSnapshotsForPosition,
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
  await page.locator(getAccountDetailTabSelector(tabName)).click();
}

async function expectActiveAccountDetailTab(
  page: Page,
  tabName: 'Opérations' | 'Positions' | 'Valorisations',
) {
  await expect(
    page.locator(getAccountDetailTabSelector(tabName)),
  ).toHaveAttribute('aria-selected', 'true');
}

function getAccountDetailTabSelector(
  tabName: 'Opérations' | 'Positions' | 'Valorisations',
) {
  const tabValues = {
    Opérations: 'transactions',
    Positions: 'positions',
    Valorisations: 'valuations',
  } as const;

  return `[data-account-detail-tab="${tabValues[tabName]}"]`;
}

async function selectFilterDateRange(
  page: Page,
  input: { fromDay: string; toDay: string },
) {
  await page.getByRole('button', { name: /^Période :/ }).click();
  await page.getByRole('gridcell', { name: input.fromDay }).first().click();
  await page.getByRole('gridcell', { name: input.toDay }).first().click();
}

test('authenticated users can add a valuation snapshot from an account detail page', async ({
  context,
  page,
}) => {
  const expectedValuationDate = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(
    new Date(
      Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 15),
    ),
  );

  const { user } = await signInWithSeededSession(context, {
    email: 'valuer@example.com',
    name: 'Valuer',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    symbol: 'CW8',
    isin: 'LU1681043599',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');

  await page
    .getByRole('button', { name: 'Ajouter des valorisations' })
    .first()
    .click();
  await expect(
    page.getByRole('heading', { name: 'Ajouter des valorisations' }),
  ).toBeVisible();
  const valuationDialog = page.getByRole('dialog', {
    name: 'Ajouter des valorisations',
  });
  await valuationDialog.locator('[data-slot="popover-trigger"]').click();
  await page.getByRole('gridcell', { name: '15' }).click();
  await page
    .getByLabel('Valeur totale de la ligne pour Amundi MSCI World ETF')
    .fill('500');
  const valuationResponse = page.waitForResponse(
    (response) =>
      response.url().includes(getAccountRoute(account.id)) &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Ajouter les valorisations' }).click();
  expect((await valuationResponse).ok()).toBe(true);
  await page.reload();
  await expectActiveAccountDetailTab(page, 'Valorisations');

  await expect(page.getByText(`Au ${expectedValuationDate}`)).toBeVisible();
  const valuationChart = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Évolution du compte', { exact: true }),
  });
  await expect(valuationChart).toContainText(
    `Dernier point : ${expectedValuationDate}`,
  );
  await expect(valuationChart).toContainText('Couverture complète');
  await expect(valuationChart.locator('[data-chart]')).toBeVisible();
  await expect(page.getByText('500,00 €').first()).toBeVisible();
  await expect(
    page.getByRole('row', {
      name: new RegExp(
        `${expectedValuationDate}.*Amundi MSCI World ETF.*500,00`,
      ),
    }),
  ).toBeVisible();
  const valuationRow = page.getByRole('row', {
    name: new RegExp(`${expectedValuationDate}.*Amundi MSCI World ETF.*500,00`),
  });
  await expect(valuationRow).toBeVisible();
});

test('authenticated users can import valuation snapshots from a CSV preview', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-importer@example.com',
    name: 'Valuation Importer',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA import valorisations',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'ETF CSV E2E',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    symbol: 'CSV',
    isin: 'FR001400CSV1',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');
  await page
    .getByRole('button', { name: 'Importer des valorisations' })
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Importer des valorisations',
  });
  await expect(dialog).toBeVisible();
  const csvText = [
    'date;position_label;isin;symbol;value;currency',
    '2026-05-12;ETF CSV E2E;FR001400CSV1;CSV;1234,56;EUR',
  ].join('\n');
  await dialog.getByLabel('Fichier CSV').setInputFiles({
    buffer: Buffer.from(csvText, 'utf8'),
    mimeType: 'text/csv',
    name: 'valorisations-e2e.csv',
  });
  await expect(dialog.getByLabel('Contenu CSV à prévisualiser')).toHaveValue(
    csvText,
  );
  await dialog.getByRole('button', { name: /Pr.visualiser/ }).click();

  await expect(dialog.getByLabel(/Pr.*tes 1/)).toBeVisible();
  await expect(dialog.getByLabel(/Erreurs 0/)).toBeVisible();
  await dialog.getByRole('button', { name: /Appliquer/ }).click();
  await expect
    .poll(() => countPortfolioValuationSnapshotsForPosition(position.id), {
      timeout: 15_000,
    })
    .toBe(1);

  await page.goto(
    `${getAccountRoute(account.id)}?e2eRefresh=${Date.now()}#account-tab-valuations`,
  );
  await expectActiveAccountDetailTab(page, 'Valorisations');

  await expect(page.getByText('Au 12/05/2026')).toBeVisible();
  await expect(
    page.getByRole('row', {
      name: /12\/05\/2026.*ETF CSV E2E.*1.234,56/,
    }),
  ).toBeVisible();
});

test('authenticated users are guided to archive sold positions and can include them in valuations', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'sold-position@example.com',
    name: 'Sold Position User',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const activePosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    symbol: 'CW8',
    isin: 'LU1681043599',
  });
  const soldPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Position importée',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    amount: '1000.00',
    executedAt: new Date('2026-04-01T00:00:00.000Z'),
    portfolioPositionId: activePosition.id,
    assetLabel: activePosition.label,
    assetSymbol: 'CW8',
    assetIsin: 'LU1681043599',
    assetType: activePosition.assetType,
    quantity: '2.00000000',
    unitPrice: '500.00000000',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    amount: '1000.00',
    executedAt: new Date('2026-04-01T00:00:00.000Z'),
    portfolioPositionId: soldPosition.id,
    assetLabel: soldPosition.label,
    assetSymbol: 'AI',
    assetType: soldPosition.assetType,
    quantity: '10.00000000',
    unitPrice: '100.00000000',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.sell,
    amount: '1000.00',
    executedAt: new Date('2026-04-02T00:00:00.000Z'),
    portfolioPositionId: soldPosition.id,
    assetLabel: soldPosition.label,
    assetSymbol: 'AI',
    assetType: soldPosition.assetType,
    quantity: '10.00000000',
    unitPrice: '100.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  const soldPositionRow = page
    .getByRole('row')
    .filter({ hasText: 'Air Liquide' });
  await expect(soldPositionRow).toContainText(
    'Position soldée. Archivez-la si elle ne doit plus apparaître dans le suivi courant.',
  );
  await expect(
    page
      .getByRole('row')
      .filter({ hasText: 'Position importée' })
      .getByText('Position soldée.'),
  ).toHaveCount(0);

  await openAccountDetailTab(page, 'Valorisations');
  await page
    .getByRole('button', { name: 'Ajouter des valorisations' })
    .first()
    .click();

  const valuationDialog = page.getByRole('dialog', {
    name: 'Ajouter des valorisations',
  });
  await expect(valuationDialog).toBeVisible();
  await expect(
    valuationDialog.getByText('Positions vendues ou soldées', { exact: true }),
  ).toBeVisible();
  await expect(
    valuationDialog.getByLabel('Valeur totale de la ligne pour Air Liquide'),
  ).toHaveCount(0);
  await expect(
    valuationDialog.getByLabel(
      'Valeur totale de la ligne pour Amundi MSCI World ETF',
    ),
  ).toBeVisible();
  await expect(
    valuationDialog.getByLabel(
      'Valeur totale de la ligne pour Position importée',
    ),
  ).toBeVisible();

  await valuationDialog
    .getByText('Inclure les positions vendues ou soldées')
    .click();

  await expect(
    valuationDialog.getByLabel('Valeur totale de la ligne pour Air Liquide'),
  ).toBeVisible();
});

test('authenticated users can filter valuations by search, position and period', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-filters@example.com',
    name: 'Valuation Filters',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA valorisations filtrables',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const etfPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  const stockPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
  });

  await seedPortfolioValuationSnapshot({
    positionId: etfPosition.id,
    value: '1200.00',
    valuedAt: new Date('2026-05-01T00:00:00.000Z'),
  });
  await seedPortfolioValuationSnapshot({
    positionId: stockPosition.id,
    value: '900.00',
    valuedAt: new Date('2026-05-10T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');

  await page.getByRole('searchbox', { name: 'Recherche' }).fill('cw8');
  await expect(
    page.getByRole('row', { name: /Amundi MSCI World ETF/ }).first(),
  ).toBeVisible();
  await expect(page.getByRole('row', { name: /Air Liquide/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(page.getByRole('searchbox', { name: 'Recherche' })).toHaveValue(
    '',
  );
  const positionFilter = page.getByRole('combobox', {
    exact: true,
    name: 'Position',
  });
  await expect(async () => {
    await positionFilter.click();
    await page.getByRole('option', { name: /Air Liquide/ }).click();
    await expect(positionFilter).toContainText(/Air Liquide/, {
      timeout: 1_000,
    });
  }).toPass({ timeout: 5_000 });
  await expect(
    page.getByRole('row', { name: /Air Liquide/ }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('row', { name: /Amundi MSCI World ETF/ }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await selectFilterDateRange(page, { fromDay: '1', toDay: '5' });
  await expect(
    page.getByRole('row', { name: /Amundi MSCI World ETF/ }).first(),
  ).toBeVisible();
  await expect(page.getByRole('row', { name: /Air Liquide/ })).toHaveCount(0);
});

test('historical valuations stay complete when another position starts later', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-later-position@example.com',
    name: 'Valuation Later Position',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA valorisations historiques complètes',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const originalPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  const laterPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide ajoutée plus tard',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
  });

  await seedPortfolioValuationSnapshot({
    positionId: originalPosition.id,
    value: '1200.00',
    valuedAt: new Date('2025-12-31T00:00:00.000Z'),
  });
  await seedPortfolioValuationSnapshot({
    positionId: originalPosition.id,
    value: '1300.00',
    valuedAt: new Date('2026-04-30T00:00:00.000Z'),
  });
  await seedPortfolioValuationSnapshot({
    positionId: laterPosition.id,
    value: '900.00',
    valuedAt: new Date('2026-04-30T00:00:00.000Z'),
  });

  await page.goto(
    `${getAccountRoute(account.id)}?e2eRefresh=${Date.now()}#account-tab-valuations`,
  );

  await expect(page.getByText('Valorisation incomplète')).toHaveCount(0);
  const valuationChart = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Évolution du compte', { exact: true }),
  });
  await expect(valuationChart).toContainText('Couverture complète');
  await page.getByRole('tab', { name: 'Positions' }).click();
  const positionChart = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Valorisation par position', { exact: true }),
  });
  await expect(positionChart.getByText('Données incomplètes')).toHaveCount(0);
});

test('historical valuations become incomplete when old buy history exists', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-old-buy-incomplete@example.com',
    name: 'Valuation Old Buy Incomplete',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA valorisations historiques incomplètes',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const originalPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  const missingPosition = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide attendue historiquement',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
  });

  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    amount: '1200.00',
    executedAt: new Date('2025-01-05T00:00:00.000Z'),
    portfolioPositionId: originalPosition.id,
    assetLabel: originalPosition.label,
    assetSymbol: 'CW8',
    assetIsin: 'LU1681043599',
    assetType: originalPosition.assetType,
    quantity: '6.00000000',
    unitPrice: '200.00000000',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    amount: '900.00',
    executedAt: new Date('2025-01-05T00:00:00.000Z'),
    portfolioPositionId: missingPosition.id,
    assetLabel: missingPosition.label,
    assetSymbol: 'AI',
    assetType: missingPosition.assetType,
    quantity: '5.00000000',
    unitPrice: '180.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: originalPosition.id,
    value: '1300.00',
    valuedAt: new Date('2025-12-31T00:00:00.000Z'),
  });

  await page.goto(
    `${getAccountRoute(account.id)}?e2eRefresh=${Date.now()}#account-tab-valuations`,
  );

  await expect(page.getByText('Valorisation incomplète').first()).toBeVisible();
  await expect(
    page
      .getByText(/sans valorisation sur cette date.*Air Liquide attendue/i)
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Compléter cette date/i }).first(),
  ).toBeVisible();
});

test('authenticated users can paginate valuation date groups', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-pagination@example.com',
    name: 'Valuation Pagination',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA valorisations paginées',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });

  await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      seedPortfolioValuationSnapshot({
        positionId: position.id,
        value: String(1000 + index),
        valuedAt: new Date(Date.UTC(2026, 4, index + 1)),
      }),
    ),
  );

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');

  await expect(page.getByText('6 valorisations')).toBeVisible();
  await expect(
    page.getByText('Valorisation du 06/05/2026').first(),
  ).toBeVisible();
  await expect(page.getByText('Valorisation du 03/05/2026')).toHaveCount(0);

  await page.getByRole('button', { name: 'Page 2' }).click();

  await expect(
    page.getByText('Valorisation du 03/05/2026').first(),
  ).toBeVisible();
  await expect(page.getByText('Valorisation du 06/05/2026')).toHaveCount(0);
});

test('account detail hash links hydrate directly on the requested tab', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'hash-tab@example.com',
    name: 'Hash Tab',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA avec hash',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    symbol: 'CW8',
  });

  await page.goto(`${getAccountRoute(account.id)}#account-tab-valuations`);

  await expectActiveAccountDetailTab(page, 'Valorisations');
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }).first(),
  ).toBeVisible();
});

test('authenticated users can edit a valuation snapshot from an account detail page', async ({
  context,
  page,
}) => {
  const expectedValuationDate = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2026, 4, 2)));
  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-editor@example.com',
    name: 'Valuation Editor',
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
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    value: '500.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');

  const valuationRow = page.getByRole('row', {
    name: new RegExp(`${expectedValuationDate}.*Amundi MSCI World ETF.*500,00`),
  });
  await valuationRow
    .getByRole('button', {
      name: 'Ouvrir les actions pour Amundi MSCI World ETF',
    })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();

  const editDialog = page.getByRole('dialog', {
    name: 'Modifier la valorisation',
  });
  await expect(editDialog).toBeVisible();
  await editDialog.locator('[data-slot="popover-trigger"]').click();
  await page.getByRole('gridcell', { name: '10' }).click();
  await editDialog.getByLabel('Valeur').fill('650');
  await expect(editDialog.getByLabel('Valeur')).toHaveValue('650');
  await editDialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(editDialog).not.toBeVisible();
});

test('authenticated users can delete a valuation snapshot from an account detail page', async ({
  context,
  page,
}) => {
  const expectedValuationDate = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2026, 4, 2)));

  const { user } = await signInWithSeededSession(context, {
    email: 'valuation-deleter@example.com',
    name: 'Valuation Deleter',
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
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    value: '500.00',
    valuedAt: new Date('2026-05-02T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');

  const valuationRow = page.getByRole('row', {
    name: new RegExp(`${expectedValuationDate}.*Amundi MSCI World ETF.*500,00`),
  });
  await valuationRow
    .getByRole('button', {
      name: 'Ouvrir les actions pour Amundi MSCI World ETF',
    })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();

  await expect(page.getByText('Supprimer cette valorisation ?')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByRole('row', {
      name: new RegExp(
        `${expectedValuationDate}.*Amundi MSCI World ETF.*500,00`,
      ),
    }),
  ).toHaveCount(0);
  await expectActiveAccountDetailTab(page, 'Valorisations');
});
