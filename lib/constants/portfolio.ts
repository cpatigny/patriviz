/**
 * @fileoverview Shared portfolio account, position, and transaction
 * identifiers and labels.
 */

import { PORTFOLIO_SAFETY_CAPS } from '@/lib/billing/portfolio-safety-caps';

export const PORTFOLIO_ACCOUNT_KINDS = {
  pea: 'PEA',
  peaPme: 'PEA_PME',
  lifeInsurance: 'LIFE_INSURANCE',
  brokerage: 'BROKERAGE',
  crypto: 'CRYPTO',
  per: 'PER',
  pee: 'PEE',
  perco: 'PERCO',
  livretA: 'LIVRET_A',
  ldds: 'LDDS',
  lep: 'LEP',
  pel: 'PEL',
  cel: 'CEL',
  termDeposit: 'TERM_DEPOSIT',
  bankSavingsOther: 'BANK_SAVINGS_OTHER',
} as const;

export const PORTFOLIO_ACCOUNT_KIND_LABELS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: 'PEA',
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: 'PEA-PME',
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: 'Assurance-vie',
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: 'CTO',
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: 'Crypto',
  [PORTFOLIO_ACCOUNT_KINDS.per]: 'PER',
  [PORTFOLIO_ACCOUNT_KINDS.pee]: 'PEE',
  [PORTFOLIO_ACCOUNT_KINDS.perco]: 'PERCO / PERECO',
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: 'Livret A',
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: 'LDDS',
  [PORTFOLIO_ACCOUNT_KINDS.lep]: 'LEP',
  [PORTFOLIO_ACCOUNT_KINDS.pel]: 'PEL',
  [PORTFOLIO_ACCOUNT_KINDS.cel]: 'CEL',
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: 'Compte à terme',
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: 'Autre épargne bancaire',
} as const;

export const PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES = {
  atMaturity: 'AT_MATURITY',
  annual: 'ANNUAL',
  monthly: 'MONTHLY',
  other: 'OTHER',
} as const;

export const PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCY_LABELS = {
  [PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES.atMaturity]:
    'À l’échéance',
  [PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES.annual]: 'Chaque année',
  [PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES.monthly]: 'Chaque mois',
  [PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES.other]: 'Autre',
} as const;

export const PORTFOLIO_TAX_EXIT_MODES = {
  capital: 'CAPITAL',
  annuity: 'ANNUITY',
  standardUnlocking: 'STANDARD_UNLOCKING',
  earlyRelease: 'EARLY_RELEASE',
} as const;

export const PORTFOLIO_TAX_EXIT_MODE_LABELS = {
  [PORTFOLIO_TAX_EXIT_MODES.capital]: 'Sortie en capital',
  [PORTFOLIO_TAX_EXIT_MODES.annuity]: 'Sortie en rente',
  [PORTFOLIO_TAX_EXIT_MODES.standardUnlocking]: 'Déblocage standard',
  [PORTFOLIO_TAX_EXIT_MODES.earlyRelease]: 'Déblocage anticipé',
} as const;

export const PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES = {
  deducted: 'DEDUCTED',
  notDeducted: 'NOT_DEDUCTED',
  mixedOrUnknown: 'MIXED_OR_UNKNOWN',
} as const;

export const PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITY_LABELS = {
  [PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.deducted]:
    'Versements déduits du revenu imposable',
  [PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.notDeducted]:
    'Versements non déduits',
  [PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES.mixedOrUnknown]:
    'Versements mixtes ou inconnus',
} as const;

export const PORTFOLIO_PER_ANNUITY_TYPES = {
  lifeAnnuity: 'LIFE_ANNUITY',
} as const;

export const PORTFOLIO_PER_ANNUITY_TYPE_LABELS = {
  [PORTFOLIO_PER_ANNUITY_TYPES.lifeAnnuity]: 'Rente viagère',
} as const;

export const PORTFOLIO_TAX_LOT_KINDS = {
  cashContribution: 'CASH_CONTRIBUTION',
  cashWithdrawal: 'CASH_WITHDRAWAL',
  securityAcquisition: 'SECURITY_ACQUISITION',
  securityDisposal: 'SECURITY_DISPOSAL',
  cryptoAcquisition: 'CRYPTO_ACQUISITION',
  cryptoDisposal: 'CRYPTO_DISPOSAL',
  cryptoConversion: 'CRYPTO_CONVERSION',
  lifeInsurancePre2017Premium: 'LIFE_INSURANCE_PRE_2017_PREMIUM',
  lifeInsurancePost2017Premium: 'LIFE_INSURANCE_POST_2017_PREMIUM',
  lifeInsuranceProduct: 'LIFE_INSURANCE_PRODUCT',
  lifeInsuranceSocialContributionsPaid:
    'LIFE_INSURANCE_SOCIAL_CONTRIBUTIONS_PAID',
  perDeductedPayment: 'PER_DEDUCTED_PAYMENT',
  perNonDeductedPayment: 'PER_NON_DEDUCTED_PAYMENT',
  perEmployerPayment: 'PER_EMPLOYER_PAYMENT',
  employeeSavingsPayment: 'EMPLOYEE_SAVINGS_PAYMENT',
  employeeSavingsProduct: 'EMPLOYEE_SAVINGS_PRODUCT',
  transferIn: 'TRANSFER_IN',
  transferOut: 'TRANSFER_OUT',
} as const;

export const PORTFOLIO_TAX_LOT_PRODUCT_TYPES = {
  cash: 'CASH',
  security: 'SECURITY',
  cryptoAsset: 'CRYPTO_ASSET',
  euroFund: 'EURO_FUND',
  unitLinked: 'UNIT_LINKED',
  fund: 'FUND',
  employeeSavingsUnit: 'EMPLOYEE_SAVINGS_UNIT',
  retirementCompartment: 'RETIREMENT_COMPARTMENT',
  other: 'OTHER',
} as const;

export const PORTFOLIO_TAX_LOT_REGIMES = {
  unknown: 'UNKNOWN',
  exempt: 'EXEMPT',
  pfu: 'PFU',
  capitalGains: 'CAPITAL_GAINS',
  socialContributionsOnly: 'SOCIAL_CONTRIBUTIONS_ONLY',
  lifeInsurancePre2017: 'LIFE_INSURANCE_PRE_2017',
  lifeInsurancePost2017: 'LIFE_INSURANCE_POST_2017',
  deductedContribution: 'DEDUCTED_CONTRIBUTION',
  nonDeductedContribution: 'NON_DEDUCTED_CONTRIBUTION',
  employeeSavingsLocked: 'EMPLOYEE_SAVINGS_LOCKED',
} as const;

export const PORTFOLIO_TAX_IMPORT_KINDS = {
  brokerageCsv: 'BROKERAGE_CSV',
  cryptoCsv: 'CRYPTO_CSV',
  employeeSavingsCsv: 'EMPLOYEE_SAVINGS_CSV',
  lifeInsuranceCsv: 'LIFE_INSURANCE_CSV',
} as const;

export const PORTFOLIO_TAX_IMPORT_STATUSES = {
  applied: 'APPLIED',
  failed: 'FAILED',
  rejected: 'REJECTED',
  staged: 'STAGED',
} as const;

export const PORTFOLIO_TAX_IMPORT_ROW_STATUSES = {
  applied: 'APPLIED',
  error: 'ERROR',
  ignored: 'IGNORED',
  pending: 'PENDING',
  ready: 'READY',
} as const;

export const PORTFOLIO_IMPORT_KINDS = {
  positionsCsv: 'POSITIONS_CSV',
  transactionsCsv: 'TRANSACTIONS_CSV',
  valuationsCsv: 'VALUATIONS_CSV',
} as const;

export const PORTFOLIO_IMPORT_KIND_LABELS = {
  [PORTFOLIO_IMPORT_KINDS.positionsCsv]: 'Import CSV supports',
  [PORTFOLIO_IMPORT_KINDS.transactionsCsv]: 'Import CSV opérations',
  [PORTFOLIO_IMPORT_KINDS.valuationsCsv]: 'Import CSV valorisations',
} as const;

export const PORTFOLIO_IMPORT_STATUSES = {
  applied: 'APPLIED',
  failed: 'FAILED',
  rejected: 'REJECTED',
  staged: 'STAGED',
} as const;

export const PORTFOLIO_IMPORT_ROW_STATUSES = {
  applied: 'APPLIED',
  error: 'ERROR',
  ignored: 'IGNORED',
  needsResolution: 'NEEDS_RESOLUTION',
  ready: 'READY',
} as const;

export const PORTFOLIO_IMPORT_ROW_STATUS_LABELS = {
  [PORTFOLIO_IMPORT_ROW_STATUSES.applied]: 'Appliquée',
  [PORTFOLIO_IMPORT_ROW_STATUSES.error]: 'Erreur',
  [PORTFOLIO_IMPORT_ROW_STATUSES.ignored]: 'Ignorée',
  [PORTFOLIO_IMPORT_ROW_STATUSES.needsResolution]: 'À résoudre',
  [PORTFOLIO_IMPORT_ROW_STATUSES.ready]: 'Prête',
} as const;

export const PORTFOLIO_ACCOUNT_KINDS_WITH_ARBITRAGE = [
  PORTFOLIO_ACCOUNT_KINDS.lifeInsurance,
  PORTFOLIO_ACCOUNT_KINDS.per,
  PORTFOLIO_ACCOUNT_KINDS.pee,
  PORTFOLIO_ACCOUNT_KINDS.perco,
] as const;

export const PORTFOLIO_ACCOUNT_CATEGORIES = {
  investment: 'INVESTMENT',
  employeeSavings: 'EMPLOYEE_SAVINGS',
  bankSavings: 'BANK_SAVINGS',
  crypto: 'CRYPTO',
} as const;

export const PORTFOLIO_ACCOUNT_CATEGORY_LABELS = {
  [PORTFOLIO_ACCOUNT_CATEGORIES.investment]: 'Investissement',
  [PORTFOLIO_ACCOUNT_CATEGORIES.employeeSavings]: 'Épargne salariale',
  [PORTFOLIO_ACCOUNT_CATEGORIES.bankSavings]: 'Épargne bancaire',
  [PORTFOLIO_ACCOUNT_CATEGORIES.crypto]: 'Crypto',
} as const;

export const PORTFOLIO_ACCOUNT_CATEGORY_DESCRIPTIONS = {
  [PORTFOLIO_ACCOUNT_CATEGORIES.investment]:
    'Enveloppes de placement et comptes-titres.',
  [PORTFOLIO_ACCOUNT_CATEGORIES.employeeSavings]:
    'Plans d’épargne salariale et retraite collective.',
  [PORTFOLIO_ACCOUNT_CATEGORIES.bankSavings]:
    'Livrets, plans bancaires et comptes à terme.',
  [PORTFOLIO_ACCOUNT_CATEGORIES.crypto]:
    'Plateformes, wallets et expositions crypto.',
} as const;

export const PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES = {
  securityQuantity: 'SECURITY_QUANTITY',
  amountOnly: 'AMOUNT_ONLY',
  scaledQuantity: 'SCALED_QUANTITY',
} as const;

export const PORTFOLIO_POSITION_ASSET_TYPES = {
  stock: 'STOCK',
  etf: 'ETF',
  fund: 'FUND',
  opcvm: 'OPCVM',
  sicav: 'SICAV',
  fcp: 'FCP',
  euroFund: 'EURO_FUND',
  scpi: 'SCPI',
  bond: 'BOND',
  crypto: 'CRYPTO',
  cash: 'CASH',
  other: 'OTHER',
} as const;

export const PORTFOLIO_POSITION_ASSET_TYPE_LABELS = {
  [PORTFOLIO_POSITION_ASSET_TYPES.stock]: 'Action',
  [PORTFOLIO_POSITION_ASSET_TYPES.etf]: 'ETF',
  [PORTFOLIO_POSITION_ASSET_TYPES.fund]: 'Fonds / autre',
  [PORTFOLIO_POSITION_ASSET_TYPES.opcvm]: 'OPCVM',
  [PORTFOLIO_POSITION_ASSET_TYPES.sicav]: 'SICAV',
  [PORTFOLIO_POSITION_ASSET_TYPES.fcp]: 'FCP',
  [PORTFOLIO_POSITION_ASSET_TYPES.euroFund]: 'Fonds euros',
  [PORTFOLIO_POSITION_ASSET_TYPES.scpi]: 'SCPI',
  [PORTFOLIO_POSITION_ASSET_TYPES.bond]: 'Obligation',
  [PORTFOLIO_POSITION_ASSET_TYPES.crypto]: 'Crypto',
  [PORTFOLIO_POSITION_ASSET_TYPES.cash]: 'Liquidités',
  [PORTFOLIO_POSITION_ASSET_TYPES.other]: 'Autre',
} as const;

export const PORTFOLIO_TRANSACTION_KINDS = {
  cashDeposit: 'CASH_DEPOSIT',
  cashWithdrawal: 'CASH_WITHDRAWAL',
  positionOpening: 'POSITION_OPENING',
  buy: 'BUY',
  sell: 'SELL',
  arbitrageIn: 'ARBITRAGE_IN',
  arbitrageOut: 'ARBITRAGE_OUT',
  dividend: 'DIVIDEND',
  fee: 'FEE',
} as const;

export const PORTFOLIO_CORPORATE_ACTION_KINDS = {
  reverseSplit: 'REVERSE_SPLIT',
  split: 'SPLIT',
} as const;

export const PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES = {
  calculated: 'CALCULATED',
  reported: 'REPORTED',
} as const;

export const PORTFOLIO_CORPORATE_ACTION_SOURCES = {
  import: 'IMPORT',
  manual: 'MANUAL',
} as const;

export const PORTFOLIO_CORPORATE_ACTION_KIND_LABELS = {
  [PORTFOLIO_CORPORATE_ACTION_KINDS.split]: 'Fractionnement',
  [PORTFOLIO_CORPORATE_ACTION_KINDS.reverseSplit]: 'Regroupement',
} as const;

export const PORTFOLIO_TRANSACTION_KIND_LABELS = {
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]: 'Versement',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]: 'Retrait',
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]: 'Position initiale',
  [PORTFOLIO_TRANSACTION_KINDS.buy]: 'Achat',
  [PORTFOLIO_TRANSACTION_KINDS.sell]: 'Vente',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageIn]: 'Arbitrage entrant',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageOut]: 'Arbitrage sortant',
  [PORTFOLIO_TRANSACTION_KINDS.dividend]: 'Dividende',
  [PORTFOLIO_TRANSACTION_KINDS.fee]: 'Frais',
} as const;

export const PORTFOLIO_TRANSACTION_KIND_DIRECTIONS = {
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]: 'credit',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]: 'debit',
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]: 'neutral',
  [PORTFOLIO_TRANSACTION_KINDS.buy]: 'debit',
  [PORTFOLIO_TRANSACTION_KINDS.sell]: 'credit',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageIn]: 'credit',
  [PORTFOLIO_TRANSACTION_KINDS.arbitrageOut]: 'debit',
  [PORTFOLIO_TRANSACTION_KINDS.dividend]: 'credit',
  [PORTFOLIO_TRANSACTION_KINDS.fee]: 'debit',
} as const;

export const PORTFOLIO_ACCOUNT_KIND_POSITION_TRANSACTION_KINDS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.peaPme]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.per]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.pee]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.perco]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.livretA]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.ldds]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.lep]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.pel]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.cel]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.termDeposit]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
  [PORTFOLIO_ACCOUNT_KINDS.bankSavingsOther]: [
    PORTFOLIO_TRANSACTION_KINDS.positionOpening,
    PORTFOLIO_TRANSACTION_KINDS.buy,
    PORTFOLIO_TRANSACTION_KINDS.sell,
    PORTFOLIO_TRANSACTION_KINDS.dividend,
  ],
} as const;

export const DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY = 'EUR';

export const PORTFOLIO_CALCULATION_ROW_LIMITS = {
  accountTaxLots: 5_000,
  accountTransactions: PORTFOLIO_SAFETY_CAPS.transactions,
  accountValuationSnapshots: PORTFOLIO_SAFETY_CAPS.valuations,
  profileTaxLots: 20_000,
  profileTransactions: PORTFOLIO_SAFETY_CAPS.transactions,
  profileValuationSnapshots: PORTFOLIO_SAFETY_CAPS.valuations,
} as const;

export const PORTFOLIO_VALUATION_SOURCES = {
  manual: 'MANUAL',
} as const;

export const PORTFOLIO_VALUATION_SOURCE_LABELS = {
  [PORTFOLIO_VALUATION_SOURCES.manual]: 'Saisie manuelle',
} as const;
