/** Settings for the rule tests, which run without a screen. */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/engine/**/*.test.ts'], environment: 'node' },
});
