import { redirect } from 'next/navigation';

import { AppPage } from '@/components/app/app-page';
import { AppShell } from '@/components/app/app-shell';
import {
  AnnualPerformanceSection,
  type AnnualPerformanceSectionRow,
} from '@/components/portfolio/annual-performance-section';
import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { getAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
  PORTFOLIO_ACCOUNT_KIND_LABELS,
  PORTFOLIO_ACCOUNT_KINDS,
} from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';
import { listPrismaActivePortfolioAccountsByProfileId } from '@/lib/portfolio/portfolio-account-repository';
import {
  calculatePortfolioAnnualPerformance,
  type PortfolioAnnualPerformanceSummary,
} from '@/lib/portfolio/portfolio-annual-performance';
import {
  calculatePortfolioInvestmentValueTimeline,
  calculatePortfolioUnrealizedGainLoss,
} from '@/lib/portfolio/portfolio-performance';
import {
  calculatePortfolioAccountTaxEstimate,
  calculatePortfolioTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimate,
  calculatePortfolioUnrealizedGainTaxEstimateSummary,
  createPortfolioTaxProfile,
  type PortfolioTaxProfile,
} from '@/lib/portfolio/tax/estimates/portfolio-tax-estimates';
import {
  allocateCapitalLossCarryforwards,
  getUsableCapitalLossCarryforwardBuckets,
  type CapitalLossCarryforwardBucket,
} from '@/lib/portfolio/tax/shared/portfolio-tax-carryforwards';
import { moneyAmountToCents } from '@/lib/portfolio/tax/shared/portfolio-tax-money';
import { listPrismaPortfolioTaxLotsByProfileId } from '@/lib/portfolio/tax/lots/portfolio-tax-lot-repository';
import type {
  PortfolioAccountKind,
  PortfolioTaxLotSummary,
} from '@/lib/types/portfolio';
import {
  listPrismaPortfolioPositionsByProfileId,
  type PortfolioPositionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-position-repository';
import {
  listPrismaPortfolioTransactionsByProfileId,
  type PortfolioTransactionSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-transaction-repository';
import {
  listPrismaPortfolioValuationSnapshotsByProfileId,
  type PortfolioValuationSnapshotSummaryWithAccountId,
} from '@/lib/portfolio/portfolio-valuation-repository';
import {
  calculatePortfolioIncomeAndFees,
  calculatePortfolioNetCashContributions,
} from '@/lib/portfolio/portfolio-transactions';
import {
  calculateCurrentPortfolioWealthValue,
  calculatePortfolioAccountValuationTimeline,
  calculatePortfolioWealthValuationTimeline,
} from '@/lib/portfolio/portfolio-valuations';

import { AccountAllocationCard } from './_components/account-allocation-card';
import { AccountTypeAllocationCard } from './_components/account-type-allocation-card';
import { AssetTypeAllocationCard } from './_components/asset-type-allocation-card';
import type { DashboardAccountMetricBreakdownRow } from './_components/account-metric-breakdown';
import type { DashboardUnrealizedGainLossBreakdownRow } from './_components/unrealized-gain-loss-account-breakdown';
import {
  AfterTaxWealthCard,
  CashBalanceCard,
  CurrentWealthCard,
} from './_components/current-wealth-card';
import { DashboardKpiDetailsCard } from './_components/dashboard-kpi-details-card';
import { IncomeAndFeesCard } from './_components/income-and-fees-card';
import { InvestmentValueChart } from './_components/investment-value-chart';
import { NetCashContributionsCard } from './_components/net-cash-contributions-card';
import { UnrealizedGainLossCard } from './_components/unrealized-gain-loss-card';
import { WealthEvolutionChart } from './_components/wealth-evolution-chart';

export default async function DashboardPage() {
  const [user, currentProfile] = await Promise.all([
    getAuthenticatedAppUser(),
    getCurrentProfile(),
  ]);

  if (!currentProfile) {
    redirect(APP_ROUTES.home);
  }

  const [
    accounts,
    allPositions,
    allTransactions,
    allValuationSnapshots,
    allTaxLots,
  ] = await Promise.all([
    listPrismaActivePortfolioAccountsByProfileId(currentProfile.profile.id),
    listPrismaPortfolioPositionsByProfileId(currentProfile.profile.id),
    listPrismaPortfolioTransactionsByProfileId(currentProfile.profile.id),
    listPrismaPortfolioValuationSnapshotsByProfileId(currentProfile.profile.id),
    listPrismaPortfolioTaxLotsByProfileId(currentProfile.profile.id),
  ]);
  const positionsByAccountId = groupByAccountId(allPositions);
  const transactionsByAccountId = groupByAccountId(allTransactions);
  const valuationSnapshotsByAccountId = groupByAccountId(allValuationSnapshots);
  const taxLotsByAccountId = groupByAccountId(allTaxLots);
  const accountAnalytics = accounts.map((account) => {
    const positions = filterActivePortfolioPositions(
      positionsByAccountId.get(account.id) ?? [],
    );
    const transactions = transactionsByAccountId.get(account.id) ?? [];
    const activePositionIds = new Set(positions.map((position) => position.id));
    const valuationSnapshots = filterPortfolioValuationSnapshotsByPositionIds(
      valuationSnapshotsByAccountId.get(account.id) ?? [],
      activePositionIds,
    );

    return {
      accountId: account.id,
      accountKind: account.kind,
      accountName: account.name,
      openedAt: account.openedAt,
      perAnnuityStartAge: account.perAnnuityStartAge,
      perAnnuityType: account.perAnnuityType,
      perContributionDeductibility: account.perContributionDeductibility,
      perDeductedContributionShareBps: account.perDeductedContributionShareBps,
      positions,
      taxLots: taxLotsByAccountId.get(account.id) ?? [],
      taxExitMode: account.taxExitMode,
      timeline: calculatePortfolioAccountValuationTimeline(
        transactions,
        valuationSnapshots,
        positions,
        account.kind,
      ),
      transactions,
      valuationSnapshots,
    };
  });
  const wealthTimeline = calculatePortfolioWealthValuationTimeline(
    accountAnalytics.map((account) => ({
      accountId: account.accountId,
      accountKind: account.accountKind,
      accountName: account.accountName,
      timeline: account.timeline,
    })),
  );
  const transactions = accountAnalytics.flatMap(
    (account) => account.transactions,
  );
  const annualPerformanceRows = serializeAnnualPerformanceRows(
    calculatePortfolioAnnualPerformance(wealthTimeline, transactions, {
      scope: 'portfolio',
    }),
  );
  const positions = accountAnalytics.flatMap((account) => account.positions);
  const valuationSnapshots = accountAnalytics.flatMap(
    (account) => account.valuationSnapshots,
  );
  const netCashContributions =
    calculatePortfolioNetCashContributions(transactions);
  const netCashContributionBreakdown = accountAnalytics
    .map((account) =>
      createDashboardAccountMetricBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        calculatePortfolioNetCashContributions(account.transactions),
      ),
    )
    .filter(isNonZeroDashboardAccountMetricBreakdownRow)
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
  const incomeAndFees = calculatePortfolioIncomeAndFees(transactions);
  const incomeBreakdown = accountAnalytics
    .map((account) =>
      createDashboardAccountMetricBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        calculatePortfolioIncomeAndFees(account.transactions).incomeTotal,
      ),
    )
    .filter(isNonZeroDashboardAccountMetricBreakdownRow)
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
  const currentWealth = calculateCurrentPortfolioWealthValue(wealthTimeline);
  const latestWealthPoint = wealthTimeline.at(0);
  const latestWealthAccountsById = new Map(
    latestWealthPoint?.accounts.map((account) => [
      account.accountId,
      account,
    ]) ?? [],
  );
  const cashBalanceBreakdown = (latestWealthPoint?.accounts ?? [])
    .filter((account) => Number(account.cashBalance) !== 0)
    .map((account) =>
      createDashboardAccountMetricBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        account.cashBalance,
      ),
    )
    .sort(compareDashboardAccountMetricBreakdownRowsByAbsoluteValue);
  const taxProfile = createPortfolioTaxProfile({
    taxCapitalLossCarryforwardAmount:
      currentProfile.profile.taxCapitalLossCarryforwardAmount,
    taxCapitalLossCarryforwards:
      currentProfile.profile.taxCapitalLossCarryforwards,
    taxCapitalLossCarryforwardTaxYear:
      currentProfile.profile.taxCapitalLossCarryforwardTaxYear,
    taxHouseholdStatus: currentProfile.profile.taxHouseholdStatus,
    taxMarginalIncomeRate: currentProfile.profile.taxMarginalIncomeRate,
  });
  const estimatedAt = new Date();
  const usableCapitalLossCarryforwardBuckets =
    getUsableCapitalLossCarryforwardBuckets(
      taxProfile.capitalLossCarryforwardBuckets,
      estimatedAt,
    );
  const createAccountTaxEstimateWithCarryforward = (
    account: (typeof accountAnalytics)[number],
    latestAccountValue: NonNullable<
      typeof latestWealthPoint
    >['accounts'][number],
    remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[],
  ) => {
    const accountTaxInput = {
      accountKind: account.accountKind,
      accountId: account.accountId,
      accountName: account.accountName,
      estimatedAt,
      grossValue: latestAccountValue.totalValue,
      openedAt: account.openedAt,
      perAnnuityStartAge: account.perAnnuityStartAge,
      perAnnuityType: account.perAnnuityType,
      perContributionDeductibility: account.perContributionDeductibility,
      perDeductedContributionShareBps: account.perDeductedContributionShareBps,
      positions: account.positions,
      taxExitMode: account.taxExitMode,
      taxLots: account.taxLots,
      transactions: account.transactions,
      valuationSnapshots: account.valuationSnapshots,
    };
    const baselineAccountTaxEstimate =
      account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
      remainingCapitalLossCarryforwardBuckets.length > 0
        ? calculatePortfolioAccountTaxEstimate({
            ...accountTaxInput,
            taxProfile: {
              ...taxProfile,
              capitalLossCarryforwardBuckets: [],
              capitalLossCarryforwardCents: 0,
            },
          })
        : null;
    const capitalLossCarryforwardAllocation =
      baselineAccountTaxEstimate?.taxableGainCents !== null &&
      baselineAccountTaxEstimate?.taxableGainCents !== undefined
        ? allocateCapitalLossCarryforwards({
            buckets: remainingCapitalLossCarryforwardBuckets,
            taxableGainCents: baselineAccountTaxEstimate.taxableGainCents,
          })
        : null;
    return {
      estimate: calculatePortfolioAccountTaxEstimate({
        ...accountTaxInput,
        taxProfile: createTaxProfileWithCarryforwardAllocation(
          taxProfile,
          capitalLossCarryforwardAllocation,
        ),
      }),
      remainingCapitalLossCarryforwardBuckets:
        capitalLossCarryforwardAllocation?.remainingBuckets ??
        remainingCapitalLossCarryforwardBuckets,
    };
  };
  const taxEstimateSummary =
    latestWealthPoint && latestWealthPoint.accounts.length > 0
      ? calculatePortfolioTaxEstimate(
          accountAnalytics.reduce<{
            estimates: ReturnType<
              typeof calculatePortfolioAccountTaxEstimate
            >[];
            remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
          }>(
            (accumulator, account) => {
              const latestAccountValue = latestWealthAccountsById.get(
                account.accountId,
              );

              if (!latestAccountValue) {
                return accumulator;
              }

              const accountTaxEstimate =
                createAccountTaxEstimateWithCarryforward(
                  account,
                  latestAccountValue,
                  accumulator.remainingCapitalLossCarryforwardBuckets,
                );

              accumulator.remainingCapitalLossCarryforwardBuckets =
                accountTaxEstimate.remainingCapitalLossCarryforwardBuckets;
              accumulator.estimates.push(accountTaxEstimate.estimate);

              return accumulator;
            },
            {
              estimates: [],
              remainingCapitalLossCarryforwardBuckets:
                usableCapitalLossCarryforwardBuckets,
            },
          ).estimates,
        )
      : null;
  const investmentValueTimeline = calculatePortfolioInvestmentValueTimeline(
    accountAnalytics.map((account) => ({
      accountName: account.accountName,
      accountKind: account.accountKind,
      positions: account.positions,
      transactions: account.transactions,
      valuationSnapshots: account.valuationSnapshots,
    })),
  );
  const unrealizedGainLoss = calculatePortfolioUnrealizedGainLoss(
    accountAnalytics.map((account) => ({
      accountName: account.accountName,
      accountKind: account.accountKind,
      positions: account.positions,
      transactions: account.transactions,
      valuationSnapshots: account.valuationSnapshots,
    })),
  );
  const accountUnrealizedGainTaxEstimates = accountAnalytics.reduce<{
    estimates: {
      accountId: string;
      accountKind: PortfolioAccountKind;
      accountName: string;
      estimate: ReturnType<typeof calculatePortfolioUnrealizedGainTaxEstimate>;
      unrealizedGainLoss: ReturnType<
        typeof calculatePortfolioUnrealizedGainLoss
      >;
    }[];
    remainingCapitalLossCarryforwardBuckets: CapitalLossCarryforwardBucket[];
  }>(
    (accumulator, account) => {
      const accountUnrealizedGainLoss = calculatePortfolioUnrealizedGainLoss([
        {
          accountName: account.accountName,
          accountKind: account.accountKind,
          positions: account.positions,
          transactions: account.transactions,
          valuationSnapshots: account.valuationSnapshots,
        },
      ]);

      const capitalLossCarryforwardAllocation =
        account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage
          ? allocateCapitalLossCarryforwards({
              buckets: accumulator.remainingCapitalLossCarryforwardBuckets,
              taxableGainCents: moneyAmountToCents(
                accountUnrealizedGainLoss?.amount ?? '0.00',
              ),
            })
          : null;
      const capitalLossCarryforwardCents =
        capitalLossCarryforwardAllocation?.allocatedCents ?? 0;
      const taxProfileWithCarryforwardAllocation =
        createTaxProfileWithCarryforwardAllocation(
          taxProfile,
          capitalLossCarryforwardAllocation,
        );
      const estimate = calculatePortfolioUnrealizedGainTaxEstimate({
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        estimatedAt,
        openedAt: account.openedAt,
        perAnnuityStartAge: account.perAnnuityStartAge,
        perAnnuityType: account.perAnnuityType,
        perContributionDeductibility: account.perContributionDeductibility,
        perDeductedContributionShareBps:
          account.perDeductedContributionShareBps,
        taxExitMode: account.taxExitMode,
        taxLots: account.taxLots,
        taxProfile: taxProfileWithCarryforwardAllocation,
        unrealizedGainLoss: accountUnrealizedGainLoss,
      });

      if (
        account.accountKind === PORTFOLIO_ACCOUNT_KINDS.brokerage &&
        capitalLossCarryforwardCents > 0
      ) {
        accumulator.remainingCapitalLossCarryforwardBuckets =
          capitalLossCarryforwardAllocation?.remainingBuckets ?? [];
      }

      accumulator.estimates.push({
        accountId: account.accountId,
        accountKind: account.accountKind,
        accountName: account.accountName,
        estimate,
        unrealizedGainLoss: accountUnrealizedGainLoss,
      });

      return accumulator;
    },
    {
      estimates: [],
      remainingCapitalLossCarryforwardBuckets:
        usableCapitalLossCarryforwardBuckets,
    },
  ).estimates;
  const unrealizedGainTaxEstimateSummary =
    calculatePortfolioUnrealizedGainTaxEstimateSummary(
      accountUnrealizedGainTaxEstimates.map((account) => account.estimate),
    );
  const unrealizedGainLossBreakdown = accountAnalytics
    .map((account) => {
      const accountUnrealizedGainTaxEstimate =
        accountUnrealizedGainTaxEstimates.find(
          (estimate) => estimate.accountId === account.accountId,
        );

      return createDashboardUnrealizedGainLossBreakdownRow(
        account.accountId,
        account.accountKind,
        account.accountName,
        accountUnrealizedGainTaxEstimate?.unrealizedGainLoss?.amount ?? '0.00',
        accountUnrealizedGainTaxEstimate?.estimate.afterTaxGainCents ?? null,
        accountUnrealizedGainTaxEstimate?.estimate.status ?? 'not_estimable',
      );
    })
    .filter(isNonZeroDashboardUnrealizedGainLossBreakdownRow)
    .sort(compareDashboardUnrealizedGainLossBreakdownRowsByAbsoluteValue);

  return (
    <AppShell user={user}>
      <AppPage className="gap-4 lg:gap-4">
        <header className="border-b border-border pb-6">
          <div className="max-w-3xl space-y-4">
            <div className="space-y-2">
              <p className="text-accent text-xs font-semibold uppercase tracking-[0.18em]">
                Vue d’ensemble
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Votre patrimoine
              </h1>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
              Ajoutez vos comptes, puis renseignez positions, supports,
              liquidités et soldes pour suivre leur évolution au même endroit.
            </p>
          </div>
        </header>

        <section className="grid overflow-hidden rounded-[1.5rem] border border-border bg-card md:grid-cols-2 xl:grid-cols-4 [&>*]:border-border/70 [&>*:nth-child(n+2)]:border-t md:[&>*:nth-child(2)]:border-t-0 md:[&>*:nth-child(2n)]:border-l xl:[&>*:nth-child(n+2)]:border-t-0 xl:[&>*:nth-child(n+2)]:border-l">
          <CurrentWealthCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            currentWealth={currentWealth}
            presentation="strip"
          />
          <AfterTaxWealthCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            currentWealth={currentWealth}
            estimatedAt={estimatedAt}
            presentation="strip"
            taxEstimateSummary={taxEstimateSummary}
          />
          <UnrealizedGainLossCard
            breakdownRows={unrealizedGainLossBreakdown}
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            estimatedAt={estimatedAt}
            presentation="strip"
            taxEstimateSummary={unrealizedGainTaxEstimateSummary}
            unrealizedGainLoss={unrealizedGainLoss}
          />
          <CashBalanceCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            currentWealth={currentWealth}
            presentation="strip"
          />
        </section>

        <DashboardKpiDetailsCard
          cashBalanceBreakdown={cashBalanceBreakdown}
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          currentWealth={currentWealth}
          estimatedAt={estimatedAt}
          taxEstimateSummary={taxEstimateSummary}
          unrealizedGainLoss={unrealizedGainLoss}
          unrealizedGainLossBreakdown={unrealizedGainLossBreakdown}
          unrealizedGainTaxEstimateSummary={unrealizedGainTaxEstimateSummary}
        />

        <section className="grid items-stretch gap-4 lg:grid-cols-2">
          <IncomeAndFeesCard
            breakdownRows={incomeBreakdown}
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            incomeAndFees={incomeAndFees}
          />
          <NetCashContributionsCard
            breakdownRows={netCashContributionBreakdown}
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            netCashContributions={netCashContributions}
          />
        </section>

        <WealthEvolutionChart
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          timeline={wealthTimeline}
        />
        <InvestmentValueChart
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          timeline={investmentValueTimeline}
        />
        <AnnualPerformanceSection
          currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
          rows={annualPerformanceRows}
          scope="portfolio"
        />

        <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AccountAllocationCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            timeline={wealthTimeline}
          />
          <AccountTypeAllocationCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            timeline={wealthTimeline}
          />
          <AssetTypeAllocationCard
            currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
            positions={positions}
            valuationSnapshots={valuationSnapshots}
          />
          <Card className="px-6 py-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <CardLabel>Comptes</CardLabel>
                <CardTitle size="lg">Comptes suivis</CardTitle>
                <CardDescription>
                  Consultez vos comptes actifs et archivés, puis gérez les
                  opérations, valorisations et soldes qui alimentent les
                  graphiques.
                </CardDescription>
              </div>
              <ActionArrowLink href={APP_ROUTES.accounts}>
                Voir les comptes
              </ActionArrowLink>
            </div>
          </Card>
        </section>
      </AppPage>
    </AppShell>
  );
}

type AccountScopedDashboardRow =
  | PortfolioPositionSummaryWithAccountId
  | PortfolioTransactionSummaryWithAccountId
  | PortfolioValuationSnapshotSummaryWithAccountId
  | PortfolioTaxLotSummary;

/**
 * Groups account-scoped dashboard rows by their parent account identifier.
 *
 * @param rows Rows returned by profile-wide portfolio repositories.
 * @returns A map keyed by portfolio account id.
 */
function groupByAccountId<T extends AccountScopedDashboardRow>(
  rows: readonly T[],
) {
  const groupedRows = new Map<string, T[]>();

  for (const row of rows) {
    const accountRows = groupedRows.get(row.portfolioAccountId) ?? [];
    accountRows.push(row);
    groupedRows.set(row.portfolioAccountId, accountRows);
  }

  return groupedRows;
}

/**
 * Converts Decimal-backed annual performance rows into serializable values for
 * the dashboard client component boundary.
 *
 * @param rows Annual performance rows returned by the pure domain helper.
 * @returns Rows with decimal values represented as plain decimal strings.
 */
function serializeAnnualPerformanceRows(
  rows: readonly PortfolioAnnualPerformanceSummary[],
): AnnualPerformanceSectionRow[] {
  return rows.map((row) => ({
    ...row,
    endValue: row.endValue?.toFixed(2) ?? null,
    endValuedAt: row.endValuedAt?.toISOString() ?? null,
    gainLossAmount: row.gainLossAmount?.toFixed(2) ?? null,
    netContributionsAmount: row.netContributionsAmount.toFixed(2),
    startValue: row.startValue?.toFixed(2) ?? null,
    startValuedAt: row.startValuedAt?.toISOString() ?? null,
  }));
}

/**
 * Keeps archived position shells out of active dashboard valuation and
 * performance calculations while preserving their account-detail history.
 *
 * @param positions Account-scoped position rows loaded for the profile.
 * @returns Only positions still followed in the active portfolio.
 */
function filterActivePortfolioPositions(
  positions: readonly PortfolioPositionSummaryWithAccountId[],
) {
  return positions.filter((position) => !position.isArchived);
}

/**
 * Removes valuation snapshots linked to archived positions from active
 * dashboard totals and charts.
 *
 * @param snapshots Account-scoped valuation snapshot rows loaded for the
 * profile.
 * @param activePositionIds Position ids retained for the active dashboard.
 * @returns Valuations attached to active positions only.
 */
function filterPortfolioValuationSnapshotsByPositionIds(
  snapshots: readonly PortfolioValuationSnapshotSummaryWithAccountId[],
  activePositionIds: ReadonlySet<string>,
) {
  return snapshots.filter((snapshot) =>
    activePositionIds.has(snapshot.portfolioPositionId),
  );
}

/**
 * Builds the account-scoped tax profile used after dashboard-level allocation
 * of carryforwards, preserving the tax years retained in method details.
 *
 * @param taxProfile Base profile loaded from the user's tax settings.
 * @param carryforwardAllocation Allocation consumed by the current account.
 * @returns Tax profile scoped to the current account estimate.
 */
function createTaxProfileWithCarryforwardAllocation(
  taxProfile: PortfolioTaxProfile,
  carryforwardAllocation: ReturnType<
    typeof allocateCapitalLossCarryforwards
  > | null,
): PortfolioTaxProfile {
  return {
    ...taxProfile,
    capitalLossCarryforwardBuckets:
      carryforwardAllocation?.allocations.map((allocation) => ({
        amountCents: allocation.allocatedCents,
        taxYear: allocation.taxYear,
      })) ?? [],
    capitalLossCarryforwardCents: carryforwardAllocation?.allocatedCents ?? 0,
  };
}

/**
 * Builds one dashboard metric row with consistent account-type wording.
 *
 * @param accountId Stable account identifier used as the row key.
 * @param accountKind Account type used for the secondary label.
 * @param accountName User-facing account name.
 * @param value Normalized money value contributed by this account.
 * @returns A compact row consumed by dashboard metric cards.
 */
function createDashboardAccountMetricBreakdownRow(
  accountId: string,
  accountKind: PortfolioAccountKind,
  accountName: string,
  value: string,
): DashboardAccountMetricBreakdownRow {
  return {
    accountId,
    accountName,
    secondaryLabel: PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind],
    value,
  };
}

/**
 * Builds one unrealized gain/loss row with gross and after-tax account values.
 *
 * @param accountId Stable account identifier used as the row key.
 * @param accountKind Account type used for the secondary label.
 * @param accountName User-facing account name.
 * @param grossValue Account-level unrealized gain/loss before tax.
 * @param afterTaxGainCents Account-level after-tax gain/loss, when estimable.
 * @param status Reliability status of the after-tax estimate.
 * @returns A compact row consumed by unrealized gain/loss detail dialogs.
 */
function createDashboardUnrealizedGainLossBreakdownRow(
  accountId: string,
  accountKind: PortfolioAccountKind,
  accountName: string,
  grossValue: string,
  afterTaxGainCents: number | null,
  status: DashboardUnrealizedGainLossBreakdownRow['status'],
): DashboardUnrealizedGainLossBreakdownRow {
  return {
    accountId,
    accountName,
    afterTaxGainCents,
    grossValue,
    secondaryLabel: PORTFOLIO_ACCOUNT_KIND_LABELS[accountKind],
    status,
  };
}

/**
 * Keeps zero-value accounts out of unrealized gain/loss breakdowns.
 *
 * @param row Account row derived for unrealized gain/loss.
 * @returns True when the row contributes a non-zero gross amount.
 */
function isNonZeroDashboardUnrealizedGainLossBreakdownRow(
  row: DashboardUnrealizedGainLossBreakdownRow,
) {
  return Number(row.grossValue) !== 0;
}

/**
 * Orders unrealized gain/loss contributors by the largest gross impact.
 *
 * @param left First account metric row.
 * @param right Second account metric row.
 * @returns Sort order for descending absolute gross contribution.
 */
function compareDashboardUnrealizedGainLossBreakdownRowsByAbsoluteValue(
  left: DashboardUnrealizedGainLossBreakdownRow,
  right: DashboardUnrealizedGainLossBreakdownRow,
) {
  return Math.abs(Number(right.grossValue)) - Math.abs(Number(left.grossValue));
}

/**
 * Keeps zero-value accounts out of compact dashboard metric breakdowns.
 *
 * @param row Account row derived for a dashboard metric.
 * @returns True when the row contributes a non-zero amount.
 */
function isNonZeroDashboardAccountMetricBreakdownRow(
  row: DashboardAccountMetricBreakdownRow,
) {
  return Number(row.value) !== 0;
}

/**
 * Orders dashboard metric contributors from the largest absolute impact to
 * the smallest so card breakdowns can be scanned quickly.
 *
 * @param left First account metric row.
 * @param right Second account metric row.
 * @returns Sort order for descending absolute contribution.
 */
function compareDashboardAccountMetricBreakdownRowsByAbsoluteValue(
  left: DashboardAccountMetricBreakdownRow,
  right: DashboardAccountMetricBreakdownRow,
) {
  return Math.abs(Number(right.value)) - Math.abs(Number(left.value));
}
