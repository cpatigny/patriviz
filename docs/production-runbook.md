# Production Runbook

Patriviz is a financial dashboard with public entry pages and authenticated
portfolio-management features. Treat production data as sensitive: limit
access, keep backups tested, and avoid ad hoc data changes outside reviewed
migrations or repository/service code.

## Required Environment

Server runtime validation requires these variables:

- `DATABASE_URL`: production Postgres connection string.
- `AUTH_SECRET`: Auth.js secret generated with strong randomness.
- `AUTH_GOOGLE_ID`: Google OAuth client id.
- `AUTH_GOOGLE_SECRET`: Google OAuth client secret.
- `APP_ALLOWED_HOSTS`: comma-separated hostnames accepted by the app proxy, for
  example `patriviz.com,www.patriviz.com`.
- `CRON_SECRET`: bearer token required by the scheduled cleanup endpoints.
- `LEGAL_AUDIT_SECRET`: long-term stable secret used to HMAC legal acceptance
  subjects. Changing it breaks the ability to recompute existing subject
  hashes, so rotation requires a dedicated migration and support strategy.
- `REDIS_URL`: production Redis connection string used for rate limiting,
  caching, and temporary sensitive-action verification.
- `STRIPE_SECRET_KEY`: Stripe live secret key.
- `STRIPE_WEBHOOK_SECRET`: Stripe live webhook signing secret.
- `STRIPE_ESSENTIAL_PRICE_ID`: Stripe Price ID for the Essentiel plan.
- `STRIPE_PRO_PRICE_ID`: Stripe Price ID for the Pro plan.

Optional server variables:

- `AUTH_URL`: canonical production app URL when the deployment platform does
  not infer it correctly.
- `ADMIN_EMAIL`: one-time bootstrap admin email. Leave unset after the first
  owner has signed in and been persisted unless a deliberate bootstrap path is
  still needed.
- `SENTRY_DSN`: server-side Sentry DSN for essential error monitoring only.
- `NEXT_PUBLIC_SENTRY_DSN`: browser-visible Sentry DSN for essential client
  error monitoring only. It is not a secret.
- `STRIPE_FREE_FOREVER_COUPON_ID`: optional Stripe Coupon ID used only by
  owner-only admin tools that grant a permanent 100% discounted subscription.

Local-only Neon helper variables from `.env.example` are not production runtime
requirements: `NEON_API_KEY`, `NEON_PROJECT_ID`, and `BRANCH_ID`.

## Deployment Prerequisites

- Use a production Postgres database separate from local, test, and preview
  databases.
- Use a production Redis instance separate from local, test, and preview Redis
  databases.
- Configure Google OAuth redirect URIs for the exact production origin,
  including `/api/auth/callback/google`.
- Ensure the deployment platform or reverse proxy only accepts the expected
  production hostnames and normalizes forwarded host headers before requests
  reach Next.js. Auth.js v5 infers its host from request headers unless
  `AUTH_URL` is set, so self-hosted deployments must enforce host allowlisting
  at the edge. On Vercel, set `APP_ALLOWED_HOSTS` to the production custom
  domains unless the project-level domain configuration already rejects every
  unexpected host before the request reaches the app.
- Store secrets in the deployment platform secret manager, not in committed
  files or shell history.
- Run the same Node, package manager, and lockfile versions used in CI.
- Confirm `npm run typecheck`, `npm run lint`, `npm run test:run`, and
  `npm run build` pass before release.
- Complete the private GDPR vendor register in
  [`docs/gdpr-vendor-register.md`](gdpr-vendor-register.md), including provider
  regions, retention windows, DPA status, subprocessors, transfer mechanisms,
  and deletion or restore limits.

## Stripe Billing

- Configure the production Stripe webhook endpoint at
  `https://patriviz.com/api/billing/webhook`.
- If that endpoint already exists with the correct URL, edit it instead of
  recreating it. After any edit, verify that `STRIPE_WEBHOOK_SECRET` in Vercel
  still matches that endpoint's signing secret.
- Enable these webhook events: `checkout.session.completed`,
  `customer.subscription.created`, `customer.subscription.updated`,
  `customer.subscription.deleted`, `customer.deleted`,
  `invoice.payment_succeeded`, and `invoice.payment_failed`.
- Configure Stripe Customer Portal so subscription changes can switch only
  between the live Essentiel and Pro Price IDs configured in production.
- Configure Stripe Customer Portal so users can add and update payment methods
  during an admin-granted trial. Before using the admin trial flow in live mode,
  run this Stripe test-mode scenario end to end: grant a trial without a card,
  accept Patriviz subscription terms if prompted, open the Customer Portal, add a
  payment method, advance or wait for the trial end, then verify the
  subscription moves from `trialing` to `active` on the same monthly Price ID.
- When verifying an admin-granted trial in Stripe Dashboard, check the Customer,
  Subscription, `trial_end`, default payment method, and metadata:
  `profileId`, `userId`, `adminBillingOperationId`, `grantedBy`, and
  `trialDays`.
- For manual subscription grants on a Stripe customer or subscription that is
  not already linked to Patriviz, set `subscription.metadata.profileId` to the
  Patriviz profile id. Do not grant app access by matching customer email or
  name.

## Migrations

- Review Prisma migrations before deployment, especially `ALTER TABLE`,
  `DROP`, data rewrite, and constraint changes.
- Back up production before applying migrations.
- Vercel runs `npm run build && npm run db:deploy` from `vercel.json`. Prisma
  migrations are therefore applied only after the Next.js production build
  succeeds, and a migration failure prevents the deployment from completing.
- `npm run db:deploy` runs `prisma migrate deploy` against the `DATABASE_URL`
  configured for the Vercel environment performing the deployment.
- Keep Preview and staging deployments connected to a dedicated non-production
  database. A Preview deployment must never receive the production
  `DATABASE_URL`, because its successful build would migrate that database.
- Keep production migrations backward-compatible with the previously deployed
  application version. Prefer additive expand/contract migrations for column
  renames, removals, or other changes that cannot safely coexist with an older
  deployment.
- For an exceptional manual deployment, run `npm run db:deploy` against the
  intended database only after verifying the target environment.
- Do not use `prisma migrate dev` or schema push against production.
- If a migration adds constraints with `NOT VALID`, schedule validation after
  existing data has been checked or repaired.

## Backup And Restore

- Keep automated database backups enabled with retention appropriate for a
  public financial product handling sensitive account data.
- Document the production backup retention period before launch. Keep it limited
  to restoration needs, and align the public privacy policy if the configured
  period changes.
- Test restore into a non-production database before relying on backups for a
  launch.
- Document the restore target, operator, timestamp, and validation checks after
  every restore drill.
- Never restore production data into a broadly accessible preview environment.

## Rollback

- Prefer rolling back the application build before rolling back database
  schema.
- If a migration is not backward-compatible, prepare a forward-fix migration
  before launch.
- Keep the previous production build deployable until smoke tests pass on the
  new build.
- If a bad release writes incorrect financial data, stop writes first, preserve
  logs and database snapshots, then repair through reviewed scripts or
  migrations.

## Launch Smoke Tests

Run these checks after deployment:

- Confirm `/api/health/live` returns `200` and `/api/health/ready` returns
  `200` after migrations, Redis configuration, and environment configuration
  are complete.
- Open `/` signed out and confirm Google sign-in is available.
- Sign in with a Google account that provides an email address.
- Confirm `/dashboard`, `/accounts`, and `/settings` render without server
  errors.
- Create, edit, and archive a disposable portfolio account in a production test
  profile if one is available.
- Add a valuation and confirm account and dashboard totals update.
- Stage and apply a small fiscal import in a test account, then confirm fiscal
  history appears once after refresh.
- Confirm a banned account cannot sign in.
- Confirm response headers include the production CSP and security headers.

## Observability And Health Checks

Server-side errors are emitted as structured JSON logs through the observability
helpers in `lib/observability`. If `SENTRY_DSN` or `NEXT_PUBLIC_SENTRY_DSN` is
configured, essential server and browser error events are also sent to Sentry
after application-side scrubbing. The log and Sentry contracts are intentionally
privacy-safe: event names, route patterns, operation names, error types, and
short error message hashes are acceptable; raw request bodies, imported CSV
rows, emails, account labels, transaction descriptions, OAuth/session tokens,
authorization headers, cookies, query strings, and exact financial values are
not.

Sentry events are scrubbed more aggressively than structured logs: request
metadata, user context, breadcrumbs, tags, contexts, extras, transaction names,
fingerprints, server names, and raw exception messages are removed before send.
Keep Sentry project settings aligned with this posture by enabling IP address
storage prevention and disabling Session Replay, profiling, product analytics,
and user feedback collection unless a separate privacy review approves them.

Health probes are available for deployment platforms and external monitors:

- `/api/health/live`: process liveness only. It should stay cheap and should
  not touch the database or external services.
- `/api/health/ready`: readiness for traffic. It validates server runtime
  configuration, confirms the database responds to a minimal query, and checks
  Redis connectivity. A failed check returns `503`.

Configure the deployment platform or uptime monitor to alert on:

- `/api/health/ready` returning non-`200` after deployment;
- repeated structured `error` logs for dashboard, account, auth, import, or
  health events;
- elevated 5xx rates, failed migrations, or database connection failures;
- Redis connection failures, because production rate limiting fails closed for
  protected traffic when Redis is unavailable;
- unusual bursts of denied sign-in attempts.

Configure production log and Sentry retention to the minimum useful period for
incident diagnosis, with a target maximum of 30 days unless a legal obligation
or active security incident requires longer retention.

No analytics, advertising trackers, heatmaps, or session replay are enabled.
Do not add them without updating the privacy notice and reassessing whether
consent management is required. Essential error monitoring is acceptable only
when it avoids session replay, analytics-like tracing, user profiling, cookies,
authorization headers, exact financial values, and unnecessary personal data.

## Scheduled Maintenance

Vercel Cron invokes the maintenance routes declared in `vercel.json`. Each route
must require `Authorization: Bearer <CRON_SECRET>` and remain rate limited. The
current scheduled jobs are:

- `/api/cron/portfolio-import-cleanup`: removes expired staged CSV import
  batches according to import status retention windows.
- `/api/cron/session-cleanup`: removes only Auth.js `Session` rows whose
  `expires` timestamp is strictly earlier than the cleanup clock.
- `/api/cron/legal-acceptance-purge`: removes expired pseudonymized legal
  acceptance proof rows in a bounded batch after their retention window.

## Privacy Operations

The current privacy posture is documented in
[`docs/privacy-notice.md`](privacy-notice.md). Keep it aligned with production
behavior, especially before adding any third-party logging, analytics, session
replay, email, or notification provider.

Use [`docs/privacy-operations.md`](privacy-operations.md) as the internal
operator checklist for export requests, profile deletion or anonymization,
backup restores, support redaction, and privacy-sensitive incident exceptions.
Keep the self-service settings export and admin privacy export covered by that
process before broader production use.

Use [`docs/gdpr-vendor-register.md`](gdpr-vendor-register.md) as the internal
vendor evidence register. Keep exact provider regions, retention settings, DPA
evidence, subprocessor subscriptions, and transfer mechanisms there instead of
adding unnecessary operational detail to the public privacy notice.

## Production Diagnostics Scripts

Performance smoke and EXPLAIN scripts can print email addresses and stable
profile or account identifiers because they target one operator-selected test
profile. Use them only from controlled operator environments, preferably with a
dedicated production test account or preview data. Do not paste their raw output
into public issues, support threads, or shared logs without redaction.
