import { DeletePortfolioAccountLinkedDataWarning } from '../../delete-portfolio-account-button';
import type { PortfolioAccountDetail } from '@/lib/types/portfolio';
import {
  loadAccountHeaderActionsServerData,
  type AccountDetailServerDataPromises,
} from '../_services/account-detail-server-data';
import {
  ArchivePortfolioAccountButtonDeferred,
  DeletePortfolioAccountButtonDeferred,
  EditPortfolioAccountDialogDeferred,
  PortfolioImportDialogDeferred,
  RestorePortfolioAccountButtonDeferred,
} from './deferred-account-workflow-dialogs';

type AccountHeaderActionsSectionProps = {
  account: PortfolioAccountDetail;
  accountDeletionBlockingDataCountPromise: Promise<number>;
  accountDetailDataPromises: AccountDetailServerDataPromises;
};

/**
 * Renders account-level mutation controls after linked-data constraints are
 * known.
 */
export async function AccountHeaderActionsSection({
  account,
  accountDeletionBlockingDataCountPromise,
  accountDetailDataPromises,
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
          <RestorePortfolioAccountButtonDeferred accountId={account.id} />
          <DeletePortfolioAccountButtonDeferred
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
      <PortfolioImportDialogDeferred
        accountId={account.id}
        triggerPresentation="compactSurface"
      />
      <EditPortfolioAccountDialogDeferred
        account={account}
        hasLinkedData={accountHasLinkedData}
      />
      <ArchivePortfolioAccountButtonDeferred accountId={account.id} />
    </div>
  );
}
