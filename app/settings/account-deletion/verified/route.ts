/**
 * @fileoverview Callback endpoint that completes the account-deletion
 * reauthentication challenge after the Google provider redirects back.
 */

import { NextResponse, type NextRequest } from 'next/server';

import { markSensitiveAuthCompletedByEmail } from '@/lib/auth/account-deletion-repository';
import { ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE } from '@/lib/auth/account-deletion-policy';
import { verifyAccountDeletionReauthChallenge } from '@/lib/auth/account-deletion-reauth-challenge';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { getServerEnv } from '@/lib/config/server-env';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  normalizeSensitiveActionReturnValue,
  SENSITIVE_ACTION_QUERY_PARAM,
} from '@/lib/constants/sensitive-actions';

const ACCOUNT_DELETION_REAUTH_TOKEN_PARAM = 'token';

/**
 * Consumes the one-time browser challenge and records recent sensitive auth.
 *
 * @param request Incoming callback request from the identity provider flow.
 * @returns Redirect response back to settings with the challenge cookie cleared.
 */
export async function GET(request: NextRequest) {
  const redirectUrl = new URL(APP_ROUTES.settings, request.url);
  redirectUrl.hash = 'zone-sensible';
  const token = request.nextUrl.searchParams.get(
    ACCOUNT_DELETION_REAUTH_TOKEN_PARAM,
  );
  const sensitiveActionReturnValue = normalizeSensitiveActionReturnValue(
    request.nextUrl.searchParams.get(SENSITIVE_ACTION_QUERY_PARAM),
  );
  const challenge = request.cookies.get(
    ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE,
  )?.value;

  const currentProfile = await requireCurrentProfile();
  const validChallenge = verifyAccountDeletionReauthChallenge({
    challenge,
    expectedUserId: currentProfile.userId,
    secret: getServerEnv().AUTH_SECRET,
    token,
  });

  if (validChallenge) {
    await markSensitiveAuthCompletedByEmail(currentProfile.email);

    if (sensitiveActionReturnValue) {
      redirectUrl.searchParams.set(
        SENSITIVE_ACTION_QUERY_PARAM,
        sensitiveActionReturnValue,
      );
    }
  }

  const response = NextResponse.redirect(redirectUrl);

  response.cookies.set(ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE, '', {
    maxAge: 0,
    path: APP_ROUTES.settings,
  });

  return response;
}
