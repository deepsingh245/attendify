import { beforeEach, describe, expect, it, vi } from "vitest"

const getDocument = vi.fn()
vi.mock("./firebaseUtils", () => ({ getDocument: (...a: unknown[]) => getDocument(...a) }))

import { isDemoAccount } from "./demoUtils"

describe("isDemoAccount", () => {
  beforeEach(() => {
    getDocument.mockReset()
  })

  it("checks demoAccounts/{uid}", async () => {
    getDocument.mockResolvedValue({ exists: () => true })
    await expect(isDemoAccount("demo-admin")).resolves.toBe(true)
    expect(getDocument).toHaveBeenCalledWith("demoAccounts", "demo-admin")

    getDocument.mockResolvedValue({ exists: () => false })
    await expect(isDemoAccount("u1")).resolves.toBe(false)
  })

  it("treats a failed read or a missing uid as not demo", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    getDocument.mockRejectedValue({ code: "permission-denied" })
    await expect(isDemoAccount("u1")).resolves.toBe(false)
    await expect(isDemoAccount("")).resolves.toBe(false)
    expect(getDocument).toHaveBeenCalledTimes(1)
  })
})
