/**
 * @fileoverview Privacy filters for essential Sentry error monitoring.
 */

import type { Event } from '@sentry/nextjs';

const APPLICATION_STACK_FRAME_PATTERNS = [
  '/_next/static/',
  'app-pages-browser',
  'webpack-internal:///',
] as const;
const REDACTED_EXCEPTION_VALUE = 'Application error';

/**
 * Removes personal, authentication, and financial fields before an error event
 * can leave the application process.
 *
 * @param event Sentry event assembled by the SDK.
 * @returns The same event with sensitive fields removed or redacted.
 */
export function scrubSentryEvent<TEvent extends Event>(event: TEvent): TEvent {
  delete event.user;
  delete event.breadcrumbs;
  delete event.contexts;
  delete event.extra;
  delete event.fingerprint;
  delete event.message;
  delete event.request;
  delete event.server_name;
  delete event.tags;
  delete event.transaction;

  for (const exception of event.exception?.values ?? []) {
    exception.value = REDACTED_EXCEPTION_VALUE;
  }

  return event;
}

/**
 * Returns whether a browser-side error event appears to come from Patriviz app
 * code rather than DevTools, extensions, or manually generated console errors.
 *
 * @param event Sentry event assembled by the browser SDK.
 * @returns True when at least one exception frame is marked as in-app or points
 * to a Next.js application bundle.
 */
export function isSentryClientAppError(event: Event) {
  return getSentryExceptionFrames(event).some((frame) => {
    if (frame.in_app) {
      return true;
    }

    const filename = frame.filename ?? '';

    return APPLICATION_STACK_FRAME_PATTERNS.some((pattern) =>
      filename.includes(pattern),
    );
  });
}

/**
 * Creates a beforeSend filter for browser-side Sentry events.
 *
 * @param maxEventsPerPage Maximum number of browser errors to send from one
 * page lifetime.
 * @returns A privacy scrubber that drops non-app and over-quota browser events.
 */
export function createSentryClientBeforeSend(maxEventsPerPage: number) {
  let sentEventCount = 0;

  return function beforeSendClientEvent<TEvent extends Event>(event: TEvent) {
    if (!isSentryClientAppError(event) || sentEventCount >= maxEventsPerPage) {
      return null;
    }

    sentEventCount += 1;

    return scrubSentryEvent(event);
  };
}

function getSentryExceptionFrames(event: Event) {
  return (
    event.exception?.values?.flatMap(
      (exception) => exception.stacktrace?.frames ?? [],
    ) ?? []
  );
}
