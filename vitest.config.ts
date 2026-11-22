import { defineConfig, mergeConfig } from "vitest/config"
import viteConfig from "./vite.config"

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}", "functions/src/**/*.test.ts", "scripts/**/*.test.mjs"],
      exclude: ["**/node_modules/**", "**/*.emulator.test.mjs"],
      restoreMocks: true,
      testTimeout: 20000,
    },
  })
)
