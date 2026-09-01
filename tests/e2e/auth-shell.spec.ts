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
import {
  ACCESS_DENIED_REDIRECT,
  APP_ROUTES,
  getAccountRoute,
} from '../../lib/constants/routes';
import { signInWithSeededSession } from './auth-helpers';
import {
  resetTestAuthState,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
} from '../support/test-auth-db';

const PUBLIC_HERO_HEADING = 'Votre patrimoine, enfin lisible.';
const ACCOUNT_KPI_LABELS = [
  'Patrimoine brut',
  'Après fiscalité estimée',
  'Liquidités d’investissement',
  'Plus-value latente',
] as const;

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

function desktopWorkspace(page: Page) {
  return page.getByRole('complementary', { name: 'Espace Patriviz' });
}

function accountKpiCell(
  page: Page,
  label: (typeof ACCOUNT_KPI_LABELS)[number],
) {
  return page
    .getByText(label, { exact: true })
    .first()
    .locator('..')
    .locator('..');
}

function createDeferred() {
  let resolve: (() => void) | undefined;
  const promise = new Promise<void>((nextResolve) => {
    resolve = nextResolve;
  });

  return { promise, resolve: () => resolve?.() };
}

async function openPhoneAccountSectionMenu(page: Page, destination: string) {
  await expect(
    page.locator('[data-hydrated-account-detail-tab]'),
  ).toBeVisible();
  await page.getByRole('button', { name: /Section :/ }).click();
  const destinationLink = page.getByRole('link', { name: destination });
  const menu = page
    .locator('[data-slot="popover-content"]')
    .filter({ has: destinationLink });

  await expect(menu).toBeVisible();
  await expect(destinationLink).toBeVisible();
  return destinationLink;
}

async function openSettingsFromSidebar(page: Page) {
  await expect(async () => {
    if (new URL(page.url()).pathname !== APP_ROUTES.dashboard) {
      await page.goto(APP_ROUTES.dashboard);
    }

    const settingsLink = page.getByRole('link', {
      name: APP_SHELL_COPY.settings,
    });
    await expect(settingsLink).toBeVisible({ timeout: 2_000 });
    await Promise.all([
      page.waitForURL((url) => url.pathname === APP_ROUTES.settings, {
        timeout: 3_000,
      }),
      settingsLink.click(),
    ]);
  }).toPass({ timeout: 20_000 });
}

async function openDashboardAnalysis(
  page: Page,
  label: string,
  analysis: string,
) {
  await Promise.all([
    page.waitForURL(
      (url) =>
        url.pathname === APP_ROUTES.dashboard &&
        url.searchParams.get('analysis') === analysis,
    ),
    page
      .getByRole('navigation', { name: 'Analyses du patrimoine' })
      .getByRole('link', { name: label })
      .click(),
  ]);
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
    'Vue d’ensemble',
  );
  await expect(desktopWorkspace(page)).toContainText('Brother');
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
    'Vue d’ensemble',
  );
  await expect(
    desktopWorkspace(page).getByText(USER_ROLE_LABELS[USER_ROLES.admin], {
      exact: true,
    }),
  ).toBeVisible();
  await expect(desktopWorkspace(page)).toContainText('Owner');
});

test('authenticated users can open settings from the sidebar', async ({
  context,
  page,
}) => {
  await signInWithSeededSession(context, {
    email: 'settings@example.com',
    name: 'Settings User',
  });

  await page.goto(APP_ROUTES.dashboard);
  await openSettingsFromSidebar(page);

  await expect(
    page.getByRole('heading', { level: 1, name: 'Compte' }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByRole('main').getByText('settings@example.com'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Paramètres fiscaux' }),
  ).toBeVisible();
  await expect(page.getByLabel('Foyer fiscal')).toBeVisible();
});

test('dashboard shows the consolidated wealth chart from account valuations', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 1507, height: 1044 });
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

  const desktopWorkspace = page.getByRole('complementary', {
    name: 'Espace Patriviz',
  });
  await expect(desktopWorkspace).toBeVisible();
  await expect(
    desktopWorkspace.getByRole('link', { name: 'Patriviz' }),
  ).toBeVisible();
  await expect(
    desktopWorkspace.getByRole('link', { name: 'Tableau de bord' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Vue d’ensemble' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Ce qui a fait évoluer votre patrimoine',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Principaux contributeurs' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Répartition du patrimoine' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Qualité des données' }),
  ).toBeVisible();
  const wealthChart = page.locator('[data-slot="card"]:visible').filter({
    has: page.getByText('Évolution du patrimoine', { exact: true }),
  });

  await expect(wealthChart).toBeVisible();
  await expect(wealthChart).toContainText('4 700,00 €');
  await expect(wealthChart).toContainText('3 comptes valorisés');
  await expect(wealthChart.locator('[data-chart]')).toBeVisible();

  await openDashboardAnalysis(page, 'Flux et revenus', 'flux');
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
  await openDashboardAnalysis(page, 'Fiscalité', 'fiscalite');
  const kpiDetailsCard = page.locator('#analysis-fiscalite');
  await expect(kpiDetailsCard).toContainText(/Fiscalit. estim.e/);
  await expect(kpiDetailsCard).toContainText('Couverture fiscale');
  await expect(kpiDetailsCard).toContainText('3 comptes calculés sur 3');

  await openDashboardAnalysis(page, 'Allocation', 'allocation');
  const allocationSection = page.locator('#analysis-allocation').filter({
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

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(desktopWorkspace).toBeHidden();
  await expect(page.getByRole('link', { name: 'Patriviz' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Analyses du patrimoine' }),
  ).toBeVisible();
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
  await expect(desktopWorkspace(page)).toContainText('Brother');
});

test('accounts register stays usable without horizontal overflow on a 390px viewport', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { user } = await signInWithSeededSession(context, {
    email: 'accounts-mobile-register@example.com',
    name: 'Accounts Mobile Register',
  });
  const activeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA Mobile',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const activePosition = await seedPortfolioPosition({
    accountId: activeAccount.id,
    label: 'ETF Mobile',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });
  await seedPortfolioValuationSnapshot({
    positionId: activePosition.id,
    valuedAt: new Date('2026-05-02T12:00:00.000Z'),
    value: '12500.00',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO Mobile archivé',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Fortuneo',
    isArchived: true,
  });

  await page.goto(APP_ROUTES.accounts);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );

  await Promise.all(
    ACCOUNT_KPI_LABELS.map((label) =>
      expect(accountKpiCell(page, label)).toBeVisible(),
    ),
  );
  const [firstKpi, secondKpi, thirdKpi, fourthKpi] = await Promise.all(
    ACCOUNT_KPI_LABELS.map((label) =>
      accountKpiCell(page, label).boundingBox(),
    ),
  );
  expect(firstKpi).not.toBeNull();
  expect(secondKpi).not.toBeNull();
  expect(thirdKpi).not.toBeNull();
  expect(fourthKpi).not.toBeNull();
  if (!firstKpi || !secondKpi || !thirdKpi || !fourthKpi) {
    throw new Error('The accounts KPI strip did not render all four cells.');
  }
  expect(Math.abs(firstKpi.x - secondKpi.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(firstKpi.x - thirdKpi.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(firstKpi.x - fourthKpi.x)).toBeLessThanOrEqual(1);
  expect(secondKpi.y).toBeGreaterThan(firstKpi.y);
  expect(thirdKpi.y).toBeGreaterThan(secondKpi.y);
  expect(fourthKpi.y).toBeGreaterThan(thirdKpi.y);

  const activeRow = page.getByRole('link', { name: 'Ouvrir PEA Mobile' });
  const activeListItem = activeRow.locator('xpath=ancestor::li[1]');
  const [activeRowBox, activeListItemBox] = await Promise.all([
    activeRow.boundingBox(),
    activeListItem.boundingBox(),
  ]);
  expect(activeRowBox).not.toBeNull();
  expect(activeListItemBox).not.toBeNull();
  if (!activeRowBox || !activeListItemBox) {
    throw new Error('The active mobile account row did not render.');
  }
  expect(Math.abs(activeRowBox.x - activeListItemBox.x)).toBeCloseTo(1, 0);
  expect(Math.abs(activeRowBox.y - activeListItemBox.y)).toBeCloseTo(1, 0);
  expect(Math.abs(activeRowBox.width - activeListItemBox.width)).toBeCloseTo(
    2,
    0,
  );
  expect(Math.abs(activeRowBox.height - activeListItemBox.height)).toBeCloseTo(
    2,
    0,
  );
  const [identityBox, latestValueBox, gainBox, valuationBox] =
    await Promise.all([
      activeRow.getByText('PEA Mobile').boundingBox(),
      activeRow.getByText('Dernière valeur').boundingBox(),
      activeRow.getByText('Plus-value latente').boundingBox(),
      activeRow.getByText('Valorisation', { exact: true }).boundingBox(),
    ]);
  expect(identityBox).not.toBeNull();
  expect(latestValueBox).not.toBeNull();
  expect(gainBox).not.toBeNull();
  expect(valuationBox).not.toBeNull();
  if (!identityBox || !latestValueBox || !gainBox || !valuationBox) {
    throw new Error('The active mobile account hierarchy did not render.');
  }
  expect(latestValueBox.y).toBeGreaterThan(identityBox.y);
  expect(gainBox.y).toBeGreaterThan(latestValueBox.y);
  expect(valuationBox.y).toBeGreaterThan(gainBox.y);
  await expect(activeRow.getByText('Voir le compte')).toBeVisible();
  const activeCardStyle = await activeListItem.evaluate((element) => {
    const style = window.getComputedStyle(element);

    return {
      borderRadius: style.borderRadius,
      borderTopWidth: style.borderTopWidth,
    };
  });
  expect(activeCardStyle.borderRadius).not.toBe('0px');
  expect(activeCardStyle.borderTopWidth).toBe('1px');
  const accountArrows = activeRow.locator('svg.lucide-arrow-right');
  await expect(accountArrows).toHaveCount(2);
  await expect(accountArrows.first()).toBeVisible();
  await expect(accountArrows.last()).toBeHidden();
  await expect(activeRow.locator('button')).toHaveCount(0);

  await page.getByRole('link', { name: /^Archivés/ }).click();
  await expect(
    page.getByRole('link', { name: 'Ouvrir CTO Mobile archivé' }),
  ).toBeVisible();
  const archivedActions = page.getByRole('group', {
    name: 'Actions pour CTO Mobile archivé',
  });
  const restoreButton = archivedActions.getByRole('button', {
    name: 'Restaurer',
  });
  await expect(restoreButton).toBeVisible();
  await expect(
    restoreButton.getByText('Restaurer', { exact: true }),
  ).toBeVisible();
  const deleteButton = archivedActions.getByRole('button', {
    name: 'Supprimer définitivement',
  });
  await expect(deleteButton).toBeVisible();
  await expect(
    deleteButton.getByText('Supprimer définitivement', { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});

test('phone account detail keeps the compact selector and FAQ focusable', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { user } = await signInWithSeededSession(context, {
    email: 'account-detail-phone-navigation@example.com',
    name: 'Account Detail Phone Navigation',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA téléphone',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));

  const faqTrigger = page.getByRole('button', {
    name: 'Ouvrir les questions fréquentes',
  });
  await faqTrigger.click();
  await expect(
    page.getByRole('heading', { name: 'Questions fréquentes' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Fermer les questions fréquentes' })
    .click();
  await expect(faqTrigger).toBeFocused();

  const sectionTrigger = page.getByRole('button', {
    name: 'Section : Supports',
  });
  await sectionTrigger.click();
  await page.getByRole('link', { name: 'Opérations' }).click();

  await expect(
    page.getByRole('button', { name: 'Section : Opérations' }),
  ).toBeVisible();
  await expect(
    page.getByRole('tabpanel', { name: 'Opérations' }),
  ).toBeVisible();
  await expect(page).toHaveURL(
    new RegExp(`${getAccountRoute(account.id)}\\?tab=transactions`),
  );
});

test('phone account navigation exposes its pending panel accessibly', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { user } = await signInWithSeededSession(context, {
    email: 'account-detail-phone-pending@example.com',
    name: 'Account Detail Phone Pending',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA navigation différée',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));
  await expect(
    page.locator('[data-hydrated-account-detail-tab="positions"]'),
  ).toBeVisible();
  const releaseNavigation = createDeferred();
  let navigationRequestStarted = false;
  const delayedNavigation = (url: URL) =>
    url.pathname === getAccountRoute(account.id) &&
    url.searchParams.get('tab') === 'transactions' &&
    url.searchParams.has('_rsc');
  await page.route(delayedNavigation, async (route) => {
    navigationRequestStarted = true;
    await releaseNavigation.promise;
    await route.continue();
  });

  const sectionTrigger = page.getByRole('button', {
    name: 'Section : Supports',
  });
  const operationsLink = page.getByRole('link', { name: 'Opérations' });
  await sectionTrigger.click();
  await expect(operationsLink).toBeVisible();
  const navigationClick = (async () =>
    operationsLink.click({ noWaitAfter: true }))();
  await expect.poll(() => navigationRequestStarted).toBe(true);

  const pendingPanel = page.getByRole('tabpanel', { name: 'Opérations' });
  const pendingSectionTrigger = page.getByRole('button', {
    name: 'Section : Opérations',
  });
  await expect(pendingSectionTrigger).toBeVisible();
  await expect(pendingSectionTrigger).toBeFocused();
  await expect(pendingPanel).toHaveAttribute('aria-busy', 'true');
  await expect(
    page.getByRole('status', { name: 'Opérations en chargement' }),
  ).toBeVisible();
  await expect(
    page.locator('[data-account-detail-active-panel]'),
  ).toHaveAttribute('aria-hidden', 'true');
  await expect(
    page.locator('[data-account-detail-active-panel]'),
  ).toHaveJSProperty('inert', true);

  releaseNavigation.resolve();
  await navigationClick;
  await expect(pendingPanel).not.toHaveAttribute('aria-busy', 'true');
  await expect(
    page.getByRole('status', { name: 'Opérations en chargement' }),
  ).toHaveCount(0);
  await expect(pendingPanel).toContainText('Opérations');
});

test('desktop account FAQ shows global and contextual account questions', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { user } = await signInWithSeededSession(context, {
    email: 'account-detail-desktop-faq@example.com',
    name: 'Account Detail Desktop FAQ',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA FAQ bureau',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });

  await page.goto(getAccountRoute(account.id));
  const globalTrigger = page.getByRole('button', {
    name: 'Ouvrir les questions fréquentes',
  });
  await globalTrigger.click();
  await expect(page.getByTestId('account-faq-active-topic')).toHaveText(
    'Toutes les questions',
  );
  await expect(page.getByTestId('account-faq-question')).toHaveText([
    'Quel montant Patriviz affiche-t-il pour ce compte ?',
    'À quoi sert une position initiale ?',
    'Pourquoi un achat ne suffit pas à connaître la valeur actuelle ?',
    'À quoi servent les opérations ?',
    'Je commence avec un portefeuille déjà existant : que saisir ?',
    'Quelle différence entre un versement et un achat ?',
    'Comment enregistrer un dividende ?',
    'Comment saisir un fractionnement ou un regroupement ?',
    'Quelle différence entre archiver un support et le vendre ?',
    'Dois-je actualiser mes valorisations à une fréquence précise ?',
    'Pourquoi la valeur affichée diffère-t-elle de celle de mon courtier ?',
    'Que représente la valeur après fiscalité estimée ?',
    'Pourquoi l’estimation est-elle partielle ou indisponible ?',
  ]);
  await page
    .getByRole('button', { name: 'Fermer les questions fréquentes' })
    .click();
  await expect(globalTrigger).toBeFocused();

  const contextualTrigger = page.getByRole('button', {
    name: 'Comprendre les supports',
  });
  await page
    .getByRole('button', { name: 'Aide sur les supports', exact: true })
    .click();
  await contextualTrigger.click();
  await expect(page.getByTestId('account-faq-active-topic')).toHaveText(
    'Supports',
  );
  await expect(
    page.getByTestId('account-faq-question').filter({
      hasText: 'Je commence avec un portefeuille déjà existant : que saisir ?',
    }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Fermer les questions fréquentes' })
    .click();
  await expect(contextualTrigger).toBeFocused();
});

test('phone archived account details keep actions unique and reachable', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { user } = await signInWithSeededSession(context, {
    email: 'account-detail-phone-actions@example.com',
    name: 'Account Detail Phone Actions',
  });
  const activeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA actions téléphone',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const restorableAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA restaurable téléphone',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
    isArchived: true,
  });
  await seedPortfolioPosition({
    accountId: restorableAccount.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'CW8 archivé téléphone',
    symbol: 'CW8',
  });
  const deletableAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA supprimable téléphone',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
    isArchived: true,
  });

  await page.goto(getAccountRoute(activeAccount.id));
  const actionTrigger = page.getByRole('button', {
    name: 'Ouvrir les actions du compte',
  });
  await expect(
    page.getByRole('button', { name: 'Importer', exact: true }),
  ).toHaveCount(1);
  await expect(actionTrigger).toHaveCount(1);
  await actionTrigger.click();
  await expect(
    page.getByRole('menuitem', { name: 'Modifier le compte' }),
  ).toHaveCount(1);
  await expect(page.getByRole('menuitem', { name: 'Archiver' })).toHaveCount(1);

  await page.goto(getAccountRoute(restorableAccount.id));
  await expect(
    page.getByText('Compte archivé', { exact: true }).last(),
  ).toBeVisible();
  await expect(actionTrigger).toHaveCount(0);
  await openPhoneAccountSectionMenu(page, 'Opérations');
  await page.getByRole('link', { name: 'Opérations' }).click();
  await expect(
    page.locator('[data-hydrated-account-detail-tab="transactions"]'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter une opération' }),
  ).toHaveCount(0);
  await expect(page.getByRole('menuitem', { name: 'Supprimer' })).toHaveCount(
    0,
  );
  await openPhoneAccountSectionMenu(page, 'Valorisations');
  await page.getByRole('link', { name: 'Valorisations' }).click();
  await expect(
    page.locator('[data-hydrated-account-detail-tab="valuations"]'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }),
  ).toHaveCount(0);
  await openPhoneAccountSectionMenu(page, 'Supports');
  await page.getByRole('link', { name: 'Supports' }).click();
  await expect(
    page.locator('[data-hydrated-account-detail-tab="positions"]'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter un support' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', {
      name: 'Ouvrir les actions pour CW8 archivé téléphone',
    }),
  ).toHaveCount(0);
  const restoreButton = page.getByRole('button', { name: 'Restaurer' });
  await expect(restoreButton).toHaveCount(1);
  await restoreButton.click();
  await expect(page.getByText('Compte restauré.')).toBeVisible();

  await page.goto(getAccountRoute(deletableAccount.id));
  const deleteButton = page.getByRole('button', {
    name: 'Supprimer définitivement',
  });
  await expect(deleteButton).toHaveCount(1);
  await deleteButton.click();
  await page.getByLabel('Nom du compte').fill('PEA supprimable téléphone');
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByText('Compte supprimé définitivement.')).toBeVisible();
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
  const consentRegion = page.getByRole('region', {
    name: 'Choix de confidentialité',
  });
  if (await consentRegion.isVisible()) {
    await consentRegion
      .getByRole('button', { name: 'Refuser l’analyse' })
      .click();
  }
  await desktopWorkspace(page)
    .getByRole('button', { name: APP_SHELL_COPY.signOut })
    .click();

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
