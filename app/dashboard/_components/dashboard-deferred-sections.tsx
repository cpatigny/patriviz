'use client';

/**
 * @fileoverview Client-loaded dashboard sections kept out of initial SSR.
 */

import { useEffect, useState } from 'react';

import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { UnrealizedGainEvolutionChart } from '@/components/portfolio/unrealized-gain-evolution-chart';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';

import {
  loadDashboardSecondaryDataAction,
  type DashboardSecondaryDataActionResult,
} from '../_actions/dashboard-secondary-actions';
import { InvestmentValueChart } from './investment-value-chart';
import { WealthEvolutionChart } from './wealth-evolution-chart';

type DashboardDeferredSectionsProps = {
  currency: string;
};

/**
 * Loads expensive dashboard sections after the critical dashboard response.
 *
 * @param currency Currency used by dashboard chart and table values.
 * @returns Deferred performance sections with loading and error states.
 */
export function DashboardDeferredSections({
  currency,
}: DashboardDeferredSectionsProps) {
  const [result, setResult] =
    useState<DashboardSecondaryDataActionResult | null>(null);

  useEffect(() => {
    let isMounted = true;

    void loadDashboardSecondaryDataAction().then((nextResult) => {
      if (isMounted) {
        setResult(nextResult);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  if (!result) {
    return <DashboardDeferredSectionsLoading currency={currency} />;
  }

  if (result.status === 'error') {
    return <DashboardDeferredSectionsError message={result.message} />;
  }

  return (
    <>
      <WealthEvolutionChart
        currency={currency}
        timeline={result.data.wealthTimeline}
      />
      <InvestmentValueChart
        currency={currency}
        timeline={result.data.investmentValueTimeline}
      />
      <UnrealizedGainEvolutionChart
        currency={currency}
        scope="portfolio"
        timeline={result.data.investmentValueTimeline}
      />
      <AnnualPerformanceSection
        currency={currency}
        rows={result.data.annualPerformanceRows}
        scope="portfolio"
      />
    </>
  );
}

function DashboardDeferredSectionsLoading({ currency }: { currency: string }) {
  return (
    <>
      <Card className="px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Évolution du patrimoine</CardLabel>
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <Card className="px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Investi vs valeur</CardLabel>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <Card className="px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Évolution des plus-values</CardLabel>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <AnnualPerformanceSection
        currency={currency}
        loading
        rows={[]}
        scope="portfolio"
      />
    </>
  );
}

function DashboardDeferredSectionsError({ message }: { message: string }) {
  return (
    <Card className="px-6 py-6">
      <div className="space-y-2">
        <CardLabel>Performance</CardLabel>
        <CardTitle size="lg">Données indisponibles</CardTitle>
        <CardDescription>{message}</CardDescription>
      </div>
    </Card>
  );
}
