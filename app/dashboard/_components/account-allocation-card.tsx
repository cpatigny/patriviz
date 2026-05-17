/**
 * @fileoverview Current account allocation snapshot for the dashboard.
 */

import { ActionArrowLink } from '@/components/ui/action';
import { CardTitle } from '@/components/ui/card';
import { ResponsiveHelp } from '@/components/ui/help';
import { APP_ROUTES } from '@/lib/constants/routes';

import { DashboardAllocationListCard } from './dashboard-allocation-list-card';
import type { DashboardAccountAllocationData } from './dashboard-allocation-model';

type AccountAllocationCardProps = {
  allocation: DashboardAccountAllocationData;
  currency: string;
};

const ACCOUNT_ALLOCATION_HELP =
  'Chaque compte est classé selon la nature de sa valeur : titres et positions pour les actifs suivis en quantité, supports valorisés pour les enveloppes suivies en montant, solde bancaire pour l’épargne bancaire.';

/**
 * Shows where the latest consolidated wealth value is currently allocated.
 *
 * @param allocation Display-ready current allocation rows.
 * @param currency Currency used by account valuations.
 * @returns Current allocation card with one row per valued account.
 */
export function AccountAllocationCard({
  allocation,
  currency,
}: AccountAllocationCardProps) {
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
      hasUnavailableData={allocation.hasValuationData}
      listLabel="Comptes dans la répartition"
      rows={allocation.rows}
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
      totalValue={allocation.totalValue}
      unavailableDescription="Le total valorisé est nul ou négatif, donc les pourcentages par compte ne peuvent pas être affichés de façon pertinente."
    />
  );
}
