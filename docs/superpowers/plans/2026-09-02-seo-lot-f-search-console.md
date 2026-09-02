# SEO Lot F: Search Console Measurement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish trustworthy Google Search Console baselines and use them for consolidation or expansion decisions after a 28-day observation window.

**Architecture:** Keep credentials outside Git and record only aggregated, non-sensitive findings in the tracker. Human-controlled Google verification precedes any API automation.

**Tech Stack:** Google Search Console, sitemap submission, optional Google Search Console API, Markdown reporting

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Never commit credentials, verification tokens or raw user-level analytics data.
- Google account linking and permission grants remain user-controlled.
- Do not make page consolidation decisions before 28 comparable days of data.
- Separate branded and non-branded queries when possible.

---

### Task 1: Establish Search Console ownership and sitemap visibility

**Files:**

- Create: `docs/seo/search-console-runbook.md`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`
- Modify: `.env.example` only if a later approved API integration adds environment variables

**Interfaces:**

- Produces: a repeatable, credential-free setup and export procedure.

- [ ] **Step 1: Document the user-controlled domain-property verification flow**

Use DNS verification for `patriviz.com` when available. Record that DNS changes happen outside the repository and require action-time confirmation if performed through a browser.

- [ ] **Step 2: Submit and verify `https://patriviz.com/sitemap.xml`**

Record submission date, discovered URLs, processing status and any reported errors in the tracker without storing account identifiers.

- [ ] **Step 3: Define the baseline export**

Specify date range, country France, device split, page dimension, query dimension, branded/non-branded rule, clicks, impressions, CTR and average position.

- [ ] **Step 4: Commit the runbook and truthful tracker state**

```bash
git add docs/seo/search-console-runbook.md docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "docs: define Search Console measurement runbook"
```

### Task 2: Record the pre-change baseline

**Files:**

- Create: `docs/seo/search-console-baseline.md`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Produces: aggregated baseline tables; raw exports stay in an ignored local directory.

- [ ] **Step 1: Export at least 28 complete days when available**

If fewer days exist, label the baseline provisional and record the exact range.

- [ ] **Step 2: Build query-to-page overlap tables**

Cover home/manual/no-bank, wealth/dashboard, portfolio/PEA/CTO, and gains/method/calculator groups. Include clicks, impressions, CTR and position per query-page pair.

- [ ] **Step 3: Record index coverage and field CWV**

Use Search Console page indexing and Core Web Vitals reports. Do not replace field INP with Lighthouse TBT.

- [ ] **Step 4: Commit aggregated findings**

```bash
git add docs/seo/search-console-baseline.md docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "docs: record organic search baseline"
```

### Task 3: Run the 28-day post-deployment review

**Files:**

- Create: `docs/seo/search-console-review.md`
- Modify: `docs/seo/SEO-PROGRAM-TRACKER.md`

**Interfaces:**

- Consumes: baseline filters and deployed-lot dates.
- Produces: evidence-backed keep/rewrite/merge/redirect/expand recommendations.

- [ ] **Step 1: Re-export the same dimensions and filters after 28 comparable days**

Exclude incomplete dates and annotate deployments or incidents that break comparability.

- [ ] **Step 2: Compare outcomes without claiming causation from correlation alone**

Report changes in non-branded clicks, impressions, CTR, position, indexed pages and CWV. Identify confounders and small-sample limitations.

- [ ] **Step 3: Decide each suspected overlap group**

Choose `keep`, `rewrite`, `merge + redirect`, or `no action`. Every merge or redirect recommendation must cite the query/page table that supports it and becomes a separate approved implementation scope.

- [ ] **Step 4: Propose the next content cluster only when demand and product relevance are demonstrated**

Do not create a mass-content calendar. Prefer one cluster with primary sources, a clear user job and a measurable conversion path.

- [ ] **Step 5: Mark measured lots and commit**

```bash
git add docs/seo/search-console-review.md docs/seo/SEO-PROGRAM-TRACKER.md
git commit -m "docs: review measured SEO outcomes"
```
