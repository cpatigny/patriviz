'use server';

/**
 * @fileoverview Server actions for deferred dashboard performance sections.
 */

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';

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
    console.error('Failed to load deferred dashboard sections.', error);

    return {
      message:
        "Les données de performance n'ont pas pu être chargées pour le moment.",
      status: 'error',
    };
  }
}
