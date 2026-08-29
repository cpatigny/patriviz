'use client';

/**
 * @fileoverview Shared searchable series selector for dense line charts.
 */

import { ChevronDown, X } from 'lucide-react';
import { useState, type Dispatch, type SetStateAction } from 'react';

import { cn } from '@/lib/utils';

import { Badge } from './badge';
import { Button } from './button';
import { Checkbox } from './checkbox';
import { Input } from './input';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from './popover';

export type ChartSelectableSeries = {
  color: string;
  id: string;
  label: string;
};

type ChartSeriesSelectorProps = {
  allowEmpty?: boolean;
  align?: 'start' | 'end';
  availableSeries: ChartSelectableSeries[];
  className?: string;
  description: string;
  emptyMessage: string;
  maxSelected: number;
  onSelectedSeriesIdsChange: Dispatch<SetStateAction<string[]>>;
  searchLabel: string;
  searchPlaceholder: string;
  selectedSeries: ChartSelectableSeries[];
  selectedSeriesIds: string[];
  title: string;
  triggerLabel: string;
};

/**
 * Renders a reusable searchable selector for optional chart series.
 *
 * @param align Horizontal alignment for the trigger, popover, and selected chips.
 * @param availableSeries All selectable series, already sorted by importance.
 * @param className Optional wrapper classes.
 * @param description Helper copy displayed in the selector popover.
 * @param emptyMessage Empty search result copy.
 * @param maxSelected Maximum number of selected series.
 * @param onSelectedSeriesIdsChange Selection state setter.
 * @param searchLabel Accessible label for the search input.
 * @param searchPlaceholder Visible placeholder for the search input.
 * @param selectedSeries Currently selected series metadata.
 * @param selectedSeriesIds Currently selected series ids.
 * @param title Popover title.
 * @param triggerLabel Button label.
 * @returns Shared chart series selector UI.
 */
export function ChartSeriesSelector({
  align = 'end',
  allowEmpty = false,
  availableSeries,
  className,
  description,
  emptyMessage,
  maxSelected,
  onSelectedSeriesIdsChange,
  searchLabel,
  searchPlaceholder,
  selectedSeries,
  selectedSeriesIds,
  title,
  triggerLabel,
}: ChartSeriesSelectorProps) {
  const [search, setSearch] = useState('');
  const selectedSeriesIdSet = new Set(selectedSeriesIds);
  const hasReachedLimit = selectedSeriesIds.length >= maxSelected;
  const filteredSeries = availableSeries.filter((series) =>
    series.label
      .toLocaleLowerCase('fr-FR')
      .includes(search.trim().toLocaleLowerCase('fr-FR')),
  );

  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        align === 'end' ? 'items-start sm:items-end' : 'items-start',
        className,
      )}
    >
      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="w-fit self-start gap-2 rounded-xl border-border bg-secondary px-4 py-2 text-sm text-secondary-foreground hover:border-app-border-hover hover:bg-muted hover:text-white aria-expanded:bg-muted aria-expanded:text-white"
            />
          }
        >
          {triggerLabel}
          <span className="text-muted-foreground">
            {selectedSeriesIds.length}/{maxSelected}
          </span>
          <ChevronDown data-icon="inline-end" />
        </PopoverTrigger>
        <PopoverContent align={align} className="w-[20rem] gap-3 p-3">
          <PopoverHeader>
            <PopoverTitle>{title}</PopoverTitle>
            <PopoverDescription>{description}</PopoverDescription>
          </PopoverHeader>
          <Input
            aria-label={searchLabel}
            placeholder={searchPlaceholder}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="max-h-[16rem] space-y-1 overflow-y-auto pr-1">
            {filteredSeries.length > 0 ? (
              filteredSeries.map((series) => (
                <ChartSeriesSelectorOption
                  key={series.id}
                  hasReachedLimit={hasReachedLimit}
                  maxSelected={maxSelected}
                  onSelectedSeriesIdsChange={onSelectedSeriesIdsChange}
                  selectedSeriesIdSet={selectedSeriesIdSet}
                  selectedSeriesIds={selectedSeriesIds}
                  series={series}
                />
              ))
            ) : (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                {emptyMessage}
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>

      <div
        className={cn(
          'flex w-full min-w-0 flex-wrap justify-start gap-2',
          align === 'end' && 'sm:justify-end',
        )}
      >
        {selectedSeries.map((series) => (
          <ChartSelectedSeriesBadge
            key={series.id}
            canRemove={allowEmpty || selectedSeriesIds.length > 1}
            onSelectedSeriesIdsChange={onSelectedSeriesIdsChange}
            series={series}
          />
        ))}
      </div>
    </div>
  );
}

function ChartSeriesSelectorOption({
  hasReachedLimit,
  maxSelected,
  onSelectedSeriesIdsChange,
  selectedSeriesIdSet,
  selectedSeriesIds,
  series,
}: {
  hasReachedLimit: boolean;
  maxSelected: number;
  onSelectedSeriesIdsChange: Dispatch<SetStateAction<string[]>>;
  selectedSeriesIdSet: ReadonlySet<string>;
  selectedSeriesIds: readonly string[];
  series: ChartSelectableSeries;
}) {
  const isSelected = selectedSeriesIdSet.has(series.id);
  const isDisabled =
    (!isSelected && hasReachedLimit) ||
    (isSelected && selectedSeriesIds.length === 1);

  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm text-white transition-colors hover:bg-muted/70',
        isDisabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <Checkbox
        checked={isSelected}
        disabled={isDisabled}
        onCheckedChange={(checked) =>
          onSelectedSeriesIdsChange((currentSeriesIds) =>
            toggleSelectedChartSeriesId({
              checked,
              currentSeriesIds,
              maxSelected,
              seriesId: series.id,
            }),
          )
        }
      />
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: series.color }}
      />
      <span className="min-w-0 truncate">{series.label}</span>
    </label>
  );
}

function ChartSelectedSeriesBadge({
  canRemove,
  onSelectedSeriesIdsChange,
  series,
}: {
  canRemove: boolean;
  onSelectedSeriesIdsChange: Dispatch<SetStateAction<string[]>>;
  series: ChartSelectableSeries;
}) {
  return (
    <Badge variant="surface" className="min-w-0 max-w-full gap-1.5">
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: series.color }}
      />
      <span className="min-w-0 truncate">{series.label}</span>
      {canRemove ? (
        <button
          type="button"
          aria-label={`Masquer ${series.label}`}
          className="shrink-0 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-white focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          onClick={() =>
            onSelectedSeriesIdsChange((currentSeriesIds) =>
              currentSeriesIds.filter((seriesId) => seriesId !== series.id),
            )
          }
        >
          <X className="size-3" />
        </button>
      ) : null}
    </Badge>
  );
}

/**
 * Builds the default chart series selection from sorted series metadata.
 *
 * @param availableSeries Selectable series sorted by importance.
 * @param maxSelected Maximum selected series count.
 * @returns Selected series ids.
 */
export function getDefaultChartSeriesSelection(
  availableSeries: readonly ChartSelectableSeries[],
  maxSelected: number,
) {
  return availableSeries.slice(0, maxSelected).map((series) => series.id);
}

/**
 * Keeps chart series selection valid when available series change.
 *
 * @param availableSeries Current available series.
 * @param defaultSelectedSeriesIds Fallback ids used when current selection is empty.
 * @param maxSelected Maximum selected series count.
 * @param selectedSeriesIds Current selected ids.
 * @returns Reconciled selected ids.
 */
export function reconcileChartSeriesSelection({
  availableSeries,
  defaultSelectedSeriesIds,
  maxSelected,
  selectedSeriesIds,
}: {
  availableSeries: readonly ChartSelectableSeries[];
  defaultSelectedSeriesIds: readonly string[];
  maxSelected: number;
  selectedSeriesIds: readonly string[];
}) {
  const availableSeriesIds = new Set(
    availableSeries.map((series) => series.id),
  );
  const nextSelectedSeriesIds = selectedSeriesIds
    .filter((seriesId) => availableSeriesIds.has(seriesId))
    .slice(0, maxSelected);

  return nextSelectedSeriesIds.length > 0
    ? nextSelectedSeriesIds
    : [...defaultSelectedSeriesIds];
}

function toggleSelectedChartSeriesId({
  checked,
  currentSeriesIds,
  maxSelected,
  seriesId,
}: {
  checked: boolean;
  currentSeriesIds: readonly string[];
  maxSelected: number;
  seriesId: string;
}) {
  if (checked) {
    return currentSeriesIds.includes(seriesId) ||
      currentSeriesIds.length >= maxSelected
      ? [...currentSeriesIds]
      : [...currentSeriesIds, seriesId];
  }

  return currentSeriesIds.length <= 1
    ? [...currentSeriesIds]
    : currentSeriesIds.filter((selectedSeriesId) => {
        return selectedSeriesId !== seriesId;
      });
}
