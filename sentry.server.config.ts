import * as Sentry from '@sentry/nextjs';

import { scrubSentryEvent } from '@/lib/observability/sentry-scrubbing';

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  beforeBreadcrumb: () => null,
  beforeSend: scrubSentryEvent,
  dsn,
  enabled: Boolean(dsn),
  replaysOnErrorSampleRate: 0,
  replaysSessionSampleRate: 0,
  sendDefaultPii: false,
  tracesSampleRate: 0,
});
