'use client';

/**
 * @fileoverview Dashboard allocation by practical asset family and support.
 */

import { useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { PORTFOLIO_POSITION_ASSET_TYPE_LABELS } from '@/lib/constants/portfolio';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import { cn } from '@/lib/utils';

import type { DashboardAssetTypeAllocationData } from './dashboard-allocation-model';
import { MetricShareBar } from './metric-share-bar';

const ALLOCATION_PERCENTAGE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});
const ASSET_FAMILY_COLORS = {
  bonds: '#60a5fa',
  cash: '#34d399',
  crypto: '#8b5cf6',
  euroFunds: '#facc15',
  etf: '#06b6d4',
  funds: '#ec4899',
  other: '#94a3b8',
  realEstate: '#fb7185',
  stocks: '#f97316',
} as const;

type AssetFamilyDetailVariant = 'drawer' | 'inline' | 'panel';

type AssetTypeAllocationCardProps = {
  allocation: DashboardAssetTypeAllocationData;
  currency: string;
  showHeader?: boolean | undefined;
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
  showHeader = true,
}: AssetTypeAllocationCardProps) {
  const hasAllocation = allocation.families.length > 0;

  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        {showHeader ? (
          <div className="space-y-2">
            <CardLabel>Répartition</CardLabel>
            <CardTitle size="lg">Par classe d’actifs</CardTitle>
            <CardDescription>
              Dernière valeur connue de vos liquidités et supports, regroupée
              par grande famille d’actifs.
            </CardDescription>
          </div>
        ) : null}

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
  const [selectedFamilyKey, setSelectedFamilyKey] = useState(
    allocation.families[0]?.family,
  );
  const supportsByFamily = useMemo(
    () =>
      new Map(
        allocation.families.map((family) => [
          family.family,
          allocation.supports.filter(
            (support) => support.family === family.family,
          ),
        ]),
      ),
    [allocation.families, allocation.supports],
  );
  const selectedFamily =
    allocation.families.find((family) => family.family === selectedFamilyKey) ??
    allocation.families[0];
  const selectedSupports = selectedFamily
    ? (supportsByFamily.get(selectedFamily.family) ?? [])
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground">Total réparti</p>
        <p className="font-mono text-2xl font-semibold tabular-nums text-white">
          {formatMoneyCurrency(allocation.totalValue.toFixed(2), currency)}
        </p>
      </div>

      <AssetClassStackedBar families={allocation.families} />

      <ScrollArea
        className="max-h-[30rem] md:hidden after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100"
        contentClassName="grid min-w-0 gap-2 pr-3 min-[34rem]:grid-cols-2"
        viewportClassName="overscroll-auto"
      >
        {allocation.families.map((family) => (
          <AssetFamilyMobileItem
            currency={currency}
            family={family}
            key={family.family}
            hiddenSupportCount={allocation.hiddenSupportCount}
            supports={supportsByFamily.get(family.family) ?? []}
            totalSupportCount={allocation.totalSupportCount}
          />
        ))}
        <ScrollBar />
      </ScrollArea>

      <div className="hidden gap-5 md:grid md:grid-cols-[minmax(14rem,0.42fr)_minmax(0,1fr)] lg:grid-cols-[minmax(16rem,0.42fr)_minmax(0,1fr)]">
        <div
          aria-label="Classes d’actifs dans la répartition"
          className="space-y-2"
          role="list"
        >
          {allocation.families.map((family) => (
            <AssetFamilyButton
              currency={currency}
              family={family}
              key={family.family}
              onSelect={() => setSelectedFamilyKey(family.family)}
              selected={family.family === selectedFamily?.family}
            />
          ))}
        </div>

        <AssetFamilyDetail
          currency={currency}
          family={selectedFamily}
          hiddenSupportCount={allocation.hiddenSupportCount}
          supports={selectedSupports}
          totalSupportCount={allocation.totalSupportCount}
        />
      </div>
    </div>
  );
}
function AssetFamilyMobileItem({
  currency,
  family,
  hiddenSupportCount,
  supports,
  totalSupportCount,
}: {
  currency: string;
  family: DashboardAssetTypeAllocationData['families'][number];
  hiddenSupportCount: number;
  supports: DashboardAssetTypeAllocationData['supports'];
  totalSupportCount: number;
}) {
  return (
    <Drawer direction="bottom">
      <div className="rounded-xl border border-border bg-background/40 px-4 py-3">
        <AssetFamilySummary currency={currency} family={family} showBar />
        <div className="mt-3 border-t border-border/70 pt-3">
          <DrawerTrigger className="flex w-full items-center justify-between rounded-xl px-0 py-2 text-sm font-medium text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 data-[popup-open]:text-white">
            <span>Voir le détail</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </DrawerTrigger>
        </div>
      </div>
      <DrawerContent className="flex h-[min(85dvh,42rem)] max-h-[85dvh] flex-col overflow-hidden border-border bg-card">
        <DrawerHeader className="shrink-0 items-start border-b border-border/70 px-5 py-5 text-left !text-left group-data-[vaul-drawer-direction=bottom]/drawer-content:text-left">
          <div className="flex w-full items-start justify-between gap-4 text-left">
            <div className="min-w-0 space-y-3">
              <p className="text-left text-xs font-medium uppercase tracking-[0.14em] text-accent">
                Classe d’actifs
              </p>
              <DrawerTitle className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-zinc-100">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: getAssetFamilyColor(family.family),
                  }}
                />
                <span className="min-w-0 truncate">{family.label}</span>
              </DrawerTitle>
              <DrawerDescription className="leading-6 text-muted-foreground">
                {family.detail}
              </DrawerDescription>
            </div>
            <DrawerClose
              aria-label={`Fermer le détail ${family.label}`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-app-fill text-muted-foreground transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </DrawerClose>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/70 bg-background/40 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Valeur
              </p>
              <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-white">
                {formatMoneyCurrency(family.totalValue, currency)}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/40 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Part
              </p>
              <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-white">
                {formatAllocationPercentage(family.percentage)}
              </p>
            </div>
          </div>
        </DrawerHeader>
        <div className="min-h-0 flex-1 overflow-hidden px-5 py-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <AssetFamilyDetail
            currency={currency}
            family={family}
            hiddenSupportCount={hiddenSupportCount}
            supports={supports}
            totalSupportCount={totalSupportCount}
            variant="drawer"
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function AssetFamilySummary({
  currency,
  family,
  showBar = false,
}: {
  currency: string;
  family: DashboardAssetTypeAllocationData['families'][number];
  showBar?: boolean;
}) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-medium text-white">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: getAssetFamilyColor(family.family) }}
            />
            <span className="truncate">{family.label}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{family.detail}</p>
          <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
            {formatMoneyCurrency(family.totalValue, currency)}
          </p>
        </div>
        <p className="shrink-0 font-mono text-sm font-medium tabular-nums text-zinc-300">
          {formatAllocationPercentage(family.percentage)}
        </p>
      </div>
      {showBar ? (
        <div className="mt-3">
          <MetricShareBar
            label={`Part de ${family.label} dans la répartition`}
            percentage={family.percentage}
          />
        </div>
      ) : null}
    </>
  );
}

function AssetClassStackedBar({
  families,
}: {
  families: DashboardAssetTypeAllocationData['families'];
}) {
  return (
    <div className="space-y-2">
      <div
        aria-label="Graphique de répartition par classe d’actifs"
        className="flex h-4 overflow-hidden rounded-full bg-muted"
        role="img"
      >
        {families.map((family) => (
          <div
            aria-label={`${family.label} ${formatAllocationPercentage(family.percentage)}`}
            key={family.family}
            className="h-full min-w-px"
            style={{
              backgroundColor: getAssetFamilyColor(family.family),
              width: `${Math.min(Math.max(family.percentage, 0), 100)}%`,
            }}
          />
        ))}
      </div>
      <div
        aria-label="Légende de la répartition par classe d’actifs"
        className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground"
      >
        {families.map((family) => (
          <span
            className="inline-flex items-center gap-1.5"
            key={family.family}
          >
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: getAssetFamilyColor(family.family) }}
            />
            {family.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function AssetFamilyButton({
  currency,
  family,
  onSelect,
  selected,
}: {
  currency: string;
  family: DashboardAssetTypeAllocationData['families'][number];
  onSelect: () => void;
  selected: boolean;
}) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        'w-full rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20',
        selected
          ? 'border-app-divider-accent-soft bg-app-accent-muted'
          : 'border-border bg-background/40 hover:border-app-border-hover hover:bg-muted/60',
      )}
      onClick={onSelect}
      type="button"
    >
      <AssetFamilySummary currency={currency} family={family} />
      <div className="mt-3">
        <MetricShareBar
          label={`Part de ${family.label} dans la répartition`}
          percentage={family.percentage}
        />
      </div>
    </button>
  );
}

function AssetFamilyDetail({
  currency,
  family,
  hiddenSupportCount,
  supports,
  totalSupportCount,
  variant = 'panel',
}: {
  currency: string;
  family: DashboardAssetTypeAllocationData['families'][number] | undefined;
  hiddenSupportCount: number;
  supports: DashboardAssetTypeAllocationData['supports'];
  totalSupportCount: number;
  variant?: AssetFamilyDetailVariant;
}) {
  if (!family) {
    return null;
  }

  return (
    <div className={getAssetFamilyDetailContainerClassName(variant)}>
      <div
        className={cn(
          'flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between',
          variant !== 'panel' && 'hidden',
        )}
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">{family.label}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {family.detail}
          </p>
        </div>
        <div className="shrink-0 text-left sm:text-right">
          <p className="font-mono text-lg font-semibold tabular-nums text-white">
            {formatMoneyCurrency(family.totalValue, currency)}
          </p>
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {formatAllocationPercentage(family.percentage)}
          </p>
        </div>
      </div>

      <ScrollArea
        className={getAssetFamilyDetailScrollClassName(variant)}
        contentClassName={cn(
          'min-w-0',
          variant === 'drawer' && 'pb-[calc(env(safe-area-inset-bottom)+1rem)]',
        )}
        viewportClassName={cn('pr-5', variant === 'panel' && 'overscroll-auto')}
      >
        <div
          aria-label={`Supports ${family.label} dans la répartition`}
          className="space-y-3"
          role="list"
        >
          {supports.length > 0 ? (
            supports.map((support) => (
              <SupportRow
                currency={currency}
                key={support.id}
                support={support}
              />
            ))
          ) : (
            <p className="text-sm leading-6 text-muted-foreground">
              Aucun support détaillé pour cette classe d’actifs.
            </p>
          )}
        </div>
        <ScrollBar />
      </ScrollArea>

      {hiddenSupportCount > 0 ? (
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          {hiddenSupportCount} support{hiddenSupportCount > 1 ? 's' : ''}{' '}
          regroupé{hiddenSupportCount > 1 ? 's' : ''} dans “Autres supports” sur{' '}
          {totalSupportCount} supports valorisés.
        </p>
      ) : null}
    </div>
  );
}

function getAssetFamilyDetailContainerClassName(
  variant: AssetFamilyDetailVariant,
) {
  if (variant === 'panel') {
    return 'rounded-2xl border border-border bg-background/35 px-4 py-4';
  }

  if (variant === 'drawer') {
    return 'flex h-full min-h-0 flex-col';
  }

  return 'px-1 pb-1';
}

function getAssetFamilyDetailScrollClassName(
  variant: AssetFamilyDetailVariant,
) {
  return cn(
    'after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100',
    variant === 'drawer' ? 'min-h-0 flex-1' : 'mt-4 max-h-[24rem]',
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
    <article
      className="grid min-w-0 gap-3 rounded-xl border border-border/60 bg-card/40 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
      role="listitem"
    >
      <div className="min-w-0">
        <p className="break-words text-sm font-medium text-zinc-100">
          {support.label}
        </p>
        <p className="mt-1 break-words text-xs text-muted-foreground">
          {getSupportDetail(support)}
        </p>
      </div>
      <div className="text-left font-mono text-xs tabular-nums text-zinc-300 sm:text-right">
        <p>{formatMoneyCurrency(support.totalValue, currency)}</p>
        <p className="mt-1 text-muted-foreground">
          {formatAllocationPercentage(support.percentage)}
        </p>
      </div>
    </article>
  );
}

function getAssetFamilyColor(
  family: DashboardAssetTypeAllocationData['families'][number]['family'],
) {
  return ASSET_FAMILY_COLORS[family] ?? ASSET_FAMILY_COLORS.other;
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
