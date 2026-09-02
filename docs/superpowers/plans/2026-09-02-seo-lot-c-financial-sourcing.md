# SEO Lot C: Priority Financial Content Sourcing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add honest attribution, explicit review dates and claim-level primary citations to Patriviz's priority financial content.

**Architecture:** Extend the shared marketing and calculator content contracts with structured source links rather than embedding repeated ad hoc markup in every page.

**Tech Stack:** Next.js 16, React 19, TypeScript, Jest, Testing Library

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Lot B must be merged first.
- Use exact official resource URLs and verify each source at implementation time.
- Never alter a calculator formula merely to match editorial prose.
- Separate official rules, Patriviz behavior, estimates and professional advice.

---

### Task 1: Add structured source rendering to shared SEO pages

**Files:**

- Modify: `app/_marketing/seo-page-content.ts`
- Modify: `app/_marketing/seo-pages.tsx`
- Modify: `app/_marketing/seo-pages.test.tsx`

**Interfaces:**

- Extends `SeoPageConfig` with `editorial: { lastReviewed: string; sources: ReadonlyArray<{ label: string; href: string }> }`.
- Consumes: Lot B `EditorialAttribution` and date validation.

- [ ] **Step 1: Add failing tests for attribution and source links**

Use one representative account page and assert creator wording, machine-readable date and absolute official-source links.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand app/_marketing/seo-pages.test.tsx`

- [ ] **Step 3: Extend the config and render one shared sources section**

External links must have descriptive labels. Do not force a new tab. Keep source URLs out of JSON-LD unless the schema relationship is valid.

- [ ] **Step 4: Verify representative rendering**

Run: `npx jest --runInBand app/_marketing/seo-pages.test.tsx app/_marketing/seo-route-pages.test.tsx`

- [ ] **Step 5: Commit**

```bash
git add app/_marketing
git commit -m "feat: support sourced editorial pages"
```

### Task 2: Source the tax and account-envelope pages

**Files:**

- Modify: `app/_marketing/seo-page-content.ts`
- Modify: `app/_marketing/seo-route-pages.test.tsx`

**Interfaces:**

- Produces reviewed content for `capitalGainsTracking`, `peaTracking`, `ctoTracking`, and `assuranceVieTracking`.

- [ ] **Step 1: Add failing route assertions**

For each page, assert at least one exact official source link, attribution, date and the existing primary H1/canonical.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand app/_marketing/seo-route-pages.test.tsx`

- [ ] **Step 3: Add verified primary sources and refine nearby claims**

Use AMF, Service-Public, impots.gouv.fr or BOFiP pages that directly support each statement. Avoid generic homepages and remove any claim that cannot be supported or scoped.

- [ ] **Step 4: Verify content and encoding**

Run: `npx jest --runInBand app/_marketing/seo-route-pages.test.tsx && npm run check:encoding`

- [ ] **Step 5: Commit**

```bash
git add app/_marketing/seo-page-content.ts app/_marketing/seo-route-pages.test.tsx
git commit -m "content: source priority account guidance"
```

### Task 3: Source the methodology and calculators

**Files:**

- Modify: `app/methode-calculs/page.tsx`
- Modify: `app/methode-calculs/page.test.tsx`
- Modify: `app/_calculators/performance-calculator-page.tsx`
- Modify: `app/_calculators/calculator-page.test.tsx`

**Interfaces:**

- Consumes: the shared attribution and source presentation.
- Produces: visible source and limitation sections for Method, global performance, Modified Dietz, XIRR and TWR.

- [ ] **Step 1: Add failing tests for author, review date, sources and limitations**

Assert each calculator variant names its method, distinguishes estimate from official result and contains the method's authoritative reference when one exists.

- [ ] **Step 2: Verify failure**

Run: `npx jest --runInBand app/methode-calculs/page.test.tsx app/_calculators/calculator-page.test.tsx`

- [ ] **Step 3: Add citations without changing calculation code**

Keep `lib/portfolio/public-performance-calculators.ts` unchanged unless a separately verified implementation defect is discovered. If discovered, stop and open a distinct bugfix scope.

- [ ] **Step 4: Run calculator and methodology gate**

Run: `npx jest --runInBand app/methode-calculs/page.test.tsx app/_calculators/calculator-page.test.tsx lib/portfolio/public-performance-calculators.test.ts`

- [ ] **Step 5: Run Lot C static checks and commit**

Run: `npm run typecheck && npm run lint && npm run check:encoding`

Update `docs/seo/SEO-PROGRAM-TRACKER.md`, then:

```bash
git add app components lib docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "content: add sources to financial guidance"
```
