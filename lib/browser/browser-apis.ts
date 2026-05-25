'use client';

/**
 * @fileoverview Narrow wrappers around browser-only APIs so React components
 * can keep browser access inside effects, callbacks, or dedicated helpers.
 */

/**
 * Returns the current browser window when the code is running in the browser.
 *
 * @returns The browser window, or null during server-side evaluation.
 */
export function getBrowserWindow() {
  return typeof window === 'undefined' ? null : window;
}

/**
 * Returns the current browser location.
 *
 * @returns The browser location, or null during server-side evaluation.
 */
export function getBrowserLocation() {
  return getBrowserWindow()?.location ?? null;
}

/**
 * Returns browser session storage when available.
 *
 * @returns Session storage, or null when no browser window exists.
 */
export function getBrowserSessionStorage() {
  return getBrowserWindow()?.sessionStorage ?? null;
}

/**
 * Replaces the current browser history entry without triggering navigation.
 *
 * @param url Relative URL to keep in the address bar.
 */
export function replaceBrowserHistoryState(url: string) {
  const browserWindow = getBrowserWindow();

  if (!browserWindow) {
    return;
  }

  browserWindow.history.replaceState(browserWindow.history.state, '', url);
}

/**
 * Navigates the current browser window to a URL.
 *
 * @param href URL to assign to the current location.
 */
export function assignBrowserLocation(href: string) {
  getBrowserWindow()?.location.assign(href);
}

/**
 * Returns a media query list from the browser when matchMedia exists.
 *
 * @param query CSS media query to evaluate.
 * @returns Matching media query list, or null when unsupported.
 */
export function getBrowserMediaQuery(query: string) {
  const browserWindow = getBrowserWindow();

  if (!browserWindow?.matchMedia) {
    return null;
  }

  return browserWindow.matchMedia(query);
}
