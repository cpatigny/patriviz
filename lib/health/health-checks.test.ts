/**
 * @jest-environment node
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const getServerEnvMock = jest.fn() as jest.MockedFunction<() => unknown>;
const queryRawMock = jest.fn() as jest.MockedFunction<
  (...args: unknown[]) => Promise<unknown>
>;
const captureServerErrorMock = jest.fn() as jest.MockedFunction<
  (error: unknown, context: unknown) => void
>;

jest.mock('server-only', () => ({}));

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    $queryRaw: queryRawMock,
  },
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
    queryRawMock.mockResolvedValue([{ '?column?': 1 }]);
  });

  it('returns a liveness body without dependency checks', async () => {
    const { runLivenessCheck } = await import('./health-checks');

    expect(runLivenessCheck()).toMatchObject({
      checks: [],
      status: 'ok',
    });
    expect(getServerEnvMock).not.toHaveBeenCalled();
    expect(queryRawMock).not.toHaveBeenCalled();
  });

  it('returns ready when env and database checks pass', async () => {
    const { runReadinessCheck } = await import('./health-checks');

    await expect(runReadinessCheck()).resolves.toMatchObject({
      checks: [
        { name: 'server_env', status: 'ok' },
        { name: 'database', status: 'ok' },
      ],
      status: 'ok',
    });
    expect(captureServerErrorMock).not.toHaveBeenCalled();
  });

  it('returns an error and captures a server event when the database fails', async () => {
    const { runReadinessCheck } = await import('./health-checks');
    const error = new Error('connection refused');
    queryRawMock.mockRejectedValueOnce(error);

    await expect(runReadinessCheck()).resolves.toMatchObject({
      checks: [
        { name: 'server_env', status: 'ok' },
        { name: 'database', status: 'error' },
      ],
      status: 'error',
    });
    expect(captureServerErrorMock).toHaveBeenCalledWith(error, {
      event: 'health.ready.database_failed',
      operation: 'run_readiness_check',
      route: '/api/health/ready',
    });
  });
});
