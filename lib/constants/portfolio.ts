/**
 * @fileoverview Shared portfolio account, position, and transaction
 * identifiers and labels.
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

export const PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES = {
  securityQuantity: 'SECURITY_QUANTITY',
  amountOnly: 'AMOUNT_ONLY',
  scaledQuantity: 'SCALED_QUANTITY',
} as const;

export const PORTFOLIO_ACCOUNT_KIND_TRADE_INPUT_MODES = {
  [PORTFOLIO_ACCOUNT_KINDS.pea]:
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
  [PORTFOLIO_ACCOUNT_KINDS.lifeInsurance]:
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.amountOnly,
  [PORTFOLIO_ACCOUNT_KINDS.brokerage]:
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.securityQuantity,
  [PORTFOLIO_ACCOUNT_KINDS.crypto]:
    PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES.scaledQuantity,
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
  dividend: 'DIVIDEND',
  fee: 'FEE',
} as const;

export const PORTFOLIO_TRANSACTION_KIND_LABELS = {
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]: 'Versement',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]: 'Retrait',
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]: 'Ouverture',
  [PORTFOLIO_TRANSACTION_KINDS.buy]: 'Achat',
  [PORTFOLIO_TRANSACTION_KINDS.sell]: 'Vente',
  [PORTFOLIO_TRANSACTION_KINDS.dividend]: 'Dividende',
  [PORTFOLIO_TRANSACTION_KINDS.fee]: 'Frais',
} as const;

export const PORTFOLIO_TRANSACTION_KIND_DIRECTIONS = {
  [PORTFOLIO_TRANSACTION_KINDS.cashDeposit]: 'credit',
  [PORTFOLIO_TRANSACTION_KINDS.cashWithdrawal]: 'debit',
  [PORTFOLIO_TRANSACTION_KINDS.positionOpening]: 'neutral',
  [PORTFOLIO_TRANSACTION_KINDS.buy]: 'debit',
  [PORTFOLIO_TRANSACTION_KINDS.sell]: 'credit',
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
} as const;

export const DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY = 'EUR';

export const PORTFOLIO_VALUATION_SOURCES = {
  manual: 'MANUAL',
} as const;

export const PORTFOLIO_VALUATION_SOURCE_LABELS = {
  [PORTFOLIO_VALUATION_SOURCES.manual]: 'Saisie manuelle',
} as const;
