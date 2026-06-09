/**
 * @fileoverview Dashboard allocation by practical asset family and support.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { PORTFOLIO_POSITION_ASSET_TYPE_LABELS } from '@/lib/constants/portfolio';
import { formatMoneyCurrency } from '@/lib/formatters/money';

import type { DashboardAssetTypeAllocationData } from './dashboard-allocation-model';
import { MetricShareBar } from './metric-share-bar';

const ALLOCATION_PERCENTAGE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

type AssetTypeAllocationCardProps = {
  allocation: DashboardAssetTypeAllocationData;
  currency: string;
};

/**
 * Shows the latest portfolio value grouped by asset family, then by support.
 *
 * @param allocation Display-ready asset allocation aggregate.
 * @param currency Currency used by dashboard valuations.
 * @returns Hierarchical allocation card by asset family and support.
 */
export function AssetTypeAllocationCard({
  allocation,
  currency,
}: AssetTypeAllocationCardProps) {
  const hasAllocation = allocation.families.length > 0;

  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <CardLabel>Répartition</CardLabel>
          <CardTitle size="lg">Valeur par type d’actif</CardTitle>
          <CardDescription>
            Dernière valeur connue de vos liquidités et supports, regroupée par
            grande famille d’actifs.
          </CardDescription>
        </div>

        {hasAllocation ? (
          <AssetAllocationRows allocation={allocation} currency={currency} />
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">
            Ajoutez des valorisations sur vos supports pour voir leur
            répartition par type d’actif.
          </p>
        )}
      </div>
    </Card>
  );
}

function AssetAllocationRows({
  allocation,
  currency,
}: {
  allocation: DashboardAssetTypeAllocationData;
  currency: string;
}) {
  const supportsByFamily = new Map(
    allocation.families.map((family) => [
      family.family,
      allocation.supports.filter((support) => support.family === family.family),
    ]),
  );
  const familyKeys = new Set(
    allocation.families.map((family) => family.family),
  );
  const ungroupedSupports = allocation.supports.filter(
    (support) => !familyKeys.has(support.family),
  );

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <p className="text-sm text-muted-foreground">Total réparti</p>
        <p className="text-right font-mono text-xl font-semibold tabular-nums text-white">
          {formatMoneyCurrency(allocation.totalValue.toFixed(2), currency)}
        </p>
      </div>

      <ScrollArea
        className="max-h-[32rem] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100"
        contentClassName="min-w-0"
        viewportClassName="pr-5"
      >
        <div
          aria-label="Familles et supports dans la répartition"
          className="space-y-5"
          role="list"
        >
          {allocation.families.map((family) => (
            <article className="space-y-3" key={family.family} role="listitem">
              <FamilyHeader currency={currency} family={family} />
              <div className="space-y-3 border-l border-border pl-4">
                {(supportsByFamily.get(family.family) ?? []).map((support) => (
                  <SupportRow
                    currency={currency}
                    key={support.id}
                    support={support}
                  />
                ))}
              </div>
            </article>
          ))}
          {ungroupedSupports.map((support) => (
            <article
              className="border-t border-border pt-4"
              key={support.id}
              role="listitem"
            >
              <SupportRow currency={currency} support={support} />
            </article>
          ))}
        </div>
        <ScrollBar />
      </ScrollArea>

      {allocation.hiddenSupportCount > 0 ? (
        <p className="text-xs leading-5 text-muted-foreground">
          {allocation.hiddenSupportCount} support
          {allocation.hiddenSupportCount > 1 ? 's' : ''} regroupé
          {allocation.hiddenSupportCount > 1 ? 's' : ''} dans “Autres supports”
          sur {allocation.totalSupportCount} supports valorisés.
        </p>
      ) : null}
    </div>
  );
}

function FamilyHeader({
  currency,
  family,
}: {
  currency: string;
  family: DashboardAssetTypeAllocationData['families'][number];
}) {
  return (
    <div className="space-y-2">
      <div className="flex min-w-0 items-start justify-between gap-3 text-sm">
        <div className="min-w-0 flex-1">
          <p className="break-words font-medium text-white">{family.label}</p>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="max-w-full min-w-0 break-words">
              {family.detail}
            </span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 font-mono tabular-nums">
              {formatMoneyCurrency(family.totalValue, currency)}
            </span>
          </div>
        </div>
        <p className="shrink-0 whitespace-nowrap font-mono text-sm font-medium tabular-nums text-zinc-300">
          {formatAllocationPercentage(family.percentage)}
        </p>
      </div>
      <MetricShareBar
        label={`Part de ${family.label} dans la répartition`}
        percentage={family.percentage}
      />
    </div>
  );
}

function SupportRow({
  currency,
  support,
}: {
  currency: string;
  support: DashboardAssetTypeAllocationData['supports'][number];
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-3 text-xs">
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium text-zinc-200">{support.label}</p>
        <p className="mt-1 break-words text-muted-foreground">
          {getSupportDetail(support)}
        </p>
      </div>
      <div className="shrink-0 text-right font-mono tabular-nums text-zinc-300">
        <p>{formatMoneyCurrency(support.totalValue, currency)}</p>
        <p className="mt-1 text-muted-foreground">
          {formatAllocationPercentage(support.percentage)}
        </p>
      </div>
    </div>
  );
}

function getSupportDetail(
  support: DashboardAssetTypeAllocationData['supports'][number],
) {
  if (support.label === 'Autres supports') {
    return 'Supports restants regroupés';
  }

  if (support.detail) {
    return `${getSupportTypeLabel(support)} · ${support.detail}`;
  }

  const identifiers = [support.symbol, support.isin].filter(Boolean);
  const typeLabel = getSupportTypeLabel(support);

  return identifiers.length > 0
    ? `${typeLabel} · ${identifiers.join(' · ')}`
    : typeLabel;
}

function getSupportTypeLabel(
  support: DashboardAssetTypeAllocationData['supports'][number],
) {
  const typeLabel =
    support.assetType === 'CASH'
      ? 'Liquidités'
      : PORTFOLIO_POSITION_ASSET_TYPE_LABELS[support.assetType];

  return typeLabel;
}

function formatAllocationPercentage(value: number) {
  return ALLOCATION_PERCENTAGE_FORMATTER.format(value / 100);
}
