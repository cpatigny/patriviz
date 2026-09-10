import { ChevronDown, MoreVertical } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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
  type AccountDetailServerDataLoaders,
} from '../_services/account-detail-server-data';
import { PortfolioImportDialog } from './portfolio-import-dialog';
import type { getProfileBillingUsage } from '@/lib/billing/billing-usage';

type AccountHeaderActionsSectionProps = {
  account: PortfolioAccountDetail;
  accountDeletionBlockingDataCountPromise: Promise<number>;
  accountDetailDataLoaders: AccountDetailServerDataLoaders;
  billingUsagePromise: ReturnType<typeof getProfileBillingUsage>;
};

/**
 * Renders account-level mutation controls after linked-data constraints are
 * known.
 */
export async function AccountHeaderActionsSection({
  account,
  accountDeletionBlockingDataCountPromise,
  accountDetailDataLoaders,
  billingUsagePromise,
}: AccountHeaderActionsSectionProps) {
  if (account.isArchived) {
    const accountDeletionBlockingDataCount =
      await accountDeletionBlockingDataCountPromise;
    const accountDeletionBlocked = accountDeletionBlockingDataCount > 0;

    return (
      <div className="flex flex-col items-start gap-3 sm:items-end">
        <div className="flex flex-row flex-wrap items-center justify-start gap-3 sm:justify-end">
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

  const [accountDetailData, accountDeletionBlockingDataCount, billingUsage] =
    await Promise.all([
      loadAccountHeaderActionsServerData({
        dataLoaders: accountDetailDataLoaders,
      }),
      accountDeletionBlockingDataCountPromise,
      billingUsagePromise,
    ]);
  const currentPlan = billingUsage.entitlements.accessPlan;
  const canUsePortfolioImports =
    billingUsage.entitlements.portfolioImportsIncluded;
  const accountHasLinkedData =
    accountDetailData.positionShells.length > 0 ||
    accountDetailData.hasAnyTransactions ||
    accountDetailData.hasAnyValuationSnapshots;
  const accountDeletionBlocked = accountDeletionBlockingDataCount > 0;

  return (
    <div
      data-testid="account-header-actions"
      className="flex flex-row flex-wrap items-center gap-2 sm:justify-end sm:gap-3"
    >
      <PortfolioImportDialog
        accountId={account.id}
        accountKind={account.kind}
        canUsePortfolioImports={canUsePortfolioImports}
        currentPlan={currentPlan}
        triggerPresentation="primary"
        triggerClassName="max-sm:min-h-11 max-sm:w-auto max-sm:border-border max-sm:bg-secondary max-sm:px-3 max-sm:text-foreground max-sm:hover:bg-app-fill-hover"
      />
      <AccountHeaderSecondaryActionsMenu
        account={account}
        earliestHistoricalDataDate={
          accountDetailData.earliestHistoricalDataDate
        }
        hasLinkedData={accountHasLinkedData}
      />
    </div>
  );
}

function AccountHeaderSecondaryActionsMenu({
  account,
  earliestHistoricalDataDate,
  hasLinkedData,
}: {
  account: PortfolioAccountDetail;
  earliestHistoricalDataDate: Date | null;
  hasLinkedData: boolean;
}) {
  return (
    <div className="shrink-0">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Ouvrir les actions du compte — Gérer"
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-3 text-sm font-medium text-foreground shadow-none transition-colors hover:bg-app-fill-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-action-primary-ring)] sm:h-10 sm:w-10 sm:border-transparent sm:px-0"
        >
          <span className="sm:hidden">Gérer</span>
          <ChevronDown aria-hidden="true" className="size-4 sm:hidden" />
          <MoreVertical
            aria-hidden="true"
            className="hidden h-4 w-4 sm:block"
          />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="min-w-52" keepMounted>
          <EditPortfolioAccountDialog
            account={account}
            earliestHistoricalDataDate={earliestHistoricalDataDate}
            hasLinkedData={hasLinkedData}
            presentation="menuItem"
          />
          <ArchivePortfolioAccountButton
            accountId={account.id}
            presentation="menuItem"
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
