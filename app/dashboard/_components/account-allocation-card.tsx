/**
 * @fileoverview Current account allocation snapshot for the dashboard.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { ResponsiveHelp } from '@/components/ui/help';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { APP_ROUTES } from '@/lib/constants/routes';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import { cn } from '@/lib/utils';

import type { DashboardAllocationListRow } from './dashboard-allocation-list-card';
import type { DashboardAccountAllocationData } from './dashboard-allocation-model';
import { MetricShareBar } from './metric-share-bar';

type AccountAllocationCardProps = {
  allocation: DashboardAccountAllocationData;
  currency: string;
  showHeader?: boolean | undefined;
};

const ACCOUNT_ALLOCATION_HELP =
  'Chaque compte est classé selon la nature de sa valeur : titres et supports pour les actifs suivis en quantité, supports valorisés pour les enveloppes suivies en montant, solde bancaire pour l’épargne bancaire.';
const ALLOCATION_PERCENTAGE_FORMATTER = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  style: 'percent',
});

/**
 * Shows where the latest consolidated wealth value is currently allocated.
 *
 * @param allocation Display-ready current allocation rows.
 * @param currency Currency used by account valuations.
 * @returns Current allocation card with compact account summary cards.
 */
export function AccountAllocationCard({
  allocation,
  currency,
  showHeader = true,
}: AccountAllocationCardProps) {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        {showHeader ? (
          <div className="space-y-2">
            <CardLabel>Répartition</CardLabel>
            <div className="flex items-center gap-2">
              <CardTitle size="lg">Par compte</CardTitle>
              <ResponsiveHelp
                description={ACCOUNT_ALLOCATION_HELP}
                label="Par compte"
              />
            </div>
            <CardDescription>
              Dernière répartition connue de votre patrimoine par compte, avec
              le type de valeur suivi.
            </CardDescription>
          </div>
        ) : null}

        {allocation.rows.length > 0 ? (
          <AccountAllocationGrid
            currency={currency}
            rows={allocation.rows}
            totalValue={allocation.totalValue}
          />
        ) : allocation.hasValuationData ? (
          <AccountAllocationUnavailableState />
        ) : (
          <AccountAllocationEmptyState />
        )}
      </div>
    </Card>
  );
}

function AccountAllocationGrid({
  currency,
  rows,
  totalValue,
}: {
  currency: string;
  rows: readonly DashboardAllocationListRow[];
  totalValue: number;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground">Total valorisé</p>
        <p className="font-mono text-2xl font-semibold tabular-nums text-white">
          {formatMoneyCurrency(totalValue.toFixed(2), currency)}
        </p>
      </div>

      <ScrollArea
        className="max-h-[28rem] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-8 after:bg-gradient-to-t after:from-card after:to-transparent after:opacity-0 data-[overflow-y-end]:after:opacity-100"
        contentClassName="min-w-0"
      >
        <div
          aria-label="Comptes dans la répartition"
          className="grid gap-3 pr-3 md:grid-cols-2"
          role="list"
        >
          {rows.map((row) => (
            <AccountAllocationCardItem
              currency={currency}
              key={row.id}
              row={row}
            />
          ))}
        </div>
        <ScrollBar />
      </ScrollArea>
    </div>
  );
}

function AccountAllocationCardItem({
  currency,
  row,
}: {
  currency: string;
  row: DashboardAllocationListRow;
}) {
  const isNegativeValue = row.totalValue < 0;

  return (
    <article
      className="min-w-0 rounded-2xl border border-border/70 bg-background/40 px-4 py-4"
      role="listitem"
    >
      <div className="flex min-w-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-white">
            {row.label}
          </p>
          <p className="mt-1 break-words text-xs text-muted-foreground">
            {row.detail}
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-4">
        <p
          className={cn(
            'font-mono text-xl font-semibold tabular-nums text-white',
            isNegativeValue && 'text-red-300',
          )}
        >
          {formatMoneyCurrency(row.totalValue.toFixed(2), currency)}
        </p>
        {isNegativeValue ? (
          <p className="text-right text-xs font-medium text-red-200">
            Solde négatif · Hors répartition
          </p>
        ) : (
          <p className="font-mono text-sm font-medium tabular-nums text-zinc-300">
            {formatAllocationPercentage(row.percentage)}
          </p>
        )}
      </div>

      {isNegativeValue ? null : (
        <div className="mt-3">
          <MetricShareBar
            label={`Part de ${row.label} dans la répartition`}
            percentage={row.percentage}
          />
        </div>
      )}
    </article>
  );
}

function AccountAllocationEmptyState() {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">
        Ajoutez une valorisation ou un solde sur un compte pour voir sa place
        dans votre patrimoine.
      </p>
      <ActionArrowLink href={APP_ROUTES.accounts}>
        Voir les comptes
      </ActionArrowLink>
    </div>
  );
}

function AccountAllocationUnavailableState() {
  return (
    <div className="space-y-2 rounded-2xl border border-border bg-background/40 px-4 py-4">
      <p className="text-sm font-medium text-white">Répartition indisponible</p>
      <p className="text-sm leading-6 text-muted-foreground">
        Le total valorisé est nul ou négatif, donc les pourcentages par compte
        ne peuvent pas être affichés de façon pertinente.
      </p>
    </div>
  );
}

function formatAllocationPercentage(value: number) {
  return ALLOCATION_PERCENTAGE_FORMATTER.format(value / 100);
}
