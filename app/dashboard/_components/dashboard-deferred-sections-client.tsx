'use client';

/**
 * @fileoverview Deferred dashboard chart bundle boundary.
 */

import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

import type { DashboardDeferredSectionsChartsProps } from './dashboard-deferred-sections-charts';

const DeferredDashboardSectionsCharts = lazy(() =>
  import('./dashboard-deferred-sections-charts').then((module) => ({
    default: module.DashboardDeferredSectionsCharts,
  })),
);

/**
 * Loads dashboard chart widgets outside the initial dashboard bundle.
 *
 * @param props Server-derived dashboard chart props.
 * @returns Dynamically loaded dashboard chart widgets.
 */
export function DashboardDeferredSectionsClient(
  props: DashboardDeferredSectionsChartsProps,
) {
  const { ref, shouldLoad } = useNearViewport<HTMLDivElement>();

  return (
    <div ref={ref} className="grid min-w-0 gap-4 lg:gap-4">
      {shouldLoad ? (
        <Suspense fallback={<DashboardChartsLoading />}>
          <DeferredDashboardSectionsCharts {...props} />
        </Suspense>
      ) : (
        <DashboardChartsLoading />
      )}
    </div>
  );
}

function DashboardChartsLoading() {
  return (
    <>
      <DashboardChartLoadingCard />
      <DashboardChartLoadingCard />
      <DashboardChartLoadingCard />
      <Card className="min-w-0 overflow-hidden px-6 py-6">
        <div className="space-y-4">
          <Skeleton className="h-4 w-36 rounded-full" />
          <Skeleton className="h-8 w-48 rounded-full" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      </Card>
    </>
  );
}

function DashboardChartLoadingCard() {
  return (
    <Card className="min-w-0 overflow-hidden px-5 py-5 sm:px-6">
      <div className="space-y-5">
        <div className="space-y-3">
          <Skeleton className="h-4 w-40 rounded-full" />
          <Skeleton className="h-8 w-44 rounded-full" />
          <Skeleton className="h-4 w-full max-w-md rounded-full" />
        </div>
        <Skeleton className="h-[17.5rem] w-full rounded-xl" />
      </div>
    </Card>
  );
}

function useNearViewport<TElement extends Element>() {
  const ref = useRef<TElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (shouldLoad) {
      return;
    }

    const element = ref.current;

    if (!element || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px 0px' },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [shouldLoad]);

  return { ref, shouldLoad };
}
