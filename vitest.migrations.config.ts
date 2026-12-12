import { defineConfig } from "vitest/config"

// Runs the migration script end-to-end against the Firestore emulator.
// Use `npm run test:migrations`, which starts the emulator first.
export default defineConfig({
  test: {
    environment: "node",
    include: ["scripts/migrations/**/*.emulator.test.mjs"],
    fileParallelism: false,
    testTimeout: 60000,
  },
})
