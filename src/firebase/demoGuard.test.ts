import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Firestore / Auth / Storage SDK calls that must never run for a blocked demo write.
const setDoc = vi.fn()
const updateDoc = vi.fn()
const deleteDoc = vi.fn()
const addDoc = vi.fn()
const commit = vi.fn()
const createUserWithEmailAndPassword = vi.fn()
const uploadBytesResumable = vi.fn()
const deleteObject = vi.fn()

vi.mock("firebase/app", () => ({ initializeApp: vi.fn(() => ({})) }))
vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => ({})),
  signOut: vi.fn().mockResolvedValue(undefined),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: (...a: unknown[]) => createUserWithEmailAndPassword(...a),
  sendPasswordResetEmail: vi.fn(),
}))
vi.mock("firebase/firestore", () => ({
  getFirestore: vi.fn(() => ({})),
  collection: vi.fn(() => ({})),
  doc: vi.fn(() => ({})),
  setDoc: (...a: unknown[]) => setDoc(...a),
  updateDoc: (...a: unknown[]) => updateDoc(...a),
  deleteDoc: (...a: unknown[]) => deleteDoc(...a),
  addDoc: (...a: unknown[]) => addDoc(...a),
  writeBatch: vi.fn(() => ({ set: vi.fn(), update: vi.fn(), delete: vi.fn(), commit: () => commit() })),
}))
vi.mock("firebase/storage", () => ({
  getStorage: vi.fn(() => ({})),
  ref: vi.fn(() => ({ bucket: "b", fullPath: "attendify/students/s1/faces/x.jpg" })),
  uploadBytesResumable: (...a: unknown[]) => uploadBytesResumable(...a),
  getDownloadURL: vi.fn(),
  deleteObject: (...a: unknown[]) => deleteObject(...a),
}))
vi.mock("sonner", () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn(), warning: vi.fn() } }))

import {
  addDocument, batchWrite, createAuthUser, deleteDocument, logout, setDocument, updateDocument,
} from "./firebaseUtils"
import { deleteStudentFaceImage, uploadFileToFirebaseStorage } from "./firebaseStorageUtils"
import { DemoReadOnlyError, getDemoRole, setDemoSession } from "@/lib/demo"

const sdkWrites = [setDoc, updateDoc, deleteDoc, addDoc, commit, createUserWithEmailAndPassword, uploadBytesResumable, deleteObject]

describe("data-layer demo guard", () => {
  beforeEach(() => {
    sdkWrites.forEach((fn) => fn.mockReset().mockResolvedValue(undefined))
  })
  afterEach(() => setDemoSession(null))

  it("blocks every write for the demo admin before reaching Firebase", async () => {
    setDemoSession("admin")
    await expect(setDocument("classes", "c1", {})).rejects.toBeInstanceOf(DemoReadOnlyError)
    await expect(updateDocument("students", "s1", {})).rejects.toBeInstanceOf(DemoReadOnlyError)
    await expect(deleteDocument("teachers", "t1")).rejects.toBeInstanceOf(DemoReadOnlyError)
    await expect(addDocument("classes", {})).rejects.toBeInstanceOf(DemoReadOnlyError)
    await expect(batchWrite("attendance", [{ type: "set", data: {} }])).rejects.toBeInstanceOf(DemoReadOnlyError)
    await expect(createAuthUser("x@example.test", "secret1")).rejects.toBeInstanceOf(DemoReadOnlyError)
    await expect(uploadFileToFirebaseStorage(new File(["x"], "x.jpg"), "attendify/x.jpg")).rejects.toBeInstanceOf(DemoReadOnlyError)
    await expect(deleteStudentFaceImage("s1", "https://x/b/b/o/x")).rejects.toBeInstanceOf(DemoReadOnlyError)
    sdkWrites.forEach((fn) => expect(fn).not.toHaveBeenCalled())
  })

  it("lets the demo teacher save attendance but nothing else", async () => {
    setDemoSession("teacher")
    await batchWrite("attendance", [{ type: "set", data: { status: "Present" } }])
    expect(commit).toHaveBeenCalledTimes(1)
    await expect(updateDocument("teachers", "demo-teacher", { phone: "1" })).rejects.toBeInstanceOf(DemoReadOnlyError)
    expect(updateDoc).not.toHaveBeenCalled()
  })

  it("does not get in the way of normal sessions", async () => {
    await updateDocument("students", "s1", { userName: "x" })
    await batchWrite("classes", [{ type: "delete", id: "c1" }])
    expect(updateDoc).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledTimes(1)
  })

  it("logout ends the demo session", async () => {
    setDemoSession("student")
    await logout()
    expect(getDemoRole()).toBeNull()
  })
})
