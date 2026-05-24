/**
 * @fileoverview Shared response headers for downloadable privacy exports.
 */

/**
 * Returns cache-control headers for JSON exports containing sensitive financial
 * data.
 *
 * @returns Headers that prevent browser, proxy, and intermediary caching.
 */
export function getPrivateDataExportCacheHeaders() {
  return {
    'Cache-Control': 'private, no-store, max-age=0',
    Expires: '0',
    Pragma: 'no-cache',
  } as const;
}
