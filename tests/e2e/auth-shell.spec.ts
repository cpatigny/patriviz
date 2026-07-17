import { expect, test, type Page } from '@playwright/test';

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
import { signInWithSeededSession } from './auth-helpers';
import {
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
} from '../support/test-auth-db';

const PUBLIC_HERO_HEADING = 'Votre patrimoine, enfin lisible.';

function visiblePublicHero(page: Page) {
  return page
    .locator('section:visible')
    .filter({
      has: page.getByRole('heading', {
        level: 1,
        name: PUBLIC_HERO_HEADING,
      }),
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

async function openSettingsFromUserMenu(page: Page) {
  await expect(async () => {
    if (new URL(page.url()).pathname !== APP_ROUTES.dashboard) {
      await page.goto(APP_ROUTES.dashboard);
    }

    const userMenuButton = page.getByRole('button', {
      name: APP_SHELL_COPY.openUserMenu,
    });
    await expect(userMenuButton).toHaveAttribute('aria-haspopup', 'menu', {
      timeout: 2_000,
    });
    await userMenuButton.click();

    const settingsMenuItem = page.getByRole('menuitem', {
      name: APP_SHELL_COPY.settings,
    });
    await expect(settingsMenuItem).toBeVisible({ timeout: 2_000 });
    await Promise.all([
      page.waitForURL((url) => url.pathname === APP_ROUTES.settings, {
        timeout: 3_000,
      }),
      settingsMenuItem.click(),
    ]);
  }).toPass({ timeout: 20_000 });
}

test.beforeEach(async () => {
  await resetTestAuthState();
});

test('public login page shows the access denied state', async ({ page }) => {
  await page.goto(ACCESS_DENIED_REDIRECT);

  await page.waitForURL((url) => url.pathname === APP_ROUTES.login);
  await expect(
    page.getByRole('heading', {
      name: 'Connexion à Patriviz',
    }),
  ).toBeVisible();
  await expect(page.getByText(LOGIN_COPY.accessDenied)).toBeVisible();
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
  await openSettingsFromUserMenu(page);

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
  await seedPortfolioTransaction({
    accountId: livretAccount.id,
    amount: '3000',
    executedAt: new Date('2026-01-01T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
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

  const wealthChart = page.locator('[data-slot="card"]:visible').filter({
    has: page.getByText('Évolution du patrimoine', { exact: true }),
  });

  await page.mouse.wheel(0, 1200);
  await expect(wealthChart).toBeVisible();
  await expect(wealthChart).toContainText('4 700,00 €');
  await expect(wealthChart).toContainText('3 comptes valorisés');
  await expect(wealthChart.locator('[data-chart]')).toBeVisible();

  const investmentValueChart = page
    .locator('[data-slot="card"]:visible')
    .filter({
      has: page.getByText('Apports nets et patrimoine total', {
        exact: true,
      }),
    });
  await expect(investmentValueChart).toContainText('700,00');
  await expect(investmentValueChart).toContainText('Apports nets');
  await expect(investmentValueChart).toContainText('Patrimoine total');

  await expect(page.getByText('Patrimoine brut')).toBeVisible();
  await expect(page.getByText(/Apr.s fiscalit. estim.e/)).toBeVisible();
  const kpiDetailsCard = page.locator('section:visible').filter({
    has: page.getByText(/Comprendre les indicateurs cl.s/),
  });
  await expect(kpiDetailsCard).toContainText('Composition');
  await expect(kpiDetailsCard).toContainText(/Fiscalit. estim.e/);
  await expect(kpiDetailsCard).toContainText(
    /Placements valoris.s, soldes bancaires et liquidit.s d.investissement/,
  );

  const allocationSection = page.locator('section:visible').filter({
    has: page.getByText(/O. votre patrimoine est investi/),
  });
  await expect(allocationSection).toContainText('ETF');
  await expect(allocationSection).toContainText('Fonds');

  await allocationSection.getByRole('tab', { name: /Par compte/i }).click();
  await expect(allocationSection).toContainText('Titres et supports');
  await expect(allocationSection).toContainText(/Supports valoris.s/);
  await expect(allocationSection).toContainText('Solde bancaire');

  await allocationSection.getByRole('tab', { name: /Par enveloppe/i }).click();
  await expect(allocationSection).toContainText('Bourse');
  await expect(allocationSection).toContainText('Assurance-vie');
  await expect(allocationSection).toContainText(/.pargne bancaire/);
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

  const desktopNavigation = page.getByLabel('Navigation principale');

  await expect(
    desktopNavigation.getByRole('link', {
      name: APP_NAVIGATION_ITEMS[0].label,
    }),
  ).toBeVisible();
  await expect(
    desktopNavigation.getByRole('link', {
      name: APP_NAVIGATION_ITEMS[1].label,
    }),
  ).toBeVisible();
  await expect(
    desktopNavigation.getByRole('link', {
      name: APP_NAVIGATION_ITEMS[2].label,
    }),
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
      name: PUBLIC_HERO_HEADING,
    }),
  ).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await page.waitForURL((url) => url.pathname === APP_ROUTES.home);
});
