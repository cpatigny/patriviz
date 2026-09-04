/**
 * @fileoverview Private, rate-limited session presentation endpoint used only
 * to progressively enhance the anonymous public header.
 */

import { NextResponse, type NextRequest } from 'next/server';

import { getOptionalAuthenticatedAppUser } from '@/lib/auth/app-shell-runtime';
import type { PublicHeaderSessionResponse } from '@/lib/auth/public-header-session';
import { APP_ROUTES } from '@/lib/constants/routes';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { getClientIp } from '@/lib/rate-limit/client-ip';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const PRIVATE_SESSION_CACHE_CONTROL = 'private, no-store';

/**
 * Returns the minimal authenticated identity needed to present the public
 * header. The response never grants access and is never cacheable.
 *
 * @param request Incoming browser request used for IP-scoped rate limiting.
 * @returns Anonymous state, a minimal presentation DTO, or a rate-limit error.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const rateLimit = await enforceRateLimit({
    actor: getClientIp(request),
    actorType: 'ip',
    policyName: RATE_LIMIT_POLICY_NAMES.authRead,
    route: APP_ROUTES.publicHeaderSession,
  });

  if (!rateLimit.ok) {
    return withPrivateSessionCachePolicy(createRateLimitResponse(rateLimit));
  }

  try {
    const user = await getOptionalAuthenticatedAppUser();
    const body: PublicHeaderSessionResponse = user
      ? {
          authenticated: true,
          billingPlan: user.billingPlan,
          email: user.email,
          isAdmin: user.isAdmin,
          name: user.name,
          role: user.role,
        }
      : { authenticated: false };

    return NextResponse.json(body, {
      headers: createPrivateSessionHeaders(),
    });
  } catch (error) {
    captureServerError(error, {
      event: 'public_header.session_lookup_failed',
      operation: 'resolvePublicHeaderSession',
      route: APP_ROUTES.publicHeaderSession,
    });

    return NextResponse.json<PublicHeaderSessionResponse>(
      { authenticated: false } satisfies PublicHeaderSessionResponse,
      {
        headers: createPrivateSessionHeaders(),
        status: 503,
      },
    );
  }
}

function createPrivateSessionHeaders() {
  return {
    'Cache-Control': PRIVATE_SESSION_CACHE_CONTROL,
    Vary: 'Cookie',
  };
}

function withPrivateSessionCachePolicy(response: NextResponse) {
  response.headers.set('Cache-Control', PRIVATE_SESSION_CACHE_CONTROL);
  response.headers.set('Vary', 'Cookie');

  return response;
}
