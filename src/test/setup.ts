import "@testing-library/jest-dom/vitest"
import { afterEach } from "vitest"
import { cleanup, configure } from "@testing-library/react"

// Full-page renders (Radix, recharts) in a busy parallel jsdom run can exceed the 1s default.
configure({ asyncUtilTimeout: 5000 })

afterEach(() => {
  cleanup()
  // Absent in `@vitest-environment node` suites (e.g. scripts/migrations).
  if (typeof localStorage !== "undefined") localStorage.clear()
})
