import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["packages/*/src/**/*.db.test.ts"], fileParallelism: false, testTimeout: 30_000 },
});
