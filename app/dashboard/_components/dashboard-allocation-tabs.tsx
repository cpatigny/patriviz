'use client';

/**
 * @fileoverview Tabbed dashboard allocation view for the portfolio synthesis.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { AccountAllocationCard } from './account-allocation-card';
import { AccountTypeAllocationCard } from './account-type-allocation-card';
import { AssetTypeAllocationCard } from './asset-type-allocation-card';
import type { DashboardAllocationServerData } from '../_services/dashboard-server-data';

type DashboardAllocationAccountCta = {
  description: string;
  href: string;
  label: string;
  title: string;
};

type DashboardAllocationTabsProps = {
  accountCta: DashboardAllocationAccountCta;
  currency: string;
  data: DashboardAllocationServerData;
};

const DASHBOARD_ALLOCATION_DEFAULT_VIEW = 'asset-class';

/**
 * Renders one allocation view at a time to avoid competing breakdown cards.
 *
 * @param accountCta Account navigation CTA shown below the tabbed allocation.
 * @param currency Currency used by allocation values.
 * @param data Display-ready allocation rows and totals.
 * @returns Tabbed allocation card with asset-class, account, and envelope views.
 */
export function DashboardAllocationTabs({
  accountCta,
  currency,
  data,
}: DashboardAllocationTabsProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <CardLabel>Répartition du patrimoine</CardLabel>
          <CardTitle size="lg">Où votre patrimoine est investi</CardTitle>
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
          />
        </TabsContent>
        <TabsContent value="account">
          <AccountAllocationCard
            allocation={data.accountAllocation}
            currency={currency}
          />
        </TabsContent>
        <TabsContent value="envelope">
          <AccountTypeAllocationCard
            allocation={data.accountTypeAllocation}
            currency={currency}
          />
        </TabsContent>
      </Tabs>

      <Card className="px-6 py-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardLabel>Comptes</CardLabel>
            <CardTitle size="lg">{accountCta.title}</CardTitle>
            <CardDescription>{accountCta.description}</CardDescription>
          </div>
          <ActionArrowLink href={accountCta.href}>
            {accountCta.label}
          </ActionArrowLink>
        </div>
      </Card>
    </section>
  );
}
