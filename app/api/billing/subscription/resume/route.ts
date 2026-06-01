/**
 * @fileoverview Authenticated endpoint for undoing scheduled subscription cancellation.
 */

import { NextResponse } from 'next/server';

import { requireCurrentProfile } from '@/lib/auth/profile-runtime';
import { resumeBillingSubscriptionForProfile } from '@/lib/billing/subscription-resume';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

/**
 * Restores a subscription that was scheduled to cancel at period end.
 *
 * @param request Incoming same-origin request.
 * @returns Success response or a response-safe failure message.
 */
export async function POST(request: Request): Promise<NextResponse> {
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
    policyName: RATE_LIMIT_POLICY_NAMES.billingMutation,
    route: '/api/billing/subscription/resume',
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const result = await resumeBillingSubscriptionForProfile(
    currentProfile.profile.id,
  );

  if (result.ok) {
    return NextResponse.json({ ok: true });
  }

  if (result.code === 'missing-subscription') {
    return NextResponse.json(
      { message: 'Aucun abonnement Stripe actif n’est associé à ce profil.' },
      { status: 404 },
    );
  }

  if (result.code === 'not-scheduled') {
    return NextResponse.json(
      { message: 'Aucune annulation n’est programmée pour cet abonnement.' },
      { status: 409 },
    );
  }

  return NextResponse.json(
    { message: 'Impossible de réactiver l’abonnement Stripe.' },
    { status: 502 },
  );
}
