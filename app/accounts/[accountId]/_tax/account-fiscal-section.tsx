import type { PortfolioAccountDetail } from '@/lib/types/portfolio';

import {
  loadAccountFiscalServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { AccountFiscalCardServer } from './account-fiscal-card-server';

type AccountFiscalSectionProps = {
  account: PortfolioAccountDetail;
  accountDetailDataPromises: AccountDetailServerDataPromises;
};

/**
 * Renders fiscal account data from the shared account detail server payload.
 */
export async function AccountFiscalSection({
  account,
  accountDetailDataPromises,
}: AccountFiscalSectionProps) {
  const accountDetailData = await loadAccountFiscalServerData({
    dataPromises: accountDetailDataPromises,
  });

  return (
    <AccountFiscalCardServer
      account={account}
      positions={accountDetailData.positionShells}
      readOnly={account.isArchived}
      taxLots={accountDetailData.taxLots}
    />
  );
}
