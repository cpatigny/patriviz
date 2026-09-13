/** @fileoverview Conservative Stripe payment evidence validation and durable cash refund execution. */
import 'server-only';
import type Stripe from 'stripe';
import { z } from 'zod';
import { computeWithdrawalRefund } from './withdrawal-policy';
import {
  updateWithdrawalRefund,
  type WithdrawalRecord,
} from './withdrawal-repository';

/** Evidence is insufficient for automated money movement; an operator must reconcile it. */
export class ManualWithdrawalError extends Error {}
const reference = z
  .union([z.string().min(1), z.object({ id: z.string().min(1) })])
  .transform((value) => (typeof value === 'string' ? value : value.id));
type PaymentPlan = {
  invoiceId: string;
  paymentIntentId: string;
  chargeId: string;
  amountCents: number;
  currency: string;
  priorRefundAmountCents: number;
};
const refundSchema = z.object({
  id: z.string().min(1),
  charge: reference,
  amount: z.number().int().nonnegative(),
  currency: z.string().regex(/^[a-z]{3}$/),
  status: z.enum([
    'pending',
    'requires_action',
    'succeeded',
    'failed',
    'canceled',
  ]),
  metadata: z.record(z.string(), z.string()).nullish(),
});

function verify(...checks: boolean[]) {
  if (!checks.every(Boolean)) throw new ManualWithdrawalError();
}

/** Enumerates every invoice, rejecting unsettled collection or ambiguous credit structures.
 * @param stripe Configured server Stripe client.
 * @param record Immutable accepted declaration.
 * @param trialEnd Original free trial end, in Unix seconds.
 * @returns Complete verified cash refund plan, before any refund is issued.
 */
export async function resolveWithdrawalPayments(
  stripe: Stripe,
  record: WithdrawalRecord,
  trialEnd: number | null,
): Promise<PaymentPlan[]> {
  const plan: PaymentPlan[] = [];
  const charges = new Set<string>();
  let count = 0;
  let currency: string | null = null;
  for await (const invoice of stripe.invoices.list({
    subscription: record.subscriptionId,
    customer: record.customerId,
    limit: 100,
  })) {
    verify(
      ++count <= 100,
      invoice.customer === record.customerId,
      invoice.parent?.subscription_details?.subscription ===
        record.subscriptionId,
      Number.isSafeInteger(invoice.amount_paid),
      invoice.amount_paid >= 0,
    );
    if (invoice.status !== 'paid') {
      // Open, draft, void and uncollectible invoices may have asynchronous payment evidence.
      // Keep them for operator reconciliation instead of freezing an empty final plan.
      throw new ManualWithdrawalError();
    }
    if (invoice.amount_paid === 0) continue;
    const payment = await resolveInvoicePayment(
      stripe,
      record,
      invoice,
      trialEnd,
    );
    verify(
      !charges.has(payment.chargeId),
      currency === null || currency === payment.currency,
    );
    charges.add(payment.chargeId);
    currency = payment.currency;
    if (payment.amountCents > 0) plan.push(payment);
  }
  verify(count > 0);
  return plan;
}

function verifiedPeriod(invoice: Stripe.Invoice, subscriptionId: string) {
  verify(
    invoice.starting_balance === 0,
    invoice.ending_balance === 0,
    invoice.amount_paid === invoice.total,
    invoice.pre_payment_credit_notes_amount === 0,
    invoice.post_payment_credit_notes_amount === 0,
    invoice.lines.has_more === false,
    invoice.lines.data.length === 1,
  );
  const line = invoice.lines.data[0];
  if (!line) throw new ManualWithdrawalError();
  verify(
    Number.isSafeInteger(line.amount),
    line.amount > 0,
    line.parent?.subscription_item_details?.subscription === subscriptionId,
    line.parent?.subscription_item_details?.proration === false,
    Number.isFinite(line.period.start),
    Number.isFinite(line.period.end),
    line.period.end > line.period.start,
  );
  return line.period;
}

async function resolveInvoicePayment(
  stripe: Stripe,
  record: WithdrawalRecord,
  invoice: Stripe.Invoice,
  trialEnd: number | null,
): Promise<PaymentPlan> {
  const period = verifiedPeriod(invoice, record.subscriptionId);
  verify(trialEnd === null || trialEnd < period.end);
  const paymentIntentId = await resolvePaymentIntent(stripe, invoice);
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  verify(
    intent.customer === record.customerId,
    intent.status === 'succeeded',
    intent.amount_received === invoice.amount_paid,
    intent.currency === invoice.currency,
  );
  const chargeId = reference.parse(intent.latest_charge);
  const charge = await stripe.charges.retrieve(chargeId);
  verifyCharge(charge, record, paymentIntentId, invoice.currency);
  verify(charge.amount === invoice.amount_paid);
  const previous = await listVerifiedRefunds(
    stripe,
    chargeId,
    invoice.currency,
  );
  const committed = sumCommittedRefunds(previous);
  verify(
    previous.every(
      (refund) => !['pending', 'requires_action'].includes(refund.status),
    ),
  );
  verify(
    charge.amount_refunded ===
      previous
        .filter((refund) => refund.status === 'succeeded')
        .reduce((sum, refund) => sum + refund.amount, 0),
  );
  const amountCents = computeWithdrawalRefund({
    amountPaidCents: invoice.amount_paid,
    alreadyRefundedCents: committed,
    periodStart: period.start,
    periodEnd: period.end,
    submittedAt: record.submittedAt.getTime() / 1000,
    trialEnd,
    hasConsent: !!record.consentId,
  });
  return {
    invoiceId: invoice.id,
    paymentIntentId,
    chargeId,
    amountCents,
    currency: invoice.currency,
    priorRefundAmountCents: committed,
  };
}

async function resolvePaymentIntent(stripe: Stripe, invoice: Stripe.Invoice) {
  const payments = await stripe.invoicePayments.list({
    invoice: invoice.id,
    status: 'paid',
    limit: 100,
  });
  verify(payments.has_more === false, payments.data.length === 1);
  const payment = payments.data[0];
  if (!payment) throw new ManualWithdrawalError();
  verify(
    payment.invoice === invoice.id,
    payment.amount_paid === invoice.amount_paid,
    payment.currency === invoice.currency,
    payment.payment.type === 'payment_intent',
  );
  const id = reference.parse(payment.payment.payment_intent);
  const bindings = await stripe.invoicePayments.list({
    payment: { type: 'payment_intent', payment_intent: id },
    status: 'paid',
    limit: 100,
  });
  verify(
    bindings.has_more === false,
    bindings.data.length === 1,
    bindings.data[0]?.invoice === invoice.id,
  );
  return id;
}

function verifyCharge(
  charge: Stripe.Charge,
  record: WithdrawalRecord,
  paymentIntentId: string,
  currency: string,
) {
  verify(
    charge.customer === record.customerId,
    charge.payment_intent === paymentIntentId,
    charge.currency === currency,
    charge.disputed === false,
    charge.paid === true,
    charge.captured === true,
    Number.isSafeInteger(charge.amount),
    charge.amount >= 0,
    Number.isSafeInteger(charge.amount_refunded),
    charge.amount_refunded >= 0,
  );
}

async function listVerifiedRefunds(
  stripe: Stripe,
  chargeId: string,
  currency: string,
) {
  const response = await stripe.refunds.list({ charge: chargeId, limit: 100 });
  verify(response.has_more === false);
  const parsed = z.array(refundSchema).safeParse(response.data);
  if (!parsed.success) throw new ManualWithdrawalError();
  for (const refund of parsed.data)
    verify(refund.charge === chargeId, refund.currency === currency);
  return parsed.data;
}

function sumCommittedRefunds(refunds: z.infer<typeof refundSchema>[]) {
  return refunds
    .filter((refund) => !['failed', 'canceled'].includes(refund.status))
    .reduce((sum, refund) => sum + refund.amount, 0);
}

/** Executes or reconciles one persisted refund using stable provider idempotency.
 * @param stripe Configured provider client.
 * @param refund Durable charge-bound refund intention.
 * @param record Immutable declaration.
 * @returns Resolves after persisting the verified remote state.
 */
export async function executeWithdrawalRefund(
  stripe: Stripe,
  refund: WithdrawalRecord['refunds'][number],
  record: WithdrawalRecord,
) {
  if (['succeeded', 'failed', 'canceled'].includes(refund.status)) return;
  const remote = refund.stripeRefundId
    ? await stripe.refunds.retrieve(refund.stripeRefundId)
    : await reconcileOrCreateRefund(stripe, refund, record);
  const result = refundSchema.safeParse(remote);
  if (!result.success) throw new ManualWithdrawalError();
  verify(
    result.data.charge === refund.chargeId,
    result.data.amount === refund.amountCents,
    result.data.currency === refund.currency,
    result.data.metadata?.withdrawal_refund_id === refund.id,
  );
  await updateWithdrawalRefund(refund.id, {
    stripeRefundId: result.data.id,
    status: result.data.status,
  });
}

async function reconcileOrCreateRefund(
  stripe: Stripe,
  refund: WithdrawalRecord['refunds'][number],
  record: WithdrawalRecord,
) {
  const existing = await listVerifiedRefunds(
    stripe,
    refund.chargeId,
    refund.currency,
  );
  const matches = existing.filter(
    (entry) => entry.metadata?.withdrawal_refund_id === refund.id,
  );
  verify(matches.length <= 1);
  if (matches[0]) return matches[0];
  verifyAttemptLifetime(refund.attemptedAt);
  const charge = await stripe.charges.retrieve(refund.chargeId);
  verifyCharge(charge, record, refund.paymentIntentId, refund.currency);
  verify(charge.amount - sumCommittedRefunds(existing) >= refund.amountCents);
  verify(sumCommittedRefunds(existing) === refund.priorRefundAmountCents);
  // Preserve the earliest attempt under concurrent workers; never renew a pruned Stripe key.
  const claimed = await updateWithdrawalRefund(refund.id, {
    attemptedAt: new Date(),
  });
  verifyAttemptLifetime(claimed.attemptedAt);
  if (!claimed.attemptedAt) throw new ManualWithdrawalError();
  return stripe.refunds.create(
    {
      charge: refund.chargeId,
      amount: refund.amountCents,
      metadata: { withdrawal_id: record.id, withdrawal_refund_id: refund.id },
    },
    { idempotencyKey: refund.idempotencyKey },
  );
}

function verifyAttemptLifetime(attemptedAt: Date | null) {
  if (attemptedAt && Date.now() - attemptedAt.getTime() >= 23 * 3600000)
    throw new ManualWithdrawalError();
}
