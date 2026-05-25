/**
 * @fileoverview Vercel Cron endpoint for bounded portfolio import cleanup.
 */

import { NextResponse, type NextRequest } from 'next/server';

import { getServerEnv } from '@/lib/config/server-env';
import { cleanupExpiredPrismaPortfolioImportBatches } from '@/lib/portfolio/imports/portfolio-import-repository';
import { writeServerLog } from '@/lib/observability/server-logger';
import { getClientIp } from '@/lib/rate-limit/client-ip';
import { enforceRateLimit } from '@/lib/rate-limit/limiter';
import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';
import { createRateLimitResponse } from '@/lib/rate-limit/responses';

const PORTFOLIO_IMPORT_CLEANUP_BATCH_LIMIT = 500;

/**
 * Handles the Vercel Cron trigger for portfolio CSV import retention.
 *
 * Vercel Cron only invokes GET routes. This is an intentional exception to the
 * app rule against state-changing GET handlers: the endpoint is not linked from
 * the UI, requires the cron bearer secret, is rate limited, and runs a bounded
 * idempotent cleanup.
 *
 * @param request Incoming Vercel cron request.
 * @returns JSON cleanup summary, or 401/503 for rejected configuration.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const rateLimit = await enforceRateLimit({
    actor: getClientIp(request),
    actorType: 'ip',
    policyName: RATE_LIMIT_POLICY_NAMES.cronEndpoint,
    route: '/api/cron/portfolio-import-cleanup',
  });

  if (!rateLimit.ok) {
    return createRateLimitResponse(rateLimit);
  }

  const cronSecret = getServerEnv().CRON_SECRET;

  if (!cronSecret) {
    writeServerLog({
      event: 'portfolio_import.cleanup_unconfigured',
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
      event: 'portfolio_import.cleanup_unauthorized',
      fields: {},
      level: 'warn',
    });

    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const result = await cleanupExpiredPrismaPortfolioImportBatches({
    now: new Date(),
    take: PORTFOLIO_IMPORT_CLEANUP_BATCH_LIMIT,
  });

  writeServerLog({
    event: 'portfolio_import.cleanup_completed',
    fields: {
      deletedBatches: result.deletedBatches,
      deletedRows: result.deletedRows,
      limit: PORTFOLIO_IMPORT_CLEANUP_BATCH_LIMIT,
    },
    level: 'info',
  });

  return NextResponse.json(
    {
      deletedBatches: result.deletedBatches,
      deletedRows: result.deletedRows,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
      status: 200,
    },
  );
}
