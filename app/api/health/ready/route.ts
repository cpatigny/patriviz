/**
 * @fileoverview Readiness endpoint for production dependency health probes.
 */

import { NextResponse } from 'next/server';

import { runReadinessCheck } from '@/lib/health/health-readiness-runtime';

/**
 * Handles readiness probes by checking required runtime dependencies.
 *
 * This endpoint is intentionally exempt from rate limiting because production
 * load balancers and orchestrators must be able to probe dependency readiness
 * without sharing user, IP, or session budgets.
 *
 * @returns JSON health response with 200 when ready, or 503 when unavailable.
 */
export async function GET(): Promise<NextResponse> {
  const body = await runReadinessCheck();

  return NextResponse.json(body, {
    headers: {
      'Cache-Control': 'no-store',
    },
    status: body.status === 'ok' ? 200 : 503,
  });
}
