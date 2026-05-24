# Portfolio Tax Estimates

`portfolio-tax-estimates.ts` is the public tax-estimate engine for account and portfolio summaries. Keep changes in small domain slices:

- Profile and shared contracts near the top of the file.
- Account liquidation estimators by account family: PEA, assurance-vie, CTO/crypto, savings accounts, employee savings, and PER.
- Fiscal-history summarizers close to the account family that consumes them.
- Cost-basis and taxable-gain helpers below the account estimators.
- Unrealized-gain estimators after the account liquidation estimators.
- Display-only helpers should live in focused sibling modules such as `portfolio-tax-estimate-formatters.ts`.

When adding a new account family, prefer a dedicated helper section or sibling module over extending an existing branch with unrelated rules.
