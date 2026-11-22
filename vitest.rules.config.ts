import { defineConfig } from "vitest/config"

// Firestore security-rules tests. Run against the local emulator only:
//   npm run test:rules
// (wraps vitest in `firebase emulators:exec --project demo-attendify`).
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // All files share one emulator database; run them one at a time.
    fileParallelism: false,
  },
})
