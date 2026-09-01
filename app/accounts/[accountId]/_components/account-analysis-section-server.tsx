import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import {
  loadAccountAnalysisServerData,
  type AccountDetailServerDataLoaders,
} from '../_services/account-detail-server-data';
import { AccountAnalysisSectionDeferred } from './account-analysis-section-deferred';

type AccountAnalysisSectionServerProps = {
  account: PortfolioAccountDetail;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  profileId: string;
};

/**
 * Streams aggregate-first account analysis charts from shared account-detail
 * loaders, retaining the service-owned historical fallback.
 */
export async function AccountAnalysisSectionServer({
  account,
  accountDetailDataLoaders,
  profileId,
}: AccountAnalysisSectionServerProps) {
  const accountAnalysisData = await loadAccountAnalysisServerData({
    account,
    dataLoaders: accountDetailDataLoaders,
    profileId,
  });

  return (
    <AccountAnalysisSectionDeferred
      accountId={account.id}
      accountKind={account.kind}
      annualPerformanceRows={accountAnalysisData.annualPerformanceRows}
      chartDataVersion={accountAnalysisData.chartDataVersion}
      currency={account.currency}
      hasAnyValuationSnapshots={accountAnalysisData.hasAnyValuationSnapshots}
      initialAccountValuationTimeline={
        accountAnalysisData.accountValuationTimeline
      }
      positions={accountAnalysisData.positions}
      realizedGainLoss={accountAnalysisData.realizedGainLoss}
    />
  );
}
