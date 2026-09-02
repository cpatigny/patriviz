# Patriviz SEO Program Implementation Index

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the approved Patriviz SEO program as six isolated, measurable lots.

**Architecture:** One master tracker records delivery and measurement state. Each lot has its own implementation plan, branch, PR to `staging`, acceptance gate and post-deployment entry.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Jest, Playwright, Vercel, Google Search Console

**Spec:** `docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`

## Global Constraints

- Never present Clément Patigny as a financial expert, adviser or regulated professional.
- Never invent reviews, ratings, credentials, customers, usage statistics or recognition.
- Do not merge, redirect or noindex overlapping pages without Search Console evidence.
- Every lot updates `docs/seo/SEO-PROGRAM-TRACKER.md` in its PR.
- Every implementation branch starts from the current `origin/staging` and targets `staging`.
- TBT is laboratory data and must never be labeled INP.
- Preserve UTF-8 French copy, accessibility, authentication security and analytics consent.

---

## Delivery order

- [ ] **Lot A:** `2026-09-02-seo-lot-a-indexation.md`
- [ ] **Lot B:** `2026-09-02-seo-lot-b-editorial-transparency.md`
- [ ] **Lot C:** `2026-09-02-seo-lot-c-financial-sourcing.md`
- [ ] **Lot D:** `2026-09-02-seo-lot-d-public-performance.md`
- [ ] **Lot E:** `2026-09-02-seo-lot-e-metadata-schema.md`
- [ ] **Lot F:** `2026-09-02-seo-lot-f-search-console.md`

Lot F data collection may start as soon as access exists. Decisions based on that data remain gated by a 28-day observation window.

## Program completion gate

- [ ] All six tracker rows have a terminal delivery status.
- [ ] All deployed lots contain their staging or production verification evidence.
- [ ] Financial pages show honest authorship, dates and primary sources.
- [ ] Indexation signals are consistent for the demo, 404 and utility pages.
- [ ] Mobile performance has a repeatable baseline and post-change comparison.
- [ ] Search Console, rather than intuition, supports consolidation or expansion decisions.
