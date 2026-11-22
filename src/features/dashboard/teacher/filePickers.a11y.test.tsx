import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import type { Student } from "@/firebase/interfaces/user.interface"

vi.mock("@/firebase/studentUtils", () => ({ updateStudent: vi.fn() }))
vi.mock("@/firebase/firebaseStorageUtils", () => ({
  uploadFileToFirebaseStorage: vi.fn(),
  StoragePaths: { studentProfile: (id: string) => `p/${id}` },
}))

import { EditStudentModal } from "@/features/dashboard/admin/students/EditStudentModal"
import { TeacherEditStudentModal } from "./TeacherEditStudentModal"

const student = { id: "s1", userName: "Ann", email: "a@example.test", role: "student", rollNo: 1, classId: "c1", classes: ["c1"] } as unknown as Student

// display:none (the old `hidden` class) removes an input from the tab order; sr-only keeps it focusable.
const expectKeyboardReachable = (input: HTMLElement) => {
  expect(input).toHaveAttribute("type", "file")
  expect(input.className).not.toMatch(/(^|\s)hidden(\s|$)/)
  expect(input.className).toMatch(/sr-only/)
  expect(input).not.toHaveAttribute("tabindex", "-1")
}

describe("photo file pickers are keyboard reachable", { timeout: 20000 }, () => {
  it("admin EditStudentModal", () => {
    render(
      <EditStudentModal student={student} onSuccess={() => {}}>
        <button type="button">Edit</button>
      </EditStudentModal>
    )
    fireEvent.click(screen.getByRole("button", { name: "Edit" }))
    expectKeyboardReachable(screen.getByLabelText("Change Picture"))
  })

  it("TeacherEditStudentModal", () => {
    render(<TeacherEditStudentModal student={student} onClose={() => {}} onSuccess={() => {}} />)
    expectKeyboardReachable(screen.getByLabelText("Change Photo"))
  })
})
