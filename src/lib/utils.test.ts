import { describe, expect, it, vi } from "vitest"
import { getCachedUser, getCachedUserRole } from "./utils"
import { getAuthErrorMessage, LOCAL_STORAGE_KEYS } from "@/constants/constants"

describe("getCachedUser", () => {
  it("returns null when nothing is cached", () => {
    expect(getCachedUser()).toBeNull()
  })

  it("returns null for a cached user without a role", () => {
    localStorage.setItem(LOCAL_STORAGE_KEYS.USER, JSON.stringify({ id: "x" }))
    expect(getCachedUser()).toBeNull()
  })

  it("returns null instead of throwing on corrupt JSON", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    localStorage.setItem(LOCAL_STORAGE_KEYS.USER, "{not json")
    expect(getCachedUser()).toBeNull()
  })

  it("derives displayName from userName, then email, then the fallback", () => {
    localStorage.setItem(LOCAL_STORAGE_KEYS.USER, JSON.stringify({ id: "1", role: "teacher", userName: "Ann" }))
    expect(getCachedUser()).toMatchObject({ id: "1", role: "teacher", displayName: "Ann" })

    localStorage.setItem(LOCAL_STORAGE_KEYS.USER, JSON.stringify({ id: "1", role: "teacher", email: "a@x.com" }))
    expect(getCachedUser()?.displayName).toBe("a@x.com")

    localStorage.setItem(LOCAL_STORAGE_KEYS.USER, JSON.stringify({ id: "1", role: "teacher" }))
    expect(getCachedUser("fallback@x.com")?.displayName).toBe("fallback@x.com")
  })
})

describe("getCachedUserRole", () => {
  it("reads the cached role", () => {
    expect(getCachedUserRole()).toBeNull()
    localStorage.setItem(LOCAL_STORAGE_KEYS.ROLE, "student")
    expect(getCachedUserRole()).toBe("student")
  })
})

describe("getAuthErrorMessage", () => {
  it("maps known Firebase auth codes", () => {
    expect(getAuthErrorMessage({ code: "auth/invalid-credential" })).toMatch(/valid email address and password/)
    expect(getAuthErrorMessage({ code: "auth/too-many-requests" })).toMatch(/Too many attempts/)
  })

  it("falls back for unknown or malformed errors", () => {
    expect(getAuthErrorMessage({ code: "auth/whatever" })).toBe("An unexpected error occurred.")
    expect(getAuthErrorMessage(null)).toBe("An unexpected error occurred.")
    expect(getAuthErrorMessage("boom")).toBe("An unexpected error occurred.")
  })
})
