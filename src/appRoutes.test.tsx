import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"

type AuthCallback = (user: { uid: string } | null) => Promise<void> | void
let authCallback: AuthCallback | null = null

vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => ({})),
  onAuthStateChanged: vi.fn((_auth: unknown, cb: AuthCallback) => {
    authCallback = cb
    return () => {}
  }),
}))

const logout = vi.fn().mockResolvedValue(undefined)
vi.mock("@/firebase/firebaseUtils", () => ({ logout: () => logout() }))

const getAdminById = vi.fn()
const getTeacherById = vi.fn()
const getStudentById = vi.fn()
vi.mock("./firebase/adminUtils", () => ({ getAdminById: (id: string) => getAdminById(id) }))
vi.mock("@/firebase/teachersUtils", () => ({ getTeacherById: (id: string) => getTeacherById(id) }))
vi.mock("@/firebase/studentUtils", () => ({ getStudentById: (id: string) => getStudentById(id) }))

vi.mock("@/lib/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/utils")>()),
  dangerToast: vi.fn(),
}))

// Keep the shell and pages trivial; this suite is about auth resolution.
vi.mock("@/components/layout/AppLayout", async () => {
  const { Outlet } = await import("react-router-dom")
  return { default: () => <Outlet /> }
})
vi.mock("@/pages/LoginPage", () => ({ default: () => <p>login page</p> }))
vi.mock("@/features/dashboard/admin/AdminOverview", () => ({ default: () => <p>admin home</p> }))

import AppRoutes from "./appRoutes"
import { LOCAL_STORAGE_KEYS } from "@/constants/constants"

async function signInAs(role: string, uid = "uid-1") {
  localStorage.setItem(LOCAL_STORAGE_KEYS.ROLE, role)
  render(
    <MemoryRouter initialEntries={["/"]}>
      <AppRoutes />
    </MemoryRouter>
  )
  await act(async () => {
    await authCallback?.({ uid })
  })
}

describe("AppRoutes auth resolution", { timeout: 20000 }, () => {
  beforeEach(() => {
    authCallback = null
    logout.mockReset().mockResolvedValue(undefined)
    getAdminById.mockReset()
    getTeacherById.mockReset()
    getStudentById.mockReset()
    vi.spyOn(console, "error")
  })

  it("caches the profile with the auth uid as id even when the doc lacks an id field", async () => {
    getAdminById.mockResolvedValue({ role: "admin", userName: "A" })
    await signInAs("admin", "uid-42")

    expect(await screen.findByText("admin home")).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.USER)!)).toMatchObject({ id: "uid-42", role: "admin" })
    expect(logout).not.toHaveBeenCalled()
  })

  it("signs out when the profile for the chosen role is missing", async () => {
    getTeacherById.mockResolvedValue(null)
    await signInAs("teacher")

    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1))
    expect(await screen.findByText("login page")).toBeInTheDocument()
    expect(console.error).not.toHaveBeenCalled()
  })

  it("signs out when the profile's role does not match (prevents a redirect loop)", async () => {
    getAdminById.mockResolvedValue({ id: "uid-1", userName: "no role field" })
    await signInAs("admin")

    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1))
    expect(console.error).not.toHaveBeenCalled()
  })

  it("keeps the session on a transient lookup error so a reload can retry", async () => {
    vi.mocked(console.error).mockImplementation(() => {})
    getStudentById.mockRejectedValue(new Error("client is offline"))
    await signInAs("student")

    expect(await screen.findByText("login page")).toBeInTheDocument()
    expect(logout).not.toHaveBeenCalled()
    expect(localStorage.getItem(LOCAL_STORAGE_KEYS.ROLE)).toBe("student")
  })
})
