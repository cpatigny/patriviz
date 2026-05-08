import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const workspaceRoot = process.cwd();
const sourceRoots = ['app', 'lib', 'scripts'] as const;
const allowedLedgerMutationFiles = new Set([
  path.normalize('lib/portfolio/portfolio-transaction-repository.ts'),
]);
const ledgerMutationPattern =
  /portfolioTransaction\.(create|createMany|update|updateMany|delete|deleteMany|upsert)\s*\(/;

describe('portfolio ledger mutation architecture', () => {
  it('keeps persisted transaction writes behind the locked repository', async () => {
    const violatingFiles: string[] = [];

    for (const sourceRoot of sourceRoots) {
      for (const filePath of await listSourceFiles(
        path.join(workspaceRoot, sourceRoot),
      )) {
        const relativePath = path.relative(workspaceRoot, filePath);

        if (allowedLedgerMutationFiles.has(path.normalize(relativePath))) {
          continue;
        }

        const content = await readFile(filePath, 'utf8');

        if (ledgerMutationPattern.test(content)) {
          violatingFiles.push(relativePath);
        }
      }
    }

    expect(violatingFiles).toEqual([]);
  });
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
