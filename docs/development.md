# Patriviz development and operations

[Project overview](../README.md)

## Engineering references

- [Project instructions](../AGENTS.md)
- [Portfolio domain policies](../docs/portfolio-domain-policies.md)
- [Financial invariants and regression examples](../docs/engineering/financial-invariants.md)

## Repository publication checklist

Changing repository visibility is a separate owner decision. Keep the application
invitation-only and preserve the original legal archives and acceptance hashes.

- Review Git history, PRs, attachments, Actions logs and artifacts for private
  material. Removing a file in a later commit leaves its earlier versions visible.
  Confirm acceptance of the historical business contact details before publishing.
- In Vercel, verify [Git Fork Protection](https://vercel.com/docs/project-configuration/security-settings)
  is enabled before opening the repository. Never authorize a fork preview until
  its build and install scripts have been reviewed. Preview must have isolated
  credentials and a non-production database because `vercel.json` runs migrations
  during the build. Keep production tied to `main`.
- In GitHub Actions settings, require approval for all outside contributors
  when available. Keep tokens read-only and credentials out of fork runs.
  Check existing workflows before enforcing repository-wide action restrictions.
  When upgrading an action, verify its upstream release and update its full
  commit SHA and version comment together.
- When the plan allows, require PRs for `main`, prevent force pushes and deletion,
  and require the CI checks. Confirm both full and documentation-only PRs can
  satisfy the rules before enforcing them. Never require a push-only job on a PR.

## Local setup

### Dependency security

Install the locked dependencies with `npm ci`. The npm overrides include patched
`glob` and `minimatch` versions for tooling whose declared ranges still select
vulnerable releases. `deepmerge` uses a small local security patch because no
fixed upstream release is available; see [its provenance and removal guidance](../vendor/deepmerge/README.md).
Keep `vendor/deepmerge` in the checkout when installing or building.
The same local-patch approach is used for `picomatch` until an upstream fix for
[GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
is released; see [its provenance and tests](../vendor/picomatch/PATRIVIZ-PATCH.md).
Keep `vendor/picomatch` in the checkout when installing or building.

Run `npm audit` for all dependencies and `npm audit --omit=dev --audit-level=high`
for the production gate used by CI. Local dependency patches also require their
regression tests, since npm audit does not inspect local package contents.

### Database

The default development database is a local Docker Postgres instance on
`localhost:5432`. This avoids consuming hosted database bandwidth during normal
development.

1. Copy the example environment file:

```bash
cp .env.example .env
```

2. Fill in these values in `.env`:

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/patriviz_dev?schema=public
REDIS_URL=redis://127.0.0.1:6379
AUTH_SECRET=...
AUTH_GOOGLE_ID=...
AUTH_GOOGLE_SECRET=...
ADMIN_EMAIL=your-google-account@example.com
APP_ALLOWED_HOSTS=localhost:3000,127.0.0.1:3000
CRON_SECRET=...
LEGAL_AUDIT_SECRET=...
```

The private app does not load PostHog or collect product analytics. Historical
Google Ads configuration stays disabled and should not be set for this mode.

Start the local database and Redis:

```bash
docker compose up -d db redis
# or, if your Docker install uses the legacy Compose command:
docker-compose up -d db redis
```

Redis backs production rate limiting, short-lived step-up authentication
readiness for sensitive actions, and short-lived authenticated portfolio read caches
for dashboard aggregates and account chart data. In production, protected app
traffic fails closed when `REDIS_URL` is missing or Redis is unavailable. In
development and test, the limiter fails open when Redis is absent so local UI
work is not blocked; integration and E2E checks use the dedicated test Redis
service.

Rate-limit, step-up-auth, and cache keys include the deployment environment and
a hash of the actor or cache identifier. Patriviz relies on the platform proxy
to sanitize forwarded client IP headers before they reach Next.js.

Neon Local is still available when you need to test against a persistent Neon
branch. It runs on `localhost:5434` so it does not conflict with the default
local Postgres service:

```bash
docker compose up -d neon-local
```

For Neon Local, set `NEON_API_KEY`, `NEON_PROJECT_ID`, `BRANCH_ID`, and switch
`DATABASE_URL` to:

```bash
DATABASE_URL=postgres://neon:npg@localhost:5434/neondb?sslmode=require
```

Replace `neondb` if your Neon database uses a different database name.

### Prisma

Prisma ORM uses the same Postgres database URL:

```bash
npx prisma generate
npx prisma migrate dev
npx prisma studio
```

### Authentication

Auth.js / NextAuth is configured with Prisma and a Google provider.

Auth routes are exposed at `/api/auth/*`, the public entry page is `/`, and the
protected application starts at `/dashboard`.

Google sign-in requires an invitation managed by the configured owner. Set
`ADMIN_EMAIL` before deploying: this address is always allowed, even when the
invitation table is empty, and is the only account that can edit invitations.
All invited accounts receive the former Pro limits without a subscription.
Only `/`, `/terms`, `/privacy-policy`, and the read-only fictional `/demo`
portfolio are public. `/demo/comptes` and its six account details use static
fictional data. The landing page links to the read-only dashboard. All
other former public pages require an authenticated invited account. Checkout and Customer Portal return
HTTP 410 in private mode; the Stripe code and historical records remain for
past operations.
All routes send `X-Robots-Tag: noindex, nofollow`, the HTML layout declares
`noindex`, and the sitemap is empty. `robots.txt` allows crawling so search
engines can read the noindex directive and remove previously indexed URLs.
The current contact address is `clementpatigny.pro@gmail.com`; older legal
archives retain their historical contact details for acceptance proofs.
Access can still be blocked by setting a persisted user status to `BANNED`.

At sign-in the configured `ADMIN_EMAIL` receives the OWNER role even if a historical
owner exists. The Google subject must match the linked account and its verified
email must match the invited address. Sensitive actions and export grants are
bound to the freshly verified session. Active sessions may need a fresh step-up
after this release. Bans and account deletion do not call Stripe in private mode.

Saved calculator scenarios are separated by an opaque account namespace in
browser storage. Old unscoped entries are not assigned to a new owner or deleted.
They can be removed via browser site settings. Browser storage is not encrypted.

### Portfolio integrity and upgrades

Apply the additive import identity migration before serving the new code.
New broker transaction IDs are unique per account. Existing rows retain null
IDs and use business-key checks. A file with conflicting values for one support
and date requires resolution. Back up PostgreSQL before deploying a migration.

A sale ends the old holding's contribution without rewriting manual marks.
Analytics version 7 rejects older or invalid summaries and uses the source
history fallback until the next successful rebuild. Tax dates can invalidate a
summary without a new trade. Compare a sold position, a replacement and cash
against the source account after rollout. Do not edit historical valuations to
work around old totals.

Export format v2 uses a consistent snapshot, deterministic ordering, term
deposit contracts, corporate actions, transaction links and intraday ordering.
It is not a database backup. Deletion now clears derived financial data as well.
To assess older tombstones without retrieving user information, run this
read-only count against a restored copy before any separately approved cleanup.

```sql
SELECT count(*) FROM "Profile" p
WHERE p."deletedAt" IS NOT NULL AND (
  EXISTS (SELECT 1 FROM "PortfolioProfileAnalyticsAggregate" a WHERE a."profileId" = p.id)
  OR EXISTS (SELECT 1 FROM "PortfolioProfileTimelineAggregate" t WHERE t."profileId" = p.id)
);
```

Administrators can review user access from `/admin/accounts`. That screen is
restricted to persisted admin or owner users.

### Historical Stripe Billing

The private app does not use Stripe. Leave
`PATRIVIZ_LEGACY_BILLING_ENABLED` unset or set it to `false` in production.
Checkout, Customer Portal, the Stripe webhook, withdrawal declarations and
receipts, and the withdrawal recovery endpoint then return 410 without calling
Stripe. The recovery cron is not scheduled. The code below is retained only for
a future reviewed reactivation; its configuration is not required for the
current private deployment.

Historically, paid subscriptions used Stripe Checkout for first purchase and
Stripe Customer Portal for upgrades, downgrades, cancellations, and
payment-method updates. A future reactivation requires these server-side
values:

```bash
STRIPE_SECRET_KEY=...
STRIPE_WEBHOOK_SECRET=...
STRIPE_ESSENTIAL_PRICE_ID=...
STRIPE_ESSENTIAL_ANNUAL_PRICE_ID=...
STRIPE_PRO_PRICE_ID=...
STRIPE_PRO_ANNUAL_PRICE_ID=...
STRIPE_FREE_FOREVER_COUPON_ID=...
```

Withdrawal receipt emails use Resend. Configure `RESEND_API_KEY` and
`WITHDRAWAL_EMAIL_FROM` as a sender address on a domain verified in Resend.
These values are optional for local startup, but a future production withdrawal
cannot email its receipt until both are present. The declaration and its downloadable
receipt remain stored, and the email attempt is recorded for retry. Do not use
a personal or unverified sender address. See the production runbook for setup.

New withdrawal acknowledgments include a responsive Patriviz HTML email and
the original plain-text receipt. Both are persisted at acceptance and reused
unchanged on retries. Apply the receipt HTML migration before deploying this
code; existing receipts remain plain text so their Resend idempotency payloads
do not change. No tracking pixels or remote assets are used in the template.

Billing settings retain access to withdrawal when Stripe verification is
temporarily unavailable. The withdrawal page includes a private, paginated
history so earlier receipts remain accessible after another subscription.
An owned receipt can be opened with `/settings/billing/withdrawal?id=...`
without contacting Stripe. Its payment and email states refresh automatically
while pending (at most twenty checks, fifteen seconds apart, in a visible tab),
and the user can refresh the status manually afterward.

Administrators can follow withdrawal history at `/admin/withdrawals`, with
search, processing-status and attention filters, plus cursor pagination. Each
user detail page also shows its five latest declarations and links to the full
history scoped to both user and profile. These views are read-only: planned
refunds and Stripe-confirmed refunds are displayed separately, by currency,
alongside the receipt-email state. Historical receipts remain visible after
account deletion; no account link is rendered for a deleted identity. Admin
access is checked before loading any declaration metadata, and these views do
not fetch receipt HTML, declaration text, provider secrets or claim tokens.

The local plan model is `FREE`, `ESSENTIAL`, and `PRO`. Checkout accepts a
plan enum, billing interval and explicit immediate-service consent from the
browser; Stripe Price IDs are mapped on the server from the allowlist above.
The exact versioned prorata notice is persisted before Stripe Checkout opens.
The Checkout `success_url` is feedback only
and never grants paid access. Local rights are synchronized only from Stripe
webhooks.

`STRIPE_FREE_FOREVER_COUPON_ID` is optional and used only by owner-only admin
tools to grant a permanent 100% discounted subscription to a known Patriviz
user. It must be a Stripe Coupon ID, not a public promotion code.

Checkout records legal acceptance evidence before opening Stripe when the
current Conditions d'utilisation or Politique de confidentialite versions have
not already been accepted. Set `LEGAL_AUDIT_SECRET` to a long-term stable
secret. It is used to HMAC user identifiers in acceptance proofs; changing it
breaks the ability to recompute existing subject hashes, so rotation requires a
dedicated strategy.

Configure Stripe Customer Portal in the Stripe dashboard so subscription
updates can switch only between `STRIPE_ESSENTIAL_PRICE_ID` and
`STRIPE_ESSENTIAL_ANNUAL_PRICE_ID`, `STRIPE_PRO_PRICE_ID`, and
`STRIPE_PRO_ANNUAL_PRICE_ID`. Point the webhook endpoint to
`/api/billing/webhook` and send these events:

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `customer.deleted`
- `invoice.payment_succeeded`
- `invoice.payment_failed`
- `refund.created`
- `refund.updated`
- `refund.failed`

Do not recreate the production webhook endpoint when the URL is already
correct. Edit the existing Stripe endpoint, add any missing supported events,
and verify that `STRIPE_WEBHOOK_SECRET` in the deployment platform still
matches that endpoint's signing secret.

The withdrawal refund workflow uses the three `refund.*` events above to
reconcile only known refund operations. `charge.refunded` is not required for
this implementation. When using `stripe listen` locally, it forwards all
events by default unless you pass an `--events` filter; include these refund
events if you set that filter.

Manual Stripe subscription grants are supported only for customers or
subscriptions already linked to Patriviz, or for new subscriptions that include
`subscription.metadata.profileId`. Never grant access by matching a Stripe
customer email or name manually.

The historical V1 plan quotas are shown below. Private accounts currently use
the former Pro limits as technical safety caps:

| Plan      | Portfolios | Positions | Transactions | Valuations | Manual fiscal rows | Portfolio CSV imports | Fiscal CSV imports |
| --------- | ---------- | --------- | ------------ | ---------- | ------------------ | --------------------- | ------------------ |
| Free      | 1          | 10        | 50           | 10         | 100                | No                    | No                 |
| Essentiel | 5          | 500       | 5,000        | 10,000     | 1,000              | Yes                   | Yes                |
| Pro       | 100        | 5,000     | 50,000       | 100,000    | 5,000              | Yes                   | Yes                |

Personal data exports, legal pages, tax settings, and support access remain
available without a commercial quota. CSV imports also have technical anti-abuse
limits that are separate from commercial plan quotas. Portfolio imports are
limited to 256 KiB and 2,000 data rows per CSV, while fiscal imports are limited
to 256 KiB and 300 data rows per CSV. Paid-plan volume ceilings are high
technical safety caps that protect service availability and database growth.

### Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Vercel cron maintenance

Vercel Cron calls maintenance endpoints once per day from `vercel.json`.
Endpoints require `Authorization: Bearer <CRON_SECRET>`, are rate limited, and
are intentionally implemented as `GET` routes because Vercel Cron only invokes
GET handlers.

`GET /api/cron/portfolio-import-cleanup` removes expired staged CSV import
batches in a bounded run:

- `STAGED` older than 24 hours
- `REJECTED` older than 7 days
- `FAILED` older than 30 days
- `APPLIED` older than 30 days

`GET /api/cron/session-cleanup` removes only Auth.js database sessions whose
`expires` timestamp is strictly earlier than the cleanup clock.

`GET /api/cron/legal-acceptance-purge` removes expired pseudonymized legal
acceptance proof rows after their retention window. The purge is bounded by a
fixed batch size so a single cron invocation never performs an uncontrolled
mass delete. It also removes settled withdrawal and express-service consent
evidence older than five years in a separate bounded batch; unresolved
withdrawals and their referenced consent remain available for review.

The historical `GET /api/cron/billing-withdrawals` route is retained but is not
scheduled and returns 410 while legacy billing is disabled. If billing is
reactivated, it can resume persisted, previously accepted withdrawals (at most
five) and undelivered receipts (at most twenty). It requires `CRON_SECRET` and
cannot create a withdrawal.

Set `CRON_SECRET` in Vercel production environment variables. Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Vercel sends that secret as `Authorization: Bearer <CRON_SECRET>`. To test the
endpoints manually against a deployment:

```bash
curl -i -H "Authorization: Bearer $CRON_SECRET" https://patriviz.com/api/cron/portfolio-import-cleanup
curl -i -H "Authorization: Bearer $CRON_SECRET" https://patriviz.com/api/cron/session-cleanup
curl -i -H "Authorization: Bearer $CRON_SECRET" https://patriviz.com/api/cron/legal-acceptance-purge
```

### Local demo data

The public `/demo` reads static fixtures. These commands are only for exercising the authenticated application.

Development utilities only accept the loopback database `patriviz_dev`. Select one
profile explicitly. Both cleanup commands preview row counts in a rolled-back
transaction unless you append `--confirm`. Tests require a separate local
`patriviz_test` database and a dedicated local Redis instance on port 6380.
Set `PATRIVIZ_TEST_REDIS_PORT` together with `REDIS_URL` for another isolated port.

For local UI testing, you can seed deterministic demo accounts into an existing
signed-in profile. Pass the email used to sign in, or a profile id:

```bash
npm run demo:seed -- --email=you@example.com
```

This recreates `[Démo]` accounts for a realistic screenshot-ready portfolio:
PEA, assurance-vie, CTO, regulated savings, PER, crypto, and a compte à terme
with coherent positions, operations, fiscal history, contract details, and
recent monthly valuations.

To add enough accounts to test the 6+ account chart selector on the dashboard,
run:

```bash
npm run demo:seed:extra -- --email=you@example.com
```

The extra script recreates only `[Démo+]` accounts. The base script recreates
both `[Démo]` and `[Démo+]` data so you can return to a clean base scenario.

To reset portfolio data before testing, use:

```bash
npm run dev:clean-portfolio -- --email=you@example.com
```

This deletes only portfolio accounts, positions, operations, and valuation
snapshots for the selected profile. Auth and profile data are kept.

To reset an existing signed-in user back to the first-run onboarding state, use:

```bash
npm run dev:reset-onboarding -- --email=you@example.com
```

This preserves auth users, sessions, and profile identity, but clears portfolio
data, fiscal import batches, fiscal lots, and profile tax settings so the next
dashboard visit shows onboarding again.

To seed fake auth users for testing `/admin/accounts` pagination, use:

```bash
npm run dev:seed-admin-users -- --count=80 --replace
```

This creates deterministic `pagination-user-001@example.test` style users with
matching profiles and no sessions or portfolio data. The script assigns mixed
user statuses so the admin table can exercise filtering and pagination states.

To seed a large local profile for production-readiness smoke checks, use:

```bash
npm run perf:seed-heavy -- --email=you@example.com --replace
```

This creates deterministic `[Perf]` accounts with 10 years of history, 20
accounts, 300 positions, 50k transactions, 20k valuation snapshots, fiscal
imports, and tax lots. Use `--dry-run` to print the planned row counts without
writing data.

To measure authenticated page responses against that heavy profile, run the app
in production mode and then execute:

```bash
npm run build
npm run start
npm run perf:smoke-heavy -- --email=you@example.com --base-url=http://127.0.0.1:3000
```

The smoke script creates a temporary Auth.js database session for the selected
user, requests the dashboard, accounts page, and several heavy account detail
pages, then prints status, median/min/max response time, and HTML size. Use
`--runs=5`, `--accounts=5`, `--warn-ms=3000`, or `--warn-kib=300` to tune the
check locally or on a Vercel preview deployment.

These performance scripts are operator diagnostics. They can print the selected
email address and stable profile/account identifiers, so run them only from
controlled environments and redact raw output before sharing it outside the
project operators.

For staging or CI-style gates, use the strict wrapper so performance warnings
fail the command:

```bash
npm run perf:smoke-heavy:strict -- --email=you@example.com --base-url=https://your-preview.vercel.app --runs=3 --warn-ms=2500 --warn-kib=300
```

Interpret the smoke output as follows:

- `median`, `min`, and `max` measure authenticated server response time for the
  requested route, including server rendering and HTML transfer.
- `last_html` is the response size for the latest sample. Large values usually
  mean the route is serializing too much data into the initial payload.
- `WARN` means the route crossed either the duration threshold or the HTML-size
  threshold. It is a launch-readiness signal, not a failing test by default.

To inspect database plans for the same profile, use:

```bash
npm run perf:explain-heavy -- --email=you@example.com
```

This runs `EXPLAIN ANALYZE` for representative dashboard and account-detail
queries: active accounts, transaction aggregates, latest valuations, paginated
operations/valuations, and fiscal import history. Treat warnings as prompts to
inspect query plans and indexes, not as strict benchmarks. If EXPLAIN is fast
but the smoke route is slow, the bottleneck is application calculation,
rendering, or payload size rather than raw SQL.

To inspect the largest files emitted by the last Next.js build, run:

```bash
npm run perf:inspect-build -- --limit=20 --warn-kib=250
```

This reads `.next` locally and reports the largest client static files and
server app route artifacts. It is intentionally lightweight: use it to spot
obvious bundle or route-output growth before reaching for a full analyzer.

## Portfolio Domain Policies

Portfolio mutation boundaries, ledger invariants, type mutability rules, and
shared presentation sources of truth are documented in
[`docs/portfolio-domain-policies.md`](../docs/portfolio-domain-policies.md).

Account-scoped CSV import templates, staging rules, duplicate protection, and
logging constraints are documented in
[`docs/portfolio-csv-imports.md`](../docs/portfolio-csv-imports.md).

Persisted portfolio analytics aggregates, timeline materialization, rebuild
rules, and fallback expectations are documented in
[`docs/portfolio-analytics-aggregates.md`](../docs/portfolio-analytics-aggregates.md).

## Production Runbook

Production environment variables, migration steps, backup expectations,
rollback guidance, and launch smoke tests are documented in
[`docs/production-runbook.md`](../docs/production-runbook.md).

## Privacy Notice

Production data handling, observability boundaries, health checks, and the
current no-product-analytics/no-session-replay posture are documented in
[`docs/privacy-notice.md`](../docs/privacy-notice.md).

Historical acquisition and conversion checks are documented in
[`docs/user-journey-qa.md`](../docs/user-journey-qa.md).

## Testing

### Unit tests

```bash
npm run test:run
```

### Git hooks

The pre-commit hook runs fast local checks: `lint-staged`,
`npm run check:encoding`, and `npm run typecheck`.

The pre-push hook stays intentionally short and repeats the non-mutating local
guards: `npm run check:encoding` and `npm run typecheck`.

Open English PRs against main. CI cancels superseded PR runs. Direct pushes and
manual runs get full validation. For a merge commit, the push workflow checks
the prior base, PR head, successful CI run and tested tree stamp (seven days).
Missing or inconsistent evidence runs the full suite. Jest includes the fiscal
tests, freshness is checked separately, and Playwright builds the app once.

PRs limited to `AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, `PRODUCT.md` and Markdown
under `docs/engineering/` run Markdown formatting, encoding and CI policy tests
in the existing verification job. They skip application checks and Playwright.
The [scope check](../scripts/ci-docs-only.cjs) compares the tested merge tree to
its expected first parent, including deleted paths. Only PRs targeting main
can use this path. CI reads the classifier from the exact base commit into
runner temporary storage. Changes under `.github/`, `scripts/` or `tests/`
independently require full CI. Missing or failing classifiers (including the
first PR introducing the classifier) also require full CI. Mixed changes, the README,
legal archives, fiscal guides and uncertain diffs keep full coverage. The same
verified-tree rule applies after merge. Keep the allowlist limited to files
that application code and domain tests do not consume.

Run the full non-E2E Jest suite locally before pushing:

```bash
npm run test:run
```

### Fiscal rule checks

```bash
npm run check:tax-rules
```

### Fiscal feature checks

```bash
npm run check:fiscal
npm run test:e2e:fiscal
```

### Integration tests

Database-backed integration tests use the dedicated test database from
`.env.test`:

```bash
cp .env.test.example .env.test
npm run db:test:up
npm run db:test:migrate
npm run test:integration
```

### End-to-end tests

Playwright uses the same `.env.test` database setup:

```bash
cp .env.test.example .env.test
npm run db:test:up
npm run db:test:migrate
npm run test:e2e
```

`playwright.config.ts` loads `.env.test` through Next's `@next/env` loader, and
`prisma.test.config.ts` uses the same file for test migrations so browser tests
and DB-backed test setup stay aligned.
