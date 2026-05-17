'use client';

/**
 * @fileoverview Deferred account fiscal card that keeps tax-lot history out of
 * the initial account detail route payload.
 */

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';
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
  positions: readonly PortfolioPositionSummary[];
  readOnly: boolean;
};

/**
 * Loads fiscal history after hydration and renders the existing fiscal card.
 *
 * @param account Account used for fiscal policy and form scoping.
 * @param positions Account positions used by fiscal import controls.
 * @param readOnly Whether fiscal controls should hide mutations.
 * @returns Deferred fiscal card with loading and error states.
 */
export function AccountFiscalCardDeferred({
  account,
  positions,
  readOnly,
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
    return <AccountFiscalCardLoading />;
  }

  if (result.status === 'error') {
    return <AccountFiscalCardError message={result.message} />;
  }

  return (
    <AccountFiscalCard
      account={account}
      positions={positions}
      readOnly={readOnly}
      taxLots={result.data.taxLots}
    />
  );
}

function AccountFiscalCardLoading() {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-5">
        <div className="space-y-3">
          <CardLabel>Fiscalité</CardLabel>
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </div>
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    </Card>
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
