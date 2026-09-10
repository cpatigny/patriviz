# User journey fixes implementation plan

> For agentic workers: use superpowers:subagent-driven-development; deliver each bounded subsystem with focused tests and a separate commit.

**Goal:** Resolve the approved pre-advertising journey audit and provide a staging regression checklist.
**Architecture:** Preserve the current product, pricing, accounting model and UI primitives. Fix invalid calculator input at its parsing boundary, clarify public and onboarding actions, and instrument consented lifecycle milestones with bounded campaign metadata. Keep distinct accounting writes and require explicit first-valuation confirmation.
**Tech stack:** Next.js 16, React 19, TypeScript, Prisma, PostHog, Jest, Playwright.
**Spec:** `artifacts/user-journey-audit-2026-09-10/rapport.md` and the user's approval to correct the audit in multiple commits.

## Constraints

- Work on `codex/fix-user-journey` from `origin/staging`; never commit to main or staging.
- No production data, OAuth credentials, payment or deployment changes. Open PR to staging after checks.
- Preserve financial calculations, required fiscal dates, strict CSV formats and plan gating. Clarify required opening dates; do not invent dates or introduce optional tax semantics.
- Preserve Google login and legal acceptance gate; explain account creation and subsequent terms confirmation accurately.
- All analytics remain opt-in, EU-hosted and strictly allowlisted. No financial amounts, portfolio IDs, emails or arbitrary URL values in marketing events. Version material consent changes and update policy text.
- Do not stage or commit another worker's files. Root coordinates commits after review.

## Lot 1 — Calculator validation and mobile result access

Files: `app/_calculators/performance-calculator-client.tsx`, calculator helper/test files, `performance-calculator-page.tsx`, relevant calculator tests.

- [x] Reproduce and add failing regression coverage: invalid amount/date in a started flow must suppress results in global and Modified Dietz variants; fully blank optional rows remain ignorable.
- [x] Parse and expose actionable field errors, also for negative/invalid opening and closing values; preserve valid formulas and scenario behaviour.
- [x] Align prose with the interactive example dates. Move example before fields and provide mobile access to results; remove orphan “Étape 3”.
- [x] Run the complete calculator unit/component/scenario slice, format and review.
- [x] Commit independently.

## Lot 2 — Public entry actions and signup clarity

Files: `app/_marketing/seo-comparison-layout.tsx`, `seo-shared-sections.tsx`, `seo-page-content.ts`, `components/app/public-header*`, `app/login/page.tsx`, `app/auth/error/page.tsx`, `app/demo/page.tsx`, related tests.

- [x] Put signup/demo actions below Excel intro; retain footer actions. Explain free manual vs paid CSV using shared billing copy.
- [x] Give dashboard guide distinct demo and signup destinations. Rename CSV demo action truthfully and show paid access before choosing import.
- [x] Keep signup accessible at intermediate widths; preserve mobile navigation and both themes.
- [x] Explain first-time Google signup, no-card free plan and legal confirmation. OAuth error gets retry and support.
- [x] Place first demo evidence before long next-step explanation on mobile; preserve real dashboard component parity.
- [x] Run complete affected public/login/demo tests, format and review; commit independently.

## Lot 3 — Honest and actionable first-account setup

Files: dashboard onboarding, account onboarding/card, account creation copy, CSV template copy/tests.

- [x] Present a clear first goal, show CSV plan eligibility, make operations optional/contextual rather than a universal four-step requirement.
- [x] Clearly explain that initial holding still needs a confirmed current valuation; keep prefilled value and distinct writes.
- [x] Improve opening-date helper without weakening fiscal validation. Add useful valid example rows to supports/operations CSV templates while preserving strict headers.
- [x] Point continuation at an incomplete account when server state permits, without extra broad data queries.
- [x] Run onboarding/account/import related slices, format and review; commit independently.

## Lot 4 — Consented acquisition lifecycle

Files: `lib/analytics/*`, auth lifecycle/session integration, authenticated app shell, billing success integration, consent/policy docs and tests.

- [x] Trace actual signup, first valued account and billing state; choose durable deduplication based on persisted lifecycle facts, not account-local UI transitions.
- [x] Add failing tests for new-vs-returning signup, first activation, paid conversion, consent refused/outdated, hostile campaign input and repeated renders.
- [x] Implement explicit bounded campaign attribution and allowlisted lifecycle events without portfolio/user-sensitive properties. Define observed conversion limitations honestly.
- [x] Bump consent version and update cookie/privacy policy plus tests. Existing consent must become pending.
- [x] Run analytics/auth/billing focused tests and integration coverage where persistence changes; commit independently.

## Delivery

- [x] Review all lots for spec compliance, security, code quality and interoperation.
- [x] Run typecheck, lint, encoding, full unit/component tests and applicable integration/E2E checks.
- [x] Inspect representative public/calculator/login/onboarding UI in both themes and desktop/mobile; fix confirmed issues once and recheck.
- [x] Write manual staging checklist with expected results and external OAuth/Stripe/PostHog checks clearly distinguished from automated checks.
- Delivery: commit verification documentation, push the task branch and open the staging PR with Summary, Changes, Checks. The final task response provides the resulting PR link.

## Execution decisions

- The user has approved the audit recommendations; no additional design approval is needed for these scoped corrections.
- Current checkout is clean. A dedicated task branch preserves production and uses the existing local test runtime; no second dependency installation is needed.
- More ambitious onboarding restructuring or fiscal date model changes remain outside the concrete fixes: the audit required clarification first, and changing accounting semantics would add regression risk without usability evidence.
