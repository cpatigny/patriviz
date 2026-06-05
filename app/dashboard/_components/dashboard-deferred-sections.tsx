/**
 * @fileoverview Streamed dashboard sections kept out of the critical shell.
 */

import type { ProfileSummary } from '@/lib/auth/profile';
import { captureServerError } from '@/lib/observability/server-error-tracking';

import { AnnualPerformanceSection } from '@/components/portfolio/annual-performance-section';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { CardLabel } from '@/components/ui/card-label';
import { Skeleton } from '@/components/ui/skeleton';

import {
  loadDashboardSecondaryServerData,
  type DashboardSecondaryServerData,
} from '../_services/dashboard-server-data';
import { DashboardDeferredSectionsClient } from './dashboard-deferred-sections-client';

type DashboardDeferredSectionsProps = {
  currency: string;
  profile: ProfileSummary;
};

/**
 * Streams expensive dashboard sections after the critical dashboard response.
 *
 * @param currency Currency used by dashboard chart and table values.
 * @param profile Authenticated profile used to scope deferred dashboard reads.
 * @returns Deferred performance sections with a stable error state.
 */
export async function DashboardDeferredSections({
  currency,
  profile,
}: DashboardDeferredSectionsProps) {
  let data: DashboardSecondaryServerData;

  try {
    data = await loadDashboardSecondaryServerData(profile);
  } catch (error) {
    captureServerError(error, {
      event: 'dashboard.secondary.load_failed',
      operation: 'load_dashboard_secondary_data',
      route: '/dashboard',
    });

    return (
      <DashboardDeferredSectionsError message="Les données de performance n'ont pas pu être chargées pour le moment." />
    );
  }

  return <DashboardDeferredSectionsClient currency={currency} data={data} />;
}

export function DashboardDeferredSectionsLoading({
  currency,
}: {
  currency: string;
}) {
  return (
    <>
      <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Évolution du patrimoine</CardLabel>
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
        <div className="space-y-5">
          <div className="space-y-3">
            <CardLabel size="md">Capital investi et valeur actuelle</CardLabel>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          <Skeleton className="h-[17.5rem] w-full rounded-xl" />
        </div>
      </Card>
      <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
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
    <Card className="min-w-0 overflow-hidden px-6 py-6">
      <div className="space-y-2">
        <CardLabel>Performance</CardLabel>
        <CardTitle size="lg">Données indisponibles</CardTitle>
        <CardDescription>{message}</CardDescription>
      </div>
    </Card>
  );
}
