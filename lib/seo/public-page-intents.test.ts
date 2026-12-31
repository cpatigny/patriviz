import { describe, expect, it } from '@jest/globals';
import type { Metadata } from 'next';

import sitemap from '@/app/sitemap';
import {
  CALCULATOR_PAGES,
  buildCalculatorPageMetadata,
} from '@/app/_calculators/performance-calculator-page';
import {
  SEO_PAGES,
  buildSeoPageMetadata,
} from '@/app/_marketing/seo-page-content';
import { APP_ROUTES } from '@/lib/constants/routes';

import {
  PUBLIC_PAGE_INTENTS,
  PUBLIC_PAGE_INTENT_TITLE_LENGTH_EXCEPTIONS,
  type PublicPageIntentPath,
} from './public-page-intents';
import type * as PublicPageIntentsModule from './public-page-intents';

jest.mock('@/lib/auth/app-shell-runtime', () => ({
  getAuthenticatedAppUser: async () => ({ id: 'test-user' }),
}));
jest.mock('@/components/app/public-header-server', () => ({
  PublicHeaderServer: () => null,
}));

const SITE_URL = 'https://patriviz.com';

type PublicPageMetadataModule = {
  metadata: Metadata;
};

const standaloneMetadataModules = [
  { modulePath: '@/app/demo/page', path: APP_ROUTES.demo },
  { modulePath: '@/app/a-propos/page', path: APP_ROUTES.about },
  { modulePath: '@/app/outils/page', path: APP_ROUTES.tools },
  {
    modulePath: '@/app/methode-calculs/page',
    path: APP_ROUTES.calculationMethod,
  },
] as const satisfies ReadonlyArray<{
  modulePath: string;
  path: PublicPageIntentPath;
}>;

function loadStandaloneMetadataWithOverriddenIntent(
  modulePath: string,
  path: PublicPageIntentPath,
): Promise<{ description: string; metadata: Metadata; title: string }> {
  const title = `Titre de contrôle pour ${path}`;
  const description = `Description de contrôle pour ${path}`;
  let metadata: Metadata | undefined;

  return (async () => {
    try {
      await jest.isolateModulesAsync(async () => {
        jest.doMock('@/lib/seo/public-page-intents', () => {
          const actual = jest.requireActual<typeof PublicPageIntentsModule>(
            './public-page-intents',
          );

          return {
            ...actual,
            PUBLIC_PAGE_INTENTS: {
              ...actual.PUBLIC_PAGE_INTENTS,
              [path]: {
                ...actual.PUBLIC_PAGE_INTENTS[path],
                description,
                title,
              },
            },
          };
        });

        const page = (await import(modulePath)) as PublicPageMetadataModule;
        metadata = page.metadata;
      });
    } finally {
      jest.dontMock('@/lib/seo/public-page-intents');
    }

    if (!metadata) {
      throw new Error(`Les métadonnées de ${path} n’ont pas été chargées.`);
    }

    return { description, metadata, title };
  })();
}

describe('PUBLIC_PAGE_INTENTS', () => {
  it('keeps former acquisition routes out of the private sitemap', () => {
    const sitemapPaths = sitemap()
      .map(({ url }) => new URL(url).pathname)
      .sort();

    expect(sitemapPaths).toEqual([]);
    expect(Object.keys(PUBLIC_PAGE_INTENTS).length).toBeGreaterThan(0);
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

  it.each(standaloneMetadataModules)(
    'uses the intent matrix at runtime for the standalone %s metadata',
    async ({ modulePath, path }) => {
      const { description, metadata, title } =
        await loadStandaloneMetadataWithOverriddenIntent(modulePath, path);

      expect(metadata).toMatchObject({ description, title });
      expect(metadata.openGraph).toEqual(
        expect.objectContaining({ description }),
      );
      expect(metadata.alternates?.canonical).toBe(path);
    },
  );
});
