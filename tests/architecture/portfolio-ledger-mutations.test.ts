import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const workspaceRoot = process.cwd();
const sourceRoots = ['app', 'lib', 'scripts'] as const;
const prismaWriteMethods =
  'create|createMany|update|updateMany|delete|deleteMany|upsert';
const protectedPortfolioMutationRules = [
  {
    allowedFiles: new Set([
      path.normalize('lib/portfolio/portfolio-transaction-repository.ts'),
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
];

describe('portfolio ledger mutation architecture', () => {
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

    if (/\.(mjs|ts|tsx)$/.test(entry.name)) {
      files.push(entryPath);
    }
  }

  return files;
}
