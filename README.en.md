# Patriviz

[🇫🇷 Français](README.md) · **🇬🇧 English**

**[Explore the demo](https://patriviz.com/demo)** · [View my portfolio](https://clementpatigny.com/) · [Contact me](mailto:clementpatigny.pro@gmail.com)

[![Patriviz dashboard showing portfolio growth and the allocation across a PEA, life insurance and savings](docs/assets/patriviz-preview.png)](https://patriviz.com/demo)

Patriviz is a French-language portfolio tracker. It brings investments, savings and cash into one dashboard without connecting to a bank. I built it to answer a question a balance alone cannot settle: **how much of this year's growth came from my deposits, and how much did my investments earn?**

In the example above, the portfolio grew by €12,400. Subtract €10,000 in net deposits and €2,400 remains in gains. Patriviz breaks down the effects of market movements, income and fees.

The demo uses a different fictional portfolio and requires no sign-in. The live application is private and invitation-only.

## My role from design to production

I designed, built and operated Patriviz as a subscription service. My work covered the full product lifecycle.

- **Interface** — I designed the dashboards and data entry workflows for desktop and mobile.
- **Data and calculations** — I modeled transactions in PostgreSQL and implemented performance, capital gains and tax estimates.
- **Access and billing** — I integrated Google sign-in, per-user access controls and Stripe subscriptions. Billing is now disabled.
- **Operations** — I automated tests and pre-deployment checks with Playwright and GitHub Actions and deployed the application on Vercel.

## A three-minute tour

1. **Start with the dashboard.** Change the time range and compare accounts. Separate net contributions from market movements, income and fees.
2. **[Open the account list](https://patriviz.com/demo/comptes)** and pick the PEA (a French equity savings plan). Follow its valuation over time and inspect the holdings behind the total.
3. **Check the numbers.** Explore annual performance, allocation, unrealized gains and estimated taxes. The portfolio includes several French account types with different tax rules.

The private workspace also supports manual transactions, valuations and CSV imports. The demo shares presentation components with the application and reads [static fixtures](app/demo). It cannot modify a real portfolio.

## Engineering decisions

| Problem                                                           | Implementation                                                                                                                                                                                                |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A deposit increases wealth without earning a return.              | [Annual performance](lib/portfolio/portfolio-annual-performance.ts) accounts for cash flows. [Aggregate rules](docs/portfolio-analytics-aggregates.md) explain when an estimate is unavailable.               |
| A partial sale must leave the right cost basis for the next sale. | [Ledger examples](docs/engineering/financial-invariants.md) cover fees, rounding and partial disposals. [Money helpers](lib/portfolio/money.ts) keep amounts in cents and quantities at eight decimal places. |
| An import can affect several positions at once.                   | [Import policies](docs/portfolio-csv-imports.md) and [write boundaries](docs/portfolio-domain-policies.md) document validation and account locking.                                                           |
| Long histories make repeated dashboard calculations expensive.    | PostgreSQL holds account and profile summaries. The [read model](docs/portfolio-analytics-aggregates.md) documents freshness checks and fallback to source history.                                           |

## Architecture

```mermaid
flowchart LR
    Visitor --> Demo["Read-only demo"]
    Fixtures["Fictional data"] --> Demo
    Member --> Auth["Google sign-in and invitation check"]
    Auth --> App["Next.js and React"]
    App --> Domain["Portfolio calculations and operations"]
    Domain --> DB[("PostgreSQL via Prisma")]
    App --> Redis[("Redis cache and rate limits")]
```

[Development guide](docs/development.md) · [TypeScript domain code](lib/portfolio) · [Database schema](prisma/schema.prisma) · [Browser tests](tests/e2e) · [GitHub Actions](.github/workflows/ci.yml)

## Local evaluation

Use Node.js 24, npm and Docker Compose. Follow the [setup guide](docs/development.md#local-setup) to configure isolated local services and Google OAuth for private accounts. The hosted demo is the fastest way to explore the UI.

```sh
npm ci
npm run typecheck
npm run test:run
```

The [testing guide](docs/development.md#testing) covers the separate PostgreSQL and Redis instances for integration and Playwright tests. Never point those suites at a live database.

## Project history and rights

I previously ran Patriviz as a subscription service. Billing is now disabled. The repository retains the historical Stripe implementation and original legal documents to preserve the record of past agreements. Archived addresses and phone numbers are historical. For current inquiries, contact [Clément Patigny](mailto:clementpatigny.pro@gmail.com).

The [proprietary evaluation license](LICENSE) permits inspection and local evaluation. Other uses require permission. Third-party components retain their own licenses, including [deepmerge](vendor/deepmerge/LICENSE) and [picomatch](vendor/picomatch/LICENSE).
