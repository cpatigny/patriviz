# Online subscription withdrawal

Approved scope: the user approved an online withdrawal flow, explicit immediate-service consent with prorata notice before Stripe, updated subscription terms, refund webhooks, and comprehensive abuse-prevention tests.

## Contract and eligibility

All decisions use server time and server-owned Stripe/local records. A new request is accepted only within the legal 14-calendar-day deadline after conclusion (Europe/Paris, end of day, with statutory non-working-day extension). Renewal, trial conversion and plan changes do not reset conclusion. Never use firstPaidAt, currentPeriodStart, client dates, amounts or client subscription IDs as the eligibility authority. Missing or inconsistent evidence fails closed for automated payment and is referred to support; statutory rights are not waived.

Capture a separate unchecked immediate-service consent before each new Checkout, persist its exact versioned notice, identity and server timestamp, and bind it to the resulting Stripe subscription using a server-generated evidence identifier in subscription metadata. A draft or abandoned Checkout is not the contract conclusion date; Stripe subscription.created is the conservative completion anchor. Existing/trial subscriptions without this consent remain entitled to full refund where otherwise eligible, never an invented prorata.

## Request and payment safety

Authenticated same-origin POST with explicit rate limiting and strict schema accepts confirmation, identity/contact details and the displayed contract reference as a stale-form precondition. The reference grants no authority: resolve the subscription from the authenticated profile and require a match, then cross-check Stripe customer and profile metadata. Persist one immutable declaration per subscription under a unique constraint before monetary side effects. Server-recorded submission time determines eligibility; accepted operations may finish after expiry. A retry cannot create a fresh eligibility window or refund a different subscription.

Use persistent operation claims and deterministic Stripe idempotency keys. Cancel immediately without invoice generation or Stripe credit proration. Resolve paid invoices/payments belonging to this subscription, cap refund to real unrefunded paid amounts, never give credit as a refund. Compute time prorata only with the matching express consent, discount-adjusted actual price, exclude free trial periods, reject unsupported/ambiguous invoice/payment structures for manual handling. Handle pending/failed Stripe refunds truthfully. Keep paid access removed after withdrawal, preserve portfolio data and apply existing free quotas. Do not repurpose administrative refund policy as the legal withdrawal policy.

## Presentation and durable receipt

Visible entry in billing settings links to a dedicated withdrawal page; show identified contract, deadline, name/contact confirmation and explicit confirmation button. No deletion of customer data. A durable receipt includes immutable declaration content and server date/time; transactional email plus downloadable receipt, persist delivery state and retry failures. Lack of email transport must be made explicit before production, never falsely claim delivery.

## Webhook and checks

Add refund.created, refund.updated, refund.failed to supported events; resolve only known refund/payment operations and avoid stale/out-of-order state regressions. Retain existing webhook URL/secret and document event configuration.

Test exact deadline boundaries, timezone/DST/weekends/holidays, forged payloads and identities, trial/renewal/upgrade anchors, no-consent full refund, used quotas, discounts, previous refunds, concurrent/replayed submissions, timeout/retry recovery, pending/failed/refund webhook ordering, UI consent and receipt. Run relevant unit/component/integration checks, typecheck, lint and legal archive verification; migration and Prisma generation required.
