/**
 * @fileoverview Bounded, independent recovery lanes for accepted withdrawal
 * payments and their immutable receipt emails.
 */

const WITHDRAWAL_BATCH_LIMIT = 5;
const EMAIL_BATCH_LIMIT = 20;
const NEW_WORK_BUDGET_MS = 45_000;

type Identity = { profileId: string; userId: string };
type Dependencies = {
  listWithdrawals: (limit: number) => Promise<readonly { id: string }[]>;
  resume: (id: string) => Promise<{ status: string } | null>;
  listEmails: (
    limit: number,
  ) => Promise<readonly (Identity & { id: string })[]>;
  deliver: (
    identity: Identity,
    id: string,
  ) => Promise<
    | { status: 'sent'; providerMessageId: string }
    | { status: 'failed' | 'not_configured' }
    | null
  >;
};

export type WithdrawalRecoverySummary = {
  withdrawalsAttempted: number;
  withdrawalsManualReview: number;
  withdrawalsStillPending: number;
  withdrawalErrors: number;
  emailsAttempted: number;
  emailsSent: number;
  emailsFailed: number;
  emailsNotConfigured: number;
  listingErrors: number;
  timeBudgetExhausted: boolean;
};

/**
 * Tries previously accepted operations and unsent receipts in separate lanes.
 * Each lane continues after a single item fails; claims and idempotency remain
 * the responsibility of the injected workflow and delivery functions. The
 * time budget prevents new work from starting near the function limit, though
 * an in-flight provider call can still run until the platform stops it.
 *
 * @param dependencies Repository and existing workflow operations.
 * @param now Monotonic millisecond clock, injectable for bounded tests.
 * @returns Privacy-safe aggregate counts for operations and diagnostics.
 */
export async function runWithdrawalRecovery(
  dependencies: Dependencies,
  now: () => number = () => performance.now(),
): Promise<WithdrawalRecoverySummary> {
  const deadline = now() + NEW_WORK_BUDGET_MS;
  const summary: WithdrawalRecoverySummary = {
    withdrawalsAttempted: 0,
    withdrawalsManualReview: 0,
    withdrawalsStillPending: 0,
    withdrawalErrors: 0,
    emailsAttempted: 0,
    emailsSent: 0,
    emailsFailed: 0,
    emailsNotConfigured: 0,
    listingErrors: 0,
    timeBudgetExhausted: false,
  };

  const withinBudget = () => {
    if (now() < deadline) return true;
    summary.timeBudgetExhausted = true;
    return false;
  };

  const recoverWithdrawals = async () => {
    let pending: readonly { id: string }[];
    try {
      pending = await dependencies.listWithdrawals(WITHDRAWAL_BATCH_LIMIT);
    } catch {
      summary.listingErrors++;
      return;
    }

    for (const { id } of pending.slice(0, WITHDRAWAL_BATCH_LIMIT)) {
      if (!withinBudget()) break;
      summary.withdrawalsAttempted++;
      try {
        const result = await dependencies.resume(id);
        if (result?.status === 'MANUAL_REVIEW') {
          summary.withdrawalsManualReview++;
        } else if (result && result.status !== 'COMPLETED') {
          summary.withdrawalsStillPending++;
        }
      } catch {
        summary.withdrawalErrors++;
      }
    }
  };

  const recoverEmails = async () => {
    let pending: readonly (Identity & { id: string })[];
    try {
      pending = await dependencies.listEmails(EMAIL_BATCH_LIMIT);
    } catch {
      summary.listingErrors++;
      return;
    }

    for (const { id, profileId, userId } of pending.slice(
      0,
      EMAIL_BATCH_LIMIT,
    )) {
      if (!withinBudget()) break;
      summary.emailsAttempted++;
      try {
        const result = await dependencies.deliver({ profileId, userId }, id);
        if (result?.status === 'sent') {
          summary.emailsSent++;
        } else if (result?.status === 'not_configured') {
          summary.emailsNotConfigured++;
        } else {
          summary.emailsFailed++;
        }
      } catch {
        summary.emailsFailed++;
      }
    }
  };

  await Promise.all([recoverWithdrawals(), recoverEmails()]);
  withinBudget();
  return summary;
}
