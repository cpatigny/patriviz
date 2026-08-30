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

## Tests

- RED: the new loading-shell contract first failed because the shared module
  and route status region did not yet exist.
- GREEN: `npx jest --runInBand --runTestsByPath --passWithNoTests --
"app/accounts/[accountId]/loading.test.tsx"
"app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx"
"app/accounts/[accountId]/_components/account-detail-navigation.test.tsx"
"app/accounts/[accountId]/page.test.tsx"` — 4 suites, 19 tests passed.
- `npm run typecheck` passed.
- Targeted `npm run lint -- --quiet …` passed for the four changed production
  modules.
- Impeccable detector returned `[]`; `git diff --check` passed.

## Concerns

- No business, fiscal, repository, Prisma or package-lock files changed.
- This task intentionally does not alter the existing detailed
  section-specific pending skeletons; it only introduces the route-level
  geometry and its reusable boundaries.
