/**
 * @fileoverview Shared portfolio account identifiers and labels.
 */

export const PORTFOLIO_ACCOUNT_KINDS = {
  pea: 'PEA',
  lifeInsurance: 'LIFE_INSURANCE',
  brokerage: 'BROKERAGE',
  crypto: 'CRYPTO',
} as const;

export const PORTFOLIO_ACCOUNT_KIND_LABELS = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]: 'PEA',
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]: 'Assurance-vie',
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]: 'CTO',
  [PORTFOLIO_ACCOUNT_KINDS.crypto]: 'Crypto',
} as const;

export const DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY = 'EUR';
