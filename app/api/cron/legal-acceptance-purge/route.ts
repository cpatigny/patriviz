/**
 * @fileoverview Vercel Cron endpoint for expired legal acceptance purge.
 */

import { NextResponse, type NextRequest } from 'next/server';

import { purgeExpiredWithdrawalEvidence } from '@/lib/billing/withdrawal-retention-repository';
import { getServerEnv } from '@/lib/config/server-env';
import { purgeExpiredLegalAcceptances } from '@/lib/legal/legal-acceptance-repository';
import { writeServerLog } from '@/lib/observability/server-logger';
import { getClientIp } from '@/lib/rate-limit/client-ip';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const LEGAL_ACCEPTANCE_PURGE_BATCH_LIMIT = 500;
const WITHDRAWAL_EVIDENCE_PURGE_BATCH_LIMIT = 25;

export const maxDuration = 60;

/**
 * Handles the Vercel Cron trigger for expired legal acceptance retention.
 *
 * Vercel Cron only invokes GET routes. This is an intentional exception to the
 * app rule against state-changing GET handlers: the endpoint is not linked from
 * the UI, requires the cron bearer secret, is rate limited, and deletes only a
 * bounded batch of rows whose `retentionUntil` timestamp is strictly earlier
 * than the cleanup clock. It also removes only settled withdrawal evidence
 * past its retention period and preserves unresolved operations.
 *
 * @param request Incoming Vercel cron request.
 * @returns JSON purge summary, or 401/503 for rejected configuration.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const rateLimit = await enforceRateLimit({
    actor: getClientIp(request),
    actorType: 'ip',
    policyName: RATE_LIMIT_POLICY_NAMES.cronEndpoint,
    route: '/api/cron/legal-acceptance-purge',
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const cronSecret = getServerEnv().CRON_SECRET;

  if (!cronSecret) {
    writeServerLog({
      event: 'legal_acceptance.purge_unconfigured',
      fields: {},
      level: 'error',
    });

    return NextResponse.json(
      { error: 'Cron endpoint is not configured.' },
      { status: 503 },
    );
  }

  if (request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    writeServerLog({
      event: 'legal_acceptance.purge_unauthorized',
      fields: {},
      level: 'warn',
    });

    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const now = new Date();
  const [legalResult, withdrawalResult] = await Promise.all([
    purgeExpiredLegalAcceptances({
      now,
      take: LEGAL_ACCEPTANCE_PURGE_BATCH_LIMIT,
    }),
    purgeExpiredWithdrawalEvidence({
      now,
      take: WITHDRAWAL_EVIDENCE_PURGE_BATCH_LIMIT,
    }),
  ]);
  const result = { ...legalResult, ...withdrawalResult };

  writeServerLog({
    event: 'legal_acceptance.purge_completed',
    fields: {
      deletedAcceptances: result.deletedAcceptances,
      deletedWithdrawals: result.deletedWithdrawals,
      deletedRefunds: result.deletedRefunds,
      deletedConsents: result.deletedConsents,
      limit: LEGAL_ACCEPTANCE_PURGE_BATCH_LIMIT,
      withdrawalLimit: WITHDRAWAL_EVIDENCE_PURGE_BATCH_LIMIT,
    },
    level: 'info',
  });

  return NextResponse.json(result, {
    headers: {
      'Cache-Control': 'no-store',
    },
    status: 200,
  });
}
