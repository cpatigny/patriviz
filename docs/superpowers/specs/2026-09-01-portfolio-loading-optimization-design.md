# Portfolio Loading Optimization Design

## Context

The visual redesign reduced the amount of information shown simultaneously on
the dashboard and account-detail routes. The server loaders still start many of
the queries required by the former all-at-once layouts, including queries for
inactive tabs and fallback calculations that are unnecessary when materialized
aggregates are complete.

The optimization must preserve every business rule, financial calculation,
warning, onboarding condition, permission, billing limit, URL, and mutation
flow. It changes only when existing data is queried and streamed.

## Goals

- Reduce time to useful content on `/dashboard` and `/accounts/[accountId]`.
- Avoid starting database reads for content that is not currently visible.
- Prefer complete materialized aggregates and use historical rows only as a
  correctness fallback.
- Keep the existing skeleton language while limiting each skeleton to the
  region that is actually loading.
- Preserve server-rendered authorization and account ownership checks.
- Measure query starts and loader behavior with deterministic tests.

## Non-goals

- No change to financial formulas, aggregate invalidation, or mutation logic.
- No Prisma migration in the first implementation phase.
- No client-side cache framework or new runtime dependency.
- No removal of fallback calculations for missing, stale, or incoherent
  aggregates.
- No speculative prefetch of every account-detail tab.

## Approach

Use conditional server loaders with narrow result contracts. Shared route data
remains promise-based so independent visible regions stream concurrently, but
expensive reads become lazy factories and are invoked only by a consumer that
needs them. Aggregate-first loaders return as soon as their persisted payload is
complete. Historical calculation rows are loaded only after that decision.

This approach is preferred over adding new aggregate columns immediately. The
current account, profile, and timeline aggregates already contain the KPI,
allocation, annual-performance, and chart data needed for most successful
requests. Measurements after the refactor will determine whether a later YTD
period aggregate is justified.

## Dashboard data flow

### Route shell

The route continues to authenticate and resolve the profile before rendering.
The onboarding decision remains server-owned. Existing setup counts may run in
parallel and are not part of the first optimization unless measurements show
that they dominate route latency.

### Cockpit

Split the cockpit data into three narrow concerns:

1. KPI data from current account/profile aggregates.
2. Compact asset allocation from the profile `assetAllocation` aggregate.
3. Main wealth timeline and YTD reconciliation.

The compact allocation loader must not call the full allocation loader. When a
usable profile allocation aggregate exists, it returns directly. Its fallback
loads only the positions, latest valuations, account identities, and cash totals
needed to rebuild asset allocation.

The secondary timeline loader must return materialized annual performance,
wealth timeline, and investment timeline immediately when all are complete. It
must not load calculation transactions, valuation snapshots, positions, or tax
lots on that successful path.

YTD reconciliation initially uses a date-bounded transaction repository query
from January 1 through the current instant. If the repository cannot express the
required semantics without re-reading all history, the existing calculation is
retained behind a focused loader and recorded as a remaining optimization.

### Analysis tabs

Only the selected dashboard analysis is rendered and loaded. Existing Suspense
boundaries remain. Switching the URL-backed analysis displays the existing
section-specific skeleton until that analysis resolves; the cockpit must remain
visible and must not return to a global loading state.

## Account-detail data flow

### Critical route data

The route synchronously awaits only authentication, profile resolution, account
ownership, and the account record required to select valid navigation. Billing
usage starts early but is consumed inside the action/onboarding/navigation
regions that require entitlements, allowing the header and aggregate-backed
summary to stream independently.

### Lazy shared inputs

Replace the eager `AccountDetailServerDataPromises` query bag with a request-
scoped loader object whose methods memoize their promise on first use. Calling
the constructor must not start positions, transactions, valuations, tax lots,
corporate actions, filter summaries, or paginated history queries.

The loader exposes explicit concern methods rather than a public collection of
raw promises:

- summary inputs;
- header-action presence data;
- analysis inputs;
- positions-panel data;
- transactions-panel data;
- valuations-panel data;
- fiscal-panel data;
- onboarding state.

Shared underlying reads are memoized per request so simultaneous visible
regions do not duplicate a query.

### Aggregate-first summary and analysis

The account summary checks the account aggregate before requesting calculation
rows. A coherent aggregate returns immediately.

The account analysis checks usable account timeline aggregates and annual-
performance aggregate completeness before requesting full histories. If the
primary wealth timeline is materialized, it is supplied to the existing chart
component. The secondary investment timeline remains deferred until detailed
analysis is expanded.

Freshness metadata must be obtained with bounded count/latest-update queries;
it must not require fetching complete histories. If aggregate coverage is
incomplete, the current calculation fallback remains authoritative.

### Active tab loading

The navigation invokes exactly one panel loader:

- Supports loads holdings and the position metrics required by that panel.
- Operations loads the current operation page and its filter summaries.
- Valuations loads the current valuation group page, coverage inputs, and its
  filter summaries.
- Fiscality loads tax lots and fiscal inputs.

Hidden tabs do not start their page, filter, or full-history queries. Changing a
tab preserves the header, summary, and analysis, and replaces only the active
panel with `AccountDetailContentSkeleton`.

Onboarding keeps its current precedence over warnings. It consumes a minimal
onboarding state contract and does not force complete histories merely to test
existence.

## Loading states

- Keep `DashboardMainWealthChartSectionSkeleton` for the cockpit while its
  first-screen data resolves.
- Keep analysis-specific dashboard skeletons for URL-backed analysis changes.
- Keep `AccountSummaryStripSkeleton` only around account KPIs.
- Keep `AccountAnalysisSkeleton` only inside the analysis card.
- Keep `AccountDetailContentSkeleton` only for the selected account panel.
- Keep `AccountHeaderActionsSkeleton` only for action controls.
- Never replace an already rendered page shell or resolved region because a
  lower-priority region is loading.
- Preserve accessible names and `aria-busy` behavior already covered by tests.

## Error and fallback behavior

- Missing or stale aggregates fall back to the current historical calculation.
- Aggregate incoherence continues to reject the aggregate rather than display a
  partial financial result.
- Calculation row-limit recovery remains active on every historical fallback.
- A rejected lazy query is shared by its consumers for that request and follows
  the existing route/error-boundary behavior.
- Authorization is checked before any account-scoped lazy loader is constructed.

## Measurement and observability

Tests will instrument repository functions to prove that unused queries are not
started. Performance comparisons will record server loader durations for seeded
aggregate-complete and aggregate-missing accounts. The implementation is
successful when:

- an aggregate-complete dashboard cockpit does not fetch full valuation or tax
  histories;
- compact cockpit allocation does not build all allocation families;
- opening Supports does not start operation-page or valuation-page queries;
- opening Operations does not start valuation-page or fiscal-lot queries;
- opening Valuations does not start operation-page or fiscal-lot queries;
- aggregate-complete account summary and analysis avoid full-history fallbacks;
- all existing component, unit, and Playwright behavior remains green.

## Aggregate decision after phase one

Do not change Prisma during phase one. After measuring the optimized loaders,
consider a follow-up period aggregate only if YTD reconciliation remains a
material bottleneck. That follow-up may store bounded yearly contributions,
withdrawals, income, fees, and reconciliation components. It must have the same
version, status, invalidation, and fallback guarantees as existing analytics
aggregates.

## Testing strategy

Implementation follows test-driven development:

1. Add failing loader tests that assert inactive repositories are not called.
2. Add failing aggregate-path tests that reject any historical fallback read.
3. Implement the smallest conditional loader change that makes each test pass.
4. Preserve and run the existing dashboard and account-detail component suites.
5. Run type checking, linting, unit tests, and the complete Playwright suite
   before delivery.

No test may rely only on elapsed wall-clock time. Timing measurements supplement
deterministic query-start assertions but do not replace them.
