/**
 * @fileoverview Distinct first-run, archived, and search-empty states for the
 * accounts financial register.
 */

import { Archive, SearchX, WalletCards } from 'lucide-react';
import type { ReactNode } from 'react';

import { ActionButton, ActionLink } from '@/components/ui/action';
import type { BillingPlan } from '@/lib/billing/billing-plans';

import { AddPortfolioAccountDialog } from '../add-portfolio-account-dialog';
import { getAccountsListHref } from '../_services/accounts-list-query';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';

export type AccountsEmptyStateProps = {
  currentPlan?: BillingPlan;
  hasSearchQuery: boolean;
  onClearSearch?: () => void;
  portfolioAccountLimitReached: boolean;
  searchQuery: string;
  showsArchivedAccounts: boolean;
};

/**
 * Renders the recovery action appropriate to the current empty list state.
 *
 * @param props Current list query plus the existing account-creation quota.
 * @returns A search reset, neutral archive message, or first-account action.
 */
export function AccountsEmptyState({
  currentPlan,
  hasSearchQuery,
  onClearSearch,
  portfolioAccountLimitReached,
  searchQuery,
  showsArchivedAccounts,
}: AccountsEmptyStateProps) {
  if (hasSearchQuery) {
    return (
      <EmptyStateLayout
        description="Modifiez les termes recherchés ou effacez le filtre pour retrouver l’ensemble des comptes de ce statut."
        icon={<SearchX aria-hidden="true" className="size-5" />}
        title={`Aucun compte ne correspond à « ${searchQuery} »`}
      >
        {onClearSearch ? (
          <ActionButton onClick={onClearSearch} variant="surface">
            Effacer la recherche
          </ActionButton>
        ) : (
          <ActionLink
            href={getAccountsListHref({
              status: showsArchivedAccounts
                ? ARCHIVED_ACCOUNT_LIST_STATUS
                : undefined,
            })}
            variant="surface"
          >
            Effacer la recherche
          </ActionLink>
        )}
      </EmptyStateLayout>
    );
  }

  if (showsArchivedAccounts) {
    return (
      <EmptyStateLayout
        description="Les comptes que vous archivez restent disponibles ici pour être consultés ou restaurés."
        icon={<Archive aria-hidden="true" className="size-5" />}
        title="Aucun compte archivé"
      />
    );
  }

  return (
    <EmptyStateLayout
      description="Ajoutez votre première enveloppe pour commencer à structurer et suivre votre patrimoine."
      icon={<WalletCards aria-hidden="true" className="size-5" />}
      title="Aucun compte créé pour le moment"
    >
      <AddPortfolioAccountDialog
        {...(currentPlan ? { currentPlan } : {})}
        portfolioAccountLimitReached={portfolioAccountLimitReached}
      />
    </EmptyStateLayout>
  );
}

function EmptyStateLayout({
  children,
  description,
  icon,
  title,
}: {
  children?: ReactNode;
  description: string;
  icon: ReactNode;
  title: string;
}) {
  return (
    <section className="border-y border-border py-10 sm:py-12">
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <span className="flex size-10 items-center justify-center rounded-xl bg-app-fill-strong text-muted-foreground">
          {icon}
        </span>
        <h2 className="mt-4 max-w-full text-balance text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {title}
        </h2>
        <p className="mt-2 max-w-[65ch] text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
          {description}
        </p>
        {children ? (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {children}
          </div>
        ) : null}
      </div>
    </section>
  );
}
