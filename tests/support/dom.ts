/**
 * @fileoverview Shared DOM helpers for Jest component tests.
 */

import { jest } from '@jest/globals';

/** Install a fresh non-matching media query mock for responsive components. */
export function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: jest.fn((query: string) => ({
      addEventListener: jest.fn(),
      addListener: jest.fn(),
      dispatchEvent: jest.fn(),
      matches: false,
      media: query,
      onchange: null,
      removeEventListener: jest.fn(),
      removeListener: jest.fn(),
    })),
  });
}

/**
 * Installs a minimal ResizeObserver test double for chart components rendered
 * in jsdom.
 */
export function mockResizeObserver() {
  class TestResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  global.ResizeObserver = TestResizeObserver;
}

/**
 * Finds duplicate element ids in a rendered test container.
 *
 * @param container - Rendered DOM subtree to inspect.
 * @returns Duplicate id values in their repeated occurrence order.
 */
export function getDuplicateElementIds(container: HTMLElement) {
  const ids = Array.from(container.querySelectorAll<HTMLElement>('[id]')).map(
    (element) => element.id,
  );

  return ids.filter((id, index) => ids.indexOf(id) !== index);
}
