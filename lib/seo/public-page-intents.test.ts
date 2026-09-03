import { describe, expect, it } from '@jest/globals';

import sitemap from '@/app/sitemap';
import {
  CALCULATOR_PAGES,
  buildCalculatorPageMetadata,
} from '@/app/_calculators/performance-calculator-page';
import {
  SEO_PAGES,
  buildSeoPageMetadata,
} from '@/app/_marketing/seo-page-content';

import {
  PUBLIC_PAGE_INTENTS,
  PUBLIC_PAGE_INTENT_TITLE_LENGTH_EXCEPTIONS,
} from './public-page-intents';

jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => null,
}));

const SITE_URL = 'https://patriviz.com';

describe('PUBLIC_PAGE_INTENTS', () => {
  it('covers every indexable acquisition route and no public noindex utility route', () => {
    const sitemapPaths = sitemap()
      .map(({ url }) => new URL(url).pathname)
      .sort();

    expect(Object.keys(PUBLIC_PAGE_INTENTS).sort()).toEqual(sitemapPaths);
  });

  it('gives every public route a distinct, usable search intent and title', () => {
    const entries = Object.entries(PUBLIC_PAGE_INTENTS);
    const titles = entries.map(([, intent]) => intent.title);

    expect(new Set(titles).size).toBe(titles.length);

    for (const [path, intent] of entries) {
      expect(path.startsWith('/')).toBe(true);
      expect(intent.primaryIntent.trim()).not.toHaveLength(0);
      expect(intent.jobToBeDone.trim()).not.toHaveLength(0);
      expect(intent.title.trim()).not.toHaveLength(0);
      expect(intent.description.trim()).not.toHaveLength(0);
    }
  });

  it('keeps titles within the normal length guidance or documents every exception', () => {
    for (const [path, intent] of Object.entries(PUBLIC_PAGE_INTENTS)) {
      const exception = PUBLIC_PAGE_INTENT_TITLE_LENGTH_EXCEPTIONS[path];

      if (intent.title.length > 60) {
        if (!exception) {
          throw new Error(
            `Le titre de ${path} dépasse 60 caractères sans justification documentée.`,
          );
        }

        expect(exception).toEqual(
          expect.objectContaining({
            rationale: expect.any(String),
          }),
        );
        expect(exception.rationale.trim()).not.toHaveLength(0);
      } else {
        expect(exception).toBeUndefined();
      }
    }
  });

  it('is consumed by the SEO and calculator metadata builders without changing canonicals', () => {
    for (const config of Object.values(SEO_PAGES)) {
      const intent = PUBLIC_PAGE_INTENTS[config.canonicalPath];
      const metadata = buildSeoPageMetadata(config);

      expect(intent).toBeDefined();
      expect(metadata.title).toBe(intent.title);
      expect(metadata.description).toBe(intent.description);
      expect(metadata.alternates?.canonical).toBe(config.canonicalPath);
    }

    for (const config of Object.values(CALCULATOR_PAGES)) {
      const intent = PUBLIC_PAGE_INTENTS[config.canonicalPath];
      const metadata = buildCalculatorPageMetadata(config);

      expect(intent).toBeDefined();
      expect(metadata.title).toBe(intent.title);
      expect(metadata.description).toBe(intent.description);
      expect(metadata.alternates?.canonical).toBe(config.canonicalPath);
    }

    expect(sitemap().every(({ url }) => url.startsWith(SITE_URL))).toBe(true);
  });
});
