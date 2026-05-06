/**
 * @fileoverview Shared mobile-first disclosure list used when admin tables do
 * not fit smaller viewports without horizontal scrolling.
 */

import type { ReactNode } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

type AdminResponsiveListProps = {
  children: ReactNode;
  className?: string;
  hideFrom?: 'md' | 'lg' | 'xl';
  hideFromClassName?: string;
};

type AdminResponsiveListItemProps = {
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  detailLabel?: string;
  details?: ReactNode;
  rowClassName?: string;
  summaryClassName?: string;
  summary: ReactNode;
  value: string;
};

type AdminResponsiveDataRowProps = {
  children: ReactNode;
  label: string;
};

/**
 * Shared mobile-only container for admin rows that collapse secondary fields
 * behind explicit disclosure controls.
 */
export function AdminResponsiveList({
  children,
  className,
  hideFrom = 'md',
  hideFromClassName,
}: AdminResponsiveListProps) {
  const hideClassName =
    hideFrom === 'xl'
      ? 'xl:hidden'
      : hideFrom === 'lg'
        ? 'lg:hidden'
        : 'md:hidden';

  return (
    <Accordion
      multiple
      data-slot="admin-responsive-list"
      className={cn(
        'overflow-hidden rounded-[1.5rem] border border-border bg-card divide-y divide-border',
        hideFromClassName ?? hideClassName,
        className,
      )}
    >
      {children}
    </Accordion>
  );
}

/**
 * One responsive admin row with always-visible summary content and optional
 * disclosed metadata.
 */
export function AdminResponsiveListItem({
  actions,
  children,
  className,
  detailLabel = 'Détails',
  details,
  rowClassName,
  summaryClassName,
  summary,
  value,
}: AdminResponsiveListItemProps) {
  const hasDetails = details != null;

  return (
    <AccordionItem value={value} className={cn('border-0', className)}>
      <div className={cn('flex items-start gap-4 px-5 py-4', rowClassName)}>
        <div className={cn('min-w-0 flex-1 space-y-3', summaryClassName)}>
          {summary}
        </div>
        {actions ? (
          <div className="shrink-0 self-start pt-0.5">{actions}</div>
        ) : null}
      </div>

      {hasDetails ? (
        <>
          <div className="border-t border-border/70 px-5">
            <AccordionTrigger className="py-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground hover:no-underline">
              {detailLabel}
            </AccordionTrigger>
          </div>
          <AccordionContent className="px-5 pb-4">
            <dl className="space-y-4">{details}</dl>
          </AccordionContent>
        </>
      ) : null}

      {children}
    </AccordionItem>
  );
}

/**
 * Shared label/value row for mobile admin disclosures.
 */
export function AdminResponsiveDataRow({
  children,
  label,
}: AdminResponsiveDataRowProps) {
  return (
    <div className="space-y-1">
      <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-zinc-300">
        {label}
      </dt>
      <dd className="text-sm leading-6 text-zinc-100">{children}</dd>
    </div>
  );
}
