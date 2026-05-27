import { describe, expect, it } from '@jest/globals';

import { APP_ROUTES } from '@/lib/constants/routes';

import sitemap from './sitemap';

describe('sitemap', () => {
  it('lists indexable public marketing pages only', () => {
    expect(sitemap()).toEqual([
      {
        changeFrequency: 'monthly',
        priority: 1,
        url: 'https://patriviz.com/',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.9,
        url: 'https://patriviz.com/suivi-patrimoine',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.85,
        url: 'https://patriviz.com/suivi-patrimoine-manuel',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.85,
        url: 'https://patriviz.com/suivi-patrimoine-sans-connexion-bancaire',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.75,
        url: 'https://patriviz.com/alternative-excel-suivi-patrimoine',
      },
    ]);

    const urls = sitemap().map(({ url }) => url);
    expect(urls).not.toContain(`https://patriviz.com${APP_ROUTES.accounts}`);
    expect(urls).not.toContain(`https://patriviz.com${APP_ROUTES.login}`);
    expect(urls).not.toContain(`https://patriviz.com${APP_ROUTES.support}`);
    expect(urls).not.toContain(`https://patriviz.com${APP_ROUTES.privacy}`);
    expect(urls).not.toContain(`https://patriviz.com${APP_ROUTES.terms}`);
  });
});
