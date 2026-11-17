/** @jest-environment node */

import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { NextRequest } from 'next/server';

import { RATE_LIMIT_POLICY_NAMES } from '@/lib/rate-limit/policies';

const getServerEnvMock = jest.fn<() => { CRON_SECRET?: string }>();
const enforceRateLimitMock = jest.fn<() => Promise<unknown>>();
const runRecoveryMock = jest.fn<() => Promise<unknown>>();
const writeServerLogMock = jest.fn();
const previousLegacyBillingFlag = process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;

jest.mock('@/lib/config/server-env', () => ({
  getServerEnv: getServerEnvMock,
}));
jest.mock('@/lib/rate-limit/limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));
jest.mock('@/lib/billing/withdrawal-recovery', () => ({
  runWithdrawalRecovery: runRecoveryMock,
}));
jest.mock('@/lib/billing/withdrawal-repository', () => ({
  listPendingWithdrawals: jest.fn(),
  listPendingWithdrawalReceiptEmails: jest.fn(),
}));
jest.mock('@/lib/billing/withdrawal-workflow', () => ({
  resumeWithdrawal: jest.fn(),
}));
jest.mock('@/lib/billing/withdrawal-delivery', () => ({
  deliverWithdrawalReceipt: jest.fn(),
}));
jest.mock('@/lib/observability/server-logger', () => ({
  writeServerLog: writeServerLogMock,
}));

const secret = 'test-cron-secret-with-enough-length';
const summary = {
  withdrawalsAttempted: 2,
  withdrawalsManualReview: 1,
  withdrawalsStillPending: 0,
  withdrawalErrors: 0,
  emailsAttempted: 3,
  emailsSent: 2,
  emailsFailed: 0,
  emailsNotConfigured: 1,
  listingErrors: 0,
  timeBudgetExhausted: false,
};

describe('billing withdrawal recovery cron', () => {
  afterAll(() => {
    if (previousLegacyBillingFlag === undefined) {
      delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    } else {
      process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = previousLegacyBillingFlag;
    }
  });

  beforeEach(() => {
    process.env.PATRIVIZ_LEGACY_BILLING_ENABLED = 'true';
    jest.clearAllMocks();
    getServerEnvMock.mockReturnValue({ CRON_SECRET: secret });
    enforceRateLimitMock.mockResolvedValue({ ok: true });
    runRecoveryMock.mockResolvedValue(summary);
  });

  it('does not run legacy recovery when billing is disabled', async () => {
    delete process.env.PATRIVIZ_LEGACY_BILLING_ENABLED;
    const { GET } = await import('./route');

    const response = await GET(createRequest(`Bearer ${secret}`));

    expect(response.status).toBe(410);
    expect(enforceRateLimitMock).not.toHaveBeenCalled();
    expect(runRecoveryMock).not.toHaveBeenCalled();
  });

  it('rejects requests without a valid cron bearer before reading pending withdrawals', async () => {
    const { GET } = await import('./route');

    const missing = await GET(createRequest());
    const invalid = await GET(
      createRequest(`Bearer ${'x'.repeat(secret.length)}`),
    );

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
    expect(runRecoveryMock).not.toHaveBeenCalled();
  });

  it('returns unavailable when cron protection is unconfigured', async () => {
    getServerEnvMock.mockReturnValue({});
    const { GET } = await import('./route');

    const response = await GET(createRequest(`Bearer ${secret}`));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: 'Cron endpoint is not configured.',
    });
    expect(runRecoveryMock).not.toHaveBeenCalled();
  });

  it('applies the cron route limiter before running recovery', async () => {
    enforceRateLimitMock.mockResolvedValue({
      actorHash: 'actor-hash',
      limit: 5,
      ok: false,
      policyName: RATE_LIMIT_POLICY_NAMES.cronEndpoint,
      reason: 'limited',
      remaining: 0,
      resetAt: new Date('2026-09-12T04:05:00.000Z'),
      retryAfterSeconds: 60,
    });
    const { GET } = await import('./route');

    const response = await GET(createRequest(`Bearer ${secret}`));

    expect(response.status).toBe(429);
    expect(runRecoveryMock).not.toHaveBeenCalled();
  });

  it('runs authenticated recovery and returns privacy-safe counts', async () => {
    const { GET } = await import('./route');

    const response = await GET(createRequest(`Bearer ${secret}`));

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual(summary);
    expect(runRecoveryMock).toHaveBeenCalledTimes(1);
    expect(writeServerLogMock).toHaveBeenCalledWith({
      event: 'billing.withdrawal_recovery_attention',
      fields: summary,
      level: 'warn',
    });
  });

  it('signals infrastructure listing failure without disclosing private details', async () => {
    runRecoveryMock.mockResolvedValue({ ...summary, listingErrors: 1 });
    const { GET } = await import('./route');

    const response = await GET(createRequest(`Bearer ${secret}`));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ listingErrors: 1 });
  });
});

function createRequest(authorization?: string) {
  return new NextRequest(
    'https://patriviz.com/api/cron/billing-withdrawals',
    authorization ? { headers: { authorization } } : undefined,
  );
}
