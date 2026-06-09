import { describe, expect, it } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';

describe('portfolio analytics aggregate schema', () => {
  it('keeps account and profile aggregate rows cascaded with portfolio ownership', () => {
    const schema = fs.readFileSync(
      path.join(process.cwd(), 'prisma', 'schema.prisma'),
      'utf8',
    );

    expect(schema).toContain('model PortfolioAccountAnalyticsAggregate');
    expect(schema).toContain('model PortfolioProfileAnalyticsAggregate');
    expect(schema).toContain('model PortfolioAccountTimelineAggregate');
    expect(schema).toContain('model PortfolioProfileTimelineAggregate');
    expect(schema).toContain('@@unique([profileId, portfolioAccountId])');
    expect(schema).toContain(
      '@@unique([portfolioAccountId, kind, granularity, periodKey])',
    );
    expect(schema).toContain(
      '@@unique([profileId, kind, granularity, periodKey])',
    );
    expect(schema).toMatch(
      /profile\s+Profile\s+@relation\(fields: \[profileId\], references: \[id\], onDelete: Cascade\)/,
    );
    expect(schema).toMatch(
      /portfolioAccount\s+PortfolioAccount\s+@relation\(fields: \[portfolioAccountId\], references: \[id\], onDelete: Cascade\)/,
    );
    expect(schema).toContain('annualPerformance                Json?');
  });

  it('documents aggregate freshness, methods, and fallbacks', () => {
    const docs = fs.readFileSync(
      path.join(process.cwd(), 'docs', 'portfolio-analytics-aggregates.md'),
      'utf8',
    );
    const readme = fs.readFileSync(
      path.join(process.cwd(), 'README.md'),
      'utf8',
    );

    expect(readme).toContain('docs/portfolio-analytics-aggregates.md');
    expect(docs).toContain('PORTFOLIO_ANALYTICS_AGGREGATE_VERSION');
    expect(docs).toContain('status = FRESH');
    expect(docs).toContain('profileId');
    expect(docs).toContain('MODIFIED_DIETZ');
    expect(docs).toContain('NOT_COMPUTABLE');
    expect(docs).toContain('full-history fallback');
    expect(docs).toContain('recomputePortfolioAnalyticsForTouchedAccounts');
  });
});
