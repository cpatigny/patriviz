# Privacy Notice

Patriviz is a financial dashboard for tracking and visualizing consolidated
portfolio data. Public pages may be accessible freely, while portfolio
management features require a user account or access authorization. Patriviz
processes financial portfolio data, authentication data, and operational
diagnostics needed to keep the service secure and reliable.

The data controller is the operator of the Patriviz service. Privacy requests
can be sent to `support@patriviz.com`.

## Legal Bases

The main legal bases are:

- performance of the service requested by users with an account for portfolio
  dashboard features;
- legitimate interest for authentication security, abuse prevention, rate
  limiting, operational diagnostics, and incident investigation;
- legal obligation only where a specific applicable rule requires retaining or
  producing information.

## Data Processed

Patriviz stores the data required to provide the dashboard:

- authentication user records, sessions, roles, statuses, and profile settings;
- portfolio accounts, positions, transactions, valuation snapshots, fiscal
  import batches, fiscal history elements needed for estimated wealth and tax
  calculations, and related tax settings;
- operational diagnostics such as server error events, health check results,
  deployment logs, and security-relevant failures;
- subscription billing records, express service-start consent and withdrawal
  evidence, refund references, and an immutable withdrawal receipt recording the
  account identity, subscription, declaration, and submission time.

Do not store unnecessary personal notes, identity documents, bank credentials,
or unrelated personal data in Patriviz.

## Technical Providers And Processors

To provide, secure, and maintain Patriviz, the service uses technical providers
acting as processors or service providers. These providers may process certain
personal data only as needed to provide their services and according to the
operator's instructions.

The main providers used are:

| Provider   | Role                                                                  | Data potentially concerned                                                                                                                                                                                     |
| ---------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel     | Application hosting and web infrastructure                            | Technical data, server logs, IP address, data needed for application operation                                                                                                                                 |
| Neon       | Database hosting                                                      | Account data, data entered in the application, portfolio and configuration data                                                                                                                                |
| Upstash    | Redis service used for technical needs such as rate limiting or cache | Temporary technical data, technical identifiers or keys, information needed for security and service operation                                                                                                 |
| Sentry     | Error monitoring and technical diagnostics                            | Technical data related to errors, execution context, information needed for diagnostics, while avoiding sensitive personal data as much as possible                                                            |
| Google     | Authentication through Google OAuth                                   | Identification data provided by Google, including the email address, name, and Google account identifier used to sign in                                                                                       |
| PostHog    | Consent-gated product analytics on EU Cloud                           | Generic public-page, onboarding, import, and activation events only after opt-in consent, plus PostHog-generated pseudonymous technical identifiers, without financial values or raw Patriviz user identifiers |
| Google Ads | Consent-gated signup conversion measurement                           | Successful signup event and a fixed measurement value, without email, raw Patriviz user identifiers, portfolio data, or real transaction amounts                                                               |

Stripe processes subscription payments and refunds, including billing identity,
email, subscription, invoice and payment data. When configured, Resend delivers
withdrawal receipts to the authenticated account email; it receives that email
address and the immutable receipt text. Resend production setup, including its
account region and data-processing terms, remains pending. See the
[vendor register](gdpr-vendor-register.md) for operational checks.

Data sent to these providers should be limited to what is strictly necessary.
Some providers may process data outside the European Union; where this happens,
appropriate safeguards must be maintained in accordance with applicable law.

## Observability Data

Observability is limited to structured operational logs, health checks, and
essential error monitoring. Error events use stable technical metadata such as
event name, route, operation, error type, and a short hash of the error message.
When Sentry is configured, application-side scrubbing removes user context,
breadcrumbs, request metadata, cookies, authorization headers, request bodies,
query strings, raw error messages, and metadata fields that can contain personal
or financial values before events are sent. Logs and error-monitoring events
must not include raw portfolio payloads, account labels, transaction
descriptions, emails, names, imported CSV contents, OAuth tokens, session
tokens, withdrawal receipt content, or exact financial values. The Sentry
project must also be configured to prevent IP address storage.

Health endpoints expose only service status:

- `/api/health/live` confirms that the application process can serve requests.
- `/api/health/ready` checks server runtime configuration, database
  reachability, and Redis reachability.

Health responses must not expose secrets, connection strings, user data, row
counts, portfolio values, or database error details.

## Cookies, Analytics, And Session Replay

Patriviz may use PostHog EU Cloud for optional analytics and Google Ads for
signup conversion measurement only after explicit opt-in consent. PostHog is
limited to public-page audience measurement and signup, first persisted
valuation and verified first subscription-payment milestones. Google Ads
receives only the successful signup event with a fixed measurement value;
enhanced conversions, remarketing, and ad personalization remain disabled. The
browser consent value is versioned; missing, invalid, outdated, or denied
consent keeps both services disabled until a new acceptance is recorded.

The required cookies or equivalent client-side mechanisms are strictly
necessary for the service: authentication, session security, abuse protection,
one-off sensitive-action verification, and essential technical preferences.

Redis-backed rate limits, application read caches, and temporary sensitive
verification markers are server-side operational mechanisms. They are used only
to provide and secure the service, not for advertising, cross-site tracking, or
audience measurement.

Analytics events must not include emails, names, raw Patriviz
user/profile/account ids, financial values, ISINs, tickers, account labels, raw
referrers, query strings, full UTM payloads, raw error messages, imported CSV
contents, or user-provided content. Allowed properties are limited to strict
enums, normalized paths, and PostHog-generated pseudonymous technical
identifiers needed for analytics delivery, including source, account kind,
import kind, generic error category, and onboarding step. PostHog Session
Replay, surveys, toolbar, heatmaps, web vitals, logs, error tracking, feature
flags, autocapture, and enrichment plugins must remain disabled unless a
separate privacy review changes this policy.

After consent, the optional `patriviz_acquisition` cookie retains the first
recognized campaign for at most 30 days. Only predefined source, medium and
campaign labels are extracted from UTM parameters; arbitrary values and click
identifiers are discarded. Refusal clears this cookie. Internal per-profile
`AnalyticsJourney` claims prevent duplicate conversions and are deleted during
account deletion; their profile identifiers never enter PostHog or Google Ads payloads.
Milestones are claimed before browser delivery, so interrupted requests or
blocked telemetry can undercount conversions. Existing valuations and
subscriptions establish a baseline instead of creating historical conversions.
See [the journey verification guide](user-journey-qa.md) for the campaign
allowlist and staging scenarios.

## Retention And Access

Access to production logs, Redis, backups, and databases must be restricted to
operators who need it.

The main retention periods and criteria are:

| Data category                              | Retention period or criterion                                                                                                                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Account, profile, and portfolio data       | Kept for the lifetime of the user account. On account deletion, financial data, imports, sessions, and OAuth accounts are deleted; the User/Profile shell is retained only as an anonymized tombstone with no email, name, or financial settings.      |
| Legal document acceptance evidence         | Kept for the lifetime of service use. On account deletion, minimal pseudonymized proof of acceptance of the Terms of Use and Privacy Policy may be kept for up to 5 years for evidentiary purposes, then deleted by scheduled purge.                   |
| Authentication sessions                    | Sessions expire after 30 days of inactivity. They may be deleted on sign-out, account deletion, administrator revocation, or during technical cleanup of expired sessions.                                                                             |
| Sensitive-action step-up marker            | 5 minutes maximum. The marker can be removed earlier when consumed by a protected action.                                                                                                                                                              |
| Rate-limit and abuse-prevention Redis keys | Kept for the active policy window: 5, 10, or 15 minutes depending on the action, and up to 1 hour for exports, cron, or administrative operations.                                                                                                     |
| Redis application caches                   | 60 seconds maximum for dashboard and account aggregate caches.                                                                                                                                                                                         |
| Temporary portfolio CSV imports            | 24 hours for staged imports, 7 days for rejected imports, and 30 days for failed or applied imports before scheduled cleanup.                                                                                                                          |
| Production logs and Sentry events          | Kept only for operational diagnosis, security, and incident response. Provider retention should be configured to the minimum useful period, with a target maximum of 30 days unless a legal obligation or security incident requires longer retention. |
| Technical backups                          | Kept until the database hosting backup-retention period expires. This period must stay limited to restoration needs and be documented in the operations procedure.                                                                                     |

Express service-start consent and withdrawal evidence, including the immutable
receipt and email delivery state, are retained separately from ordinary account
data. The scheduled purge removes settled withdrawals five years after their
submission and unreferenced consents five years after acceptance. Unresolved
refunds, manual-review cases and undelivered receipts remain available until
resolved and eligible for purge. An account deletion request does not
automatically erase this evidence; the operator reviews applicable rights and
retention grounds. Stripe may retain payment records under its own legal or
accounting obligations. Resend's actual account retention must be confirmed
before production sending is enabled.

Operator-only diagnostics scripts may display email addresses or stable profile
and account identifiers when they are deliberately run against a selected test
profile. Their output should be treated as operational data and redacted before
being shared outside controlled operator environments.

Sentry may be used as an error-tracking provider only for essential service
monitoring, security, and reliability. Review its data processing agreement,
hosting region, retention settings, redaction features, and access controls
before sending production data to it, and keep Session Replay, tracing,
profiling, analytics-like tracking, and user profiling disabled.

## User Rights And Data Deletion

Before broader production use, keep the existing self-service settings export
and admin privacy export covered by an operator workflow for:

- exporting the data associated with one profile when the self-service export
  cannot be used or when a legal request must be handled by an operator,
  including separately retained billing withdrawal and service-consent evidence;
- deleting or anonymizing one profile and its dependent portfolio records;
- documenting the date, request type, status, and response date of privacy
  requests without storing unnecessary personal details;
- restoring data from backups without exposing it to unnecessary environments.

Privacy rights requests may cover access, rectification, deletion, objection,
restriction, and portability when those rights apply. They should be answered
within one month from receipt, unless applicable regulations allow an extension.
Users also have the right to lodge a complaint with the CNIL if they believe
that the processing of their personal data does not comply with applicable
regulations. They should be invited to contact the operator first so the request
can be handled directly.

Backups may retain deleted data until backup retention expires. This limitation
should be documented in the operational procedure.
