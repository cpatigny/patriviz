import { describe, expect, it } from '@jest/globals';

import { APP_ROUTES } from '@/lib/constants/routes';

import robots, { ROBOTS_PRIVATE_PATHS } from './robots';

describe('robots', () => {
  it('allows public pages while blocking authenticated app surfaces', () => {
    expect(ROBOTS_PRIVATE_PATHS).toEqual([
      APP_ROUTES.accounts,
      APP_ROUTES.admin,
      APP_ROUTES.authError,
      APP_ROUTES.dashboard,
      APP_ROUTES.settings,
      '/api',
    ]);

    expect(robots()).toEqual({
      rules: {
        allow: '/',
        disallow: [...ROBOTS_PRIVATE_PATHS],
        userAgent: '*',
      },
      sitemap: 'https://patriviz.com/sitemap.xml',
    });
  });
});
