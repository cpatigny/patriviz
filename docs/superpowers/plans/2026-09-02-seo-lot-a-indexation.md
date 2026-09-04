# SEO Lot A: Indexation and Canonical Hygiene Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make indexation intent consistent for `/demo`, 404 responses and noindexed utility pages while establishing the master tracker.

**Architecture:** Keep indexable routes explicit in `app/sitemap.ts`. Define metadata at the nearest route boundary and verify both metadata objects and actual production HTTP behavior.

**Tech Stack:** Next.js 16 Metadata API, TypeScript, Jest, Playwright

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- `/demo` remains a public acquisition page and becomes a sitemap entry.
- Unknown routes remain real HTTP 404 responses.
- Private and legal utility pages remain outside the sitemap.
- Do not change authenticated navigation or dashboard behavior.

---

### Task 1: Create the authoritative tracker

**Files:**

- Create: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Consumes: the six lots and success criteria from the approved spec.
- Produces: one table with `Lot`, `Status`, `Branch/PR`, `Acceptance`, `Deployment`, `Measurement`, and `Notes` columns.

- [ ] **Step 1: Create the tracker with all lots set to `not started` except Lot A set to `in progress`**

Include the allowed states (`not started`, `in progress`, `blocked`, `deployed`, `measured`), the 2 September baseline, the unrelated Jest timeout, a decision log, and KPI values marked `unknown` when Search Console is required.

- [ ] **Step 2: Verify tracker completeness**

Run: `rg -n "Lot [A-F]|not started|in progress|blocked|deployed|measured|Decision log" docs/seo/SEO-PROGRAM-TRACKER.md`

Expected: all six lots and all allowed states are documented.

- [ ] **Step 3: Commit**

```bash
git add docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "docs: add SEO program tracker"
```

### Task 2: Add the public demo to the sitemap

**Files:**

- Modify: `app/sitemap.test.ts`
- Modify: `app/sitemap.ts`

**Interfaces:**

- Consumes: `APP_ROUTES.demo`.
- Produces: one `https://patriviz.com/demo` sitemap entry.

- [ ] **Step 1: Write the failing sitemap assertion**

Add this object after the homepage entry in the expected array:

```ts
{
  changeFrequency: 'monthly',
  priority: 0.85,
  url: 'https://patriviz.com/demo',
},
```

- [ ] **Step 2: Verify the test fails**

Run: `npx jest --runInBand app/sitemap.test.ts`

Expected: FAIL because the generated sitemap lacks `/demo`.

- [ ] **Step 3: Add `APP_ROUTES.demo` to `indexableRoutes`**

Use the same object shape as existing entries and do not add any private route.

- [ ] **Step 4: Verify the test passes**

Run: `npx jest --runInBand app/sitemap.test.ts app/demo/page.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/sitemap.ts app/sitemap.test.ts
git commit -m "fix: include public demo in sitemap"
```

### Task 3: Make 404 metadata explicit

**Files:**

- Modify: `app/not-found.test.tsx`
- Modify: `app/not-found.tsx`
- Modify: `tests/e2e/public-acquisition.spec.ts`

**Interfaces:**

- Produces: exported Next.js `metadata` with `robots.index=false`, `robots.follow=true`, and `alternates.canonical=null` so the root layout canonical is explicitly replaced during metadata resolution.
- Produces: a production-HTTP regression check for the resolved 404 status and rendered `<head>`.

- [ ] **Step 1: Add failing unit and production-HTTP assertions**

```ts
expect(metadata.robots).toEqual({ index: false, follow: true });
expect(metadata.alternates?.canonical).toBeNull();
```

In `tests/e2e/public-acquisition.spec.ts`, request one stable unknown path and assert all three consumer-visible outcomes: the navigation response has status `404`, the rendered head contains a `noindex` robots directive, and `link[rel="canonical"]` has count `0`. Do not infer the final result from the raw metadata export.

- [ ] **Step 2: Verify both failures before implementation**

Run: `npx jest --runInBand app/not-found.test.tsx`

Expected: FAIL because the route-level canonical override is absent (`undefined`, not `null`).

Run: `npx playwright test tests/e2e/public-acquisition.spec.ts -g "unknown public URLs"`

Expected: FAIL because the actual 404 HTML still contains the homepage canonical inherited from `app/layout.tsx`. The status and noindex assertions must already pass, isolating the regression to resolved canonical metadata.

- [ ] **Step 3: Export route metadata**

```ts
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page non trouvée',
  alternates: { canonical: null },
  robots: { index: false, follow: true },
};
```

- [ ] **Step 4: Verify the unit and production boundaries**

Run: `npx jest --runInBand app/not-found.test.tsx app/layout.test.tsx`

Then run: `npx playwright test tests/e2e/public-acquisition.spec.ts -g "unknown public URLs"`

Expected: PASS. The browser-observed response is 404, every rendered robots directive contains `noindex`, the explicit route directive contains `noindex, follow`, and no canonical link is rendered.

- [ ] **Step 5: Commit**

```bash
git add app/not-found.tsx app/not-found.test.tsx tests/e2e/public-acquisition.spec.ts
git commit -m "fix: prevent indexing of not-found pages"
```

### Task 4: Normalize noindexed-page canonicals and close the lot

**Files:**

- Modify: `app/privacy-policy/page.tsx`
- Modify: `app/cookies-policy/page.tsx`
- Modify: `app/legal-notice/page.tsx`
- Modify: `app/terms/page.tsx`
- Modify: `app/subscription-terms/page.tsx`
- Modify: `app/support/page.tsx`
- Modify: `app/privacy-policy/page.test.tsx`
- Modify: `app/cookies-policy/page.test.tsx`
- Modify: `app/legal-notice/page.test.tsx`
- Modify: `app/terms/page.test.tsx`
- Modify: `app/subscription-terms/page.test.tsx`
- Modify: `app/support/page.test.tsx`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Produces: intentional noindex metadata with no inherited homepage canonical.

- [ ] **Step 1: Add assertions that every noindexed page has no homepage canonical**

Use `expect(metadata.alternates?.canonical).not.toBe('/')` and assert the selected consistent policy: self-canonical or `undefined`.

- [ ] **Step 2: Run the page tests and observe the inherited-canonical failures**

Run: `npx jest --runInBand app/privacy-policy/page.test.tsx app/cookies-policy/page.test.tsx app/legal-notice/page.test.tsx app/support/page.test.tsx`

- [ ] **Step 3: Apply one policy to every listed route**

Prefer explicit self-canonicals because the pages are public trust resources even though they are excluded from search. Preserve `robots: { index: false, follow: true }`.

- [ ] **Step 4: Run the full Lot A gate**

Run: `npx jest --runInBand app/sitemap.test.ts app/robots.test.ts app/demo/page.test.tsx app/not-found.test.tsx app/privacy-policy/page.test.tsx app/cookies-policy/page.test.tsx app/legal-notice/page.test.tsx app/support/page.test.tsx`

Then run: `npx playwright test tests/e2e/public-acquisition.spec.ts -g "unknown public URLs"`

Then run: `npm run typecheck && npm run lint`

Expected: all commands exit 0.

- [ ] **Step 5: Update the tracker and commit**

Set Lot A to the truthful current state. Do not use `deployed` before deployment.

```bash
git add app docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "fix: align public indexation signals"
```
