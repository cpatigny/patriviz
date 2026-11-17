import type { MetadataRoute } from 'next';

/** Prevents indexing of the invitation-only application. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', disallow: '/' },
  };
}
