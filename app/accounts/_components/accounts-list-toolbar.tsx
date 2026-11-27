/**
 * @fileoverview URL-backed status and search controls for the accounts
 * financial register.
 */

import type { ChangeEventHandler, FormEventHandler } from 'react';
import { Archive, CircleCheck, Search, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TabsLink, TabsNavigationList } from '@/components/ui/tabs';

import { getAccountsListHref } from '../_services/accounts-list-query';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';

export type AccountsListToolbarProps = {
  basePath?: string;
  activeCount: number;
  archivedCount: number;
  draftSearchQuery: string;
  isSearchPending: boolean;
  onClearSearch: () => void;
  onDraftSearchQueryChange: ChangeEventHandler<HTMLInputElement>;
  onSearchSubmit: FormEventHandler<HTMLFormElement>;
  searchQuery: string;
  showsArchivedAccounts: boolean;
  showArchivedToggle?: boolean;
};

/**
 * Renders URL-addressable account status and search controls.
 *
 * @param props Unfiltered status counts and the current list query state.
 * @returns A status tablist followed by a progressively enhanced GET search.
 */
export function AccountsListToolbar({
  basePath = '/accounts',
  activeCount,
  archivedCount,
  draftSearchQuery,
  isSearchPending,
  onClearSearch,
  onDraftSearchQueryChange,
  onSearchSubmit,
  searchQuery,
  showsArchivedAccounts,
  showArchivedToggle = true,
}: AccountsListToolbarProps) {
  const currentStatus = showsArchivedAccounts
    ? ARCHIVED_ACCOUNT_LIST_STATUS
    : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-border pt-4 xl:flex-row xl:items-center xl:justify-between">
      <TabsNavigationList
        aria-label="Statut des comptes"
        className="shrink-0"
        role="navigation"
        variant="accent"
      >
        <TabsLink
          active={!showsArchivedAccounts}
          aria-selected={undefined}
          href={getAccountsListHref({ basePath, search: searchQuery })}
          role="link"
        >
          <CircleCheck aria-hidden="true" />
          <span>Actifs</span>
          <StatusCount count={activeCount} />
        </TabsLink>
        {showArchivedToggle ? (
          <TabsLink
            active={showsArchivedAccounts}
            aria-selected={undefined}
            href={getAccountsListHref({
              basePath,
              search: searchQuery,
              status: ARCHIVED_ACCOUNT_LIST_STATUS,
            })}
            role="link"
          >
            <Archive aria-hidden="true" />
            <span>Archivés</span>
            <StatusCount count={archivedCount} />
          </TabsLink>
        ) : null}
      </TabsNavigationList>

      <form
        className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center xl:w-full xl:max-w-[36rem] xl:justify-end"
        onSubmit={onSearchSubmit}
        role="search"
      >
        {currentStatus ? (
          <input name="status" type="hidden" value={currentStatus} />
        ) : null}
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Rechercher un compte</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Rechercher un compte"
            className="min-w-0 py-2.5 pr-3 pl-10 text-base sm:text-sm"
            name="search"
            onChange={onDraftSearchQueryChange}
            placeholder="Nom, établissement, type ou catégorie"
            type="search"
            value={draftSearchQuery}
          />
        </label>
        <Button
          className="px-4 py-2.5"
          disabled={isSearchPending}
          type="submit"
          variant="outline"
        >
          {isSearchPending ? 'Recherche…' : 'Rechercher'}
        </Button>
        {searchQuery ? (
          <button
            aria-label="Effacer la recherche"
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            disabled={isSearchPending}
            onClick={onClearSearch}
            type="button"
          >
            <X aria-hidden="true" className="size-4" />
            <span>Effacer</span>
          </button>
        ) : null}
      </form>
    </div>
  );
}

function StatusCount({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-app-fill-strong px-1.5 py-0.5 font-mono text-[0.68rem] leading-none tabular-nums text-muted-foreground">
      {count}
    </span>
  );
}
