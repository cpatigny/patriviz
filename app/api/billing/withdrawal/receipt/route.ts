/** @fileoverview Private download of an immutable withdrawal acknowledgment. */
import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import { getOwnedWithdrawalReceipt } from '@/lib/billing/withdrawal-workflow';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { APP_ROUTES } from '@/lib/constants/routes';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

/**
 * Downloads the declaration recorded for this user, never a caller-supplied document.
 * @param request Authenticated read request with receipt identifier.
 * @returns UTF-8 text attachment or a nondisclosing authorization failure.
 */
export async function GET(request: Request): Promise<Response> {
  if (!isLegacyBillingEnabled()) {
    return NextResponse.json(
      { message: 'Les opérations de facturation ne sont pas disponibles.' },
      { status: 410, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const profile = await getCurrentProfile();
  if (!profile)
    return NextResponse.json(
      { message: 'Connexion requise.' },
      { status: 401 },
    );
  const rate = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(profile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
    route: APP_ROUTES.billingWithdrawalReceipt,
  });
  if (!rate.ok) return createRateLimitResponse(rate);
  const id = new URL(request.url).searchParams.get('id');
  if (!id || !/^[a-zA-Z0-9_-]{1,100}$/u.test(id))
    return NextResponse.json(
      { message: 'Accusé introuvable.' },
      { status: 404 },
    );
  const receipt = await getOwnedWithdrawalReceipt(
    { profileId: profile.profile.id, userId: profile.userId },
    id,
  );
  if (!receipt)
    return NextResponse.json(
      { message: 'Accusé introuvable.' },
      { status: 404 },
    );
  return new Response(receipt.receiptText, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="retractation-patriviz-${id}.txt"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
