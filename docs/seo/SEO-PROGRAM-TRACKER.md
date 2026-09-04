# Patriviz SEO Improvement Program Tracker

Authoritative delivery record for the six-lot SEO improvement program described in
[`docs/superpowers/specs/2026-09-02-seo-improvement-program-design.md`](../superpowers/specs/2026-09-02-seo-improvement-program-design.md).

## Status vocabulary

The allowed lot states are: `not started`, `in progress`, `blocked`, `deployed`,
and `measured`. A lot is `deployed` only after staging or production deployment
is recorded; it is `measured` only after its observation window and results are
documented.

## Program baseline — 2 September 2026

The production audit baseline recorded:

- 19 sitemap URLs return HTTP 200 and are server-rendered, canonical and indexable.
- Public pages have one H1, substantial content, explicit internal-link clusters,
  parsable JSON-LD, and robots exclusions for authenticated/private areas.
- Desktop Lighthouse performance: 100/100 in the sampled run.
- Mobile Lighthouse performance: 75/100, LCP 4.3 seconds, TBT 410 ms (laboratory
  data; TBT is not INP).
- Anonymous public responses receive Auth.js cookies and `private, no-store`
  cache directives.
- Financial pages lack visible editorial attribution, review dates and primary
  sources.
- `/demo` is indexable and canonical but absent from the sitemap.
- A real 404 response inherits `index, follow` and the homepage canonical.

The worktree baseline produced 368 passing Jest suites and one unrelated timeout
in `app/accounts/[accountId]/_components/positions-section.test.tsx`. This
timeout predates the SEO program and must not be attributed to a lot.

## Delivery tracker

| Lot                                                             | Status      | Branch/PR                                           | Acceptance                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Deployment   | Measurement                                                                                                                                                                                                             | Notes                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------- | ----------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lot A — Indexation and Canonical Hygiene                        | in progress | `codex/seo-roadmap` / PR #174 merged into `staging` | `/demo` appears exactly once in the generated sitemap and remains self-canonical; unknown URLs return HTTP 404 with `noindex, follow` and no canonical link in resolved HTML; authenticated/private routes remain outside the sitemap and are disallowed by `robots.txt`; public legal/support pages remain outside the sitemap and expose `noindex, follow` with explicit self-referential canonicals; metadata, sitemap, robots, production-HTML 404 and public acquisition tests pass. | Not deployed | Search Console indexed-page status: unknown (Google Search Console required). Organic impressions, clicks, CTR and average position: unknown (Google Search Console required).                                          | PR #174 was merged into `staging`; deployment is not evidenced and measurement remains unknown.                                                                                                                                                          |
| Lot B — Editorial Transparency Foundation                       | in progress | `codex/seo-lot-b` / PR #175 merged into `staging`   | Reusable server-rendered attribution is accessible; `/a-propos` identifies the creator, product origin, editorial method, corrections and contact path; no regulated-expertise claim; author-only, reviewer and absent-reviewer states are tested.                                                                                                                                                                                                                                        | Not deployed | Organic impressions, clicks, CTR and average position: unknown (Google Search Console required).                                                                                                                        | PR #175 was merged into `staging` before Lot C began; deployment is not evidenced and measurement remains unknown.                                                                                                                                       |
| Lot C — Priority Financial Content Sourcing                     | in progress | `codex/seo-lot-c` / PR #176 merged into `staging`   | `/methode-calculs`, `/suivi-plus-values`, performance/Modified Dietz/XIRR/TWR calculators, `/suivi-pea`, `/suivi-cto` and `/suivi-assurance-vie` show honest attribution and explicit review dates; material claims have nearby exact primary citations; calculations and limitations remain consistent; no FAQ rich-result promise or unsupported financial claim is introduced.                                                                                                         | Not deployed | Organic impressions, clicks, CTR and average position: unknown (Google Search Console required).                                                                                                                        | PR #176 is merged into `staging`; deployment is not evidenced and measurement remains unknown.                                                                                                                                                           |
| Lot D — Public Performance and Caching                          | in progress | `codex/seo-lot-d` / PR #177 merged into `staging`   | 5 comparable mobile Lighthouse runs establish the local-production baseline and 5 comparable post-change runs measure the result; the consent notice is server-rendered from the versioned cookie status and PostHog is absent from the initial route until consent is granted; navigation, consent semantics, PostHog privacy settings and Sentry remain covered; CLS ≤ 0.1; TBT remains laboratory-only and INP uses field data.                                                        | Not deployed | Local lab median after optimization: LCP 4.29 s, CLS 0.000, TBT 276 ms, against 5.31 s / 0.000 / 426 ms before. Field INP/Core Web Vitals: unknown (CrUX/Search Console required).                                      | PR #177 is merged into `staging`; no production deployment evidence is recorded. LCP improved 19.3% but missed the <2.5 s target. No CDN cache, CSP or Sentry change is claimed.                                                                         |
| Lot E — Metadata and JSON-LD Consistency                        | in progress | `codex/seo-lot-e` / PR #178 merged into `staging`   | Every indexable public page has a unique title, description, H1 and canonical; intent matrix tests pass; JSON-LD parses with shared Organization, WebSite and SoftwareApplication identifiers and no fabricated ratings, reviews, credentials or profiles; local representative rendering tests pass. Schema.org Validator and Google Rich Results Test remain pending against a deployment containing the merged changes.                                                                | Not deployed | Organic impressions, clicks, CTR and average position: unknown (Google Search Console required).                                                                                                                        | PR #178 is merged into `staging`; production deployment and third-party validation are not evidenced. Sitemap `lastModified` remains absent because no maintained date source covers every emitted URL.                                                  |
| Lot F — Search Console Measurement and Evidence-Based Expansion | in progress | `codex/seo-lot-f` / PR not opened                   | Domain and sitemap are verified in Google Search Console; baseline filters and source are recorded; query/page overlap reports use actual evidence; changes are observed for at least 28 days before consolidation or expansion decisions; branded/non-branded impact is separated where possible; Core Web Vitals conclusions use field data, not a single Lighthouse run.                                                                                                               | Not deployed | Aggregate baseline recorded for Web search in France, 4–31 August 2026: 10 clicks, 478 impressions, 2.09% CTR and average position 19.14. Exhaustive query/page coverage and the post-deployment review remain pending. | Domain property and successful sitemap are observed. Three suspected overlap groups lack comparable pair exports and all captured pairs lack average position; no merge, redirect or `noindex` decision is permitted from this partial overlap evidence. |

## Search Console setup evidence

The property selector was observed as `patriviz.com`, without a protocol or path,
which establishes the Domain-property scope used for this baseline. The original
DNS verification action and token are intentionally not retained.

| Observed on | Sitemap URL                        | Submitted  | Last read  | Status  | Discovered pages | Discovered videos | Source and limitations                                                                                                                 |
| ----------- | ---------------------------------- | ---------- | ---------- | ------- | ---------------: | ----------------: | -------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-09-03  | `https://patriviz.com/sitemap.xml` | 2026-08-31 | 2026-08-31 | Success |               19 |                 0 | User-provided Search Console capture; no account identifier retained. The sitemap capture alone does not show the verification method. |

## KPI register

Unavailable values remain `unknown`; the table distinguishes the 2 September
audit, the 3 September Search Console observations and future post-deployment
measurement. No guessed traffic targets are recorded.

| KPI                              | Baseline / observation  | Source / condition                                    |
| -------------------------------- | ----------------------- | ----------------------------------------------------- |
| Sitemap URLs returning HTTP 200  | 19                      | Production audit                                      |
| Desktop Lighthouse performance   | 100/100 (sampled run)   | Lighthouse laboratory measurement                     |
| Mobile Lighthouse performance    | 75/100 (sampled run)    | Lighthouse laboratory measurement                     |
| Mobile LCP                       | 4.3 s (sampled run)     | Lighthouse laboratory measurement                     |
| Mobile TBT                       | 410 ms (sampled run)    | Lighthouse laboratory measurement; never label as INP |
| Lot D mobile lab LCP             | 5.31 s (median, 5 runs) | Local production build; 3 Sep 2026                    |
| Lot D mobile lab CLS             | 0.000 (median, 5 runs)  | Local production build; 3 Sep 2026                    |
| Lot D mobile lab TBT             | 426 ms (median, 5 runs) | Local production build; never label as INP            |
| Lot D post-change mobile score   | 79 (median, 5 runs)     | Comparable local production build; 3 Sep 2026         |
| Lot D post-change mobile LCP     | 4.29 s (median, 5 runs) | Comparable local production build; target missed      |
| Lot D post-change mobile CLS     | 0.000 (median, 5 runs)  | Comparable local production build; threshold met      |
| Lot D post-change mobile TBT     | 276 ms (median, 5 runs) | Comparable local production build; never label as INP |
| Lot D post-change transfer       | 489 807 o (median)      | Comparable local production build; 3 Sep 2026         |
| Field INP / Core Web Vitals      | unknown                 | Insufficient CrUX usage data on mobile and desktop    |
| GSC Web clicks                   | 10                      | France, all devices, 4–31 Aug 2026                    |
| GSC Web impressions              | 478                     | France, all devices, 4–31 Aug 2026                    |
| GSC Web CTR                      | 2.09%                   | France, all devices, 4–31 Aug 2026                    |
| GSC Web average position         | 19.14                   | France, all devices, 4–31 Aug 2026                    |
| Search Console indexed pages     | 14                      | Page indexing report updated 28 Aug 2026              |
| Search Console non-indexed pages | 48                      | Page indexing report updated 28 Aug 2026              |

## Decision log

| Date       | Decision                                                                                                                     | Rationale / impact                                                                                                                                                                                                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-09-02 | Establish one versioned tracker before indexation changes.                                                                   | Makes delivery, deployment and measurement state auditable across all six independently reviewable lots.                                                                                                                                                                                        |
| 2026-09-02 | Keep `/demo` as a public, indexable acquisition page and add it to the sitemap.                                              | It is a canonical public acquisition route, not an authenticated dashboard route.                                                                                                                                                                                                               |
| 2026-09-02 | Keep authenticated/private routes outside the sitemap and disallowed by `robots.txt`.                                        | This records the existing crawler-access policy without claiming that every private page received new metadata or `nofollow` behavior in Lot A.                                                                                                                                                 |
| 2026-09-02 | Give public legal and support pages explicit self-referential canonicals while keeping `noindex, follow`.                    | These public trust resources should not inherit the homepage canonical even though they are excluded from search indexing.                                                                                                                                                                      |
| 2026-09-02 | Do not consolidate potentially overlapping acquisition pages before Search Console evidence.                                 | Apparent query overlap is a hypothesis without Search Console, GA4, keyword-volume or backlink data.                                                                                                                                                                                            |
| 2026-09-02 | Preserve the unrelated Jest timeout as a known baseline limitation.                                                          | The timeout in `app/accounts/[accountId]/_components/positions-section.test.tsx` predates SEO work and must not be disguised as a lot regression.                                                                                                                                               |
| 2026-09-03 | Record the five-run local-production Lighthouse reference before cache/authentication changes.                               | Median LCP is 5.31 s, CLS 0.000 and TBT 426 ms; field INP remains unknown and no deployment is asserted.                                                                                                                                                                                        |
| 2026-09-03 | Server-render pending consent and load PostHog only after valid consent, then repeat five comparable runs.                   | Median LCP improves to 4.29 s and TBT to 276 ms while CLS remains 0.000; the <2.5 s LCP target is explicitly missed, and no field result is claimed.                                                                                                                                            |
| 2026-09-03 | Keep sitemap entries undated until every emitted URL has a maintained editorial update source.                               | Lot B review dates cover only reviewed editorial content, not the complete sitemap; emitting partial or guessed `lastModified` values would be misleading.                                                                                                                                      |
| 2026-09-03 | Validate Lot E JSON-LD locally first; defer third-party checks to a Preview/staging deployment containing `codex/seo-lot-e`. | At decision time, staging did not yet include Lot E. PR #178 has since been merged; the external validation targets remain the deployed Preview/staging URLs for `/`, `/a-propos`, `/methode-calculs` and `/calculateur-performance-portefeuille`, and no validator outcome is claimed yet.     |
| 2026-09-03 | Start Lot F with a credential-free, user-controlled Search Console procedure.                                                | Domain verification and DNS changes remain owner actions; KPI values stay `unknown` until observed exports exist, and consolidation decisions remain gated by 28 comparable days.                                                                                                               |
| 2026-09-03 | Record the observed Search Console sitemap result without inferring property verification.                                   | The supplied capture shows `https://patriviz.com/sitemap.xml` as successful, submitted and last read on 31 August 2026, with 19 pages and 0 videos discovered. It does not prove a Domain property or DNS verification.                                                                         |
| 2026-09-03 | Record a 28-day Search Console baseline without making a consolidation decision.                                             | The owner-provided export covers Web search in France from 4–31 August 2026. The query rows do not expose 7 of 10 clicks because of anonymization and/or result truncation, and pair-level evidence is incomplete, so overlap remains a hypothesis pending a comparable post-deployment review. |

## Known limitations and dependencies

- The Search Console aggregate baseline is now available. GA4, CrUX field data,
  keyword volume and complete backlink data remain unavailable; only KPI values
  depending on those missing sources remain unknown.
- Laboratory Lighthouse values are not field Core Web Vitals and TBT must not be
  reported as INP.
- The post-change local median LCP remains 4.29 s. Its text LCP, React/Sentry
  JavaScript and render-blocking CSS are documented residuals, not a successful
  claim against the 2.5 s target.
- Deployment dates and PR identifiers remain blank until each lot reaches staging
  or production.
- The Schema.org Validator and Google Rich Results Test must be run against the
  Preview/staging URLs for `/`, `/a-propos`, `/methode-calculs` and
  `/calculateur-performance-portefeuille` after the Lot E branch is deployed.
- The supplied Search Console interface shows the Domain property `patriviz.com`
  and a successful sitemap. The underlying DNS verification operation was not
  independently observed; no token, raw export or account data is retained in
  the repository.
- The Search Console query rows do not expose 7 of 10 baseline clicks and 205 of
  478 impressions because of anonymization and/or result truncation. Field Core
  Web Vitals and INP remain unknown because CrUX reports insufficient usage data
  for both mobile and desktop.
- The query/page sub-deliverable is incomplete: three suspected overlap groups
  lack comparable pair exports, and average position is absent from every
  captured pair. Completing it requires exports with Web, France and 4–31 August
  2026 filters that expose clicks, impressions, CTR and position by query/page.
- All public copy must remain readable UTF-8 French and must not present Clément
  Patigny as a financial expert, adviser or regulated professional.
