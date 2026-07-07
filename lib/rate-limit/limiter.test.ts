import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import type { enforceRateLimit as enforceRateLimitType } from './limiter';

import { hashRateLimitActor } from './keys';
import { RATE_LIMIT_POLICY_NAMES } from './policies';

jest.mock('server-only', () => ({}));

let mockEval: jest.Mock;
let mockPing: jest.Mock;
const mockWriteServerLog = jest.fn();
let enforceRateLimit: typeof enforceRateLimitType;

jest.mock('@/lib/redis', () => ({
  getRedisClient: jest.fn(() =>
    Promise.resolve({
      eval: (...args: unknown[]) => mockEval(...args),
      ping: (...args: unknown[]) => mockPing(...args),
    }),
  ),
}));

jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: (...args: unknown[]) => mockWriteServerLog(...args),
}));

describe('enforceRateLimit', () => {
  beforeAll(async () => {
    ({ enforceRateLimit } = await import('./limiter'));
  });

  beforeEach(() => {
    mockEval = jest.fn();
    mockPing = jest.fn();
    mockWriteServerLog.mockReset();
    process.env.RATE_LIMIT_REDIS_IN_TESTS = 'true';
  });

  afterEach(() => {
    setNodeEnv('test');
    delete process.env.RATE_LIMIT_REDIS_IN_TESTS;
  });

  it('returns allowed Redis sliding-window results', async () => {
    mockEval.mockResolvedValue([1, 9_999, 1_700_000_300_000, 0] as never);

    const result = await enforceRateLimit({
      actor: '203.0.113.10',
      actorType: 'ip',
      now: new Date(1_700_000_000_000),
      policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
      route: '/dashboard',
    });

    expect(result).toMatchObject({
      limit: 10_000,
      ok: true,
      policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
      remaining: 9_999,
    });
    expect(mockEval).toHaveBeenCalledWith(expect.any(String), {
      arguments: [
        '10000',
        '300000',
        '1700000000000',
        expect.stringMatching(/^1700000000000:/),
      ],
      keys: [expect.stringContaining(':GLOBAL_REQUEST:')],
    });
  });

  it('returns limited Redis results with retry metadata', async () => {
    mockEval.mockResolvedValue([0, 0, 1_700_000_030_000, 30] as never);

    const result = await enforceRateLimit({
      actor: '203.0.113.10',
      actorType: 'ip',
      now: new Date(1_700_000_000_000),
      policyName: RATE_LIMIT_POLICY_NAMES.authSignin,
      route: '/api/auth/signin',
    });

    expect(result).toMatchObject({
      ok: false,
      reason: 'limited',
      retryAfterSeconds: 30,
    });
  });

  it('scopes server-action keys by action and resource scope', async () => {
    mockEval.mockResolvedValue([1, 59, 1_700_000_300_000, 0] as never);

    await enforceRateLimit({
      action: 'createPortfolioAccountAction',
      actor: 'user-1:profile-1',
      actorType: 'profile',
      now: new Date(1_700_000_000_000),
      policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
      scope: 'account:account-1',
    });

    const keyActor =
      'actor:user-1:profile-1|action:createPortfolioAccountAction|scope:account:account-1';

    expect(mockEval).toHaveBeenCalledWith(expect.any(String), {
      arguments: [
        '60',
        '300000',
        '1700000000000',
        expect.stringMatching(/^1700000000000:/),
      ],
      keys: [expect.stringContaining(hashRateLimitActor(keyActor))],
    });
  });

  it('scopes route keys by route when a route is provided', async () => {
    mockEval.mockResolvedValue([1, 119, 1_700_000_300_000, 0] as never);

    await enforceRateLimit({
      actor: '203.0.113.10',
      actorType: 'ip',
      now: new Date(1_700_000_000_000),
      policyName: RATE_LIMIT_POLICY_NAMES.readExpensive,
      route: '/accounts/[accountId]',
    });

    const keyActor = 'actor:203.0.113.10|route:/accounts/[accountId]';

    expect(mockEval).toHaveBeenCalledWith(expect.any(String), {
      arguments: [
        '120',
        '300000',
        '1700000000000',
        expect.stringMatching(/^1700000000000:/),
      ],
      keys: [expect.stringContaining(hashRateLimitActor(keyActor))],
    });
  });

  it('fails open outside production when Redis is unavailable', async () => {
    mockEval.mockRejectedValue(new Error('redis down') as never);
    setNodeEnv('development');

    await expect(
      enforceRateLimit({
        actor: '203.0.113.10',
        actorType: 'ip',
        now: new Date(1_700_000_000_000),
        policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
        route: '/dashboard',
      }),
    ).resolves.toMatchObject({ ok: true });
  });

  it('fails closed in production when Redis is unavailable', async () => {
    mockEval.mockRejectedValue(new Error('redis down') as never);
    setNodeEnv('production');

    await expect(
      enforceRateLimit({
        actor: '203.0.113.10',
        actorType: 'ip',
        now: new Date(1_700_000_000_000),
        policyName: RATE_LIMIT_POLICY_NAMES.globalRequest,
        route: '/dashboard',
      }),
    ).resolves.toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
  });
});

function setNodeEnv(value: string) {
  (process.env as Record<string, string | undefined>).NODE_ENV = value;
}
