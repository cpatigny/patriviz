'use client';

/**
 * @fileoverview Tabbed dashboard allocation view for the portfolio synthesis.
 */

import { CardDescription, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { AccountAllocationCard } from './account-allocation-card';
import { AccountTypeAllocationCard } from './account-type-allocation-card';
import { AssetTypeAllocationCard } from './asset-type-allocation-card';
import type { DashboardAllocationServerData } from '../_services/dashboard-server-data';

type DashboardAllocationTabsProps = {
  currency: string;
  data: DashboardAllocationServerData;
};

const DASHBOARD_ALLOCATION_DEFAULT_VIEW = 'asset-class';

/**
 * Renders one allocation view at a time to avoid competing breakdown cards.
 *
 * @param currency Currency used by allocation values.
 * @param data Display-ready allocation rows and totals.
 * @returns Tabbed allocation card with asset-class, account, and envelope views.
 */
export function DashboardAllocationTabs({
  currency,
  data,
}: DashboardAllocationTabsProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl space-y-2">
          <CardTitle size="xl">Où votre patrimoine est investi</CardTitle>
          <CardDescription>
            Consultez une seule lecture à la fois : grandes classes d’actifs,
            comptes suivis ou enveloppes patrimoniales.
          </CardDescription>
        </div>
      </div>

      <Tabs defaultValue={DASHBOARD_ALLOCATION_DEFAULT_VIEW}>
        <TabsList
          aria-label="Mode de répartition du patrimoine"
          variant="accent"
        >
          <TabsTrigger value="asset-class">
            <span className="sm:hidden">Actifs</span>
            <span className="hidden sm:inline">Par classe d’actifs</span>
          </TabsTrigger>
          <TabsTrigger value="account">
            <span className="sm:hidden">Comptes</span>
            <span className="hidden sm:inline">Par compte</span>
          </TabsTrigger>
          <TabsTrigger value="envelope">
            <span className="sm:hidden">Enveloppes</span>
            <span className="hidden sm:inline">Par enveloppe</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="asset-class">
          <AssetTypeAllocationCard
            allocation={data.assetTypeAllocation}
            currency={currency}
            showHeader={false}
          />
        </TabsContent>
        <TabsContent value="account">
          <AccountAllocationCard
            allocation={data.accountAllocation}
            currency={currency}
            showHeader={false}
          />
        </TabsContent>
        <TabsContent value="envelope">
          <AccountTypeAllocationCard
            allocation={data.accountTypeAllocation}
            currency={currency}
            showHeader={false}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
