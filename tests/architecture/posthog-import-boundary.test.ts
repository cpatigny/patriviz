import fs from 'fs';
import path from 'path';
import { preProcessFile } from 'typescript';

function importsPostHog(source: string) {
  // Let the TypeScript compiler identify module specifiers, including CommonJS.
  return preProcessFile(source, true, true).importedFiles.some(
    ({ fileName }) =>
      fileName === 'posthog-js' || fileName.startsWith('posthog-js/'),
  );
}

describe('retired PostHog boundary', () => {
  it.each([
    "import 'posthog-js'",
    "import posthog from 'posthog-js'",
    "export * from 'posthog-js'",
    "require('posthog-js')",
    "import('posthog-js/dist/module.no-external')",
  ])('detects %s', (source) => {
    expect(importsPostHog(source)).toBe(true);
  });

  it('ignores similarly named packages and code in comments', () => {
    expect(
      importsPostHog("import 'posthog-js-plus'; // require('posthog-js')"),
    ).toBe(false);
  });

  it('has no runtime imports or dependency on posthog-js', () => {
    const offenders = listSourceFiles(process.cwd()).filter((filePath) => {
      return importsPostHog(fs.readFileSync(filePath, 'utf8'));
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

    return /\.(?:[cm]?[jt]s|[jt]sx)$/u.test(entry.name) ? [entryPath] : [];
  });
}
