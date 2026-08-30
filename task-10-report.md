# Task 10 — account-detail regression report

## Scope delivered

- Added account-detail E2E coverage for direct fiscal-tab URLs, unsupported
  balance-account fallback, header action-menu flows, mobile section selection,
  FAQ focus restoration, and valuation-tab hydration.
- Added a unit regression for a supported fiscal tab and a presentation-only
  dashboard-link helper. Account fiscal anchors now navigate to
  `?tab=fiscal#…`, while non-account URLs and null values are preserved.
- Kept fiscal calculations, account actions, and dashboard drawer logic
  unchanged.

## Verification

All commands were run from this worktree using the local test database. The
Playwright runs used only test-safe host and cron values.

| Command                                                                                                                                                    | Result                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `npm run test:run -- "app/accounts/[accountId]"`                                                                                                           | 359 suites, 2,348 tests passed (146.252 s)                                                                          |
| `npm run test:integration`                                                                                                                                 | 10 suites, 49 tests passed                                                                                          |
| `npm run check:fiscal`                                                                                                                                     | 29 suites, 384 tests passed; encoding and tax-rule freshness checks passed                                          |
| `npm run typecheck`                                                                                                                                        | passed                                                                                                              |
| `npm run lint`                                                                                                                                             | exit 0; one pre-existing warning in `app/accounts/[accountId]/_components/account-detail-loading-shell.test.tsx:55` |
| `npx playwright test tests/e2e/portfolio-accounts.spec.ts --project=chromium --repeat-each=5 --grep "account detail pages list existing manual positions"` | 5/5 passed (39.4 s)                                                                                                 |
| mandated four-spec Chromium run                                                                                                                            | 59/59 passed (2.7 m)                                                                                                |

The final mandated E2E command was:

```text
npx playwright test tests/e2e/portfolio-accounts.spec.ts tests/e2e/portfolio-valuations.spec.ts tests/e2e/portfolio-tax-estimates.spec.ts tests/e2e/auth-shell.spec.ts --project=chromium --reporter=line
```

## Failure diagnosis and limitations

- An initial four-spec baseline had 53/59 passing. Four failures were stale
  direct-button selectors after the visual redesign moved account actions into
  the accessible action menu. One fiscal-link failure exposed the missing
  `tab=fiscal` query parameter and is covered by a regression test. The sixth,
  a dashboard tax drawer, passed when isolated without a code change and also
  passed in the final 59/59 run; its cause was not proven, so no out-of-scope
  drawer change was made.
- The manually seeded positions scenario did not reproduce its reported timeout:
  it passed in the baseline, five consecutive focused repetitions, and the final
  suite. This improves confidence but does not establish a root cause for a
  future host-level timeout.
- Playwright server logs intermittently emitted `The destination stream closed
early` (digest `1860954052`) and one analytics recomputation warning after an
  archive mutation. Neither produced assertion failures; both were left
  unchanged because they are outside Task 10 and require separate diagnosis.
- `npm run db:test:up` could not bind the compose Redis host port because port
  6380 was already in use. Test migrations nevertheless completed against the
  local test PostgreSQL endpoint, and all DB-backed test commands above passed.
