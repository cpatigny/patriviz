import fs from 'fs';
import path from 'path';

describe('retired PostHog boundary', () => {
  it('has no runtime imports or dependency on posthog-js', () => {
    const offenders = listSourceFiles(process.cwd()).filter((filePath) => {
      return /from ['"]posthog-js|import\(['"]posthog-js/u.test(
        fs.readFileSync(filePath, 'utf8'),
      );
    });

    expect(
      offenders.map((filePath) => path.relative(process.cwd(), filePath)),
    ).toEqual([]);
    const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    expect(manifest.dependencies?.['posthog-js']).toBeUndefined();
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
