/**
 * @fileoverview PWA install metadata for Patriviz home-screen launches.
 */

import type { MetadataRoute } from 'next';

/**
 * Returns the static web app manifest used by browsers when Patriviz is added
 * to the home screen.
 *
 * @returns The installable app metadata and icon set.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Patriviz',
    short_name: 'Patriviz',
    description:
      'Tableau de bord patrimonial pour suivre vos comptes manuellement.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f5f7fa',
    theme_color: '#f5f7fa',
    icons: [
      {
        src: '/pwa/patriviz-icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/pwa/patriviz-icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/pwa/patriviz-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
