'use server';

/**
 * @fileoverview Server actions for ending Auth.js sessions from server-rendered
 * sign-out controls.
 */

import { signOut } from '@/auth';
import { APP_ROUTES } from '@/lib/constants/routes';
import { enforceServerActionSameOrigin } from '@/lib/rate-limit/actions';

/**
 * Ends the current session after the server action request passes the shared
 * same-origin guard.
 *
 * @returns Nothing when the request is rejected before reaching Auth.js.
 */
export async function signOutAction(): Promise<void> {
  const sameOrigin = await enforceServerActionSameOrigin();

  if (!sameOrigin.ok) {
    return;
  }

  await signOut({ redirectTo: APP_ROUTES.home });
}
