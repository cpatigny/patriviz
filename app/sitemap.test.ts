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
        priority: 0.85,
        url: 'https://patriviz.com/demo',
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
      {
        changeFrequency: 'monthly',
        priority: 0.8,
        url: 'https://patriviz.com/tableau-de-bord-patrimoine',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.8,
        url: 'https://patriviz.com/suivi-portefeuille-bourse',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.78,
        url: 'https://patriviz.com/suivi-pea',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.78,
        url: 'https://patriviz.com/suivi-assurance-vie',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.76,
        url: 'https://patriviz.com/suivi-cto',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.74,
        url: 'https://patriviz.com/import-csv-portefeuille',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.74,
        url: 'https://patriviz.com/suivi-plus-values',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.6,
        url: 'https://patriviz.com/a-propos',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.72,
        url: 'https://patriviz.com/outils',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.78,
        url: 'https://patriviz.com/calculateur-performance-portefeuille',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.74,
        url: 'https://patriviz.com/calculateur-modified-dietz',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.74,
        url: 'https://patriviz.com/calculateur-tri-portefeuille',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.72,
        url: 'https://patriviz.com/calculateur-twr',
      },
      {
        changeFrequency: 'monthly',
        priority: 0.65,
        url: 'https://patriviz.com/methode-calculs',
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
