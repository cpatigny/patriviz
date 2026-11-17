# Privacy Operations Runbook

This internal runbook defines how Patriviz operators handle privacy requests,
data exports, deletion or anonymization, backup restores, and privacy-sensitive
support work. It is operational guidance, not user-facing legal text.

## General Rules

- Verify the requester's identity before exporting, deleting, or changing
  personal data.
- Prefer self-service user flows when the user can access their account.
- For a revoked invitation, use the published contact address and verify the
  requester before providing an export or deleting data; revocation does not
  erase their records automatically.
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
- Keep the internal vendor register in `docs/gdpr-vendor-register.md` aligned
  with the actual production providers, regions, retention windows, DPAs,
  subprocessors, and transfer mechanisms.

## Vendor Register

Use [`docs/gdpr-vendor-register.md`](gdpr-vendor-register.md) as the private
GDPR vendor register for operational proof. It should hold the concrete provider
configuration and evidence that should not appear in public legal pages, such as
DPA acceptance records, project regions, retention settings, and subprocessor
notice subscriptions.

Review the register before paid launch, whenever a provider or plan changes,
and at least annually. Do not enable a new vendor, analytics-like feature,
session replay, profiling, user feedback, or longer log retention without
updating the register and checking whether `docs/privacy-notice.md` also needs
an update.

## Export Request Workflow

1. Confirm the requester controls the account or is legally authorized to make
   the request.
2. Ask the user to download their JSON export from account settings when they
   can access the account.
3. If self-service is not possible, use the admin account export after the
   required step-up verification.
4. For a formal access or export request, separately check `BillingWithdrawal`
   and `BillingServiceConsent` for the verified `profileId` or `userId`, including
   evidence retained after account deletion. The current self-service and admin
   JSON exports do not include these records. Include only relevant receipt,
   consent, refund and delivery evidence in a controlled response.
5. Transfer the export through a controlled channel appropriate for personal and
   financial data. Do not attach full exports to public issue trackers or broad
   support threads.
6. Record the request date, response date, status, and operator. Avoid keeping a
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
   the scheduled purge. Billing withdrawal and express service-start consent
   evidence may remain separately under the retention rule below; account
   deletion does not itself purge these records.
5. Tell the user that technical backups may retain deleted data until the backup
   retention period expires.
6. Record the request date, completion date, status, and operator. Do not keep
   unnecessary personal details in the request record.

## Withdrawal And Consent Evidence

- The withdrawal receipt contains identifying information and an immutable
  declaration. Restrict access to the account holder and authorized operators;
  never place receipt text, email addresses or names in logs or support tickets.
- The legal purge removes settled withdrawals five years after submission and
  unreferenced service-start consents five years after acceptance. It retains
  unresolved refunds, manual-review cases and undelivered receipts until they
  are resolved. Review an erasure request against those remaining purposes and
  document any exception without copying the full evidence into the request log.
- If Resend sending is enabled, verify the actual account retention, DPA,
  processing locations and provider-side export/deletion options before launch.
  For a rights request, check relevant provider-held receipt data separately;
  do not assume local record deletion removes a provider copy.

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
  expired pseudonymized acceptance or eligible withdrawal/consent evidence.
- Record restore target, restore date, operator, source backup timestamp, and
  validation result.

## Legal Document Changes

- A minor wording change can be handled with a notification or banner when
  appropriate.
- A material change involving payment, data processing, rights, limitations,
  pricing, or responsibilities must bump the legal document version or hash so
  the next sensitive action requires a fresh acceptance.

## Legal Acceptance Proof Workflow

Use this workflow only for a formal dispute, legal request, or controlled
support case where Patriviz must demonstrate that a user accepted specific
legal documents at a specific time. Do not expose `LEGAL_AUDIT_SECRET`, raw
database credentials, or unrelated account data in the proof bundle.

1. Confirm the requester is authorized to receive this proof.
2. Identify the relevant user, profile, and acceptance scope:
   `APP_GATE` for global CGU and privacy acceptance, or `CHECKOUT` for paid
   checkout/subscription acceptance.
3. Query the matching `LegalAcceptance` row by `userId` or `profileId` when
   the account is still active. For a deleted account, recompute the
   `subjectHash` internally with `LEGAL_AUDIT_SECRET` and query by
   `subjectHash`; never include the secret in the output.
4. Record the acceptance evidence fields needed for the request:
   `acceptedAt`, `source`, `termsVersion`, `termsHash`, `privacyVersion`,
   `privacyHash`, and when relevant `subscriptionTermsVersion` and
   `subscriptionTermsHash`.
5. Locate the exact archived Markdown files referenced by those versions under
   `legal/archive/terms`, `legal/archive/privacy`, and when relevant
   `legal/archive/subscription-terms`.
6. Recompute SHA-256 from the exact UTF-8 file bytes and verify that each
   digest matches the hash stored in `LegalAcceptance`. Do not trim, normalize,
   or convert line endings before hashing.
7. Build a minimal proof bundle containing the acceptance row fields, the exact
   archived Markdown files, the recomputed hashes, the application commit or
   deployment reference when available, the operator name, and the proof
   generation date.
8. Store or transmit the proof bundle only through a controlled channel
   appropriate for personal and financial data. Do not attach it to public
   issues, broad support threads, or shared chat tools.
9. Record the request date, requester, operator, scope of proof, response date,
   and transmission channel. Do not retain extra personal or financial data
   beyond what is needed for the legal purpose.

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
