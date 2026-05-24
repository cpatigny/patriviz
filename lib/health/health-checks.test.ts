/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const getServerEnvMock = jest.fn() as jest.MockedFunction<() => unknown>;
const checkDatabaseReadinessMock = jest.fn() as jest.MockedFunction<
  () => Promise<void>
>;
const redisPingMock = jest.fn() as jest.MockedFunction<() => Promise<string>>;
const getRedisClientMock = jest.fn() as jest.MockedFunction<
  () => Promise<{ ping: typeof redisPingMock }>
>;
const captureServerErrorMock = jest.fn() as jest.MockedFunction<
  (error: unknown, context: unknown) => void
>;

jest.mock('server-only', () => ({}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));

jest.mock('./database-health-runtime', () => ({
  checkDatabaseReadiness: checkDatabaseReadinessMock,
}));

jest.mock('@/lib/redis', () => ({
  getRedisClient: getRedisClientMock,
}));

jest.mock('@/lib/observability/server-error-tracking', () => ({
  captureServerError: captureServerErrorMock,
}));

describe('health checks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getServerEnvMock.mockReturnValue({
      AUTH_GOOGLE_ID: 'google-client-id',
      AUTH_GOOGLE_SECRET: 'google-client-secret',
      AUTH_SECRET: 'auth-secret',
      DATABASE_URL: 'postgresql://postgres:postgres@example.test/patriviz',
    });
    checkDatabaseReadinessMock.mockResolvedValue(undefined);
    redisPingMock.mockResolvedValue('PONG');
    getRedisClientMock.mockResolvedValue({ ping: redisPingMock });
  });

  it('returns a liveness body without dependency checks', async () => {
    const { runLivenessCheck } = await import('./health-checks');

    expect(runLivenessCheck()).toMatchObject({
      checks: [],
      status: 'ok',
    });
    expect(getServerEnvMock).not.toHaveBeenCalled();
    expect(checkDatabaseReadinessMock).not.toHaveBeenCalled();
  });

  it('returns ready when env, database, and Redis checks pass', async () => {
    const { runReadinessCheck } = await import('./health-readiness-runtime');

    await expect(runReadinessCheck()).resolves.toMatchObject({
      checks: [
        { name: 'server_env', status: 'ok' },
        { name: 'database', status: 'ok' },
        { name: 'redis', status: 'ok' },
      ],
      status: 'ok',
    });
    expect(captureServerErrorMock).not.toHaveBeenCalled();
  });

  it('returns an error and captures a server event when the database fails', async () => {
    const { runReadinessCheck } = await import('./health-readiness-runtime');
    const error = new Error('connection refused');
    checkDatabaseReadinessMock.mockRejectedValueOnce(error);

    await expect(runReadinessCheck()).resolves.toMatchObject({
      checks: [
        { name: 'server_env', status: 'ok' },
        { name: 'database', status: 'error' },
        { name: 'redis', status: 'ok' },
      ],
      status: 'error',
    });
    expect(captureServerErrorMock).toHaveBeenCalledWith(error, {
      event: 'health.ready.database_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  });

  it('does not run dependency probes when env validation fails', async () => {
    const { runReadinessCheck } = await import('./health-readiness-runtime');
    const error = new Error('Invalid server environment configuration');
    getServerEnvMock.mockImplementationOnce(() => {
      throw error;
    });

    await expect(runReadinessCheck()).resolves.toMatchObject({
      checks: [
        { name: 'server_env', status: 'error' },
        { name: 'database', status: 'error' },
        { name: 'redis', status: 'error' },
      ],
      status: 'error',
    });
    expect(checkDatabaseReadinessMock).not.toHaveBeenCalled();
    expect(captureServerErrorMock).toHaveBeenCalledWith(error, {
      event: 'health.ready.server_env_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  });

  it('returns an error and captures a server event when Redis fails', async () => {
    const { runReadinessCheck } = await import('./health-readiness-runtime');
    const error = new Error('redis unavailable');
    getRedisClientMock.mockRejectedValueOnce(error);

    await expect(runReadinessCheck()).resolves.toMatchObject({
      checks: [
        { name: 'server_env', status: 'ok' },
        { name: 'database', status: 'ok' },
        { name: 'redis', status: 'error' },
      ],
      status: 'error',
    });
    expect(captureServerErrorMock).toHaveBeenCalledWith(error, {
      event: 'health.ready.redis_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  });
});
