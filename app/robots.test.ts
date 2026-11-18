import robots from './robots';

it('lets crawlers read noindex directives without advertising private pages', () => {
  expect(robots()).toEqual({ rules: { userAgent: '*', allow: '/' } });
});
