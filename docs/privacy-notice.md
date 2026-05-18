# Privacy Notice

Patriviz is a private financial dashboard for a small, controlled set of
authorized users. It processes financial portfolio data, authentication data,
and operational diagnostics needed to keep the service secure and reliable.

## Data Processed

Patriviz stores the data required to provide the dashboard:

- authentication user records, sessions, allowlist entries, and profile
  settings;
- portfolio accounts, positions, transactions, valuation snapshots, fiscal
  import batches, fiscal lots, and related tax settings;
- operational diagnostics such as server error events, health check results,
  deployment logs, and security-relevant failures.

Do not store unnecessary personal notes, identity documents, bank credentials,
or unrelated personal data in Patriviz.

## Observability Data

Server-side observability is limited to structured operational logs and health
checks. Error events use stable technical metadata such as event name, route,
operation, error type, and a short hash of the error message. Logs must not
include raw portfolio payloads, account labels, transaction descriptions,
emails, names, imported CSV contents, OAuth tokens, session tokens, or exact
financial values.

Health endpoints expose only service readiness:

- `/api/health/live` confirms that the application process can serve requests.
- `/api/health/ready` checks server runtime configuration and database
  reachability.

Health responses must not expose secrets, connection strings, user data, row
counts, portfolio values, or database error details.

## Analytics And Session Replay

Patriviz does not use analytics, advertising trackers, heatmaps, or session
replay. Do not add those tools without a separate privacy review, cookie
classification, consent assessment, and documentation update.

Because current observability is limited to necessary server-side operations
and security diagnostics, the app does not require a cookie consent banner for
analytics or marketing tracking. If future tooling stores non-essential
cookies, records user behavior, or shares data with analytics processors,
consent management may become required.

## Retention And Access

Production logs should be retained only for the shortest operational period
needed to investigate incidents, abuse, deployment regressions, and security
events. Access to production logs, backups, and databases must be restricted to
operators who need it.

If a third-party logging or error-tracking provider is introduced later, review
its data processing agreement, hosting region, retention settings, redaction
features, and access controls before sending production data to it.

## User Rights And Data Deletion

Before broader production use, define an operator workflow for:

- exporting the data associated with one profile when legally required;
- deleting or anonymizing one profile and its dependent portfolio records;
- restoring data from backups without exposing it to unnecessary environments.

Backups may retain deleted data until backup retention expires. This limitation
should be documented in the operational procedure.
