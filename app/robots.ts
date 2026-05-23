import type { MetadataRoute } from 'next';

import { APP_ROUTES } from '@/lib/constants/routes';

export const ROBOTS_PRIVATE_PATHS = [
  APP_ROUTES.accounts,
  APP_ROUTES.admin,
  APP_ROUTES.authError,
  APP_ROUTES.dashboard,
  APP_ROUTES.settings,
  '/api',
] as const;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [...ROBOTS_PRIVATE_PATHS],
    },
    sitemap: 'https://patriviz.com/sitemap.xml',
  };
}
