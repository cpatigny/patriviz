# SEO Lot E: Metadata and JSON-LD Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give each acquisition page a distinct search intent and connect Patriviz schema entities with truthful stable identifiers.

**Architecture:** Centralize site entity IDs and intent metadata in narrow SEO modules, then consume them from existing page/config builders.

**Tech Stack:** Next.js Metadata API, TypeScript, JSON-LD, Jest

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Lots B and C land first so dates and author relations are stable.
- No title rewrite is justified as a ranking guarantee.
- No review, rating, logo or social profile is added without visible verified evidence.

---

### Task 1: Encode the intent-to-URL matrix

**Files:**

- Create: `lib/seo/public-page-intents.ts`
- Create: `lib/seo/public-page-intents.test.ts`
- Modify: `app/_marketing/seo-page-content.ts`
- Modify: calculator metadata builders and tests

**Interfaces:**

- Produces: `PUBLIC_PAGE_INTENTS`, keyed by indexable route, with `primaryIntent`, `jobToBeDone`, `title`, and `description`.

- [ ] **Step 1: Write failing uniqueness and length-guidance tests**

Assert every indexable acquisition route has one entry, titles are unique, non-empty and normally at most 60 characters, with an explicit documented exception mechanism rather than silent truncation.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand lib/seo/public-page-intents.test.ts`

- [ ] **Step 3: Define the complete matrix and consume it from metadata builders**

Differentiate home brand promise, manual method, no-bank privacy, dashboard product preview, envelope tracking and calculation intent.

- [ ] **Step 4: Run all public metadata tests**

Run: `npx jest --runInBand lib/seo/public-page-intents.test.ts app/_marketing/seo-route-pages.test.tsx app/_calculators/calculator-page.test.tsx app/a-propos/page.test.tsx app/demo/page.test.tsx`

- [ ] **Step 5: Commit**

```bash
git add lib/seo app
git commit -m "seo: distinguish public page intents"
```

### Task 2: Centralize stable schema entity identifiers

**Files:**

- Create: `lib/seo/schema-entities.ts`
- Create: `lib/seo/schema-entities.test.ts`
- Modify: `app/page.tsx`
- Modify: `app/page.test.tsx`
- Modify: `app/a-propos/page.tsx`
- Modify: `app/a-propos/page.test.tsx`

**Interfaces:**

- Produces: `SCHEMA_ENTITY_IDS.organization`, `.website`, `.software` with absolute Patriviz URLs.

- [ ] **Step 1: Write failing identifier and relationship tests**

Assert exact IDs, `WebSite.publisher.@id`, `SoftwareApplication.publisher.@id`, AboutPage relationship, and absence of `aggregateRating`/`review`.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand lib/seo/schema-entities.test.ts app/page.test.tsx app/a-propos/page.test.tsx`

- [ ] **Step 3: Implement constants and connect existing JSON-LD graphs**

Use:

```ts
export const SCHEMA_ENTITY_IDS = {
  organization: 'https://patriviz.com/#organization',
  website: 'https://patriviz.com/#website',
  software: 'https://patriviz.com/#software',
} as const;
```

- [ ] **Step 4: Verify schema tests**

Run: `npx jest --runInBand components/seo/json-ld-script.test.tsx lib/seo/schema-entities.test.ts app/page.test.tsx app/a-propos/page.test.tsx`

- [ ] **Step 5: Commit**

```bash
git add lib/seo app/page.tsx app/page.test.tsx app/a-propos
git commit -m "seo: connect Patriviz schema entities"
```

### Task 3: Validate and close metadata/schema work

**Files:**

- Modify: `app/sitemap.ts` and tests only if truthful editorial `lastModified` dates are wired
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Consumes: explicit Lot B review dates.

- [ ] **Step 1: Decide whether sitemap dates can be maintained truthfully**

If the dates map directly to reviewed content, add `lastModified`. Otherwise leave them absent. Remove `priority` and `changeFrequency` only if the simpler shape is adopted consistently in tests.

- [ ] **Step 2: Validate representative production JSON-LD**

Run the Schema.org validator and Google Rich Results Test against staging for homepage, About, method and one calculator. Record URLs and outcomes in the tracker; do not automate submission or transmit private data.

- [ ] **Step 3: Run Lot E gate**

Run: `npm run typecheck && npm run lint && npm run check:encoding`

Then run all sitemap, homepage, About, marketing and calculator SEO tests.

- [ ] **Step 4: Update tracker and commit**

```bash
git add app lib/seo docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "seo: finalize metadata and entity consistency"
```
