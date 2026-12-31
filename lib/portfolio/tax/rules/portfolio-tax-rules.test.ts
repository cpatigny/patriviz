import { describe, expect, it } from '@jest/globals';

import {
  getPortfolioTaxRuleConfig,
  getPortfolioTaxRuleFreshnessDiagnostics,
  getPortfolioTaxRuleSourceNotes,
  isPortfolioTaxRuleEffectiveOn,
  PORTFOLIO_TAX_RULE_EXPIRY_WARNING_DAYS,
  PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS,
  PORTFOLIO_TAX_RULES_REVIEWED_AT,
  PORTFOLIO_TAX_RULES,
  PORTFOLIO_TAX_SOURCE_NOTES,
  type PortfolioTaxRuleConfig,
} from './portfolio-tax-rules';

describe('portfolio tax rules', () => {
  const taxRuleReviewDate = new Date(
    `${PORTFOLIO_TAX_RULES_REVIEWED_AT}T00:00:00.000Z`,
  );

  it('keeps every configured rule traceable to official sources and dates', () => {
    const ruleIds = new Set<string>();

    for (const rule of Object.values(
      PORTFOLIO_TAX_RULES,
    ) as PortfolioTaxRuleConfig[]) {
      expect(rule.id).toMatch(/^[A-Z0-9_]+$/);
      expect(ruleIds.has(rule.id)).toBe(false);
      expect(rule.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rule.label.trim().length).toBeGreaterThan(0);
      expect(rule.label).not.toBe(rule.id);

      if (rule.effectiveTo) {
        expect(rule.effectiveTo).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(rule.effectiveTo >= rule.effectiveFrom).toBe(true);
      }

      expect(rule.sourceNotes.length).toBeGreaterThan(0);

      for (const sourceNote of rule.sourceNotes) {
        expect(sourceNote.accessedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(sourceNote.label.trim().length).toBeGreaterThan(0);
        expect(sourceNote.url).toMatch(/^https:\/\/.+/);
      }

      ruleIds.add(rule.id);
    }
  });

  it('keeps the central source note registry normalized', () => {
    const sourceKeys = new Set<string>();

    for (const sourceNote of PORTFOLIO_TAX_SOURCE_NOTES) {
      expect(sourceNote.accessedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sourceNote.label.trim().length).toBeGreaterThan(0);
      expect(sourceNote.url).toMatch(/^https:\/\/.+/);

      const sourceKey = `${sourceNote.label}-${sourceNote.url}`;

      expect(sourceKeys.has(sourceKey)).toBe(false);
      sourceKeys.add(sourceKey);
    }
  });

  it('keeps active tax rule sources recently reviewed', () => {
    expect(PORTFOLIO_TAX_RULE_EXPIRY_WARNING_DAYS).toBeGreaterThan(0);

    for (const sourceNote of PORTFOLIO_TAX_SOURCE_NOTES) {
      const accessedAt = new Date(`${sourceNote.accessedAt}T00:00:00.000Z`);
      const ageInDays =
        (taxRuleReviewDate.getTime() - accessedAt.getTime()) /
        (24 * 60 * 60 * 1000);

      expect(ageInDays).toBeGreaterThanOrEqual(0);
      expect(ageInDays).toBeLessThanOrEqual(
        PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS,
      );
    }
  });

  it('reports stale sources and rule expiration windows', () => {
    const sourceNotes = [
      {
        accessedAt: '2024-01-01',
        label: 'Old source',
        url: 'https://example.com/old',
      },
      {
        accessedAt: '2026-02-16',
        label: 'Fresh source',
        url: 'https://example.com/fresh',
      },
      {
        accessedAt: '2026-02-18',
        label: 'Future source',
        url: 'https://example.com/future',
      },
    ];
    const baseRule = PORTFOLIO_TAX_RULES.pfu2026CapitalIncome;
    const diagnostics = getPortfolioTaxRuleFreshnessDiagnostics({
      checkedAt: new Date('2026-02-17T12:00:00.000Z'),
      expiryWarningDays: 45,
      maxSourceAgeDays: 370,
      rules: [
        {
          ...baseRule,
          effectiveTo: '2026-02-16',
          id: 'EXPIRED_RULE',
          label: 'Expired rule',
        },
        {
          ...baseRule,
          effectiveTo: '2026-03-15',
          id: 'EXPIRING_RULE',
          label: 'Expiring rule',
        },
        {
          ...baseRule,
          effectiveTo: '2026-12-31',
          id: 'FRESH_RULE',
          label: 'Fresh rule',
        },
      ],
      sourceNotes,
    });

    expect(diagnostics).toEqual([
      {
        ageInDays: 778,
        kind: 'source_stale',
        sourceLabel: 'Old source',
        sourceUrl: 'https://example.com/old',
      },
      {
        ageInDays: -1,
        kind: 'source_accessed_in_future',
        sourceLabel: 'Future source',
        sourceUrl: 'https://example.com/future',
      },
      {
        daysUntilExpiration: -1,
        effectiveTo: '2026-02-16',
        kind: 'rule_expired',
        ruleId: 'EXPIRED_RULE',
        ruleLabel: 'Expired rule',
      },
      {
        daysUntilExpiration: 26,
        effectiveTo: '2026-03-15',
        kind: 'rule_expiring',
        ruleId: 'EXPIRING_RULE',
        ruleLabel: 'Expiring rule',
      },
    ]);
  });

  it('keeps the current fiscal registry free of freshness diagnostics at review date', () => {
    expect(
      getPortfolioTaxRuleFreshnessDiagnostics({
        checkedAt: taxRuleReviewDate,
      }),
    ).toEqual([]);
  });

  it('does not persist computed tax estimate amounts in Prisma schema', async () => {
    const { readFile } = await import('node:fs/promises');
    const schema = await readFile('prisma/schema.prisma', 'utf8');

    expect(schema).not.toMatch(/\bmodel\s+PortfolioTaxEstimate\b/);
    expect(schema).not.toMatch(/\bmodel\s+PortfolioTaxEstimateSnapshot\b/);
    expect(schema).not.toMatch(/\bestimatedTax[A-Za-z]*\s+/);
    expect(schema).not.toMatch(/\bafterTax[A-Za-z]*\s+/);
    expect(schema).not.toMatch(/\btaxableGain[A-Za-z]*\s+/);
  });

  it('checks fiscal rule effective-date boundaries in UTC dates', () => {
    const openEndedRule = PORTFOLIO_TAX_RULES.pfu2026CapitalIncome;

    expect(
      isPortfolioTaxRuleEffectiveOn(
        openEndedRule,
        new Date('2025-12-31T23:59:59.999Z'),
      ),
    ).toBe(false);
    expect(
      isPortfolioTaxRuleEffectiveOn(
        openEndedRule,
        new Date('2026-01-01T00:00:00.000Z'),
      ),
    ).toBe(true);
    expect(
      isPortfolioTaxRuleEffectiveOn(openEndedRule, new Date('2027-01-01')),
    ).toBe(true);

    expect(
      isPortfolioTaxRuleEffectiveOn(
        {
          ...openEndedRule,
          effectiveFrom: '2026-01-01',
          effectiveTo: '2026-12-31',
        },
        new Date('2026-12-31T23:59:59.999Z'),
      ),
    ).toBe(true);
    expect(
      isPortfolioTaxRuleEffectiveOn(
        {
          ...openEndedRule,
          effectiveFrom: '2026-01-01',
          effectiveTo: '2026-12-31',
        },
        new Date('2027-01-01T00:00:00.000Z'),
      ),
    ).toBe(false);
  });

  it('documents the fiscal rule update workflow', async () => {
    const { readFile } = await import('node:fs/promises');
    const workflow = await readFile('docs/tax-rule-update-workflow.md', 'utf8');

    expect(workflow).toContain(
      'lib/portfolio/tax/rules/portfolio-tax-rules.ts',
    );
    expect(workflow).toContain('sourceNotes');
    expect(workflow).toContain('PORTFOLIO_TAX_RULE_SOURCE_MAX_AGE_DAYS');
    expect(workflow).toContain('isPortfolioTaxRuleEffectiveOn');
    expect(workflow).toContain('getPortfolioTaxRuleFreshnessDiagnostics');
    expect(workflow).toContain('FULL_LIQUIDATION_TODAY');
    expect(workflow).toContain('Critères production');
    expect(workflow).toContain('pas de table ni de champ');
    expect(workflow).toContain('date d’estimation explicite');
    expect(workflow).toContain('raison structurée');
    expect(workflow).toContain('docs/tax-manual-qa-guide.md');
    expect(workflow).toContain('PortfolioTaxImportBatch');
    expect(workflow).toContain('npm run check:fiscal');
    expect(workflow).toContain('npm run check:tax-rules');
    expect(workflow).toContain('Données à compléter');
    expect(workflow).toContain('npm run test:run');
    expect(workflow).toContain('npm run test:e2e:fiscal');
  });

  it('documents manual fiscal QA scenarios', async () => {
    const { readFile } = await import('node:fs/promises');
    const guide = await readFile('docs/tax-manual-qa-guide.md', 'utf8');

    expect(guide).toContain('Dashboard');
    expect(guide).toContain('Page Compte');
    expect(guide).toContain('Historique fiscal manuel');
    expect(guide).toContain('Import fiscal crypto');
    expect(guide).toContain('Données fiscales utilisées pour l’estimation');
    expect(guide).toContain('Données à compléter');
    expect(guide).toContain('Fiabilité');
    expect(guide).toContain('Complétude des données fiscales');
    expect(guide).toContain('date d’estimation');
    expect(guide).toContain('effective à la date d’estimation');
    expect(guide).toContain('historique fiscal du compte');
    expect(guide).toContain('historique fiscal avec prix de revient incomplet');
    expect(guide).toContain('Comptes demo à vérifier');
    expect(guide).toContain('[Démo+] Assurance-vie Durable');
    expect(guide).toContain('[Démo+] Assurance-vie Historique');
    expect(guide).toContain('[Démo+] CTO Dividendes');
    expect(guide).toContain('[Démo+] PER Mixte');
    expect(guide).toContain('[Démo+] PEE Entreprise');
    expect(guide).toContain('[Démo+] PERCO / PERECO');
    expect(guide).toContain('npm run check:fiscal');
    expect(guide).toContain('npm run check:tax-rules');
    expect(guide).toContain('PEE/PERCO');
    expect(guide).toContain('npm run test:run');
    expect(guide).toContain('npm run test:e2e:fiscal');
  });

  it('keeps technical tax rule ids out of runtime UI source', async () => {
    const ruleIds = Object.values(PORTFOLIO_TAX_RULES).map((rule) => rule.id);
    const files = await runtimeUiSources();
    const offenders: string[] = [];

    for (const { file, contents } of files) {
      for (const ruleId of ruleIds) {
        if (contents.includes(ruleId)) {
          offenders.push(`${file}: ${ruleId}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  }, 30000);

  it('keeps temporary fiscal wording out of user-facing tax copy', async () => {
    const files = [
      ...(await runtimeUiSources()),
      ...(await readSources([
        'lib/portfolio/tax/estimates/portfolio-tax-diagnostics.ts',
        'lib/portfolio/tax/estimates/portfolio-tax-estimates.ts',
      ])),
    ];
    const forbiddenPatterns = [
      /Non estimable en v1/i,
      /Non estimable pour l[’']instant/i,
      /pas encore mod[ée]lis[ée]/i,
    ];
    const offenders: string[] = [];

    for (const { file, contents } of files) {
      for (const pattern of forbiddenPatterns) {
        if (pattern.test(contents)) {
          offenders.push(`${file}: ${pattern.source}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  }, 30000);

  it('runs fiscal checks in CI', async () => {
    const { readFile } = await import('node:fs/promises');
    const workflow = await readFile('.github/workflows/ci.yml', 'utf8');

    expect(workflow).toContain('npm run check:tax-freshness');
    expect(workflow).toContain('npm run test:run');
  });

  it('keeps PFU 2026 rate components consistent', () => {
    const rule = PORTFOLIO_TAX_RULES.pfu2026CapitalIncome;

    expect(rule.incomeTaxRate).toBe(0.128);
    expect(rule.socialContributionRate).toBe(0.186);
    expect(rule.totalFlatTaxRate).toBe(
      (rule.incomeTaxRate ?? 0) + (rule.socialContributionRate ?? 0),
    );
  });

  it('returns official source notes for a known tax rule id', () => {
    expect(
      getPortfolioTaxRuleSourceNotes(
        PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.id,
      ),
    ).toEqual(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.sourceNotes);
  });

  it('returns full config for a known tax rule id', () => {
    expect(
      getPortfolioTaxRuleConfig(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome.id),
    ).toEqual(PORTFOLIO_TAX_RULES.pfu2026CapitalIncome);
  });

  it('returns an empty source list for unknown or empty tax rule ids', () => {
    expect(getPortfolioTaxRuleSourceNotes('UNKNOWN_RULE')).toEqual([]);
    expect(getPortfolioTaxRuleSourceNotes(null)).toEqual([]);
    expect(getPortfolioTaxRuleSourceNotes(undefined)).toEqual([]);
  });

  it('returns null config for unknown or empty tax rule ids', () => {
    expect(getPortfolioTaxRuleConfig('UNKNOWN_RULE')).toBeNull();
    expect(getPortfolioTaxRuleConfig(null)).toBeNull();
    expect(getPortfolioTaxRuleConfig(undefined)).toBeNull();
  });
});

async function listRuntimeUiSourceFiles(
  roots: readonly string[],
): Promise<string[]> {
  const { readdir } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const files: string[] = [];

  for (const root of roots) {
    const entries = await readdir(root, { withFileTypes: true });

    for (const entry of entries) {
      const path = join(root, entry.name);

      if (entry.isDirectory()) {
        files.push(...(await listRuntimeUiSourceFiles([path])));
        continue;
      }

      if (isRuntimeUiSourceFile(path)) {
        files.push(path);
      }
    }
  }

  return files;
}

function isRuntimeUiSourceFile(path: string): boolean {
  if (!/\.(ts|tsx)$/.test(path)) {
    return false;
  }

  return !/(\.test\.|\.spec\.|__tests__)/.test(path);
}

let uiSources: ReturnType<typeof readSources> | undefined;

// Reuse one snapshot across both copy checks, even when running either in isolation.
function runtimeUiSources() {
  return (uiSources ??= listRuntimeUiSourceFiles(['app', 'components']).then(
    readSources,
  ));
}

async function readSources(files: string[]) {
  const { readFile } = await import('node:fs/promises');
  const sources: { file: string; contents: string }[] = [];
  const batchSize = 16;
  for (let i = 0; i < files.length; i += batchSize) {
    sources.push(
      ...(await Promise.all(
        files
          .slice(i, i + batchSize)
          .map(async (file) => ({
            file,
            contents: await readFile(file, 'utf8'),
          })),
      )),
    );
  }
  return sources;
}
