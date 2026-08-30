'use client';

import { type FormEvent, type ReactNode, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { cn } from '@/lib/utils';

import { getAccountsListHref } from '../_services/accounts-list-query';
import {
  AccountsEmptyState,
  type AccountsEmptyStateProps,
} from './accounts-empty-state';
import { AccountsListToolbar } from './accounts-list-toolbar';
import { AccountsRegisterSkeleton } from './accounts-register-skeleton';

type AccountsListInteractiveRegionProps = {
  activeCount: number;
  archivedCount: number;
  children?: ReactNode;
  emptyStateProps?: Omit<AccountsEmptyStateProps, 'onClearSearch'>;
  searchQuery: string;
  showsArchivedAccounts: boolean;
};

/**
 * Keeps account search transitions local to the register while preserving
 * server-rendered, URL-addressable results.
 */
export function AccountsListInteractiveRegion({
  activeCount,
  archivedCount,
  children,
  emptyStateProps,
  searchQuery,
  showsArchivedAccounts,
}: AccountsListInteractiveRegionProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [draftSearchQuery, setDraftSearchQuery] = useState(searchQuery);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [isTransitionPending, startTransition] = useTransition();
  const currentStatus = showsArchivedAccounts ? 'archived' : undefined;
  const displayedHref = getAccountsListHref({
    search: searchParams.get('search') ?? undefined,
    status: searchParams.get('status') === 'archived' ? 'archived' : undefined,
  });
  const isSearchPending =
    isTransitionPending ||
    (pendingHref !== null && pendingHref !== displayedHref);

  function navigate(nextHref: string) {
    if (nextHref === displayedHref) {
      setPendingHref(null);
      return;
    }

    setPendingHref(nextHref);
    startTransition(() => {
      router.replace(nextHref, { scroll: false });
    });
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuery = draftSearchQuery.trim();
    navigate(
      getAccountsListHref({
        search: normalizedQuery,
        status: currentStatus,
      }),
    );
  }

  function handleClearSearch() {
    setDraftSearchQuery('');
    navigate(getAccountsListHref({ status: currentStatus }));
  }

  return (
    <>
      <AccountsListToolbar
        activeCount={activeCount}
        archivedCount={archivedCount}
        draftSearchQuery={draftSearchQuery}
        isSearchPending={isSearchPending}
        onClearSearch={handleClearSearch}
        onDraftSearchQueryChange={(event) =>
          setDraftSearchQuery(event.target.value)
        }
        onSearchSubmit={handleSearchSubmit}
        searchQuery={searchQuery}
        showsArchivedAccounts={showsArchivedAccounts}
      />

      <div
        aria-busy={isSearchPending}
        className="relative min-h-40"
        data-testid="accounts-register-transition"
      >
        <div
          aria-hidden={isSearchPending ? true : undefined}
          className={cn(
            'transition-opacity duration-200 motion-reduce:transition-none',
            isSearchPending && 'pointer-events-none opacity-20',
          )}
          inert={isSearchPending ? true : undefined}
        >
          {emptyStateProps ? (
            <AccountsEmptyState
              {...emptyStateProps}
              onClearSearch={handleClearSearch}
            />
          ) : (
            children
          )}
        </div>
        {isSearchPending ? (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 z-10 bg-background/90"
          >
            <AccountsRegisterSkeleton />
          </div>
        ) : null}
        <span className="sr-only" aria-live="polite">
          {isSearchPending ? 'Mise à jour de la liste des comptes…' : ''}
        </span>
      </div>
    </>
  );
}
