# Local deepmerge security patch

Based on the CommonJS distribution and type definitions of `deepmerge@4.3.1`,
under the included MIT license. No upstream release fixes
[GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4)
as of 2026-11-16.

The root npm override makes Jest and shadcn use this same local package.
The patch filters `__proto__` from both the target and source keys, including
recursive merges, and writes own data properties without invoking inherited
setters. Other upstream behavior and type definitions are preserved.

`tests/architecture/deepmerge-security.test.ts` reproduces the original failure
and covers nested placeholders, array cloning, symbols, `all`, and custom merges.
These tests are required because npm audit does not assess the contents of local
packages. A clean audit alone does not validate this patch.

Replace this directory and its override with an upstream fixed release when one
is available, and keep the regression tests. Upstream code is excluded from the
project's lint and formatting rules to keep the patch small and reviewable.
