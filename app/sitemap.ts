/** @fileoverview Private application: no pages are submitted for indexing. */

import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [];
}
