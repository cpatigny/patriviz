import sitemap from './sitemap';

it('does not advertise private routes to search engines', () => {
  expect(sitemap()).toEqual([]);
});
