import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"

const getStudentById = vi.fn()
const getAllAttendanceForStudent = vi.fn()
const getClassById = vi.fn()
const getTeacherById = vi.fn()

vi.mock("@/firebase/studentUtils", () => ({
  getStudentById: (...a: unknown[]) => getStudentById(...a),
}))
vi.mock("@/firebase/AttendanceUtils", () => ({
  getAllAttendanceForStudent: (...a: unknown[]) => getAllAttendanceForStudent(...a),
}))
vi.mock("@/firebase/teachersUtils", () => ({
  getClassById: (...a: unknown[]) => getClassById(...a),
  getTeacherById: (...a: unknown[]) => getTeacherById(...a),
}))
// Recharts needs layout APIs jsdom lacks; the chart is irrelevant here.
vi.mock("@/components/charts/BarChart", () => ({ ChartBar: () => null }))

import StudentOverview from "./StudentOverview"
import StudentAttendance from "./StudentAttendance"
import StudentAttendanceHistory from "./StudentAttendanceHistory"
import StudentClasses from "./StudentClasses"
import StudentTimetable from "./StudentTimetable"

const pages = [
  ["StudentOverview", StudentOverview],
  ["StudentAttendance", StudentAttendance],
  ["StudentAttendanceHistory", StudentAttendanceHistory],
  ["StudentClasses", StudentClasses],
  ["StudentTimetable", StudentTimetable],
] as const

describe("student pages never spin forever", () => {
  beforeEach(() => {
    getStudentById.mockReset()
    getAllAttendanceForStudent.mockReset()
    getClassById.mockReset()
    getTeacherById.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it.each(pages)("%s shows an error when there is no cached user", async (_name, Page) => {
    render(<Page />)
    expect(await screen.findByRole("alert")).toHaveTextContent(/log in again/i)
    expect(getStudentById).not.toHaveBeenCalled()
    expect(getAllAttendanceForStudent).not.toHaveBeenCalled()
  })

  it.each(pages)("%s shows an error when loading fails", async (_name, Page) => {
    localStorage.setItem("user", JSON.stringify({ id: "s1", role: "student" }))
    getStudentById.mockRejectedValue(new Error("offline"))
    getAllAttendanceForStudent.mockRejectedValue(new Error("offline"))

    render(<Page />)
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i)
  })
})
