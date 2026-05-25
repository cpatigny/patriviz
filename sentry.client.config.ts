import * as Sentry from '@sentry/nextjs';

import { createSentryClientBeforeSend } from '@/lib/observability/sentry-scrubbing';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
const MAX_CLIENT_ERROR_EVENTS_PER_PAGE = 10;

Sentry.init({
  attachStacktrace: false,
  beforeBreadcrumb: () => null,
  beforeSend: createSentryClientBeforeSend(MAX_CLIENT_ERROR_EVENTS_PER_PAGE),
  dsn,
  enabled: Boolean(dsn),
  maxBreadcrumbs: 0,
  replaysOnErrorSampleRate: 0,
  replaysSessionSampleRate: 0,
  sendClientReports: false,
  sendDefaultPii: false,
  tracePropagationTargets: [],
  tracesSampleRate: 0,
});
