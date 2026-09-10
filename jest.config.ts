import type { Config } from 'jest';
import nextJest from 'next/jest.js';

const createJestConfig = nextJest({
  dir: './',
});

const config: Config = {
  coverageProvider: 'v8',
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 75,
      lines: 80,
      statements: 80,
    },
  },
  moduleNameMapper: {
    '^@prisma/client/runtime/(query_compiler_fast_bg\\.postgresql(?:\\.wasm-base64)?)\\.mjs$':
      '<rootDir>/node_modules/@prisma/client/runtime/$1.js',
    '^posthog-js/dist/module\\.no-external$':
      '<rootDir>/tests/mocks/posthog-js-module-no-external.ts',
    '^@/(.*)$': '<rootDir>/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup/jest.setup.ts'],
  testEnvironment: 'jsdom',
  testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/.next/'],
};

export default createJestConfig(config);
