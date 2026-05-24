/**
 * @fileoverview Production dependency readiness checks for health routes.
 */

import 'server-only';

import { getServerEnv } from '@/lib/config/server-env';
import { captureServerError } from '@/lib/observability/server-error-tracking';
import { getRedisClient } from '@/lib/redis';

import {
  buildHealthResponse,
  type HealthCheckResult,
  type HealthResponseBody,
} from './health-checks';
import { checkDatabaseReadiness } from './database-health-runtime';

/**
 * Verifies the minimum dependencies required before this instance receives
 * production traffic.
 *
 * @returns Dependency readiness response body.
 */
export async function runReadinessCheck(): Promise<HealthResponseBody> {
  const checks: HealthCheckResult[] = [];
  let serverEnvIsReady = false;

  try {
    getServerEnv();
    checks.push({ name: 'server_env', status: 'ok' });
    serverEnvIsReady = true;
  } catch (error) {
    checks.push({ name: 'server_env', status: 'error' });
    captureServerError(error, {
      event: 'health.ready.server_env_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  }

  if (!serverEnvIsReady) {
    checks.push({ name: 'database', status: 'error' });
    checks.push({ name: 'redis', status: 'error' });
    return buildHealthResponse(checks);
  }

  try {
    await checkDatabaseReadiness();
    checks.push({ name: 'database', status: 'ok' });
  } catch (error) {
    checks.push({ name: 'database', status: 'error' });
    captureServerError(error, {
      event: 'health.ready.database_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  }

  try {
    const redisClient = await getRedisClient();
    await redisClient.ping();
    checks.push({ name: 'redis', status: 'ok' });
  } catch (error) {
    checks.push({ name: 'redis', status: 'error' });
    captureServerError(error, {
      event: 'health.ready.redis_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  }

  return buildHealthResponse(checks);
}
