import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { LOCAL_STORAGE_KEYS } from "@/constants/constants"
import { hasUnsavedChanges } from "@/lib/unsavedChanges"
import type { AttendanceRecord, Student } from "@/firebase/interfaces/user.interface"

const getTeacherById = vi.fn()
const getClassById = vi.fn()
const getStudentsInClass = vi.fn()
const getAttendanceForClassOnDate = vi.fn()
const markAttendanceForMultipleStudents = vi.fn()
const successToast = vi.fn()
const dangerToast = vi.fn()

vi.mock("react-router-dom", () => ({
  useParams: () => ({ id: "c1" }),
  useBlocker: () => ({ state: "unblocked" }),
}))
vi.mock("@/firebase/teachersUtils", () => ({
  getTeacherById: (...a: unknown[]) => getTeacherById(...a),
  getClassById: (...a: unknown[]) => getClassById(...a),
}))
vi.mock("@/firebase/studentUtils", () => ({
  getStudentsInClass: (...a: unknown[]) => getStudentsInClass(...a),
}))
vi.mock("@/firebase/AttendanceUtils", () => ({
  getAttendanceForClassOnDate: (...a: unknown[]) => getAttendanceForClassOnDate(...a),
  markAttendanceForMultipleStudents: (...a: unknown[]) => markAttendanceForMultipleStudents(...a),
}))
// Keep face-api.js (and TensorFlow) out of the test environment.
vi.mock("./faceDetection", () => ({ default: () => null }))
vi.mock("@/lib/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/utils")>()),
  successToast: (...a: unknown[]) => successToast(...a),
  dangerToast: (...a: unknown[]) => dangerToast(...a),
}))

import ClassDetail from "./ClassDetail"
import { toDateKey } from "@/lib/date"

const students = Array.from({ length: 12 }, (_, i) => ({
  id: `s${i + 1}`,
  userName: `Student ${i + 1}`,
  rollNo: i + 1,
})) as Student[]

const signInAsTeacher = (id = "teacher-uid") =>
  localStorage.setItem(LOCAL_STORAGE_KEYS.USER, JSON.stringify({ id, role: "teacher", userName: "T" }))

describe("ClassDetail (teacher attendance)", () => {
  beforeEach(() => {
    getTeacherById.mockReset().mockResolvedValue({ id: "teacher-uid" })
    getClassById.mockReset().mockResolvedValue({ id: "c1", className: "Maths" })
    getStudentsInClass.mockReset().mockResolvedValue(students)
    getAttendanceForClassOnDate.mockReset().mockResolvedValue([
      { studentId: "s1", classId: "c1", date: toDateKey(), status: "Present" },
    ] satisfies AttendanceRecord[])
    markAttendanceForMultipleStudents.mockReset().mockResolvedValue(undefined)
    successToast.mockReset()
    dangerToast.mockReset()
  })

  it("loads the signed-in teacher (not a hardcoded id) and today's local date key", async () => {
    signInAsTeacher("teacher-uid")
    render(<ClassDetail />)

    expect(await screen.findByText("Student 12")).toBeInTheDocument()
    expect(getTeacherById).toHaveBeenCalledWith("teacher-uid")
    expect(getAttendanceForClassOnDate).toHaveBeenCalledWith("c1", toDateKey())
  })

  it("shows an error instead of an endless loader when the teacher cannot be loaded", async () => {
    signInAsTeacher()
    getTeacherById.mockResolvedValue(null)
    render(<ClassDetail />)

    expect(await screen.findByText("Unable to load class")).toBeInTheDocument()
    expect(screen.queryByText("Fetching class details...")).not.toBeInTheDocument()
  })

  it("shows an error when nobody is signed in", async () => {
    render(<ClassDetail />)
    expect(await screen.findByText(/sign in again/i)).toBeInTheDocument()
    expect(getTeacherById).not.toHaveBeenCalled()
  })

  it("renders every student with labelled, pressed-state toggles", async () => {
    signInAsTeacher()
    render(<ClassDetail />)
    await screen.findByText("Student 12")

    const present = await screen.findByRole("button", { name: "Mark Student 1 present" })
    await waitFor(() => expect(present).toHaveAttribute("aria-pressed", "true"))
    expect(screen.getByRole("button", { name: "Mark Student 1 absent" })).toHaveAttribute("aria-pressed", "false")
    expect(screen.getByRole("button", { name: "Mark Student 12 on leave" })).toBeInTheDocument()
  })

  it("saves only changed records, keeps the new status and shows a success toast", async () => {
    signInAsTeacher()
    render(<ClassDetail />)
    const absent = await screen.findByRole("button", { name: "Mark Student 2 absent" })
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Mark Student 1 present" })).toHaveAttribute("aria-pressed", "true")
    )

    // Re-marking an already-saved status is not a change.
    fireEvent.click(screen.getByRole("button", { name: "Mark Student 1 present" }))
    fireEvent.click(absent)
    // Logout buttons can see the pending change (they live outside the router blocker).
    await waitFor(() => expect(hasUnsavedChanges()).toBe(true))
    fireEvent.click(screen.getByRole("button", { name: "Save Attendance" }))

    await waitFor(() => expect(successToast).toHaveBeenCalled())
    await waitFor(() => expect(hasUnsavedChanges()).toBe(false))
    expect(markAttendanceForMultipleStudents).toHaveBeenCalledWith([
      { studentId: "s2", classId: "c1", date: toDateKey(), status: "Absent" },
    ])
    expect(screen.getByRole("button", { name: "Mark Student 2 absent" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Save Attendance" })).toBeDisabled()
  })

  it("shows an error toast and keeps the unsaved change when saving fails", async () => {
    signInAsTeacher()
    markAttendanceForMultipleStudents.mockRejectedValue(new Error("offline"))
    render(<ClassDetail />)

    fireEvent.click(await screen.findByRole("button", { name: "Mark Student 3 on leave" }))
    fireEvent.click(screen.getByRole("button", { name: "Save Attendance" }))

    await waitFor(() => expect(dangerToast).toHaveBeenCalled())
    expect(successToast).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Save Attendance" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Mark Student 3 on leave" })).toHaveAttribute("aria-pressed", "true")
  })
})
