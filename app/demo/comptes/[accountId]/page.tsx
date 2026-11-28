import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AccountAnalysisSectionView } from '@/app/accounts/[accountId]/_components/account-analysis-section';
import { AccountDetailHeader } from '@/app/accounts/[accountId]/_components/account-detail-header';
import { AccountDetailNavigation } from '@/app/accounts/[accountId]/_components/account-detail-navigation';
import { AccountDetailOverview } from '@/app/accounts/[accountId]/_components/account-detail-overview';
import {
  parseAccountDetailTabSearchParam,
  resolveAccountDetailTabForAccount,
} from '@/app/accounts/[accountId]/_components/account-detail-tab-values';
import { AccountSummaryCards } from '@/app/accounts/[accountId]/_components/account-summary-cards';
import { AppPage } from '@/components/app/app-page';
import { APP_ROUTES } from '@/lib/constants/routes';
import { getDemoAccountDetailData } from '../../demo-account-detail-data';
import { demoAccounts } from '../../demo-accounts';
import { getDemoPortfolioAccount } from '../../demo-register-data';
import { DemoShell } from '../../demo-shell';
import { DemoAccountActivePanel } from './demo-account-active-panel';

export const metadata: Metadata = {
  title: 'Compte de démonstration',
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  return demoAccounts.map((account) => ({ accountId: account.id }));
}

/** Shows the real read-only account views with fictional local records only. */
export default async function DemoAccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ accountId: string }>;
  searchParams?: Promise<{ tab?: string | string[] }>;
}) {
  const { accountId } = await params;
  const account = getDemoPortfolioAccount(accountId);
  const detail = getDemoAccountDetailData(accountId);
  if (!account || !detail) notFound();

  const activeTab = resolveAccountDetailTabForAccount(
    parseAccountDetailTabSearchParam((await searchParams) ?? {}),
    account.kind,
  );
  const analysis = (
    <AccountAnalysisSectionView
      accountId={account.id}
      accountKind={account.kind}
      annualPerformanceRows={[]}
      chartData={{
        accountValuationTimeline: detail.timeline,
        accountValuationTimelineError: null,
        accountValuationTimelineLoading: false,
        investmentValueTimeline: [],
        investmentValueTimelineError: null,
        investmentValueTimelineLoading: false,
      }}
      currency={account.currency}
      hasAnyValuationSnapshots
      positions={detail.positions}
    />
  );

  const gain = detail.account.value - detail.account.invested;
  return (
    <DemoShell>
      <AppPage className="gap-5 lg:gap-5 lg:py-6">
        <AccountDetailHeader
          account={account}
          actions={
            <span className="text-xs text-muted-foreground">
              Démo · Lecture seule
            </span>
          }
          backHref={APP_ROUTES.demoAccounts}
          description={
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              {detail.account.description}
            </p>
          }
          helpTrigger={null}
        />
        <AccountDetailOverview
          summary={
            <AccountSummaryCards
              account={account}
              accountCashBalance={detail.cashBalance}
              accountUnrealizedGainLoss={{
                amount: gain.toFixed(2),
                costBasisTotal: detail.account.invested.toFixed(2),
                currentValueTotal: detail.account.value.toFixed(2),
                excludedCashAccountNames: [],
                excludedCashValueTotal: '0.00',
                excludedUnmeasurablePositions: [],
                excludedUnmeasurablePositionsCount: 0,
                excludedUnmeasurableValueTotal: '0.00',
                rate: gain / detail.account.invested,
              }}
              accountUnrealizedGainTaxEstimate={null}
              estimatedAt={new Date('2026-07-12T12:00:00.000Z')}
              latestAccountValuation={detail.timeline[0] ?? null}
            />
          }
          analysis={analysis}
        />
        <AccountDetailNavigation
          accountKind={account.kind}
          activePanel={
            <DemoAccountActivePanel
              account={account}
              detail={detail}
              tab={activeTab}
            />
          }
          initialTab={activeTab}
        />
      </AppPage>
    </DemoShell>
  );
}
