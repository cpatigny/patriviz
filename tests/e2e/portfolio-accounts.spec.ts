import { expect, test, type Page } from '@playwright/test';

import {
  APP_ROUTES,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TRANSACTION_KINDS,
  accountPositionCompatibilityScenarios,
  accountTypeCreationScenarios,
  fillRequiredTermDepositContractFields,
  getAccountRoute,
  getPositionCreationCopyForAccountKind,
  openAccountDetailTab,
  resetPortfolioAccountsE2EState,
  selectAccountOpeningDate,
  signInWithSeededSession,
  singleBalanceAccountScenarios,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTaxLot,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedActiveBillingSubscription,
  seedCheckoutLegalAcceptance,
  seedUser,
  updateProfileTaxSettings,
} from './portfolio-accounts-helpers';

const ACCOUNT_KPI_LABELS = [
  'Patrimoine brut',
  'Après fiscalité estimée',
  'Liquidités d’investissement',
  'Plus-value latente',
] as const;

function getAccountKpiCell(
  page: Page,
  label: (typeof ACCOUNT_KPI_LABELS)[number],
) {
  return page
    .getByText(label, { exact: true })
    .first()
    .locator('..')
    .locator('..');
}

async function readAccountKpiSnapshot(page: Page) {
  return Object.fromEntries(
    await Promise.all(
      ACCOUNT_KPI_LABELS.map(async (label) => {
        const value = getAccountKpiCell(page, label).locator('p').first();
        await expect(value).toBeVisible();
        const visibleText = (await value.innerText())
          .replace(/\s+/g, ' ')
          .trim();
        const accessibleValue = visibleText
          ? visibleText
          : ((await value.getByRole('img').getAttribute('aria-label')) ?? '');

        return [label, accessibleValue] as const;
      }),
    ),
  );
}

async function openAccountHeaderActions(page: Page) {
  await page
    .getByRole('button', { name: 'Ouvrir les actions du compte' })
    .click();
}

test.beforeEach(async () => {
  await resetPortfolioAccountsE2EState();
});

test('active account rows navigate as full pointer and keyboard links without freshness copy', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-register-navigation@example.com',
    name: 'Account Register Navigation',
  });
  const pointerAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA Principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const pointerPosition = await seedPortfolioPosition({
    accountId: pointerAccount.id,
    label: 'ETF Monde',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });
  const keyboardAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO Clavier',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Fortuneo',
  });
  const keyboardPosition = await seedPortfolioPosition({
    accountId: keyboardAccount.id,
    label: 'Action Clavier',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  await seedPortfolioValuationSnapshot({
    positionId: pointerPosition.id,
    valuedAt: new Date('2026-05-02T12:00:00.000Z'),
    value: '12500.00',
  });
  await seedPortfolioValuationSnapshot({
    positionId: keyboardPosition.id,
    valuedAt: new Date('2026-05-03T12:00:00.000Z'),
    value: '8200.00',
  });

  await page.goto(APP_ROUTES.accounts);

  const pointerRow = page.getByRole('link', {
    name: 'Ouvrir PEA Principal',
  });
  await expect(pointerRow).toContainText('12 500,00 €');
  await expect(page.getByText(/À actualiser|À jour/i)).toHaveCount(0);
  await pointerRow.click({ position: { x: 300, y: 30 } });
  await expect(page).toHaveURL(getAccountRoute(pointerAccount.id));

  await page.goto(APP_ROUTES.accounts);
  const keyboardRow = page.getByRole('link', {
    name: 'Ouvrir CTO Clavier',
  });
  await keyboardRow.focus();
  await expect(keyboardRow).toBeFocused();
  await Promise.all([
    page.waitForURL(
      (url) => url.pathname === getAccountRoute(keyboardAccount.id),
    ),
    page.keyboard.press('Enter'),
  ]);
});

test('server search matches account name, institution, kind, and category', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-register-search-sources@example.com',
    name: 'Account Register Search Sources',
  });
  const scenarios = [
    {
      account: {
        institution: 'Banque Alpha',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: 'Nom Alpha distinctif',
      },
      query: 'Nom Alpha distinctif',
    },
    {
      account: {
        institution: 'Linxea',
        kind: PORTFOLIO_ACCOUNT_KINDS.pea,
        name: 'Contrat Beta',
      },
      query: 'Linxea',
    },
    {
      account: {
        institution: 'Generali',
        kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
        name: 'Contrat Gamma',
      },
      query: 'Assurance-vie',
    },
    {
      account: {
        institution: 'Banque Delta',
        kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
        name: 'Réserve Delta',
      },
      query: 'Épargne bancaire',
    },
  ] as const;

  for (const scenario of scenarios) {
    await seedPortfolioAccount({
      profileId: user.profileId,
      ...scenario.account,
    });
  }

  await page.goto(APP_ROUTES.accounts);
  await page.evaluate(() => {
    document.documentElement.dataset.accountsSearchDocument = 'preserved';
  });

  for (const scenario of scenarios) {
    await page
      .getByRole('searchbox', { name: 'Rechercher un compte' })
      .fill(scenario.query);
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await page.waitForURL(
      (url) =>
        url.pathname === APP_ROUTES.accounts &&
        url.searchParams.get('search') === scenario.query,
    );
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.dataset.accountsSearchDocument,
        ),
      )
      .toBe('preserved');

    await expect(page.getByRole('link', { name: /^Ouvrir / })).toHaveCount(1);
    await expect(
      page.getByRole('link', { name: `Ouvrir ${scenario.account.name}` }),
    ).toBeVisible();
  }

  await page.getByRole('button', { name: 'Effacer la recherche' }).click();
  await page.waitForURL(
    (url) =>
      url.pathname === APP_ROUTES.accounts &&
      url.searchParams.get('search') === null,
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.dataset.accountsSearchDocument,
      ),
    )
    .toBe('preserved');
  await expect(
    page.getByRole('searchbox', { name: 'Rechercher un compte' }),
  ).toHaveValue('');
});

test('status changes preserve server search and reset pagination', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-register-query-composition@example.com',
    name: 'Account Register Query Composition',
  });

  for (let index = 1; index <= 10; index += 1) {
    await seedPortfolioAccount({
      profileId: user.profileId,
      name: `Contrat paginé ${String(index).padStart(2, '0')}`,
      kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      institution: 'Linxea',
    });
  }
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Compte hors recherche',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Contrat archivé',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    isArchived: true,
  });

  await page.goto(APP_ROUTES.accounts);
  await page
    .getByRole('searchbox', { name: 'Rechercher un compte' })
    .fill('Linxea');
  await page.getByRole('button', { name: 'Rechercher' }).click();

  await expect(page.getByRole('link', { name: /^Ouvrir / })).toHaveCount(9);
  await expect(
    page.getByRole('link', { name: 'Ouvrir Compte hors recherche' }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: 'Page 2' }).click();
  await page.waitForURL(
    (url) =>
      url.searchParams.get('search') === 'linxea' &&
      url.searchParams.get('page') === '2',
  );
  await expect(page.getByRole('link', { name: /^Ouvrir / })).toHaveCount(1);

  await page.getByRole('link', { name: /^Archivés/ }).click();
  await page.waitForURL(
    (url) =>
      url.searchParams.get('status') === 'archived' &&
      url.searchParams.get('search') === 'linxea' &&
      url.searchParams.get('page') === null,
  );
  await expect(
    page.getByRole('searchbox', { name: 'Rechercher un compte' }),
  ).toHaveValue('linxea');
  await expect(
    page.getByRole('link', { name: 'Ouvrir Contrat archivé' }),
  ).toBeVisible();
});

test('accounts reuse the dashboard KPI values and retain partial fiscal status', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-register-kpi-parity@example.com',
    name: 'Account Register KPI Parity',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO fiscalité incomplète',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    label: 'Action sans prix de revient',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.stock,
  });
  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxHouseholdStatus: 'SINGLE',
    taxMarginalIncomeRate: 'RATE_30',
  });
  await seedPortfolioTaxLot({
    accountId: account.id,
    acquiredAt: new Date('2023-01-03T00:00:00.000Z'),
    amount: '1500.00',
    costBasisAmount: null,
    kind: 'TRANSFER_IN',
    positionId: position.id,
    productType: 'SECURITY',
    quantity: '10',
    taxRegime: 'CAPITAL_GAINS',
  });
  await seedPortfolioValuationSnapshot({
    positionId: position.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(APP_ROUTES.dashboard);
  const dashboardKpis = await readAccountKpiSnapshot(page);
  expect(dashboardKpis).toEqual({
    'Patrimoine brut': '1 500,00 €',
    'Après fiscalité estimée': '1 500,00 €',
    'Liquidités d’investissement': '0,00 €',
    'Plus-value latente': 'Valeur à renseigner',
  });

  await page.goto(APP_ROUTES.accounts);
  await expect(
    page.getByText('Estimation partielle', { exact: true }),
  ).toBeVisible();
  expect(await readAccountKpiSnapshot(page)).toEqual(dashboardKpis);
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
    page.getByRole('heading', { level: 1, name: 'Vos comptes' }),
  ).toBeVisible();
  await expect(
    page.getByText('Aucun compte créé pour le moment'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Ajouter un compte' }).first().click();
  await page.getByLabel('Nom du compte').fill('PEA principal');
  await page.getByLabel('Établissement').fill('Boursobank');
  await selectAccountOpeningDate(page);
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page).toHaveURL(/\/accounts\/[^/?#]+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA principal' }),
  ).toBeVisible();
  await expect(page.getByText('Boursobank')).toBeVisible();
  await expect(page.getByText('12/04/2021')).toBeVisible();
  await expect(
    page.getByRole('main').getByText('PEA', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Retour aux comptes' }),
  ).toBeVisible();
});

test('authenticated users can create every supported account type from the accounts page', async ({
  context,
  page,
}, testInfo) => {
  testInfo.setTimeout(180_000);

  const { user } = await signInWithSeededSession(context, {
    email: 'all-account-types@example.com',
    name: 'All Account Types',
  });
  await seedActiveBillingSubscription({
    plan: 'PRO',
    profileId: user.profileId,
  });
  await seedCheckoutLegalAcceptance({
    profileId: user.profileId,
    userId: user.id,
  });

  await page.goto(APP_ROUTES.accounts);

  for (const scenario of accountTypeCreationScenarios) {
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Vos comptes',
      }),
    ).toBeVisible();

    const addAccountButton = page
      .getByRole('button', { name: 'Ajouter un compte' })
      .first();
    await expect(addAccountButton).toBeVisible();
    await addAccountButton.click();

    const dialog = page.getByRole('dialog', { name: 'Ajouter un compte' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nom du compte').fill(scenario.name);
    await dialog.getByLabel('Établissement').fill('Banque E2E');
    await dialog.getByRole('combobox', { name: 'Type de compte' }).click();
    await page
      .getByRole('option', { name: scenario.label, exact: true })
      .click();
    await selectAccountOpeningDate(page);
    if (scenario.kind === PORTFOLIO_ACCOUNT_KINDS.termDeposit) {
      await fillRequiredTermDepositContractFields(dialog);
    }
    await dialog.getByRole('button', { name: 'Ajouter' }).click();

    await expect(page).toHaveURL(/\/accounts\/[^/?#]+$/);
    await expect(
      page.getByRole('heading', { level: 1, name: scenario.name }),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByText(scenario.label, { exact: true }).first(),
    ).toBeVisible();

    await page.goto(APP_ROUTES.accounts);
  }
});

test('position creation only exposes account-compatible position types', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-position-compatibility@example.com',
    name: 'Account Position Compatibility',
  });

  for (const scenario of accountPositionCompatibilityScenarios) {
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: scenario.accountName,
      kind: scenario.accountKind,
      institution: 'Banque E2E',
    });

    await page.goto(getAccountRoute(account.id));
    await openAccountDetailTab(
      page,
      scenario.accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto
        ? 'Actifs'
        : 'Supports',
    );
    const positionCreationCopy = getPositionCreationCopyForAccountKind(
      scenario.accountKind,
    );
    await page
      .getByRole('tabpanel', {
        name:
          scenario.accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto
            ? 'Actifs'
            : 'Supports',
      })
      .getByRole('button', { name: positionCreationCopy.triggerName })
      .click();

    const dialog = page.getByRole('dialog', {
      name: positionCreationCopy.dialogName,
    });

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Annuler' })).toBeVisible({
      timeout: 15_000,
    });

    if (!positionCreationCopy.typeFieldName) {
      await expect(dialog.getByRole('combobox')).toHaveCount(0);
      await dialog.getByRole('button', { name: 'Annuler' }).click();
      continue;
    }

    const positionTypeSelect = dialog.getByRole('combobox', {
      name: positionCreationCopy.typeFieldName,
    });

    await expect(positionTypeSelect).toContainText(
      scenario.defaultPositionType,
      { timeout: 15_000 },
    );
    await positionTypeSelect.click();

    for (const allowedPositionType of scenario.allowedPositionTypes) {
      await expect(
        page.getByRole('option', {
          name: allowedPositionType,
          exact: true,
        }),
      ).toBeVisible();
    }

    for (const forbiddenPositionType of scenario.forbiddenPositionTypes) {
      await expect(
        page.getByRole('option', {
          name: forbiddenPositionType,
          exact: true,
        }),
      ).toHaveCount(0);
    }

    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Annuler' }).click();
  }
});

test('single-balance bank savings accounts do not expose manual position creation', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'single-balance-accounts@example.com',
    name: 'Single Balance Accounts',
  });

  for (const scenario of singleBalanceAccountScenarios) {
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: scenario.accountName,
      kind: scenario.accountKind,
      institution: 'Banque E2E',
    });

    await page.goto(getAccountRoute(account.id));
    const balanceTabName =
      scenario.accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
        ? 'Valeurs'
        : 'Soldes';
    const emptyStatePattern =
      scenario.accountKind === PORTFOLIO_ACCOUNT_KINDS.termDeposit
        ? /Aucune valeur configur/
        : /Aucun solde configur/;

    await openAccountDetailTab(page, balanceTabName);

    await expect(
      page.locator('[data-account-detail-tab="positions"]'),
    ).toContainText(balanceTabName);
    await expect(
      page.getByRole('button', { name: 'Ajouter un support' }),
    ).toHaveCount(0);
    await expect(page.getByText(emptyStatePattern)).toBeVisible();
  }
});

test('account detail keeps fiscal URLs direct for eligible accounts and falls back for balance accounts', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-detail-fiscal-navigation@example.com',
    name: 'Account Detail Fiscal Navigation',
  });
  const peaAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA navigation fiscale',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  const balanceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Livret A navigation fiscale',
    kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
    institution: 'Banque E2E',
  });

  await page.goto(`${getAccountRoute(peaAccount.id)}?tab=fiscal`);

  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA navigation fiscale' }),
  ).toBeVisible();
  await expect(
    page.locator('[data-account-detail-tab="fiscal"]'),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Fiscalité du compte' }),
  ).toBeVisible();

  await page.goto(`${getAccountRoute(balanceAccount.id)}?tab=fiscal`);

  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Livret A navigation fiscale',
    }),
  ).toBeVisible();
  await expect(
    page.locator('[data-account-detail-tab="positions"]'),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-account-detail-tab="fiscal"]')).toHaveCount(
    0,
  );
  await expect(page.getByText(/Aucun solde configur/i)).toBeVisible();
});

test('onboarding guidance clears through the valuation flow for position, support and balance accounts', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-onboarding-boundaries@example.com',
    name: 'Account Onboarding Boundaries',
  });
  const scenarios = [
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      action: 'Réutiliser la valeur',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
      name: 'PEA démarrage',
      positionLabel: 'ETF Monde',
      submitAction: 'Ajouter les valorisations',
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      action: 'Réutiliser ce montant',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
      name: 'Assurance-vie démarrage',
      positionLabel: 'Fonds euros',
      submitAction: 'Ajouter les valorisations',
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
      action: 'Réutiliser ce montant',
      assetType: PORTFOLIO_POSITION_ASSET_TYPES.cash,
      name: 'Livret A démarrage',
      positionLabel: 'Solde du compte',
      submitAction: 'Ajouter le solde relevé',
    },
  ] as const;

  for (const scenario of scenarios) {
    const account = await seedPortfolioAccount({
      profileId: user.profileId,
      name: scenario.name,
      kind: scenario.accountKind,
      institution: 'Banque E2E',
    });
    const position = await seedPortfolioPosition({
      accountId: account.id,
      assetType: scenario.assetType,
      label: scenario.positionLabel,
    });
    await seedPortfolioTransaction({
      accountId: account.id,
      amount: '1000.00',
      assetLabel: position.label,
      assetType: position.assetType,
      executedAt: new Date('2026-01-15T00:00:00.000Z'),
      kind: PORTFOLIO_TRANSACTION_KINDS.positionOpening,
      portfolioPositionId: position.id,
      ...(position.assetType === PORTFOLIO_POSITION_ASSET_TYPES.cash
        ? {}
        : { quantity: '1.00000000' }),
    });

    await page.goto(getAccountRoute(account.id));

    await expect(page.getByTestId('account-onboarding')).toBeVisible();
    await expect(
      page.getByRole('button', { name: scenario.action }),
    ).toBeVisible();

    await page.getByRole('button', { name: scenario.action }).click();
    const dialog = page.getByRole('dialog').last();
    await dialog.getByRole('button', { name: scenario.submitAction }).click();

    await expect(page.getByTestId('account-onboarding')).toHaveCount(0);
  }
});

test('negative cash warning waits for PEA onboarding completion and keeps the entered valuation', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'account-onboarding-negative-cash@example.com',
    name: 'Account Onboarding Negative Cash',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA liquidités négatives',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Banque E2E',
  });
  const position = await seedPortfolioPosition({
    accountId: account.id,
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    label: 'ETF Monde négatif',
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '100.00',
    executedAt: new Date('2026-01-15T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.cashDeposit,
  });
  await seedPortfolioTransaction({
    accountId: account.id,
    amount: '200.00',
    assetLabel: position.label,
    assetType: position.assetType,
    executedAt: new Date('2026-01-16T00:00:00.000Z'),
    kind: PORTFOLIO_TRANSACTION_KINDS.buy,
    portfolioPositionId: position.id,
    quantity: '1.00000000',
    unitPrice: '200.00000000',
  });

  await page.goto(getAccountRoute(account.id));
  const cashMetric = page
    .getByText('Liquidités', { exact: true })
    .locator('xpath=ancestor::*[@data-testid="account-summary-metric"]');
  const valuationMetric = page
    .getByText('Dernière valorisation', { exact: true })
    .locator('xpath=ancestor::*[@data-testid="account-summary-metric"]');
  const negativeCashWarning = page
    .getByRole('alert')
    .filter({ hasText: 'Liquidités négatives' });

  await expect(page.getByTestId('account-onboarding')).toBeVisible();
  await expect(cashMetric).toContainText('-100,00 €');
  await expect(negativeCashWarning).toHaveCount(0);

  await page.getByRole('button', { name: 'Ajouter une valorisation' }).click();
  const dialog = page.getByRole('dialog').last();
  await dialog.locator('input[name="positionValues"]').fill('250');
  await dialog
    .getByRole('button', { name: 'Ajouter les valorisations' })
    .click();

  await expect(page.getByTestId('account-onboarding')).toHaveCount(0);
  await expect(negativeCashWarning).toBeVisible();
  await expect(cashMetric).toContainText('-100,00 €');
  await expect(valuationMetric).toContainText('250,00 €');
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
  await openAccountDetailTab(page, 'Supports');

  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA principal' }),
  ).toBeVisible();
  await expect(
    page.getByText('Aucun support suivi pour le moment'),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Supports 0' })).toBeVisible();

  await page
    .getByRole('button', { name: 'Ajouter un support' })
    .first()
    .click();
  await page.getByLabel('Nom du support').fill('Air Liquide');
  await page.getByLabel('Symbole').fill('AI');
  await page.getByLabel('ISIN').fill('FR0000120073');
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page.getByText('Support ajouté : Air Liquide.')).toBeVisible();
  const positionRow = page.getByRole('row').filter({ hasText: 'Air Liquide' });
  await expect(positionRow).toBeVisible();
  await expect(positionRow).toContainText('ETF');
  await expect(positionRow).toContainText('AI');
  await expect(positionRow).toContainText('FR0000120073');
  await expect(positionRow).toContainText('0 parts');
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
    page.getByRole('heading', { name: "Ajoutez d'abord un support" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Une valorisation doit .tre rattach.e . un support suivi/),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter un support' }).first(),
  ).toBeVisible();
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
  await openAccountDetailTab(page, 'Supports');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();
  await page.getByLabel('Nom du support').fill('Amundi World');
  await page.getByLabel('Symbole').fill('CW8');
  await page.getByLabel('ISIN').fill('LU1681043599');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByText('Support mis à jour : Amundi World.'),
  ).toBeVisible();
  const updatedPositionRow = page
    .getByRole('row')
    .filter({ hasText: 'Amundi World' });
  await expect(updatedPositionRow).toBeVisible();
  await expect(updatedPositionRow).toContainText('CW8');
  await expect(updatedPositionRow).toContainText('LU1681043599');
});

test('position type is locked in the edit form once history exists', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'locked-position-type@example.com',
    name: 'Locked Position Type',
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
    isin: 'FR0000120073',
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
  await openAccountDetailTab(page, 'Supports');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();

  const dialog = page.getByRole('dialog', { name: 'Modifier la position' });
  await expect(
    dialog.getByRole('combobox', { name: 'Type de support' }),
  ).toBeDisabled();
  await expect(
    dialog.getByText(
      'Type verrouillé après ajout d’un historique pour préserver la cohérence des opérations et valorisations.',
    ),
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
  await openAccountDetailTab(page, 'Supports');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(
    page.getByText('Aucun support suivi pour le moment'),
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
  await openAccountDetailTab(page, 'Supports');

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
    description: 'Position initiale du support',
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
  await openAccountDetailTab(page, 'Supports');

  const row = page.getByRole('row').filter({ hasText: 'Air Liquide' });
  await row
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Archiver' }).click();
  await page.getByRole('button', { name: 'Confirmer' }).click();

  await expect(page.getByText('Support archivé : Air Liquide.')).toBeVisible();
  await expect(row).toHaveCount(0);

  await openAccountDetailTab(page, 'Opérations');
  const operationsPanel = page.getByRole('tabpanel', { name: 'Opérations' });
  await expect(
    operationsPanel
      .locator('table')
      .getByRole('cell', { name: 'Position initiale du support', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Ouvrir les actions pour position initiale/i,
    }),
  ).toHaveCount(0);
  await expect(
    operationsPanel
      .locator('table')
      .getByText('Support archivé', { exact: true })
      .first(),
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
    page
      .locator('[data-slot="tabs-content"]:not([hidden])')
      .getByText('Support archivé', { exact: true })
      .first(),
  ).toBeVisible();

  await openAccountDetailTab(page, 'Supports');
  await page.getByRole('tab', { name: /Archiv/ }).click();
  await expect(page.getByRole('button', { name: 'Restaurer' })).toBeVisible();

  await page.getByRole('button', { name: 'Restaurer' }).click();

  await expect(page.getByText('Support restauré : Air Liquide.')).toBeVisible();
  await page
    .getByRole('tablist', { name: 'Statut des supports' })
    .getByRole('tab', { name: /Supports/ })
    .click();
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

  await openAccountHeaderActions(page);
  await page.getByRole('menuitem', { name: 'Modifier le compte' }).click();
  await page.getByLabel('Nom du compte').fill('PEA long terme');
  await page.getByLabel('Établissement').fill('Fortuneo');
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(
    page.getByRole('dialog', { name: 'Modifier le compte' }),
  ).toHaveCount(0);
  await expect(async () => {
    await page.reload();
    await expect(
      page.getByRole('heading', { level: 1, name: 'PEA long terme' }),
    ).toBeVisible({ timeout: 1_000 });
    await expect(page.getByText('Fortuneo')).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
});

test('account type cannot be changed once linked data exists', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'locked-account-type@example.com',
    name: 'Locked Account Type',
  });
  const account = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEA principal',
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    institution: 'Boursobank',
  });
  await seedPortfolioPosition({
    accountId: account.id,
    label: 'CW8',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
    isin: 'LU1681043599',
    symbol: 'CW8',
  });

  await page.goto(getAccountRoute(account.id));

  await openAccountHeaderActions(page);
  await page.getByRole('menuitem', { name: 'Modifier le compte' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le compte' });
  await expect(
    dialog.getByRole('combobox', { name: 'Type de compte' }),
  ).toBeDisabled();
  await expect(
    dialog.getByText(
      'Type verrouillé après ajout de supports, opérations ou valorisations.',
    ),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'PEA principal' }),
  ).toBeVisible();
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

  await openAccountHeaderActions(page);
  await page.getByRole('menuitem', { name: 'Archiver' }).click();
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
  const archivedAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO archivé',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    isArchived: true,
  });

  await page.goto(APP_ROUTES.accounts);

  await expect(
    page.getByRole('link', { name: 'Ouvrir PEA actif' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ouvrir CTO archivé' }),
  ).toHaveCount(0);

  await page.getByRole('link', { name: /^Archivés/ }).click();

  await expect(page).toHaveURL(/status=archived/);
  const archivedDetailLink = page.getByRole('link', {
    name: 'Ouvrir CTO archivé',
  });
  await expect(archivedDetailLink).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ouvrir PEA actif' }),
  ).toHaveCount(0);

  await archivedDetailLink.click();
  await expect(page).toHaveURL(getAccountRoute(archivedAccount.id));
  await expect(
    page.getByRole('heading', { level: 1, name: 'CTO archivé' }),
  ).toBeVisible();

  await page.goto(`${APP_ROUTES.accounts}?status=archived`);
  const archivedActions = page.getByRole('group', {
    name: 'Actions pour CTO archivé',
  });
  await archivedActions.getByRole('button', { name: 'Restaurer' }).click();

  await expect(page.getByText('Compte restauré.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ouvrir CTO archivé' }),
  ).toHaveCount(0);

  await page.getByRole('link', { name: /^Actifs/ }).click();

  await expect(
    page.getByRole('link', { name: 'Ouvrir CTO archivé' }),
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
    page.getByRole('link', { name: 'Ouvrir Compte créé par erreur' }),
  ).toBeVisible();

  const archivedActions = page.getByRole('group', {
    name: 'Actions pour Compte créé par erreur',
  });
  await archivedActions
    .getByRole('button', { name: 'Supprimer définitivement' })
    .click();
  await page.getByLabel('Nom du compte').fill('Compte créé par erreur');
  await page.getByRole('button', { name: 'Supprimer' }).click();

  await expect(page.getByText('Compte supprimé définitivement.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Ouvrir Compte créé par erreur' }),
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

  const archivedActions = page.getByRole('group', {
    name: 'Actions pour PEA historique',
  });
  await expect(
    archivedActions.getByText('Suppression impossible'),
  ).toBeVisible();
  await expect(archivedActions).toContainText(
    'Ce compte contient des supports, opérations ou valorisations.',
  );
  await expect(
    archivedActions.getByRole('button', {
      name: 'Supprimer définitivement',
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole('link', { name: 'Ouvrir PEA historique' }),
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
    description: 'Position initiale du support',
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
  await expect(page.getByText('Compte archivé', { exact: true })).toHaveCount(
    2,
  );
  await expect(
    page.getByRole('alert').filter({ hasText: 'Compte archivé' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Ce compte est conservé en lecture seule. Restaurez-le pour reprendre les ajouts, modifications et suppressions.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restaurer' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ouvrir les actions du compte' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('menuitem', { name: 'Modifier le compte' }),
  ).toHaveCount(0);
  await expect(page.getByRole('menuitem', { name: 'Archiver' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter un support' }),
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
  await openAccountHeaderActions(page);
  await expect(
    page.getByRole('menuitem', { name: 'Modifier le compte' }),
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
    description: 'Position initiale du support',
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

  const row = page.getByRole('row').filter({ hasText: 'CW8' });

  await expect(row).toContainText('CW8');
  await expect(row).toContainText('ETF');
  await expect(row).toContainText('LU1681043599');
  await expect(row).toContainText('3');
  await expect(row).toContainText('1 200,00 €');
  await expect(row).toContainText('15/12/2025');
});
