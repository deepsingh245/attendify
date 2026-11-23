import { beforeEach, describe, expect, it, vi } from "vitest"

const deleteObject = vi.fn()
// ref(storage, url) parses bucket and object path out of a Firebase download URL, like the
// SDK does; ref(storage) is the app's default bucket root.
const ref = vi.fn((_storage: unknown, url?: string) => {
  if (url === undefined) return { bucket: "bucket", fullPath: "" }
  const m = /\/b\/([^/]+)\/o\/([^?]+)/.exec(url)
  if (!m) throw new Error("invalid-url")
  return { bucket: m[1], fullPath: decodeURIComponent(m[2]) }
})

vi.mock("firebase/app", () => ({ initializeApp: vi.fn(() => ({})) }))
vi.mock("firebase/storage", () => ({
  getStorage: vi.fn(() => ({})),
  ref: (storage: unknown, url?: string) => ref(storage, url),
  deleteObject: (r: unknown) => deleteObject(r),
  uploadBytesResumable: vi.fn(),
  getDownloadURL: vi.fn(),
}))

import { deleteStudentFaceImage } from "./firebaseStorageUtils"

const urlFor = (path: string, bucket = "bucket") =>
  `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media&token=x`

describe("deleteStudentFaceImage", () => {
  beforeEach(() => {
    deleteObject.mockReset().mockResolvedValue(undefined)
  })

  it("deletes the object under that student's faces folder", async () => {
    await expect(deleteStudentFaceImage("s1", urlFor("attendify/students/s1/faces/face_1.jpg"))).resolves.toBe("deleted")
    expect(deleteObject).toHaveBeenCalledWith({ bucket: "bucket", fullPath: "attendify/students/s1/faces/face_1.jpg" })
  })

  it("leaves another student's file, the profile photo, other buckets and external URLs alone", async () => {
    await expect(deleteStudentFaceImage("s1", urlFor("attendify/students/s2/faces/face_1.jpg"))).resolves.toBe("skipped")
    await expect(deleteStudentFaceImage("s1", urlFor("attendify/students/s1/profile.jpg"))).resolves.toBe("skipped")
    await expect(deleteStudentFaceImage("s1", urlFor("attendify/students/s1/faces/face_1.jpg", "other-bucket"))).resolves.toBe("skipped")
    await expect(deleteStudentFaceImage("s1", "https://example.test/photo.jpg")).resolves.toBe("skipped")
    await expect(deleteStudentFaceImage("", urlFor("attendify/students//faces/x.jpg"))).resolves.toBe("skipped")
    expect(deleteObject).not.toHaveBeenCalled()
  })

  it("treats an already-missing file as deleted but surfaces other errors", async () => {
    deleteObject.mockRejectedValueOnce({ code: "storage/object-not-found" })
    await expect(deleteStudentFaceImage("s1", urlFor("attendify/students/s1/faces/a.jpg"))).resolves.toBe("deleted")
    deleteObject.mockRejectedValueOnce({ code: "storage/unauthorized" })
    await expect(deleteStudentFaceImage("s1", urlFor("attendify/students/s1/faces/a.jpg"))).rejects.toEqual({ code: "storage/unauthorized" })
  })
})
