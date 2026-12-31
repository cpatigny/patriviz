'use client';

/** @fileoverview Client boundary for fictional account register tabs. */
import { PositionsSection } from '@/app/accounts/[accountId]/_components/positions-section';
import dynamic from 'next/dynamic';
import {
  ACCOUNT_DETAIL_TAB_VALUES,
  type AccountDetailTabValue,
} from '@/app/accounts/[accountId]/_components/account-detail-tab-values';
import type { PortfolioAccountSummary } from '@/lib/types/portfolio';
import type { getDemoAccountDetailData } from '../../demo-account-detail-data';

/** Load secondary tab bundles only when the visitor opens their contents. */
function loading() {
  return <p role="status">Chargement de la section…</p>;
}
const TransactionsSection = dynamic(
  () =>
    import('@/app/accounts/[accountId]/_components/transactions-section').then(
      (m) => m.TransactionsSection,
    ),
  { loading },
);
const ValuationHistorySection = dynamic(
  () =>
    import('@/app/accounts/[accountId]/_components/valuations-section').then(
      (m) => m.ValuationHistorySection,
    ),
  { loading },
);
const AccountFiscalCard = dynamic(
  () =>
    import('@/app/accounts/[accountId]/_tax/account-fiscal-card').then(
      (m) => m.AccountFiscalCard,
    ),
  { loading },
);

type DemoAccountActivePanelProps = {
  account: PortfolioAccountSummary;
  detail: NonNullable<ReturnType<typeof getDemoAccountDetailData>>;
  tab: AccountDetailTabValue;
};

export function DemoAccountActivePanel({
  account,
  detail,
  tab,
}: DemoAccountActivePanelProps) {
  if (tab === ACCOUNT_DETAIL_TAB_VALUES.transactions) {
    return (
      <TransactionsSection
        accountId={account.id}
        accountKind={account.kind}
        positions={detail.positions}
        readOnly
        transactions={detail.transactions}
      />
    );
  }
  if (tab === ACCOUNT_DETAIL_TAB_VALUES.valuations) {
    return (
      <ValuationHistorySection
        accountId={account.id}
        accountKind={account.kind}
        currency={account.currency}
        positions={detail.positions}
        readOnly
        valuationSnapshots={detail.valuationSnapshots}
      />
    );
  }
  if (tab === ACCOUNT_DETAIL_TAB_VALUES.fiscal) {
    return (
      <AccountFiscalCard
        account={account}
        positions={detail.positions}
        readOnly
        taxLots={[]}
      />
    );
  }
  const latestPositionValuations = new Map(
    detail.latestPositionValuations.map((item) => [
      item.portfolioPositionId,
      item,
    ]),
  );
  return (
    <PositionsSection
      accountId={account.id}
      accountKind={account.kind}
      currency={account.currency}
      latestPositionValuations={latestPositionValuations}
      positions={detail.positions}
      readOnly
    />
  );
}
