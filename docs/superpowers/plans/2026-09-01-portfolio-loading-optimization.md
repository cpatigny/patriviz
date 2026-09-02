# Portfolio Loading Optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/dashboard` and `/accounts/[accountId]` load only the data required by visible regions while preserving all existing financial and onboarding behavior.

**Architecture:** Replace the eager account-detail promise bag with request-scoped memoized loader functions, split compact dashboard concerns from full analysis concerns, and return from aggregate-backed paths before historical fallbacks begin. Existing Suspense boundaries and skeleton components remain the rendering contract.

**Tech Stack:** Next.js App Router, React Server Components and Suspense, TypeScript, Prisma, Jest, Playwright.

**Spec:** `docs/superpowers/specs/2026-09-01-portfolio-loading-optimization-design.md`

## Global Constraints

- Do not change financial formulas, aggregate invalidation, mutation logic, warnings, onboarding precedence, billing entitlements, authorization, URLs, or analytics semantics.
- Do not add a Prisma migration in this phase.
- Preserve calculation-row-limit recovery on every historical fallback.
- Keep skeletons regional and never replace an already rendered shell because lower-priority data is loading.
- Use deterministic repository call assertions; wall-clock timing is supplementary only.
- Follow red-green-refactor TDD for every production change.

---

### Task 1: Request-scoped lazy account data sources

**Files:**

- Modify: `app/accounts/[accountId]/_services/account-detail-server-data.ts`
- Test: `app/accounts/[accountId]/_services/account-detail-server-data.test.ts`

**Interfaces:**

- Produces: `AccountDetailServerDataLoaders`, with zero-argument memoized functions returning promises.
- Produces: `createAccountDetailServerDataLoaders(input): AccountDetailServerDataLoaders`.

- [ ] **Step 1: Write failing lazy-start and memoization tests**

```ts
it('does not start repositories until a loader is consumed', () => {
  const loaders = createAccountDetailServerDataLoaders(createLoaderInput());
  expect(loaders).toBeDefined();
  expect(
    listPrismaPortfolioPositionsByAccountIdForProfileMock,
  ).not.toHaveBeenCalled();
  expect(
    listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
  ).not.toHaveBeenCalled();
  expect(
    listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
  ).not.toHaveBeenCalled();
  expect(
    listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
  ).not.toHaveBeenCalled();
});

it('starts a shared repository at most once per request', async () => {
  const loaders = createAccountDetailServerDataLoaders(createLoaderInput());
  await Promise.all([loaders.positionShells(), loaders.positionShells()]);
  expect(
    listPrismaPortfolioPositionsByAccountIdForProfileMock,
  ).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run the tests and verify RED**

```powershell
npx jest --runInBand --runTestsByPath "app/accounts/[accountId]/_services/account-detail-server-data.test.ts" -t "does not start|at most once"
```

Expected: FAIL because the current factory starts promises immediately or the new API does not exist.

- [ ] **Step 3: Implement the minimal memoized loader factory**

```ts
function memoizeRequestLoader<T>(load: () => Promise<T>) {
  let promise: Promise<T> | undefined;
  return () => {
    promise ??= load();
    return promise;
  };
}
```

Convert every repository-backed field (`positionShells`, `transactions`, `valuationSnapshots`, `taxLots`, pages, filters, presence, freshness, and corporate actions) into a method using this helper. Construction must perform no I/O.

- [ ] **Step 4: Update service consumers to invoke methods**

Replace `await dataPromises.positionShells` with `await dataLoaders.positionShells()` and apply the same mechanical change to every service-level consumer. Rename `Promises` types and parameters to `Loaders`.

- [ ] **Step 5: Run the focused suite and verify GREEN**

```powershell
npx jest --runInBand --runTestsByPath "app/accounts/[accountId]/_services/account-detail-server-data.test.ts"
```

- [ ] **Step 6: Commit**

```powershell
git add -- "app/accounts/[accountId]/_services/account-detail-server-data.ts" "app/accounts/[accountId]/_services/account-detail-server-data.test.ts"
git commit -m "perf: defer account detail repository reads"
```

### Task 2: Load only the active account-detail panel

**Files:**

- Modify: `app/accounts/[accountId]/page.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-active-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-detail-content-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-analysis-section-server.tsx`
- Modify: `app/accounts/[accountId]/_components/account-header-actions-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-onboarding-section.tsx`
- Modify: `app/accounts/[accountId]/_components/account-summary-section.tsx`
- Modify: `app/accounts/[accountId]/_tax/account-fiscal-section.tsx`
- Test: `app/accounts/[accountId]/_services/account-detail-server-data.test.ts`
- Test: `app/accounts/[accountId]/page.test.tsx`
- Test: `app/accounts/[accountId]/_components/account-detail-active-section.test.tsx`

**Interfaces:**

- Consumes: `AccountDetailServerDataLoaders` from Task 1.
- Preserves: all existing local Suspense fallbacks and skeleton components.

- [ ] **Step 1: Add failing per-tab query tests**

For Operations, assert its page and filters load while valuation repositories do not:

```ts
await loadAccountDetailContentServerData({
  account: createAccount(),
  dataLoaders: createAccountDetailServerDataLoaders(createLoaderInput()),
  initialTab: ACCOUNT_DETAIL_TAB_VALUES.transactions,
  profile: createProfile(),
});
expect(
  listPrismaPortfolioTransactionsPageByAccountIdForProfileMock,
).toHaveBeenCalledTimes(1);
expect(
  listPrismaPortfolioTransactionKindFilterSummariesByAccountIdForProfileMock,
).toHaveBeenCalledTimes(1);
expect(
  listPrismaPortfolioValuationSnapshotGroupPageByAccountIdForProfileMock,
).not.toHaveBeenCalled();
expect(
  listPrismaPortfolioValuationPositionFilterSummariesByAccountIdForProfileMock,
).not.toHaveBeenCalled();
```

Add equivalent Supports, Valuations, and Fiscality tests. Supports and Fiscality must not start either paginated history; Valuations must not start operation-page queries.

- [ ] **Step 2: Run the per-tab tests and verify RED**

```powershell
npx jest --runInBand --runTestsByPath "app/accounts/[accountId]/_services/account-detail-server-data.test.ts" -t "loads only"
```

- [ ] **Step 3: Thread loaders through route components**

Rename props to `accountDetailDataLoaders`, pass the request-scoped object unchanged, and invoke only the methods needed by the selected server branch. Keep onboarding existence-oriented and preserve onboarding-before-warning precedence.

- [ ] **Step 4: Keep billing off the route critical path**

Add a route test with a deferred `getProfileBillingUsageMock` promise. It must prove header and summary output can stream while action controls show `AccountHeaderActionsSkeleton`. Replace the route-level await with one shared `billingUsagePromise`, and await that promise only inside billing-dependent server regions.

- [ ] **Step 5: Run route and component suites**

```powershell
npx jest --runInBand --runTestsByPath "app/accounts/[accountId]/page.test.tsx" "app/accounts/[accountId]/_components/account-detail-active-section.test.tsx" "app/accounts/[accountId]/_components/account-onboarding-section.test.tsx" "app/accounts/[accountId]/_components/account-summary-section.test.tsx" "app/accounts/[accountId]/_components/account-header-actions-section.test.tsx"
```

- [ ] **Step 6: Commit**

```powershell
git add -- "app/accounts/[accountId]"
git commit -m "perf: load only visible account detail data"
```

### Task 3: Make account summary and analysis aggregate-first

**Files:**

- Modify: `app/accounts/[accountId]/_services/account-detail-server-data.ts`
- Modify: `app/accounts/[accountId]/_components/account-analysis-section-server.tsx`
- Test: `app/accounts/[accountId]/_services/account-detail-server-data.test.ts`
- Test: `app/accounts/[accountId]/_components/account-analysis-section-refresh.test.tsx`

**Interfaces:**

- Produces aggregate-backed summary and analysis results without starting full-history loaders when coverage is complete.
- Preserves the existing historical calculation fallback when coverage is missing, stale, incomplete, or incoherent.

- [ ] **Step 1: Add failing aggregate short-circuit tests**

Mock a coherent summary aggregate and complete timeline/annual-performance aggregates. Assert the returned values come from those aggregates and these mocks remain unused:

```ts
expect(
  listPrismaPortfolioCalculationTransactionsByAccountIdForProfileMock,
).not.toHaveBeenCalled();
expect(
  listPrismaPortfolioCalculationValuationSnapshotsByAccountIdForProfileMock,
).not.toHaveBeenCalled();
expect(
  listPrismaPortfolioTaxLotsByAccountIdForProfileMock,
).not.toHaveBeenCalled();
```

Add a separate missing-timeline test that verifies all required fallback repositories do run.

- [ ] **Step 2: Verify RED**

```powershell
npx jest --runInBand --runTestsByPath "app/accounts/[accountId]/_services/account-detail-server-data.test.ts" -t "aggregate"
```

Expected: the analysis case fails because raw histories are currently awaited before aggregate selection.

- [ ] **Step 3: Reorder summary and analysis loading**

Check coherence and aggregate completeness before invoking historical loaders. Use bounded freshness count/latest-update queries for the chart version. Leave the existing builders unchanged inside the fallback branch.

- [ ] **Step 4: Run account analysis suites**

```powershell
npx jest --runInBand --runTestsByPath "app/accounts/[accountId]/_services/account-detail-server-data.test.ts" "app/accounts/[accountId]/_components/account-analysis-section-refresh.test.tsx" "app/accounts/[accountId]/_actions/account-chart-actions.test.ts"
```

- [ ] **Step 5: Commit**

```powershell
git add -- "app/accounts/[accountId]/_services/account-detail-server-data.ts" "app/accounts/[accountId]/_services/account-detail-server-data.test.ts" "app/accounts/[accountId]/_components/account-analysis-section-server.tsx" "app/accounts/[accountId]/_components/account-analysis-section-refresh.test.tsx"
git commit -m "perf: short circuit account aggregate loaders"
```

### Task 4: Add a compact dashboard allocation loader

**Files:**

- Modify: `app/dashboard/_services/dashboard-server-data.ts`
- Modify: `app/dashboard/_components/dashboard-cockpit-section.tsx`
- Test: `app/dashboard/_services/dashboard-server-data.test.ts`
- Test: `app/dashboard/_components/dashboard-cockpit-section.test.tsx`

**Interfaces:**

- Produces: `loadDashboardCompactAllocationServerData(profileId)` returning `{ assetTypeAllocation }`.
- Keeps: `loadDashboardAllocationServerData(profileId)` for the complete Allocation analysis.

- [ ] **Step 1: Add a failing compact aggregate test**

Mock a usable profile `assetAllocation` aggregate and assert the compact loader does not call positions, calculation transactions, latest valuations, or tax lots:

```ts
expect(listPrismaPortfolioPositionsByProfileIdMock).not.toHaveBeenCalled();
expect(
  listPrismaPortfolioCalculationTransactionsByProfileIdMock,
).not.toHaveBeenCalled();
expect(
  listPrismaLatestActivePortfolioPositionValuationsByProfileIdMock,
).not.toHaveBeenCalled();
expect(listPrismaPortfolioTaxLotsByProfileIdMock).not.toHaveBeenCalled();
```

- [ ] **Step 2: Verify RED**

```powershell
npx jest --runInBand --runTestsByPath "app/dashboard/_services/dashboard-server-data.test.ts" -t "compact allocation"
```

- [ ] **Step 3: Implement aggregate-first compact allocation**

Return `createDashboardAssetTypeAllocationDataFromAggregate` immediately when available. The fallback may load only accounts, active positions, current cash totals, and latest position valuations. Switch only the cockpit card to this contract.

- [ ] **Step 4: Run dashboard allocation suites**

```powershell
npx jest --runInBand --runTestsByPath "app/dashboard/_services/dashboard-server-data.test.ts" "app/dashboard/_components/dashboard-cockpit-section.test.tsx" "app/dashboard/_components/dashboard-allocation-tabs.test.tsx"
```

- [ ] **Step 5: Commit**

```powershell
git add -- "app/dashboard/_services/dashboard-server-data.ts" "app/dashboard/_services/dashboard-server-data.test.ts" "app/dashboard/_components/dashboard-cockpit-section.tsx" "app/dashboard/_components/dashboard-cockpit-section.test.tsx"
git commit -m "perf: narrow dashboard cockpit allocation"
```

### Task 5: Short-circuit materialized dashboard timelines

**Files:**

- Modify: `app/dashboard/_services/dashboard-server-data.ts`
- Test: `app/dashboard/_services/dashboard-server-data.test.ts`
- Test: `app/dashboard/page.test.tsx`

**Interfaces:**

- Preserves: `loadDashboardSecondaryServerData(profile)` result shape.
- Changes: complete aggregate execution returns before `loadDashboardDataSources`.

- [ ] **Step 1: Add failing aggregate and fallback tests**

For complete annual performance plus wealth and investment timelines, assert no calculation transactions, valuation snapshots, or tax lots load. In a second test, remove one timeline and verify the current historical fallback still computes the same result.

- [ ] **Step 2: Verify RED**

```powershell
npx jest --runInBand --runTestsByPath "app/dashboard/_services/dashboard-server-data.test.ts" -t "materialized dashboard timelines"
```

- [ ] **Step 3: Return early on complete materialized data**

Move `loadDashboardDataSources(profile.id)` inside the missing-aggregate branch. If `capitalInvestmentTimeline` needs a transaction read, perform only that bounded read and do not load valuation snapshots or tax lots to rebuild already materialized timelines.

- [ ] **Step 4: Preserve regional dashboard skeletons**

Add page assertions that a delayed selected analysis displays its local skeleton while the cockpit remains rendered. Do not change the skeleton components or accessible labels unless a failing test demonstrates a mismatch.

- [ ] **Step 5: Run dashboard service and page suites**

```powershell
npx jest --runInBand --runTestsByPath "app/dashboard/_services/dashboard-server-data.test.ts" "app/dashboard/_services/dashboard-cockpit-model.test.ts" "app/dashboard/page.test.tsx" "app/dashboard/_components/dashboard-deferred-sections.test.tsx"
```

- [ ] **Step 6: Commit**

```powershell
git add -- "app/dashboard"
git commit -m "perf: reuse materialized dashboard timelines"
```

### Task 6: Lock loading boundaries and run full verification

**Files:**

- Modify: `app/dashboard/_services/dashboard-server-data.test.ts`
- Modify: `app/accounts/[accountId]/_services/account-detail-server-data.test.ts`
- Modify: `app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx`

**Interfaces:**

- Produces deterministic acceptance evidence and no new runtime API.

- [ ] **Step 1: Add final repository call-count acceptance cases**

Cover one aggregate-complete dashboard request and one request for every account tab. Assert exact visible-query counts and zero calls for hidden/full-history repositories. Add skeleton assertions using accessible labels rather than CSS class names.

- [ ] **Step 2: Run the combined performance-contract suite**

```powershell
npx jest --runInBand --runTestsByPath "app/dashboard/page.test.tsx" "app/dashboard/_services/dashboard-server-data.test.ts" "app/accounts/[accountId]/page.test.tsx" "app/accounts/[accountId]/_services/account-detail-server-data.test.ts" "app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx"
```

- [ ] **Step 3: Commit acceptance coverage**

```powershell
git add -- "app/dashboard" "app/accounts/[accountId]"
git commit -m "test: lock portfolio loading boundaries"
```

- [ ] **Step 4: Run formatting, lint, and type checking**

```powershell
npx prettier --check "app/dashboard/**/*.{ts,tsx}" "app/accounts/[accountId]/**/*.{ts,tsx}" "docs/superpowers/**/*.{md}"
npm run lint
npm run typecheck
```

- [ ] **Step 5: Run the complete Jest suite**

```powershell
npm run test:run
```

- [ ] **Step 6: Run the complete Playwright suite**

Load the repository-root `.env` and `.env.test` into the worktree process without printing their values, then run:

```powershell
npm run test:e2e
```

Expected: the complete suite passes locally before any push.

- [ ] **Step 7: Inspect the final diff**

```powershell
git diff origin/staging...HEAD --check
git status --short --branch
git log --oneline origin/staging..HEAD
```

Confirm there is no Prisma migration and no unrelated visual or business-logic change.
