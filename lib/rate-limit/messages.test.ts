import { describe, expect, it } from '@jest/globals';

import type {
  RateLimitRejectedResult,
  RateLimitUnavailableResult,
} from './limiter';
import { getRateLimitActionMessage } from './messages';
import { RATE_LIMIT_POLICY_NAMES } from './policies';

describe('getRateLimitActionMessage', () => {
  it('includes an actionable wait time for exceeded limits', () => {
    expect(
      getRateLimitActionMessage({
        actorHash: 'actor-hash',
        limit: 10,
        ok: false,
        policyName: RATE_LIMIT_POLICY_NAMES.authSignin,
        reason: 'limited',
        remaining: 0,
        resetAt: new Date('2026-01-01T00:02:00.000Z'),
        retryAfterSeconds: 90,
      } satisfies RateLimitRejectedResult),
    ).toBe('Trop de tentatives. Réessayez dans environ 2 minutes.');
  });

  it('formats longer retry windows in hours', () => {
    expect(
      getRateLimitActionMessage({
        actorHash: 'actor-hash',
        limit: 3,
        ok: false,
        policyName: RATE_LIMIT_POLICY_NAMES.dataExport,
        reason: 'limited',
        remaining: 0,
        resetAt: new Date('2026-01-01T01:00:00.000Z'),
        retryAfterSeconds: 3_600,
      } satisfies RateLimitRejectedResult),
    ).toBe('Trop de tentatives. Réessayez dans environ 1 heure.');
  });

  it('keeps dependency outages generic', () => {
    expect(
      getRateLimitActionMessage({
        actorHash: 'actor-hash',
        limit: 10,
        ok: false,
        policyName: RATE_LIMIT_POLICY_NAMES.authSignin,
        reason: 'unavailable',
        remaining: 0,
        resetAt: new Date('2026-01-01T00:10:00.000Z'),
        retryAfterSeconds: 600,
      } satisfies RateLimitUnavailableResult),
    ).toBe(
      'Le service est momentanément indisponible. Réessayez dans quelques instants.',
    );
  });
});
