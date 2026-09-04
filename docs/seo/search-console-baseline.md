# Search Console organic baseline

This document records the pre-review organic-search baseline for Lot F. It
contains only aggregated, non-sensitive observations. The raw Search Console
export and user-provided captures remain outside Git.

## Measurement contract

| Setting                   | Baseline value                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Property                  | Domain property `patriviz.com`                                                                                     |
| Data source               | Google Search Console, Performance on Search export                                                                |
| Exported on               | 3 September 2026                                                                                                   |
| Complete inclusive period | 4–31 August 2026 (28 days)                                                                                         |
| Search type               | Web                                                                                                                |
| Country                   | France                                                                                                             |
| Device scope              | All devices, with the exported device split below                                                                  |
| Query classification      | Lowercase and collapse whitespace; `patriviz` or `patri viz` is branded, all other visible queries are non-branded |

The period is a complete 28-day baseline, not a post-deployment comparison.
Later reviews must reuse the same filters and exclude incomplete dates. Search
Console does not expose every total in the query rows, due to anonymization
and/or result truncation, so query totals must not be treated as exhaustive.

## Overall performance

| Scope       | Clicks | Impressions |   CTR | Average position |
| ----------- | -----: | ----------: | ----: | ---------------: |
| All devices |     10 |         478 | 2.09% |            19.14 |
| Desktop     |      9 |         245 | 3.67% |            14.58 |
| Mobile      |      1 |         231 | 0.43% |            24.06 |
| Tablet      |      0 |           2 |    0% |             8.50 |

The device figures reconcile exactly with the all-device total. The mobile and
desktop difference is an observation only: the sample is too small to attribute
it to technical performance, rankings, intent or page experience.

## Query visibility and brand split

| Query visibility class                                      | Clicks | Impressions | Share of total clicks | Share of total impressions |
| ----------------------------------------------------------- | -----: | ----------: | --------------------: | -------------------------: |
| Visible non-branded queries                                 |      3 |         273 |                 30.0% |                      57.1% |
| Visible branded queries                                     |      0 |           0 |                    0% |                         0% |
| Not exposed in query rows (anonymization and/or truncation) |      7 |         205 |                 70.0% |                      42.9% |
| Overall total                                               |     10 |         478 |                  100% |                       100% |

No visible query contains `patriviz` or `patri viz`. The portion not exposed in
the query rows cannot be classified as branded or non-branded and is not
estimated. Consequently, the
table does **not** prove that all baseline traffic is non-branded.

The largest visible query aggregate is `suivi patrimoine`: 1 click, 188
impressions, 0.53% CTR and average position 30.96. Other visible queries have
small samples. Their raw rows are deliberately not reproduced here because the
purpose of this record is measurement and overlap analysis, not publication of
the full export.

## Page aggregates

Search Console exposed four page rows in the export:

| Page                                  | Clicks | Impressions |   CTR | Average position |
| ------------------------------------- | -----: | ----------: | ----: | ---------------: |
| `/alternative-excel-suivi-patrimoine` |      2 |          45 | 4.44% |            11.29 |
| `/suivi-patrimoine`                   |      1 |         132 | 0.76% |            22.98 |
| `/suivi-patrimoine-manuel`            |      0 |          72 |    0% |            44.26 |
| `/suivi-cto`                          |      0 |          25 |    0% |            34.72 |

These page rows account for only 3 clicks and 274 impressions. They therefore
cannot be summed as a complete page-level representation of the 10 clicks and
478 impressions reported overall.

## Query-to-page overlap evidence

Only query/page views using the exact baseline period, Web search type and
France filter are comparable. CTR values marked “calculated” are clicks divided
by impressions from the same captured pair. Pair-level average position was not
visible in the supplied captures and remains unknown.

The overall 28-day baseline is factual and complete for the exported totals,
device split, visible query aggregates, visible page aggregates, index coverage
and available field CWV status. The planned exhaustive query/page sub-deliverable
is **incomplete**: three suspected groups have no comparable pair export, and
the two available query views do not expose pair-level average position. This
document records that gap rather than treating absent evidence as zero.

### Home, manual and no-bank group

| Query                    | Page                                  | Clicks | Impressions |                 CTR | Average position |
| ------------------------ | ------------------------------------- | -----: | ----------: | ------------------: | ---------------- |
| `suivi patrimoine`       | `/suivi-patrimoine`                   |      1 |         110 |  0.91% (calculated) | Not captured     |
| `suivi patrimoine`       | `/suivi-patrimoine-manuel`            |      0 |          71 |     0% (calculated) | Not captured     |
| `suivi patrimoine`       | `/alternative-excel-suivi-patrimoine` |      0 |           8 |     0% (calculated) | Not captured     |
| `excel suivi patrimoine` | `/alternative-excel-suivi-patrimoine` |      1 |           9 | 11.11% (calculated) | Not captured     |

For `suivi patrimoine`, the page rows total 189 impressions while the exported
query aggregate reports 188. This one-impression discrepancy is retained as a
Search Console UI/export limitation; the rows are not adjusted to force a match.
The evidence shows that three pages appeared for the same query, but it does not
by itself establish harmful cannibalization or justify consolidation.

### Other suspected groups

| Suspected group              | Comparable query/page evidence                          | Baseline interpretation                                      |
| ---------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| Wealth / dashboard           | No pair captured with the full baseline filter contract | Insufficient evidence for an overlap decision                |
| Portfolio / PEA / CTO        | No pair captured with the full baseline filter contract | The page aggregate for `/suivi-cto` is not a query/page pair |
| Gains / method / calculators | No pair captured with the full baseline filter contract | Insufficient evidence for an overlap decision                |

The user reports that the other queries inspected received zero clicks. No page
or impression values are inferred from that statement. Captures covering three
months or omitting the France filter are non-comparable and are excluded from
the baseline tables.

To complete this sub-deliverable, Search Console must be queried again with Web,
France and the exact 4–31 August 2026 range. For each relevant visible query in
the wealth/dashboard, portfolio/PEA/CTO and gains/method/calculator groups, open
the **Pages** dimension and export clicks, impressions, CTR and average position.
The same export is needed for `suivi patrimoine` and `excel suivi patrimoine` to
fill their missing pair-level positions. Zero-click pairs remain useful when
they have impressions; a zero-click statement alone is not a pair record.

## Index coverage

Search Console **Page indexing**, last updated 28 August 2026, reported:

| State or reason                 | Pages |
| ------------------------------- | ----: |
| Indexed                         |    14 |
| Not indexed — total             |    48 |
| Excluded by `noindex` tag       |     7 |
| Not found (404)                 |     1 |
| Page with redirect              |     1 |
| Crawled — currently not indexed |    39 |

The 62 known pages include URLs known to Google beyond the current 19-URL
sitemap, such as historical or discovered URLs. The reason counts are a triage
signal only. The report does not establish that any listed exclusion is wrong,
and this baseline makes no redirect, merge or `noindex` recommendation.

## Field Core Web Vitals

On 3 September 2026, the Search Console Core Web Vitals report stated that there
was not enough Chrome UX Report usage data in the previous 90 days for either
mobile or desktop.

| Device  | Field CWV status             | Field INP |
| ------- | ---------------------------- | --------- |
| Mobile  | Insufficient CrUX usage data | Unknown   |
| Desktop | Insufficient CrUX usage data | Unknown   |

No field pass/fail conclusion is possible. Lighthouse TBT remains laboratory
data and is not substituted for INP.

## Limits and next comparison

- The query rows do not expose 70% of clicks and 42.9% of impressions in this
  export because of anonymization and/or result truncation; that remainder must
  stay unclassified.
- Pair-level positions were not captured, and only two query views meet the full
  comparison contract.
- Exhaustive query/page coverage remains pending for three suspected groups;
  Task 2's aggregate baseline is recorded, but that planned sub-deliverable is
  not complete.
- Low volumes make CTR and position volatile, particularly by device.
- Index coverage was updated three days before the performance period ended.
- Field CWV is unavailable because CrUX has insufficient traffic.
- No causal effect can be assigned to an SEO lot from this pre-review snapshot.

After at least 28 comparable post-deployment days, repeat the same date-length,
country, search-type, device, query and page exports. Any keep, rewrite, merge,
redirect, `noindex` or content-expansion proposal remains a separate decision
that must cite the resulting query/page evidence.
