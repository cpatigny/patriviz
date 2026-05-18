/**
 * @fileoverview Production health checks for runtime and dependency readiness.
 */

import 'server-only';

import { getServerEnv } from '@/lib/config/server-env';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { prisma } from '@/lib/prisma';

export type HealthCheckName = 'database' | 'server_env';

export type HealthCheckStatus = 'error' | 'ok';

export type HealthCheckResult = {
  name: HealthCheckName;
  status: HealthCheckStatus;
};

export type HealthResponseBody = {
  checks: HealthCheckResult[];
  status: HealthCheckStatus;
  timestamp: string;
};

/**
 * Returns a liveness signal that only proves the app process can serve routes.
 *
 * @returns Process liveness response body.
 */
export function runLivenessCheck(): HealthResponseBody {
  return buildHealthResponse([]);
}

/**
 * Verifies the minimum dependencies required before this instance receives
 * production traffic.
 *
 * @returns Dependency readiness response body.
 */
export async function runReadinessCheck(): Promise<HealthResponseBody> {
  const checks: HealthCheckResult[] = [];

  try {
    getServerEnv();
    checks.push({ name: 'server_env', status: 'ok' });
  } catch (error) {
    checks.push({ name: 'server_env', status: 'error' });
    captureServerError(error, {
      event: 'health.ready.server_env_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.push({ name: 'database', status: 'ok' });
  } catch (error) {
    checks.push({ name: 'database', status: 'error' });
    captureServerError(error, {
      event: 'health.ready.database_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  }

  return buildHealthResponse(checks);
}

function buildHealthResponse(checks: HealthCheckResult[]): HealthResponseBody {
  return {
    checks,
    status: checks.every((check) => check.status === 'ok') ? 'ok' : 'error',
    timestamp: new Date().toISOString(),
  };
}
