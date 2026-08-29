import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const workspaceRoot = process.cwd();
const sourceRoots = ['app', 'lib', 'scripts'] as const;
const prismaWriteMethods =
  'create|createMany|update|updateMany|delete|deleteMany|upsert';
const devOnlyPortfolioSqlFiles = new Set([
  path.normalize('scripts/dev-portfolio-db.js'),
  path.normalize('scripts/reset-user-onboarding-data.mjs'),
  path.normalize('scripts/seed-heavy-portfolio-profile.mjs'),
  path.normalize('scripts/seed-demo-portfolio-runner.js'),
]);
const protectedPortfolioMutationRules = [
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/portfolio-corporate-action-repository.ts'),
    ]),
    label: 'corporate action ledger writes',
    pattern: new RegExp(
      `portfolioCorporateAction\\.(${prismaWriteMethods})\\s*\\(`,
    ),
  },
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/portfolio-transaction-repository.ts'),
      path.normalize('lib/portfolio/portfolio-corporate-action-repository.ts'),
    ]),
    label: 'transaction ledger writes',
    pattern: new RegExp(
      `portfolioTransaction\\.(${prismaWriteMethods})\\s*\\(`,
    ),
  },
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/portfolio-account-repository.ts'),
    ]),
    label: 'account lifecycle writes',
    pattern: new RegExp(`portfolioAccount\\.(${prismaWriteMethods})\\s*\\(`),
  },
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/portfolio-position-repository.ts'),
    ]),
    label: 'position lifecycle writes',
    pattern: new RegExp(`portfolioPosition\\.(${prismaWriteMethods})\\s*\\(`),
  },
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/portfolio-valuation-repository.ts'),
    ]),
    label: 'valuation snapshot writes',
    pattern: new RegExp(
      `portfolioValuationSnapshot\\.(${prismaWriteMethods})\\s*\\(`,
    ),
  },
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/tax/lots/portfolio-tax-lot-repository.ts'),
    ]),
    label: 'tax lot writes',
    pattern: new RegExp(`portfolioTaxLot\\.(${prismaWriteMethods})\\s*\\(`),
  },
  {
    allowedFiles: new Set([
      path.normalize(
        'lib/portfolio/tax/imports/portfolio-tax-import-repository.ts',
      ),
    ]),
    label: 'tax import batch writes',
    pattern: new RegExp(
      `portfolioTaxImportBatch\\.(${prismaWriteMethods})\\s*\\(`,
    ),
  },
  {
    allowedFiles: new Set([
      path.normalize(
        'lib/portfolio/tax/imports/portfolio-tax-import-repository.ts',
      ),
    ]),
    label: 'tax import row writes',
    pattern: new RegExp(
      `portfolioTaxImportRow\\.(${prismaWriteMethods})\\s*\\(`,
    ),
  },
  {
    allowedFiles: new Set([
      ...devOnlyPortfolioSqlFiles,
      path.normalize('lib/portfolio/portfolio-corporate-action-repository.ts'),
    ]),
    label: 'raw portfolio account SQL writes',
    pattern: /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioAccount"/,
  },
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/portfolio-corporate-action-repository.ts'),
    ]),
    label: 'raw corporate action SQL writes',
    pattern:
      /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioCorporateAction"/,
  },
  {
    allowedFiles: devOnlyPortfolioSqlFiles,
    label: 'raw portfolio position SQL writes',
    pattern: /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioPosition"/,
  },
  {
    allowedFiles: new Set([
      ...devOnlyPortfolioSqlFiles,
      path.normalize('lib/portfolio/portfolio-corporate-action-repository.ts'),
    ]),
    label: 'raw portfolio transaction SQL writes',
    pattern: /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioTransaction"/,
  },
  {
    allowedFiles: devOnlyPortfolioSqlFiles,
    label: 'raw portfolio valuation SQL writes',
    pattern:
      /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioValuationSnapshot"/,
  },
  {
    allowedFiles: devOnlyPortfolioSqlFiles,
    label: 'raw portfolio tax lot SQL writes',
    pattern: /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioTaxLot"/,
  },
  {
    allowedFiles: devOnlyPortfolioSqlFiles,
    label: 'raw portfolio tax import batch SQL writes',
    pattern:
      /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioTaxImportBatch"/,
  },
  {
    allowedFiles: devOnlyPortfolioSqlFiles,
    label: 'raw portfolio tax import row SQL writes',
    pattern: /(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+"PortfolioTaxImportRow"/,
  },
];

describe('portfolio mutation architecture', () => {
  it.each(protectedPortfolioMutationRules)(
    'keeps $label behind its repository boundary',
    async ({ allowedFiles, pattern }) => {
      const violatingFiles: string[] = [];

      for (const sourceRoot of sourceRoots) {
        for (const filePath of await listSourceFiles(
          path.join(workspaceRoot, sourceRoot),
        )) {
          const relativePath = path.relative(workspaceRoot, filePath);

          if (allowedFiles.has(path.normalize(relativePath))) {
            continue;
          }

          const content = await readFile(filePath, 'utf8');

          if (pattern.test(content)) {
            violatingFiles.push(relativePath);
          }
        }
      }

      expect(violatingFiles).toEqual([]);
    },
  );
});

async function listSourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === 'generated') {
        continue;
      }

      files.push(...(await listSourceFiles(entryPath)));
      continue;
    }

    if (/\.(test|spec)\.(js|mjs|ts|tsx)$/.test(entry.name)) {
      continue;
    }

    if (/\.(js|mjs|ts|tsx)$/.test(entry.name)) {
      files.push(entryPath);
    }
  }

  return files;
}
