import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { FormFieldLabel } from '@/components/ui/form-field-label';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { cn } from '@/lib/utils';

/** Shared desktop table header spacing and muted text treatment. */
export const ACCOUNT_TABLE_HEAD_CLASS = 'px-4 py-4 text-muted-foreground';

/** Shared desktop table header spacing for first columns. */
export const ACCOUNT_TABLE_LEADING_HEAD_CLASS =
  'px-6 py-4 text-muted-foreground';

/** Shared desktop table cell spacing and muted text treatment. */
export const ACCOUNT_TABLE_MUTED_CELL_CLASS = 'px-4 py-4 text-muted-foreground';

/** Shared desktop table cell spacing for first columns. */
export const ACCOUNT_TABLE_LEADING_MUTED_CELL_CLASS =
  'px-6 py-4 text-muted-foreground';

/** Shared right-aligned desktop table cell spacing. */
export const ACCOUNT_TABLE_ACTION_CELL_CLASS = 'px-6 py-4 text-right';

/** Shared compact right-aligned desktop table cell spacing. */
export const ACCOUNT_TABLE_COMPACT_ACTION_CELL_CLASS = 'px-4 py-4 text-right';

/** Shared secondary action button treatment for account-detail controls. */
export const ACCOUNT_DETAIL_SECONDARY_ACTION_CLASS =
  'h-11 rounded-xl border-border bg-app-surface-raised px-4 py-[0.6875rem] text-foreground hover:border-app-border-hover hover:bg-[var(--app-surface-active)] hover:text-foreground dark:border-border dark:bg-app-surface-raised dark:hover:border-app-border-hover dark:hover:bg-[var(--app-surface-active)]';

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
          <div className="mt-6 flex w-full justify-center [&_[data-base-ui-click-trigger]]:w-full sm:[&_[data-base-ui-click-trigger]]:w-auto">
            {action}
          </div>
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
        <p className="text-right font-mono text-sm font-medium tabular-nums text-foreground">
          {total}
        </p>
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
  disabled = false,
  onCancel,
  pending,
  pendingLabel,
  submitLabel,
}: {
  disabled?: boolean | undefined;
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
          className={ACCOUNT_DETAIL_SECONDARY_ACTION_CLASS}
          onClick={onCancel}
          disabled={pending}
        >
          Annuler
        </Button>
      ) : null}

      <Button
        type="submit"
        size="lg"
        disabled={pending || disabled}
        className="h-11 rounded-xl border-[var(--app-action-primary-border)] bg-[var(--app-action-primary-surface)] text-[var(--app-action-primary-text)] hover:bg-app-action-primary-hover hover:text-[var(--app-action-primary-text)] focus-visible:ring-[var(--app-action-primary-ring)]"
      >
        {pending ? (
          <>
            <LoadingSpinner className="text-current" />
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
 * Label, optional help text, and control shell shared by account-detail forms.
 *
 * @param props Field label metadata and form control content.
 * @returns A consistently spaced account-detail form field.
 */
export function AccountFormField({
  children,
  className,
  help,
  id,
  label,
  optional = false,
  required = false,
}: {
  children: ReactNode;
  className?: string;
  help?: ReactNode;
  id?: string;
  label: ReactNode;
  optional?: boolean;
  required?: boolean;
}) {
  return (
    <div className={cn('space-y-2', className)}>
      <FormFieldLabel htmlFor={id} optional={optional} required={required}>
        {label}
      </FormFieldLabel>
      {help ? (
        <p className="text-sm leading-5 text-muted-foreground">{help}</p>
      ) : null}
      {children}
    </div>
  );
}

/**
 * Explains the valuation basis attached to a position type.
 *
 * @param props Basis label and human-readable valuation guidance.
 * @returns Inline valuation guidance text.
 */
export function PortfolioValuationBasisHelp({
  description,
  label,
}: {
  description: ReactNode;
  label: ReactNode;
}) {
  return (
    <>
      <span className="font-medium text-foreground">{label}.</span>{' '}
      {description}
    </>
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
