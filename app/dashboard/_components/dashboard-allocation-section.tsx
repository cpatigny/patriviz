/**
 * @fileoverview Low-priority dashboard allocation section streamed after
 * current values, activity cards, and performance charts.
 */

import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';

import { DashboardAllocationTabs } from './dashboard-allocation-tabs';
import {
  loadDashboardAllocationServerData,
  type DashboardAllocationServerData,
} from '../_services/dashboard-server-data';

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

  return <DashboardAllocationSectionView data={dashboardData} />;
}

/**
 * Renders bottom-of-page allocation cards from loaded data.
 *
 * @param data Display-ready allocation rows and totals.
 * @returns Tabbed allocation analysis.
 */
export function DashboardAllocationSectionView({
  data: dashboardData,
}: {
  data: DashboardAllocationServerData;
}) {
  return (
    <DashboardAllocationTabs
      currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
      data={dashboardData}
    />
  );
}
