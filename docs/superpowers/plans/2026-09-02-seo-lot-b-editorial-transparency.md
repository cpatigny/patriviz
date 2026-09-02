# SEO Lot B: Editorial Transparency Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add reusable, truthful authorship and review metadata without implying financial credentials.

**Architecture:** A typed editorial contract feeds one server-rendered component. Page content owns explicit review dates; the build timestamp is never used.

**Tech Stack:** React 19, Next.js 16, TypeScript, Testing Library, Jest

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Identify Clément Patigny as creator of Patriviz, not a financial expert.
- Reviewer data is optional and absent until a real reviewer exists.
- All visible copy remains French and UTF-8.

---

### Task 1: Define the editorial contract and component

**Files:**

- Create: `components/seo/editorial-attribution.tsx`
- Create: `components/seo/editorial-attribution.test.tsx`

**Interfaces:**

- Produces: `EditorialAttributionProps` with `author`, `authorHref`, `lastReviewed`, `reviewer?`, and `disclaimer?`.
- Produces: `EditorialAttribution(props: EditorialAttributionProps)`.

- [ ] **Step 1: Write failing tests for author-only and optional reviewer rendering**

Assert the creator wording, linked author, semantic `<time dateTime="2026-09-02">`, optional reviewer absence, and reviewer rendering only when supplied.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand components/seo/editorial-attribution.test.tsx`

Expected: FAIL because the component does not exist.

- [ ] **Step 3: Implement the narrow typed component**

Use semantic `<aside>`, `<p>`, `<Link>` and `<time>`. Do not add client state or a new UI primitive.

- [ ] **Step 4: Verify pass and accessibility-oriented queries**

Run: `npx jest --runInBand components/seo/editorial-attribution.test.tsx`

Expected: PASS with role/text queries rather than class assertions.

- [ ] **Step 5: Commit**

```bash
git add components/seo/editorial-attribution.tsx components/seo/editorial-attribution.test.tsx
git commit -m "feat: add honest editorial attribution"
```

### Task 2: Enrich the About page

**Files:**

- Modify: `app/a-propos/page.test.tsx`
- Modify: `app/a-propos/page.tsx`

**Interfaces:**

- Consumes: `EditorialAttribution` only if repetition is useful; otherwise the About page is the author destination.
- Produces: visible creator identity, product origin, editorial method, correction path, data boundary and contact path.

- [ ] **Step 1: Add failing content and metadata tests**

Assert a descriptive title, Clément Patigny, `créateur de Patriviz`, source methodology, correction/contact link and absence of `conseiller financier` or `expert financier`.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand app/a-propos/page.test.tsx`

- [ ] **Step 3: Add concise sections using existing Card and public-page patterns**

Explain who builds Patriviz, which experience is first-hand, how official sources are selected, how corrections are handled and what Patriviz does not provide.

- [ ] **Step 4: Verify the page and structured data**

Run: `npx jest --runInBand app/a-propos/page.test.tsx components/seo/json-ld-script.test.tsx`

- [ ] **Step 5: Commit**

```bash
git add app/a-propos/page.tsx app/a-propos/page.test.tsx
git commit -m "feat: clarify Patriviz editorial ownership"
```

### Task 3: Add an explicit review-date policy

**Files:**

- Create: `lib/seo/editorial-content.ts`
- Create: `lib/seo/editorial-content.test.ts`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Produces: `EDITORIAL_AUTHOR` and `parseEditorialReviewDate(value: string): string`.
- Consumes: literal ISO dates owned by page content.

- [ ] **Step 1: Write failing tests for valid and invalid dates**

Cover `2026-09-02`, malformed input and impossible dates. Invalid values must throw instead of silently displaying a build date.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand lib/seo/editorial-content.test.ts`

- [ ] **Step 3: Implement validation without type assertions on untrusted values**

Return the validated ISO date and document responsibility with JSDoc.

- [ ] **Step 4: Run Lot B gate**

Run: `npx jest --runInBand components/seo/editorial-attribution.test.tsx lib/seo/editorial-content.test.ts app/a-propos/page.test.tsx`

Then run: `npm run typecheck && npm run lint && npm run check:encoding`

- [ ] **Step 5: Update tracker and commit**

```bash
git add lib/seo docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "feat: define editorial review metadata"
```
