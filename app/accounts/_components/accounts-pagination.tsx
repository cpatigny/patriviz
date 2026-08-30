import Link from 'next/link';

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';

import { getAccountsListHref } from '../_services/accounts-list-query';

const ARCHIVED_ACCOUNT_LIST_STATUS = 'archived';

export type AccountsPaginationProps = {
  currentPage: number;
  pageCount: number;
  searchQuery: string;
  showsArchivedAccounts: boolean;
};

/** Renders URL-backed account pagination while retaining active filters. */
export function AccountsPagination({
  currentPage,
  pageCount,
  searchQuery,
  showsArchivedAccounts,
}: AccountsPaginationProps) {
  const pages = getAccountsPaginationPages(currentPage, pageCount);
  const status = showsArchivedAccounts
    ? ARCHIVED_ACCOUNT_LIST_STATUS
    : undefined;
  let ellipsisCount = 0;

  if (pageCount <= 1) {
    return null;
  }

  return (
    <Pagination className="pt-2">
      <PaginationContent>
        <PaginationItem>
          <AccountsPaginationLink
            ariaLabel="Page précédente"
            disabled={currentPage <= 1}
            href={getAccountsListHref({
              page: currentPage - 1,
              search: searchQuery,
              status,
            })}
            text="Précédent"
          />
        </PaginationItem>
        {pages.map((paginationPage) =>
          paginationPage === 'ellipsis' ? (
            <PaginationItem key={`ellipsis-${++ellipsisCount}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={paginationPage}>
              <AccountsPaginationLink
                ariaLabel={`Page ${paginationPage}`}
                current={paginationPage === currentPage}
                href={getAccountsListHref({
                  page: paginationPage,
                  search: searchQuery,
                  status,
                })}
                text={String(paginationPage)}
              />
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <AccountsPaginationLink
            ariaLabel="Page suivante"
            disabled={currentPage >= pageCount}
            href={getAccountsListHref({
              page: currentPage + 1,
              search: searchQuery,
              status,
            })}
            text="Suivant"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function AccountsPaginationLink({
  ariaLabel,
  current = false,
  disabled = false,
  href,
  text,
}: {
  ariaLabel?: string;
  current?: boolean;
  disabled?: boolean;
  href: string;
  text: string;
}) {
  const className =
    'inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-transparent px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:border-border aria-[current=page]:bg-app-surface-raised aria-[current=page]:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50';

  if (disabled) {
    return (
      <span aria-disabled="true" aria-label={ariaLabel} className={className}>
        {text}
      </span>
    );
  }

  return (
    <Link
      aria-current={current ? 'page' : undefined}
      aria-label={ariaLabel}
      className={className}
      href={href}
    >
      {text}
    </Link>
  );
}

function getAccountsPaginationPages(
  currentPage: number,
  pageCount: number,
): Array<number | 'ellipsis'> {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 'ellipsis', pageCount];
  }

  if (currentPage >= pageCount - 2) {
    return [1, 'ellipsis', pageCount - 2, pageCount - 1, pageCount];
  }

  return [1, 'ellipsis', currentPage, 'ellipsis', pageCount];
}
