import { defineConfig } from 'vitest/config';

// Hook tests use Node's own runner (node --test), so Vitest must not load them.
export default defineConfig({
  test: {
    // Property tests run beside other work and no test checks a time, so this limit only stops a test that hangs.
    testTimeout: 30000,
    include: ['tests/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'tests/hooks/**', 'scripts/hooks/**', 'tests/acceptance/**'],
  },
});
