import fs from 'fs';
import path from 'path';

const ALLOWED_POSTHOG_IMPORT = path.normalize('lib/analytics/client.ts');

describe('PostHog import boundary', () => {
  it('keeps posthog-js imports inside the analytics client wrapper', () => {
    const offenders = listSourceFiles(process.cwd()).filter((filePath) => {
      const relativePath = path.relative(process.cwd(), filePath);

      if (path.normalize(relativePath) === ALLOWED_POSTHOG_IMPORT) {
        return false;
      }

      return /from ['"]posthog-js|import\(['"]posthog-js/u.test(
        fs.readFileSync(filePath, 'utf8'),
      );
    });

    expect(
      offenders.map((filePath) => path.relative(process.cwd(), filePath)),
    ).toEqual([]);
  });
});

function listSourceFiles(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      if (
        entry.name === 'node_modules' ||
        entry.name === '.next' ||
        entry.name === '.git'
      ) {
        return [];
      }

      return listSourceFiles(entryPath);
    }

    return /\.(?:ts|tsx|js|jsx|mjs)$/u.test(entry.name) ? [entryPath] : [];
  });
}
