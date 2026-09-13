/**
 * @fileoverview Sends a persisted withdrawal receipt through Resend without
 * changing its immutable declaration or exposing provider errors.
 */

import 'server-only';

import { createHash } from 'node:crypto';

import { getServerEnv } from '@/lib/config/server-env';
import type { WithdrawalReceiptEmail } from '@/lib/types/withdrawal';

const RESEND_EMAIL_ENDPOINT = 'https://api.resend.com/emails';
const WITHDRAWAL_EMAIL_SUBJECT =
  'Accusé de réception de votre rétractation — Patriviz';
const EMAIL_REQUEST_TIMEOUT_MS = 8_000;

export type WithdrawalEmailResult =
  | { status: 'sent'; providerMessageId: string }
  | { status: 'failed' }
  | { status: 'not_configured' };

type EmailDependencies = {
  config?: { apiKey?: string | undefined; from?: string | undefined };
  fetchImpl?: typeof fetch;
};

/**
 * Submits the exact persisted text and optional HTML. `sent` means Resend
 * accepted the request and returned an email ID; inbox delivery is separate.
 *
 * @param receipt Persisted immutable declaration and recipient.
 * @param dependencies Optional transport dependencies for isolated tests.
 * @returns Provider acceptance, a safe failure, or missing configuration.
 */
export async function sendWithdrawalReceiptEmail(
  receipt: WithdrawalReceiptEmail,
  dependencies: EmailDependencies = {},
): Promise<WithdrawalEmailResult> {
  const config = dependencies.config ?? readEmailConfig();
  if (!config.apiKey || !config.from) {
    return { status: 'not_configured' };
  }

  if (!receipt.id || !receipt.email || !receipt.receiptText) {
    return { status: 'failed' };
  }

  const idempotencyKey = `withdrawal-receipt/${createHash('sha256')
    .update(receipt.id)
    .digest('hex')}`;

  try {
    const response = await (dependencies.fetchImpl ?? fetch)(
      RESEND_EMAIL_ENDPOINT,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          'User-Agent': 'Patriviz/1.0',
        },
        body: createReceiptEmailBody(receipt, config.from),
        signal: AbortSignal.timeout(EMAIL_REQUEST_TIMEOUT_MS),
      },
    );

    if (!response.ok) {
      return { status: 'failed' };
    }

    const payload: unknown = await response.json();
    if (!isProviderEmailResponse(payload)) {
      return { status: 'failed' };
    }

    return { status: 'sent', providerMessageId: payload.id };
  } catch {
    return { status: 'failed' };
  }
}

/** Serializes only persisted content, retaining the legacy body when HTML is absent. */
function createReceiptEmailBody(receipt: WithdrawalReceiptEmail, from: string) {
  return JSON.stringify({
    from,
    to: [receipt.email],
    subject: WITHDRAWAL_EMAIL_SUBJECT,
    text: receipt.receiptText,
    ...(receipt.receiptHtml ? { html: receipt.receiptHtml } : {}),
  });
}

function readEmailConfig() {
  const env = getServerEnv();
  return {
    apiKey: env.RESEND_API_KEY,
    from: env.WITHDRAWAL_EMAIL_FROM,
  };
}

function isProviderEmailResponse(value: unknown): value is { id: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    value.id.length > 0
  );
}
