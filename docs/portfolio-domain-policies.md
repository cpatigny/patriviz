# Portfolio Domain Policies

This document records the production-readiness rules that must stay centralized
as the portfolio feature grows.

## Mutation Boundaries

- `PortfolioTransaction` writes must go through
  `lib/portfolio/portfolio-transaction-repository.ts`.
- `PortfolioAccount` writes must go through
  `lib/portfolio/portfolio-account-repository.ts`.
- `PortfolioPosition` writes must go through
  `lib/portfolio/portfolio-position-repository.ts`.
- `PortfolioValuationSnapshot` writes must go through
  `lib/portfolio/portfolio-valuation-repository.ts`.
- Imports, admin tooling, scripts, and future batch edits should call domain
  services or repository methods instead of writing Prisma rows directly.
- The only direct portfolio SQL exceptions are the dev-only deterministic demo
  seed and cleanup helpers in `scripts/seed-demo-portfolio-runner.js` and
  `scripts/dev-portfolio-db.js`. Those scripts recreate controlled local QA
  fixtures; they are not import/admin mutation paths.

The architecture test in `tests/architecture/portfolio-ledger-mutations.test.ts`
guards these boundaries for runtime source folders, including JS scripts.

Portfolio analytics aggregate tables, freshness status, rebuild behavior, and
full-history fallback expectations are documented in
`docs/portfolio-analytics-aggregates.md`.

## Ledger Invariants

- Account transaction mutations are serialized with a database lock on the
  parent account row.
- A proposed transaction ledger is replayed chronologically and rejected if any
  position holding becomes negative.
- Deleting or editing historical buys must not make later sells invalid.
- Position-linked transaction writes must recheck the linked position scope and
  asset type at persistence time.

## Type Mutability

- Account kind is editable only while the account has no linked positions,
  transactions, or valuation snapshots.
- Position asset type is editable only while the position has no linked
  transactions or valuation snapshots.
- Type-specific metadata labels, placeholders, required fields, and helper copy
  live in `lib/portfolio/position-type-metadata.ts`.

## Presentation Sources Of Truth

- Money, signed money, UTC dates, month labels, and portfolio quantity formatting
  live in `lib/formatters/money.ts`.
- Server-action status construction lives in `lib/actions/action-state.ts`.
- Account-detail route copy that depends on route context can remain in
  `app/accounts/[accountId]/account-detail-formatters.ts`.
