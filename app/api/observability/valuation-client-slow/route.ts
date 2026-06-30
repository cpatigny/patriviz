/**
 * @fileoverview Authenticated endpoint for privacy-safe slow valuation client
 * timing diagnostics.
 */

import { NextResponse, type NextRequest } from 'next/server';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { writeServerLog } from '@/lib/observability/server-logger';
import { valuationClientSlowLogPayloadSchema } from '@/lib/observability/valuation-client-slow-log';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

/**
 * Records a slow browser-side valuation mutation lifecycle sample.
 *
 * @param request Incoming same-origin JSON request.
 * @returns Empty success response, or a validation/rate-limit response.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const sameOrigin = validateRouteHandlerSameOrigin(request);

  if (!sameOrigin.ok) {
    return NextResponse.json(
      { message: sameOrigin.message },
      { status: sameOrigin.status },
    );
  }

  const currentProfile = await requireCurrentProfile({
    enforceGlobalLegalAcceptance: true,
  });
  const rateLimit = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    route: '/api/observability/valuation-client-slow',
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const payload = await parseRequestPayload(request);

  if (!payload) {
    return NextResponse.json(
      { message: 'Invalid valuation timing payload.' },
      { status: 400 },
    );
  }

  writeServerLog({
    event: 'portfolio_valuation.client_slow',
    fields: {
      connectionEffectiveType: payload.connectionEffectiveType,
      documentHidden: payload.documentHidden,
      focused: payload.focused,
      operation: payload.operation,
      outcome: payload.outcome,
      visibilityState: payload.visibilityState,
      ...payload.timings,
    },
    level: 'warn',
  });

  return new NextResponse(null, { status: 204 });
}

async function parseRequestPayload(request: NextRequest) {
  try {
    return valuationClientSlowLogPayloadSchema.parse(await request.json());
  } catch {
    return null;
  }
}
