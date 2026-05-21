import { CACHE_TTL_SECONDS } from './cache-policies';

describe('cache policies', () => {
  it('keeps production cache TTLs short while aggregate caching is new', () => {
    expect(CACHE_TTL_SECONDS).toEqual({
      accountAggregate: 60,
      dashboardAggregate: 60,
    });
  });
});
