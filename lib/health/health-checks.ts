/**
 * @fileoverview Shared health-check response contracts and liveness checks.
 */

import 'server-only';

export type HealthCheckName = 'database' | 'redis' | 'server_env';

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
 * Builds a health response from the supplied dependency check results.
 *
 * @param checks - Dependency checks to summarize.
 * @returns Health response body with an aggregate status.
 */
export function buildHealthResponse(
  checks: HealthCheckResult[],
): HealthResponseBody {
  return {
    checks,
    status: checks.every((check) => check.status === 'ok') ? 'ok' : 'error',
    timestamp: new Date().toISOString(),
  };
}
