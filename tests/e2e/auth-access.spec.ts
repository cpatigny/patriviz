import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import { ACCOUNT_ACCESS_LABELS } from '../../lib/constants/admin';
import { USER_ROLES, USER_ROLE_LABELS } from '../../lib/constants/auth';
import { LOGIN_COPY } from '../../lib/constants/login';
import {
  APP_NAVIGATION_ITEMS,
  APP_SHELL_COPY,
} from '../../lib/constants/navigation';
import {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import {
  ACCESS_DENIED_REDIRECT,
  APP_ROUTES,
  getAccountRoute,
} from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import {
  resetTestAuthState,
  seedAllowedUser,
  seedAuthenticatedSession,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedUser,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';

const bootstrapAdminEmail = process.env.ADMIN_EMAIL ?? 'owner@example.com';
const bootstrapAccountAccessLabel = process.env.ADMIN_EMAIL
  ? ACCOUNT_ACCESS_LABELS.bootstrap
  : ACCOUNT_ACCESS_LABELS.removed;

function visibleLoginPanel(page: Page) {
  return page
    .locator('section:visible')
    .filter({
      has: page.getByRole('heading', { level: 1, name: LOGIN_COPY.heading }),
    })
    .first();
}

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

test('public entry page shows the access denied state', async ({ page }) => {
  await page.goto(ACCESS_DENIED_REDIRECT);

  await expect(
    visibleLoginPanel(page).getByRole('heading', {
      level: 1,
      name: LOGIN_COPY.heading,
    }),
  ).toBeVisible();
  await expect(
    visibleLoginPanel(page).getByText(LOGIN_COPY.accessDenied),
  ).toBeVisible();
});

test('authenticated users visiting / are redirected to /dashboard', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.home);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Votre patrimoine',
  );
  await expect(
    page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
  ).toContainText('Brother');
});

test('bootstrap admin sessions surface the persisted ADMIN role on the dashboard', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.dashboard);

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Votre patrimoine',
  );
  await expect(
    page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
  ).toContainText('Owner');
  await page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }).click();
  await expect(
    page.getByText(USER_ROLE_LABELS[USER_ROLES.admin], { exact: true }),
  ).toBeVisible();
});

test('authenticated users can open settings from the user menu', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'settings@example.com',
    name: 'Settings User',
  });

  await page.goto(APP_ROUTES.dashboard);
  await page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }).click();
  await page.getByRole('menuitem', { name: APP_SHELL_COPY.settings }).click();
  await page.waitForURL((url) => url.pathname === APP_ROUTES.settings);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Compte' }),
  ).toBeVisible();
  await expect(page.getByText('settings@example.com')).toBeVisible();
});

test('dashboard shows the consolidated wealth chart from account valuations', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'dashboard-chart@example.com',
    name: 'Dashboard chart',
  });
  const peaAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance vie',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
  });
  const peaPosition = await seedPortfolioPosition({
    accountId: peaAccount.id,
    label: 'Amundi MSCI World ETF',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Fonds euro',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioValuationSnapshot({
    positionId: peaPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200',
  });
  await seedPortfolioValuationSnapshot({
    positionId: lifeInsurancePosition.id,
    valuedAt: new Date('2026-02-15T00:00:00.000Z'),
    value: '500',
  });

  await page.goto(APP_ROUTES.dashboard);

  const wealthChart = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Évolution du patrimoine', { exact: true }),
  });

  await expect(wealthChart).toContainText('1 700,00 €');
  await expect(wealthChart).toContainText('2 comptes valorisés');
  await expect(wealthChart.locator('[data-chart]')).toBeVisible();
});

test('protected pages expose shared desktop navigation and hide admin links from regular users', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.accounts);

  await expect(
    page.getByRole('link', { name: APP_NAVIGATION_ITEMS[0].label }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: APP_NAVIGATION_ITEMS[1].label }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: APP_NAVIGATION_ITEMS[2].label }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
  ).toContainText('Brother');
});

test('admins can open shared mobile navigation and reach the admin hub', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(APP_ROUTES.dashboard);

  await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  const mobileNavigation = page.getByRole('dialog', {
    name: APP_SHELL_COPY.navigationTitle,
  });
  await expect(mobileNavigation).toBeVisible();
  await expect(
    mobileNavigation.getByRole('link', {
      name: APP_NAVIGATION_ITEMS[2].label,
    }),
  ).toBeVisible();
  await expect(mobileNavigation.getByText('owner@example.com')).toBeVisible();
  await expect(mobileNavigation.getByText('Administrateur')).toBeVisible();

  await mobileNavigation
    .getByRole('link', { name: APP_NAVIGATION_ITEMS[2].label })
    .click();
  await page.waitForURL((url) => url.pathname === APP_ROUTES.admin);
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Centre d’administration',
    }),
  ).toBeVisible();
});

test('authenticated users can create a portfolio account from the accounts page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.accounts);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes d’investissement' }),
  ).toBeVisible();
  await expect(
    page.getByText('Aucun compte créé pour le moment'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Ajouter un compte' }).first().click();
  await page.getByLabel('Nom du compte').fill('PEA principal');
  await page.getByLabel('Établissement').fill('Boursobank');
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page.getByText('PEA ajouté : PEA principal.')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA principal' }),
  ).toBeVisible();
  await expect(page.getByText('Boursobank')).toBeVisible();
  await expect(
    page.getByRole('main').getByText('PEA', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Voir le compte' }),
  ).toBeVisible();
});

test('authenticated users can add a manual position from an account detail page', async ({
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
  await openAccountDetailTab(page, 'Positions');

  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA principal' }),
  ).toBeVisible();
  await expect(
    page.getByText('Aucune position suivie pour le moment'),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Suivies 0' })).toBeVisible();

  await page
    .getByRole('button', { name: 'Ajouter une position' })
    .first()
    .click();
  await page.getByLabel('Nom de la position').fill('Air Liquide');
  await page.getByLabel('Symbole').fill('AI');
  await page.getByLabel('ISIN').fill('FR0000120073');
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page.getByText('Position ajoutée : Air Liquide.')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Air Liquide', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'ETF', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'AI', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'FR0000120073', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: '0', exact: true }),
  ).toBeVisible();
});

test('valuation tab explains that positions are required before valuation', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'position-required@example.com',
    name: 'Position Required',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA vide',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Valorisations');

  await expect(
    page.getByRole('heading', { name: 'Ajoutez d’abord une position' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Une valorisation doit être rattachée à une position suivie.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter une position' }).first(),
  ).toBeVisible();
});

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
  await expect(page.getByText('0 opération', { exact: true })).toBeVisible();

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
  await page.getByLabel('Quantité').fill('2');
  await page.getByLabel('Prix unitaire').fill('512.30');
  await page.getByLabel('Frais').fill('1.99');
  await page.getByLabel('Note').fill('Ordre CTO');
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
  ).toContainText('2 × 512,30');
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Achat', exact: true }),
    }),
  ).toContainText('frais 1,99');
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
  const valuationDialog = page.getByRole('dialog');
  await valuationDialog.locator('[data-slot="popover-trigger"]').click();
  await page.getByRole('gridcell', { name: '15' }).click();
  await page.getByLabel('Valeur pour Amundi MSCI World ETF').fill('500');
  await page.getByRole('button', { name: 'Ajouter les valorisations' }).click();
  await expectActiveAccountDetailTab(page, 'Valorisations');

  await expect(
    page.getByText('Valorisation enregistrée : Amundi MSCI World ETF.'),
  ).toBeVisible();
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
    valuationDialog.getByLabel('Valeur pour Air Liquide'),
  ).toHaveCount(0);
  await expect(
    valuationDialog.getByLabel('Valeur pour Amundi MSCI World ETF'),
  ).toBeVisible();
  await expect(
    valuationDialog.getByLabel('Valeur pour Position importée'),
  ).toBeVisible();

  await valuationDialog
    .getByText('Inclure les positions vendues ou soldées')
    .click();

  await expect(
    valuationDialog.getByLabel('Valeur pour Air Liquide'),
  ).toBeVisible();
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
    description: 'Position déjà détenue',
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
  await expect(sellDialog.getByLabel('Quantité')).toHaveAttribute(
    'max',
    '2.00000000',
  );

  await sellDialog
    .locator('form')
    .evaluate((form) => form.setAttribute('novalidate', 'true'));
  await sellDialog.getByLabel('Quantité').fill('3');
  await sellDialog.getByLabel('Prix unitaire').fill('100');
  await sellDialog.getByRole('button', { name: 'Ajouter' }).click();

  await expect(
    sellDialog.getByText('La vente ne peut pas dépasser la quantité détenue'),
  ).toBeVisible();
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
  const updatedValuationDate = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2026, 4, 18)));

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
  await page.getByRole('gridcell', { name: '18' }).click();
  await editDialog.getByLabel('Valeur').fill('650');
  await editDialog.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByRole('row', {
      name: new RegExp(
        `${updatedValuationDate}.*Amundi MSCI World ETF.*650,00`,
      ),
    }),
  ).toBeVisible();
  await expectActiveAccountDetailTab(page, 'Valorisations');
  await expect(
    page.getByRole('row', {
      name: new RegExp(
        `${expectedValuationDate}.*Amundi MSCI World ETF.*500,00`,
      ),
    }),
  ).toHaveCount(0);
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
    .locator(
      'section.overflow-hidden.rounded-\\[1.5rem\\].border.border-border.bg-card',
    )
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

test('authenticated users can edit a manual position from an account detail page', async ({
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
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
    isin: 'FR0000120073',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();
  await page.getByLabel('Nom de la position').fill('Amundi World');
  await page.getByLabel('Symbole').fill('CW8');
  await page.getByLabel('ISIN').fill('LU1681043599');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByText('Position mise à jour : Amundi World.'),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Amundi World', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'CW8', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'LU1681043599', exact: true }),
  ).toBeVisible();
});

test('authenticated users can delete a manual position from an account detail page', async ({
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
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByText('Aucune position suivie pour le moment'),
  ).toBeVisible();
});

test('position delete dialog blocks confirmation when history exists', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'linked-history@example.com',
    name: 'Linked History',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '100.00',
    assetLabel: position.label,
    assetType: position.assetType,
    executedAt: new Date('2026-01-15T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: position.id,
    quantity: '1.00000000',
    unitPrice: '100.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();

  await expect(page.getByText('Suppression impossible')).toBeVisible();
  await expect(
    page.getByText(
      'Supprimez d’abord les opérations et valorisations liées à cette position.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirmer' })).toBeDisabled();
});

test('authenticated users can archive and restore a position from an account detail page', async ({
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
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Air Liquide',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
    symbol: 'AI',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '0.00',
    description: 'Position déjà détenue',
    executedAt: new Date('2026-04-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    quantity: '10.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2026-04-02T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(account.id));
  await openAccountDetailTab(page, 'Positions');

  const row = page.getByRole('row').filter({ hasText: 'Air Liquide' });
  await row
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Archiver' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByText('Position archivée : Air Liquide.'),
  ).toBeVisible();
  await expect(row).toHaveCount(0);

  await openAccountDetailTab(page, 'Opérations');
  await expect(page.getByText('Position déjà détenue')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Ouvrir les actions pour ouverture/i }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Position archivée' }).first(),
  ).toBeVisible();

  await openAccountDetailTab(page, 'Valorisations');
  await expect(
    page
      .locator('[data-slot="tabs-content"]:not([hidden])')
      .getByText('Air Liquide', { exact: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Ouvrir les actions pour Air Liquide/i }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Position archivée' }).first(),
  ).toBeVisible();

  await openAccountDetailTab(page, 'Positions');
  await page.getByRole('tab', { name: /Archiv/ }).click();
  await expect(page.getByRole('button', { name: 'Restaurer' })).toBeVisible();

  await page.getByRole('button', { name: 'Restaurer' }).click();

  await expect(
    page.getByText('Position restaurée : Air Liquide.'),
  ).toBeVisible();
  await page.getByRole('tab', { name: /Suivies/ }).click();
  await expect(
    page.getByRole('row').filter({ hasText: 'Air Liquide' }),
  ).toBeVisible();
});

test('authenticated users can edit an investment account from the detail page', async ({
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

  await page.getByRole('button', { name: 'Modifier le compte' }).click();
  await page.getByLabel('Nom du compte').fill('PEA long terme');
  await page.getByLabel('Établissement').fill('Fortuneo');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByText('Compte mis à jour : PEA long terme.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA long terme' }),
  ).toBeVisible();
  await expect(page.getByText('Fortuneo')).toBeVisible();
});

test('authenticated users can archive an investment account from the detail page', async ({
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

  await page.getByRole('button', { name: 'Archiver' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(page).toHaveURL(new RegExp(`${APP_ROUTES.accounts}$`));
  await expect(
    page.getByRole('button', { name: 'Ajouter un compte' }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA principal' }),
  ).toHaveCount(0);
});

test('authenticated users can browse and restore archived investment accounts', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA actif',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO archivé',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    isArchived: true,
  });

  await page.goto(APP_ROUTES.accounts);

  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA actif' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toHaveCount(0);

  await page.getByRole('tab', { name: /Archivés/ }).click();

  await expect(page).toHaveURL(/status=archived/);
  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA actif' }),
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Restaurer' }).click();

  await expect(page.getByText('Compte restauré.')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toHaveCount(0);

  await page.getByRole('tab', { name: /Actifs/ }).click();

  await expect(
    page.getByRole('heading', { level: 2, name: 'CTO archivé' }),
  ).toBeVisible();
});

test('authenticated users can permanently delete empty archived investment accounts', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Compte créé par erreur',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    isArchived: true,
  });

  await page.goto(`${APP_ROUTES.accounts}?status=archived`);

  await expect(
    page.getByRole('heading', { level: 2, name: 'Compte créé par erreur' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await page.getByLabel('Nom du compte').fill('Compte créé par erreur');
  await page.getByRole('button', { name: 'Supprimer' }).click();

  await expect(page.getByText('Compte supprimé définitivement.')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Compte créé par erreur' }),
  ).toHaveCount(0);
});

test('archived investment accounts with data cannot be permanently deleted', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA historique',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
    isArchived: true,
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });

  await page.goto(`${APP_ROUTES.accounts}?status=archived`);

  await expect(
    page.getByText(
      'Ce compte contient des positions, opérations ou valorisations.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Supprimer définitivement' }),
  ).toBeDisabled();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA historique' }),
  ).toBeVisible();
});

test('archived account detail pages are read-only until restored', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA archivé',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
    isArchived: true,
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '0.00',
    description: 'Position déjà détenue',
    executedAt: new Date('2025-12-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    ...(position.symbol ? { assetSymbol: position.symbol } : {}),
    ...(position.isin ? { assetIsin: position.isin } : {}),
    quantity: '3.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2025-12-15T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(account.id));

  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA archivé' }),
  ).toBeVisible();
  await expect(page.getByText('Compte archivé')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restaurer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Archiver' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Modifier le compte' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter une position' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter une opération' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }),
  ).toHaveCount(0);
  await expect(page.getByRole('cell', { name: 'CW8' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Restaurer' }).click();

  await expect(page.getByText('Compte restauré.')).toBeVisible();
  await expect(page.getByText('Compte archivé')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Modifier le compte' }),
  ).toBeVisible();
});

test('users cannot access another profile account detail page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });
  const stranger = await seedUser({
    email: 'stranger@example.com',
    name: 'Stranger',
  });
  const strangerAccount = await seedPortfolioAccount({
    profileId: stranger.profileId,
    name: 'CTO privé',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
  });

  await page.goto(getAccountRoute(strangerAccount.id));

  await expect(page.getByText('404', { exact: true })).toBeVisible();
  await expect(page.getByText('Page non trouvée')).toBeVisible();
});

test('account detail pages list existing manual positions', async ({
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
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    amount: '0.00',
    description: 'Position déjà détenue',
    executedAt: new Date('2025-12-01T00:00:00.000Z'),
    portfolioPositionId: position.id,
    assetLabel: position.label,
    assetType: position.assetType,
    ...(position.symbol ? { assetSymbol: position.symbol } : {}),
    ...(position.isin ? { assetIsin: position.isin } : {}),
    quantity: '3.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2025-12-15T00:00:00.000Z'),
    value: '1200.00',
  });
  await page.goto(getAccountRoute(account.id));

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'CW8', exact: true }).nth(1),
  });

  await expect(row).toContainText('CW8');
  await expect(row).toContainText('ETF');
  await expect(row).toContainText('LU1681043599');
  await expect(row).toContainText('3');
  await expect(row).toContainText('1 200,00 €');
  await expect(row).toContainText('15/12/2025');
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
    .locator(
      'section.overflow-hidden.rounded-\\[1.5rem\\].border.border-border.bg-card',
    )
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
    mobileOperationItem.locator('dt').filter({ hasText: 'Détail' }),
  ).toBeVisible();
  await expect(
    mobileOperationItem.locator('dt').filter({ hasText: 'Note' }),
  ).toBeVisible();
  await expect(mobileOperationItem.getByText('Ordre CTO')).toBeVisible();

  await openAccountDetailTab(page, 'Positions');
  await page.getByRole('button', { name: 'Détails de la position' }).click();
  const mobilePositionItem = activeTabPanel
    .locator('[data-slot="accordion-item"]')
    .first();
  await expect(mobilePositionItem.getByText('ISIN')).toBeVisible();
  await expect(mobilePositionItem.getByText('LU1681043599')).toBeVisible();
  await openAccountDetailTab(page, 'Valorisations');
  const mobileValuationGroup = page
    .locator('section.overflow-hidden.rounded-xl.border.border-border.bg-card')
    .filter({
      has: page.getByText('Point du 15/12/2025', { exact: true }),
    });
  await expect(mobileValuationGroup).toContainText('Point du 15/12/2025');
  await expect(mobileValuationGroup).toContainText('1 position');
  await expect(mobileValuationGroup).toContainText('Amundi MSCI World ETF');
  await expect(mobileValuationGroup).toContainText('1 200,00 €');
});

test('admins can access the admin hub', async ({ context, page }) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.admin);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Centre d’administration' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ouvrir' }).first(),
  ).toBeVisible();
});

test('admins can access the allowlist page and see current entries', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await seedAllowedUser('owner@example.com', 'Administrateur principal');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes autorisés' }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }),
  ).toContainText('Owner');
});

test('admins can inspect allowlist entries on mobile without horizontal scrolling', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(APP_ROUTES.adminAllowlist);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes autorisés' }),
  ).toBeVisible();

  const mobileEntry = page
    .locator('[data-slot="admin-responsive-list"] [data-slot="accordion-item"]')
    .filter({ hasText: 'brother@example.com' })
    .first();

  await expect(mobileEntry).toContainText('brother@example.com');
  await expect(
    mobileEntry.getByRole('button', { name: 'Supprimer' }),
  ).toBeVisible();
  await mobileEntry.getByRole('button', { name: 'Détails de l’accès' }).click();
  await expect(mobileEntry.getByText('Note')).toBeVisible();
  await expect(mobileEntry.getByText('Famille')).toBeVisible();
  await expect(
    mobileEntry.locator('dt').filter({ hasText: 'Ajouté le' }),
  ).toBeVisible();
  await expect(
    mobileEntry.locator('dt').filter({ hasText: 'Mis à jour' }),
  ).toBeVisible();
});

test('admins can access the accounts page and see linked profile status', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await seedUser({
    email: 'brother@example.com',
    name: 'Brother',
  });
  await seedUser({
    email: 'former@example.com',
    name: 'Former',
  });
  await signInWithSeededSession(context, {
    email: bootstrapAdminEmail,
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAccounts);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes connectés' }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'former@example.com', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', {
        name: bootstrapAdminEmail,
        exact: true,
      }),
    }),
  ).toContainText(bootstrapAccountAccessLabel);
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', {
        name: 'brother@example.com',
        exact: true,
      }),
    }),
  ).toContainText(ACCOUNT_ACCESS_LABELS.allowlisted);
  await expect(
    page.getByRole('row').filter({
      has: page.getByRole('cell', {
        name: 'former@example.com',
        exact: true,
      }),
    }),
  ).toContainText(ACCOUNT_ACCESS_LABELS.removed);
});

test('admins can inspect connected accounts on mobile without horizontal scrolling', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await seedUser({
    email: 'brother@example.com',
    name: 'Brother',
  });
  await signInWithSeededSession(context, {
    email: bootstrapAdminEmail,
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(APP_ROUTES.adminAccounts);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptes connectés' }),
  ).toBeVisible();

  const mobileAccount = page
    .locator('[data-slot="admin-responsive-list"] [data-slot="accordion-item"]')
    .filter({ hasText: 'brother@example.com' })
    .first();

  await expect(mobileAccount).toContainText('brother@example.com');
  await expect(mobileAccount).toContainText(USER_ROLE_LABELS[USER_ROLES.user]);
  await mobileAccount
    .getByRole('button', { name: 'Détails du compte' })
    .click();
  await expect(
    mobileAccount.locator('dt').filter({ hasText: 'Profil' }),
  ).toBeVisible();
  await expect(
    mobileAccount
      .locator('dt')
      .filter({ hasText: 'Profil' })
      .locator('xpath=following-sibling::dd[1]'),
  ).toContainText('Brother');
  await expect(
    mobileAccount.locator('dt').filter({ hasText: 'Accès' }),
  ).toBeVisible();
  await expect(mobileAccount).toContainText(ACCOUNT_ACCESS_LABELS.allowlisted);
});

test('admins can add a new allowlist entry from the admin page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);
  await page.getByRole('button', { name: 'Ajouter une adresse' }).click();
  await page.getByLabel('Adresse e-mail').fill('brother@example.com');
  await page.getByLabel('Note').fill('Famille');
  await page.getByRole('button', { name: 'Ajouter l’adresse' }).click();

  await expect(
    page.getByText('Adresse ajoutée : brother@example.com.'),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Famille')).toBeVisible();
});

test('admins can remove an allowlist entry from the admin page', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'brother@example.com',
      exact: true,
    }),
  });

  await row.getByRole('button', { name: 'Supprimer' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Supprimer cette adresse autorisée ?',
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      'Aucune adresse n’est encore présente dans la liste des accès autorisés.',
    ),
  ).toBeVisible();
});

test('admins can cancel allowlist removal from the confirmation dialog', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', {
      name: 'brother@example.com',
      exact: true,
    }),
  });

  await row.getByRole('button', { name: 'Supprimer' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Supprimer cette adresse autorisée ?',
    }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Annuler' }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Supprimer cette adresse autorisée ?',
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('cell', { name: 'brother@example.com', exact: true }),
  ).toBeVisible();
});

test('admins get a field-level error when adding a duplicate allowlist entry', async ({
  context,
  page,
}) => {
  await seedAllowedUser('brother@example.com', 'Famille');
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);
  await page.getByRole('button', { name: 'Ajouter une adresse' }).click();
  await page.getByLabel('Adresse e-mail').fill('Brother@example.com');
  await page.getByLabel('Note').fill('Famille');
  await page.getByRole('button', { name: 'Ajouter l’adresse' }).click();

  await expect(
    page.getByText('Cette adresse existe déjà dans les accès autorisés'),
  ).toBeVisible();
  await expect(page.getByLabel('Adresse e-mail')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.getByLabel('Adresse e-mail')).toHaveValue(
    'Brother@example.com',
  );
  await expect(page.getByLabel('Note')).toHaveValue('Famille');
});

test('admins get a validation error when adding an invalid email', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'owner@example.com',
    name: 'Owner',
    role: USER_ROLES.admin,
  });

  await page.goto(APP_ROUTES.adminAllowlist);
  await page.getByRole('button', { name: 'Ajouter une adresse' }).click();
  await page
    .getByRole('dialog', { name: 'Ajouter une adresse' })
    .locator('form')
    .evaluate((form) => form.setAttribute('novalidate', 'true'));
  await page.getByLabel('Adresse e-mail').fill('adresse-invalide');
  await page.getByLabel('Note').fill('Test');
  await page.getByRole('button', { name: 'Ajouter l’adresse' }).click();

  await expect(page.getByText('L’adresse e-mail est invalide')).toBeVisible();
  await expect(page.getByLabel('Adresse e-mail')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.getByLabel('Adresse e-mail')).toHaveValue(
    'adresse-invalide',
  );
  await expect(page.getByLabel('Note')).toHaveValue('Test');
  await expect(
    page.getByRole('cell', { name: 'adresse-invalide', exact: true }),
  ).toHaveCount(0);
});

test('non-admin users are redirected away from the allowlist page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.adminAllowlist);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Votre patrimoine',
  );
});

test('non-admin users are redirected away from the accounts page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.adminAccounts);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Votre patrimoine',
  );
});

test('non-admin users are redirected away from the admin hub', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.admin);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.dashboard);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Votre patrimoine',
  );
});

test('signing out clears the session and sends the user back to the public entry page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.accounts);
  await page.getByRole('button', { name: APP_SHELL_COPY.openUserMenu }).click();
  await page.getByText(APP_SHELL_COPY.signOut, { exact: true }).click();

  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
  await expect(
    visibleLoginPanel(page).getByRole('heading', {
      level: 1,
      name: LOGIN_COPY.heading,
    }),
  ).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
});
