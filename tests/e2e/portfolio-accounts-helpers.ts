import type { Locator, Page } from '@playwright/test';

import {
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
} from '../../lib/constants/portfolio';
import type { PortfolioAccountKind } from '../../lib/types/portfolio';
export { openAccountDetailTab } from './account-detail-helpers';
export { signInWithSeededSession } from './auth-helpers';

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
  seedActiveBillingSubscription,
  seedCheckoutLegalAcceptance,
  seedUser,
  replaceProfileTaxCapitalLossCarryforwards,
  updatePortfolioAccountTaxAssumptions,
  updateProfileTaxHouseholdStatus,
  updateProfileTaxSettings,
  testBaseUrl,
} from '../support/test-auth-db';

import { resetTestAuthState } from '../support/test-auth-db';

/**
 * Resets database state and route-local pending import helpers for portfolio
 * E2E specs.
 */
export async function resetPortfolioAccountsE2EState() {
  await resetTestAuthState();
}

export async function selectAccountOpeningDate(page: Page) {
  await page.getByLabel("Date d'ouverture").click();
  await page.getByLabel(/Choisir l.ann/).selectOption('2021');
  await page.getByLabel('Choisir le mois').selectOption('3');
  await page.getByRole('button', { name: 'lundi 12 avril 2021' }).click();
}

/**
 * Fills the required term-deposit contract fields in the account form.
 *
 * @param dialog - Account creation or edition dialog.
 */
export async function fillRequiredTermDepositContractFields(dialog: Locator) {
  await dialog.locator('input[name="termDepositPrincipalAmount"]').fill('5000');
  await dialog.locator('input[name="termDepositAnnualGrossRate"]').fill('3,25');
  await dialog
    .locator('input[name="termDepositMaturityDate"]')
    .evaluate((input) => {
      const dateInput = input as HTMLInputElement;

      dateInput.value = '2028-04-12';
      dateInput.dispatchEvent(new Event('input', { bubbles: true }));
      dateInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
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

export const employeeSavingsAllowedPositionTypes = [
  'FCPE / fonds d’épargne salariale',
  'OPCVM',
  'SICAV',
  'FCP',
  'ETF',
  'SCPI',
  'Autre',
  'Fonds euros',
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
      allowedPositionTypes: employeeSavingsAllowedPositionTypes,
      defaultPositionType: 'FCPE / fonds d’épargne salariale',
      forbiddenPositionTypes: amountWrapperForbiddenPositionTypes,
    },
    {
      accountKind: PORTFOLIO_ACCOUNT_KINDS.perco,
      accountName: 'PERCO compatibilité',
      allowedPositionTypes: employeeSavingsAllowedPositionTypes,
      defaultPositionType: 'FCPE / fonds d’épargne salariale',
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
  if (accountKind === PORTFOLIO_ACCOUNT_KINDS.crypto) {
    return {
      dialogName: 'Ajouter un actif',
      triggerName: 'Ajouter un actif',
      typeFieldName: null,
    };
  }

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
    dialogName: 'Ajouter un support',
    triggerName: 'Ajouter un support',
    typeFieldName: 'Type de support',
  };
}
