# Task 9 — Loading and pending geometry

## DONE

- Added a shared `AccountDetailLoadingShell` with named regions ordered as the
  loaded account workspace: header, adaptive summary, overview, navigation,
  then active register.
- Replaced the route's fixed four-card summary and trailing chart skeletons.
  The summary now uses an adaptive strip without inferring account-family data.
- Reused the shell's focused region skeletons in the page's Suspense
  fallbacks, including responsive account navigation and the active register.
- Added a route-level responsive navigation skeleton: direct tabs on larger
  screens and the compact selector at phone widths.
- Kept the existing scoped positions, operations, valuations and fiscal
  pending skeletons—and their inert/ARIA handling—inside
  `AccountDetailNavigation`.
- Review round 1: restored shared composition geometry. Both the route shell
  and the page Suspense fallback now use the same parent/child gap contracts
  as the loaded overview and navigation/register areas.
- Review round 1: replaced the universal three-track summary skeleton with a
  neutral primary-summary shape, while the loaded strip continues to derive
  its one-, two- or three-metric layout from real children.

## Tests

- RED: the new loading-shell contract first failed because the shared module
  and route status region did not yet exist.
- GREEN: `npx jest --runInBand --runTestsByPath --passWithNoTests --
"app/accounts/[accountId]/loading.test.tsx"
"app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx"
"app/accounts/[accountId]/_components/account-detail-navigation.test.tsx"
"app/accounts/[accountId]/page.test.tsx"` — 4 suites, 19 tests passed.
- Review round 1 RED: the route shell lacked the `AppPage` rhythm, the
  Suspense fallback lacked the loaded `gap-6` wrapper, and the summary used a
  fixed metric grid. GREEN: the five focused suites now pass with 26 tests,
  including a permanently suspended active-section fallback and the one/two/
  three-metric loaded-summary contract.
- `npm run typecheck` passed.
- Targeted `npm run lint -- --quiet …` passed for the four changed production
  modules.
- Impeccable detector returned `[]`; `git diff --check` passed.

## Concerns

- No business, fiscal, repository, Prisma or package-lock files changed.
- This task intentionally does not alter the existing detailed
  section-specific pending skeletons; it only introduces the route-level
  geometry and its reusable boundaries.
