import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const workspaceRoot = process.cwd();

type RouteRateLimitCoverage =
  | {
      kind: 'direct-policy';
      policyName: string;
    }
  | {
      kind: 'exempt';
      marker: string;
    }
  | {
      kind: 'proxy-policy';
      marker: string;
    };

const routeRateLimitCoverage: Record<string, RouteRateLimitCoverage> = {
  'app/admin/accounts/[userId]/export/route.ts': {
    kind: 'direct-policy',
    policyName: 'adminDataExport',
  },
  'app/admin/accounts/[userId]/legal-acceptances/[acceptanceId]/proof/route.ts':
    {
      kind: 'direct-policy',
      policyName: 'adminDataExport',
    },
  'app/admin/sensitive-auth/verified/route.ts': {
    kind: 'direct-policy',
    policyName: 'sensitiveMutation',
  },
  'app/api/analytics/journey/route.ts': {
    kind: 'exempt',
    marker: 'intentionally exempt from rate limiting',
  },
  'app/api/auth/[...nextauth]/route.ts': {
    kind: 'proxy-policy',
    marker: "pathname.startsWith('/api/auth/')",
  },
  'app/api/billing/checkout/route.ts': {
    kind: 'direct-policy',
    policyName: 'billingMutation',
  },
  'app/api/billing/portal/route.ts': {
    kind: 'direct-policy',
    policyName: 'billingMutation',
  },
  'app/api/billing/webhook/route.ts': {
    kind: 'direct-policy',
    policyName: 'stripeWebhook',
  },
  'app/api/billing/withdrawal/route.ts': {
    kind: 'direct-policy',
    policyName: 'billingMutation',
  },
  'app/api/billing/withdrawal/receipt/route.ts': {
    kind: 'direct-policy',
    policyName: 'readExpensive',
  },
  'app/api/cron/billing-withdrawals/route.ts': {
    kind: 'direct-policy',
    policyName: 'cronEndpoint',
  },
  'app/api/cron/legal-acceptance-purge/route.ts': {
    kind: 'direct-policy',
    policyName: 'cronEndpoint',
  },
  'app/api/cron/portfolio-import-cleanup/route.ts': {
    kind: 'direct-policy',
    policyName: 'cronEndpoint',
  },
  'app/api/cron/session-cleanup/route.ts': {
    kind: 'direct-policy',
    policyName: 'cronEndpoint',
  },
  'app/api/health/live/route.ts': {
    kind: 'exempt',
    marker: 'intentionally exempt from rate limiting',
  },
  'app/api/health/ready/route.ts': {
    kind: 'exempt',
    marker: 'intentionally exempt from rate limiting',
  },
  'app/api/observability/valuation-client-slow/route.ts': {
    kind: 'direct-policy',
    policyName: 'mutationDefault',
  },
  'app/api/public-header-session/route.ts': {
    kind: 'direct-policy',
    policyName: 'authRead',
  },
  'app/settings/account-deletion/verified/route.ts': {
    kind: 'direct-policy',
    policyName: 'sensitiveMutation',
  },
  'app/settings/data-export/verified/route.ts': {
    kind: 'direct-policy',
    policyName: 'sensitiveMutation',
  },
  'app/settings/export/route.ts': {
    kind: 'direct-policy',
    policyName: 'dataExport',
  },
};

describe('route handler rate-limit coverage', () => {
  it('requires every route handler to declare a rate-limit policy or documented exemption', async () => {
    const routeFiles = await listRouteHandlers(path.join(workspaceRoot, 'app'));
    const actualRoutes = routeFiles
      .map((filePath) => toWorkspaceRelativeRoute(filePath))
      .sort();
    const expectedRoutes = Object.keys(routeRateLimitCoverage).sort();

    expect(actualRoutes).toEqual(expectedRoutes);

    const proxyContent = await readFile(
      path.join(workspaceRoot, 'proxy.ts'),
      'utf8',
    );

    for (const routePath of actualRoutes) {
      const coverage = routeRateLimitCoverage[routePath];

      expect(coverage).toBeDefined();

      const routeContent = await readFile(
        path.join(workspaceRoot, routePath),
        'utf8',
      );

      assertRouteCoverage({
        coverage: coverage!,
        proxyContent,
        routeContent,
      });
    }
  });
});

async function listRouteHandlers(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const routeHandlers: string[] = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      routeHandlers.push(...(await listRouteHandlers(entryPath)));
      continue;
    }

    if (entry.name === 'route.ts') {
      routeHandlers.push(entryPath);
    }
  }

  return routeHandlers;
}

function toWorkspaceRelativeRoute(filePath: string) {
  return path.relative(workspaceRoot, filePath).replaceAll(path.sep, '/');
}

function assertRouteCoverage(input: {
  coverage: RouteRateLimitCoverage;
  proxyContent: string;
  routeContent: string;
}) {
  if (input.coverage.kind === 'direct-policy') {
    expect(input.routeContent).toContain('enforceRateLimit');
    expect(input.routeContent).toContain(
      `RATE_LIMIT_POLICY_NAMES.${input.coverage.policyName}`,
    );
    return;
  }

  if (input.coverage.kind === 'proxy-policy') {
    expect(input.proxyContent).toContain(input.coverage.marker);
    return;
  }

  expect(input.routeContent).toContain(input.coverage.marker);
}
