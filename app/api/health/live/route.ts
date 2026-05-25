/**
 * @fileoverview Liveness endpoint for production process health probes.
 */

import { NextResponse } from 'next/server';

import { runLivenessCheck } from '@/lib/health/health-checks';

/**
 * Handles liveness probes without touching downstream dependencies.
 *
 * This endpoint is intentionally exempt from rate limiting because production
 * load balancers and orchestrators must be able to probe process liveness
 * without sharing user, IP, or session budgets.
 *
 * @returns JSON health response for load balancer liveness checks.
 */
export function GET(): NextResponse {
  return NextResponse.json(runLivenessCheck(), {
    headers: {
      'Cache-Control': 'no-store',
    },
    status: 200,
  });
}
