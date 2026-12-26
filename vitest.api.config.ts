import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Fuzzes the running app over HTTP: `npm run test:fuzz:api`. Kept apart from
 * `npm test`, which must not need a database.
 */
export default defineConfig({
  test: {
    include: ["tests/api/**/*.test.ts"],
    globalSetup: ["tests/api/setup.ts"],
    environment: "node",
    // Every test has its own paper or only reads, so they can overlap; most of
    // the time is spent waiting for the server.
    sequence: { concurrent: true },
    maxConcurrency: 6,
    testTimeout: 600_000,
    hookTimeout: 180_000,
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
});
