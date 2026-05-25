import * as Sentry from '@sentry/nextjs';

import { createSentryClientBeforeSend } from '@/lib/observability/sentry-scrubbing';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
const MAX_CLIENT_ERROR_EVENTS_PER_PAGE = 10;

Sentry.init({
  beforeBreadcrumb: () => null,
  beforeSend: createSentryClientBeforeSend(MAX_CLIENT_ERROR_EVENTS_PER_PAGE),
  dsn,
  enabled: Boolean(dsn),
  replaysOnErrorSampleRate: 0,
  replaysSessionSampleRate: 0,
  sendDefaultPii: false,
  tracesSampleRate: 0,
});
