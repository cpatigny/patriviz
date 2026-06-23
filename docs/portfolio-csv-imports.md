# Portfolio CSV Imports

## Scope

Portfolio CSV imports are account-scoped workflows available from an account
detail page. They are separate from fiscal imports and use Patriviz-owned
templates only.

CSV imports are included on Essentiel and Pro plans. The Free plan keeps manual
entry only: portfolio CSV imports and fiscal CSV imports are blocked server-side
before staging and again before applying a prepared fiscal import batch.

The V1 import flow is intentionally strict:

- no flexible column mapping;
- no automatic position creation from valuation or transaction files;
- no imported arbitrages;
- no business write before explicit confirmation.

Technical CSV limits are anti-abuse guardrails distinct from commercial quotas:

- portfolio CSV imports: 256 KiB and 2,000 data rows per file;
- fiscal CSV imports: 256 KiB and 300 data rows per file.

## Supported Templates

Valuations:

```text
date;position_label;isin;symbol;value;currency
```

Positions:

```text
position_label;asset_type;symbol;isin;fund_provider;fund_share_class;notes
```

Transactions:

```text
date;type;position_label;isin;symbol;quantity;unit_price;gross_amount;fees;currency;description;external_id
```

Rules:

- separator: `;`;
- decimal separators: `,` and `.` are accepted;
- thousands separators are rejected;
- amounts must be positive;
- the transaction type defines the direction, for example `RETRAIT;100`;
- for new buy and sell rows, use `gross_amount` as the order amount and leave
  `unit_price` empty; `unit_price` is only kept for compatibility with older
  imports;
- currency must match the account currency, currently `EUR`.

## Position Resolution

Imports that reference a position resolve it inside the current account only:

1. unique active `isin` match;
2. otherwise unique active `symbol` match;
3. otherwise exact normalized `position_label` match.

If no position or several positions match, the row is staged with
`NEEDS_RESOLUTION`. In V1, those rows are not applied. The user must correct the
CSV or update the position separately, then stage the import again.

## Staging And Apply

Import data is staged in `PortfolioImportBatch` and `PortfolioImportRow`.
Preview rows can be:

- `READY`;
- `NEEDS_RESOLUTION`;
- `ERROR`;
- `IGNORED`;
- `APPLIED`.

Only `READY` rows are applied. Applying a batch runs in a transaction and uses
the existing portfolio repositories/services so portfolio invariants stay in one
place.

The UI revalidates the account detail page, accounts page, and dashboard after
an apply.

## Duplicate Protection

Transaction imports use `external_id` when present. Without it, Patriviz stores a
stable hash of the normalized row content. A row that was already applied for
the same account/import type is blocked during preview.

Positions are blocked when the account already contains the same normalized
label or ISIN. Valuations intentionally upsert the same position/date snapshot.

## Logging

Import actions emit structured server logs with only privacy-safe metadata:

- import kind;
- internal account and batch ids;
- row counts by status;
- apply result counts.

CSV content, raw row values, file contents, and untrusted parser error messages
must not be logged.
