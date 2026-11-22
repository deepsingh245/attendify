import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

vi.mock("@/firebase/firebaseUtils", () => ({
  login: vi.fn(),
  resetPassword: vi.fn(),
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

  it("offers no guest login on the role picker or the login form", () => {
    openTeacherLogin()
    expect(screen.queryByRole("button", { name: /guest/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/guest/i)).not.toBeInTheDocument()
  })
})
