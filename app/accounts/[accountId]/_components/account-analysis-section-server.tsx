import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import {
  loadAccountAnalysisServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountAnalysisSectionDeferred } from './account-analysis-section-deferred';

type AccountAnalysisSectionServerProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
};

/**
 * Streams account analysis charts from shared account-detail query promises.
 */
export async function AccountAnalysisSectionServer({
  account,
  accountDetailDataPromises,
}: AccountAnalysisSectionServerProps) {
  const accountAnalysisData = await loadAccountAnalysisServerData({
    account,
    dataPromises: accountDetailDataPromises,
  });

  return (
    <AccountAnalysisSectionDeferred
      accountKind={account.kind}
      accountValuationTimeline={accountAnalysisData.accountValuationTimeline}
      annualPerformanceRows={accountAnalysisData.annualPerformanceRows}
      currency={account.currency}
      hasAnyValuationSnapshots={accountAnalysisData.hasAnyValuationSnapshots}
      investmentValueTimeline={accountAnalysisData.investmentValueTimeline}
      positions={accountAnalysisData.positions}
    />
  );
}
