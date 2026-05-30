import { ArchivePortfolioAccountButton } from '../../archive-portfolio-account-button';
import {
  DeletePortfolioAccountButton,
  DeletePortfolioAccountLinkedDataWarning,
} from '../../delete-portfolio-account-button';
import { EditPortfolioAccountDialog } from '../../edit-portfolio-account-dialog';
import { RestorePortfolioAccountButton } from '../../restore-portfolio-account-button';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import {
  loadAccountHeaderActionsServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import { PortfolioImportDialog } from './portfolio-import-dialog';
import type { BillingPlan } from '@/lib/billing/billing-plans';

type AccountHeaderActionsSectionProps = {
  account: PortfolioAccountDetail;
  accountDeletionBlockingDataCountPromise: Promise<number>;
  accountDetailDataPromises: AccountDetailServerDataPromises;
  canUsePortfolioImports: boolean;
  currentPlan: BillingPlan;
};

/**
 * Renders account-level mutation controls after linked-data constraints are
 * known.
 */
export async function AccountHeaderActionsSection({
  account,
  accountDeletionBlockingDataCountPromise,
  accountDetailDataPromises,
  canUsePortfolioImports,
  currentPlan,
}: AccountHeaderActionsSectionProps) {
  const [accountDetailData, accountDeletionBlockingDataCount] =
    await Promise.all([
      loadAccountHeaderActionsServerData({
        dataPromises: accountDetailDataPromises,
      }),
      accountDeletionBlockingDataCountPromise,
    ]);
  const accountHasLinkedData =
    accountDetailData.positionShells.length > 0 ||
    accountDetailData.hasAnyTransactions ||
    accountDetailData.hasAnyValuationSnapshots;
  const accountDeletionBlocked = accountDeletionBlockingDataCount > 0;

  if (account.isArchived) {
    return (
      <div className="flex flex-col items-start gap-3 sm:items-end">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <RestorePortfolioAccountButton accountId={account.id} />
          <DeletePortfolioAccountButton
            accountId={account.id}
            accountName={account.name}
            hasLinkedData={accountDeletionBlocked}
            redirectToArchivedAccounts
            showLinkedDataWarning={false}
          />
        </div>
        {accountDeletionBlocked ? (
          <DeletePortfolioAccountLinkedDataWarning className="max-w-md" />
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
      <PortfolioImportDialog
        accountId={account.id}
        canUsePortfolioImports={canUsePortfolioImports}
        currentPlan={currentPlan}
        triggerPresentation="compactSurface"
      />
      <EditPortfolioAccountDialog
        account={account}
        hasLinkedData={accountHasLinkedData}
      />
      <ArchivePortfolioAccountButton accountId={account.id} />
    </div>
  );
}
