#!/usr/bin/env node

/**
 * @fileoverview Measures authenticated page responses against a heavy
 * portfolio profile on local or staging environments.
 */

import { performance } from 'node:perf_hooks';

import devPortfolioDb from './dev-portfolio-db.js';
import {
  createPerfSessionToken,
  formatBytes,
  formatMilliseconds,
  getCliOption,
  getPercentile,
  getPositiveIntegerOption,
  getSmokeRouteStatus,
  hasCliFlag,
  isMainModule,
  listHeavyAccountIds,
  normalizeBaseUrl,
  resolvePerfTargetUser,
} from './perf-script-helpers.mjs';

const { createDevDatabasePool, hasHelpFlag } = devPortfolioDb;

const DEFAULT_BASE_URL = 'http://127.0.0.1:3000';
const DEFAULT_ACCOUNT_LIMIT = 3;
const DEFAULT_RUNS = 3;
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_WARN_MS = 2_500;
const DEFAULT_WARN_KIB = 300;
const SESSION_COOKIE_NAME = 'authjs.session-token';

if (isMainModule(import.meta.url)) {
  void main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

/**
 * Builds the route list measured by the heavy portfolio smoke script.
 *
 * @param {readonly string[]} accountIds Account ids to include.
 * @returns {{ label: string; path: string }[]} Route descriptors.
 */
export function buildHeavyPortfolioSmokeRoutes(accountIds) {
  const accountRoutes = accountIds.flatMap((accountId, index) => [
    {
      label: `account_${index + 1}`,
      path: `/accounts/${accountId}`,
    },
    {
      label: `account_${index + 1}_operations`,
      path: `/accounts/${accountId}?opPage=1#operations`,
    },
    {
      label: `account_${index + 1}_valuations`,
      path: `/accounts/${accountId}?valPage=1#valuations`,
    },
  ]);

  return [
    { label: 'dashboard', path: '/dashboard' },
    { label: 'accounts', path: '/accounts' },
    ...accountRoutes,
  ];
}

async function main(argv) {
  if (hasHelpFlag(argv)) {
    printUsage();
    return;
  }

  const baseUrl = normalizeBaseUrl(
    getCliOption(argv, 'base-url') ?? DEFAULT_BASE_URL,
  );
  const runs = getPositiveIntegerOption(argv, 'runs', DEFAULT_RUNS);
  const accountLimit = getPositiveIntegerOption(
    argv,
    'accounts',
    DEFAULT_ACCOUNT_LIMIT,
  );
  const warnMs = getPositiveIntegerOption(argv, 'warn-ms', DEFAULT_WARN_MS);
  const warnKiB = getPositiveIntegerOption(argv, 'warn-kib', DEFAULT_WARN_KIB);
  const failOnWarn = hasCliFlag(argv, 'fail-on-warn');
  const timeoutMs = getPositiveIntegerOption(
    argv,
    'timeout-ms',
    DEFAULT_TIMEOUT_MS,
  );
  const pool = createDevDatabasePool();
  const client = await pool.connect();

  try {
    const target = await resolvePerfTargetUser(client, argv);
    const sessionToken = await createPerfSessionToken(client, target.userId);
    const accountIds = await listHeavyAccountIds(
      client,
      target.profileId,
      accountLimit,
    );

    if (accountIds.length === 0) {
      throw new Error('No active portfolio accounts found for this profile.');
    }

    const routeResults = [];

    for (const route of buildHeavyPortfolioSmokeRoutes(accountIds)) {
      routeResults.push(
        await measureRoute({
          baseUrl,
          route,
          runs,
          sessionToken,
          timeoutMs,
        }),
      );
    }

    printSmokeSummary({
      baseUrl,
      email: target.email,
      profileId: target.profileId,
      routeResults,
      timeoutMs,
      warnBytes: warnKiB * 1024,
      warnKiB,
      warnMs,
    });

    if (
      routeResults.some((result) => result.failed) ||
      (failOnWarn &&
        routeResults.some(
          (result) =>
            getSmokeRouteStatus(result, {
              warnBytes: warnKiB * 1024,
              warnMs,
            }) === 'WARN',
        ))
    ) {
      process.exitCode = 1;
    }
  } finally {
    client.release();
    await pool.end();
  }
}

async function measureRoute({ baseUrl, route, runs, sessionToken, timeoutMs }) {
  const samples = [];
  let failed = false;

  for (let run = 1; run <= runs; run += 1) {
    const url = new URL(route.path, baseUrl);
    const startedAt = performance.now();
    let sample;

    try {
      const response = await fetch(url, {
        headers: {
          Cookie: `${SESSION_COOKIE_NAME}=${sessionToken}`,
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body = await response.text();
      const redirected = response.status >= 300 && response.status < 400;

      sample = {
        bodyBytes: Buffer.byteLength(body),
        durationMs: performance.now() - startedAt,
        error: null,
        run,
        status: response.status,
      };

      if (!response.ok || redirected) {
        failed = true;
      }
    } catch (error) {
      sample = {
        bodyBytes: 0,
        durationMs: performance.now() - startedAt,
        error: error instanceof Error ? error.message : String(error),
        run,
        status: 0,
      };
      failed = true;
    }

    samples.push(sample);
  }

  const durations = samples
    .map((sample) => sample.durationMs)
    .sort((left, right) => left - right);

  return {
    failed,
    label: route.label,
    maxMs: Math.max(...durations),
    maxBodyBytes: Math.max(...samples.map((sample) => sample.bodyBytes)),
    medianMs: getPercentile(durations, 0.5),
    minMs: Math.min(...durations),
    path: route.path,
    samples,
  };
}

function printSmokeSummary({
  baseUrl,
  email,
  profileId,
  routeResults,
  timeoutMs,
  warnBytes,
  warnKiB,
  warnMs,
}) {
  console.log(`Heavy portfolio smoke`);
  console.log(`Base URL: ${baseUrl}`);
  console.log(`User: ${email}`);
  console.log(`Profile: ${profileId}`);
  console.log(`Warn threshold: ${formatMilliseconds(warnMs)}`);
  console.log(`HTML size warning: ${warnKiB.toFixed(0)} KiB`);
  console.log(`Request timeout: ${formatMilliseconds(timeoutMs)}`);
  console.log('');

  for (const result of routeResults) {
    const latestSample = result.samples.at(-1);
    const status = getSmokeRouteStatus(result, { warnBytes, warnMs });

    console.log(
      [
        status.padEnd(4),
        result.label.padEnd(22),
        `median=${formatMilliseconds(result.medianMs).padStart(10)}`,
        `min=${formatMilliseconds(result.minMs).padStart(10)}`,
        `max=${formatMilliseconds(result.maxMs).padStart(10)}`,
        `last_status=${String(latestSample?.status ?? '').padStart(3)}`,
        `last_html=${formatBytes(latestSample?.bodyBytes ?? 0).padStart(9)}`,
        latestSample?.error ? `error=${latestSample.error}` : '',
        result.path,
      ]
        .filter(Boolean)
        .join('  '),
    );
  }
}

function printUsage() {
  console.log(`Usage: node scripts/smoke-heavy-portfolio.mjs --email=<email> [options]

Measures authenticated server responses against an already-seeded heavy profile.

Options:
  --base-url=<url>      App URL to test. Defaults to ${DEFAULT_BASE_URL}
  --email=<email>       User email used to create a temporary DB session
  --profile-id=<id>     Profile id alternative. Use --email if profile has several users
  --accounts=<count>    Number of heavy account detail pages to measure. Defaults to ${DEFAULT_ACCOUNT_LIMIT}
  --runs=<count>        Number of HTTP samples per route. Defaults to ${DEFAULT_RUNS}
  --timeout-ms=<ms>     Per-request timeout. Defaults to ${DEFAULT_TIMEOUT_MS}
  --warn-ms=<ms>        Median duration warning threshold. Defaults to ${DEFAULT_WARN_MS}
  --warn-kib=<kib>      HTML response size warning threshold. Defaults to ${DEFAULT_WARN_KIB}
  --fail-on-warn        Exit with failure when a route exceeds warning thresholds
  --help                Show this message

Expected flow:
  npm run build
  npm run start
  npm run perf:seed-heavy -- --email=you@example.com --replace
  npm run perf:smoke-heavy -- --email=you@example.com --base-url=http://127.0.0.1:3000
`);
}
