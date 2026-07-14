/**
 * @fileoverview Mid-priority dashboard activity section streamed after KPIs.
 */

import type { ReactNode } from 'react';

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import type { ProfileSummary } from '@/lib/auth/profile';
import { formatMoneyCurrency } from '@/lib/formatters/money';
import { cn } from '@/lib/utils';

import { IncomeAndFeesCard } from './income-and-fees-card';
import { NetCashContributionsCard } from './net-cash-contributions-card';
import { RealizedGainLossCard } from './realized-gain-loss-card';
import { loadDashboardActivityServerData } from '../_services/dashboard-server-data';
import { DashboardEmptyValue } from './dashboard-empty-value';

/**
 * Loads and renders income/fees and net contribution cards.
 *
 * @param props Authenticated profile used to scope activity aggregates.
 * @returns Dashboard activity cards.
 */
export async function DashboardActivitySection({
  profile,
}: {
  profile: ProfileSummary;
}) {
  const dashboardData = await loadDashboardActivityServerData(profile);

  return <DashboardActivitySectionView data={dashboardData} />;
}

/**
 * Renders dashboard activity cards from loaded data.
 *
 * @param data Income, fees, realized gain/loss, and net contribution props.
 * @returns Dashboard activity cards.
 */
export function DashboardActivitySectionView({
  data: dashboardData,
  presentation = 'compact',
}: {
  data: Awaited<ReturnType<typeof loadDashboardActivityServerData>>;
  presentation?: 'compact' | 'cards';
}) {
  const hasRealizedGainLoss =
    dashboardData.realizedGainLoss !== null &&
    (dashboardData.realizedGainLoss.transactionCount > 0 ||
      dashboardData.realizedGainLoss.excludedCount > 0);

  if (presentation === 'compact') {
    return (
      <section className="space-y-4">
        <CardHeader className="px-0 py-0">
          <div className="space-y-2">
            <CardLabel>Mouvements et résultats</CardLabel>
            <CardTitle size="lg">Ce qui a été saisi dans le suivi</CardTitle>
            <CardDescription>
              Indicateurs issus de l’historique depuis le début du suivi. Ils ne
              constituent pas une somme comptable de la variation du patrimoine.
            </CardDescription>
          </div>
        </CardHeader>
        <div className="grid gap-4 md:grid-cols-3">
          <DashboardActivityMetricCard
            description="Versements moins retraits saisis sur vos comptes actifs."
            label="Apports nets"
            value={formatMoneyCurrency(
              dashboardData.netCashContributions,
              DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
            )}
          />
          <DashboardActivityMetricCard
            description="Gains ou pertes générés par les ventes et arbitrages sortants."
            label="Résultat réalisé"
            tone={getRealizedGainLossTone(
              dashboardData.realizedGainLoss?.amount,
            )}
            value={
              dashboardData.realizedGainLoss?.amount == null ? (
                <DashboardEmptyValue />
              ) : (
                formatMoneyCurrency(
                  dashboardData.realizedGainLoss.amount,
                  DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
                )
              )
            }
          />
          <DashboardActivityMetricCard
            description="Revenus renseignés et frais payés dans l’historique."
            label="Revenus et frais"
            value={formatMoneyCurrency(
              dashboardData.incomeAndFees.incomeTotal,
              DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY,
            )}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        'grid items-stretch gap-4',
        hasRealizedGainLoss ? 'md:grid-cols-3' : 'md:grid-cols-2',
      )}
    >
      <IncomeAndFeesCard
        breakdownRows={dashboardData.incomeBreakdown}
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
        incomeAndFees={dashboardData.incomeAndFees}
      />
      <RealizedGainLossCard
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
        realizedGainLoss={dashboardData.realizedGainLoss}
        realizedGainLossBreakdown={dashboardData.realizedGainLossBreakdown}
      />
      <NetCashContributionsCard
        breakdownRows={dashboardData.netCashContributionBreakdown}
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
        netCashContributions={dashboardData.netCashContributions}
      />
    </section>
  );
}

function DashboardActivityMetricCard({
  description,
  label,
  tone,
  value,
}: {
  description: string;
  label: string;
  tone?: 'negative' | 'positive' | undefined;
  value: ReactNode;
}) {
  return (
    <Card className="h-full px-5 py-5">
      <div className="space-y-3">
        <CardLabel>{label}</CardLabel>
        <CardTitle
          size="xl"
          className={cn(
            'font-mono tabular-nums',
            tone === 'positive' && 'text-emerald-300',
            tone === 'negative' && 'text-red-300',
          )}
        >
          {value}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
    </Card>
  );
}

function getRealizedGainLossTone(amount: string | null | undefined) {
  const numericAmount = Number(amount ?? 0);

  if (numericAmount > 0) {
    return 'positive';
  }

  if (numericAmount < 0) {
    return 'negative';
  }

  return undefined;
}
