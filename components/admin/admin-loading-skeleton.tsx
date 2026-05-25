/**
 * @fileoverview Shared loading skeletons for admin read-model pages that
 * render responsive mobile lists and desktop tables.
 */

import { CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';

const ADMIN_TABLE_HEADER_ACTION_KEYS = ['primary', 'secondary', 'tertiary'];

type AdminTableLoadingSkeletonProps = {
  actionWidths?: string[];
  columnWidths: string[];
  desktopShowFromClassName: string;
  mobileHideFromClassName: string;
  rows?: number;
};

/**
 * Renders an admin table/list loading section shaped like {@link AdminTableCard}
 * plus the responsive list and desktop table used by admin data pages.
 *
 * @param actionWidths Width classes for right-aligned header action skeletons.
 * @param columnWidths Width classes for desktop table column placeholders.
 * @param desktopShowFromClassName Responsive class showing the desktop table.
 * @param mobileHideFromClassName Responsive class hiding the mobile list.
 * @param rows Number of placeholder data rows.
 * @returns Loading UI for admin table-driven pages.
 */
export function AdminTableLoadingSkeleton({
  actionWidths = ['w-24'],
  columnWidths,
  desktopShowFromClassName,
  mobileHideFromClassName,
  rows = 5,
}: AdminTableLoadingSkeletonProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <CardLabel>
            <Skeleton className="h-4 w-28 rounded-full" />
          </CardLabel>
          <div className="space-y-2">
            <CardTitle size="xl">
              <Skeleton className="h-8 w-64 max-w-full rounded-full" />
            </CardTitle>
            <CardDescription className="max-w-2xl space-y-2">
              <Skeleton className="h-4 w-96 max-w-full rounded-full" />
              <Skeleton className="h-4 w-72 max-w-full rounded-full" />
            </CardDescription>
          </div>
        </div>

        <div className="flex w-full flex-col items-start gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          {actionWidths.map((width, index) => (
            <Skeleton
              key={ADMIN_TABLE_HEADER_ACTION_KEYS[index] ?? `action-${width}`}
              className={`h-10 ${width} rounded-xl`}
            />
          ))}
        </div>
      </div>

      <AdminResponsiveListLoadingSkeleton
        hideFromClassName={mobileHideFromClassName}
        rows={rows}
      />
      <AdminDesktopTableLoadingSkeleton
        columnWidths={columnWidths}
        rows={rows}
        showFromClassName={desktopShowFromClassName}
      />
    </section>
  );
}

function AdminResponsiveListLoadingSkeleton({
  hideFromClassName,
  rows,
}: {
  hideFromClassName: string;
  rows: number;
}) {
  return (
    <div
      className={`overflow-hidden rounded-[1.5rem] border border-border bg-card divide-y divide-border ${hideFromClassName}`}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={`admin-mobile-row-${index + 1}`}>
          <div className="flex items-start gap-4 px-5 py-4">
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-5 w-64 max-w-full rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="h-9 w-9 rounded-lg" />
          </div>
          <div className="border-t border-border/70 px-5 py-3">
            <Skeleton className="h-4 w-36 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function AdminDesktopTableLoadingSkeleton({
  columnWidths,
  rows,
  showFromClassName,
}: {
  columnWidths: string[];
  rows: number;
  showFromClassName: string;
}) {
  return (
    <div
      className={`hidden overflow-hidden rounded-[1.5rem] border border-border bg-card ${showFromClassName}`}
    >
      <div
        className="grid border-b border-border px-6 py-4"
        style={{ gridTemplateColumns: columnWidths.join(' ') }}
      >
        {columnWidths.map((_, index) => (
          <Skeleton
            key={`admin-table-heading-${index + 1}`}
            className="h-4 w-20 rounded-full"
          />
        ))}
      </div>

      <div className="divide-y divide-border">
        {Array.from({ length: rows }, (_, rowIndex) => (
          <div
            key={`admin-desktop-row-${rowIndex + 1}`}
            className="grid items-center px-6 py-4"
            style={{ gridTemplateColumns: columnWidths.join(' ') }}
          >
            {columnWidths.map((_, columnIndex) => (
              <Skeleton
                key={`admin-desktop-row-${rowIndex + 1}-cell-${columnIndex + 1}`}
                className={getTableCellSkeletonClassName(columnIndex)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function getTableCellSkeletonClassName(columnIndex: number) {
  if (columnIndex === 0) {
    return 'h-5 w-48 max-w-[90%] rounded-full';
  }

  return 'h-6 w-24 max-w-[85%] rounded-full';
}
