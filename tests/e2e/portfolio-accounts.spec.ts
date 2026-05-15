import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
import { APP_ROUTES, getAccountRoute } from '../../lib/constants/routes';
import type { UserRole } from '../../lib/types/auth';
import type { PortfolioAccountKind } from '../../lib/types/portfolio';
import {
  applyPortfolioTaxImportBatchFixture,
  resetTestAuthState,
  seedAuthenticatedSession,
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTaxLot,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedUser,
  stagePortfolioTaxImportCsvFixture,
  sessionCookieName,
  testBaseUrl,
  updatePortfolioAccountTaxAssumptions,
  updateProfileTaxHouseholdStatus,
  updateProfileTaxSettings,
} from '../support/test-auth-db';

let pendingTaxImportFileName = '';
let pendingTaxImportBatchId = '';

test.beforeEach(async () => {
  pendingTaxImportBatchId = '';
  pendingTaxImportFileName = '';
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
  if (tabName === 'Positions') {
    await page.locator('[data-account-detail-tab="positions"]').click();
    return;
  }

  await page.getByRole('tab', { name: new RegExp(`^${tabName}`) }).click();
}

function dashboardKpiDetailsCard(page: Page) {
  return page.locator('[data-slot="card"]').filter({
    has: page.getByText(/D.tails des indicateurs/),
  });
}

async function openDashboardTaxDetails(page: Page) {
  const trigger = dashboardKpiDetailsCard(page)
    .getByRole('button', {
      name: /D.tail fiscal|M.thode fiscale|Voir pourquoi/i,
    })
    .first();

  await trigger.click();
}

async function fillTaxImportFileName(page: Page, fileName: string) {
  const fileNameInput = page.getByLabel('Nom du fichier');

  if (!(await fileNameInput.isVisible())) {
    await page.getByRole('button', { name: /Importer un fichier/i }).click();
  }

  await expect(fileNameInput).toBeVisible();
  await fileNameInput.fill(fileName);
  pendingTaxImportFileName = fileName;
}

async function prepareTaxImport(page: Page) {
  const importForm = page.locator('form').filter({
    has: page.getByLabel('Nom du fichier'),
  });
  const accountId = await importForm
    .locator('input[name="accountId"]')
    .inputValue();
  const fileName =
    (await importForm.locator('input[name="fileName"]').inputValue()) || null;
  const text = await importForm
    .locator('textarea[name="csvText"]')
    .inputValue();

  if (await importForm.getByLabel(/CSV crypto/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'crypto',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else if (await importForm.getByLabel(/CSV CTO/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'brokerage',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else if (await importForm.getByLabel(/CSV assurance-vie/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'lifeInsurance',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else if (await importForm.getByLabel(/CSV .pargne salariale/).isVisible()) {
    const batch = await stagePortfolioTaxImportCsvFixture({
      accountId,
      fileName,
      kind: 'employeeSavings',
      text,
    });
    pendingTaxImportBatchId = batch.id;
  } else {
    throw new Error('Unable to detect fiscal import CSV type');
  }

  if (pendingTaxImportFileName) {
    await reloadAndOpenTaxImportPanel(page);
    await expect(
      page.getByText(new RegExp(escapeRegExp(pendingTaxImportFileName))),
    ).toBeVisible({ timeout: 15_000 });
  }
}

async function applyPendingTaxImport(page: Page) {
  if (!pendingTaxImportBatchId) {
    throw new Error('No pending tax import batch to apply');
  }

  await applyPortfolioTaxImportBatchFixture(pendingTaxImportBatchId);
  await reloadAndOpenTaxImportPanel(page);
}

async function reloadCurrentPage(page: Page) {
  const currentUrl = new URL(page.url());
  currentUrl.searchParams.set('e2eRefresh', Date.now().toString());
  await page.goto(currentUrl.toString());
}

async function reloadAndOpenTaxImportPanel(page: Page) {
  await reloadCurrentPage(page);
  await openTaxImportPanel(page);
}

async function openTaxImportPanel(page: Page) {
  const importTrigger = page
    .getByRole('button', { name: /Importer un fichier/i })
    .first();

  await expect(importTrigger).toBeVisible({ timeout: 5_000 });
  await importTrigger.click();

  await expect(page.getByLabel('Nom du fichier')).toBeVisible({
    timeout: 5_000,
  });
}

async function openFirstAccountFiscalDetails(page: Page) {
  await page
    .getByRole('button', { name: /Voir le d.*tail fiscal/i })
    .first()
    .click();
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function selectAccountOpeningDate(page: Page) {
  await page.getByLabel("Date d'ouverture").click();
  await page.getByLabel(/Choisir l.ann/).selectOption('2021');
  await page.getByLabel('Choisir le mois').selectOption('3');
  await page.getByRole('button', { name: 'lundi 12 avril 2021' }).click();
}

async function openCurrentWealthNonEstimableDetails(page: Page) {
  await openDashboardTaxDetails(page);

  if (!(await page.getByText('Comptes non estimables').isVisible())) {
    await openDashboardTaxDetails(page);
  }

  await expect(page.getByText('Comptes non estimables')).toBeVisible();
}

type AccountTypeCreationScenario = {
  kind: PortfolioAccountKind;
  label: string;
  name: string;
};

const accountTypeCreationScenarios: AccountTypeCreationScenario[] = [
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.pea],
    name: 'PEA E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.lifeInsurance],
    name: 'Assurance-vie E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.brokerage],
    name: 'CTO E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.per,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.per],
    name: 'PER E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.pee],
    name: 'PEE E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.perco,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.perco],
    name: 'PERCO E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.livretA,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.livretA],
    name: 'Livret A E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.ldds,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.ldds],
    name: 'LDDS E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.lep,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.lep],
    name: 'LEP E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.pel,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.pel],
    name: 'PEL E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.cel,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.cel],
    name: 'CEL E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.termDeposit],
    name: 'Compte à terme E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther,
    label:
      PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther],
    name: 'Autre épargne bancaire E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.crypto],
    name: 'Crypto E2E',
  },
];

type AccountPositionCompatibilityScenario = {
  accountKind: PortfolioAccountKind;
  accountName: string;
  allowedPositionTypes: string[];
  defaultPositionType: string;
  forbiddenPositionTypes: string[];
};

const amountWrapperAllowedPositionTypes = [
  'Fonds euros',
  'Fonds / autre',
  'OPCVM',
  'SICAV',
  'FCP',
  'ETF',
  'SCPI',
  'Autre',
];

const amountWrapperForbiddenPositionTypes = [
  'Action',
  'Obligation',
  'Crypto',
  'Liquidités',
];

const accountPositionCompatibilityScenarios: AccountPositionCompatibilityScenario[] =
  [
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pea,
      accountName: 'PEA compatibilité',
      allowedPositionTypes: [
        'ETF',
        'Action',
        'OPCVM',
        'SICAV',
        'FCP',
        'Fonds / autre',
        'Autre',
      ],
      defaultPositionType: 'ETF',
      forbiddenPositionTypes: [
        'Fonds euros',
        'SCPI',
        'Obligation',
        'Crypto',
        'Liquidités',
      ],
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
      accountName: 'Assurance-vie compatibilité',
      allowedPositionTypes: amountWrapperAllowedPositionTypes,
      defaultPositionType: 'Fonds euros',
      forbiddenPositionTypes: amountWrapperForbiddenPositionTypes,
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
      accountName: 'CTO compatibilité',
      allowedPositionTypes: [
        'Action',
        'ETF',
        'Fonds / autre',
        'OPCVM',
        'SICAV',
        'FCP',
        'SCPI',
        'Obligation',
        'Autre',
      ],
      defaultPositionType: 'Action',
      forbiddenPositionTypes: ['Fonds euros', 'Crypto', 'Liquidités'],
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.crypto,
      accountName: 'Crypto compatibilité',
      allowedPositionTypes: ['Crypto'],
      defaultPositionType: 'Crypto',
      forbiddenPositionTypes: [
        'Action',
        'ETF',
        'Fonds / autre',
        'Fonds euros',
        'SCPI',
        'Obligation',
        'Liquidités',
      ],
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.per,
      accountName: 'PER compatibilité',
      allowedPositionTypes: amountWrapperAllowedPositionTypes,
      defaultPositionType: 'Fonds euros',
      forbiddenPositionTypes: amountWrapperForbiddenPositionTypes,
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.pee,
      accountName: 'PEE compatibilité',
      allowedPositionTypes: amountWrapperAllowedPositionTypes,
      defaultPositionType: 'Fonds euros',
      forbiddenPositionTypes: amountWrapperForbiddenPositionTypes,
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
      accountName: 'PERCO compatibilité',
      allowedPositionTypes: amountWrapperAllowedPositionTypes,
      defaultPositionType: 'Fonds euros',
      forbiddenPositionTypes: amountWrapperForbiddenPositionTypes,
    },
  ];

const singleBalanceAccountScenarios = [
  {
    accountKind: PORTFOLIO_ACCOUNT_KINDS.livretA,
    accountName: 'Livret A solde unique',
  },
  {
    accountKind: PORTFOLIO_ACCOUNT_KINDS.ldds,
    accountName: 'LDDS solde unique',
  },
  {
    accountKind: PORTFOLIO_ACCOUNT_KINDS.lep,
    accountName: 'LEP solde unique',
  },
  {
    accountKind: PORTFOLIO_ACCOUNT_KINDS.pel,
    accountName: 'PEL solde unique',
  },
  {
    accountKind: PORTFOLIO_ACCOUNT_KINDS.cel,
    accountName: 'CEL solde unique',
  },
  {
    accountKind: PORTFOLIO_ACCOUNT_KINDS.termDeposit,
    accountName: 'Compte à terme solde unique',
  },
  {
    accountKind: PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther,
    accountName: 'Autre épargne bancaire solde unique',
  },
];

function getPositionCreationCopyForAccountKind(
  accountKind: PortfolioAccountKind,
) {
  if (
    accountKind === PORTFOLIO_ACCOUNT_KINDS.lifeInsurance ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.per ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.pee ||
    accountKind === PORTFOLIO_ACCOUNT_KINDS.perco
  ) {
    return {
      dialogName: 'Ajouter un support',
      triggerName: 'Ajouter un support',
      typeFieldName: 'Type de support',
    };
  }

  return {
    dialogName: 'Ajouter une position',
    triggerName: 'Ajouter une position',
    typeFieldName: 'Type de position',
  };
}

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
  await selectAccountOpeningDate(page);
  await page.getByRole('button', { name: 'Ajouter' }).click();

  await expect(page.getByText('PEA ajouté : PEA principal.')).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: 'PEA principal' }),
  ).toBeVisible();
  await expect(page.getByText('Boursobank')).toBeVisible();
  await expect(page.getByText('Ouvert le 12 avr. 2021')).toBeVisible();
  await expect(
    page.getByRole('main').getByText('PEA', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Voir le compte' }),
  ).toBeVisible();
});

test('authenticated users can create every supported account type from the accounts page', async ({
  context,
  page,
}, testInfo) => {
  testInfo.setTimeout(120_000);

  await signInWithSeededSession(context, {
    email: 'all-account-types@example.com',
    name: 'All Account Types',
  });

  await page.goto(APP_ROUTES.accounts);

  for (const scenario of accountTypeCreationScenarios) {
    await page
      .getByRole('button', { name: 'Ajouter un compte' })
      .first()
      .click();

    const dialog = page.getByRole('dialog', { name: 'Ajouter un compte' });
    await dialog.getByLabel('Nom du compte').fill(scenario.name);
    await dialog.getByLabel('Établissement').fill('Banque E2E');
    await dialog.getByRole('combobox', { name: 'Type de compte' }).click();
    await page
      .getByRole('option', { name: scenario.label, exact: true })
      .click();
    await dialog.locator('input[name="openedAt"]').evaluate((input) => {
      (input as HTMLInputElement).value = '2021-04-12';
    });
    await dialog.getByRole('button', { name: 'Ajouter' }).click();

    await expect(
      page.getByText(`${scenario.label} ajouté : ${scenario.name}.`),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: scenario.name }),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByText(scenario.label, { exact: true }).first(),
    ).toBeVisible();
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
    await openAccountDetailTab(page, 'Positions');
    const positionCreationCopy = getPositionCreationCopyForAccountKind(
      scenario.accountKind,
    );
    await page
      .getByRole('button', { name: positionCreationCopy.triggerName })
      .first()
      .click();

    const dialog = page.getByRole('dialog', {
      name: positionCreationCopy.dialogName,
    });
    const positionTypeSelect = dialog.getByRole('combobox', {
      name: positionCreationCopy.typeFieldName,
    });

    await expect(positionTypeSelect).toContainText(
      scenario.defaultPositionType,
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
    await openAccountDetailTab(page, 'Positions');

    await expect(
      page.locator('[data-account-detail-tab="positions"]'),
    ).toContainText(/Soldes/);
    await expect(
      page.getByRole('button', { name: 'Ajouter une position' }),
    ).toHaveCount(0);
    await expect(page.getByText(/Aucun solde configur/)).toBeVisible();
  }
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
    page.getByRole('cell', { name: '0 parts', exact: true }),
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
    page.getByRole('heading', { name: "Ajoutez d'abord une position" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Une valorisation doit .tre rattach.e . une position suivi/),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ajouter des valorisations' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Ajouter une position' }).first(),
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
  await openAccountDetailTab(page, 'Positions');

  await page
    .getByRole('button', { name: 'Ouvrir les actions pour Air Liquide' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier' }).click();

  const dialog = page.getByRole('dialog', { name: 'Modifier la position' });
  await expect(
    dialog.getByRole('combobox', { name: 'Type de position' }),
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
    description: 'Solde initial position',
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
  const operationsPanel = page.getByRole('tabpanel', { name: 'Opérations' });
  await expect(page.getByText('Solde initial position')).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: /Ouvrir les actions pour solde initial/i,
    }),
  ).toHaveCount(0);
  await expect(
    operationsPanel
      .locator('table')
      .getByText('Position archivée', { exact: true })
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
      .getByText('Position archivée', { exact: true })
      .first(),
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

  await page.getByRole('button', { name: 'Modifier le compte' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le compte' });
  await expect(
    dialog.getByRole('combobox', { name: 'Type de compte' }),
  ).toBeDisabled();
  await expect(
    dialog.getByText(
      'Type verrouillé après ajout de positions, opérations ou valorisations.',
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
    description: 'Solde initial position',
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
    description: 'Solde initial position',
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
  await expect(page.getByText(/Valeur nette estim/).first()).toBeVisible();
  await expect(page.getByText(/1.?162,80/)).toBeVisible();

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText(/Valeur nette estim/).first()).toBeVisible();
  await expect(page.getByText(/5.?814,00/)).toBeVisible();

  await page.goto(getAccountRoute(perAccount.id));
  await expect(page.getByText(/Valeur nette estim/).first()).toBeVisible();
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
  await expect(page.getByText(/Valeur nette estim/).first()).toBeVisible();
  await expect(page.getByText(/1.?137,20/)).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(page.getByText(/PEL\/CEL imposable/i)).toBeVisible();

  await page.goto(getAccountRoute(youngerPelAccount.id));
  await expect(page.getByText(/Valeur nette estim/).first()).toBeVisible();
  await expect(page.getByText(/1.?162,80/)).toBeVisible();
  await expect(
    page.getByText('Non estimable', { exact: true }),
  ).not.toBeVisible();

  await page.goto(getAccountRoute(post2018CelAccount.id));
  await expect(page.getByText(/Valeur nette estim/).first()).toBeVisible();
  await expect(page.getByText(/1.?137,20/)).toBeVisible();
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
  await expect(page.getByText(/1.?679,36/)).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(page.getByText(/PEE/i).first()).toBeVisible();
  await expect(page.getByText(/date de disponibilité future/i)).toBeVisible();
  await expect(
    page.getByText(/Versements d’épargne salariale issus/i),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto(getAccountRoute(percoAccount.id));
  await expect(page.getByText('Non estimable', { exact: true })).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page
      .getByLabel('Fiscalité PERCO / PERECO')
      .getByText(/Non estimable : la sortie en rente/i),
  ).toBeVisible();
  await page.keyboard.press('Escape');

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
  await expect(page.getByText(/Valeur nette estim/).first()).toBeVisible();
  await page
    .getByRole('button', { name: /Voir le d.*tail fiscal/ })
    .first()
    .click();
  await expect(page.getByText(/Donn.es . compl.ter/i)).toBeVisible();
  await expect(
    page.getByText(/date de disponibilit. des versements/i),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Modifier' }).first(),
  ).toHaveAttribute('href', '#tax-history');
  await page.keyboard.press('Escape');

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

  await expect(page.getByText(/1.?137,20/)).toBeVisible();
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
  await expect(page.getByRole('link', { name: 'Modifier' })).toHaveAttribute(
    'href',
    '/settings',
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
  await expect(page.getByText(/1.?137,20/)).toBeVisible();

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxMarginalIncomeRate: 'RATE_30',
  });

  await reloadCurrentPage(page);
  await expect(page.getByText(/837,20/)).toBeVisible();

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
  await expect(page.getByText(/12.?735,00/)).toBeVisible();
  await expect(page.getByText(/7.?735,00/)).toBeVisible();

  await updateProfileTaxSettings({
    profileId: user.profileId,
    taxHouseholdStatus: 'COUPLE',
  });
  await page.goto(APP_ROUTES.settings);
  await expect(page.getByLabel('Foyer fiscal')).toContainText(
    'Couple marié ou pacsé',
  );

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText(/13.?080,00/)).toBeVisible();
  await expect(page.getByText(/8.?080,00/)).toBeVisible();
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
  await expect(page.getByText('343,00 €')).toHaveCount(2);

  await page.goto(APP_ROUTES.settings);
  await page.getByLabel('Montant').fill('100,00');
  await page.getByLabel('Année').fill('2024');
  await page.getByRole('button', { name: 'Ajouter une année' }).click();
  await page.getByLabel('Montant').nth(1).fill('200,00');
  await page.getByLabel('Année').nth(1).fill('2025');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByLabel('Montant').first()).toBeEnabled({
    timeout: 30_000,
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await expect(page.getByText('437,20 €')).toHaveCount(2);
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
  await expect(page.getByText('343,00 €')).toHaveCount(2);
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
  await expect(page.getByText(/10.?423,40/)).toBeVisible();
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
  await expect(page.getByText(/987,20/)).toBeVisible();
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
  await expect(page.getByText(/Fiabilit. : moyenne/i)).toBeVisible();

  await page.goto(getAccountRoute(brokerageAccount.id));
  await expect(page.getByText(/Valeur nette estim/i).first()).toBeVisible();
  await page
    .getByRole('button', { name: /Voir le d.*tail fiscal/i })
    .first()
    .click();
  await expect(
    page.getByText(/Sc.nario\s*:\s*retrait total aujourd.hui/i),
  ).toBeVisible();
  await expect(
    page.getByText(/prix de revient complet dans l.historique fiscal/i),
  ).toBeVisible();
  await expect(page.getByText(/Statut : partiel/i)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Modifier' })).toHaveAttribute(
    'href',
    '#tax-history',
  );

  await page.goto(getAccountRoute(cryptoAccount.id));
  await expect(page.getByText(/1.?343,00/)).toBeVisible();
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
    partialAccountsDrawer.getByText(/Valeur des positions retenue/i),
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
      .getByText(/Valeur retenue des positions et supports|Valeur retenue/i)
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
  await expect(page.getByText('1 317,88 €')).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/Complétude des données fiscales/i),
  ).toContainText('partielle');
  await expect(
    page.getByText(/Prix de revient issu de l.historique fiscal disponible/i),
  ).toBeVisible();
  await expect(
    page.getByText(/moins-values reportables renseignées dans le profil/i),
  ).toBeVisible();
  await expect(
    page.getByText(/Moins-values mobilières reportables 2025/i),
  ).toBeVisible();

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await expect(page.getByText('17 584,10 €')).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(page.getByText('Abattement couple')).toBeVisible();

  await page.goto(getAccountRoute(cryptoAccount.id));
  await expect(page.getByText('1 349,28 €')).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/historique complet des cessions crypto/i),
  ).toBeHidden();
  await expect(page.getByText(/fiscalité crypto réelle/i)).toBeVisible();
});

test('crypto fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-e2e@example.com',
    name: 'Crypto Tax Import E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const cryptoPosition = await seedPortfolioPosition({
    accountId: cryptoAccount.id,
    label: 'Bitcoin import fiscal',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.crypto,
  });

  await seedPortfolioValuationSnapshot({
    positionId: cryptoPosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(getAccountRoute(cryptoAccount.id));

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal crypto',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'crypto-e2e.csv');
  await expect(page.getByText('À quoi sert cet import ?')).toBeVisible();
  await expect(
    page.getByText(/Ce n.est pas un import de valorisations/i),
  ).toBeVisible();
  await expect(
    page.getByText(/aucune donnée fiscale n.est appliquée/i),
  ).toBeVisible();
  await expect(page.getByText('Format attendu et exemple')).toBeVisible();
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;achat;1000,00;20,00;Acquisition BTC',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(
    page.getByRole('cell', { name: '1000.00' }).first(),
  ).toBeVisible();
  await expect(page.getByRole('cell', { name: '20.00' })).toBeVisible();
  await expect(page.getByText('prête', { exact: true }).first()).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-e2e\.csv/)).toContainText('appliqué');
  await expect(
    page.getByText('appliquée', { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText(/1.?349,28/)).toBeVisible();
});

test('crypto fiscal import reviews disposal fiscal inputs', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-disposal-review-e2e@example.com',
    name: 'Crypto Tax Import Disposal Review E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import cession E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-cession-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;amount;fees;global acquisition cost;portfolio value before disposal;notes',
        '2026-05-12;Cash-out;900,00;6,00;5800,00;7600,00;Cash-out partiel',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-cession-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('columnheader', { name: 'Données fiscales' }),
  ).toBeVisible();
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Prix total d'acquisition : 5800.00 · Valeur avant cession : 7600.00",
    ),
  ).toBeVisible();
});

test('crypto fiscal import warns when disposal global portfolio values are missing', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-incomplete-disposal-e2e@example.com',
    name: 'Crypto Tax Import Incomplete Disposal E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import cession incomplète E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-cession-incomplete-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;cession;900,00;6,00;Cash-out sans assiette globale',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(
    page.getByText(/crypto-cession-incomplete-e2e\.csv/),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Données crypto incomplètes : indiquez le prix total d’acquisition et la valeur du portefeuille avant cession/i,
    ),
  ).toBeVisible();
});

test('crypto fiscal import rejects incoherent disposal rows', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-incoherent-disposal-e2e@example.com',
    name: 'Crypto Tax Import Incoherent Disposal E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import cession incohérente E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-cession-invalid-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;prix total acquisition portefeuille;valeur portefeuille avant cession;note',
        '2026-05-12;cession;100,00;120,00;5800,00;7600,00;Frais incohérents',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-cession-invalid-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/les frais ne peuvent pas dépasser le montant de cession/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('crypto fiscal import rejects zero amounts and market data during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-zero-values-e2e@example.com',
    name: 'Crypto Tax Import Zero Values E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais;quantité;prix unitaire;note',
        '2026-05-12;achat;0,00;0,00;0,025;40000,00;Montant nul',
        '2026-05-13;achat;1000,00;0,00;0;40000,00;Quantité nulle',
        '2026-05-14;achat;1000,00;0,00;0,025;0;Prix nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-valeurs-nulles-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/date, type ou montant non reconnu/i),
  ).toBeVisible();
  await expect(
    page.getByText(/quantit. ou prix unitaire non reconnu/i).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('crypto fiscal import rejects duplicate rows after a first apply', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-duplicate-e2e@example.com',
    name: 'Crypto Tax Import Duplicate E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal doublon E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const csvText = [
    'date;type;montant;frais;note',
    '2026-05-12;achat;1000,00;20,00;Acquisition BTC',
  ].join('\n');

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-first-e2e.csv');
  await page.getByLabel(/CSV crypto/).fill(csvText);
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);
  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await fillTaxImportFileName(page, 'crypto-duplicate-e2e.csv');
  await page.getByLabel(/CSV crypto/).fill(csvText);
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-duplicate-e2e\.csv/)).toContainText(
    'à appliquer',
  );
  await expect(page.getByText(/Donnée fiscale déjà présente/i)).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-e2e@example.com',
    name: 'Brokerage Tax Import E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const brokeragePosition = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'ETF World',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });

  await seedPortfolioValuationSnapshot({
    positionId: brokeragePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1200.00',
  });

  await page.goto(getAccountRoute(brokerageAccount.id));

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal CTO',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'cto-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;position;montant;prix de revient;frais;quantité;prix unitaire;note',
        '2026-05-12;achat;ETF World;1000,00;980,00;12,50;10;100,00;ETF World',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText('1000.00')).toBeVisible();
  await expect(page.getByText('12.50')).toBeVisible();
  await expect(page.getByText(/Quantit. : 10/)).toBeVisible();
  await expect(page.getByText(/Prix unitaire : 100.00/)).toBeVisible();
  await expect(page.getByText('prête', { exact: true }).first()).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-e2e\.csv/)).toContainText('appliqué');
  await expect(page.getByText('appliquée', { exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText(/1.?134,84/)).toBeVisible();
});

test('CTO fiscal import disposals reduce remaining cost basis', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-disposal-e2e@example.com',
    name: 'Brokerage Tax Import Disposal E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import cession E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });
  const brokeragePosition = await seedPortfolioPosition({
    accountId: brokerageAccount.id,
    label: 'ETF World',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.etf,
  });

  await seedPortfolioValuationSnapshot({
    positionId: brokeragePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '900.00',
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-cession-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;position;montant;prix de revient;frais;note',
        '2024-01-01;achat;ETF World;1000,00;1000,00;20,00;Achat initial',
        '2025-01-01;vente;ETF World;480,00;400,00;10,00;Vente partielle',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-cession-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(page.getByText('400.00')).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-cession-e2e\.csv/)).toContainText(
    'appliqué',
  );
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(page.getByText(/812,08/)).toBeVisible();
});

test('CTO fiscal import flags unknown position labels during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-position-e2e@example.com',
    name: 'Brokerage Tax Import Position E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import position inconnue E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-position-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;position;montant;prix de revient;frais;note',
        '2026-05-12;achat;ETF Inconnu;1000,00;980,00;12,50;ETF',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-position-e2e\.csv/)).toBeVisible();
  await expect(page.getByText('ETF Inconnu')).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(page.getByText(/Position introuvable/i)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import rejects disposals without cost basis during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-missing-cost-basis-e2e@example.com',
    name: 'Brokerage Tax Import Missing Cost Basis E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import cession sans PRU E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-cession-sans-pru-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;montant;frais;note',
        '2026-05-12;vente;1000,00;12,50;Vente sans PRU',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-cession-sans-pru-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('cell', { exact: true, name: 'Cession' }),
  ).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/renseignez le prix de revient c.d. pour appliquer/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import rejects zero amounts and market data during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-zero-values-e2e@example.com',
    name: 'Brokerage Tax Import Zero Values E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;montant;prix de revient;frais;quantité;prix unitaire;note',
        '2026-05-12;achat;0,00;0,00;0,00;10;100,00;Montant nul',
        '2026-05-13;achat;1000,00;980,00;0,00;0;100,00;Quantité nulle',
        '2026-05-14;achat;1000,00;980,00;0,00;10;0;Prix nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-valeurs-nulles-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/date, type ou montant non reconnu/i),
  ).toBeVisible();
  await expect(
    page.getByText(/quantit. ou prix unitaire non reconnu/i).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('CTO fiscal import rejects zero cost basis during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'brokerage-tax-import-zero-cost-basis-e2e@example.com',
    name: 'Brokerage Tax Import Zero Cost Basis E2E',
  });
  const brokerageAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'CTO import PRU nul E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.brokerage,
    institution: 'Interactive Brokers',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(brokerageAccount.id));
  await fillTaxImportFileName(page, 'cto-pru-nul-e2e.csv');
  await page
    .getByLabel(/CSV CTO/)
    .fill(
      [
        'date;type;montant;prix de revient;frais;note',
        '2026-05-12;vente;1000,00;0,00;12,50;PRU cédé nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/cto-pru-nul-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/prix de revient non reconnu ou nul/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('assurance-vie fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'life-insurance-tax-import-e2e@example.com',
    name: 'Life Insurance Tax Import E2E',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2017-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal assurance-vie',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'assurance-vie-e2e.csv');
  await page
    .getByLabel(/CSV assurance-vie/)
    .fill(
      [
        'date;type;montant;support;note',
        '2026-05-12;produit taxable;800,00;unités de compte;Gain UC',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    page.getByRole('cell', { name: 'Produit taxable' }),
  ).toBeVisible();
  await expect(page.getByText('800.00')).toBeVisible();
  await expect(page.getByText('prête', { exact: true })).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-e2e\.csv/)).toContainText(
    'appliqué',
  );
  await expect(page.getByText('appliquée', { exact: true })).toBeVisible();
  await expect(page.getByText('Produit taxable').last()).toBeVisible();
});

test('assurance-vie fiscal import preserves historical product regimes for estimates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'life-insurance-historical-import-e2e@example.com',
    name: 'Life Insurance Historical Import E2E',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie import historique E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2014-01-01T00:00:00.000Z'),
  });
  const lifeInsurancePosition = await seedPortfolioPosition({
    accountId: lifeInsuranceAccount.id,
    label: 'Fonds euros import historique',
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

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await fillTaxImportFileName(page, 'assurance-vie-historique.csv');
  await page
    .getByLabel(/CSV assurance-vie/)
    .fill(
      [
        'date;type;montant;support;note',
        '2016-01-02;prime avant 2017;7000,00;fonds euros;Versement ancien',
        '2026-02-01;produit avant 2017;3100,00;fonds euros;Gain ancien',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-historique\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Prime' })).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Produit taxable' }),
  ).toBeVisible();
  await expect(
    page.getByText(/Régime : assurance-vie avant 27\/09\/2017/i),
  ).toHaveCount(2);

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/assurance-vie-historique\.csv/)).toContainText(
    'appliqué',
  );
  await expect(page.getByText(/10.?423,40/)).toBeVisible();
  await openFirstAccountFiscalDetails(page);
  await expect(
    page.getByText(/L’estimation utilise l’historique fiscal disponible/i),
  ).toBeVisible();
  await expect(page.getByText('Primes avant 27/09/2017')).toBeVisible();
  await expect(page.getByText('Produits taxables retenus')).toBeVisible();
  await expect(page.getByText('3 100,00 €').first()).toBeVisible();
});

test('assurance-vie fiscal import rejects zero amounts during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'life-insurance-tax-import-zero-values-e2e@example.com',
    name: 'Life Insurance Tax Import Zero Values E2E',
  });
  const lifeInsuranceAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Assurance-vie import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
    institution: 'Linxea',
    openedAt: new Date('2017-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(lifeInsuranceAccount.id));
  await fillTaxImportFileName(page, 'assurance-vie-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV assurance-vie/)
    .fill(
      [
        'date;type;montant;support;note',
        '2026-05-12;produit taxable;0,00;unités de compte;Montant nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(
    page.getByText(/assurance-vie-valeurs-nulles-e2e\.csv/),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/date, type ou montant non reconnu/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('employee savings fiscal import can be staged, reviewed and applied from an account', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-tax-import-e2e@example.com',
    name: 'Employee Savings Tax Import E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE import fiscal E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2019-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });
  const peePosition = await seedPortfolioPosition({
    accountId: peeAccount.id,
    label: 'FCPE import fiscal',
    assetType: PORTFOLIO_POSITION_ASSET_TYPES.fund,
  });

  await seedPortfolioValuationSnapshot({
    positionId: peePosition.id,
    valuedAt: new Date('2026-02-01T00:00:00.000Z'),
    value: '1500.00',
  });

  await page.goto(getAccountRoute(peeAccount.id));

  await expect(
    page.getByRole('heading', {
      name: 'Importer un historique fiscal épargne salariale',
    }),
  ).toBeVisible();
  await fillTaxImportFileName(page, 'pee-e2e.csv');
  await page
    .getByLabel(/CSV épargne salariale/)
    .fill(
      [
        'date;type;position;montant;date de disponibilité;note',
        '2026-01-10;participation;FCPE import fiscal;1200,00;2031-01-10;Participation bloquée',
        '2026-12-31;produit;FCPE import fiscal;180,00;;Gain latent',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('cell', { name: 'Versement' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Produit' })).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'FCPE import fiscal' }).first(),
  ).toBeVisible();
  await expect(page.getByText(/Disponible le : 2031-01-10/i)).toBeVisible();
  await expect(
    page.getByText(/Régime : épargne salariale bloquée/i),
  ).toBeVisible();
  await expect(page.getByText('prête', { exact: true }).first()).toBeVisible();

  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-e2e\.csv/)).toContainText('appliqué');
  await expect(
    page.getByText('appliquée', { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Versement' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Produit' })).toBeVisible();
});

test('employee savings fiscal import rejects payments without availability dates', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-tax-import-invalid-e2e@example.com',
    name: 'Employee Savings Tax Import Invalid E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE import fiscal invalide E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2019-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });

  await page.goto(getAccountRoute(peeAccount.id));
  await fillTaxImportFileName(page, 'pee-invalid-e2e.csv');
  await page
    .getByLabel(/CSV épargne salariale/)
    .fill(
      [
        'date;type;montant;date de disponibilité;note',
        '2026-01-10;versement;1200,00;;Disponibilité absente',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-invalid-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(page.getByText(/date de disponibilit. requise/i)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('employee savings fiscal import rejects zero amounts during review', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'employee-savings-tax-import-zero-values-e2e@example.com',
    name: 'Employee Savings Tax Import Zero Values E2E',
  });
  const peeAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'PEE import valeurs nulles E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.pee,
    institution: 'Epsor',
    openedAt: new Date('2019-01-01T00:00:00.000Z'),
    taxExitMode: PORTFOLIO_TAX_EXIT_MODES.standardUnlocking,
  });

  await page.goto(getAccountRoute(peeAccount.id));
  await fillTaxImportFileName(page, 'pee-valeurs-nulles-e2e.csv');
  await page
    .getByLabel(/CSV épargne salariale/)
    .fill(
      [
        'date;type;montant;date de disponibilité;note',
        '2026-01-10;versement;0,00;2031-01-10;Montant nul',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/pee-valeurs-nulles-e2e\.csv/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/date, type ou montant non reconnu/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();
});

test('crypto fiscal import with invalid rows can be reviewed and ignored', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-invalid-e2e@example.com',
    name: 'Crypto Tax Import Invalid E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal invalide E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-invalid-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      ['date;type;montant;frais', 'bad-date;cession;5000,00;12,50'].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-invalid-e2e\.csv/)).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByText(/Corrigez ou retirez les lignes en erreur/i),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();

  await page.getByRole('button', { exact: true, name: 'Ignorer' }).click();
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-invalid-e2e\.csv/)).toContainText(
    'ignoré',
  );
  await expect(page.getByText('ignorée', { exact: true })).toBeVisible();
});

test('crypto fiscal import can ignore one invalid row and apply remaining ready rows', async ({
  context,
  page,
}) => {
  const { user } = await signInWithSeededSession(context, {
    email: 'crypto-tax-import-mixed-e2e@example.com',
    name: 'Crypto Tax Import Mixed E2E',
  });
  const cryptoAccount = await seedPortfolioAccount({
    profileId: user.profileId,
    name: 'Crypto import fiscal mixte E2E',
    kind: PORTFOLIO_ACCOUNT_KINDS.crypto,
    institution: 'Ledger',
    openedAt: new Date('2022-01-01T00:00:00.000Z'),
  });

  await page.goto(getAccountRoute(cryptoAccount.id));
  await fillTaxImportFileName(page, 'crypto-mixed-e2e.csv');
  await page
    .getByLabel(/CSV crypto/)
    .fill(
      [
        'date;type;montant;frais',
        '2026-05-12;achat;1000,00;12,50',
        'bad-date;cession;5000,00;12,50',
      ].join('\n'),
    );
  await prepareTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-mixed-e2e\.csv/)).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
  await expect(page.getByText('en erreur').first()).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Appliquer' }),
  ).not.toBeVisible();

  await page
    .getByRole('row')
    .filter({ has: page.getByText('en erreur') })
    .getByRole('button', { name: 'Ignorer la ligne' })
    .click();
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText('ignorée', { exact: true })).toBeVisible();
  await applyPendingTaxImport(page);
  await page.waitForTimeout(1000);
  await reloadAndOpenTaxImportPanel(page);

  await expect(page.getByText(/crypto-mixed-e2e\.csv/)).toContainText(
    'appliqué',
  );
  await expect(page.getByText('appliquée', { exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Acquisition' })).toBeVisible();
});
