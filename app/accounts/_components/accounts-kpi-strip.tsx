/**
 * @fileoverview Reusable server-rendered portfolio KPI strip for accounts.
 */

import type { ProfileSummary } from '@/lib/auth/profile';

import { DashboardKpiSectionView } from '@/app/dashboard/_components/dashboard-kpi-section';
import { loadDashboardKpiServerData } from '@/app/dashboard/_services/dashboard-server-data';

/**
 * Loads and renders the shared portfolio summary strip for the accounts route.
 *
 * @param props Authenticated profile used to scope dashboard KPI data.
 * @returns The compact four-metric portfolio summary.
 */
export async function AccountsKpiStrip({
  profile,
}: {
  profile: ProfileSummary;
}) {
  const data = await loadDashboardKpiServerData(profile);

  return (
    <DashboardKpiSectionView
      data={data}
      showDetails={false}
      showSupportingStatus
    />
  );
}
