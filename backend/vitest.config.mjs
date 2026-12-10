import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
    exclude: ['node_modules', 'dist'],
    globals: true,
    setupFiles: ['./src/tests/setup.js'],
    testTimeout: 10000,
    hookTimeout: 10000,
    // All test files share one MongoDB database and setup.js wipes every
    // collection in beforeEach, so running files in parallel makes one file
    // delete another's fixtures mid-test. Keep file execution serial.
    fileParallelism: false,
  },
});