/**
 * @fileoverview Runtime instrumentation hooks for production error capture.
 */

import * as Sentry from '@sentry/nextjs';

/**
 * Registers Sentry only for the runtime that is starting.
 *
 * @returns A promise that resolves after the runtime-specific setup is loaded.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}

export const onRequestError = Sentry.captureRequestError;
