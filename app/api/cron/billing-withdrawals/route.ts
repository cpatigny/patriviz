/**
 * @fileoverview Cron-only recovery of persisted subscription withdrawal work.
 */

import { timingSafeEqual } from 'node:crypto';

import { NextResponse, type NextRequest } from 'next/server';

import { deliverWithdrawalReceipt } from '@/lib/billing/withdrawal-delivery';
import {
  runWithdrawalRecovery,
  type WithdrawalRecoverySummary,
} from '@/lib/billing/withdrawal-recovery';
import {
  listPendingWithdrawalReceiptEmails,
  listPendingWithdrawals,
} from '@/lib/billing/withdrawal-repository';
import { resumeWithdrawal } from '@/lib/billing/withdrawal-workflow';
import { isLegacyBillingEnabled } from '@/lib/config/private-app-mode';
import { getServerEnv } from '@/lib/config/server-env';
import { writeServerLog } from '@/lib/observability/server-logger';
import { getClientIp } from '@/lib/rate-limit/client-ip';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const CRON_ROUTE = '/api/cron/billing-withdrawals';
const privateHeaders = { 'Cache-Control': 'no-store' };

export const maxDuration = 60;

/**
 * Resumes only already-accepted withdrawal records and their stored receipts.
 * Vercel Cron invokes GET only, so this documented state-changing GET exception
 * requires the cron bearer secret, route and global rate limits, and fixed
 * bounded batches. It accepts no user input or new declarations.
 *
 * @param request Vercel Cron request.
 * @returns Privacy-safe counts or a rejected/unavailable response.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isLegacyBillingEnabled()) {
    return NextResponse.json(
      { error: 'Legacy billing is unavailable.' },
      { status: 410, headers: privateHeaders },
    );
  }

  const rateLimit = await enforceRateLimit({
    actor: getClientIp(request),
    actorType: 'ip',
    policyName: RATE_LIMIT_POLICY_NAMES.cronEndpoint,
    route: CRON_ROUTE,
  });
  if (!rateLimit.ok) return createRateLimitResponse(rateLimit);

  const cronSecret = getServerEnv().CRON_SECRET;
  if (!cronSecret) {
    writeServerLog({
      event: 'billing.withdrawal_recovery_unconfigured',
      fields: {},
      level: 'error',
    });
    return NextResponse.json(
      { error: 'Cron endpoint is not configured.' },
      { status: 503, headers: privateHeaders },
    );
  }

  if (!isAuthorized(request.headers.get('authorization'), cronSecret)) {
    writeServerLog({
      event: 'billing.withdrawal_recovery_unauthorized',
      fields: {},
      level: 'warn',
    });
    return NextResponse.json(
      { error: 'Unauthorized.' },
      { status: 401, headers: privateHeaders },
    );
  }

  try {
    const summary = await runWithdrawalRecovery({
      listWithdrawals: listPendingWithdrawals,
      resume: resumeWithdrawal,
      listEmails: listPendingWithdrawalReceiptEmails,
      deliver: deliverWithdrawalReceipt,
    });
    const listingFailed = summary.listingErrors > 0;
    writeServerLog({
      ...getRecoveryLogMetadata(summary),
      fields: summary,
    });

    return NextResponse.json(summary, {
      headers: privateHeaders,
      status: listingFailed ? 503 : 200,
    });
  } catch {
    writeServerLog({
      event: 'billing.withdrawal_recovery_failed',
      fields: {},
      level: 'error',
    });
    return NextResponse.json(
      { error: 'Recovery failed.' },
      { status: 503, headers: privateHeaders },
    );
  }
}

function getRecoveryLogMetadata(summary: WithdrawalRecoverySummary) {
  if (summary.listingErrors > 0) {
    return {
      event: 'billing.withdrawal_recovery_failed',
      level: 'error' as const,
    };
  }

  if (
    [
      summary.withdrawalsManualReview,
      summary.withdrawalErrors,
      summary.emailsFailed,
      summary.emailsNotConfigured,
      summary.timeBudgetExhausted,
    ].some(Boolean)
  ) {
    return {
      event: 'billing.withdrawal_recovery_attention',
      level: 'warn' as const,
    };
  }

  return {
    event: 'billing.withdrawal_recovery_completed',
    level: 'info' as const,
  };
}

function isAuthorized(authorization: string | null, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization ?? '');
  return (
    expected.length === received.length && timingSafeEqual(received, expected)
  );
}
