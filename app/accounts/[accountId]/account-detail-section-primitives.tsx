import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { cn } from '@/lib/utils';

/**
 * Empty state shared by account-detail tabs.
 *
 * @param props Empty-state copy and optional action content.
 * @returns A centered card empty state.
 */
export function AccountTabEmptyState({
  action,
  description,
  label,
  title,
}: {
  action?: ReactNode;
  description: ReactNode;
  label: ReactNode;
  title: ReactNode;
}) {
  return (
    <Card className="px-6 py-8">
      <div className="mx-auto max-w-2xl text-center">
        <CardLabel size="md">{label}</CardLabel>
        <CardTitle size="xl" className="mt-3">
          {title}
        </CardTitle>
        <CardDescription size="lg" className="mt-3">
          {description}
        </CardDescription>
        {action ? (
          <div className="mt-6 flex justify-center">{action}</div>
        ) : null}
      </div>
    </Card>
  );
}

/**
 * Shared card shell for grouped transaction and valuation history.
 *
 * @param props Group card content and optional className override.
 * @returns A bordered account-history group surface.
 */
export function AccountHistoryGroupCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-[1.5rem] border border-border bg-card',
        className,
      )}
    >
      {children}
    </section>
  );
}

/**
 * Header shared by grouped transaction and valuation history cards.
 *
 * @param props Label, description, total, and density options.
 * @returns A group header with left metadata and right-aligned total.
 */
export function AccountHistoryGroupHeader({
  children,
  compact = false,
  description,
  label,
  total,
}: {
  children?: ReactNode;
  compact?: boolean;
  description: ReactNode;
  label: ReactNode;
  total: ReactNode;
}) {
  return (
    <div
      className={cn(
        'border-b border-border',
        compact ? 'px-5 py-4' : 'px-6 py-4',
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <CardLabel>{label}</CardLabel>
          <p
            className={cn(
              'mt-1 text-muted-foreground',
              compact ? 'text-xs' : 'text-sm',
            )}
          >
            {description}
          </p>
        </div>
        <p className="text-right text-sm font-medium text-white">{total}</p>
      </div>
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}

/**
 * Shared cancel/submit footer for account-detail dialog forms.
 *
 * @param props Submit labels, pending state, and optional cancel handler.
 * @returns A responsive form action row.
 */
export function AccountDialogFormActions({
  onCancel,
  pending,
  pendingLabel,
  submitLabel,
}: {
  onCancel?: (() => void) | undefined;
  pending: boolean;
  pendingLabel: string;
  submitLabel: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
      {onCancel ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-11 rounded-xl border-border bg-transparent px-4 text-zinc-200 hover:border-app-border-hover hover:bg-muted hover:text-white"
          onClick={onCancel}
          disabled={pending}
        >
          Annuler
        </Button>
      ) : null}

      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="h-11 rounded-xl bg-white text-zinc-950 hover:bg-[#e3e7ec] focus-visible:ring-white/20"
      >
        {pending ? (
          <>
            <LoadingSpinner className="text-zinc-700" />
            <span>{pendingLabel}</span>
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </div>
  );
}

/**
 * Groups ordered account-detail rows by a caller-provided stable key.
 *
 * @param items Items to group without reordering.
 * @param getKey Function returning the group key for one item.
 * @returns Ordered group entries preserving first-seen key order.
 */
export function groupAccountDetailItems<TItem>(
  items: readonly TItem[],
  getKey: (item: TItem) => string,
) {
  const groupedItems = new Map<string, TItem[]>();

  for (const item of items) {
    const key = getKey(item);
    const existingItems = groupedItems.get(key);

    if (existingItems) {
      existingItems.push(item);
      continue;
    }

    groupedItems.set(key, [item]);
  }

  return Array.from(groupedItems.entries());
}
