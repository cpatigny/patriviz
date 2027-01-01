/** @jest-environment node */
const { assertLocalDatabase, assertTestTargets } = require('./local-targets');
const env = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://localhost/patriviz_test?schema=public',
  REDIS_URL: 'redis://127.0.0.1:6380',
};
test('only allows the dedicated local test stores', () => {
  assertTestTargets(env);
  assertLocalDatabase('postgres://localhost/patriviz_dev', 'development');
  expect(() => assertLocalDatabase(env.DATABASE_URL, 'development')).toThrow();
});
test.each([
  { NODE_ENV: 'production' },
  { DATABASE_URL: 'postgres://localhost/patriviz_dev' },
  { DATABASE_URL: 'postgres://localhost/patriviz_test?host=remote' },
  { DATABASE_URL: 'postgres://remote/patriviz_test' },
  { REDIS_URL: 'redis://localhost:6379' },
  { REDIS_URL: 'redis://remote:6380' },
])('rejects unsafe configuration %#', (change) => {
  expect(() => assertTestTargets({ ...env, ...change })).toThrow();
});
