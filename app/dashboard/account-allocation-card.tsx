/**
 * @fileoverview Current account allocation snapshot for the dashboard.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { CardTitle } from '@/components/ui/card';
import { ResponsiveHelp } from '@/components/ui/help';
import { APP_ROUTES } from '@/lib/constants/routes';
import type {
  PortfolioAccountValuationFamily,
  PortfolioWealthValuationTimelinePoint,
} from '@/lib/types/portfolio';

import {
  DashboardAllocationListCard,
  type DashboardAllocationListRow,
} from './dashboard-allocation-list-card';

type AccountAllocationCardProps = {
  currency: string;
  timeline: PortfolioWealthValuationTimelinePoint[];
};

const ACCOUNT_ALLOCATION_HELP =
  'Chaque compte est classé selon la nature de sa valeur : titres et positions pour les actifs suivis en quantité, supports valorisés pour les enveloppes suivies en montant, solde bancaire pour l’épargne bancaire.';

/**
 * Shows where the latest consolidated wealth value is currently allocated.
 *
 * @param currency Currency used by account valuations.
 * @param timeline Consolidated wealth timeline sorted newest first.
 * @returns Current allocation card with one row per valued account.
 */
export function AccountAllocationCard({
  currency,
  timeline,
}: AccountAllocationCardProps) {
  const latestPoint = timeline.at(0);
  const allocationRows = latestPoint
    ? getAccountAllocationRows(latestPoint)
    : [];
  const hasValuationData = Boolean(latestPoint);

  return (
    <DashboardAllocationListCard
      currency={currency}
      description={
        <>
          Dernière répartition connue de votre patrimoine par compte, avec le
          type de valeur suivi.
        </>
      }
      emptyAction={
        <ActionArrowLink href={APP_ROUTES.accounts}>
          Voir les comptes
        </ActionArrowLink>
      }
      emptyDescription="Ajoutez une valorisation ou un solde sur un compte pour voir sa place dans votre patrimoine."
      hasUnavailableData={hasValuationData}
      listLabel="Comptes dans la répartition"
      rows={allocationRows}
      title={
        <div className="flex items-center gap-2">
          <CardTitle size="lg">Valeur par compte</CardTitle>
          <ResponsiveHelp
            description={ACCOUNT_ALLOCATION_HELP}
            label="Valeur par compte"
          />
        </div>
      }
      totalLabel="Total valorisé"
      totalValue={Number(latestPoint?.totalValue ?? 0)}
      unavailableDescription="Le total valorisé est nul ou négatif, donc les pourcentages par compte ne peuvent pas être affichés de façon pertinente."
    />
  );
}

function getAccountAllocationRows(
  point: PortfolioWealthValuationTimelinePoint,
): DashboardAllocationListRow[] {
  const totalValue = Number(point.totalValue);

  if (totalValue <= 0) {
    return [];
  }

  return point.accounts
    .map((account) => {
      const accountValue = Number(account.totalValue);

      return {
        detail: getAccountAllocationFamilyLabel(account.valuationFamily),
        id: account.accountId,
        label: account.accountName,
        percentage: (accountValue / totalValue) * 100,
        totalValue: accountValue,
      };
    })
    .sort(
      (left, right) =>
        right.totalValue - left.totalValue ||
        left.label.localeCompare(right.label) ||
        left.id.localeCompare(right.id),
    );
}

function getAccountAllocationFamilyLabel(
  valuationFamily: PortfolioAccountValuationFamily,
) {
  if (valuationFamily === 'BALANCE') {
    return 'Solde bancaire';
  }

  if (valuationFamily === 'SUPPORT') {
    return 'Supports valorisés';
  }

  return 'Titres et positions';
}
