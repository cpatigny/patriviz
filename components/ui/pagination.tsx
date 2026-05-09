/**
 * @fileoverview Base UI-compatible pagination primitives and a stateful
 * control used by local client-side tables.
 */

import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import type { ComponentProps } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Provides the navigation landmark for pagination controls.
 */
function Pagination({ className, ...props }: ComponentProps<'nav'>) {
  return (
    <nav
      aria-label="pagination"
      data-slot="pagination"
      className={cn('flex w-full justify-center', className)}
      {...props}
    />
  );
}

/**
 * Wraps pagination items in a horizontal list.
 */
function PaginationContent({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn('flex flex-row items-center gap-1', className)}
      {...props}
    />
  );
}

/**
 * Renders one pagination list item.
 */
function PaginationItem({ ...props }: ComponentProps<'li'>) {
  return <li data-slot="pagination-item" {...props} />;
}

type PaginationButtonProps = ComponentProps<typeof Button> & {
  isActive?: boolean;
};

/**
 * Renders one numbered pagination button.
 */
function PaginationButton({
  className,
  isActive,
  variant,
  ...props
}: PaginationButtonProps) {
  return (
    <Button
      aria-current={isActive ? 'page' : undefined}
      data-active={isActive}
      data-slot="pagination-button"
      size="default"
      variant={variant ?? 'surfaceGhost'}
      className={cn(
        'size-8 rounded-lg border-transparent p-0 leading-none data-[active=true]:border-white/10 data-[active=true]:bg-app-surface-raised data-[active=true]:text-white',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Renders the previous-page pagination button.
 */
function PaginationPrevious({
  className,
  text = 'Précédent',
  ...props
}: PaginationButtonProps & { text?: string }) {
  return (
    <Button
      aria-label="Page précédente"
      data-slot="pagination-previous"
      size="default"
      variant="surfaceGhost"
      className={cn('rounded-lg px-3 py-2.5 leading-none', className)}
      {...props}
    >
      <ChevronLeft className="size-4" />
      <span className="hidden sm:block">{text}</span>
    </Button>
  );
}

/**
 * Renders the next-page pagination button.
 */
function PaginationNext({
  className,
  text = 'Suivant',
  ...props
}: PaginationButtonProps & { text?: string }) {
  return (
    <Button
      aria-label="Page suivante"
      data-slot="pagination-next"
      size="default"
      variant="surfaceGhost"
      className={cn('rounded-lg px-3 py-2.5 leading-none', className)}
      {...props}
    >
      <span className="hidden sm:block">{text}</span>
      <ChevronRight className="size-4" />
    </Button>
  );
}

/**
 * Renders the non-interactive skipped-pages indicator.
 */
function PaginationEllipsis({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      aria-hidden="true"
      data-slot="pagination-ellipsis"
      className={cn('flex size-7 items-center justify-center', className)}
      {...props}
    >
      <MoreHorizontal className="size-4 text-muted-foreground" />
      <span className="sr-only">Plus de pages</span>
    </span>
  );
}

type PaginationControlProps = {
  currentPage: number;
  onPageChange: (page: number) => void;
  pageCount: number;
};

/**
 * Renders stateful pagination controls for client-side table pagination.
 *
 * @param props Current page, total page count, and page-change handler.
 * @returns Accessible previous/next/page controls.
 */
function PaginationControl({
  currentPage,
  onPageChange,
  pageCount,
}: PaginationControlProps) {
  const pages = getPaginationPages(currentPage, pageCount);

  if (pageCount <= 1) {
    return null;
  }

  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
          />
        </PaginationItem>

        {pages.map((page, index) =>
          page === 'ellipsis' ? (
            <PaginationItem key={`ellipsis-${index}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={page}>
              <PaginationButton
                aria-label={`Page ${page}`}
                isActive={page === currentPage}
                onClick={() => onPageChange(page)}
              >
                {page}
              </PaginationButton>
            </PaginationItem>
          ),
        )}

        <PaginationItem>
          <PaginationNext
            disabled={currentPage >= pageCount}
            onClick={() => onPageChange(currentPage + 1)}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function getPaginationPages(
  currentPage: number,
  pageCount: number,
): Array<number | 'ellipsis'> {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', pageCount];
  }

  if (currentPage >= pageCount - 3) {
    return [
      1,
      'ellipsis',
      pageCount - 4,
      pageCount - 3,
      pageCount - 2,
      pageCount - 1,
      pageCount,
    ];
  }

  return [
    1,
    'ellipsis',
    currentPage - 1,
    currentPage,
    currentPage + 1,
    'ellipsis',
    pageCount,
  ];
}

export {
  Pagination,
  PaginationButton,
  PaginationContent,
  PaginationControl,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
};
export type { PaginationControlProps };
