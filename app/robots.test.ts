import robots from './robots';

it('disallows crawling the invitation-only application', () => {
  expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
});
