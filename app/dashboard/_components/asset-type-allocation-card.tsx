/**
 * @fileoverview Dashboard allocation by practical asset family.
 */

import type { DashboardAssetTypeAllocationData } from './dashboard-allocation-model';
import { DashboardAllocationListCard } from './dashboard-allocation-list-card';

type AssetTypeAllocationCardProps = {
  allocation: DashboardAssetTypeAllocationData;
  currency: string;
};

/**
 * Shows the latest valued positions grouped by practical asset family.
 *
 * @param allocation Display-ready asset-family allocation rows.
 * @param currency Currency used by dashboard valuations.
 * @returns Ranked allocation card by asset family.
 */
export function AssetTypeAllocationCard({
  allocation,
  currency,
}: AssetTypeAllocationCardProps) {
  return (
    <DashboardAllocationListCard
      currency={currency}
      description={
        <>
          Dernière valeur connue de vos positions, regroupée par grande famille
          d’actifs hors liquidités.
        </>
      }
      emptyDescription="Ajoutez des valorisations sur vos positions pour voir leur répartition par type d’actif."
      listLabel="Types d’actifs dans la répartition"
      rows={allocation.rows}
      title="Valeur par type d’actif"
      totalLabel="Total investi"
      totalValue={allocation.totalValue}
    />
  );
}
