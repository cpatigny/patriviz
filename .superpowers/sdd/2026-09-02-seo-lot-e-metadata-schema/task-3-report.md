# Task 3 — metadata and schema validation report

Date: 2026-09-03

## Decisions

- Kept `app/sitemap.ts` unchanged. The explicit Lot B review dates apply only to
  reviewed editorial content and do not provide a maintained source-of-truth
  mapping for all 20 sitemap URLs. Consequently, no partial or inferred
  `lastModified` values were emitted.
- Kept the existing sitemap `priority` and `changeFrequency` fields because the
  sitemap shape was not simplified; removing them would be unrelated churn and
  would require corresponding test changes.
- Did not remove the minor redundant `SeoPageConfig.title` field. Metadata now
  reads from `PUBLIC_PAGE_INTENTS`, but the redundant field is a non-behavioral
  Task 1 cleanup; removing it would expand this validation task across the SEO
  configuration. Leave it for final review or a dedicated, test-backed cleanup.
- Did not send third-party validation requests. The current `staging` deployment
  does not contain the unpushed `codex/seo-lot-e` work. Schema.org Validator and
  Google Rich Results Test are pending against the deployed Preview/staging URLs
  for `/`, `/a-propos`, `/methode-calculs`, and
  `/calculateur-performance-portefeuille`.

## Files changed

- `docs/seo/SEO-PROGRAM-TRACKER.md`
- `.superpowers/sdd/2026-09-02-seo-lot-e-metadata-schema/task-3-report.md`

## Local JSON-LD validation evidence

Representative rendered graphs were parsed through the existing production page
tests for the homepage, About page, calculation method, and all public
calculators. They cover the shared Organization/WebSite/SoftwareApplication IDs
where applicable, BreadcrumbList/FAQPage graph structure, and the absence of
fabricated ratings or reviews.

Command:

```text
npx jest --runInBand --runTestsByPath app/page.test.tsx app/a-propos/page.test.tsx app/methode-calculs/page.test.tsx app/_calculators/calculator-page.test.tsx app/_marketing/seo-pages.test.tsx
```

Output:

```text
Test Suites: 5 passed, 5 total
Tests:       50 passed, 50 total
Snapshots:   0 total
Time:        32.734 s
```

The sitemap, public-intent and shared-ID contract check also completed:

```text
npx jest --runInBand --runTestsByPath app/sitemap.test.ts lib/seo/public-page-intents.test.ts lib/seo/schema-entities.test.ts

Test Suites: 3 passed, 3 total
Tests:       6 passed, 6 total
Snapshots:   0 total
Time:        11.317 s
```

## Lot E gate and complete SEO test slice

```text
npm run typecheck && npm run lint && npm run check:encoding

> patriviz@0.1.0 typecheck
> tsc --noEmit

> patriviz@0.1.0 lint
> eslint

✖ 2 problems (0 errors, 2 warnings)

> patriviz@0.1.0 check:encoding
> node scripts/check-mojibake.js

No likely mojibake detected.
```

The lint command exited with status 0. Its two pre-existing warnings are for
`accountDeletionBlocked` in
`app/accounts/[accountId]/_components/account-header-actions-section.tsx` and
`loadUncachedDashboardSecondaryServerData` in
`app/dashboard/_services/dashboard-server-data.ts`; neither file was touched.

```text
npx jest --runInBand --runTestsByPath app/sitemap.test.ts app/page.test.tsx app/a-propos/page.test.tsx app/methode-calculs/page.test.tsx app/outils/page.test.tsx app/_marketing/seo-pages.test.tsx app/_marketing/seo-route-pages.test.tsx app/_calculators/calculator-page.test.tsx lib/seo/public-page-intents.test.ts lib/seo/schema-entities.test.ts

Test Suites: 10 passed, 10 total
Tests:       67 passed, 67 total
Snapshots:   0 total
Time:        57.261 s
```

## Tracker truthfulness

- Lot D now states that PR #177 merged into `staging`; no production deployment
  evidence is claimed.
- Lot E is `in progress` on `codex/seo-lot-e`, with no PR opened and no
  deployment claimed.
- The tracker records local validation as passed and each external validator as
  pending rather than inventing a Preview/staging URL or result.

## Self-review and concerns

- No production or test behavior changed, so no TDD cycle was applicable.
- The tracker wording matches the available evidence and preserves the existing
  no-deployment/no-measurement status.
- External Schema.org and Google Rich Results validation remains a release
  follow-up once a deployment includes this branch.
