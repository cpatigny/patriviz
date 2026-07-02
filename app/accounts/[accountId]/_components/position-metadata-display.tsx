/**
 * @fileoverview Position metadata display components shared by position rows.
 */

import { getPortfolioPositionAssetTypeLabel } from '@/lib/portfolio/position-type-metadata';
import type {
  PortfolioAccountKind,
  PortfolioPositionHoldingSummary,
} from '@/lib/types/portfolio';
import { cn } from '@/lib/utils';

import { MobileDataRow } from './mobile-data-row';
import {
  createPositionMetadataItem,
  formatPositionFollowedValue,
  getPositionTypeMetadataItems,
  isPositionMetadataItem,
  type PositionMetadataItem,
} from './position-display-helpers';

export function PositionPrimaryMetadata({
  accountKind,
  currency,
  followedValueLabel = 'Détention',
  position,
}: {
  accountKind?: PortfolioAccountKind | undefined;
  currency: string;
  followedValueLabel?: string | undefined;
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = [
    createPositionMetadataItem(
      'Type',
      getPortfolioPositionAssetTypeLabel(position.assetType, accountKind),
    ),
    createPositionMetadataItem('Symbole', position.symbol),
    createPositionMetadataItem('ISIN', position.isin),
    createPositionMetadataItem(
      followedValueLabel,
      formatPositionFollowedValue(position, currency),
    ),
  ].filter(isPositionMetadataItem);

  return (
    <PositionMetadataInlineList
      className="flex flex-wrap gap-x-3 gap-y-1"
      items={metadataItems}
    />
  );
}

export function DesktopPositionInformation({
  currency,
  position,
}: {
  currency: string;
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = getPositionTypeMetadataItems(position, currency);

  if (metadataItems.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aucune information complémentaire.
      </p>
    );
  }

  return (
    <PositionMetadataInlineList
      className="flex flex-col"
      items={metadataItems}
    />
  );
}

export function PositionTypeMetadata({
  currency,
  position,
}: {
  currency: string;
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = getPositionTypeMetadataItems(position, currency);

  if (metadataItems.length === 0) {
    return null;
  }

  return (
    <PositionMetadataInlineList
      className="flex flex-wrap gap-x-3 gap-y-1"
      items={metadataItems}
    />
  );
}

function PositionMetadataInlineList({
  className,
  items,
}: {
  className?: string;
  items: PositionMetadataItem[];
}) {
  return (
    <dl className={cn('space-y-1 text-xs text-muted-foreground', className)}>
      {items.map((item) => (
        <div key={item.label} className="inline-flex min-w-0 gap-1">
          <dt className="whitespace-nowrap">{item.label}</dt>
          <dd className="min-w-0 text-zinc-300">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PositionTypeMetadataRows({
  currency,
  position,
}: {
  currency: string;
  position: PortfolioPositionHoldingSummary;
}) {
  const metadataItems = getPositionTypeMetadataItems(position, currency);

  if (metadataItems.length === 0) {
    return null;
  }

  return metadataItems.map((item) => (
    <MobileDataRow
      key={item.label}
      label={item.label}
      value={
        <span className="text-sm text-muted-foreground">{item.value}</span>
      }
    />
  ));
}
