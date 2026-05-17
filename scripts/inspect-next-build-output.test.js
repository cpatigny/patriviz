const { mkdir, writeFile } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

describe('inspect next build output', () => {
  it('lists the largest client and route build artifacts with warning status', async () => {
    const { inspectNextBuildOutput } =
      await import('./inspect-next-build-output.mjs');
    const buildDir = path.join(
      os.tmpdir(),
      `patriviz-next-build-${Date.now()}`,
    );

    await mkdir(path.join(buildDir, 'static', 'chunks'), { recursive: true });
    await mkdir(path.join(buildDir, 'server', 'app', 'dashboard'), {
      recursive: true,
    });
    await writeFile(
      path.join(buildDir, 'static', 'chunks', 'small.js'),
      'x'.repeat(10),
    );
    await writeFile(
      path.join(buildDir, 'static', 'chunks', 'large.js'),
      'x'.repeat(40),
    );
    await writeFile(
      path.join(buildDir, 'server', 'app', 'dashboard', 'page.js'),
      'x'.repeat(30),
    );

    await expect(
      inspectNextBuildOutput({
        buildDir,
        limit: 1,
        warnBytes: 25,
      }),
    ).resolves.toEqual({
      clientFiles: [
        {
          bytes: 40,
          path: 'static/chunks/large.js',
          status: 'WARN',
        },
      ],
      routeFiles: [
        {
          bytes: 30,
          path: 'server/app/dashboard/page.js',
          status: 'WARN',
        },
      ],
    });
  });
});
