# Online withdrawal implementation plan

**Goal:** Deliver the approved secure online withdrawal flow with explicit prorata consent and durable acknowledgment.

**Spec:** ../specs/2026-09-12-online-withdrawal-design.md

**Architecture:** Dedicated withdrawal policy, repository and workflow isolate money movement from request/UI code. Persist consent and withdrawal operations; use authenticated profile ownership and Stripe evidence. Reuse current UI tokens, free quota policy and billing webhook endpoint.

## Global constraints

- French copy; explicit server authorization, CSRF and rate limits on mutations.
- Unique subscription withdrawal, immutable server dates, payment-bound idempotency, no client refund amounts.
- Missing evidence cannot justify prorata; no fresh submission outside legal deadline.
- Existing administrative refunds remain independent; new events update known refunds only.
- No secrets read or printed. No production payments, deployment or merge during implementation.

## Tasks

- [x] Core policy, consent/withdrawal persistence and migration, money workflow, adversarial and database concurrency tests.
- [x] Checkout explicit consent and binding, subscription legal archive and tests.
- [x] Withdrawal HTTP surface, billing page and accessible confirmation UI, durable receipt/email delivery and tests.
- [x] Refund webhook integration and documentation, regression tests.
- [x] Migration, unit/integration checks, typecheck/lint, independent security/code review and fixes, prepare delivery to staging.

## Execution record

- Design approved by conversation; implementation requested explicitly. Continue without another approval gate.
- Clean checkout, fetched origin/staging and created codex/online-withdrawal.
- User selected Resend. Added optional server configuration, exact persisted text delivery, durable email claims, and a bounded authenticated daily recovery cron. No real email or Stripe money movement during development.
- Review fixes include parent/refund lock ordering, open invoice manual reconciliation, external refund baseline checks, accepted recovery after customer deletion, five-year settled-evidence retention, and admin/withdrawal refund coordination under one profile lock.
- Added displayed-contract preconditions against stale request replay after resubscription. Current server subscription and ownership remain the sole authority.
- Production setup and manual reconciliation cases are documented in README and the production runbook. Task branch targets staging; no merge or production release is authorized here.
- Final validation: 397 unit/component suites, 2,852 tests; three PostgreSQL integration suites, 18 tests (including all three admin/withdrawal ordering scenarios); four Chromium E2E cases. All pass. Typecheck, full ESLint (two existing unrelated warnings), changed-file Prettier, legal archive hashes, encoding and diff whitespace checks pass.
- Production build passes with the test environment loaded and explicit local allowed hosts/cron secret. Default local production-mode validation correctly rejects missing APP_ALLOWED_HOSTS/CRON_SECRET; no production configuration was edited.
- The Windows Playwright managed-server teardown was isolated by running the same four specs against a separately started production Next server using test configuration. The temporary runner config and server were removed. No browser tests were skipped.
