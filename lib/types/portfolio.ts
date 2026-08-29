/**
 * @fileoverview Shared portfolio domain types.
 */

import type {
  PORTFOLIO_ACCOUNT_KINDS,
  PORTFOLIO_ACCOUNT_CATEGORIES,
  PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES,
  PORTFOLIO_PER_ANNUITY_TYPES,
  PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES,
  PORTFOLIO_POSITION_ASSET_TYPES,
  PORTFOLIO_IMPORT_KINDS,
  PORTFOLIO_IMPORT_ROW_STATUSES,
  PORTFOLIO_IMPORT_STATUSES,
  PORTFOLIO_TAX_IMPORT_KINDS,
  PORTFOLIO_TAX_IMPORT_ROW_STATUSES,
  PORTFOLIO_TAX_IMPORT_STATUSES,
  PORTFOLIO_TAX_LOT_KINDS,
  PORTFOLIO_TAX_LOT_PRODUCT_TYPES,
  PORTFOLIO_TAX_LOT_REGIMES,
  PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES,
  PORTFOLIO_TAX_EXIT_MODES,
  PORTFOLIO_TRANSACTION_KINDS,
  PORTFOLIO_CORPORATE_ACTION_KINDS,
  PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES,
  PORTFOLIO_CORPORATE_ACTION_SOURCES,
  PORTFOLIO_VALUATION_SOURCES,
} from '@/lib/constants/portfolio';

export type PortfolioAccountKind =
  (typeof PORTFOLIO_ACCOUNT_KINDS)[keyof typeof PORTFOLIO_ACCOUNT_KINDS];

export type PortfolioAccountCategory =
  (typeof PORTFOLIO_ACCOUNT_CATEGORIES)[keyof typeof PORTFOLIO_ACCOUNT_CATEGORIES];

export type PortfolioPositionAssetType =
  (typeof PORTFOLIO_POSITION_ASSET_TYPES)[keyof typeof PORTFOLIO_POSITION_ASSET_TYPES];

export type PortfolioTransactionKind =
  (typeof PORTFOLIO_TRANSACTION_KINDS)[keyof typeof PORTFOLIO_TRANSACTION_KINDS];

export type PortfolioCorporateActionKind =
  (typeof PORTFOLIO_CORPORATE_ACTION_KINDS)[keyof typeof PORTFOLIO_CORPORATE_ACTION_KINDS];

export type PortfolioCorporateActionQuantitySource =
  (typeof PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES)[keyof typeof PORTFOLIO_CORPORATE_ACTION_QUANTITY_SOURCES];

export type PortfolioCorporateActionSource =
  (typeof PORTFOLIO_CORPORATE_ACTION_SOURCES)[keyof typeof PORTFOLIO_CORPORATE_ACTION_SOURCES];

export type PortfolioAccountTradeInputMode =
  (typeof PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES)[keyof typeof PORTFOLIO_ACCOUNT_TRADE_INPUT_MODES];

export type PortfolioTaxExitMode =
  (typeof PORTFOLIO_TAX_EXIT_MODES)[keyof typeof PORTFOLIO_TAX_EXIT_MODES];

export type PortfolioTermDepositInterestPaymentFrequency =
  (typeof PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES)[keyof typeof PORTFOLIO_TERM_DEPOSIT_INTEREST_PAYMENT_FREQUENCIES];

export type PortfolioPerContributionDeductibility =
  (typeof PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES)[keyof typeof PORTFOLIO_PER_CONTRIBUTION_DEDUCTIBILITIES];

export type PortfolioPerAnnuityType =
  (typeof PORTFOLIO_PER_ANNUITY_TYPES)[keyof typeof PORTFOLIO_PER_ANNUITY_TYPES];

export type PortfolioTaxLotKind =
  (typeof PORTFOLIO_TAX_LOT_KINDS)[keyof typeof PORTFOLIO_TAX_LOT_KINDS];

export type PortfolioTaxLotProductType =
  (typeof PORTFOLIO_TAX_LOT_PRODUCT_TYPES)[keyof typeof PORTFOLIO_TAX_LOT_PRODUCT_TYPES];

export type PortfolioTaxLotRegime =
  (typeof PORTFOLIO_TAX_LOT_REGIMES)[keyof typeof PORTFOLIO_TAX_LOT_REGIMES];

export type PortfolioTaxImportKind =
  (typeof PORTFOLIO_TAX_IMPORT_KINDS)[keyof typeof PORTFOLIO_TAX_IMPORT_KINDS];

export type PortfolioTaxImportStatus =
  (typeof PORTFOLIO_TAX_IMPORT_STATUSES)[keyof typeof PORTFOLIO_TAX_IMPORT_STATUSES];

export type PortfolioTaxImportRowStatus =
  (typeof PORTFOLIO_TAX_IMPORT_ROW_STATUSES)[keyof typeof PORTFOLIO_TAX_IMPORT_ROW_STATUSES];

export type PortfolioImportKind =
  (typeof PORTFOLIO_IMPORT_KINDS)[keyof typeof PORTFOLIO_IMPORT_KINDS];

export type PortfolioImportStatus =
  (typeof PORTFOLIO_IMPORT_STATUSES)[keyof typeof PORTFOLIO_IMPORT_STATUSES];

export type PortfolioImportRowStatus =
  (typeof PORTFOLIO_IMPORT_ROW_STATUSES)[keyof typeof PORTFOLIO_IMPORT_ROW_STATUSES];

export type PortfolioValuationSource =
  (typeof PORTFOLIO_VALUATION_SOURCES)[keyof typeof PORTFOLIO_VALUATION_SOURCES];

/**
 * High-level family used to aggregate dashboard valuation totals without
 * treating every account as a security portfolio.
 */
export type PortfolioAccountValuationFamily =
  | 'BALANCE'
  | 'POSITION'
  | 'SUPPORT';

export type PortfolioAccountSummary = {
  createdAt: Date;
  currency: string;
  id: string;
  institution: string | null;
  isArchived: boolean;
  kind: PortfolioAccountKind;
  name: string;
  openedAt: Date;
  perContributionDeductibility: PortfolioPerContributionDeductibility | null;
  perDeductedContributionShareBps?: number | null;
  perAnnuityStartAge?: number | null;
  perAnnuityType?: PortfolioPerAnnuityType | null;
  taxExitMode: PortfolioTaxExitMode | null;
  termDepositContract?: PortfolioTermDepositContractSummary | null;
  updatedAt: Date;
};

export type PortfolioAccountDetail = PortfolioAccountSummary;

/**
 * Contract terms for a fixed-term bank deposit.
 */
export type PortfolioTermDepositContractSummary = {
  annualGrossRateBps: number;
  earlyWithdrawalTerms: string | null;
  interestPaymentDetails: string | null;
  interestPaymentFrequency: PortfolioTermDepositInterestPaymentFrequency;
  maturityDate: Date;
  principalAmount: string;
};

export type PortfolioPositionSummary = {
  assetType: PortfolioPositionAssetType;
  bondCouponRate?: string | null;
  bondIssuer?: string | null;
  bondMaturityDate?: Date | null;
  bondNominalValue?: string | null;
  createdAt: Date;
  cryptoCustody?: string | null;
  cryptoNetwork?: string | null;
  fundProvider?: string | null;
  fundShareClass?: string | null;
  id: string;
  isin: string | null;
  isArchived?: boolean;
  label: string;
  scpiSharePrice?: string | null;
  scpiWithdrawalPrice?: string | null;
  symbol: string | null;
  updatedAt: Date;
};

export type PortfolioPositionHoldingMetric = 'AMOUNT' | 'QUANTITY';

export type PortfolioPositionHoldingSummary = PortfolioPositionSummary & {
  /**
   * Whether buys, sells, opening positions, or arbitrages have affected the
   * current holding. Valuations alone do not count as holding history.
   */
  hasHoldingHistory?: boolean;
  hasLinkedHistory: boolean;
  holdingMetric: PortfolioPositionHoldingMetric;
  holdingValue: string;
  /**
   * Whether a holding-changing operation was recorded after the latest manual
   * valuation, meaning the displayed value should be refreshed.
   */
  holdingChangeAfterLatestValuation?: boolean;
  latestHoldingTransactionAt?: Date | null;
  valuationBeforeFirstHoldingTransaction?: boolean;
};

export type PortfolioTransactionSummary = {
  amount: string;
  assetIsin: string | null;
  assetLabel: string | null;
  assetSymbol: string | null;
  assetType: PortfolioPositionAssetType | null;
  createdAt: Date;
  currency: string;
  description: string | null;
  executedAt: Date;
  feeAmount: string | null;
  id: string;
  kind: PortfolioTransactionKind;
  portfolioPositionId: string | null;
  quantity: string | null;
  transactionGroupId?: string | null;
  unitPrice: string | null;
  updatedAt: Date;
  intradayOrder?: number;
  corporateActionId?: string | null;
};

/** A split or reverse split that changes units without creating cash flow. */
export type PortfolioCorporateActionSummary = {
  cashInLieuAmount?: string | null;
  createdAt: Date;
  description: string | null;
  effectiveAt: Date;
  externalId: string | null;
  id: string;
  intradayOrder: number;
  kind: PortfolioCorporateActionKind;
  portfolioAccountId: string;
  portfolioPositionId: string;
  positionLabel: string;
  positionSymbol: string | null;
  ratioDenominator: number;
  ratioNumerator: number;
  quantityBefore?: string | null;
  theoreticalQuantity?: string | null;
  resultingQuantity: string;
  resultingQuantitySource: PortfolioCorporateActionQuantitySource;
  source: PortfolioCorporateActionSource;
  updatedAt: Date;
};

export type PortfolioValuationSnapshotSummary = {
  createdAt: Date;
  id: string;
  portfolioPositionId: string;
  positionAssetType: PortfolioPositionAssetType;
  positionLabel: string;
  positionSymbol: string | null;
  source: PortfolioValuationSource;
  updatedAt: Date;
  valuedAt: Date;
  value: string;
};

export type PortfolioTaxLotSummary = {
  acquiredAt: Date;
  amount: string | null;
  availableAt: Date | null;
  costBasisAmount: string | null;
  createdAt: Date;
  currency: string;
  disposedAt: Date | null;
  feeAmount: string | null;
  id: string;
  kind: PortfolioTaxLotKind;
  metadata?: PortfolioTaxLotMetadata | null;
  notes: string | null;
  portfolioAccountId: string;
  portfolioPositionId: string | null;
  productType: PortfolioTaxLotProductType | null;
  quantity: string | null;
  socialContributionsPaidAmount: string | null;
  sourceImportRowId: string | null;
  sourceTransactionId: string | null;
  taxableProductAmount: string | null;
  taxRegime: PortfolioTaxLotRegime;
  unitPrice: string | null;
  updatedAt: Date;
};

/**
 * Structured metadata attached to manually entered or imported fiscal history.
 *
 * The top-level source fields describe where the history came from. Nested
 * sections are optional and account-type specific so the app can preserve
 * facts needed by future calculators without persisting derived tax amounts.
 */
export type PortfolioTaxLotMetadata = {
  cryptoDisposal?: {
    globalAcquisitionCostAmount?: string | null;
    globalPortfolioValueBeforeDisposalAmount?: string | null;
  };
  recordedAt?: string;
  source?: string;
} & Record<string, unknown>;

export type PortfolioPositionLatestValuationSummary = {
  portfolioPositionId: string;
  valuedAt: Date;
  value: string;
};

/**
 * One dated account valuation used to render historical portfolio value.
 *
 * The point combines position valuations captured on that date, previous
 * position valuations carried forward for continuity, and the transaction
 * derived cash balance available on the same date.
 */
export type PortfolioAccountValuationTimelinePoint = {
  cashBalance: string;
  positionValueTotal: string;
  positions: Array<{
    portfolioPositionId: string;
    positionLabel: string;
    positionSymbol: string | null;
    value: string;
  }>;
  totalValue: string;
  /**
   * Completeness of the valuation snapshots entered on this exact date.
   *
   * Carried-forward position values can make the point useful for charts while
   * this coverage still tells the UI whether every tracked position was
   * explicitly valued on the day.
   */
  valuationCoverage: {
    /**
     * Position ids expected to have a valuation on this date, based on dated
     * economic presence rather than the database creation date.
     */
    expectedPositionIds?: string[];
    isComplete: boolean;
    totalPositionsCount: number;
    valuedPositionsCount: number;
  };
  valuedAt: Date;
};

/**
 * One dated consolidated wealth point across several portfolio accounts.
 *
 * Each account contributes its latest known total value carried forward to the
 * target date, matching the account-level valuation timeline behavior.
 */
export type PortfolioWealthValuationTimelinePoint = {
  accounts: Array<{
    accountId: string;
    accountKind: PortfolioAccountKind;
    accountName: string;
    balanceValueTotal: string;
    cashBalance: string;
    positionValueTotal: string;
    supportValueTotal: string;
    totalValue: string;
    valuationFamily: PortfolioAccountValuationFamily;
  }>;
  totalValue: string;
  valuedAt: Date;
};
