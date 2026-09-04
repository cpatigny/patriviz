# Google Search Console measurement runbook

This runbook defines the user-controlled setup and the repeatable exports used by
Lot F. It contains no Google account identifier, credential, DNS token or raw
Search Console export.

## Guardrails

- Use the domain property `patriviz.com` so that all protocols and subdomains are
  covered.
- The Google sign-in, permission grant and DNS change are performed by the site
  owner. If an agent assists through a browser, it must obtain confirmation at
  the moment of the external change.
- Never paste a DNS verification token, OAuth secret or account identifier into
  the repository, an issue, a commit or the tracker.
- Keep raw exports outside the repository. Only aggregated, non-sensitive tables
  may be added to `docs/seo/`.
- Do not infer verification, sitemap submission or data availability from this
  document. Record each result in the tracker only after observing it in Search
  Console.

## 1. Verify the domain property

1. Sign in to [Google Search Console](https://search.google.com/search-console/)
   with the Google account that will own Patriviz search data.
2. Add a **Domain** property with the value `patriviz.com` (not a URL-prefix
   property).
3. Copy the DNS verification record supplied by Google into the DNS provider.
   It is generally a TXT record, but Google may offer a CNAME or an automated
   provider integration. The DNS change occurs outside this repository and
   remains an explicit owner action.
4. Return to Search Console and select **Verify** after DNS propagation.
5. In the tracker, record only the verification date and the observed status.
   Do not record the verification-record value, account email, property
   identifier or screenshots containing account details.

If DNS verification cannot be completed, leave the status pending and record the
non-sensitive reason (for example, `DNS propagation pending`). Do not substitute
a URL-prefix property silently; document and approve that scope change first.

## 2. Submit and inspect the sitemap

After the domain property is verified:

1. Open **Indexing → Sitemaps** for `patriviz.com`.
2. Submit `https://patriviz.com/sitemap.xml`.
3. Wait for Search Console to report a processing result, then record in the
   tracker:
   - submission date;
   - processing status;
   - discovered URL count;
   - reported errors or `none`.
4. Open the sitemap detail and confirm that the displayed URL is exactly
   `https://patriviz.com/sitemap.xml`.

A successful HTTP response from the public sitemap is not proof that Search
Console accepted it. Keep its Search Console status `unknown` until the result is
observed there.

## 3. Export the baseline

Use **Performance → Search results** with this filter contract:

| Setting     | Required value                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Search type | Web                                                                                                                             |
| Date range  | At least 28 complete days; exclude partial or delayed dates and record the exact inclusive start/end dates                      |
| Country     | France                                                                                                                          |
| Devices     | Export `All devices`, then separate `Mobile`, `Desktop` and `Tablet` views                                                      |
| Dimensions  | Export the `Queries` view and the `Pages` view; preserve query-to-page pairs where the interface or approved API access permits |
| Metrics     | Clicks, impressions, CTR and average position                                                                                   |

If fewer than 28 complete days are available, label the baseline **provisional**
and record its exact date range. Do not extrapolate missing days.

### Branded and non-branded rule

Normalize queries to lowercase and collapse whitespace. Classify a query as
`branded` when it contains `patriviz` or `patri viz`; classify all other queries
as `non-branded`. Add a spelling variant only when it is actually present in the
export, and document that variant with the baseline so later comparisons use the
same rule. Keep totals not exposed in Search Console query rows because of
anonymization and/or result truncation out of both classes rather than estimating
them.

### Required baseline record

The aggregated baseline must state:

- export date, exact data range, property scope, search type and country;
- device view and branded/non-branded rule;
- clicks, impressions, CTR and average position;
- indexed-page status from **Indexing → Pages**;
- field Core Web Vitals from **Experience → Core Web Vitals**, including field
  INP when reported (never substitute Lighthouse TBT);
- any delay, incident, deployment or missing-data limitation affecting
  comparability.

Retain raw CSV/Sheets exports outside Git. Before committing an aggregate,
inspect it for account identifiers and low-volume query data that should not be
published.

## 4. Observation and decisions

Repeat the same filters after at least 28 comparable post-deployment days.
Separate branded from non-branded results whenever the data permits. A suspected
query overlap is not proven cannibalization: any `keep`, `rewrite`,
`merge + redirect` or expansion recommendation must cite the corresponding
query/page evidence and account for deployments or other confounders.

No merge, redirect or `noindex` action belongs to this setup procedure. Such a
change requires its own approved implementation scope after the observation
window.
