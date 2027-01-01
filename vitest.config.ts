import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Next handles this import itself. Anywhere else, the package throws on purpose.
      'server-only': 'next/dist/compiled/server-only/empty.js',
    },
  },
  test: {
    globalSetup: './test/globalSetup.ts',
    // The database tests share one database, so files take turns.
    fileParallelism: false,
    env: {
      // Only the MongoDB settings come from your .env files. Tests never see your real
      // Cognito settings, and never use your real database.
      ...loadEnv('test', process.cwd(), 'MONGODB_'),
      MONGODB_DB_NAME: 'recipes_test',
      APP_URL: 'http://localhost:3000',
      COGNITO_ISSUER: 'https://cognito.test/pool',
      COGNITO_CLIENT_ID: 'test-client',
      COGNITO_CLIENT_SECRET: 'test-secret',
    },
  },
});
