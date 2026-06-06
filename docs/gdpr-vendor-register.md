# GDPR Vendor Register

This internal register tracks Patriviz subprocessors and operational privacy
settings. It is not public legal text and must not contain secrets, credentials,
API keys, production database values, raw logs, customer exports, or financial
portfolio data.

- Owner: Patriviz operator
- Last updated: 2026-06-06
- Review cadence: before paid launch, after any provider or plan change, and at
  least annually
- Public notice link: keep `docs/privacy-notice.md` aligned with the provider
  categories and purposes, but keep exact operational evidence in this private
  register.

## Status Legend

- `Confirmed`: verified against the current Patriviz configuration and provider
  documentation.
- `Provider documented`: documented by the provider, but the Patriviz account
  setting or plan must still be confirmed.
- `TODO before production`: must be completed before opening paid production
  access.
- `Not enabled`: provider or feature is not used in production.

## Operating Rules

- Store evidence privately: provider DPA acceptance, account settings
  screenshots, project region, retention settings, and verification date.
- Subscribe to subprocessor change notices when the provider offers them.
- Re-check the public privacy policy after enabling a new provider, changing a
  region, increasing retention, enabling analytics/session replay/profiling, or
  adding an email/notification provider.
- Keep retention to the minimum useful period. Longer retention requires a legal
  reason, an incident record, or a specific operational requirement.
- Do not use log drains, analytics, heatmaps, session replay, product analytics,
  or user feedback collection without a separate privacy review.

## Provider Register

### Vercel

| Field                           | Value                                                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status                          | Provider documented; account settings still need production evidence                                                                                              |
| Role                            | Hosting, CDN, build pipeline, serverless/runtime logs, deployment platform                                                                                        |
| Data categories                 | IP address, request metadata, deployment/build metadata, server logs after Patriviz application-side scrubbing                                                    |
| Production configuration        | Pro plan. Production domain allowlisting must be configured through Vercel project domains and `APP_ALLOWED_HOSTS`.                                               |
| Hosting and processing location | Distributed Vercel infrastructure. Vercel documents primary processing in the United States and possible processing wherever Vercel or its subprocessors operate. |
| Runtime log retention           | Pro plan runtime logs: 1 day. Pro with Observability Plus: 30 days. Patriviz target: Pro without Observability Plus unless deliberately changed.                  |
| DPA status                      | Vercel DPA applies to Pro and Enterprise customers according to Vercel's DPA. Keep acceptance/account evidence privately.                                         |
| Transfer mechanism              | Vercel DPA includes cross-border transfer terms and SCC/UK IDTA mechanisms where required.                                                                        |
| Subprocessors                   | Vercel publishes subprocessors through its security/legal resources. Subscribe to update notices if available.                                                    |
| Deletion handling               | Delete deployments/logs through Vercel controls where available. Expect provider-retained records where legal obligations require it.                             |
| Patriviz controls               | Do not log request bodies, OAuth/session tokens, cookies, authorization headers, emails, account labels, imported CSV rows, or exact financial values.            |
| Verification links              | https://vercel.com/docs/logs/runtime, https://vercel.com/legal/dpa, https://vercel.com/legal                                                                      |
| TODO before production          | Save account evidence for plan, production domains, log retention, DPA availability, and subprocessor notice subscription.                                        |

### Neon

| Field                        | Value                                                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status                       | TODO before production                                                                                                                                                          |
| Role                         | Production PostgreSQL database                                                                                                                                                  |
| Data categories              | User account data, profile data, portfolio accounts, positions, transactions, valuations, import metadata, legal acceptance evidence, anonymized tombstones                     |
| Production configuration     | TODO: record the exact Neon project, database region, plan, and backup/restore settings.                                                                                        |
| Database region              | TODO: record the selected production region from the Neon project settings.                                                                                                     |
| Backup and restore retention | TODO: record point-in-time restore window, scheduled backup policy if enabled, and backup deletion behavior.                                                                    |
| DPA status                   | TODO: confirm DPA acceptance or applicable contractual terms.                                                                                                                   |
| Transfer mechanism           | TODO: confirm DPA/SCC or applicable transfer mechanism.                                                                                                                         |
| Subprocessors                | Provider documented; subscribe to subprocessor updates if available.                                                                                                            |
| Deletion handling            | Patriviz self-service/admin deletion removes or anonymizes active account data. TODO: document how Neon backups age out deleted data and how restore drills re-apply deletions. |
| Patriviz controls            | Production DB must be separate from local/test/preview. Never restore production data into broad preview/local environments.                                                    |
| Verification links           | https://neon.com/dpa, https://neon.com/subprocessors, https://neon.com/docs                                                                                                     |
| TODO before production       | Fill region, backup retention, DPA status, subprocessor notice subscription, and restore/deletion procedure.                                                                    |

### Upstash

| Field                    | Value                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Status                   | TODO before production                                                                                             |
| Role                     | Redis for rate limiting, temporary verification state, short-lived operational cache                               |
| Data categories          | Rate-limit keys, sensitive-action verification state, cache keys, limited request metadata depending on key design |
| Production configuration | TODO: record exact Upstash database, primary region, read regions if any, eviction/retention policy, and plan.     |
| Region                   | TODO: record selected Redis region and any replication/read regions.                                               |
| Key retention            | Patriviz runtime keys should use explicit TTLs. TODO: confirm there are no unbounded personal-data keys.           |
| DPA status               | Provider documented; keep account evidence privately.                                                              |
| Transfer mechanism       | TODO: confirm DPA/SCC or applicable transfer mechanism.                                                            |
| Subprocessors            | Provider documented; subscribe to subprocessor updates if available.                                               |
| Deletion handling        | Delete or rotate Redis database when needed; rely on TTLs for normal short-lived data expiry.                      |
| Patriviz controls        | Do not store OAuth tokens, session tokens, portfolio data, CSV rows, or exact financial values in Redis.           |
| Verification links       | https://upstash.com/docs/redis/help/compliance, https://upstash.com/static/trust/dpa.pdf                           |
| TODO before production   | Fill region, TTL audit, DPA status, subprocessor notice subscription, and Redis deletion/rotation procedure.       |

### Sentry

| Field                    | Value                                                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status                   | TODO before production                                                                                                                                                                |
| Role                     | Essential error monitoring only                                                                                                                                                       |
| Data categories          | Scrubbed error events, route patterns, operation names, error types, short message hashes, technical runtime metadata                                                                 |
| Production configuration | Session Replay, profiling, product analytics, user feedback, and user profiling must remain disabled unless separately reviewed.                                                      |
| Project region           | TODO: record Sentry organization/project region.                                                                                                                                      |
| Event retention          | TODO: record configured Sentry event retention. Target maximum: 30 days unless a legal or incident reason requires longer.                                                            |
| IP storage               | TODO: verify organization/project setting prevents storing IP addresses. Patriviz SDK must not enable `sendDefaultPii`.                                                               |
| DPA status               | TODO: confirm DPA availability/acceptance in the Sentry account.                                                                                                                      |
| Transfer mechanism       | TODO: confirm DPA/SCC or applicable transfer mechanism.                                                                                                                               |
| Subprocessors            | TODO: record provider subprocessor link and subscribe to updates if available.                                                                                                        |
| Deletion handling        | Delete individual events/projects through Sentry controls when required by a valid request or incident cleanup.                                                                       |
| Patriviz controls        | Application-side `beforeSend` scrubbing removes request/user context, breadcrumbs, tags, contexts, extras, transaction names, fingerprints, server names, and raw exception messages. |
| Verification links       | https://docs.sentry.io/platforms/javascript/guides/react/data-management/data-collected, https://docs.sentry.io/api/organizations/update-an-organization/                             |
| TODO before production   | Fill project region, event retention, DPA status, IP storage disabled evidence, and disabled-feature evidence.                                                                        |

### Stripe

| Field                          | Value                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status                         | TODO before production                                                                                                                                                                     |
| Role                           | Payment processing, subscriptions, invoices, tax/accounting payment records                                                                                                                |
| Data categories                | Customer identifiers, email when sent to Stripe, subscription state, invoice/payment metadata, billing and payment data handled by Stripe                                                  |
| Production configuration       | TODO: record Stripe account country, live mode status, enabled products, customer portal settings, and webhook retention considerations.                                                   |
| Region and processing location | TODO: verify Stripe account/data processing terms and relevant transfer mechanism.                                                                                                         |
| Retention                      | Stripe may retain billing, payment, fraud, tax, accounting, and legal records even after account deletion. TODO: document exact limits from Stripe account/legal terms before paid launch. |
| DPA status                     | Provider documented; keep account evidence privately.                                                                                                                                      |
| Transfer mechanism             | Stripe DPA incorporates transfer terms. Confirm final terms for the production account.                                                                                                    |
| Subprocessors                  | TODO: record provider subprocessor link and subscribe to updates if available.                                                                                                             |
| Deletion handling              | Patriviz deletes the Stripe customer during account deletion when possible. Stripe legal/accounting retention exceptions must be disclosed and documented.                                 |
| Patriviz controls              | Do not log Stripe payloads, payment method data, customer emails, webhook bodies, or Stripe API keys.                                                                                      |
| Verification links             | https://stripe.com/legal/dpa, https://stripe.com/legal/dta, https://docs.stripe.com/api/customers/delete                                                                                   |
| TODO before production         | Fill live account evidence, DPA status, billing retention, deletion/anonymization limits, and subprocessor notice subscription.                                                            |

### Google OAuth

| Field                          | Value                                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Status                         | TODO before production                                                                                                              |
| Role                           | Authentication provider through Google OAuth/OpenID Connect                                                                         |
| Data categories                | Google account identifier, email address, display name/avatar when provided by OAuth profile                                        |
| Production configuration       | OAuth consent screen, app identity, privacy policy URL, authorized domains, and redirect URI must match production.                 |
| Region and processing location | TODO: document applicable Google terms and transfer mechanism for OAuth data.                                                       |
| Retention                      | Patriviz stores only the account data required for authentication. Deleted Patriviz accounts remove OAuth account linkage.          |
| DPA or terms status            | TODO: confirm applicable Google API/OAuth terms for the production OAuth client.                                                    |
| Transfer mechanism             | TODO: confirm applicable transfer mechanism.                                                                                        |
| Subprocessors                  | TODO: record whether Google publishes applicable subprocessors for the OAuth/API service context.                                   |
| Deletion handling              | Remove OAuth account linkage during account deletion; users can also revoke access from their Google Account.                       |
| Patriviz controls              | Request only minimum OAuth scopes required for sign-in. Do not request future scopes before the feature exists.                     |
| Verification links             | https://developers.google.com/terms/api-services-user-data-policy, https://developers.google.com/identity/protocols/oauth2/policies |
| TODO before production         | Save OAuth consent screen evidence, scopes, privacy policy URL, authorized domains, and applicable terms/transfer review.           |

### UptimeRobot

| Field                     | Value                                                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status                    | TODO before production                                                                                                                                                           |
| Role                      | External uptime monitoring for health endpoints                                                                                                                                  |
| Data categories           | Public URL monitored, uptime status, response code, timing metadata, alert contact details in UptimeRobot account                                                                |
| Production configuration  | Monitor only public health/readiness endpoints. Do not monitor authenticated URLs or URLs containing tokens, emails, account ids, or personal data.                              |
| Region and provider terms | TODO: record monitoring region/location model and applicable terms.                                                                                                              |
| Retention                 | Provider documented by plan/account. TODO: record exact monitor history retention for the selected plan.                                                                         |
| DPA status                | Provider documented as available; keep account evidence privately if used.                                                                                                       |
| Transfer mechanism        | TODO: confirm DPA/SCC or applicable transfer mechanism.                                                                                                                          |
| Subprocessors             | TODO: record provider subprocessor link if available.                                                                                                                            |
| Deletion handling         | Delete monitors and alert contacts from UptimeRobot when no longer needed.                                                                                                       |
| Patriviz controls         | Use `/api/health/live` or `/api/health/ready`; no user-specific routes.                                                                                                          |
| Verification links        | https://uptimerobot.com/privacy/, https://uptimerobot.com/dpa/, https://help.uptimerobot.com/en/articles/11360873-what-is-data-retention-and-how-does-it-work-in-different-plans |
| TODO before production    | Fill monitor plan, retention, DPA status, alert recipient list, and subprocessor/transfer review.                                                                                |

## Pre-Launch Checklist

- [ ] Store private evidence for each provider's DPA or applicable processing
      terms.
- [ ] Record production regions for Neon, Upstash, Sentry, Stripe, Google OAuth
      where applicable, and UptimeRobot monitoring.
- [ ] Record concrete retention windows for Neon backups, Upstash keys, Sentry
      events, Stripe billing data, Vercel logs, and UptimeRobot monitor history.
- [ ] Subscribe to subprocessor update notices for providers that offer them.
- [ ] Confirm Sentry IP storage is disabled and Session Replay, profiling, user
      feedback, product analytics, and user profiling are disabled.
- [ ] Confirm Google OAuth scopes are limited to sign-in requirements and the
      OAuth consent screen links the current public privacy policy.
- [ ] Confirm UptimeRobot monitors only public health endpoints and no
      user-specific URLs.
- [ ] Reconcile this register with `docs/privacy-notice.md` before paid launch.
