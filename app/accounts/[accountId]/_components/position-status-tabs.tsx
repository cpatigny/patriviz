'use client';

/**
 * @fileoverview Active and archived position status tabs.
 */

import { tabsListVariants, tabsTriggerVariants } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

export type PositionStatus = 'active' | 'archived';

/**
 * Renders the position lifecycle filter tabs for an account detail page.
 *
 * @param activeCount Number of visible active positions.
 * @param archivedCount Number of archived positions.
 * @param activeLabel Label for the active positions tab.
 * @param value Currently selected lifecycle status.
 * @param onValueChange Callback fired when the selected status changes.
 * @returns Accessible tablist for position status filtering.
 */
export function PositionStatusTabs({
  activeCount,
  archivedCount,
  activeLabel,
  onValueChange,
  value,
}: {
  activeCount: number;
  activeLabel: string;
  archivedCount: number;
  onValueChange: (status: PositionStatus) => void;
  value: PositionStatus;
}) {
  return (
    <div
      role="tablist"
      aria-label="Statut des positions"
      className={tabsListVariants({ variant: 'compact' })}
    >
      <PositionStatusTab
        count={activeCount}
        label={activeLabel}
        selected={value === 'active'}
        onClick={() => onValueChange('active')}
      />
      <PositionStatusTab
        count={archivedCount}
        label="Archivées"
        selected={value === 'archived'}
        onClick={() => onValueChange('archived')}
      />
    </div>
  );
}

function PositionStatusTab({
  count,
  label,
  onClick,
  selected,
}: {
  count: number;
  label: string;
  onClick: () => void;
  selected: boolean;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      data-active={selected ? '' : undefined}
      className={cn(
        tabsTriggerVariants({
          element: 'trigger',
          variant: 'compact',
        }),
      )}
      onClick={onClick}
    >
      {label}
      <span className="rounded-full bg-background/40 px-1.5 py-0.5 text-[0.68rem] leading-none text-zinc-300">
        {count}
      </span>
    </button>
  );
}
