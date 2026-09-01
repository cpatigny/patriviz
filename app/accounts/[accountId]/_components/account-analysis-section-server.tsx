import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import {
  loadAccountAnalysisServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountAnalysisSectionDeferred } from './account-analysis-section-deferred';

type AccountAnalysisSectionServerProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  profileId: string;
};

/**
 * Streams account analysis charts from shared account-detail query promises.
 */
export async function AccountAnalysisSectionServer({
  account,
  accountDetailDataPromises,
  profileId,
}: AccountAnalysisSectionServerProps) {
  const accountAnalysisData = await loadAccountAnalysisServerData({
    account,
    dataPromises: accountDetailDataPromises,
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
