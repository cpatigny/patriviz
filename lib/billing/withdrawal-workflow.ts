/** @fileoverview Server-owned withdrawal decisions and durable, cash-bound Stripe recovery. */
import 'server-only';
import type Stripe from 'stripe';
import { z } from 'zod';
import type {
  WithdrawalIdentity,
  WithdrawalPreview,
  WithdrawalReceipt,
} from '@/lib/types/withdrawal';
import { getStripeClient } from './stripe';
import {
  getWithdrawalDeadline,
  isWithdrawalEligible,
} from './withdrawal-policy';
import {
  acceptWithdrawal,
  claimWithdrawal,
  finalizeWithdrawalOperation,
  findMatchingServiceConsent,
  findOwnedWithdrawal,
  findWithdrawalById,
  findWithdrawalIdentity,
  saveWithdrawalPaymentPlan,
  updateWithdrawalOperation,
  type WithdrawalRecord,
} from './withdrawal-repository';
import {
  executeWithdrawalRefund,
  resolveWithdrawalPayments,
  ManualWithdrawalError,
} from './withdrawal-payments';

const reference = z
  .union([z.string().min(1), z.object({ id: z.string().min(1) })])
  .transform((value) => (typeof value === 'string' ? value : value.id));
const subscriptionEvidence = z.object({
  id: z.string().min(1),
  customer: reference,
  created: z.number().int().positive(),
  metadata: z.record(z.string(), z.string()),
  status: z.string(),
  trial_end: z.number().int().nullable(),
});
const contact = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .refine((value) => !/[\r\n\x00-\x1f]/.test(value)),
    email: z.string().email().max(254),
    contractReference: z.string().min(1).max(255),
  })
  .strict();
const unavailable: WithdrawalPreview = {
  status: 'unavailable',
  concludedAt: null,
  deadlineAt: null,
  consentProrata: false,
  contractReference: null,
  receipt: null,
};

/** Returns only safe declaration and payment-summary fields.
 * @param record Persisted declaration.
 * @returns Download/UI receipt without internal claim tokens.
 */
export function toWithdrawalReceipt(
  record: WithdrawalRecord,
): WithdrawalReceipt {
  return {
    id: record.id,
    status: record.status,
    submittedAt: record.submittedAt,
    concludedAt: record.concludedAt,
    deadlineAt: record.deadlineAt,
    name: record.name,
    email: record.email,
    receiptText: record.receiptText,
    refundAmountCents: record.refunds
      .filter((refund) => refund.status === 'succeeded')
      .reduce((total, refund) => total + refund.amountCents, 0),
    refundCurrency: record.refunds[0]?.currency ?? null,
    emailStatus: record.emailStatus,
    contractReference: record.subscriptionId,
  };
}

async function resolveContract(identity: WithdrawalIdentity) {
  const user = await findWithdrawalIdentity(identity);
  const billing = user?.profile.billingSubscription;
  if (!user || !billing?.stripeSubscriptionId || !billing.stripeCustomerId)
    throw new Error('No owned contract');
  const stripe = getStripeClient();
  const subscription = subscriptionEvidence.parse(
    await stripe.subscriptions.retrieve(billing.stripeSubscriptionId),
  );
  await verifyContractOwner(stripe, subscription, {
    ...identity,
    customerId: billing.stripeCustomerId,
    subscriptionId: billing.stripeSubscriptionId,
  });
  const concludedAt = new Date(subscription.created * 1000);
  const consent = await findMatchingServiceConsent({
    ...identity,
    id: subscription.metadata.service_consent_id,
    customerId: billing.stripeCustomerId,
    subscriptionId: subscription.id,
    concludedAt,
  });
  return { user, subscription, concludedAt, consent };
}

async function verifyContractOwner(
  stripe: Stripe,
  subscription: z.infer<typeof subscriptionEvidence>,
  expected: WithdrawalIdentity & { customerId: string; subscriptionId: string },
  accepted = false,
) {
  if (
    subscription.id !== expected.subscriptionId ||
    subscription.customer !== expected.customerId ||
    subscription.metadata.profileId !== expected.profileId ||
    (subscription.metadata.userId &&
      subscription.metadata.userId !== expected.userId)
  )
    throw new Error('Contract ownership mismatch');
  const customer = await stripe.customers.retrieve(expected.customerId);
  verifyCustomerIdentity(customer, expected, accepted);
  if (
    Object.keys(subscription.metadata).some((key) => /admin|grant/i.test(key))
  )
    throw new Error('Administrative contract requires review');
}

function verifyCustomerIdentity(
  customer: Stripe.Customer | Stripe.DeletedCustomer,
  expected: WithdrawalIdentity & { customerId: string },
  accepted: boolean,
) {
  if (customer.id !== expected.customerId) throw new ManualWithdrawalError();
  if (customer.deleted) {
    if (!accepted) throw new ManualWithdrawalError();
    return;
  }
  if (
    customer.metadata.profileId !== expected.profileId ||
    (customer.metadata.userId && customer.metadata.userId !== expected.userId)
  )
    throw new ManualWithdrawalError();
}

/** Resolves eligibility exclusively from authenticated identity and Stripe evidence.
 * @param identity Server-authenticated profile and user.
 * @returns Preview or safe unavailable response when evidence cannot be verified.
 */
export async function getWithdrawalPreview(
  identity: WithdrawalIdentity,
): Promise<WithdrawalPreview> {
  let hasHistory = false;
  try {
    const user = await findWithdrawalIdentity(identity);
    if (!user) return unavailable;
    const existing = await findOwnedWithdrawal(identity);
    hasHistory = !!existing;
    if (
      existing &&
      (!user.profile.billingSubscription?.stripeSubscriptionId ||
        existing.subscriptionId ===
          user.profile.billingSubscription.stripeSubscriptionId)
    )
      return {
        status: 'accepted',
        concludedAt: existing.concludedAt,
        deadlineAt: existing.deadlineAt,
        consentProrata: !!existing.consentId,
        contractReference: existing.subscriptionId,
        receipt: toWithdrawalReceipt(existing),
        hasHistory,
      };
    if (!user.profile.billingSubscription?.stripeSubscriptionId)
      return { ...unavailable, status: 'no_contract', hasHistory };
    const contract = await resolveContract(identity);
    return {
      status: isWithdrawalEligible(contract.concludedAt, new Date())
        ? 'eligible'
        : 'expired',
      concludedAt: contract.concludedAt,
      deadlineAt: getWithdrawalDeadline(contract.concludedAt),
      consentProrata: !!contract.consent,
      contractReference: contract.subscription.id,
      receipt: null,
      hasHistory,
    };
  } catch {
    return { ...unavailable, hasHistory };
  }
}

/** Accepts an immutable declaration before initiating cancellation and refunds.
 * @param identity Authenticated identity, never client billing references.
 * @param input Name and current account email only.
 * @returns Durable receipt or a safe failure code; no raw provider errors.
 */
export async function submitWithdrawal(
  identity: WithdrawalIdentity,
  input: { name: string; email: string; contractReference: string },
): Promise<
  | { ok: true; withdrawal: WithdrawalReceipt }
  | { ok: false; code: 'NOT_ELIGIBLE' | 'UNAVAILABLE' | 'INVALID_IDENTITY' }
> {
  const parsed = contact.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'INVALID_IDENTITY' };
  try {
    const user = await findWithdrawalIdentity(identity);
    if (!user || user.email !== parsed.data.email)
      return { ok: false, code: 'INVALID_IDENTITY' };
    if (
      user.profile.billingSubscription?.stripeSubscriptionId !==
      parsed.data.contractReference
    )
      return { ok: false, code: 'NOT_ELIGIBLE' };
    const existing = await findOwnedWithdrawal(identity);
    if (existing?.subscriptionId === parsed.data.contractReference) {
      return acceptedReceipt(existing);
    }
    const contract = await resolveContract(identity);
    if (!isDisplayedContractEligible(contract, parsed.data.contractReference))
      return { ok: false, code: 'NOT_ELIGIBLE' };
    const record = await acceptWithdrawal({
      ...identity,
      name: parsed.data.name,
      email: parsed.data.email,
      subscriptionId: contract.subscription.id,
      customerId: contract.subscription.customer,
      concludedAt: contract.concludedAt,
      consentId: contract.consent?.id ?? null,
    });
    return acceptedReceipt(record);
  } catch {
    return { ok: false, code: 'UNAVAILABLE' };
  }
}

/** A displayed reference is a stale-form precondition; Stripe remains the authority. */
function isDisplayedContractEligible(
  contract: Awaited<ReturnType<typeof resolveContract>>,
  reference: string,
) {
  return (
    contract.subscription.id === reference &&
    isWithdrawalEligible(contract.concludedAt, new Date())
  );
}

async function acceptedReceipt(
  record: WithdrawalRecord,
): Promise<{ ok: true; withdrawal: WithdrawalReceipt }> {
  try {
    const resumed = await resumeWithdrawal(record.id);
    return { ok: true, withdrawal: toWithdrawalReceipt(resumed ?? record) };
  } catch {
    return { ok: true, withdrawal: toWithdrawalReceipt(record) };
  }
}

/** Reads a receipt only for its owning active identity.
 * @param identity Authenticated profile and user.
 * @param id Receipt identifier.
 * @returns Safe receipt or null.
 */
export async function getOwnedWithdrawalReceipt(
  identity: WithdrawalIdentity,
  id: string,
) {
  if (!(await findWithdrawalIdentity(identity))) return null;
  const record = await findOwnedWithdrawal(identity, id);
  return record ? toWithdrawalReceipt(record) : null;
}

/** Resumes only a known accepted declaration; its original date and subscription cannot change.
 * @param id Durable declaration ID, resolved by trusted route or recovery worker.
 * @returns Latest durable state, including manual or pending payment states.
 */
export async function resumeWithdrawal(
  id: string,
): Promise<WithdrawalRecord | null> {
  let record = await claimWithdrawal(id);
  if (!record) return findWithdrawalById(id);
  try {
    const stripe = getStripeClient();
    const subscription = subscriptionEvidence.parse(
      await stripe.subscriptions.retrieve(record.subscriptionId),
    );
    await verifyContractOwner(stripe, subscription, record, true);
    if (subscription.created * 1000 !== record.concludedAt.getTime())
      throw new ManualWithdrawalError();
    if (subscription.status !== 'canceled')
      await stripe.subscriptions.cancel(
        record.subscriptionId,
        { invoice_now: false, prorate: false },
        { idempotencyKey: `withdrawal/${id}/cancel` },
      );
    await updateWithdrawalOperation(record, { canceledAt: new Date() });
    if (record.errorCode === 'ADMIN_REFUND_IN_PROGRESS')
      throw new ManualWithdrawalError();
    if (!record.paymentPlanAt)
      record = await saveWithdrawalPaymentPlan(
        record,
        await resolveWithdrawalPayments(stripe, record, subscription.trial_end),
      );
    for (const refund of record.refunds)
      await executeWithdrawalRefund(stripe, refund, record);
    await finalizeWithdrawalOperation(record);
  } catch (error) {
    await updateWithdrawalOperation(record, {
      status: isManualEvidenceError(error) ? 'MANUAL_REVIEW' : 'ACCEPTED',
      errorCode: processingErrorCode(record, error),
      claimToken: null,
      claimUntil: null,
    });
  }
  return findWithdrawalById(id);
}

function processingErrorCode(record: WithdrawalRecord, error: unknown) {
  if (record.errorCode === 'ADMIN_REFUND_IN_PROGRESS') return record.errorCode;
  return isManualEvidenceError(error)
    ? 'PAYMENT_REVIEW_REQUIRED'
    : 'PROCESSING_RETRY';
}

function isManualEvidenceError(error: unknown) {
  return error instanceof ManualWithdrawalError || error instanceof z.ZodError;
}
