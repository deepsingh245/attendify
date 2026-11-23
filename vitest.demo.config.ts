import { defineConfig } from "vitest/config"

// Runs the demo setup script end-to-end against the Auth + Firestore emulators.
// Use `npm run test:demo`, which starts the emulators first.
export default defineConfig({
  test: {
    environment: "node",
    include: ["scripts/demo/**/*.emulator.test.mjs"],
    fileParallelism: false,
    testTimeout: 60000,
  },
})
