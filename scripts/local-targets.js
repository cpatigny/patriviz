/** @fileoverview Fail closed before local tools can connect to persistent stores. */
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Accept only dedicated local databases, with no libpq connection overrides. */
function assertLocalDatabase(value, mode) {
  const url = new URL(value);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !loopback.has(url.hostname) ||
    url.hash ||
    !['', '?schema=public'].includes(url.search) ||
    url.pathname !== (mode === 'test' ? '/patriviz_test' : '/patriviz_dev')
  ) {
    throw new Error(
      'Expected the dedicated local Patriviz database for ' + mode,
    );
  }
}

/** Check both endpoints before even the first test cleanup can run. */
function assertTestTargets(env) {
  if (env.NODE_ENV !== 'test') throw new Error('Expected NODE_ENV=test');
  assertLocalDatabase(env.DATABASE_URL, 'test');
  const redis = new URL(env.REDIS_URL);
  if (
    redis.protocol !== 'redis:' ||
    !loopback.has(redis.hostname) ||
    redis.port !== (env.PATRIVIZ_TEST_REDIS_PORT || '6380') ||
    !['', '/', '/0'].includes(redis.pathname) ||
    redis.search ||
    redis.hash
  ) {
    throw new Error('Expected the dedicated local Redis test service');
  }
}
module.exports = { assertLocalDatabase, assertTestTargets };
