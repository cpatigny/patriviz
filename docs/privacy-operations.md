# Privacy Operations Runbook

This internal runbook defines how Patriviz operators handle privacy requests,
data exports, deletion or anonymization, backup restores, and privacy-sensitive
support work. It is operational guidance, not user-facing legal text.

## General Rules

- Verify the requester's identity before exporting, deleting, or changing
  personal data.
- Prefer self-service user flows when the user can access their account.
- Use admin export or admin deletion only when self-service is not possible or
  when an operator must handle a formal request.
- Keep request-tracking records minimal: request date, request type, status,
  completion date, and operator are enough unless a legal reason requires more.
- Do not paste raw exports, emails, portfolio values, imported CSV contents,
  OAuth tokens, session tokens, cookies, or authorization headers into public
  issues, support threads, chat tools, or shared logs.
- Redact personal and financial data before sharing diagnostic output.
- Keep the public privacy policy and `docs/privacy-notice.md` aligned with real
  production behavior.

## Export Request Workflow

1. Confirm the requester controls the account or is legally authorized to make
   the request.
2. Ask the user to download their JSON export from account settings when they
   can access the account.
3. If self-service is not possible, use the admin account export after the
   required step-up verification.
4. Transfer the export through a controlled channel appropriate for personal and
   financial data. Do not attach full exports to public issue trackers or broad
   support threads.
5. Record the request date, response date, status, and operator. Avoid keeping a
   copy of the export unless a specific legal or operational reason requires it.

## Deletion Or Anonymization Workflow

1. Confirm the requester controls the account or is legally authorized to make
   the request.
2. Prefer self-service account deletion from settings when the user can access
   the account.
3. If admin handling is required, use the admin deletion flow after the required
   step-up verification.
4. Confirm the expected runtime effect: financial data, imports, active
   sessions, and OAuth accounts are removed; the user/profile shell is retained
   only as an anonymized tombstone. Legal document acceptance evidence is
   pseudonymized, kept only until its configured retention date, then deleted by
   the scheduled purge.
5. Tell the user that technical backups may retain deleted data until the backup
   retention period expires.
6. Record the request date, completion date, status, and operator. Do not keep
   unnecessary personal details in the request record.

## Backup And Restore Rules

- Document the configured production database backup retention period before
  broader launch.
- Never restore production data into a broadly accessible preview or local
  environment.
- Use a controlled non-production restore target for restore drills.
- After any production-data restore, check whether previously deleted or
  anonymized account data was restored.
- Re-apply deletion or anonymization when a restore reintroduces data that
  should no longer be active.
- Re-run or monitor the legal acceptance purge when a restore reintroduces
  expired pseudonymized acceptance evidence.
- Record restore target, restore date, operator, source backup timestamp, and
  validation result.

## Legal Document Changes

- A minor wording change can be handled with a notification or banner when
  appropriate.
- A material change involving payment, data processing, rights, limitations,
  pricing, or responsibilities must bump the legal document version or hash so
  the next sensitive action requires a fresh acceptance.

## Support And Logs

- Use structured server logs and Sentry only for essential reliability,
  security, and incident diagnosis.
- Do not share raw Sentry events or server logs outside controlled operator
  channels.
- When asking for help, share stable technical identifiers or redacted snippets
  instead of emails, names, account labels, transaction descriptions, exact
  portfolio values, or CSV contents.
- Keep Sentry Session Replay, profiling, analytics-like tracing, user
  profiling, and marketing analytics disabled unless a separate privacy review
  approves them first.

## Incident Exceptions

If a legal obligation, abuse investigation, or active security incident requires
longer retention of logs or diagnostic material:

1. Record the reason for the exception.
2. Limit access to the smallest operator group possible.
3. Define a review or deletion date.
4. Remove or redact the retained material once the reason no longer applies.
