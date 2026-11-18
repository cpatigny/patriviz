/** @fileoverview Authenticated, rate-limited online withdrawal declarations. */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentProfile } from '@/lib/auth/profile-runtime';
import {
  getWithdrawalPreview,
  submitWithdrawal,
} from '@/lib/billing/withdrawal-workflow';
import { deliverWithdrawalReceipt } from '@/lib/billing/withdrawal-delivery';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { APP_ROUTES } from '@/lib/constants/routes';
import { validateRouteHandlerSameOrigin } from '@/lib/http/same-origin';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { getCurrentProfileRateLimitActor } from '@/lib/rate-limit/actions';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const declarationSchema = z
  .object({
    confirmed: z.literal(true),
    name: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .regex(/^[^\r\n\t\u0000-\u001f\u007f]+$/u),
    email: z.email().max(254),
    // A stale form must not apply its declaration to a replacement subscription.
    // This is a precondition, never an authority for ownership or eligibility.
    contractReference: z
      .string()
      .regex(/^sub_[a-zA-Z0-9]+$/)
      .max(255),
  })
  .strict();
const MAX_DECLARATION_BYTES = 2048;
const privateHeaders = { 'Cache-Control': 'no-store' };

/** Reads server eligibility without recording a declaration or moving money. */
export async function GET(): Promise<NextResponse> {
  if (!isLegacyBillingEnabled()) return legacyBillingUnavailable();

  const profile = await getCurrentProfile();
  if (!profile)
    return NextResponse.json(
      { message: 'Connexion requise.' },
      { status: 401, headers: privateHeaders },
    );
  const rate = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(profile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
    route: APP_ROUTES.billingWithdrawal,
  });
  if (!rate.ok) return createRateLimitResponse(rate);
  try {
    return NextResponse.json(
      await getWithdrawalPreview({
        profileId: profile.profile.id,
        userId: profile.userId,
      }),
      { headers: privateHeaders },
    );
  } catch (error) {
    captureServerError(error, {
      event: 'billing.withdrawal_preview_failed',
      operation: 'getWithdrawalPreview',
      route: APP_ROUTES.billingWithdrawal,
    });
    return NextResponse.json(
      { message: 'Impossible de vérifier cet abonnement pour le moment.' },
      { status: 503, headers: privateHeaders },
    );
  }
}

/**
 * Accepts an explicit declaration; identity, dates and refund amounts remain server-owned.
 * Current CGV acceptance is deliberately not required to exercise an existing right.
 * @param request Same-origin authenticated declaration.
 * @returns Persisted acknowledgment or an explicit eligibility/validation failure.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isLegacyBillingEnabled()) return legacyBillingUnavailable();

  if (!request.headers.get('origin'))
    return NextResponse.json(
      { message: 'Origine de la requête requise.' },
      { status: 403, headers: privateHeaders },
    );
  const origin = validateRouteHandlerSameOrigin(request);
  if (!origin.ok)
    return NextResponse.json(
      { message: origin.message },
      { status: origin.status, headers: privateHeaders },
    );
  const profile = await getCurrentProfile();
  if (!profile)
    return NextResponse.json(
      { message: 'Connexion requise.' },
      { status: 401, headers: privateHeaders },
    );
  const rate = await enforceRateLimit({
    actor: getCurrentProfileRateLimitActor(profile),
    actorType: 'profile',
    policyName: RATE_LIMIT_POLICY_NAMES.billingMutation,
    route: APP_ROUTES.billingWithdrawal,
  });
  if (!rate.ok) return createRateLimitResponse(rate);
  const body = await parseDeclaration(request, profile.email);
  if (!body) return invalidDeclaration();
  const identity = { profileId: profile.profile.id, userId: profile.userId };
  try {
    const result = await submitWithdrawal(identity, {
      name: body.name,
      email: profile.email,
      contractReference: body.contractReference,
    });
    if (!result.ok)
      return NextResponse.json(
        {
          message:
            result.code === 'NOT_ELIGIBLE'
              ? 'Le délai de rétractation est expiré ou cet abonnement n’est pas éligible à une nouvelle demande.'
              : 'La rétractation ne peut pas être traitée automatiquement. Contactez le support.',
          code: result.code,
        },
        { status: 409, headers: privateHeaders },
      );
    // Email failure never undoes a declaration accepted within the statutory period.
    try {
      const delivery = await deliverWithdrawalReceipt(
        identity,
        result.withdrawal.id,
      );
      if (delivery) result.withdrawal.emailStatus = delivery.status;
    } catch (error) {
      captureServerError(error, {
        event: 'billing.withdrawal_receipt_failed',
        operation: 'deliverWithdrawalReceipt',
        route: APP_ROUTES.billingWithdrawal,
      });
    }
    return NextResponse.json(
      { withdrawal: result.withdrawal },
      { headers: privateHeaders },
    );
  } catch (error) {
    captureServerError(error, {
      event: 'billing.withdrawal_submit_failed',
      operation: 'submitWithdrawal',
      route: APP_ROUTES.billingWithdrawal,
    });
    return NextResponse.json(
      {
        message:
          'Impossible de confirmer le résultat. Rechargez la page pour retrouver une éventuelle demande enregistrée.',
      },
      { status: 503, headers: privateHeaders },
    );
  }
}

function legacyBillingUnavailable() {
  return NextResponse.json(
    { message: 'Les opérations de facturation ne sont pas disponibles.' },
    { status: 410, headers: privateHeaders },
  );
}

function invalidDeclaration() {
  return NextResponse.json(
    {
      message:
        'Veuillez confirmer votre nom et l’adresse e-mail de votre compte.',
    },
    { status: 400, headers: privateHeaders },
  );
}

/** Parses only declaration fields and binds receipt delivery to the signed-in account. */
async function parseDeclaration(request: Request, email: string) {
  if (!request.headers.get('content-type')?.includes('application/json'))
    return null;
  const raw = await request.text();
  if (Buffer.byteLength(raw, 'utf8') > MAX_DECLARATION_BYTES) return null;
  try {
    const parsed = declarationSchema.safeParse(JSON.parse(raw));
    return parsed.success &&
      parsed.data.email.toLowerCase() === email.toLowerCase()
      ? parsed.data
      : null;
  } catch {
    return null;
  }
}
