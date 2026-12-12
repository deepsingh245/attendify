import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

vi.mock("@/firebase/firebaseUtils", () => ({
  login: vi.fn(),
  resetPassword: vi.fn(),
}))

// Demo logins come from build env; tests set them explicitly.
let demoAccounts: { role: "admin" | "teacher" | "student"; email: string; password: string }[] = []
vi.mock("@/lib/demo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/demo")>()),
  getDemoAccounts: () => demoAccounts,
}))

vi.mock("@/lib/utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils")>()
  return {
    ...actual,
    dangerToast: vi.fn(),
    successToast: vi.fn(),
  }
})

import LoginPage from "./LoginPage"
import { login, resetPassword } from "@/firebase/firebaseUtils"
import { dangerToast, successToast } from "@/lib/utils"

const resetPasswordMock = vi.mocked(resetPassword)
const dangerToastMock = vi.mocked(dangerToast)
const successToastMock = vi.mocked(successToast)

function openTeacherLogin() {
  render(<LoginPage />)
  fireEvent.click(screen.getByRole("button", { name: /^teacher/i }))
}

// Radix + full-page renders can be slow on a cold, busy jsdom worker; allow headroom over the 5s default.
describe("LoginPage", { timeout: 20000 }, () => {
  beforeEach(() => {
    demoAccounts = []
    vi.mocked(login).mockReset()
    resetPasswordMock.mockReset()
    dangerToastMock.mockReset()
    successToastMock.mockReset()
  })

  it("renders the role cards as named buttons, one focus stop each", () => {
    render(<LoginPage />)
    for (const role of ["Admin", "Teacher", "Student"]) {
      const card = screen.getByRole("button", { name: new RegExp(`^${role}`, "i") })
      expect(card.tagName).toBe("BUTTON")
      expect(card).toHaveAttribute("type", "button")
      // No nested interactive element inside the card.
      expect(card.querySelector("button, a, [tabindex]")).toBeNull()
    }
    expect(screen.getAllByRole("button")).toHaveLength(3)
  })

  it("selecting a role card shows that role's login form", () => {
    openTeacherLogin()
    expect(screen.getByRole("heading", { name: /teacher login/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument()
  })

  it("forgot password with an empty email shows an error and does not call resetPassword", () => {
    openTeacherLogin()
    fireEvent.click(screen.getByRole("button", { name: /forgot password/i }))
    expect(dangerToastMock).toHaveBeenCalledTimes(1)
    expect(resetPasswordMock).not.toHaveBeenCalled()
  })

  it("forgot password with an email calls resetPassword once and shows a generic success toast", async () => {
    resetPasswordMock.mockResolvedValue(undefined)
    openTeacherLogin()
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "teacher@example.com" },
    })
    fireEvent.click(screen.getByRole("button", { name: /forgot password/i }))

    await waitFor(() => expect(successToastMock).toHaveBeenCalledTimes(1))
    expect(resetPasswordMock).toHaveBeenCalledTimes(1)
    expect(resetPasswordMock).toHaveBeenCalledWith("teacher@example.com")
    expect(successToastMock.mock.calls[0][0]).toMatch(/if an account exists/i)
    expect(dangerToastMock).not.toHaveBeenCalled()
  })

  it("does not reveal whether the account exists when Firebase reports user-not-found", async () => {
    resetPasswordMock.mockRejectedValue({ code: "auth/user-not-found" })
    openTeacherLogin()
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "nobody@example.com" },
    })
    fireEvent.click(screen.getByRole("button", { name: /forgot password/i }))

    await waitFor(() => expect(successToastMock).toHaveBeenCalledTimes(1))
    expect(dangerToastMock).not.toHaveBeenCalled()
  })

  it("shows an error toast for other reset failures", async () => {
    resetPasswordMock.mockRejectedValue({ code: "auth/network-request-failed" })
    openTeacherLogin()
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "teacher@example.com" },
    })
    fireEvent.click(screen.getByRole("button", { name: /forgot password/i }))

    await waitFor(() => expect(dangerToastMock).toHaveBeenCalledTimes(1))
    expect(successToastMock).not.toHaveBeenCalled()
  })

  it("leaves the signing-in state when role resolution fails (attendifyAuthFailed)", async () => {
    vi.mocked(login).mockResolvedValue({} as Awaited<ReturnType<typeof login>>)
    openTeacherLogin()
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: "t@example.com" } })
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "secret1" } })
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }))
    expect(await screen.findByText(/signing in/i)).toBeInTheDocument()

    window.dispatchEvent(new Event("attendifyAuthFailed"))

    await waitFor(() => expect(screen.getByRole("button", { name: /^sign in$/i })).toBeEnabled())
  })

  it("offers no demo login when no demo accounts are configured", () => {
    render(<LoginPage />)
    expect(screen.queryByRole("button", { name: /demo/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/try a read-only demo/i)).not.toBeInTheDocument()
  })

  it("signs in with the configured demo account and role in one click", async () => {
    demoAccounts = [
      { role: "admin", email: "demo-admin@example.com", password: "pw123456" },
      { role: "teacher", email: "demo-teacher@example.com", password: "pw123456" },
    ]
    vi.mocked(login).mockResolvedValue({} as Awaited<ReturnType<typeof login>>)
    render(<LoginPage />)

    expect(screen.queryByRole("button", { name: "Try the demo as Student" })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Try the demo as Teacher" }))

    expect(login).toHaveBeenCalledWith("demo-teacher@example.com", "pw123456")
    expect(localStorage.getItem("attendify_role")).toBe("teacher")
    expect(await screen.findByText(/signing in/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Try the demo as Admin" })).toBeDisabled()

    window.dispatchEvent(new Event("attendifyAuthFailed"))
    await waitFor(() => expect(screen.getByRole("button", { name: "Try the demo as Admin" })).toBeEnabled())
    expect(screen.getByRole("button", { name: "Try the demo as Teacher" })).toHaveTextContent("Demo Teacher")
  })

  it("shows the sign-in error and re-enables the demo buttons when demo login fails", async () => {
    demoAccounts = [{ role: "student", email: "demo-student@example.com", password: "pw123456" }]
    vi.mocked(login).mockRejectedValue({ code: "auth/invalid-credential" })
    render(<LoginPage />)

    fireEvent.click(screen.getByRole("button", { name: "Try the demo as Student" }))

    await waitFor(() => expect(dangerToastMock).toHaveBeenCalledTimes(1))
    expect(screen.getByRole("button", { name: "Try the demo as Student" })).toBeEnabled()
  })
})
