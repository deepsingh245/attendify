import { beforeEach, describe, expect, it, vi } from "vitest"

const createAuthUser = vi.fn()
const setDocument = vi.fn()
const signup = vi.fn()

vi.mock("./firebaseUtils", () => ({
  createAuthUser: (...args: unknown[]) => createAuthUser(...args),
  setDocument: (...args: unknown[]) => setDocument(...args),
  signup: (...args: unknown[]) => signup(...args),
  getCollection: vi.fn(),
  getDocument: vi.fn(),
  queryCollection: vi.fn(),
  buildQuery: vi.fn(),
  updateDocument: vi.fn(),
}))

import { addTeacher } from "./teachersUtils"
import { addStudent } from "./studentUtils"

describe("account creation never persists passwords", () => {
  beforeEach(() => {
    createAuthUser.mockReset().mockResolvedValue("uid-123")
    setDocument.mockReset().mockResolvedValue(undefined)
    signup.mockReset()
  })

  it("addTeacher creates the auth user on the secondary app and strips the password", async () => {
    const uid = await addTeacher({ userName: "T", email: "t@example.com", subject: "Math", classes: [], password: "s3cret!" })

    expect(uid).toBe("uid-123")
    expect(createAuthUser).toHaveBeenCalledWith("t@example.com", "s3cret!")
    expect(signup).not.toHaveBeenCalled()
    const [collection, docId, data] = setDocument.mock.calls[0]
    expect(collection).toBe("teachers")
    expect(docId).toBe("uid-123")
    expect(data).not.toHaveProperty("password")
    expect(data).toMatchObject({ id: "uid-123", role: "teacher", isActive: true, email: "t@example.com" })
  })

  it("addStudent strips the password before writing the profile", async () => {
    await addStudent({ userName: "S", email: "s@example.com", rollNo: 1, password: "s3cret!" })

    expect(createAuthUser).toHaveBeenCalledWith("s@example.com", "s3cret!")
    const [collection, , data] = setDocument.mock.calls[0]
    expect(collection).toBe("students")
    expect(data).not.toHaveProperty("password")
    expect(data).toMatchObject({ id: "uid-123", role: "student" })
  })

  it("addTeacher rejects missing credentials without creating anything", async () => {
    await expect(addTeacher({ email: "", password: "" })).rejects.toThrow(/required/)
    expect(createAuthUser).not.toHaveBeenCalled()
    expect(setDocument).not.toHaveBeenCalled()
  })

  it("addTeacher maps auth errors to readable messages", async () => {
    createAuthUser.mockRejectedValue({ code: "auth/email-already-in-use" })
    await expect(addTeacher({ email: "t@example.com", password: "s3cret!" })).rejects.toThrow("This email is already registered")
    expect(setDocument).not.toHaveBeenCalled()
  })
})
