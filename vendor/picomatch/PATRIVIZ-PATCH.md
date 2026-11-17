# Local picomatch security patch

This directory contains the published `picomatch@4.0.7` distribution under its
MIT license. `lib/parse.js` applies the focused change proposed in
[upstream pull request #237](https://github.com/micromatch/picomatch/pull/237)
for [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf).
The upstream pull request was still open on 2026-11-17. The local version
`4.0.8-patriviz.1` identifies this patched copy; it is not an upstream release.

The root npm override routes `picomatch` 4.x to this package so Sentry's Rollup
tooling uses the patched parser. The change collapses a single branch containing
an unescaped, non-globstar `*` inside `+(...)` or `*(...)`, removing the nested
unbounded repetition while retaining matching behavior. Other upstream files
are unchanged apart from the local package metadata.

`scripts/picomatch-security.test.js` checks the vulnerable regular expressions,
representative matching behavior, and the installed Sentry dependency path.
`npm audit` does not inspect local package contents; a clean audit does not by
itself prove this patch safe. Remove this directory and the override once an
upstream patched release is available, and retain the regression tests.
