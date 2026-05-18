'use server';

/**
 * @fileoverview Server actions for deferred dashboard performance sections.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { captureServerError } from '@/lib/observability/server-error-tracking';

import {
  loadDashboardSecondaryServerData,
  type DashboardSecondaryServerData,
} from '../_services/dashboard-server-data';

export type DashboardSecondaryDataActionResult =
  | {
      data: DashboardSecondaryServerData;
      status: 'success';
    }
  | {
      message: string;
      status: 'error';
    };

/**
 * Loads dashboard sections intentionally kept out of the initial SSR payload.
 *
 * @returns Deferred dashboard chart and annual performance data.
 */
export async function loadDashboardSecondaryDataAction(): Promise<DashboardSecondaryDataActionResult> {
  const currentProfile = await requireCurrentProfile();

  try {
    return {
      data: await loadDashboardSecondaryServerData(currentProfile.profile),
      status: 'success',
    };
  } catch (error) {
    captureServerError(error, {
      event: 'dashboard.secondary.load_failed',
      operation: 'load_dashboard_secondary_data',
      route: '/dashboard',
    });

    return {
      message:
        "Les données de performance n'ont pas pu être chargées pour le moment.",
      status: 'error',
    };
  }
}
