/** @fileoverview Isolated persisted withdrawal receipts for browser ownership tests. */

import { randomUUID } from 'node:crypto';

import { pool } from './test-db-lifecycle';

type SeedWithdrawalReceiptInput = {
  email: string;
  name: string;
  profileId: string;
  userId: string;
};

/**
 * Seeds an already-settled immutable declaration so the browser can test
 * receipt access without contacting Stripe.
 *
 * @param input Persisted owner identity and receipt contact.
 * @returns Receipt identifier and exact downloadable text.
 */
export async function seedWithdrawalReceipt(input: SeedWithdrawalReceiptInput) {
  const id = randomUUID();
  const subscriptionId = `sub_e2e_${randomUUID()}`;
  const receiptText = [
    'Patriviz — Accusé de réception de rétractation',
    `Référence : ${id}`,
    `Contrat : ${subscriptionId}`,
    `Nom : ${input.name}`,
    `Adresse électronique : ${input.email}`,
    'Je vous notifie ma rétractation du contrat d’abonnement Patriviz.',
  ].join('\n');
  const submittedAt = new Date();
  const concludedAt = new Date(submittedAt.getTime() - 86_400_000);
  const deadlineAt = new Date(submittedAt.getTime() + 13 * 86_400_000);

  await pool.query(
    `INSERT INTO "BillingWithdrawal" (
      "id", "profileId", "userId", "customerId", "subscriptionId",
      "concludedAt", "deadlineAt", "submittedAt", "name", "email",
      "receiptText", "status", "updatedAt"
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'COMPLETED', $8)`,
    [
      id,
      input.profileId,
      input.userId,
      `cus_e2e_${randomUUID()}`,
      subscriptionId,
      concludedAt,
      deadlineAt,
      submittedAt,
      input.name,
      input.email,
      receiptText,
    ],
  );

  return { id, receiptText };
}

/**
 * Deletes only receipts created by this browser spec and their optional refund rows.
 *
 * @param ids Seeded declaration identifiers owned by the current spec.
 * @returns Resolves after fixture cleanup.
 */
export async function deleteSeededWithdrawalReceipts(ids: string[]) {
  if (!ids.length) return;
  await pool.query(
    'DELETE FROM "BillingWithdrawalRefund" WHERE "withdrawalId" = ANY($1::text[])',
    [ids],
  );
  await pool.query(
    'DELETE FROM "BillingWithdrawal" WHERE "id" = ANY($1::text[])',
    [ids],
  );
}

/** Updates only a seeded receipt to exercise asynchronous UI state changes.
 * @param id Identifier returned by seedWithdrawalReceipt.
 * @param status Synthetic payment processing state; no provider is called.
 * @param emailStatus Synthetic email delivery state.
 * @returns Resolves once the fixture update is persisted.
 */
export async function updateSeededWithdrawalReceipt(
  id: string,
  status: 'PENDING_REFUND' | 'COMPLETED' | 'MANUAL_REVIEW',
  emailStatus: 'failed' | 'sent',
) {
  await pool.query(
    'UPDATE "BillingWithdrawal" SET "status" = $2, "emailStatus" = $3 WHERE "id" = $1',
    [id, status, emailStatus],
  );
}
