/**
 * @fileoverview URL-backed status and search controls for the accounts
 * financial register.
 */

import { Archive, CircleCheck, Search, X } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TabsLink, TabsNavigationList } from '@/components/ui/tabs';

import { getAccountsListHref } from '../_services/accounts-list-query';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';

export type AccountsListToolbarProps = {
  activeCount: number;
  archivedCount: number;
  searchQuery: string;
  showsArchivedAccounts: boolean;
};

/**
 * Renders URL-addressable account status and search controls.
 *
 * @param props Unfiltered status counts and the current list query state.
 * @returns A status tablist followed by a progressively enhanced GET search.
 */
export function AccountsListToolbar({
  activeCount,
  archivedCount,
  searchQuery,
  showsArchivedAccounts,
}: AccountsListToolbarProps) {
  const currentStatus = showsArchivedAccounts
    ? ARCHIVED_ACCOUNT_LIST_STATUS
    : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-3 border-y border-border py-4 xl:flex-row xl:items-center xl:justify-between">
      <TabsNavigationList
        aria-label="Statut des comptes"
        className="shrink-0"
        role="navigation"
        variant="accent"
      >
        <TabsLink
          active={!showsArchivedAccounts}
          aria-selected={undefined}
          href={getAccountsListHref({ search: searchQuery })}
          role={undefined}
        >
          <CircleCheck aria-hidden="true" />
          <span>Actifs</span>
          <StatusCount count={activeCount} />
        </TabsLink>
        <TabsLink
          active={showsArchivedAccounts}
          aria-selected={undefined}
          href={getAccountsListHref({
            search: searchQuery,
            status: ARCHIVED_ACCOUNT_LIST_STATUS,
          })}
          role={undefined}
        >
          <Archive aria-hidden="true" />
          <span>Archivés</span>
          <StatusCount count={archivedCount} />
        </TabsLink>
      </TabsNavigationList>

      <form
        action="/accounts"
        className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center xl:w-full xl:max-w-[36rem] xl:justify-end"
        method="get"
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
            defaultValue={searchQuery}
            name="search"
            placeholder="Nom, établissement, type ou catégorie"
            type="search"
          />
        </label>
        <Button className="px-4 py-2.5" type="submit" variant="outline">
          Rechercher
        </Button>
        {searchQuery ? (
          <Link
            aria-label="Effacer la recherche"
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            href={getAccountsListHref({ status: currentStatus })}
          >
            <X aria-hidden="true" className="size-4" />
            <span>Effacer</span>
          </Link>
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
