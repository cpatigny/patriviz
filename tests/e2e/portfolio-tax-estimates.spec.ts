import { expect, test } from '@playwright/test';

import {
  APP_ROUTES,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
  getAccountRoute,
  signInWithSeededSession,
  testBaseUrl,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTaxLot,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  updatePortfolioAccountTaxAssumptions,
  updateProfileTaxHouseholdStatus,
  updateProfileTaxSettings,
} from './portfolio-accounts-helpers';
import {
  dashboardKpiDetailsCard,
  openCurrentWealthNonEstimableDetails,
  openDashboardTaxDetails,
  openFirstAccountFiscalDetails,
  reloadCurrentPage,
  resetPortfolioTaxE2EState,
} from './portfolio-tax-helpers';

test.beforeEach(async () => {
  await resetPortfolioTaxE2EState();
});

test('account detail pages show after-tax estimates when applicable', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-tax-estimates@example.com',
    name: 'Account Tax Estimates',
  });
  const peaAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA fiscalité',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
    openedAt: new Date('2020-01-01T00:00:00.000Z'),
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie fiscalité',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2017-01-01T00:00:00.000Z'),
  });
  const perAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PER fiscalité',
    kind: PORTFOLIO_ACCOUNT_KINDS.per,
    institution: 'Linxea',
    openedAt: new Date('2021-01-01T00:00:00.000Z'),
  });
  const peaPosition = await seedPortfolioPosition({
    accountId: peaAccount.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Fonds euro',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });
  const perPosition = await seedPortfolioPosition({
    accountId: perAccount.id,
    label: 'Support PER',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioTransaction({
    accountId: peaAccount.id,
    amount: '1000.00',
    executedAt: new Date('2020-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  });
  await seedPortfolioTransaction({
    accountId: peaAccount.id,
    amount: '1000.00',
    executedAt: new Date('2020-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: peaPosition.id,
    quantity: '10.00000000',
    unitPrice: '100.00000000',
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '5000.00',
    executedAt: new Date('2017-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '5000.00',
    executedAt: new Date('2017-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: lifeInsurancePosition.id,
  });
  await seedPortfolioTransaction({
    accountId: perAccount.id,
    amount: '1000.00',
    executedAt: new Date('2021-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: perPosition.id,
  });
  await seedPortfolioValuationSnapshot({
    positionId: peaPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: lifeInsurancePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '6000.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: perPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(peaAccount.id));
  await expect(page.getByText(/Plus-value nette estim/).first()).toBeVisible();
  await expect(page.getByText(/162,80/).first()).toBeVisible();

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText(/Plus-value nette estim/).first()).toBeVisible();
  await expect(page.getByText(/814,00/).first()).toBeVisible();

  await page.goto(getAccountRoute(perAccount.id));
  await expect(page.getByText(/Plus-value nette estim/).first()).toBeVisible();
  await expect(
    page.getByText('Non estimable', { exact: true }).first(),
  ).toBeVisible();
});

test('PEL and CEL account details estimate tax from opening-date regimes', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'housing-savings-tax-e2e@example.com',
    name: 'Housing Savings Tax E2E',
  });
  const oldPelAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEL fiscalité après 12 ans',
    kind: PORTFOLIO_ACCOUNT_KINDS.pel,
    institution: 'Banque E2E',
    openedAt: new Date('2010-01-01T00:00:00.000Z'),
  });
  const youngerPelAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEL fiscalité avant 12 ans',
    kind: PORTFOLIO_ACCOUNT_KINDS.pel,
    institution: 'Banque E2E',
    openedAt: new Date('2015-06-01T00:00:00.000Z'),
  });
  const post2018CelAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CEL fiscalité post 2018',
    kind: PORTFOLIO_ACCOUNT_KINDS.cel,
    institution: 'Banque E2E',
    openedAt: new Date('2019-01-01T00:00:00.000Z'),
  });
  const oldPelBalance = await seedPortfolioPosition({
    accountId: oldPelAccount.id,
    label: 'Solde PEL après 12 ans',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
  });
  const youngerPelBalance = await seedPortfolioPosition({
    accountId: youngerPelAccount.id,
    label: 'Solde PEL avant 12 ans',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
  });
  const post2018CelBalance = await seedPortfolioPosition({
    accountId: post2018CelAccount.id,
    label: 'Solde CEL post 2018',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
  });

  for (const account of [
    oldPelAccount,
    youngerPelAccount,
    post2018CelAccount,
  ]) {
    await seedPortfolioTransaction({
      accountId: account.id,
      amount: '1000.00',
      executedAt: new Date('2024-01-01T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
    });
  }

  for (const position of [
    oldPelBalance,
    youngerPelBalance,
    post2018CelBalance,
  ]) {
    await seedPortfolioValuationSnapshot({
      positionId: position.id,
      valuedAt: new Date('2026-02-01T00:00:00.000Z'),
      value: '200.00',
    });
  }

  await page.goto(getAccountRoute(oldPelAccount.id));
  await expect(page.getByText(/1.?200,00/).first()).toBeVisible();

  await page.goto(getAccountRoute(youngerPelAccount.id));
  await expect(page.getByText(/1.?200,00/).first()).toBeVisible();
  await expect(
    page.getByText('Non estimable', { exact: true }),
  ).not.toBeVisible();

  await page.goto(getAccountRoute(post2018CelAccount.id));
  await expect(page.getByText(/1.?200,00/).first()).toBeVisible();
  await expect(
    page.getByText('Non estimable', { exact: true }),
  ).not.toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await expect(page.getByText(/3.?600,00/).first()).toBeVisible();
  await expect(dashboardKpiDetailsCard(page)).toContainText(/3.?437,20/);
  await expect(
    dashboardKpiDetailsCard(page).getByRole('button', {
      name: 'Voir pourquoi',
    }),
  ).toBeHidden();
});

test('employee savings estimates use availability history and explain annuity gaps', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-tax-e2e@example.com',
    name: 'Employee Savings Tax E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE historique fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2018-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });
  const percoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PERCO rente E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.perco,
    institution: 'Amundi',
    openedAt: new Date('2017-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
  });
  const peePosition = await seedPortfolioPosition({
    accountId: peeAccount.id,
    label: 'FCPE équilibré',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });
  const percoPosition = await seedPortfolioPosition({
    accountId: percoAccount.id,
    label: 'PERCO retraite',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioValuationSnapshot({
    positionId: peePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1700.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: percoPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });
  await seedPortfolioTaxLot({
    accountId: peeAccount.id,
    acquiredAt: new Date('2019-01-01T00:00:00.000Z'),
    amount: '1000.00',
    availableAt: new Date('2025-01-01T00:00:00.000Z'),
    kind: 'EMPLOYEE_SAVINGS_PAYMENT',
    positionId: peePosition.id,
    productType: 'EMPLOYEE_SAVINGS_UNIT',
    taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
  });
  await seedPortfolioTaxLot({
    accountId: peeAccount.id,
    acquiredAt: new Date('2025-01-01T00:00:00.000Z'),
    amount: '500.00',
    availableAt: new Date('2027-01-01T00:00:00.000Z'),
    kind: 'EMPLOYEE_SAVINGS_PAYMENT',
    positionId: peePosition.id,
    productType: 'EMPLOYEE_SAVINGS_UNIT',
    taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
  });
  await seedPortfolioTaxLot({
    accountId: peeAccount.id,
    acquiredAt: new Date('2026-02-01T00:00:00.000Z'),
    kind: 'EMPLOYEE_SAVINGS_PRODUCT',
    positionId: peePosition.id,
    productType: 'EMPLOYEE_SAVINGS_UNIT',
    taxableProductAmount: '120.00',
    taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
  });
  await seedPortfolioTaxLot({
    accountId: percoAccount.id,
    acquiredAt: new Date('2020-01-01T00:00:00.000Z'),
    amount: '1000.00',
    availableAt: new Date('2025-01-01T00:00:00.000Z'),
    kind: 'EMPLOYEE_SAVINGS_PAYMENT',
    positionId: percoPosition.id,
    productType: 'EMPLOYEE_SAVINGS_UNIT',
    taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
  });

  await page.goto(getAccountRoute(peeAccount.id));
  await expect(page.getByText(/1.?700,00/).first()).toBeVisible();

  await page.goto(getAccountRoute(percoAccount.id));
  await expect(page.getByText(/1.?200,00/).first()).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await expect(page.getByText(/2.?900,00/).first()).toBeVisible();
  await expect(dashboardKpiDetailsCard(page)).toContainText(/2.?879,36/);
  await openDashboardTaxDetails(page);
  const nonEstimableAccountsDrawer = page.getByLabel(
    /Comptes non estimables|Détail de l’estimation/i,
  );

  await expect(nonEstimableAccountsDrawer).toBeVisible();
  await expect(
    nonEstimableAccountsDrawer.getByText('PERCO rente E2E'),
  ).toBeVisible();
  await expect(
    nonEstimableAccountsDrawer.getByText(/sortie en rente/i),
  ).toBeVisible();
});

test('employee savings estimates explain missing availability dates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-missing-availability-e2e@example.com',
    name: 'Employee Savings Missing Availability E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE availability missing E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2018-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });
  const peePosition = await seedPortfolioPosition({
    accountId: peeAccount.id,
    label: 'FCPE availability missing',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioValuationSnapshot({
    positionId: peePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '800.00',
  });
  await seedPortfolioTaxLot({
    accountId: peeAccount.id,
    acquiredAt: new Date('2020-01-01T00:00:00.000Z'),
    amount: '800.00',
    availableAt: null,
    kind: 'EMPLOYEE_SAVINGS_PAYMENT',
    positionId: peePosition.id,
    productType: 'EMPLOYEE_SAVINGS_UNIT',
    taxRegime: 'EMPLOYEE_SAVINGS_LOCKED',
  });

  await page.goto(getAccountRoute(peeAccount.id));
  await expect(page.getByText(/800,00/).first()).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await openDashboardTaxDetails(page);
  const partialAccountsDrawer = page
    .getByRole('dialog', { name: 'Estimations partielles' })
    .last();

  await expect(partialAccountsDrawer).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText('PEE availability missing E2E'),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(
      /^date de disponibilité de l’épargne salariale manquante\.$/,
    ),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Donn.es . compl.ter/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/date de disponibilit. des versements/i),
  ).toBeVisible();
});

test('after-tax estimate links missing fiscal assumptions to the account form', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'tax-assumptions-flow@example.com',
    name: 'Tax assumptions flow',
  });
  const perAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PER hypothèses E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.per,
    institution: 'Linxea',
    openedAt: new Date('2021-01-01T00:00:00.000Z'),
  });
  const perPosition = await seedPortfolioPosition({
    accountId: perAccount.id,
    label: 'Support PER',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioTransaction({
    accountId: perAccount.id,
    amount: '1000.00',
    executedAt: new Date('2021-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: perPosition.id,
  });
  await seedPortfolioValuationSnapshot({
    positionId: perPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(APP_ROUTES.dashboard);

  await openCurrentWealthNonEstimableDetails(page);
  await expect(
    page.getByText(/Donn.es . compl.ter : mode de sortie et profil fiscal/i),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.waitForURL(
    `${testBaseUrl}${getAccountRoute(perAccount.id)}#tax-assumptions`,
  );

  await expect(
    page.getByRole('heading', { name: 'Paramètres fiscaux du compte' }),
  ).toBeVisible();
  await expect(page.getByLabel('Mode de sortie')).toContainText(
    'Non renseigné',
  );
  await expect(page.getByLabel('Versements PER')).toContainText(
    'Non renseigné',
  );

  await updatePortfolioAccountTaxAssumptions({
    accountId: perAccount.id,
    perContributionDeductibility:
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
  });
  await reloadCurrentPage(page);

  await expect(page.getByText(/137,20/).first()).toBeVisible();
  await expect(page.getByText('Non estimable', { exact: true })).toBeHidden();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/taux marginal d’imposition/i).first(),
  ).toBeVisible();
  await expect(page.getByLabel('Mode de sortie')).toContainText(
    'Sortie en capital',
  );
  await expect(page.getByLabel('Versements PER')).toContainText(
    'Versements déduits du revenu imposable',
  );

  await page.goto(APP_ROUTES.dashboard);
  await expect(dashboardKpiDetailsCard(page)).toContainText(/1.?137,20/);
  await expect(
    dashboardKpiDetailsCard(page).getByRole('button', {
      name: 'Voir pourquoi',
    }),
  ).toBeHidden();
  await expect(page.getByText('mode de sortie inconnu.')).toBeHidden();
});

test('changing marginal income tax rate updates PER deducted capital estimates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'per-tmi-flow@example.com',
    name: 'PER TMI flow',
  });
  const perAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PER TMI E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.per,
    institution: 'Linxea',
    openedAt: new Date('2021-01-01T00:00:00.000Z'),
    perContributionDeductibility:
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
  });
  const perPosition = await seedPortfolioPosition({
    accountId: perAccount.id,
    label: 'Support PER TMI',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioTransaction({
    accountId: perAccount.id,
    amount: '1000.00',
    executedAt: new Date('2021-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: perPosition.id,
  });
  await seedPortfolioValuationSnapshot({
    positionId: perPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(perAccount.id));
  await expect(page.getByText(/137,20/).first()).toBeVisible();

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxMarginalIncomeRate: 'RATE_30',
  });

  await reloadCurrentPage(page);
  await expect(page.getByText(/137,20/).first()).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await expect(dashboardKpiDetailsCard(page)).toContainText(/837,20/);
});

test('saving marginal income tax rate from settings refreshes materialized tax aggregates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'per-settings-tmi-recompute@example.com',
    name: 'PER Settings TMI Recompute',
  });
  const perAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PER settings TMI E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.per,
    institution: 'Linxea',
    openedAt: new Date('2021-01-01T00:00:00.000Z'),
    perContributionDeductibility:
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
  });
  const perPosition = await seedPortfolioPosition({
    accountId: perAccount.id,
    label: 'Support PER settings TMI',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioTransaction({
    accountId: perAccount.id,
    amount: '1000.00',
    executedAt: new Date('2021-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: perPosition.id,
  });
  await seedPortfolioValuationSnapshot({
    positionId: perPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(perAccount.id));
  await expect(page.getByText(/137,20/).first()).toBeVisible();

  await page.goto(APP_ROUTES.settings);
  await page.getByLabel('Taux marginal d’imposition').click();
  await page.getByRole('option', { name: /30 %/ }).click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('Paramètres fiscaux mis à jour.')).toBeVisible({
    timeout: 15_000,
  });

  await page.goto(getAccountRoute(perAccount.id));
  await expect(page.getByText(/137,20/).first()).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await expect(dashboardKpiDetailsCard(page)).toContainText(/837,20/);
});

test('changing household tax settings updates mature assurance-vie after-tax estimates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'tax-household-flow@example.com',
    name: 'Tax household flow',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie foyer fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2017-01-01T00:00:00.000Z'),
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Fonds euro',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '5000.00',
    executedAt: new Date('2017-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '5000.00',
    executedAt: new Date('2017-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: lifeInsurancePosition.id,
  });
  await seedPortfolioValuationSnapshot({
    positionId: lifeInsurancePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '15000.00',
  });

  await updateProfileTaxHouseholdStatus({
    profileId: user.profileId,
    taxHouseholdStatus: 'SINGLE',
  });
  await page.goto(APP_ROUTES.settings);
  await expect(page.getByLabel('Foyer fiscal')).toContainText('Personne seule');

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText(/7.?735,00/).first()).toBeVisible();

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxHouseholdStatus: 'COUPLE',
  });
  await page.goto(APP_ROUTES.settings);
  await expect(page.getByLabel('Foyer fiscal')).toContainText(
    'Couple marié ou pacsé',
  );

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText(/8.?080,00/).first()).toBeVisible();
});

test('changing capital loss carryforward settings updates CTO after-tax estimates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'tax-loss-carryforward-flow@example.com',
    name: 'Tax loss carryforward flow',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO moins-value reportable E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Bourse Direct',
    openedAt: new Date('2020-01-01T00:00:00.000Z'),
  });
  const position = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'Action PRU complet',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });

  await seedPortfolioTransaction({
    accountId: brokerageAccount.id,
    amount: '1000.00',
    executedAt: new Date('2024-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: position.id,
    quantity: '10.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await expect(page.getByText('343,00 €').first()).toBeVisible();

  await page.goto(APP_ROUTES.settings);
  const carryforwardAmounts = page
    .locator('input[name="taxCapitalLossCarryforwardAmounts"]')
    .filter({ visible: true });
  const carryforwardYears = page
    .locator('input[name="taxCapitalLossCarryforwardTaxYears"]')
    .filter({ visible: true });

  await carryforwardAmounts.first().fill('100.00');
  await carryforwardYears.first().fill('2024');
  await page.getByRole('button', { name: 'Ajouter une année' }).click();
  await carryforwardAmounts.nth(1).fill('200.00');
  await carryforwardYears.nth(1).fill('2025');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(carryforwardAmounts.first()).toBeEnabled({
    timeout: 30_000,
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await expect(page.getByText('437,20 €').first()).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/Moins-values mobilières reportables 2024/i),
  ).toBeVisible();
  await expect(
    page.getByText(/Moins-values mobilières reportables 2025/i),
  ).toBeVisible();
});

test('expired capital loss carryforwards are ignored in CTO after-tax estimates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'expired-tax-loss-carryforward-flow@example.com',
    name: 'Expired tax loss carryforward flow',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO moins-value expirée E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Bourse Direct',
    openedAt: new Date('2020-01-01T00:00:00.000Z'),
  });
  const position = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'Action PRU complet expiré',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxCapitalLossCarryforwardAmount: '300.00',
    taxCapitalLossCarryforwardTaxYear: 2015,
  });
  await seedPortfolioTransaction({
    accountId: brokerageAccount.id,
    amount: '1000.00',
    executedAt: new Date('2024-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: position.id,
    quantity: '10.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await expect(page.getByText('343,00 €').first()).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(page.getByText(/délai de report est dépassé/i)).toBeVisible();
});

test('mature assurance-vie with known historical fiscal history is estimable', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'historical-life-insurance-tax-e2e@example.com',
    name: 'Historical Life Insurance Tax E2E',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie historique mature E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2014-01-01T00:00:00.000Z'),
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Fonds euros historique',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.euroFund,
  });

  await updateProfileTaxHouseholdStatus({
    profileId: user.profileId,
    taxHouseholdStatus: 'SINGLE',
  });
  await seedPortfolioValuationSnapshot({
    positionId: lifeInsurancePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '11000.00',
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '7000.00',
    executedAt: new Date('2016-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: lifeInsurancePosition.id,
  });
  await seedPortfolioTaxLot({
    accountId: lifeInsuranceAccount.id,
    acquiredAt: new Date('2016-01-02T00:00:00.000Z'),
    amount: '7000.00',
    kind: 'LIFE_INSURANCE_PRE_2017_PREMIUM',
    positionId: lifeInsurancePosition.id,
    productType: 'EURO_FUND',
    taxRegime: 'LIFE_INSURANCE_PRE_2017',
  });
  await seedPortfolioTaxLot({
    accountId: lifeInsuranceAccount.id,
    acquiredAt: new Date('2026-02-01T00:00:00.000Z'),
    amount: '3100.00',
    kind: 'LIFE_INSURANCE_PRODUCT',
    positionId: lifeInsurancePosition.id,
    productType: 'EURO_FUND',
    taxableProductAmount: '3100.00',
    taxRegime: 'LIFE_INSURANCE_PRE_2017',
  });

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText(/3.?256,00/).first()).toBeVisible();
  await expect(page.getByText('Non estimable', { exact: true })).toBeHidden();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/L’estimation utilise l’historique fiscal disponible/i),
  ).toBeVisible();
  await expect(page.getByText(/calcul reste partiel/i)).toBeHidden();
  await page.keyboard.press('Escape');

  await page.goto(APP_ROUTES.dashboard);
  await expect(dashboardKpiDetailsCard(page)).toContainText(/10.?423,40/);
  await expect(
    dashboardKpiDetailsCard(page).getByRole('button', {
      name: 'Voir pourquoi',
    }),
  ).toBeHidden();
});

test('dashboard explains latent gain tax estimate gaps', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'latent-tax-gap-flow@example.com',
    name: 'Latent tax gap flow',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie historique E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2014-01-01T00:00:00.000Z'),
  });
  const perAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PER rente E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.per,
    institution: 'Linxea',
    openedAt: new Date('2021-01-01T00:00:00.000Z'),
    perAnnuityStartAge: 64,
    perAnnuityType: PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity,
    perContributionDeductibility:
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted,
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.annuity,
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Fonds historique',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });
  const perPosition = await seedPortfolioPosition({
    accountId: perAccount.id,
    label: 'Support PER rente',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '5000.00',
    executedAt: new Date('2016-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '5000.00',
    executedAt: new Date('2025-12-18T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: lifeInsurancePosition.id,
  });
  await seedPortfolioTransaction({
    accountId: perAccount.id,
    amount: '1000.00',
    executedAt: new Date('2021-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: perPosition.id,
  });
  await seedPortfolioValuationSnapshot({
    positionId: lifeInsurancePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '6000.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: perPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxHouseholdStatus: 'SINGLE',
    taxMarginalIncomeRate: 'RATE_30',
  });

  await page.goto(APP_ROUTES.dashboard);
  const latentGainCard = dashboardKpiDetailsCard(page);

  await expect(latentGainCard).toContainText(/Plus-value nette estim/);
  await expect(latentGainCard).toContainText('Estimation partielle');
  await latentGainCard
    .getByRole('button', { name: /^Voir le d.*tail$/i })
    .click();
  const nonEstimableGainsDrawer = page.getByLabel(
    /Gains non estimables|Détail de l’estimation/i,
  );

  await expect(nonEstimableGainsDrawer).toBeVisible();
  await expect(
    nonEstimableGainsDrawer.getByText('PER rente E2E'),
  ).toBeVisible();
  await expect(
    nonEstimableGainsDrawer.getByText(/sortie en rente PER/i),
  ).toBeVisible();
});

test('dashboard and account details expose partial tax scenarios for mixed PER, incomplete CTO and crypto', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'partial-tax-scenarios@example.com',
    name: 'Partial Tax Scenarios',
  });
  const perAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PER mixte E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.per,
    institution: 'Linxea',
    openedAt: new Date('2021-01-01T00:00:00.000Z'),
    perContributionDeductibility:
      PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown,
    perDeductedContributionShareBps: 5000,
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.capital,
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO incomplet E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto partielle E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const perPosition = await seedPortfolioPosition({
    accountId: perAccount.id,
    label: 'Support PER mixte',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });
  const brokeragePosition = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'Action sans PRU',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  const cryptoPosition = await seedPortfolioPosition({
    accountId: cryptoAccount.id,
    label: 'Bitcoin E2E',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
  });

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxHouseholdStatus: 'SINGLE',
    taxMarginalIncomeRate: 'RATE_30',
  });
  await seedPortfolioTransaction({
    accountId: perAccount.id,
    amount: '1000.00',
    executedAt: new Date('2021-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: perPosition.id,
  });
  await seedPortfolioTransaction({
    accountId: cryptoAccount.id,
    amount: '1000.00',
    executedAt: new Date('2022-01-02T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  });
  await seedPortfolioTransaction({
    accountId: cryptoAccount.id,
    amount: '1000.00',
    executedAt: new Date('2022-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: cryptoPosition.id,
    quantity: '1.00000000',
    unitPrice: '1000.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: perPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: brokeragePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });
  await seedPortfolioTaxLot({
    accountId: brokerageAccount.id,
    acquiredAt: new Date('2023-01-03T00:00:00.000Z'),
    amount: '1500.00',
    costBasisAmount: null,
    kind: 'TRANSFER_IN',
    positionId: brokeragePosition.id,
    productType: 'SECURITY',
    quantity: '10',
    taxRegime: 'CAPITAL_GAINS',
  });
  await seedPortfolioValuationSnapshot({
    positionId: cryptoPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(getAccountRoute(perAccount.id));
  await expect(page.getByText(/137,20/).first()).toBeVisible();
  await page
    .getByRole('button', { name: /Voir le d.*tail fiscal/i })
    .first()
    .click();
  await expect(
    page.getByText(/Sc.nario\s*:\s*retrait total aujourd.hui/i),
  ).toBeVisible();
  await expect(page.getByText(/PER en capital/i)).toBeVisible();
  await expect(
    page.getByText(/Date d.estimation : \d{2}\/\d{2}\/\d{4}/i),
  ).toBeVisible();
  await expect(page.getByText(/Fiabilit. : basse/i)).toBeVisible();

  await page.goto(getAccountRoute(cryptoAccount.id));
  await expect(page.getByText(/343,00/).first()).toBeVisible();
  await page
    .getByRole('button', { name: /Voir le d.*tail fiscal/i })
    .first()
    .click();
  await expect(
    page.getByText(/historique complet des cessions crypto/i),
  ).toBeVisible();
  await expect(
    page.getByText(/historique complet du portefeuille/i),
  ).toBeVisible();

  await page.goto(APP_ROUTES.dashboard);
  await expect(dashboardKpiDetailsCard(page)).toContainText(
    'Estimation partielle',
  );
  await openDashboardTaxDetails(page);
  const partialAccountsDrawer = page.getByLabel(
    /Estimations partielles|D.tail de l.estimation/i,
  );

  await expect(partialAccountsDrawer).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText('Crypto partielle E2E'),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Donn.es utilis.es/i),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Sc.nario/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/retrait total aujourd.hui/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Fiabilit. (basse|:)/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Statut : partiel/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer
      .getByText(/Compl.tude des donn.es fiscales : partielle/i)
      .first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer
      .getByText(/Date d.estimation : \d{2}\/\d{2}\/\d{4}/i)
      .first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Valeur des supports retenue/i),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText('Prix de revient', { exact: true }),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText('CTO incomplet E2E'),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(
      /historique fiscal avec prix de revient incomplet/i,
    ),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Sc.nario/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Statut : partiel/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer
      .getByText(/Compl.tude des donn.es fiscales : insuffisante/i)
      .first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(/Donn.es . compl.ter/i).first(),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.getByText(
      'prix de revient complet dans l’historique fiscal',
    ),
  ).toBeVisible();
  await expect(
    partialAccountsDrawer.locator(
      `a[href="${getAccountRoute(brokerageAccount.id)}#tax-history"]`,
    ),
  ).toHaveAttribute(
    'href',
    `${getAccountRoute(brokerageAccount.id)}#tax-history`,
  );
  await page.keyboard.press('Escape');

  const latentGainCard = page.locator('[data-slot="card"]').filter({
    has: page.getByText('Plus-value latente', { exact: true }),
  });
  await expect(latentGainCard).toContainText('Estimation partielle');
  await latentGainCard
    .getByRole('button', { name: /^Voir le d.*tail$/i })
    .click();
  const partialGainsDrawer = page
    .getByRole('dialog', {
      name: /Estimations partielles|D.tail de l.estimation/i,
    })
    .last();

  await expect(partialGainsDrawer).toBeVisible();
  await expect(
    partialGainsDrawer.getByText('Crypto partielle E2E'),
  ).toBeVisible();
  await expect(
    partialGainsDrawer.getByText(/historique des cessions crypto incomplet/i),
  ).toBeVisible();
  await expect(
    partialGainsDrawer.getByText(/Donn.es utilis.es/i).first(),
  ).toBeVisible();
  await expect(partialGainsDrawer.getByText(/Sc.nario/i).first()).toBeVisible();
  await expect(
    partialGainsDrawer.getByText(/retrait total aujourd.hui/i).first(),
  ).toBeVisible();
  await expect(
    partialGainsDrawer.getByText(/Fiabilit. (basse|:)/i).first(),
  ).toBeVisible();
  await expect(
    partialGainsDrawer.getByText(/Statut : partiel/i).first(),
  ).toBeVisible();
  await expect(
    partialGainsDrawer
      .getByText(/Date d.estimation : \d{2}\/\d{2}\/\d{4}/i)
      .first(),
  ).toBeVisible();
  await expect(
    partialGainsDrawer
      .getByText(/Valeur retenue des supports|Valeur retenue/i)
      .first(),
  ).toBeVisible();
  await expect(
    partialGainsDrawer
      .getByText(/Prix de revient retenu|Prix de revient/i)
      .first(),
  ).toBeVisible();
  await expect(
    partialGainsDrawer.getByText(/Donn.es . compl.ter/i).first(),
  ).toBeVisible();
  await expect(
    partialGainsDrawer.getByText(/historique complet des cessions crypto/i),
  ).toBeVisible();
});

test('account fiscal drawers use fiscal history for CTO, assurance-vie and crypto', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'fiscal-history-e2e@example.com',
    name: 'Fiscal History E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO historique fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2020-01-01T00:00:00.000Z'),
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie historique fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2016-01-01T00:00:00.000Z'),
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto historique fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const brokeragePosition = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'Action avec historique fiscal',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Support assurance-vie historique fiscal',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });
  const cryptoPosition = await seedPortfolioPosition({
    accountId: cryptoAccount.id,
    label: 'Bitcoin historique fiscal',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
  });

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxCapitalLossCarryforwardAmount: '300.00',
    taxCapitalLossCarryforwardTaxYear: 2025,
    taxHouseholdStatus: 'COUPLE',
  });
  await seedPortfolioTransaction({
    accountId: brokerageAccount.id,
    amount: '1000.00',
    executedAt: new Date('2023-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: brokeragePosition.id,
    quantity: '10.00000000',
    unitPrice: '100.00000000',
  });
  await seedPortfolioValuationSnapshot({
    positionId: brokeragePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });
  await seedPortfolioTaxLot({
    accountId: brokerageAccount.id,
    acquiredAt: new Date('2021-01-03T00:00:00.000Z'),
    amount: '1000.00',
    costBasisAmount: '1000.00',
    feeAmount: '20.00',
    kind: 'SECURITY_ACQUISITION',
    positionId: brokeragePosition.id,
    productType: 'SECURITY',
    quantity: '10',
    taxRegime: 'CAPITAL_GAINS',
  });
  await seedPortfolioTaxLot({
    accountId: brokerageAccount.id,
    acquiredAt: new Date('2025-01-03T00:00:00.000Z'),
    amount: '560.00',
    costBasisAmount: '400.00',
    kind: 'SECURITY_DISPOSAL',
    positionId: brokeragePosition.id,
    productType: 'SECURITY',
    quantity: '4',
    taxRegime: 'CAPITAL_GAINS',
  });

  await seedPortfolioValuationSnapshot({
    positionId: lifeInsurancePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '20000.00',
  });
  await seedPortfolioTransaction({
    accountId: lifeInsuranceAccount.id,
    amount: '6000.00',
    executedAt: new Date('2017-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    portfolioPositionId: lifeInsurancePosition.id,
  });
  await seedPortfolioTaxLot({
    accountId: lifeInsuranceAccount.id,
    acquiredAt: new Date('2017-01-03T00:00:00.000Z'),
    amount: '6000.00',
    kind: 'LIFE_INSURANCE_POST_2017_PREMIUM',
    positionId: lifeInsurancePosition.id,
    productType: 'UNIT_LINKED',
    taxRegime: 'LIFE_INSURANCE_POST_2017',
  });
  await seedPortfolioTaxLot({
    accountId: lifeInsuranceAccount.id,
    acquiredAt: new Date('2026-02-01T00:00:00.000Z'),
    amount: '11900.00',
    kind: 'LIFE_INSURANCE_PRODUCT',
    positionId: lifeInsurancePosition.id,
    productType: 'UNIT_LINKED',
    taxableProductAmount: '11900.00',
    taxRegime: 'LIFE_INSURANCE_POST_2017',
  });
  await seedPortfolioTaxLot({
    accountId: lifeInsuranceAccount.id,
    acquiredAt: new Date('2026-02-01T00:00:00.000Z'),
    amount: '100.00',
    kind: 'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
    positionId: lifeInsurancePosition.id,
    productType: 'EURO_FUND',
    socialContributionsPaidAmount: '100.00',
    taxRegime: 'SOCIAL_CONTRIBUTIONS_ONLY',
  });

  await seedPortfolioValuationSnapshot({
    positionId: cryptoPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });
  await seedPortfolioTransaction({
    accountId: cryptoAccount.id,
    amount: '1000.00',
    executedAt: new Date('2022-01-03T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: cryptoPosition.id,
    quantity: '1.00000000',
    unitPrice: '1000.00000000',
  });
  await seedPortfolioTaxLot({
    accountId: cryptoAccount.id,
    acquiredAt: new Date('2022-01-03T00:00:00.000Z'),
    amount: '1000.00',
    costBasisAmount: '1000.00',
    feeAmount: '20.00',
    kind: 'CRYPTO_ACQUISITION',
    positionId: cryptoPosition.id,
    productType: 'CRYPTO_ASSET',
    taxRegime: 'CAPITAL_GAINS',
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await expect(page.getByText(/437,20/).first()).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/Complétude des données fiscales/i),
  ).toContainText('partielle');
  await expect(
    page.getByText('Prix de revient', { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Moins-values mobilières reportables 2025/i),
  ).toBeVisible();

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText(/11.?036,00/).first()).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(page.getByText('Abattement couple')).toBeVisible();

  await page.goto(getAccountRoute(cryptoAccount.id));
  await expect(page.getByText(/343,00/).first()).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/historique complet des cessions crypto/i),
  ).toBeHidden();
  await expect(page.getByText(/fiscalité crypto réelle/i)).toBeVisible();
});
