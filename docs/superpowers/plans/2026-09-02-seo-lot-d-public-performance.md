# SEO Lot D: Public Performance and Caching Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve anonymous marketing-page caching and mobile LCP without weakening authentication, analytics consent or observability.

**Architecture:** First separate public security/rate-limit handling from session-dependent personalization in a dedicated design checkpoint. Then implement the smallest routing and header change supported by tests and repeated measurements.

**Tech Stack:** Next.js 16, Auth.js 5 beta, Vercel, Jest, Playwright, Lighthouse

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Run systematic debugging before changing proxy/auth behavior.
- Preserve host validation, CSP nonces, rate limiting, protected-route redirects and admin security.
- Preserve consent gating for PostHog and privacy safeguards for Sentry.
- Report Lighthouse medians, not the best run.

---

### Task 1: Capture a reproducible performance baseline

**Files:**

- Create: `docs/seo/performance-baseline.md`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Produces: 3 to 5 mobile Lighthouse JSON artifacts outside Git plus a committed summary containing median LCP, FCP, TBT, CLS, transfer size and test conditions.

- [ ] **Step 1: Build and start the production application with documented test environment values**

Run the normal production build/start workflow. Do not read or print real `.env` values.

- [ ] **Step 2: Run five mobile Lighthouse measurements with identical settings**

Record Lighthouse version, viewport, throttling mode, URL and timestamp. Store generated JSON under ignored `artifacts/seo/`.

- [ ] **Step 3: Identify the actual LCP element and largest main-thread contributors**

Document selector/element, resource, render delay, unused-JS candidates and blocking CSS. Do not infer INP.

- [ ] **Step 4: Commit only the summary and tracker state**

```bash
git add docs/seo/performance-baseline.md docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "docs: capture public performance baseline"
```

### Task 2: Design the public/auth boundary

**Files:**

- Create: `docs/superpowers/specs/public-auth-cache-boundary-design.md`
- Inspect: `proxy.ts`
- Inspect: `auth.ts`
- Inspect: `components/app/public-header-server.tsx`
- Inspect: `lib/auth/app-shell-runtime.ts`

**Interfaces:**

- Produces: an approved design deciding how anonymous public pages avoid session work while signed-in navigation remains correct.

- [ ] **Step 1: Trace why public requests emit Auth.js cookies and `private, no-store`**

Use response headers and call-path evidence. Distinguish proxy wrapping from `PublicHeaderServer` session lookup.

- [ ] **Step 2: Compare three options**

Evaluate: targeted proxy matchers, anonymous static header with client/session enhancement, and a cacheable shell with isolated dynamic user menu. Include security, UX, cache and complexity trade-offs.

- [ ] **Step 3: Obtain user approval before implementation**

The approved design must name exact route groups, public behavior, signed-in behavior and fallback behavior. Stop before code until approved.

- [ ] **Step 4: Commit the approved design**

```bash
git add docs/superpowers/specs/*public-auth-cache-boundary-design.md
git commit -m "docs: design cacheable public auth boundary"
```

### Task 3: Implement the approved boundary with TDD

**Files:**

- Modify: `proxy.test.ts`
- Modify: `proxy.ts`
- Modify: `components/app/public-header-server.tsx`
- Modify: `components/app/public-header-server.test.tsx`
- Modify: auth/analytics tests named by the approved design

**Interfaces:**

- Produces: public anonymous responses without avoidable session cookies or private no-store policy, subject to the approved design.

- [ ] **Step 1: Add failing anonymous-public and protected-route regression tests**

Assert the exact chosen public behavior plus unchanged CSP, host allowlist, rate limit and protected redirects.

- [ ] **Step 2: Verify the focused tests fail for the intended reason**

Run: `npx jest --runInBand proxy.test.ts components/app/public-header-server.test.tsx`

- [ ] **Step 3: Implement the smallest approved route/session boundary**

Do not relax host validation, CSRF, authorization or private-route controls.

- [ ] **Step 4: Run security and analytics regression slices**

Run: `npx jest --runInBand proxy.test.ts components/app/public-header-server.test.tsx components/analytics/analytics-consent-manager.test.tsx tests/architecture/posthog-import-boundary.test.ts`

- [ ] **Step 5: Commit**

```bash
git add proxy.ts proxy.test.ts components lib tests
git commit -m "perf: make anonymous marketing routes cacheable"
```

### Task 4: Reduce mobile main-thread and LCP cost

**Files:**

- Modify: `app/page.tsx`
- Modify: `app/_marketing/landing-hero.tsx`
- Modify: `app/_marketing/landing-product-preview.tsx`
- Modify: `components/analytics/analytics-page-view.tsx`
- Modify: `app/page.test.tsx`
- Modify: `components/analytics/analytics-page-view.test.tsx`
- Modify: `docs/seo/performance-baseline.md`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Consumes: baseline test conditions.
- Produces: comparable post-change medians.

- [ ] **Step 1: Add regression coverage before changing component loading**

Protect visible hero content, CTA analytics semantics, consent behavior and connected navigation affected by the selected optimization.

- [ ] **Step 2: Apply one optimization at a time**

Prioritize reducing hydration, unused marketing JavaScript and render-blocking work. Do not defer Sentry/PostHog without their relevant tests.

- [ ] **Step 3: Run type, lint and full relevant tests**

Run: `npm run typecheck && npm run lint` plus every test slice affected by the trace-driven edits.

- [ ] **Step 4: Repeat five Lighthouse runs and compare medians**

Target median mobile LCP below 2.5 s and CLS at or below 0.1. Record the actual outcome even if the target is missed.

- [ ] **Step 5: Update tracker and commit**

```bash
git add app components lib tests docs/seo
git commit -m "perf: reduce public mobile rendering cost"
```
