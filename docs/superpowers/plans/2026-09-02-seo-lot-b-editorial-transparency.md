# SEO Lot B: Editorial Transparency Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add reusable, truthful authorship and review metadata without implying financial credentials.

**Architecture:** Page content owns literal review dates and the server-rendered attribution component validates every date through `parseEditorialReviewDate` before it reaches `<time>`. The parser is therefore part of the production rendering path, not a standalone helper used only by tests; the build timestamp is never used.

**Tech Stack:** React 19, Next.js 16, TypeScript, Testing Library, Jest

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Identify Clément Patigny as creator of Patriviz, not a financial expert.
- Reviewer data is optional and absent until a real reviewer exists.
- All visible copy remains French and UTF-8.

---

### Task 1: Define and test the review-date policy

**Files:**

- Create: `lib/seo/editorial-content.ts`
- Create: `lib/seo/editorial-content.test.ts`

**Interfaces:**

- Produces: `EDITORIAL_AUTHOR = { name: 'Clément Patigny', href: APP_ROUTES.about, role: 'créateur de Patriviz' }`.
- Produces: `parseEditorialReviewDate(value: string): string`, which returns the unchanged valid `YYYY-MM-DD` value and throws `Invalid editorial review date: <value>` for malformed or impossible calendar dates.
- Reuses: `isValidDateOnlyString` from `lib/validation/date-only.ts`; do not duplicate Gregorian date parsing.

- [ ] **Step 1: Write failing parser tests**

Cover the valid literal `2026-09-02`, malformed input `02/09/2026`, and impossible dates `2026-02-30` and `2025-02-29`. Assert the exact returned ISO value and the explicit error message; never substitute the build date or current clock.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand lib/seo/editorial-content.test.ts`

Expected: FAIL because the parser module does not exist.

- [ ] **Step 3: Implement the parser and author constant**

Call `isValidDateOnlyString(value)` and throw on `false`; return `value` only after validation. Add the repository-required file overview and JSDoc for the exported parser.

- [ ] **Step 4: Verify the policy**

Run: `npx jest --runInBand lib/seo/editorial-content.test.ts lib/validation/date-only.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/seo/editorial-content.ts lib/seo/editorial-content.test.ts
git commit -m "feat: define editorial review metadata"
```

### Task 2: Define the editorial contract and wire date validation into rendering

**Files:**

- Create: `components/seo/editorial-attribution.tsx`
- Create: `components/seo/editorial-attribution.test.tsx`

**Interfaces:**

- Produces: `EditorialAttributionProps` with `author: { name: string; href: string; role: string }`, `lastReviewed: string`, `reviewer?: { name: string; role: string }`, and `disclaimer?: string`.
- Produces: `EditorialAttribution(props: EditorialAttributionProps)`.
- Consumes in production: `parseEditorialReviewDate(lastReviewed)` before rendering `<time dateTime={validatedDate}>`; no direct, unvalidated `lastReviewed` value may reach the `dateTime` attribute.

- [ ] **Step 1: Write failing component and integration tests**

Assert the creator wording, linked author, semantic `<time dateTime="2026-09-02">`, optional reviewer absence, and reviewer rendering only when supplied. Add one invalid-date test that renders with `lastReviewed="2026-02-30"` and expects `Invalid editorial review date: 2026-02-30`; this test specifically proves the parser is wired to the component rather than left unused.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand components/seo/editorial-attribution.test.tsx`

Expected: FAIL because the component does not exist.

- [ ] **Step 3: Implement the narrow server component**

Use semantic `<aside>`, `<p>`, `<Link>` and `<time>`. Import and call `parseEditorialReviewDate` inside the component before formatting the visible French date. Do not add client state or a new UI primitive.

- [ ] **Step 4: Verify rendering and validation**

Run: `npx jest --runInBand components/seo/editorial-attribution.test.tsx lib/seo/editorial-content.test.ts`

Expected: PASS with accessibility-oriented queries and the invalid-date integration assertion.

- [ ] **Step 5: Commit**

```bash
git add components/seo/editorial-attribution.tsx components/seo/editorial-attribution.test.tsx
git commit -m "feat: add honest editorial attribution"
```

### Task 3: Enrich the About page and close the foundation lot

**Files:**

- Modify: `app/a-propos/page.test.tsx`
- Modify: `app/a-propos/page.tsx`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Consumes: `EDITORIAL_AUTHOR` for the exact creator identity and role. The About page is the author destination; it does not need to render `EditorialAttribution` unless the page itself gains dated editorial claims.
- Produces: visible creator identity, product origin, editorial method, correction path, data boundary and contact path.

- [ ] **Step 1: Add failing content and metadata tests**

Assert a descriptive title, Clément Patigny, `créateur de Patriviz`, source methodology, correction/contact link and absence of `conseiller financier` or `expert financier`.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand app/a-propos/page.test.tsx`

- [ ] **Step 3: Add concise sections using existing Card and public-page patterns**

Explain who builds Patriviz, which experience is first-hand, how exact official sources are selected, how corrections are handled and what Patriviz does not provide.

- [ ] **Step 4: Run Lot B gate**

Run: `npx jest --runInBand components/seo/editorial-attribution.test.tsx lib/seo/editorial-content.test.ts lib/validation/date-only.test.ts app/a-propos/page.test.tsx components/seo/json-ld-script.test.tsx`

Then run: `npm run typecheck && npm run lint && npm run check:encoding`

- [ ] **Step 5: Update tracker and commit**

```bash
git add app/a-propos components/seo lib/seo docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "feat: clarify Patriviz editorial ownership"
```
