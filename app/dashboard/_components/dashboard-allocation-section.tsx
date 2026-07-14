/**
 * @fileoverview Low-priority dashboard allocation section streamed after
 * current values, activity cards, and performance charts.
 */

import { DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY } from '@/lib/constants/portfolio';
import { APP_ROUTES } from '@/lib/constants/routes';

import { DashboardAllocationTabs } from './dashboard-allocation-tabs';
import {
  loadDashboardAllocationServerData,
  type DashboardAllocationServerData,
} from '../_services/dashboard-server-data';

type DashboardAllocationAccountCta = {
  description: string;
  href: string;
  label: string;
  title: string;
};

const DEFAULT_ACCOUNT_CTA = {
  description:
    'Consultez vos comptes actifs et archivés, puis gérez les opérations, valorisations et soldes qui alimentent les graphiques.',
  href: APP_ROUTES.accounts,
  label: 'Voir les comptes',
  title: 'Comptes suivis',
} as const satisfies DashboardAllocationAccountCta;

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
 * @param accountCta CTA displayed in the fourth allocation card.
 * @param data Display-ready allocation rows and totals.
 * @returns Allocation cards plus account navigation card.
 */
export function DashboardAllocationSectionView({
  accountCta = DEFAULT_ACCOUNT_CTA,
  data: dashboardData,
}: {
  accountCta?: DashboardAllocationAccountCta;
  data: DashboardAllocationServerData;
}) {
  return (
    <DashboardAllocationTabs
      accountCta={accountCta}
      currency={DEFAULT_PORTFOLIO_ACCOUNT_CURRENCY}
      data={dashboardData}
    />
  );
}
