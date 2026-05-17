/**
 * @fileoverview Low-priority dashboard allocation section streamed after
 * current values, activity cards, and performance charts.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';

import { AccountAllocationCard } from './account-allocation-card';
import { AccountTypeAllocationCard } from './account-type-allocation-card';
import { AssetTypeAllocationCard } from './asset-type-allocation-card';
import { loadDashboardAllocationServerData } from '../_services/dashboard-server-data';

/**
 * Loads and renders bottom-of-page allocation cards.
 *
 * @param props Profile id used to scope current allocation aggregates.
 * @returns Allocation cards plus account navigation card.
 */
export async function DashboardAllocationSection({
  profileId,
}: {
  profileId: string;
}) {
  const dashboardData = await loadDashboardAllocationServerData(profileId);

  return (
    <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <AccountAllocationCard
        allocation={dashboardData.accountAllocation}
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
      />
      <AccountTypeAllocationCard
        allocation={dashboardData.accountTypeAllocation}
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
      />
      <AssetTypeAllocationCard
        allocation={dashboardData.assetTypeAllocation}
        currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
      />
      <Card className="px-6 py-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <CardLabel>Comptes</CardLabel>
            <CardTitle size="lg">Comptes suivis</CardTitle>
            <CardDescription>
              Consultez vos comptes actifs et archivés, puis gérez les
              opérations, valorisations et soldes qui alimentent les graphiques.
            </CardDescription>
          </div>
          <ActionArrowLink href={APP_ROUTES.accounts}>
            Voir les comptes
          </ActionArrowLink>
        </div>
      </Card>
    </section>
  );
}
