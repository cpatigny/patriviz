/**
 * @fileoverview Pure portfolio analytics aggregate calculations for account
 * and profile materialized summary rows.
 */

import type { ProfileSummary } from '@/lib/auth/profile';
import type {
  PortfolioAccountValuationTimelinePoint,
  PortfolioAccountSummary,
  PortfolioPositionSummary,
  PortfolioTaxLotSummary,
  PortfolioTransactionSummary,
  PortfolioValuationSnapshotSummary,
  PortfolioCorporateActionSummary,
} from '@/lib/types/portfolio';
import { nextAnalyticsCutover } from './portfolio-analytics-validity';
import { reconcilePortfolioDisposals } from './portfolio-disposal-valuations';
import { calculatePortfolioUnrealizedGainLoss } from './portfolio-performance';
import {
  calculatePortfolioRealizedGainLoss,
  type PortfolioRealizedGainLossSummary,
} from './portfolio-realized-gain-loss';
import {
  calculatePortfolioMaterializedAnnualPerformance,
  getPortfolioAccountAnnualPerformanceFlowKind,
  type PortfolioMaterializedAnnualPerformance,
} from './portfolio-annual-performance';
import {
  calculatePortfolioAccountValuationTimeline,
  calculatePortfolioWealthValuationTimeline,
  createPortfolioCurrentAccountValuationPoint,
} from './portfolio-valuations';
import {
  calculatePortfolioAssetAllocation,
  consolidatePortfolioAssetAllocations,
} from './portfolio-asset-allocation';
import {
  addMoneyAmounts,
  calculatePortfolioAccountCashBalance,
  calculatePortfolioIncomeAndFees,
  calculatePortfolioNetCashContributions,
} from './portfolio-ledger';
import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimateSummary,
  createPortfolioTaxProfile,
} from './tax/estimates/portfolio-tax-estimates';
import type {
  PortfolioAccountAnalyticsAggregateCalculation,
  PortfolioAnalyticsAggregateCalculation,
} from './portfolio-analytics-aggregate-types';

export type CalculatePortfolioAccountAnalyticsAggregateInput = {
  corporateActions?: readonly PortfolioCorporateActionSummary[];
  account: PortfolioAccountSummary;
  estimatedAt: Date;
  positions: readonly PortfolioPositionSummary[];
  valuationTimeline?: readonly PortfolioAccountValuationTimelinePoint[];
  profileTaxSettings?: PortfolioAnalyticsAggregateTaxProfileSettings;
  taxLots: readonly PortfolioTaxLotSummary[];
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
};

export type CalculatePortfolioProfileAnalyticsAggregateInput = {
  accountAggregates: readonly PortfolioAccountAnalyticsAggregateCalculation[];
  annualPerformance?: PortfolioMaterializedAnnualPerformance | null | undefined;
};

/**
 * Calculates the persisted analytics payload for one account from canonical
 * portfolio source rows.
 *
 * @param input Account metadata and scoped portfolio histories.
 * @returns Account analytics summary ready for aggregate persistence.
 */
export function calculatePortfolioAccountAnalyticsAggregate({
  account,
  corporateActions = [],
  estimatedAt,
  positions,
  profileTaxSettings,
  taxLots,
  transactions,
  valuationTimeline,
  valuationSnapshots,
}: CalculatePortfolioAccountAnalyticsAggregateInput): PortfolioAccountAnalyticsAggregateCalculation {
  const activePositions = positions.filter((position) => !position.isArchived);
  const latestAccountValuation =
    valuationTimeline ??
    calculatePortfolioAccountValuationTimeline(
      transactions,
      valuationSnapshots,
      activePositions,
      account.kind,
      { corporateActions, includeValuationCoverage: false },
    );
  const cashBalance = calculatePortfolioAccountCashBalance(
    account.kind,
    transactions,
  );
  const currentLatestAccountValuation =
    createPortfolioCurrentAccountValuationPoint(
      latestAccountValuation[0],
      cashBalance,
      account.kind,
    );
  const latestValuationSummary = createLatestAccountAggregateValuationSummary(
    currentLatestAccountValuation,
  );
  const reconciledSnapshots = reconcilePortfolioDisposals({
    transactions,
    corporateActions,
    valuationSnapshots,
  });
  const incomeAndFees = calculatePortfolioIncomeAndFees(transactions);
  const unrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
    {
      accountKind: account.kind,
      corporateActions,
      accountName: account.name,
      positions: activePositions,
      transactions,
      valuationSnapshots,
    },
  ]);
  const realizedGainLoss = calculatePortfolioRealizedGainLoss({
    accountKind: account.kind,
    corporateActions,
    positions,
    transactions,
    valuationSnapshots,
  });
  const taxProfile = createAggregateTaxProfile(profileTaxSettings);
  const taxTrackingSummary = createAccountTaxTrackingSummary({
    account,
    activePositions,
    corporateActions,
    estimatedAt,
    latestTotalValue: latestValuationSummary.latestTotalValue,
    taxLots,
    taxProfile,
    transactions,
    valuationSnapshots: reconciledSnapshots,
  });
  if (taxTrackingSummary)
    taxTrackingSummary.validUntil = nextAnalyticsCutover(
      estimatedAt,
      account.openedAt,
      taxLots,
    );
  const unrealizedGainTaxTrackingSummary =
    createUnrealizedGainTaxTrackingSummary({
      account,
      corporateActions,
      estimatedAt,
      taxLots,
      taxProfile,
      unrealizedGainLoss,
    });
  const realizedGainLossAggregateFields =
    createRealizedGainLossAggregateFields(realizedGainLoss);

  return {
    annualPerformance: calculatePortfolioMaterializedAnnualPerformance(
      latestAccountValuation,
      transactions,
      {
        asOf: estimatedAt,
        flowKindResolver: (transaction) =>
          getPortfolioAccountAnnualPerformanceFlowKind(
            account.kind,
            transaction,
          ),
        netCashContributionFlowKindResolver: (transaction) =>
          getPortfolioAccountAnnualPerformanceFlowKind(
            account.kind,
            transaction,
          ),
        scope: 'account',
      },
    ),
    assetAllocation: calculatePortfolioAssetAllocation({
      cashBreakdown: [
        {
          accountId: account.id,
          accountKind: account.kind,
          accountName: account.name,
          cashBalance,
        },
      ],
      positions: activePositions,
      valuationSnapshots: reconciledSnapshots,
    }),
    cashBalance,
    feesTotal: incomeAndFees.feesTotal,
    incomeTotal: incomeAndFees.incomeTotal,
    latestCashBalance: latestValuationSummary.latestCashBalance,
    latestPositionValue: latestValuationSummary.latestPositionValue,
    latestTotalValue: latestValuationSummary.latestTotalValue,
    latestValuedAt: latestValuationSummary.latestValuedAt,
    netCashContributions: calculatePortfolioNetCashContributions(
      account.kind,
      transactions,
    ),
    portfolioAccountId: account.id,
    ...realizedGainLossAggregateFields,
    taxTrackingSummary,
    unrealizedGainLossAmount: unrealizedGainLoss?.amount ?? null,
    unrealizedGainLossRate: formatNullableRate(unrealizedGainLoss?.rate),
    unrealizedGainTaxTrackingSummary,
  };
}

function createRealizedGainLossAggregateFields(
  realizedGainLoss: PortfolioRealizedGainLossSummary | null,
) {
  if (!realizedGainLoss) {
    return {
      realizedGainLossAmount: null,
      realizedGainLossCostBasis: null,
      realizedGainLossDirectFees: null,
      realizedGainLossExcludedCount: 0,
      realizedGainLossSalesProceeds: null,
      realizedGainLossTransactionCount: 0,
    };
  }

  return {
    realizedGainLossAmount: realizedGainLoss.amount,
    realizedGainLossCostBasis: realizedGainLoss.removedCostBasisTotal,
    realizedGainLossDirectFees: realizedGainLoss.directFeesTotal,
    realizedGainLossExcludedCount: realizedGainLoss.excludedCount,
    realizedGainLossSalesProceeds: realizedGainLoss.salesProceedsTotal,
    realizedGainLossTransactionCount: realizedGainLoss.transactionCount,
  };
}

/**
 * Extracts nullable latest valuation fields persisted on account aggregates.
 *
 * @param latestValuation Newest calculated account timeline point.
 * @returns Latest valuation fields, or nulls when the account has no valuation.
 */
function createLatestAccountAggregateValuationSummary(
  latestValuation:
    | ReturnType<typeof calculatePortfolioAccountValuationTimeline>[number]
    | null
    | undefined,
) {
  if (!latestValuation) {
    return {
      latestCashBalance: null,
      latestPositionValue: null,
      latestTotalValue: null,
      latestValuedAt: null,
    };
  }

  return {
    latestCashBalance: latestValuation.cashBalance,
    latestPositionValue: latestValuation.positionValueTotal,
    latestTotalValue: latestValuation.totalValue,
    latestValuedAt: latestValuation.valuedAt,
  };
}

/**
 * Calculates the profile aggregate by summing account aggregates already
 * scoped and computed for the same profile.
 *
 * @param input Account aggregate rows that should contribute to the profile.
 * @returns Profile analytics summary ready for aggregate persistence.
 */
export function calculatePortfolioProfileAnalyticsAggregate({
  accountAggregates,
  annualPerformance = null,
}: CalculatePortfolioProfileAnalyticsAggregateInput): PortfolioAnalyticsAggregateCalculation {
  const latestValuedAt = accountAggregates.reduce<Date | null>(
    (latestDate, aggregate) => {
      if (!aggregate.latestValuedAt) {
        return latestDate;
      }

      if (!latestDate || aggregate.latestValuedAt > latestDate) {
        return aggregate.latestValuedAt;
      }

      return latestDate;
    },
    null,
  );
  const taxEstimates = accountAggregates.flatMap(
    (aggregate) => aggregate.taxTrackingSummary?.accountEstimates ?? [],
  );
  const unrealizedGainTaxEstimates = accountAggregates.flatMap(
    (aggregate) =>
      aggregate.unrealizedGainTaxTrackingSummary?.accountEstimates ?? [],
  );
  const realizedGainLoss = consolidatePortfolioRealizedGainLoss(
    accountAggregates.map((aggregate) => ({
      amount: aggregate.realizedGainLossAmount,
      directFeesTotal: aggregate.realizedGainLossDirectFees,
      excludedCount: aggregate.realizedGainLossExcludedCount ?? 0,
      removedCostBasisTotal: aggregate.realizedGainLossCostBasis,
      salesProceedsTotal: aggregate.realizedGainLossSalesProceeds,
      transactionCount: aggregate.realizedGainLossTransactionCount ?? 0,
    })),
  );

  return {
    annualPerformance,
    assetAllocation: consolidatePortfolioAssetAllocations(
      accountAggregates.map((aggregate) => aggregate.assetAllocation),
    ),
    cashBalance: sumAggregateMoney(
      accountAggregates.map((aggregate) => aggregate.cashBalance),
    ),
    feesTotal: sumAggregateMoney(
      accountAggregates.map((aggregate) => aggregate.feesTotal),
    ),
    incomeTotal: sumAggregateMoney(
      accountAggregates.map((aggregate) => aggregate.incomeTotal),
    ),
    latestPositionValue: nullableAggregateMoneySum(
      accountAggregates.map((aggregate) => aggregate.latestPositionValue),
    ),
    latestCashBalance: nullableAggregateMoneySum(
      accountAggregates.map((aggregate) => aggregate.latestCashBalance),
    ),
    latestTotalValue: nullableAggregateMoneySum(
      accountAggregates.map((aggregate) => aggregate.latestTotalValue),
    ),
    latestValuedAt,
    netCashContributions: sumAggregateMoney(
      accountAggregates.map((aggregate) => aggregate.netCashContributions),
    ),
    realizedGainLossAmount: realizedGainLoss.amount,
    realizedGainLossCostBasis: realizedGainLoss.removedCostBasisTotal,
    realizedGainLossDirectFees: realizedGainLoss.directFeesTotal,
    realizedGainLossExcludedCount: realizedGainLoss.excludedCount,
    realizedGainLossSalesProceeds: realizedGainLoss.salesProceedsTotal,
    realizedGainLossTransactionCount: realizedGainLoss.transactionCount,
    taxTrackingSummary:
      taxEstimates.length > 0
        ? {
            ...calculatePortfolioTaxEstimate(taxEstimates),
            validUntil: accountAggregates
              .flatMap((a) =>
                a.taxTrackingSummary?.validUntil
                  ? [a.taxTrackingSummary.validUntil]
                  : [],
              )
              .sort()[0],
          }
        : null,
    unrealizedGainLossAmount: nullableAggregateMoneySum(
      accountAggregates.map((aggregate) => aggregate.unrealizedGainLossAmount),
    ),
    unrealizedGainLossRate: null,
    unrealizedGainTaxTrackingSummary:
      unrealizedGainTaxEstimates.length > 0
        ? calculatePortfolioUnrealizedGainTaxEstimateSummary(
            unrealizedGainTaxEstimates,
          )
        : null,
  };
}

/**
 * Builds a one-point wealth timeline from account aggregates for callers that
 * need current profile totals without reading raw histories.
 *
 * @param accounts Account metadata paired with calculated account aggregates.
 * @returns Latest wealth timeline point, or an empty timeline when no account
 * has a current value.
 */
export function createPortfolioAggregateCurrentWealthTimeline(
  accounts: readonly {
    account: PortfolioAccountSummary;
    aggregate: PortfolioAccountAnalyticsAggregateCalculation;
  }[],
) {
  const timelines = accounts.flatMap(({ account, aggregate }) => {
    if (!aggregate.latestTotalValue || !aggregate.latestValuedAt) {
      return [];
    }

    return [
      {
        accountId: account.id,
        accountKind: account.kind,
        accountName: account.name,
        timeline: [
          {
            cashBalance: aggregate.latestCashBalance ?? '0.00',
            positionValueTotal: aggregate.latestPositionValue ?? '0.00',
            positions: [],
            totalValue: aggregate.latestTotalValue,
            valuationCoverage: {
              isComplete: true,
              totalPositionsCount: 0,
              valuedPositionsCount: 0,
            },
            valuedAt: aggregate.latestValuedAt,
          },
        ],
      },
    ];
  });

  return calculatePortfolioWealthValuationTimeline(timelines);
}

type PortfolioAnalyticsAggregateTaxProfileSettings = Pick<
  ProfileSummary,
  | 'taxCapitalLossCarryforwardAmount'
  | 'taxCapitalLossCarryforwardTaxYear'
  | 'taxCapitalLossCarryforwards'
  | 'taxHouseholdStatus'
  | 'taxMarginalIncomeRate'
>;

function createAggregateTaxProfile(
  profileTaxSettings: PortfolioAnalyticsAggregateTaxProfileSettings | undefined,
) {
  const settings: Partial<PortfolioAnalyticsAggregateTaxProfileSettings> =
    profileTaxSettings ?? {};

  return createPortfolioTaxProfile({
    taxCapitalLossCarryforwardAmount: settings.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwardTaxYear:
      settings.taxCapitalLossCarryforwardTaxYear,
    taxCapitalLossCarryforwards: settings.taxCapitalLossCarryforwards,
    taxHouseholdStatus: settings.taxHouseholdStatus,
    taxMarginalIncomeRate: settings.taxMarginalIncomeRate,
  });
}

function createAccountTaxTrackingSummary(input: {
  account: PortfolioAccountSummary;
  activePositions: readonly PortfolioPositionSummary[];
  corporateActions: readonly PortfolioCorporateActionSummary[];
  estimatedAt: Date;
  latestTotalValue: string | null;
  taxLots: readonly PortfolioTaxLotSummary[];
  taxProfile: ReturnType<typeof createPortfolioTaxProfile>;
  transactions: readonly PortfolioTransactionSummary[];
  valuationSnapshots: readonly PortfolioValuationSnapshotSummary[];
}) {
  if (!input.latestTotalValue) {
    return null;
  }

  return calculatePortfolioTaxEstimate([
    calculatePortfolioAccountTaxEstimate({
      accountId: input.account.id,
      accountKind: input.account.kind,
      accountName: input.account.name,
      corporateActions: input.corporateActions,
      estimatedAt: input.estimatedAt,
      grossValue: input.latestTotalValue,
      openedAt: input.account.openedAt,
      perAnnuityStartAge: input.account.perAnnuityStartAge,
      perAnnuityType: input.account.perAnnuityType,
      perContributionDeductibility: input.account.perContributionDeductibility,
      perDeductedContributionShareBps:
        input.account.perDeductedContributionShareBps,
      positions: input.activePositions,
      taxExitMode: input.account.taxExitMode,
      taxLots: input.taxLots,
      taxProfile: input.taxProfile,
      transactions: input.transactions,
      valuationSnapshots: input.valuationSnapshots,
    }),
  ]);
}

function createUnrealizedGainTaxTrackingSummary(input: {
  account: PortfolioAccountSummary;
  corporateActions: readonly PortfolioCorporateActionSummary[];
  estimatedAt: Date;
  taxLots: readonly PortfolioTaxLotSummary[];
  taxProfile: ReturnType<typeof createPortfolioTaxProfile>;
  unrealizedGainLoss: ReturnType<typeof calculatePortfolioUnrealizedGainLoss>;
}) {
  return calculatePortfolioUnrealizedGainTaxEstimateSummary([
    calculatePortfolioUnrealizedGainTaxEstimate({
      accountId: input.account.id,
      accountKind: input.account.kind,
      accountName: input.account.name,
      corporateActions: input.corporateActions,
      estimatedAt: input.estimatedAt,
      openedAt: input.account.openedAt,
      perAnnuityStartAge: input.account.perAnnuityStartAge,
      perAnnuityType: input.account.perAnnuityType,
      perContributionDeductibility: input.account.perContributionDeductibility,
      perDeductedContributionShareBps:
        input.account.perDeductedContributionShareBps,
      taxExitMode: input.account.taxExitMode,
      taxLots: input.taxLots,
      taxProfile: input.taxProfile,
      unrealizedGainLoss: input.unrealizedGainLoss,
    }),
  ]);
}

function formatNullableRate(rate: number | null | undefined) {
  return rate === null || rate === undefined ? null : String(rate);
}

function nullableAggregateMoneySum(values: readonly (string | null)[]) {
  const presentValues = values.filter(
    (value): value is string => value !== null,
  );

  return presentValues.length > 0 ? sumAggregateMoney(presentValues) : null;
}

function sumAggregateMoney(values: readonly string[]) {
  return values.reduce((total, value) => addMoneyAmounts(total, value), '0.00');
}

function consolidatePortfolioRealizedGainLoss(
  summaries: readonly Pick<
    PortfolioRealizedGainLossSummary,
    | 'amount'
    | 'directFeesTotal'
    | 'excludedCount'
    | 'removedCostBasisTotal'
    | 'salesProceedsTotal'
    | 'transactionCount'
  >[],
): PortfolioRealizedGainLossSummary {
  const transactionCount = summaries.reduce(
    (total, summary) => total + summary.transactionCount,
    0,
  );
  const excludedCount = summaries.reduce(
    (total, summary) => total + summary.excludedCount,
    0,
  );

  if (transactionCount === 0 && excludedCount > 0) {
    return {
      amount: null,
      directFeesTotal: null,
      excludedCount,
      removedCostBasisTotal: null,
      salesProceedsTotal: null,
      status: 'not_computable',
      transactionCount,
    };
  }

  const calculatedSummaries = summaries.filter(
    (summary) => summary.transactionCount > 0,
  );

  return {
    amount: sumNullableRealizedMoney(
      calculatedSummaries.map((summary) => summary.amount),
    ),
    directFeesTotal: sumNullableRealizedMoney(
      calculatedSummaries.map((summary) => summary.directFeesTotal),
    ),
    excludedCount,
    removedCostBasisTotal: sumNullableRealizedMoney(
      calculatedSummaries.map((summary) => summary.removedCostBasisTotal),
    ),
    salesProceedsTotal: sumNullableRealizedMoney(
      calculatedSummaries.map((summary) => summary.salesProceedsTotal),
    ),
    status: transactionCount > 0 && excludedCount > 0 ? 'partial' : 'complete',
    transactionCount,
  };
}

function sumNullableRealizedMoney(values: readonly (string | null)[]) {
  const presentValues = values.filter(
    (value): value is string => value !== null,
  );

  return presentValues.length > 0 ? sumAggregateMoney(presentValues) : null;
}
