/** @fileoverview Validation boundary for refund lifecycle webhooks. */
import 'server-only';
import type Stripe from 'stripe';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { createStripeWebhookEventInTransaction } from './billing-repository';
import { applyWithdrawalRefundEvent } from './withdrawal-refund-event-repository';

export const WITHDRAWAL_REFUND_EVENTS = [
  'refund.created',
  'refund.updated',
  'refund.failed',
] as const;
const reference = z
  .union([z.string().min(1), z.object({ id: z.string().min(1) })])
  .transform((value) => (typeof value === 'string' ? value : value.id));
const refundSchema = z.object({
  id: z.string().min(1),
  charge: reference,
  payment_intent: reference,
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  currency: z.string().regex(/^[a-z]{3}$/u),
  status: z.enum([
    'pending',
    'requires_action',
    'succeeded',
    'failed',
    'canceled',
  ]),
  metadata: z
    .object({
      withdrawal_id: z.string().optional(),
      withdrawal_refund_id: z.string().optional(),
    })
    .nullable(),
});

/**
 * Refetches the authoritative refund before applying an ordered, idempotent event.
 * @param stripe Authenticated server Stripe client.
 * @param event Signature-verified Stripe event.
 * @returns Whether this event changed a known withdrawal refund.
 */
export async function processWithdrawalRefundEvent(
  stripe: Stripe,
  event: Stripe.Event,
) {
  const identifier = z
    .object({
      id: z.string().startsWith('re_').or(z.string().startsWith('pyr_')),
    })
    .safeParse(event.data.object);
  if (
    !identifier.success ||
    !Number.isSafeInteger(event.created) ||
    event.created <= 0
  )
    return { ignored: true, processed: false };
  const parsed = refundSchema.safeParse(
    await stripe.refunds.retrieve(identifier.data.id),
  );
  if (!parsed.success || parsed.data.id !== identifier.data.id)
    return { ignored: true, processed: false };
  const refund = parsed.data;
  return prisma.$transaction(async (tx) => {
    if (
      !(await createStripeWebhookEventInTransaction(tx, {
        stripeEventId: event.id,
        type: event.type,
      }))
    )
      return { ignored: true, processed: false };
    const applied = await applyWithdrawalRefundEvent(
      tx,
      {
        id: refund.id,
        localId: refund.metadata?.withdrawal_refund_id ?? null,
        withdrawalId: refund.metadata?.withdrawal_id ?? null,
        chargeId: refund.charge,
        paymentIntentId: refund.payment_intent,
        amount: refund.amount,
        currency: refund.currency,
        status: refund.status,
      },
      new Date(event.created * 1000),
    );
    return { ignored: !applied, processed: applied };
  });
}
