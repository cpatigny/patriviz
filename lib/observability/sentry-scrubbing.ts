/**
 * @fileoverview Privacy filters for essential Sentry error monitoring.
 */

import type { Event } from '@sentry/nextjs';

const SENSITIVE_FIELD_PATTERN =
  /authorization|balance|cookie|csrf|description|dsn|email|fee|financial|iban|label|name|password|portfolio|price|quantity|secret|session|tax|token|transaction|valuation|value/i;

const REDACTED_VALUE = '[Redacted]';
const APPLICATION_STACK_FRAME_PATTERNS = [
  '/_next/static/',
  'app-pages-browser',
  'webpack-internal:///',
] as const;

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

  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.env;
    delete event.request.headers;
    delete event.request.query_string;
  }

  if (event.contexts) {
    event.contexts = scrubUnknown(event.contexts) as NonNullable<
      Event['contexts']
    >;
  }

  if (event.extra) {
    event.extra = scrubUnknown(event.extra) as NonNullable<Event['extra']>;
  }

  if (event.tags) {
    event.tags = scrubUnknown(event.tags) as NonNullable<Event['tags']>;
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

function scrubUnknown(value: unknown): unknown {
  if (!value || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(scrubUnknown);
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, nested]) => [
      key,
      SENSITIVE_FIELD_PATTERN.test(key) ? REDACTED_VALUE : scrubUnknown(nested),
    ]),
  );
}

function getSentryExceptionFrames(event: Event) {
  return (
    event.exception?.values?.flatMap(
      (exception) => exception.stacktrace?.frames ?? [],
    ) ?? []
  );
}
