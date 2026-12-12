import { describe, expect, it } from "vitest"
import { activeNavPath, buildBreadcrumbs } from "./navigation"

const adminMenu = ["/admin", "/admin/teachers", "/admin/classes", "/admin/students", "/admin/tickets"]
const studentMenu = ["/student", "/student/attendance", "/student/attendance-history", "/student/profile"]

describe("activeNavPath", () => {
  it("highlights the exact match", () => {
    expect(activeNavPath("/admin", adminMenu)).toBe("/admin")
    expect(activeNavPath("/admin/classes", adminMenu)).toBe("/admin/classes")
  })
  it("highlights the section for detail sub-pages instead of the overview", () => {
    expect(activeNavPath("/admin/classes/abc123", adminMenu)).toBe("/admin/classes")
    expect(activeNavPath("/admin/teachers/t1", adminMenu)).toBe("/admin/teachers")
    expect(activeNavPath("/teacher/class/c1/attendance", ["/teacher", "/teacher/profile"])).toBe("/teacher")
  })
  it("does not treat a shared prefix as a parent", () => {
    expect(activeNavPath("/student/attendance-history", studentMenu)).toBe("/student/attendance-history")
    expect(activeNavPath("/administrator", adminMenu)).toBeNull()
  })
  it("ignores a trailing slash and returns null when nothing matches", () => {
    expect(activeNavPath("/admin/teachers/", adminMenu)).toBe("/admin/teachers")
    expect(activeNavPath("/nowhere", adminMenu)).toBeNull()
  })
})

describe("buildBreadcrumbs", () => {
  it("labels sections and replaces record ids with Details", () => {
    expect(buildBreadcrumbs("/admin/students/Xy9AbC")).toEqual([
      { label: "Admin", to: "/admin" },
      { label: "Students", to: "/admin/students" },
      { label: "Details", to: null },
    ])
  })
  it("does not link to path prefixes that have no page", () => {
    expect(buildBreadcrumbs("/teacher/class/c1/attendance")).toEqual([
      { label: "Teacher", to: "/teacher" },
      { label: "Class", to: null },
      { label: "Details", to: "/teacher/class/c1" },
      { label: "Attendance", to: null },
    ])
  })
  it("uses friendly labels for multi-word segments", () => {
    expect(buildBreadcrumbs("/student/attendance-history")).toEqual([
      { label: "Student", to: "/student" },
      { label: "History", to: null },
    ])
    expect(buildBreadcrumbs("/some-unknown_page")).toEqual([{ label: "Some unknown page", to: null }])
  })
  it("returns nothing for the root", () => {
    expect(buildBreadcrumbs("/")).toEqual([])
  })
})
