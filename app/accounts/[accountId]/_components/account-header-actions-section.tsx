import { MoreVertical } from 'lucide-react';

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
  presentation?: 'default' | 'mobileMenu' | 'mobilePrimaryAction';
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
  presentation = 'default',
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

  if (presentation === 'mobilePrimaryAction') {
    if (account.isArchived) {
      return null;
    }

    return (
      <div className="sm:hidden">
        <PortfolioImportDialog
          accountId={account.id}
          canUsePortfolioImports={canUsePortfolioImports}
          currentPlan={currentPlan}
          triggerPresentation="compactSurface"
        />
      </div>
    );
  }

  if (presentation === 'mobileMenu') {
    if (account.isArchived) {
      return null;
    }

    return (
      <AccountHeaderMobileActionsMenu
        account={account}
        earliestHistoricalDataDate={
          accountDetailData.earliestHistoricalDataDate
        }
        hasLinkedData={accountHasLinkedData}
      />
    );
  }

  if (account.isArchived) {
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

  return (
    <div className="hidden flex-row flex-wrap items-center justify-start gap-3 sm:flex sm:justify-end">
      <PortfolioImportDialog
        accountId={account.id}
        canUsePortfolioImports={canUsePortfolioImports}
        currentPlan={currentPlan}
        triggerPresentation="compactSurface"
      />
      <div className="hidden sm:block">
        <EditPortfolioAccountDialog
          account={account}
          earliestHistoricalDataDate={
            accountDetailData.earliestHistoricalDataDate
          }
          hasLinkedData={accountHasLinkedData}
        />
      </div>
      <div className="hidden sm:block">
        <ArchivePortfolioAccountButton accountId={account.id} />
      </div>
    </div>
  );
}

function AccountHeaderMobileActionsMenu({
  account,
  earliestHistoricalDataDate,
  hasLinkedData,
}: {
  account: PortfolioAccountDetail;
  earliestHistoricalDataDate: Date | null;
  hasLinkedData: boolean;
}) {
  return (
    <div className="shrink-0 sm:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Ouvrir les actions du compte"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-transparent bg-secondary text-zinc-200 shadow-none transition-colors hover:bg-app-fill-hover hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
        >
          <MoreVertical aria-hidden="true" className="h-4 w-4" />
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
