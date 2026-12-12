import { describe, expect, it, vi } from "vitest"

const signOut = vi.fn().mockResolvedValue(undefined)

vi.mock("firebase/app", () => ({ initializeApp: vi.fn(() => ({})) }))
vi.mock("firebase/firestore", () => ({ getFirestore: vi.fn(() => ({})) }))
vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => ({ name: "auth" })),
  signOut: (...args: unknown[]) => signOut(...args),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}))

import { logout } from "./firebaseUtils"
import { LOCAL_STORAGE_KEYS } from "@/constants/constants"

describe("logout", () => {
  it("signs out of Firebase and clears the cached user and role", async () => {
    localStorage.setItem(LOCAL_STORAGE_KEYS.USER, "{}")
    localStorage.setItem(LOCAL_STORAGE_KEYS.ROLE, "admin")

    await logout()

    expect(signOut).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(LOCAL_STORAGE_KEYS.USER)).toBeNull()
    expect(localStorage.getItem(LOCAL_STORAGE_KEYS.ROLE)).toBeNull()
  })
})
