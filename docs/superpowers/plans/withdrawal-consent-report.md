# Checkout consent and subscription terms report

## Result

- Checkout displays a separate, unchecked request for immediate subscription execution on every new visit. The notice explains the retained statutory withdrawal right, the exact paid-service time prorata, discount-adjusted paid price, and zero charge for free trials. An earlier CGV acceptance cannot enable payment without this request.
- The Checkout POST accepts only `immediateServiceConsent: true` via strict Zod validation. It rejects missing, false, and extra client consent fields before Stripe. After resolving the authenticated profile and Stripe customer and excluding an already-open subscription, it calls `createServiceConsent({profileId,userId,customerId,noticeVersion,noticeText,termsVersion,termsHash})`. The persisted row uses server time. Only its server-generated ID is placed in `subscription_data.metadata.service_consent_id`; neither client-supplied IDs nor the Checkout draft establish contract conclusion.
- Core reviewed the binding contract: `findMatchingServiceConsent` matches the metadata ID with profile, user, Stripe customer, and `acceptedAt <= subscription.created`; acceptance then atomically binds it to one subscription. Missing metadata returns no consent, so otherwise eligible legacy subscriptions receive the full paid refund under the policy. Administrative grants without a verified consumer contract anchor require manual review. The first contract conclusion remains `subscription.created`; renewals and trial conversion do not reset it.
- Published immutable subscription CGV archive `legal/archive/subscription-terms/2026-09-12.md`; `legal/current-documents.json` points to SHA-256 `6b022bc42fe8ca8688fd458efccc03bc4a506ab637a612e8eecea31c6e44faf5`. The prior archive is unchanged. The text includes the `/settings/billing/withdrawal` route, deadline, prorata and no-consent outcomes, full statutory model form, receipt, and refund timing.
- Every legal acceptance gate, including the global-only gate, links to withdrawal independently of accepting updated documents. The link says it applies if the visitor has an abonnement.
- Archived privacy policy version `2026-09-12` without changing the prior archive. It identifies the Resend transactional acknowledgment (account email and immutable receipt text), five-year retention for settled withdrawal evidence and unused service consents, and retention of unresolved operations until resolution. `legal/current-documents.json` points to the formatted archive hash `62ec50e2054a1a0931a74bf8b818f2909581c4eba8735a18d69184c71bd6c73a`. The optional analytics consent version remains unchanged because its meaning did not change.
- Added browser tests for a seeded, settled withdrawal receipt without live Stripe: owner display/download, guest rejection, and cross-account isolation. Screenshots of the receipt state are saved at `C:/Users/cleme/.codex/visualizations/2026/09/12/01a095a9-aa35-7ed0-9d1b-15f92f3ca4cf/withdrawal/withdrawal-receipt-{light,dark}-{desktop,mobile}.png`.

## Verification

- Focused checkout, legal, and gate suite plus adjacent acceptance/runtime and archive tests: 8 suites, 60 tests passed.
- `node scripts/verify-legal-documents.mjs`: passed.
- `node scripts/check-mojibake.js`: passed.
- Targeted ESLint for changed app code and tests: passed.
- New checkout and receipt Playwright specs executed together against a production Next server with the test environment loaded first: 4 Chromium cases passed, runner exit 0 in 7.1 seconds. The stock managed webServer run reached the browser but hung during teardown; the manual server run isolated that runner behavior without changing repository configuration. A first manual server inherited production Redis at port 6379 and timed out; loading test env before setting production mode restored the test Redis mapping and the checkout cases passed. The temporary alternate Playwright config and server were removed after the run.
- Privacy policy and legal verifier Jest suites: 8 tests passed. `node scripts/verify-legal-documents.mjs`, `node scripts/check-mojibake.js`, and Prettier check for changed privacy and receipt files passed.
- Root is running final whole-tree checks after integration.

## Legal source check

The early-execution and no-consent outcome follows [Code de la consommation L221-25](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000044563179). The refund timing follows [L221-24](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000032226828). The form fields follow the [annex to R221-1](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000032887061).
