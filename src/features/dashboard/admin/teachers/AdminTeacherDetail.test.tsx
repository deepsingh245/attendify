import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"

const getTeacherData = vi.fn()
const getAttendanceForClasses = vi.fn()
const getAllAttendance = vi.fn()

vi.mock("@/firebase/teachersUtils", () => ({ getTeacherData: (id: string) => getTeacherData(id) }))
vi.mock("@/firebase/AttendanceUtils", () => ({
  getAttendanceForClasses: (ids: string[]) => getAttendanceForClasses(ids),
  getAllAttendance: () => getAllAttendance(),
}))

import AdminTeacherDetail from "./AdminTeacherDetail"

beforeAll(() => {
  // Recharts' ResponsiveContainer needs ResizeObserver, which jsdom lacks.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

const teacher = { id: "t1", role: "teacher", userName: "Ms. T", email: "t@example.test", subject: "Math", classes: [], isActive: true }

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/teachers/t1"]}>
      <Routes>
        <Route path="/admin/teachers/:id" element={<AdminTeacherDetail />} />
      </Routes>
    </MemoryRouter>
  )
}

// StatCard: CardContent (.p-6) holds title, value and subtitle.
const avgCard = async () => (await screen.findByText("Class Avg. Attendance")).closest("div.p-6") as HTMLElement

describe("AdminTeacherDetail attendance", { timeout: 20000 }, () => {
  beforeEach(() => {
    getTeacherData.mockReset()
    getAttendanceForClasses.mockReset()
    getAllAttendance.mockReset()
  })

  it("loads attendance only for the teacher's classes and averages classes that have data", async () => {
    getTeacherData.mockResolvedValue({
      teacher,
      classes: [{ id: "c1", className: "A", teacherId: "t1", students: [] }, { id: "c2", className: "B", teacherId: "t1", students: [] }],
      students: [],
    })
    getAttendanceForClasses.mockResolvedValue([
      { studentId: "s1", classId: "c1", date: "2026-11-20", status: "Present" },
      { studentId: "s2", classId: "c1", date: "2026-11-20", status: "Absent" },
    ])

    renderPage()

    expect(within(await avgCard()).getByText("50%")).toBeInTheDocument() // c2 has no data: excluded, not 0%
    expect(getAttendanceForClasses).toHaveBeenCalledWith(["c1", "c2"])
    expect(getAllAttendance).not.toHaveBeenCalled()
  })

  it("shows a dash instead of a made-up percentage when there is no attendance", async () => {
    getTeacherData.mockResolvedValue({ teacher, classes: [], students: [] })
    getAttendanceForClasses.mockResolvedValue([])

    renderPage()

    const card = await avgCard()
    expect(within(card).getByText("—")).toBeInTheDocument()
    expect(within(card).getByText("No attendance yet")).toBeInTheDocument()
  })
})
