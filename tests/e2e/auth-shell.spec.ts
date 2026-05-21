import { expect, test, type BrowserContext, type Page } from '@playwright/test';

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
import { ACCESS_DENIED_REDIRECT, APP_ROUTES } from '../../lib/constants/routes';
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

function visiblePublicHero(page: Page) {
  return page
    .locator('section:visible')
    .filter({
      has: page.getByRole('heading', { level: 1, name: 'Patriviz' }),
    })
    .first();
}

async function openUserMenu(page: Page, expectedItemName: string) {
  const userMenuButton = page.getByRole('button', {
    name: APP_SHELL_COPY.openUserMenu,
  });
  const expectedItem = page.getByText(expectedItemName, { exact: true });

  await expect(async () => {
    await userMenuButton.click();
    await expect(expectedItem).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 5_000 });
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
test('public entry page shows the access denied state', async ({ page }) => {
  await page.goto(ACCESS_DENIED_REDIRECT);

  await expect(
    visiblePublicHero(page).getByRole('heading', {
      level: 1,
      name: 'Patriviz',
    }),
  ).toBeVisible();
  await expect(
    visiblePublicHero(page).getByText(LOGIN_COPY.accessDenied),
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
  await openUserMenu(page, USER_ROLE_LABELS[USER_ROLES.admin]);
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
  const userMenuButton = page.getByRole('button', {
    name: APP_SHELL_COPY.openUserMenu,
  });
  await expect(userMenuButton).toHaveAttribute('aria-haspopup', 'menu');
  await openUserMenu(page, APP_SHELL_COPY.settings);

  const settingsMenuItem = page.getByRole('menuitem', {
    name: APP_SHELL_COPY.settings,
  });
  await expect(settingsMenuItem).toBeVisible();
  await settingsMenuItem.click();
  await page.waitForURL((url) => url.pathname === APP_ROUTES.settings);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Compte' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('settings@example.com')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Paramètres fiscaux' }),
  ).toBeVisible();
  await expect(page.getByLabel('Foyer fiscal')).toBeVisible();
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
  const livretAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Livret A',
    kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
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
  const livretBalance = await seedPortfolioPosition({
    accountId: livretAccount.id,
    label: 'Solde du compte',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
  });

  await seedPortfolioTransaction({
    accountId: peaAccount.id,
    amount: '1000',
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  });
  await seedPortfolioTransaction({
    accountId: peaAccount.id,
    amount: '1000',
    executedAt: new Date('2026-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: peaPosition.id,
    quantity: '10',
    unitPrice: '100',
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '500',
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: lifeInsurancePosition.id,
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
  await seedPortfolioValuationSnapshot({
    positionId: livretBalance.id,
    valuedAt: new Date('2026-02-15T00:00:00.000Z'),
    value: '3000',
  });

  await page.goto(APP_ROUTES.dashboard);

  const wealthChart = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Évolution du patrimoine', { exact: true }),
  });

  await expect(wealthChart).toContainText('4 700,00 €');
  await expect(wealthChart).toContainText('3 comptes valorisés');
  await expect(wealthChart.locator('[data-chart]')).toBeVisible();

  const investmentValueChart = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Investi vs valeur', { exact: true }),
  });
  await expect(investmentValueChart).toContainText('200,00');
  await expect(investmentValueChart).toContainText('Capital investi');
  await expect(investmentValueChart).toContainText(
    'Valeur des investissements',
  );

  await expect(page.getByText('Valeur du patrimoine')).toBeVisible();
  await expect(page.getByText(/Patrimoine net/)).toBeVisible();
  const kpiDetailsCard = page.locator('[data-slot="card"]').filter({
    has: page.getByText(/D.tails des indicateurs/),
  });
  await expect(kpiDetailsCard).toContainText('Composition');
  await expect(kpiDetailsCard).toContainText(/Fiscalit. du patrimoine/);
  await expect(kpiDetailsCard).toContainText(
    /R.partition entre titres, supports, soldes bancaires et liquidit.s/,
  );

  const allocationCard = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Valeur par compte', { exact: true }),
  });
  await expect(allocationCard).toContainText('Titres et positions');
  await expect(allocationCard).toContainText('Supports valorisés');
  await expect(allocationCard).toContainText('Solde bancaire');

  const accountTypeAllocationCard = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Valeur par type de compte', { exact: true }),
  });
  await expect(accountTypeAllocationCard).toContainText('Bourse');
  await expect(accountTypeAllocationCard).toContainText('Assurance-vie');
  await expect(accountTypeAllocationCard).toContainText('Épargne bancaire');

  const assetTypeAllocationCard = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Valeur par type d’actif', { exact: true }),
  });
  await expect(assetTypeAllocationCard).toContainText('ETF');
  await expect(assetTypeAllocationCard).toContainText('Fonds');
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

  const mobileNavigation = page.getByRole('dialog', {
    name: APP_SHELL_COPY.navigationTitle,
  });
  const mobileMenuButton = page.getByRole('button', {
    name: APP_SHELL_COPY.openMenu,
  });

  await expect(mobileMenuButton).toBeVisible();
  await expect(async () => {
    await mobileMenuButton.click();
    await expect(mobileNavigation).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 5_000 });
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

test('signing out clears the session and sends the user back to the public entry page', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'brother@example.com',
    name: 'Brother',
  });

  await page.goto(APP_ROUTES.accounts);
  await openUserMenu(page, APP_SHELL_COPY.signOut);
  await page.getByText(APP_SHELL_COPY.signOut, { exact: true }).click();

  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
  await expect(
    visiblePublicHero(page).getByRole('heading', {
      level: 1,
      name: 'Patriviz',
    }),
  ).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
});
