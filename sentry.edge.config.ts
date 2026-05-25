import * as Sentry from '@sentry/nextjs';

import { scrubSentryEvent } from '@/lib/observability/sentry-scrubbing';

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  attachStacktrace: false,
  beforeBreadcrumb: () => null,
  beforeSend: scrubSentryEvent,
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
