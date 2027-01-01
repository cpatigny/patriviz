# Financial invariants

Use these examples when changing the portfolio ledger, import validation or
valuation projections. The [domain policies](../portfolio-domain-policies.md)
define write boundaries and account locks.

## Amounts, units and fees

Use the [money helpers](../../lib/portfolio/money.ts) for exact arithmetic.
Keep euro amounts in cents and quantities at eight decimal places during
ledger calculations. Round at the specified business boundary. Keep formatted
display values out of calculations.

For amount-only supports, distinguish the gross trade from the stored cash
movement. The examples below use euros.

| Event                           | Cash effect | Effect on invested value used for the next disposal |
| ------------------------------- | ----------: | --------------------------------------------------: |
| Purchase of 1,000 with a 10 fee |      −1,010 |                                              +1,000 |
| Sale of 1,000 with a 10 fee     |        +990 |                                              −1,000 |

An internal switch moves value between supports. Use the recorded outgoing
amount once and the incoming amount actually invested. Do not charge the
outgoing fee a second time or count a switch as an external contribution.

## Valuations and disposals

- Start from the latest manual valuation. Carry subsequent invested capital
  into the next sale calculation. A new manual valuation supersedes that
  running estimate. Never overwrite the original statement with a projection.
- A support valued at 1,000 receives a gross purchase of 1,000 and then a gross
  sale of 1,000. Its residual value is 1,000. A further sale of 100 leaves 900.
  The purchase must only be counted once.
- A support purchased for 10,000 and valued at 12,000 still has 2,000 of
  estimated value after a gross sale of 10,000. Net contributions alone cannot
  establish that an amount-only support is closed.
- For quantity-based supports, preserve the implied unit price on partial
  sales. Ten units valued at 1,200 leave 720 after selling four. Selling the
  remaining six clears the mark. A later repurchase must not revive it.
- Compare cash, holdings and total wealth separately. For an execution at the
  marked price, moving value to cash preserves total wealth before fees.
  Unrealized gains on the remaining units and account performance measure
  different things.

See the [valuation regression tests](../../lib/portfolio/portfolio-valuations.test.ts).

## Ordering and CSV imports

Replay events by business date, intraday order and deterministic ID tie-breaker.
Keep business dates stable across time zones. For calendar ranges, clamp the
day to the target month, including February in leap years.

When a backdated movement affects a later split, recompute its implied
adjustment before validating the next buffered row. For example, ten units
with a recorded post-split quantity of twenty initially require an adjustment
of ten. Inserting a sale of five before the split changes the adjustment to
fifteen. A subsequent sale of twenty must succeed and another sale of one
must fail. Checking only the number of accepted rows would miss a swap.

Check persisted broker IDs and amounts, duplicate handling, quota enforcement
and rollback on write failure. See the [import integration tests](../../tests/integration/portfolio-import-hardening.integration.test.ts)
and [CSV format](../portfolio-csv-imports.md).

## Derived data

Compare account details, dashboard totals and timelines at the same effective
date, currency and account scope. Exercise both recalculation from source
history and reads from persisted aggregates. When old results become invalid,
update the aggregate version or invalidate affected results and verify that
stale computations cannot replace newer data. Follow the
[aggregate rebuild policy](../portfolio-analytics-aggregates.md).
