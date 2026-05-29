/**
 * @fileoverview Callback endpoint that completes the admin user-management
 * reauthentication challenge after the Google provider redirects back.
 */

import { NextResponse, type NextRequest } from 'next/server';

import {
  ADMIN_SENSITIVE_REAUTH_CHALLENGE_COOKIE,
  ADMIN_SENSITIVE_REAUTH_TOKEN_PARAM,
  verifyAdminSensitiveReauthChallenge,
} from '@/lib/auth/admin-sensitive-reauth-challenge';
import { requireAuthenticatedAdminAppUser } from '@/lib/auth/app-shell-runtime';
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
  SENSITIVE_ACTION_RETURN_TO_PARAM,
} from '@/lib/constants/sensitive-actions';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitPageResponse } from '@/lib/rate-limit/responses';

/**
 * Consumes the one-time browser challenge and records recent sensitive auth.
 *
 * @param request Incoming callback request from the identity provider flow.
 * @returns Redirect response back to admin users with the challenge cookie
 * cleared.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get(
    ADMIN_SENSITIVE_REAUTH_TOKEN_PARAM,
  );
  const sensitiveActionReturnValue = normalizeSensitiveActionReturnValue(
    request.nextUrl.searchParams.get(SENSITIVE_ACTION_QUERY_PARAM),
  );
  const sensitiveActionReturnPath = normalizeAdminSensitiveActionReturnPath(
    request.nextUrl.searchParams.get(SENSITIVE_ACTION_RETURN_TO_PARAM),
  );
  const redirectUrl = new URL(
    sensitiveActionReturnPath ?? APP_ROUTES.adminAccounts,
    request.url,
  );
  const challenge = request.cookies.get(
    ADMIN_SENSITIVE_REAUTH_CHALLENGE_COOKIE,
  )?.value;

  await requireAuthenticatedAdminAppUser();
  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.sensitiveMutation,
    route: APP_ROUTES.adminSensitiveAuthCallback,
  });

  if (!rateLimit.ok) {
    return createRateLimitPageResponse(rateLimit);
  }

  const validChallenge = verifyAdminSensitiveReauthChallenge({
    challenge,
    expectedUserId: currentProfile.userId,
    secret: getServerEnv().AUTH_SECRET,
    token,
  });

  if (validChallenge) {
    const sensitiveAuthStored = await markSensitiveAuthCompletedByUserId({
      purpose: SENSITIVE_AUTH_PURPOSES.adminUserManagement,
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

  response.cookies.set(ADMIN_SENSITIVE_REAUTH_CHALLENGE_COOKIE, '', {
    maxAge: 0,
    path: APP_ROUTES.admin,
  });

  return response;
}

function normalizeAdminSensitiveActionReturnPath(value: string | null) {
  if (!value) {
    return null;
  }

  const trimmedValue = value.trim();

  if (
    !trimmedValue ||
    !trimmedValue.startsWith(`${APP_ROUTES.adminAccounts}/`) ||
    trimmedValue.startsWith('//') ||
    trimmedValue.includes('://')
  ) {
    return null;
  }

  return trimmedValue;
}
