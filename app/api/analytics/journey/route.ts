/** @fileoverview Consented, same-origin acquisition claims with no identity payload. */
import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  ANALYTICS_CONSENT_COOKIE,
  getAnalyticsObservationVersion,
} from '@/lib/analytics/consent';
import { claimJourneyMilestones } from '@/lib/analytics/journey-repository';
import { APP_ROUTES } from '@/lib/constants/routes';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const PRIVATE_HEADERS = { 'Cache-Control': 'private, no-store' };

/**
 * Claims profile milestones from durable state, ignoring all client payloads.
 * @param request Same-origin request carrying current consent and session cookies.
 * @returns At-most-once milestone names, never profile/user IDs or financial data.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const sameOrigin = validateRouteHandlerSameOrigin(request);
  if (!sameOrigin.ok || !request.headers.get('origin')) {
    return NextResponse.json(
      { events: [] },
      { status: 403, headers: PRIVATE_HEADERS },
    );
  }
  const observationVersion = getAnalyticsObservationVersion(
    request.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value,
  );
  if (!observationVersion) {
    return NextResponse.json({ events: [] }, { headers: PRIVATE_HEADERS });
  }
  const currentProfile = await getCurrentProfile();
  if (!currentProfile)
    return NextResponse.json(
      { events: [] },
      { status: 401, headers: PRIVATE_HEADERS },
    );
  const rateLimit = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(currentProfile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
    route: APP_ROUTES.analyticsJourney,
  });
  if (!rateLimit.ok) {
    const response = createRateLimitResponse(rateLimit);
    response.headers.set('Cache-Control', PRIVATE_HEADERS['Cache-Control']);
    return response;
  }
  try {
    const events = await claimJourneyMilestones(
      currentProfile.profile.id,
      observationVersion,
    );
    return NextResponse.json({ events }, { headers: PRIVATE_HEADERS });
  } catch {
    return NextResponse.json(
      { events: [] },
      { status: 503, headers: PRIVATE_HEADERS },
    );
  }
}
