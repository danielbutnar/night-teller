import { defineConfig } from 'vitest/config';

// Hook tests use Node's own runner (node --test), so Vitest must not load them.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'tests/hooks/**', 'scripts/hooks/**', 'tests/acceptance/**'],
  },
});
