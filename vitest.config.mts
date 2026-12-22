import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Test projects:
 *   unit -> tests/unit: pure logic and validation (fast, no database)
 *   db   -> tests/integration/db: RLS, booking engine, concurrency, search and
 *           storage policies against a throw-away local PostgreSQL 17 running
 *           every migration
 *   live -> tests/integration/live: the same flows against the real Supabase
 *           project through its HTTP APIs (Auth, PostgREST, Storage). Uses
 *           temporary test accounts that are deleted afterwards.
 */
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "frontend", "src") },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["tests/integration/db/**/*.test.ts"],
          environment: "node",
          globalSetup: ["tests/integration/db/global-setup.ts"],
          // Files share one database; run them one after another.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 120_000,
        },
      },
      {
        extends: true,
        test: {
          name: "live",
          include: ["tests/integration/live/**/*.test.ts"],
          environment: "node",
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
