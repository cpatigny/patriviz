/**
 * @fileoverview Net cash contribution metric for the dashboard.
 */

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { formatMoneyCurrency } from '@/lib/formatters/money';

type NetCashContributionsCardProps = {
  currency: string;
  netCashContributions: string;
};

/**
 * Shows deposits minus withdrawals across the user's active accounts.
 *
 * @param currency Currency used by portfolio transactions.
 * @param netCashContributions Deposits minus withdrawals as a money string.
 * @returns A dashboard metric card for net cash contributions.
 */
export function NetCashContributionsCard({
  currency,
  netCashContributions,
}: NetCashContributionsCardProps) {
  return (
    <Card className="h-full px-6 py-6">
      <div className="space-y-3">
        <div className="space-y-2">
          <CardLabel>Apports nets</CardLabel>
          <CardTitle size="xl">
            {formatMoneyCurrency(netCashContributions, currency)}
          </CardTitle>
        </div>
        <CardDescription>
          Total des versements moins les retraits saisis sur vos comptes.
        </CardDescription>
      </div>
    </Card>
  );
}
