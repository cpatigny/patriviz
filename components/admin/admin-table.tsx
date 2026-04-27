import type * as React from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

const adminTableHeadClassName =
  'text-app-text-muted px-6 py-3 text-left text-xs font-medium uppercase tracking-[0.14em]';
const adminTableCellClassName = 'px-6 py-4';

/**
 * Shared admin table wrapper built on top of the shadcn table primitive.
 */
export function AdminTable({
  className,
  ...props
}: React.ComponentProps<typeof Table>) {
  return (
    <Table className={cn('divide-y divide-app-border', className)} {...props} />
  );
}

/**
 * Shared admin table header wrapper.
 */
export function AdminTableHeader({
  className,
  ...props
}: React.ComponentProps<typeof TableHeader>) {
  return (
    <TableHeader
      className={cn('bg-app-fill-subtle [&_tr]:border-app-border', className)}
      {...props}
    />
  );
}

/**
 * Shared admin table body wrapper.
 */
export function AdminTableBody({
  className,
  ...props
}: React.ComponentProps<typeof TableBody>) {
  return (
    <TableBody
      className={cn('[&_tr]:border-app-border bg-transparent', className)}
      {...props}
    />
  );
}

/**
 * Shared admin table row wrapper.
 */
export function AdminTableRow({
  className,
  ...props
}: React.ComponentProps<typeof TableRow>) {
  return (
    <TableRow
      className={cn(
        'border-b border-app-border transition-colors hover:bg-app-fill-subtle',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Shared admin table head cell wrapper.
 */
export function AdminTableHead({
  className,
  ...props
}: React.ComponentProps<typeof TableHead>) {
  return (
    <TableHead className={cn(adminTableHeadClassName, className)} {...props} />
  );
}

/**
 * Shared admin table body cell wrapper.
 */
export function AdminTableCell({
  className,
  ...props
}: React.ComponentProps<typeof TableCell>) {
  return (
    <TableCell className={cn(adminTableCellClassName, className)} {...props} />
  );
}
