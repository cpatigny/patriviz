/** @fileoverview Synthetic refund state for read-only admin browser tests. */
import { randomUUID } from 'node:crypto';
import { pool } from './test-db-lifecycle';

/**
 * Attaches a deterministic payment result to an isolated seeded declaration.
 * @param id Receipt ID created by the current browser spec.
 * @param failed Whether the synthetic Stripe result failed.
 * @returns Resolves after inserting fixture data; never calls a provider.
 */
export async function seedAdminWithdrawalRefund(id: string, failed: boolean) {
  const suffix = randomUUID();
  await pool.query(
    `INSERT INTO "BillingWithdrawalRefund" ("id", "withdrawalId", "invoiceId", "paymentIntentId", "chargeId", "amountCents", "currency", "idempotencyKey", "stripeRefundId", "status") VALUES ($1,$2,$3,$4,$5,4800,'eur',$6,$7,$8)`,
    [
      suffix,
      id,
      `in_${suffix}`,
      `pi_${suffix}`,
      `ch_${suffix}`,
      `e2e_${suffix}`,
      `re_${suffix}`,
      failed ? 'failed' : 'succeeded',
    ],
  );
  await pool.query(
    `UPDATE "BillingWithdrawal" SET "paymentPlanAt" = "submittedAt", "canceledAt" = "submittedAt", "emailLastAttemptAt" = "submittedAt", "emailSentAt" = CASE WHEN $2 THEN NULL ELSE "submittedAt" END, "errorCode" = CASE WHEN $2 THEN 'REFUND_FAILED' ELSE NULL END WHERE "id" = $1`,
    [id, failed],
  );
}
