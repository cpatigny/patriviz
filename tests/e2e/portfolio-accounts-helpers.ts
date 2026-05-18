import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
} from '../../lib/constants/portfolio';
import type { UserRole } from '../../lib/types/auth';
import type { PortfolioAccountKind } from '../../lib/types/portfolio';

export {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
} from '../../lib/constants/portfolio';
export { APP_ROUTES, getAccountRoute } from '../../lib/constants/routes';
export {
  seedPortfolioAccount,
  seedPortfolioPosition,
  seedPortfolioTaxLot,
  seedPortfolioTransaction,
  seedPortfolioValuationSnapshot,
  seedUser,
  updatePortfolioAccountTaxAssumptions,
  updateProfileTaxHouseholdStatus,
  updateProfileTaxSettings,
  testBaseUrl,
} from '../support/test-auth-db';

import {
  applyPortfolioTaxImportBatchFixture,
  resetTestAuthState,
  seedAuthenticatedSession,
  stagePortfolioTaxImportCsvFixture,
  sessionCookieName,
  testBaseUrl,
} from '../support/test-auth-db';

let pendingTaxImportFileName = '';
let pendingTaxImportBatchId = '';

test.beforeEach(async () => {
  pendingTaxImportBatchId = '';
  pendingTaxImportFileName = '';
  await resetTestAuthState();
});

export async function signInWithSeededSession(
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

export async function openAccountDetailTab(
  page: Page,
  tabName: 'Opérations' | 'Positions' | 'Valorisations',
) {
  if (tabName === 'Positions') {
    await page.locator('[data-account-detail-tab="positions"]').click();
    return;
  }

  await page.getByRole('tab', { name: new RegExp(`^${tabName}`) }).click();
}

export function dashboardKpiDetailsCard(page: Page) {
  return page.locator('[data-slot="card"]').filter({
    has: page.getByText(/D.tails des indicateurs/),
  });
}

export async function openDashboardTaxDetails(page: Page) {
  const trigger = dashboardKpiDetailsCard(page)
    .getByRole('button', {
      name: /D.tail fiscal|M.thode fiscale|Voir pourquoi/i,
    })
    .first();

  await trigger.click();
}

export async function fillTaxImportFileName(page: Page, fileName: string) {
  const fileNameInput = page.getByLabel('Nom du fichier');

  if (!(await fileNameInput.isVisible())) {
    await page.getByRole('button', { name: /Importer un fichier/i }).click();
  }

  await expect(fileNameInput).toBeVisible();
  await fileNameInput.fill(fileName);
  pendingTaxImportFileName = fileName;
}

export async function prepareTaxImport(page: Page) {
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

export async function applyPendingTaxImport(page: Page) {
  if (!pendingTaxImportBatchId) {
    throw new Error('No pending tax import batch to apply');
  }

  await applyPortfolioTaxImportBatchFixture(pendingTaxImportBatchId);
  await reloadAndOpenTaxImportPanel(page);
}

export async function reloadCurrentPage(page: Page) {
  const currentUrl = new URL(page.url());
  currentUrl.searchParams.set('e2eRefresh', Date.now().toString());
  await page.goto(currentUrl.toString());
}

export async function reloadAndOpenTaxImportPanel(page: Page) {
  await reloadCurrentPage(page);
  await openTaxImportPanel(page);
}

export async function openTaxImportPanel(page: Page) {
  const importTrigger = page
    .getByRole('button', { name: /Importer un fichier/i })
    .first();

  await expect(importTrigger).toBeVisible({ timeout: 5_000 });
  await importTrigger.click();

  await expect(page.getByLabel('Nom du fichier')).toBeVisible({
    timeout: 5_000,
  });
}

export async function openFirstAccountFiscalDetails(page: Page) {
  await page
    .getByRole('button', { name: /Voir le d.*tail fiscal/i })
    .first()
    .click();
}

export function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function selectAccountOpeningDate(page: Page) {
  await page.getByLabel("Date d'ouverture").click();
  await page.getByLabel(/Choisir l.ann/).selectOption('2021');
  await page.getByLabel('Choisir le mois').selectOption('3');
  await page.getByRole('button', { name: 'lundi 12 avril 2021' }).click();
}

export async function openCurrentWealthNonEstimableDetails(page: Page) {
  await openDashboardTaxDetails(page);

  if (!(await page.getByText('Comptes non estimables').isVisible())) {
    await openDashboardTaxDetails(page);
  }

  await expect(page.getByText('Comptes non estimables')).toBeVisible();
}

export type AccountTypeCreationScenario = {
  kind: PortfolioAccountKind;
  label: string;
  name: string;
};

export const accountTypeCreationScenarios: AccountTypeCreationScenario[] = [
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.pea,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.pea],
    name: 'PEA E2E',
  },
  {
    kind: PORTFOLIO_ACCOUNT_KINDS.peaPme,
    label: PORTFOLIO_ACCOUNT_KIND_LABELS[PORTFOLIO_ACCOUNT_KINDS.peaPme],
    name: 'PEA-PME E2E',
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

export type AccountPositionCompatibilityScenario = {
  accountKind: PortfolioAccountKind;
  accountName: string;
  allowedPositionTypes: string[];
  defaultPositionType: string;
  forbiddenPositionTypes: string[];
};

export const amountWrapperAllowedPositionTypes = [
  'Fonds euros',
  'Fonds / autre',
  'OPCVM',
  'SICAV',
  'FCP',
  'ETF',
  'SCPI',
  'Autre',
];

export const amountWrapperForbiddenPositionTypes = [
  'Action',
  'Obligation',
  'Crypto',
  'Liquidités',
];

export const accountPositionCompatibilityScenarios: AccountPositionCompatibilityScenario[] =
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

export const singleBalanceAccountScenarios = [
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

export function getPositionCreationCopyForAccountKind(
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
