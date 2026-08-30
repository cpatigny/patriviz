/**
 * @fileoverview Shared mobile definition-list row for account detail sections.
 */

import type { ReactNode } from 'react';

type MobileDataRowProps = {
  label: string;
  value: ReactNode;
};

/**
 * Compact definition-list row used in mobile account-detail accordions.
 *
 * @param label Detail label.
 * @param value Detail value content.
 * @returns Mobile detail row.
 */
export function MobileDataRow({ label, value }: MobileDataRowProps) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="min-w-0">{value}</dd>
    </div>
  );
}
