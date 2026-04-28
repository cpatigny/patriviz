/**
 * @fileoverview Shared portfolio account and position identifiers and labels.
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

export const PORTFOLIO_POSITION_ASSET_TYPES = {
  stock: 'STOCK',
  etf: 'ETF',
  fund: 'FUND',
  bond: 'BOND',
  crypto: 'CRYPTO',
  cash: 'CASH',
  other: 'OTHER',
} as const;

export const PORTFOLIO_POSITION_ASSET_TYPE_LABELS = {
  [PORTFOLIO_POSITION_ASSET_TYPES.stock]: 'Action',
  [PORTFOLIO_POSITION_ASSET_TYPES.etf]: 'ETF',
  [PORTFOLIO_POSITION_ASSET_TYPES.fund]: 'Fonds',
  [PORTFOLIO_POSITION_ASSET_TYPES.bond]: 'Obligation',
  [PORTFOLIO_POSITION_ASSET_TYPES.crypto]: 'Crypto',
  [PORTFOLIO_POSITION_ASSET_TYPES.cash]: 'Liquidités',
  [PORTFOLIO_POSITION_ASSET_TYPES.other]: 'Autre',
} as const;

export const DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY = 'EUR';
