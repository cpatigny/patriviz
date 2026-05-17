#!/usr/bin/env node

/**
 * @fileoverview Inspects the local Next.js build output for large route and
 * client bundle artifacts without requiring an external bundle analyzer.
 */

import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

import {
  formatBytes,
  getCliOption,
  getPositiveIntegerOption,
  isMainModule,
} from './perf-script-helpers.mjs';

const DEFAULT_BUILD_DIR = '.next';
const DEFAULT_LIMIT = 20;
const DEFAULT_WARN_KIB = 250;

if (isMainModule(import.meta.url)) {
  void main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

/**
 * Returns the largest build artifacts that are useful for first-pass bundle
 * and RSC payload investigation.
 *
 * @param {{ buildDir?: string; limit?: number; warnBytes?: number }} options
 * Build inspection options.
 * @returns {Promise<{ clientFiles: BuildOutputFile[]; routeFiles:
 * BuildOutputFile[] }>} Largest static client and server route artifacts.
 */
export async function inspectNextBuildOutput({
  buildDir = DEFAULT_BUILD_DIR,
  limit = DEFAULT_LIMIT,
  warnBytes = DEFAULT_WARN_KIB * 1024,
} = {}) {
  const clientFiles = await listBuildFiles(path.join(buildDir, 'static'), {
    baseDir: buildDir,
    include: (filePath) => /\.(?:js|css)$/.test(filePath),
    limit,
    warnBytes,
  });
  const routeFiles = await listBuildFiles(
    path.join(buildDir, 'server', 'app'),
    {
      baseDir: buildDir,
      include: (filePath) => /\.(?:js|html|rsc|body)$/.test(filePath),
      limit,
      warnBytes,
    },
  );

  return {
    clientFiles,
    routeFiles,
  };
}

/**
 * @typedef {{
 *   bytes: number;
 *   path: string;
 *   status: 'OK' | 'WARN';
 * }} BuildOutputFile
 */

async function main(argv) {
  const buildDir = getCliOption(argv, 'build-dir') ?? DEFAULT_BUILD_DIR;
  const limit = getPositiveIntegerOption(argv, 'limit', DEFAULT_LIMIT);
  const warnKiB = getPositiveIntegerOption(argv, 'warn-kib', DEFAULT_WARN_KIB);
  const result = await inspectNextBuildOutput({
    buildDir,
    limit,
    warnBytes: warnKiB * 1024,
  });

  printSection('Largest client static files', result.clientFiles);
  printSection('Largest server app route files', result.routeFiles);
}

async function listBuildFiles(rootDir, { baseDir, include, limit, warnBytes }) {
  const files = [];

  await collectBuildFiles(rootDir, { baseDir, files, include, warnBytes });

  return files.sort(compareBuildOutputFiles).slice(0, limit);
}

async function collectBuildFiles(
  rootDir,
  { baseDir, files, include, warnBytes },
) {
  let entries;

  try {
    entries = await readdir(rootDir, { withFileTypes: true });
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return;
    }

    throw error;
  }

  await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(rootDir, entry.name);

      if (entry.isDirectory()) {
        await collectBuildFiles(entryPath, {
          baseDir,
          files,
          include,
          warnBytes,
        });
        return;
      }

      if (!entry.isFile() || !include(entryPath)) {
        return;
      }

      const metadata = await stat(entryPath);

      files.push({
        bytes: metadata.size,
        path: path.relative(baseDir, entryPath).replaceAll(path.sep, '/'),
        status: metadata.size > warnBytes ? 'WARN' : 'OK',
      });
    }),
  );
}

function compareBuildOutputFiles(left, right) {
  return right.bytes - left.bytes || left.path.localeCompare(right.path);
}

function printSection(title, files) {
  console.log(title);

  if (files.length === 0) {
    console.log('  No matching build files found.');
    console.log('');
    return;
  }

  for (const file of files) {
    console.log(
      [
        `  ${file.status.padEnd(4)}`,
        formatBytes(file.bytes).padStart(9),
        file.path,
      ].join('  '),
    );
  }

  console.log('');
}
