/**
 * @fileoverview Redis-backed sliding-window rate limiter.
 */

import { randomUUID } from 'node:crypto';

import { getRedisClient, type RedisClient } from '@/lib/redis';
import { writeServerLog } from '@/lib/observability/server-logger';

import { createRateLimitRedisKey, hashRateLimitActor } from './keys';
import {
  getRateLimitPolicy,
  type RateLimitPolicy,
  type RateLimitPolicyName,
} from './policies';

export type RateLimitActorType = 'ip' | 'profile' | 'user';

export type RateLimitScope = {
  action?: string | undefined;
  route?: string | undefined;
  scope?: string | undefined;
};

export type RateLimitAllowedResult = {
  actorHash: string;
  limit: number;
  ok: true;
  policyName: RateLimitPolicyName;
  remaining: number;
  resetAt: Date;
};

export type RateLimitRejectedResult = {
  actorHash: string;
  limit: number;
  ok: false;
  policyName: RateLimitPolicyName;
  reason: 'limited';
  remaining: 0;
  resetAt: Date;
  retryAfterSeconds: number;
};

export type RateLimitUnavailableResult = {
  actorHash: string;
  limit: number;
  ok: false;
  policyName: RateLimitPolicyName;
  reason: 'unavailable';
  remaining: 0;
  resetAt: Date;
  retryAfterSeconds: number;
};

export type RateLimitResult =
  | RateLimitAllowedResult
  | RateLimitRejectedResult
  | RateLimitUnavailableResult;

type EnforceRateLimitInput = RateLimitScope & {
  actor: string;
  actorType: RateLimitActorType;
  now?: Date | undefined;
  policyName: RateLimitPolicyName;
};

// Keep the full sliding-window mutation in one Redis operation. The sorted-set
// member is unique per accepted request, otherwise ZADD would update an existing
// member and the limiter would undercount concurrent attempts.
const RATE_LIMIT_REDIS_SCRIPT = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local windowMs = tonumber(ARGV[2])
local nowMs = tonumber(ARGV[3])
local member = ARGV[4]
local minScore = nowMs - windowMs

-- Drop attempts that are outside the active sliding window.
redis.call('ZREMRANGEBYSCORE', key, 0, minScore)

local count = redis.call('ZCARD', key)

if count < limit then
  -- ZSET members are unique, so the caller must pass a per-request member.
  redis.call('ZADD', key, nowMs, member)
  redis.call('PEXPIRE', key, windowMs)

  local remaining = limit - count - 1
  local resetAt = nowMs + windowMs
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')[2]

  -- Report when the next quota slot starts freeing up.
  if oldest then
    resetAt = tonumber(oldest) + windowMs
  end

  return {1, remaining, resetAt, 0}
end

local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')[2]
local resetAt = nowMs + windowMs

-- Blocked requests retry when the oldest active attempt expires.
if oldest then
  resetAt = tonumber(oldest) + windowMs
end

local retryAfter = math.max(math.ceil((resetAt - nowMs) / 1000), 1)

redis.call('PEXPIRE', key, windowMs)

return {0, 0, resetAt, retryAfter}
`;

/**
 * Enforces one named rate-limit policy for an actor and logs the outcome.
 *
 * @param input Policy name, raw actor, actor type, and safe route/action scope.
 * @returns Allowed, limited, or unavailable limiter result.
 */
export async function enforceRateLimit(
  input: EnforceRateLimitInput,
): Promise<RateLimitResult> {
  const policy = getRateLimitPolicy(input.policyName);
  const actorHash = hashRateLimitActor(input.actor);
  const now = input.now ?? new Date();

  if (shouldBypassRedisInTests()) {
    return {
      actorHash,
      limit: policy.limit,
      ok: true,
      policyName: input.policyName,
      remaining: policy.limit,
      resetAt: new Date(now.getTime() + policy.windowMs),
    };
  }

  try {
    const client = await getRedisClient();
    const result = await runRedisSlidingWindow({
      keyActor: createRateLimitKeyActor(input),
      client,
      now,
      policy,
      policyName: input.policyName,
    });

    const rateLimitResult = mapRedisRateLimitResult({
      actorHash,
      policy,
      policyName: input.policyName,
      rawResult: result,
    });

    writeRateLimitLog({
      ...input,
      actorHash,
      result: rateLimitResult,
    });

    return rateLimitResult;
  } catch (error) {
    const result = createUnavailableResult({
      actorHash,
      policy,
      policyName: input.policyName,
      now,
    });

    writeServerLog({
      event:
        process.env.NODE_ENV === 'production'
          ? 'rate_limit.unavailable'
          : 'rate_limit.unavailable_fail_open',
      fields: {
        action: input.action,
        actorHash,
        actorType: input.actorType,
        errorType: error instanceof Error ? error.name : typeof error,
        limited: process.env.NODE_ENV === 'production',
        policy: input.policyName,
        route: input.route,
        scope: input.scope,
      },
      level: process.env.NODE_ENV === 'production' ? 'error' : 'warn',
    });

    if (process.env.NODE_ENV !== 'production') {
      return {
        actorHash,
        limit: policy.limit,
        ok: true,
        policyName: input.policyName,
        remaining: policy.limit,
        resetAt: new Date(now.getTime() + policy.windowMs),
      };
    }

    return result;
  }
}

function shouldBypassRedisInTests() {
  return (
    process.env.NODE_ENV === 'test' &&
    process.env.RATE_LIMIT_REDIS_IN_TESTS !== 'true'
  );
}

async function runRedisSlidingWindow(input: {
  client: RedisClient;
  keyActor: string;
  now: Date;
  policy: RateLimitPolicy;
  policyName: RateLimitPolicyName;
}) {
  const key = createRateLimitRedisKey({
    actor: input.keyActor,
    policyName: input.policyName,
  });

  return input.client.eval(RATE_LIMIT_REDIS_SCRIPT, {
    arguments: [
      input.policy.limit.toString(),
      input.policy.windowMs.toString(),
      input.now.getTime().toString(),
      `${input.now.getTime()}:${randomUUID()}`,
    ],
    keys: [key],
  });
}

function createRateLimitKeyActor(input: EnforceRateLimitInput) {
  return [
    `actor:${input.actor}`,
    input.action ? `action:${input.action}` : null,
    input.route ? `route:${input.route}` : null,
    input.scope ? `scope:${input.scope}` : null,
  ]
    .filter(Boolean)
    .join('|');
}

function mapRedisRateLimitResult(input: {
  actorHash: string;
  policy: RateLimitPolicy;
  policyName: RateLimitPolicyName;
  rawResult: unknown;
}): RateLimitAllowedResult | RateLimitRejectedResult {
  const [allowed, remaining, resetAt, retryAfterSeconds] =
    parseRedisRateLimitResult(input.rawResult);

  if (allowed) {
    return {
      actorHash: input.actorHash,
      limit: input.policy.limit,
      ok: true,
      policyName: input.policyName,
      remaining,
      resetAt: new Date(resetAt),
    };
  }

  return {
    actorHash: input.actorHash,
    limit: input.policy.limit,
    ok: false,
    policyName: input.policyName,
    reason: 'limited',
    remaining: 0,
    resetAt: new Date(resetAt),
    retryAfterSeconds,
  };
}

function parseRedisRateLimitResult(rawResult: unknown) {
  if (!Array.isArray(rawResult) || rawResult.length < 4) {
    throw new Error('Unexpected Redis rate-limit result.');
  }

  const values = rawResult.map((value) => Number(value));

  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error('Invalid Redis rate-limit result.');
  }

  return [values[0] === 1, values[1]!, values[2]!, values[3]!] as const;
}

function createUnavailableResult(input: {
  actorHash: string;
  now: Date;
  policy: RateLimitPolicy;
  policyName: RateLimitPolicyName;
}): RateLimitUnavailableResult {
  return {
    actorHash: input.actorHash,
    limit: input.policy.limit,
    ok: false,
    policyName: input.policyName,
    reason: 'unavailable',
    remaining: 0,
    resetAt: new Date(input.now.getTime() + input.policy.windowMs),
    retryAfterSeconds: Math.ceil(input.policy.windowMs / 1000),
  };
}

function writeRateLimitLog(
  input: EnforceRateLimitInput & {
    actorHash: string;
    result: RateLimitResult;
  },
) {
  writeServerLog({
    event: input.result.ok ? 'rate_limit.allowed' : 'rate_limit.rejected',
    fields: {
      action: input.action,
      actorHash: input.actorHash,
      actorType: input.actorType,
      limited: !input.result.ok,
      policy: input.policyName,
      remaining: input.result.remaining,
      resetAt: input.result.resetAt.toISOString(),
      retryAfter: input.result.ok ? undefined : input.result.retryAfterSeconds,
      route: input.route,
      scope: input.scope,
    },
    level: input.result.ok ? 'debug' : 'warn',
  });
}
