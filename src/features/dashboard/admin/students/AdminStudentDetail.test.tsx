import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"

const getStudentById = vi.fn()
const updateStudent = vi.fn()
const deleteStudentFaceImage = vi.fn()
const successToast = vi.fn()
const warningToast = vi.fn()
const dangerToast = vi.fn()

vi.mock("@/firebase/studentUtils", () => ({
  getStudentById: (id: string) => getStudentById(id),
  updateStudent: (...args: unknown[]) => updateStudent(...args),
}))
vi.mock("@/firebase/AttendanceUtils", () => ({ getAllAttendanceForStudent: vi.fn().mockResolvedValue([]) }))
vi.mock("@/firebase/firebaseStorageUtils", () => ({
  uploadFileToFirebaseStorage: vi.fn(),
  StoragePaths: { studentFace: () => "x" },
  deleteStudentFaceImage: (...args: unknown[]) => deleteStudentFaceImage(...args),
}))
vi.mock("./EditStudentModal", () => ({ EditStudentModal: ({ children }: { children: React.ReactNode }) => children }))
vi.mock("@/lib/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/utils")>()),
  successToast: (m: string) => successToast(m),
  warningToast: (m: string) => warningToast(m),
  dangerToast: (m: string) => dangerToast(m),
}))

import AdminStudentDetail from "./AdminStudentDetail"

beforeAll(() => {
  // Recharts' ResponsiveContainer needs ResizeObserver, which jsdom lacks.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

const student = {
  id: "s1", role: "student", userName: "Asha", email: "a@example.test", rollNo: 3, classId: "c1", isActive: true,
  faceImages: ["https://img.test/one.jpg", "https://img.test/two.jpg"],
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/students/s1"]}>
      <Routes>
        <Route path="/admin/students/:id" element={<AdminStudentDetail />} />
      </Routes>
    </MemoryRouter>
  )
}

async function confirmRemovingFirstPhoto() {
  renderPage()
  fireEvent.click(await screen.findByRole("button", { name: "Remove face photo 1" }))
  fireEvent.click(await screen.findByRole("button", { name: "Remove photo" }))
}

describe("AdminStudentDetail face photo removal", { timeout: 20000 }, () => {
  beforeEach(() => {
    getStudentById.mockReset().mockResolvedValue({ ...student })
    updateStudent.mockReset().mockResolvedValue(undefined)
    deleteStudentFaceImage.mockReset().mockResolvedValue("deleted")
    successToast.mockReset()
    warningToast.mockReset()
    dangerToast.mockReset()
  })

  it("asks for confirmation and does nothing when cancelled", async () => {
    renderPage()
    fireEvent.click(await screen.findByRole("button", { name: "Remove face photo 1" }))

    expect(await screen.findByRole("alertdialog", { name: "Remove this face photo?" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
    expect(updateStudent).not.toHaveBeenCalled()
    expect(deleteStudentFaceImage).not.toHaveBeenCalled()
  })

  it("on confirm removes the reference, then deletes the stored file", async () => {
    await confirmRemovingFirstPhoto()

    await waitFor(() => expect(successToast).toHaveBeenCalledWith("Face photo removed."))
    expect(updateStudent).toHaveBeenCalledWith("s1", { faceImages: ["https://img.test/two.jpg"] })
    expect(deleteStudentFaceImage).toHaveBeenCalledWith("s1", "https://img.test/one.jpg")
    expect(updateStudent.mock.invocationCallOrder[0]).toBeLessThan(deleteStudentFaceImage.mock.invocationCallOrder[0])
    expect(screen.queryByRole("button", { name: "Remove face photo 2" })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument())
  })

  it("warns but keeps the removal when only the file delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    deleteStudentFaceImage.mockRejectedValue(new Error("storage down"))
    await confirmRemovingFirstPhoto()

    await waitFor(() => expect(warningToast).toHaveBeenCalled())
    expect(updateStudent).toHaveBeenCalled()
    expect(successToast).not.toHaveBeenCalled()
  })

  it("shows an error and keeps the photo when the profile update fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    updateStudent.mockRejectedValue(new Error("denied"))
    await confirmRemovingFirstPhoto()

    await waitFor(() => expect(dangerToast).toHaveBeenCalledWith("Failed to remove photo."))
    expect(deleteStudentFaceImage).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Remove face photo 2" })).toBeInTheDocument()
  })
})
