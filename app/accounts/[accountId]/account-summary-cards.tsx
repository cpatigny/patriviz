import { BadgeEuro, Building2, CalendarDays } from 'lucide-react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { StatusAlert } from '@/components/ui/status-alert';
import { isSingleBalancePortfolioAccountKind } from '@/lib/portfolio/portfolio-account-behavior';
import type {
  PortfolioAccountDetail,
  PortfolioAccountValuationTimelinePoint,
} from '@/lib/types/portfolio';

import { PortfolioAccountKindIcon } from '../portfolio-account-kind-icon';
import { formatCurrency, formatDate } from './account-detail-formatters';

type AccountSummaryCardsProps = {
  account: PortfolioAccountDetail;
  accountCashBalance: string;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
};

/**
 * Top account summary cards for identity, cash, and latest valuation.
 *
 * @param account Account being viewed.
 * @param accountCashBalance Calculated cash balance for the account.
 * @param latestAccountValuation Latest valuation timeline point, when present.
 * @returns Equal-height summary card grid.
 */
export function AccountSummaryCards({
  account,
  accountCashBalance,
  latestAccountValuation,
}: AccountSummaryCardsProps) {
  const hasNegativeCashBalance = Number(accountCashBalance) < 0;
  const singleBalance = isSingleBalancePortfolioAccountKind(account.kind);

  return (
    <section className="grid items-stretch gap-4 xl:grid-cols-3">
      <Card className="h-full px-6 py-6">
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <CardLabel>Compte</CardLabel>
              <CardTitle size="lg">{account.name}</CardTitle>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-fill-strong text-zinc-100">
              <PortfolioAccountKindIcon
                kind={account.kind}
                aria-hidden="true"
                className="h-4.5 w-4.5"
              />
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Building2 aria-hidden="true" className="h-4 w-4" />
              <span>
                {account.institution ?? 'Établissement non renseigné'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <BadgeEuro aria-hidden="true" className="h-4 w-4" />
              <span>{account.currency}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
              <span>Ouvert le {formatDate(account.openedAt)}</span>
            </div>
          </div>
        </div>
      </Card>

      <Card className="h-full px-6 py-6">
        <CardLabel>{singleBalance ? 'Solde calculé' : 'Liquidités'}</CardLabel>
        <CardTitle size="xl" className="mt-3">
          {formatCurrency(accountCashBalance, account.currency)}
        </CardTitle>
        <CardDescription className="mt-3">
          {singleBalance
            ? 'Solde déduit des versements, retraits et intérêts enregistrés sur ce compte.'
            : 'Solde déduit des opérations déjà enregistrées sur ce compte.'}
        </CardDescription>
        {hasNegativeCashBalance ? (
          <StatusAlert
            variant="warning"
            title={singleBalance ? 'Solde négatif' : 'Liquidités négatives'}
            description="Certaines opérations ont probablement été saisies avant les versements correspondants."
            className="mt-4 rounded-xl"
          />
        ) : null}
      </Card>

      <AccountValuationSummaryCard
        account={account}
        currency={account.currency}
        latestAccountValuation={latestAccountValuation}
      />
    </section>
  );
}

function AccountValuationSummaryCard({
  account,
  currency,
  latestAccountValuation,
}: {
  account: PortfolioAccountDetail;
  currency: string;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint | null;
}) {
  const singleBalance = isSingleBalancePortfolioAccountKind(account.kind);

  return (
    <Card className="h-full px-6 py-6">
      <CardLabel>
        {singleBalance ? 'Dernier solde valorisé' : 'Dernière valorisation'}
      </CardLabel>
      {latestAccountValuation ? (
        <>
          <CardTitle size="xl" className="mt-3">
            {formatCurrency(latestAccountValuation.totalValue, currency)}
          </CardTitle>
          <CardDescription className="mt-3">
            {getLatestValuationDescription({
              currency,
              latestAccountValuation,
              singleBalance,
            })}
          </CardDescription>
        </>
      ) : (
        <>
          <CardTitle size="lg" className="mt-3">
            Aucune valorisation
          </CardTitle>
          <CardDescription className="mt-3">
            Ajoutez une première valorisation pour suivre l’évolution de ce
            compte dans le temps.
          </CardDescription>
        </>
      )}
    </Card>
  );
}

function getLatestValuationDescription({
  currency,
  latestAccountValuation,
  singleBalance,
}: {
  currency: string;
  latestAccountValuation: PortfolioAccountValuationTimelinePoint;
  singleBalance: boolean;
}) {
  if (singleBalance) {
    return `Solde saisi au ${formatDate(latestAccountValuation.valuedAt)}.`;
  }

  return `Au ${formatDate(latestAccountValuation.valuedAt)} · ${formatCurrency(
    latestAccountValuation.positionValueTotal,
    currency,
  )} en positions et ${formatCurrency(
    latestAccountValuation.cashBalance,
    currency,
  )} en liquidités.`;
}
