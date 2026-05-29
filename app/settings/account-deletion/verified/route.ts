/**
 * @fileoverview Callback endpoint that completes the account-deletion
 * reauthentication challenge after the Google provider redirects back.
 */

import { NextResponse, type NextRequest } from 'next/server';

import { ACCOUNT_DELETION_REAUTH_CHALLENGE_COOKIE } from '@/lib/auth/account-deletion-policy';
import { verifyAccountDeletionReauthChallenge } from '@/lib/auth/account-deletion-reauth-challenge';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  markSensitiveAuthCompletedByUserId,
  SENSITIVE_AUTH_PURPOSES,
} from '@/lib/auth/sensitive-auth-store';
import { getServerEnv } from '@/lib/config/server-env';
import { APP_ROUTES } from '@/lib/constants/routes';
import {
  normalizeSensitiveActionReturnValue,
  SENSITIVE_ACTION_QUERY_PARAM,
} from '@/lib/constants/sensitive-actions';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitPageResponse } from '@/lib/rate-limit/responses';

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

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    route: APP_ROUTES.accountDeletionReauthCallback,
  });

  if (!rateLimit.ok) {
    return createRateLimitPageResponse(rateLimit);
  }

  const validChallenge = verifyAccountDeletionReauthChallenge({
    challenge,
    expectedUserId: currentProfile.userId,
    secret: getServerEnv().AUTH_SECRET,
    token,
  });

  if (validChallenge) {
    const sensitiveAuthStored = await markSensitiveAuthCompletedByUserId({
      purpose: SENSITIVE_AUTH_PURPOSES.accountDeletion,
      userId: currentProfile.userId,
    });

    if (sensitiveAuthStored && sensitiveActionReturnValue) {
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
