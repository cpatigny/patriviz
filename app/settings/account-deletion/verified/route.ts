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
  const response = NextResponse.redirect(redirectUrl);
  const token = request.nextUrl.searchParams.get(
    ACCOUNT_DELETION_REAUTH_TOKEN_PARAM,
  );
  const challenge = request.cookies.get(
    ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE,
  )?.value;

  response.cookies.set(ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE, '', {
    maxAge: 0,
    path: APP_ROUTES.settings,
  });

  const currentProfile = await requireCurrentProfile();
  const validChallenge = verifyAccountDeletionReauthChallenge({
    challenge,
    expectedUserId: currentProfile.userId,
    secret: getServerEnv().AUTH_SECRET,
    token,
  });

  if (!validChallenge) {
    return response;
  }

  await markSensitiveAuthCompletedByEmail(currentProfile.email);

  return response;
}
