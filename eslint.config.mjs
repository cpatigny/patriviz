import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          fixStyle: 'inline-type-imports',
          prefer: 'type-imports',
        },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        {
          checksConditionals: true,
          checksSpreads: true,
          checksVoidReturn: {
            arguments: false,
            attributes: false,
          },
        },
      ],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      complexity: ['error', 12],
      'max-depth': ['error', 4],
      'no-duplicate-imports': 'error',
    },
  },
  {
    files: [
      'scripts/check-mojibake.js',
      'scripts/clean-portfolio-data.js',
      'scripts/demo-portfolio-data.js',
      'scripts/dev-portfolio-db.js',
      'scripts/seed-demo-portfolio*.js',
      'scripts/**/*.test.js',
    ],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // Google's gtag queue contract requires the native Arguments object.
    files: ['lib/analytics/google-ads.ts'],
    rules: {
      'prefer-rest-params': 'off',
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Project-generated artifacts:
    'coverage/**',
    'lib/generated/prisma/**',
    'playwright-report/**',
    'test-results/**',
    // Upstream dependency source with a minimal, regression-tested security patch.
    'vendor/deepmerge/**',
    'vendor/picomatch/**',
  ]),
]);

export default eslintConfig;
