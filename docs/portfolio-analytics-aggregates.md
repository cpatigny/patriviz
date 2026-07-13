# Portfolio Analytics Aggregates

Portfolio analytics aggregates keep dashboard and account analytics bounded even
when transaction, valuation, position, tax lot, or import histories become
large. Visible history tables stay paginated and continue to read source rows
directly.

## Stored Data

- `PortfolioAccountAnalyticsAggregate` stores one current summary per
  `profileId` and `portfolioAccountId`.
- `PortfolioProfileAnalyticsAggregate` stores one current summary per
  `profileId`.
- `PortfolioAccountTimelineAggregate` stores materialized account timeline
  points keyed by `portfolioAccountId`, `kind`, `granularity`, and `periodKey`.
- `PortfolioProfileTimelineAggregate` stores materialized profile timeline
  points keyed by `profileId`, `kind`, `granularity`, and `periodKey`.

Annual performance is stored in the account/profile analytics aggregate JSON.
Rows include an explicit `method` value. Current rebuilds use
`MODIFIED_DIETZ` when a row is calculable and `NOT_COMPUTABLE` when required
anchors or denominator data are insufficient. The UI must not silently mix this
with strict TWR.

Realized gain/loss fields are nullable by contract. `null` means the aggregate
was not computed or the realized result is not calculable; `0.00` means a
computed realized result is exactly zero. The realized result is patrimonial,
not fiscal: it uses weighted-average cost basis for sell-like movements and
keeps direct sale fees as audit metadata because persisted sell amounts are
already net of those fees.

## Freshness Contract

The current version is `PORTFOLIO_ANALYTICS_AGGREGATE_VERSION`.

Loaders may use an aggregate only when all of these are true:

- `status = FRESH`
- `version = PORTFOLIO_ANALYTICS_AGGREGATE_VERSION`
- the read is scoped by `profileId`

`STALE`, `FAILED`, absent rows, or version mismatches require the existing
full-history fallback. Account aggregate reads must always include
`profileId` when a profile context exists.

## Rebuild And Mutation Flow

Owner-only rebuilds run from `/admin/ops` and process scopes sequentially.
There is no worker or queue in this system.

Runtime mutations call
`recomputePortfolioAnalyticsForTouchedAccounts({ profileId, accountIds, reason
})` after the business mutation succeeds. Recompute is intentionally outside
the long business transaction. If recompute fails, the mutation still succeeds,
the aggregate is marked `FAILED`, and loaders fall back to full-history reads.

Scope rules:

- account transaction, valuation, or position mutation: recompute the touched
  account and profile
- account archive, restore, or delete: recompute the relevant account when it
  still exists and the profile
- multi-account import: recompute all touched accounts and the profile
- tax lot or tax import mutation: recompute the related accounts and profile

## Deletion Rules

- true account delete cascades account aggregates and account timeline rows
- archive/restore recomputes account/profile analytics where relevant
- profile/user deletion cascades aggregate rows consistently with portfolio
  ownership

## Performance Validation

Use these checks before changing the aggregate contract or loader migration:

```bash
npm run typecheck
npm run lint
npm run test:run
npm run perf:seed-heavy -- --email=you@example.com
npm run perf:smoke-heavy:strict -- --email=you@example.com --runs=3
```

For PRs that only touch aggregate behavior, focused Jest coverage should include
dashboard/account loader tests that assert full calculation history repositories
are not called when fresh/current aggregates are available.
