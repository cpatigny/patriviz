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
  });
});
