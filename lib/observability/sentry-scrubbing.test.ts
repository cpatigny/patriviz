import type { Event } from '@sentry/nextjs';

import {
  createSentryClientBeforeSend,
  isSentryClientAppError,
  scrubSentryEvent,
} from './sentry-scrubbing';

describe('sentry event scrubbing', () => {
  it('removes request, user, and breadcrumb data that can identify users', () => {
    const event = scrubSentryEvent({
      breadcrumbs: [{ category: 'console', message: 'user@example.test' }],
      request: {
        cookies: { session: 'secret-session' },
        data: { amount: 123 },
        headers: {
          authorization: 'Bearer secret',
          cookie: 'session=secret-session',
        },
        query_string: 'token=secret',
        url: 'https://patriviz.com/dashboard',
      },
      user: { email: 'user@example.test', id: 'user-id' },
    } satisfies Event);

    expect(event.user).toBeUndefined();
    expect(event.breadcrumbs).toBeUndefined();
    expect(event.request).toEqual({
      url: 'https://patriviz.com/dashboard',
    });
  });

  it('redacts financial and personal fields in metadata', () => {
    const event = scrubSentryEvent({
      contexts: {
        portfolio: {
          accountLabel: 'PEA',
          marketValue: 12345,
          safeFlag: true,
        },
      },
      extra: {
        nested: {
          transactionDescription: 'Salary',
          unrelatedCount: 3,
        },
      },
      tags: {
        route: '/dashboard',
        userEmail: 'user@example.test',
      },
    } satisfies Event);

    expect(event.contexts).toEqual({
      portfolio: '[Redacted]',
    });
    expect(event.extra).toEqual({
      nested: {
        transactionDescription: '[Redacted]',
        unrelatedCount: 3,
      },
    });
    expect(event.tags).toEqual({
      route: '/dashboard',
      userEmail: '[Redacted]',
    });
  });

  it('keeps browser events with application stack frames', () => {
    expect(
      isSentryClientAppError(
        createBrowserExceptionEvent('/_next/static/chunks/app-dashboard.js'),
      ),
    ).toBe(true);

    expect(
      isSentryClientAppError(
        createBrowserExceptionEvent(
          'webpack-internal:///(app-pages-browser)/./app/dashboard/page.tsx',
        ),
      ),
    ).toBe(true);
  });

  it('drops browser events without application stack frames', () => {
    expect(isSentryClientAppError(createBrowserExceptionEvent('VM123'))).toBe(
      false,
    );
    expect(
      isSentryClientAppError(
        createBrowserExceptionEvent(
          'chrome-extension://extension-id/content.js',
        ),
      ),
    ).toBe(false);
  });

  it('limits browser events per page lifetime', () => {
    const beforeSend = createSentryClientBeforeSend(2);
    const appEvent = createBrowserExceptionEvent(
      '/_next/static/chunks/app-dashboard.js',
    );

    expect(beforeSend({ ...appEvent })).toEqual(expect.any(Object));
    expect(beforeSend({ ...appEvent })).toEqual(expect.any(Object));
    expect(beforeSend({ ...appEvent })).toBeNull();
  });
});

function createBrowserExceptionEvent(filename: string): Event {
  return {
    exception: {
      values: [
        {
          stacktrace: {
            frames: [
              {
                filename,
              },
            ],
          },
          type: 'Error',
          value: 'Browser error',
        },
      ],
    },
  };
}
