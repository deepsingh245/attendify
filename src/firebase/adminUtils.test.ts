import { beforeEach, describe, expect, it, vi } from "vitest"

const updateDocument = vi.fn()

vi.mock("./firebaseUtils", () => ({
  updateDocument: (...args: unknown[]) => updateDocument(...args),
  getCollection: vi.fn(),
  getDocument: vi.fn(),
  addDocument: vi.fn(),
}))

import { getProfileCollection, pickEditableProfileFields, updateUserProfile } from "./adminUtils"

describe("profile role -> collection mapping", () => {
  it("maps each role to its own collection", () => {
    expect(getProfileCollection("admin")).toBe("admins")
    expect(getProfileCollection("teacher")).toBe("teachers")
    expect(getProfileCollection("student")).toBe("students")
  })

  it("returns null for unknown or missing roles", () => {
    expect(getProfileCollection("guest")).toBeNull()
    expect(getProfileCollection("toString")).toBeNull()
    expect(getProfileCollection(undefined)).toBeNull()
    expect(getProfileCollection(null)).toBeNull()
  })
})

describe("pickEditableProfileFields", () => {
  it("keeps only editable string fields and drops identity/access fields", () => {
    const picked = pickEditableProfileFields({
      phone: "123",
      address: "Main St",
      additionalEmail: "x@example.com",
      profilePictureUrl: "https://img",
      role: "admin",
      id: "someone-else",
      email: "new@example.com",
      isActive: false,
      classes: ["c1"],
    })

    expect(picked).toEqual({
      phone: "123",
      address: "Main St",
      additionalEmail: "x@example.com",
      profilePictureUrl: "https://img",
    })
  })

  it("skips non-string values such as an un-uploaded File", () => {
    expect(pickEditableProfileFields({ phone: "1", profilePictureUrl: new Blob() })).toEqual({ phone: "1" })
  })

  it("never lets a student change their own face-reference photo", () => {
    expect(pickEditableProfileFields({ phone: "1", profilePictureUrl: "https://img" }, "student")).toEqual({ phone: "1" })
    expect(pickEditableProfileFields({ profilePictureUrl: "https://img" }, "teacher")).toEqual({ profilePictureUrl: "https://img" })
  })
})

describe("updateUserProfile", () => {
  beforeEach(() => {
    updateDocument.mockReset().mockResolvedValue(undefined)
  })

  it.each([
    ["student", "students"],
    ["admin", "admins"],
    ["teacher", "teachers"],
  ])("writes a %s profile to the %s collection", async (role, collection) => {
    const saved = await updateUserProfile(role, "u1", { phone: "555", role: "admin", isActive: false })

    expect(updateDocument).toHaveBeenCalledTimes(1)
    const [writtenCollection, docId, payload] = updateDocument.mock.calls[0]
    expect(writtenCollection).toBe(collection)
    expect(docId).toBe("u1")
    expect(Object.keys(payload).sort()).toEqual(["phone", "updatedAt"])
    expect(saved).toEqual(payload)
  })

  it("refuses unknown roles without writing", async () => {
    await expect(updateUserProfile("guest", "u1", { phone: "1" })).rejects.toThrow(/unknown role/)
    expect(updateDocument).not.toHaveBeenCalled()
  })

  it("drops a student-submitted photo before writing", async () => {
    await updateUserProfile("student", "s1", { phone: "1", profilePictureUrl: "https://img" })
    expect(Object.keys(updateDocument.mock.calls[0][2]).sort()).toEqual(["phone", "updatedAt"])
  })
})
