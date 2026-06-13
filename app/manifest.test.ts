import { describe, expect, it } from '@jest/globals';

import manifest from './manifest';

describe('manifest', () => {
  it('describes Patriviz as a standalone installable app', () => {
    expect(manifest()).toEqual({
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
    });
  });
});
