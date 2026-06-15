'use client';

/**
 * @fileoverview Deferred account fiscal card that keeps tax-lot history out of
 * the initial account detail route payload.
 */

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { BILLING_PLANS, type BillingPlan } from '@/lib/billing/billing-plans';
import type {
  PortfolioAccountSummary,
  PortfolioPositionSummary,
} from '@/lib/types/portfolio';

import {
  loadAccountFiscalDataAction,
  type AccountFiscalDataActionResult,
} from '../_actions/account-fiscal-actions';

const AccountFiscalCard = dynamic(() =>
  import('./account-fiscal-card').then((module) => module.AccountFiscalCard),
);

type AccountFiscalCardDeferredProps = {
  account: PortfolioAccountSummary;
  currentPlan?: BillingPlan;
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
  taxHistoryLimitReached?: boolean;
};

/**
 * Loads fiscal history after hydration and renders the existing fiscal card.
 * The initial state intentionally renders nothing instead of a skeleton so the
 * already-visible account page does not visually regress while tax lots load.
 *
 * @param account Account used for fiscal policy and form scoping.
 * @param positions Account positions used by fiscal import controls.
 * @param readOnly Whether fiscal controls should hide mutations.
 * @returns Deferred fiscal card with loading and error states.
 */
export function AccountFiscalCardDeferred({
  account,
  currentPlan = BILLING_PLANS.free,
  positions,
  readOnly,
  taxHistoryLimitReached = false,
}: AccountFiscalCardDeferredProps) {
  const [result, setResult] = useState<AccountFiscalDataActionResult | null>(
    null,
  );

  useEffect(() => {
    let isMounted = true;

    void loadAccountFiscalDataAction(account.id).then((nextResult) => {
      if (isMounted) {
        setResult(nextResult);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [account.id]);

  if (!result) {
    return null;
  }

  if (result.status === 'error') {
    return <AccountFiscalCardError message={result.message} />;
  }

  return (
    <AccountFiscalCard
      account={account}
      currentPlan={currentPlan}
      positions={positions}
      readOnly={readOnly}
      taxHistoryLimitReached={taxHistoryLimitReached}
      taxLots={result.data.taxLots}
    />
  );
}

function AccountFiscalCardError({ message }: { message: string }) {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-2">
        <CardLabel>Fiscalité</CardLabel>
        <CardTitle size="lg">Données fiscales indisponibles</CardTitle>
        <CardDescription>{message}</CardDescription>
      </div>
    </Card>
  );
}
