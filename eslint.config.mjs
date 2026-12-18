import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Leading underscore marks a deliberately unused binding (interface stubs, destructuring).
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]
    }
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    '.generated/**',
    '.cache/**',
    '.claude/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts'
  ])
]);
