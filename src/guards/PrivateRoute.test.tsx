import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import PrivateRoute from "./PrivateRoute"
import type { Admin, Student } from "@/firebase/interfaces/user.interface"

const student = { id: "s1", role: "student" } as Student
const admin = { id: "a1", role: "admin" } as Admin

function renderAt(user: Student | Admin | null, resolving = false) {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route element={<PrivateRoute user={user} allowedRoles={["admin"]} resolving={resolving} />}>
          <Route path="/admin" element={<p>admin area</p>} />
        </Route>
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/" element={<p>role home</p>} />
        <Route path="*" element={<p>not found</p>} />
      </Routes>
    </MemoryRouter>
  )
}

describe("PrivateRoute", () => {
  it("renders nothing while auth is resolving", () => {
    const { container } = renderAt(null, true)
    expect(container).toBeEmptyDOMElement()
  })

  it("redirects anonymous users to /login", () => {
    renderAt(null)
    expect(screen.getByText("login page")).toBeInTheDocument()
  })

  it("sends users whose role is not allowed to their role home", () => {
    renderAt(student)
    expect(screen.queryByText("admin area")).not.toBeInTheDocument()
    expect(screen.queryByText("not found")).not.toBeInTheDocument()
    expect(screen.getByText("role home")).toBeInTheDocument()
  })

  it("treats a user without a role as not allowed", () => {
    renderAt({ id: "x" } as unknown as Student)
    expect(screen.queryByText("admin area")).not.toBeInTheDocument()
    expect(screen.getByText("role home")).toBeInTheDocument()
  })

  it("renders the outlet for an allowed role", () => {
    renderAt(admin)
    expect(screen.getByText("admin area")).toBeInTheDocument()
  })
})
