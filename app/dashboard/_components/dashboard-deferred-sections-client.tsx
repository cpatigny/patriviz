'use client';

/**
 * @fileoverview Deferred dashboard chart bundle boundary.
 */

import dynamic from 'next/dynamic';

import type { DashboardDeferredSectionsChartsProps } from './dashboard-deferred-sections-charts';

const DeferredDashboardSectionsCharts = dynamic(
  () =>
    import('./dashboard-deferred-sections-charts').then(
      (module) => module.DashboardDeferredSectionsCharts,
    ),
  {
    loading: () => null,
    ssr: false,
  },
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
  return <DeferredDashboardSectionsCharts {...props} />;
}
