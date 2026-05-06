/**
 * @fileoverview Current consolidated wealth metric for the dashboard.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { APP_ROUTES } from '@/lib/constants/routes';
import { formatFullUtcDate, formatMoneyCurrency } from '@/lib/formatters/money';
import type { PortfolioCurrentWealthValueSummary } from '@/lib/portfolio/portfolio-valuations';

type CurrentWealthCardProps = {
  currency: string;
  currentWealth: PortfolioCurrentWealthValueSummary | null;
};

/**
 * Shows the latest consolidated wealth value as a standalone dashboard metric.
 *
 * @param currency Currency used by portfolio valuations.
 * @param currentWealth Latest known consolidated wealth summary.
 * @returns A current wealth card or a valuation empty state.
 */
export function CurrentWealthCard({
  currency,
  currentWealth,
}: CurrentWealthCardProps) {
  if (!currentWealth) {
    return (
      <Card className="h-full px-6 py-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <CardLabel>Valeur actuelle</CardLabel>
            <CardTitle size="xl">Aucune valorisation</CardTitle>
            <CardDescription>
              Ajoutez une première valorisation pour afficher la valeur totale
              actuelle de votre patrimoine.
            </CardDescription>
          </div>
          <ActionArrowLink href={APP_ROUTES.accounts}>
            Valoriser un compte
          </ActionArrowLink>
        </div>
      </Card>
    );
  }

  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-3">
          <div className="space-y-2">
            <CardLabel>Valeur actuelle</CardLabel>
            <CardTitle size="xl">
              {formatMoneyCurrency(currentWealth.totalValue, currency)}
            </CardTitle>
          </div>
          <CardDescription>
            Dernière valeur totale connue au{' '}
            {formatFullUtcDate(currentWealth.valuedAt)} :{' '}
            {formatMoneyCurrency(currentWealth.positionValueTotal, currency)} en
            positions valorisées +{' '}
            {formatMoneyCurrency(currentWealth.cashBalance, currency)} de
            liquidités.
          </CardDescription>
        </div>
      </div>
    </Card>
  );
}
