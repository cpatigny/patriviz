/**
 * @fileoverview Liveness endpoint for production process health probes.
 */

import { NextResponse } from 'next/server';

import { runLivenessCheck } from '@/lib/health/health-checks';

/**
 * Handles liveness probes without touching downstream dependencies.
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
