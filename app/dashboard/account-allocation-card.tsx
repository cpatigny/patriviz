/**
 * @fileoverview Current account allocation snapshot for the dashboard.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import type {
  PortfolioAccountValuationFamily,
  PortfolioWealthValuationTimelinePoint,
} from '@/lib/types/portfolio';

type AccountAllocationCardProps = {
  currency: string;
  timeline: PortfolioWealthValuationTimelinePoint[];
};

type AccountAllocationRow = {
  accountId: string;
  familyLabel: string;
  accountName: string;
  percentage: number;
  totalValue: number;
};

/**
 * Shows where the latest consolidated wealth value is currently allocated.
 *
 * @param currency Currency used by account valuations.
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns Current allocation card with one row per valued account.
 */
export function AccountAllocationCard({
  currency,
  timeline,
}: AccountAllocationCardProps) {
  const latestPoint = timeline.at(0);
  const allocationRows = latestPoint
    ? getAccountAllocationRows(latestPoint)
    : [];
  const hasValuationData = Boolean(latestPoint);

  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-2">
          <CardLabel>Répartition</CardLabel>
          <CardTitle size="lg">Valeur par compte</CardTitle>
          <CardDescription>
            Dernière répartition connue de votre patrimoine par compte, avec le
            type de valeur suivi.
          </CardDescription>
        </div>

        {latestPoint && allocationRows.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <p className="text-sm text-muted-foreground">Total valorisé</p>
              <p className="text-right text-xl font-semibold text-white">
                {formatMoneyCurrency(latestPoint.totalValue, currency)}
              </p>
            </div>
            <div className="space-y-4">
              {allocationRows.map((row) => (
                <AccountAllocationItem
                  key={row.accountId}
                  currency={currency}
                  row={row}
                />
              ))}
            </div>
          </div>
        ) : hasValuationData ? (
          <AccountAllocationUnavailableState />
        ) : (
          <AccountAllocationEmptyState />
        )}
      </div>
    </Card>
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

function AccountAllocationItem({
  currency,
  row,
}: {
  currency: string;
  row: AccountAllocationRow;
}) {
  return (
    <article className="space-y-2">
      <div className="flex items-start justify-between gap-4 text-sm">
        <div className="min-w-0">
          <p className="truncate font-medium text-white">{row.accountName}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{row.familyLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {formatMoneyCurrency(row.totalValue.toFixed(2), currency)}
            </span>
          </div>
        </div>
        <p className="shrink-0 text-sm font-medium tabular-nums text-zinc-300">
          {formatAllocationPercentage(row.percentage)}
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${row.percentage}%` }}
        />
      </div>
    </article>
  );
}

function getAccountAllocationRows(
  point: PortfolioWealthValuationTimelinePoint,
): AccountAllocationRow[] {
  const totalValue = Number(point.totalValue);

  if (totalValue <= 0) {
    return [];
  }

  return point.accounts
    .map((account) => {
      const accountValue = Number(account.totalValue);

      return {
        accountId: account.accountId,
        accountName: account.accountName,
        familyLabel: getAccountAllocationFamilyLabel(account.valuationFamily),
        percentage: (accountValue / totalValue) * 100,
        totalValue: accountValue,
      };
    })
    .sort(
      (left, right) =>
        right.totalValue - left.totalValue ||
        left.accountName.localeCompare(right.accountName) ||
        left.accountId.localeCompare(right.accountId),
    );
}

function getAccountAllocationFamilyLabel(
  valuationFamily: PortfolioAccountValuationFamily,
) {
  if (valuationFamily === 'BALANCE') {
    return 'Solde bancaire';
  }

  if (valuationFamily === 'SUPPORT') {
    return 'Supports valorisés';
  }

  return 'Titres et positions';
}

function formatAllocationPercentage(value: number) {
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
    style: 'percent',
  }).format(value / 100);
}
