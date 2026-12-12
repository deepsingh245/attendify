import { afterEach, describe, expect, it, vi } from "vitest"
import { act, renderHook } from "@testing-library/react"

const toastInfo = vi.fn()
vi.mock("sonner", () => ({ toast: { info: (...args: unknown[]) => toastInfo(...args) } }))

import {
  assertWritable, DemoReadOnlyError, getDemoAccounts, isDemoSession, setDemoSession, useDemoRole, wasJustBlockedByDemo,
} from "./demo"

afterEach(() => {
  setDemoSession(null)
  toastInfo.mockReset()
  vi.useRealTimers()
})

describe("getDemoAccounts", () => {
  it("returns nothing unless a demo password is configured", () => {
    expect(getDemoAccounts({})).toEqual([])
    expect(getDemoAccounts({ VITE_DEMO_ADMIN_EMAIL: "a@x.test" })).toEqual([])
  })
  it("lists only the roles that have an email, in admin/teacher/student order", () => {
    expect(getDemoAccounts({
      VITE_DEMO_PASSWORD: "pw123456",
      VITE_DEMO_STUDENT_EMAIL: " s@x.test ",
      VITE_DEMO_ADMIN_EMAIL: "a@x.test",
      VITE_DEMO_TEACHER_EMAIL: "",
    })).toEqual([
      { role: "admin", email: "a@x.test", password: "pw123456" },
      { role: "student", email: "s@x.test", password: "pw123456" },
    ])
  })
})

describe("assertWritable", () => {
  it("allows every write for a normal session", () => {
    expect(isDemoSession()).toBe(false)
    expect(() => assertWritable("students")).not.toThrow()
    expect(() => assertWritable()).not.toThrow()
    expect(toastInfo).not.toHaveBeenCalled()
  })
  it("blocks demo writes with one explanatory toast", () => {
    setDemoSession("admin")
    expect(() => assertWritable("classes")).toThrow(DemoReadOnlyError)
    expect(() => assertWritable()).toThrow(DemoReadOnlyError)
    expect(toastInfo).toHaveBeenCalledWith(expect.stringMatching(/read-only demo/), expect.objectContaining({ id: "demo-read-only" }))
  })
  it("lets only the demo teacher write attendance", () => {
    setDemoSession("teacher")
    expect(() => assertWritable("attendance")).not.toThrow()
    expect(() => assertWritable("students")).toThrow(DemoReadOnlyError)
    setDemoSession("admin")
    expect(() => assertWritable("attendance")).toThrow(DemoReadOnlyError)
    setDemoSession("student")
    expect(() => assertWritable("attendance")).toThrow(DemoReadOnlyError)
  })
})

describe("wasJustBlockedByDemo", () => {
  it("is true only shortly after a blocked demo write", () => {
    vi.useFakeTimers()
    setDemoSession("student")
    expect(wasJustBlockedByDemo()).toBe(false)
    expect(() => assertWritable("students")).toThrow()
    expect(wasJustBlockedByDemo()).toBe(true)
    vi.advanceTimersByTime(2500)
    expect(wasJustBlockedByDemo()).toBe(false)
  })
  it("is false outside demo sessions", () => {
    expect(wasJustBlockedByDemo()).toBe(false)
  })
})

describe("useDemoRole", () => {
  it("re-renders when the demo session changes", () => {
    const { result } = renderHook(() => useDemoRole())
    expect(result.current).toBeNull()
    act(() => setDemoSession("teacher"))
    expect(result.current).toBe("teacher")
    act(() => setDemoSession(null))
    expect(result.current).toBeNull()
  })
})
