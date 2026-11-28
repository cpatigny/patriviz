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
  basePath?: string;
  activeCount: number;
  archivedCount: number;
  children?: ReactNode;
  emptyStateProps?: Omit<AccountsEmptyStateProps, 'onClearSearch'> | undefined;
  searchQuery: string;
  showsArchivedAccounts: boolean;
  showArchivedToggle?: boolean;
};

/**
 * Keeps account search transitions local to the register while preserving
 * server-rendered, URL-addressable results.
 */
export function AccountsListInteractiveRegion({
  basePath = '/accounts',
  activeCount,
  archivedCount,
  children,
  emptyStateProps,
  searchQuery,
  showsArchivedAccounts,
  showArchivedToggle = true,
}: AccountsListInteractiveRegionProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [draftSearchQuery, setDraftSearchQuery] = useState(searchQuery);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [isTransitionPending, startTransition] = useTransition();
  const currentStatus = showsArchivedAccounts ? 'archived' : undefined;
  const displayedHref = getAccountsListHref({
    basePath,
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
        basePath,
        search: normalizedQuery,
        status: currentStatus,
      }),
    );
  }

  function handleClearSearch() {
    setDraftSearchQuery('');
    navigate(getAccountsListHref({ basePath, status: currentStatus }));
  }

  return (
    <>
      <AccountsListToolbar
        basePath={basePath}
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
        showArchivedToggle={showArchivedToggle}
      />

      <AccountsListResults
        emptyStateProps={emptyStateProps}
        isSearchPending={isSearchPending}
        onClearSearch={handleClearSearch}
      >
        {children}
      </AccountsListResults>
    </>
  );
}

function AccountsListResults({
  children,
  emptyStateProps,
  isSearchPending,
  onClearSearch,
}: {
  children?: ReactNode;
  emptyStateProps?: Omit<AccountsEmptyStateProps, 'onClearSearch'> | undefined;
  isSearchPending: boolean;
  onClearSearch: () => void;
}) {
  return (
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
            onClearSearch={onClearSearch}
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
  );
}
