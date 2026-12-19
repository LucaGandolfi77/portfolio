import { defineConfig } from 'vitest/config';

// Standalone config: keeps the PWA/SSL plugins from vite.config.ts out of the tests.
export default defineConfig({
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
