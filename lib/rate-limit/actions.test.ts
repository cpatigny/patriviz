import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { CurrentProfile } from '@/lib/auth/profile';
import { RATE_LIMIT_POLICY_NAMES } from './policies';

const headersMock = jest.fn<() => Promise<Headers>>();
const enforceRateLimitMock = jest.fn<() => Promise<{ ok: true }>>();
const getRateLimitActionMessageMock = jest.fn<() => string>();

jest.mock('next/headers', () => ({
  headers: headersMock,
}));

jest.mock('./limiter', () => ({
  enforceRateLimit: enforceRateLimitMock,
}));

jest.mock('./messages', () => ({
  getRateLimitActionMessage: getRateLimitActionMessageMock,
}));

describe('server action rate-limit helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows same-origin server actions before applying rate limits', async () => {
    headersMock.mockResolvedValueOnce(
      createHeaders({
        host: 'patriviz.com',
        origin: 'https://patriviz.com',
        xForwardedProto: 'https',
      }),
    );
    enforceRateLimitMock.mockResolvedValueOnce({ ok: true });

    const { enforceCurrentProfileRateLimit } = await import('./actions');

    await expect(
      enforceCurrentProfileRateLimit({
        action: 'create-account',
        currentProfile: createCurrentProfile(),
        policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
      }),
    ).resolves.toEqual({ ok: true });
    expect(enforceRateLimitMock).toHaveBeenCalled();
  });

  it('rejects cross-origin server actions before rate limiting', async () => {
    headersMock.mockResolvedValueOnce(
      createHeaders({
        host: 'patriviz.com',
        origin: 'https://attacker.example',
        xForwardedProto: 'https',
      }),
    );

    const { enforceCurrentProfileRateLimit } = await import('./actions');

    await expect(
      enforceCurrentProfileRateLimit({
        action: 'create-account',
        currentProfile: createCurrentProfile(),
        policyName: RATE_LIMIT_POLICY_NAMES.mutationDefault,
      }),
    ).resolves.toEqual({
      message:
        'Requête refusée pour des raisons de sécurité. Rechargez la page puis réessayez.',
      ok: false,
    });
    expect(enforceRateLimitMock).not.toHaveBeenCalled();
  });

  it('accepts trusted forwarded hosts when the platform rewrites Host', async () => {
    headersMock.mockResolvedValueOnce(
      createHeaders({
        host: 'internal.vercel.test',
        origin: 'https://patriviz.com',
        xForwardedHost: 'patriviz.com',
        xForwardedProto: 'https',
      }),
    );

    const { enforceServerActionSameOrigin } = await import('./actions');

    await expect(enforceServerActionSameOrigin()).resolves.toEqual({
      ok: true,
    });
  });

  it('allows requests without Origin because same-origin posts can omit it', async () => {
    headersMock.mockResolvedValueOnce(
      createHeaders({
        host: 'patriviz.com',
      }),
    );

    const { enforceServerActionSameOrigin } = await import('./actions');

    await expect(enforceServerActionSameOrigin()).resolves.toEqual({
      ok: true,
    });
  });
});

function createHeaders(input: {
  host?: string;
  origin?: string;
  xForwardedHost?: string;
  xForwardedProto?: string;
}) {
  const headers = new Headers();

  if (input.host) {
    headers.set('host', input.host);
  }

  if (input.origin) {
    headers.set('origin', input.origin);
  }

  if (input.xForwardedHost) {
    headers.set('x-forwarded-host', input.xForwardedHost);
  }

  if (input.xForwardedProto) {
    headers.set('x-forwarded-proto', input.xForwardedProto);
  }

  return headers;
}

function createCurrentProfile(): CurrentProfile {
  return {
    email: 'user@example.test',
    profile: {
      displayName: null,
      id: 'profile-1',
      taxCapitalLossCarryforwardAmount: null,
      taxCapitalLossCarryforwards: [],
      taxCapitalLossCarryforwardTaxYear: null,
      taxHouseholdStatus: null,
      taxMarginalIncomeRate: null,
    },
    userId: 'user-1',
  };
}
