import type { MetadataRoute } from 'next';

/** Lets crawlers read the site-wide noindex directive without listing pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
  };
}
