import { afterAll, beforeAll, beforeEach, describe, it } from "vitest"
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing"
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore"
import { createEnv, dbFor, seed, UID } from "./helpers"

let env: RulesTestEnvironment

beforeAll(async () => { env = await createEnv() })
afterAll(async () => { await env?.cleanup() })
beforeEach(async () => { await seed(env) })

const newStudent = (id: string, extra: Record<string, unknown> = {}) => ({
  id, userName: "New", email: "new@example.test", role: "student", classId: "classA",
  classes: ["classA"], rollNo: 9, isActive: true,
  createdAt: "2026-11-22T00:00:00.000Z", updatedAt: "2026-11-22T00:00:00.000Z", ...extra,
})

describe("students: reads", () => {
  it("student can read own doc", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "student1"), "students", UID.student1)))
  })
  it("student cannot read another student's doc", async () => {
    await assertFails(getDoc(doc(dbFor(env, "student1"), "students", UID.student2)))
  })
  it("student cannot list the students collection", async () => {
    await assertFails(getDocs(collection(dbFor(env, "student1"), "students")))
  })
  it("student cannot query classmates by classId", async () => {
    await assertFails(getDocs(query(collection(dbFor(env, "student1"), "students"), where("classId", "==", "classA"))))
  })
  it("teacher can query students by classId (getStudentsInClass)", async () => {
    await assertSucceeds(getDocs(query(collection(dbFor(env, "teacher1"), "students"), where("classId", "==", "classA"))))
  })
  it("teacher can get a single student doc", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "teacher1"), "students", UID.student1)))
  })
  it("admin can list all students (getAllStudents)", async () => {
    await assertSucceeds(getDocs(collection(dbFor(env, "admin"), "students")))
  })
  it("unauthenticated user cannot read a student doc", async () => {
    await assertFails(getDoc(doc(dbFor(env, "anon"), "students", UID.student1)))
  })
  it("authenticated user without a profile cannot list students", async () => {
    await assertFails(getDocs(collection(dbFor(env, "stranger"), "students")))
  })
  it("any signed-in user can get their own (possibly missing) students/{uid} for role resolution", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "teacher1"), "students", UID.teacher1)))
  })
})

describe("students: create", () => {
  it("admin can create a student profile (addStudent)", async () => {
    await assertSucceeds(setDoc(doc(dbFor(env, "admin"), "students", "newStudent"), newStudent("newStudent")))
  })
  it("admin cannot create a student doc carrying a password", async () => {
    await assertFails(setDoc(doc(dbFor(env, "admin"), "students", "newStudent"), newStudent("newStudent", { password: "x" })))
  })
  it("admin cannot create a students doc whose role is not 'student'", async () => {
    await assertFails(setDoc(doc(dbFor(env, "admin"), "students", "newStudent"), newStudent("newStudent", { role: "admin" })))
  })
  it("admin cannot create a students doc whose id field mismatches the doc id", async () => {
    await assertFails(setDoc(doc(dbFor(env, "admin"), "students", "newStudent"), newStudent("someoneElse")))
  })
  it("a fresh self-registered user cannot create their own students doc", async () => {
    await assertFails(setDoc(doc(dbFor(env, "stranger"), "students", UID.stranger), newStudent(UID.stranger)))
  })
  it("teacher cannot create students", async () => {
    await assertFails(setDoc(doc(dbFor(env, "teacher1"), "students", "newStudent"), newStudent("newStudent")))
  })
  it("unauthenticated user cannot create students", async () => {
    await assertFails(setDoc(doc(dbFor(env, "anon"), "students", "newStudent"), newStudent("newStudent")))
  })
})

describe("students: update", () => {
  it("student can update harmless own-profile fields", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "student1"), "students", UID.student1), {
      phone: "555-0100",
      settings: { theme: "dark", notifications: true }, updatedAt: "2026-11-22T00:00:00.000Z",
    }))
  })
  it("student can save the ProfilePage payload (updateUserProfile)", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "student1"), "students", UID.student1), {
      phone: "555-0101", additionalEmail: "alt@example.test", address: "2 Road",
      updatedAt: "2026-11-22T01:00:00.000Z",
    }))
  })
  it("student cannot change their own face-reference photo (profilePictureUrl)", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "student1"), "students", UID.student1), {
      profilePictureUrl: "https://example.test/someone-else.jpg",
    }))
    await assertFails(updateDoc(doc(dbFor(env, "student1"), "students", UID.student1), {
      phone: "555-0102", profilePictureUrl: "https://example.test/someone-else.jpg",
    }))
  })
  it("admin can still set a student's photo", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "admin"), "students", UID.student1), {
      profilePictureUrl: "https://example.test/approved.jpg",
    }))
  })
  it("admin can query students of several classes (getTeacherStudents: classId in [...])", async () => {
    await assertSucceeds(getDocs(query(collection(dbFor(env, "admin"), "students"), where("classId", "in", ["classA", "classB"]))))
  })
  it("student cannot escalate by setting role on own doc", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "student1"), "students", UID.student1), { role: "admin" }))
  })
  it("student cannot move themselves to another class (classId)", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "student1"), "students", UID.student1), { classId: "classB" }))
  })
  it("student cannot change classes[], rollNo, isActive, faceImages or email", async () => {
    const ref = doc(dbFor(env, "student1"), "students", UID.student1)
    await assertFails(updateDoc(ref, { classes: ["classA", "classB"] }))
    await assertFails(updateDoc(ref, { rollNo: 99 }))
    await assertFails(updateDoc(ref, { isActive: false }))
    await assertFails(updateDoc(ref, { faceImages: ["https://example.test/f.jpg"] }))
    await assertFails(updateDoc(ref, { email: "other@example.test" }))
  })
  it("student cannot update another student's doc", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "student1"), "students", UID.student2), { phone: "1" }))
  })
  it("teacher can edit display fields of a student in their class (TeacherEditStudentModal)", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "teacher1"), "students", UID.student1), {
      userName: "Renamed", phone: "555", profilePictureUrl: "https://example.test/x.jpg", updatedAt: "2026-11-22T00:00:00.000Z",
    }))
  })
  it("teacher cannot edit a student outside their classes", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "teacher1"), "students", UID.student2), { userName: "X" }))
  })
  it("teacher cannot change a student's classId, rollNo or role", async () => {
    const ref = doc(dbFor(env, "teacher1"), "students", UID.student1)
    await assertFails(updateDoc(ref, { classId: "classB" }))
    await assertFails(updateDoc(ref, { rollNo: 5 }))
    await assertFails(updateDoc(ref, { role: "admin" }))
  })
  it("admin can edit a student (EditStudentModal / faceImages)", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "admin"), "students", UID.student1), {
      userName: "Edited", rollNo: 3, classId: "classB", profilePictureUrl: "https://example.test/y.jpg",
      faceImages: ["https://example.test/f1.jpg"], updatedAt: "2026-11-22T00:00:00.000Z",
    }))
  })
  it("admin cannot change a student's role or id", async () => {
    const ref = doc(dbFor(env, "admin"), "students", UID.student1)
    await assertFails(updateDoc(ref, { role: "admin" }))
    await assertFails(updateDoc(ref, { id: "other" }))
  })
  it("admin cannot write a password into a student doc", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "admin"), "students", UID.student1), { password: "x" }))
  })
  it("unauthenticated user cannot update students", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "anon"), "students", UID.student1), { phone: "1" }))
  })
})

describe("students: delete", () => {
  it("admin can delete a student", async () => {
    await assertSucceeds(deleteDoc(doc(dbFor(env, "admin"), "students", UID.student2)))
  })
  it("teacher and student cannot delete students", async () => {
    await assertFails(deleteDoc(doc(dbFor(env, "teacher1"), "students", UID.student1)))
    await assertFails(deleteDoc(doc(dbFor(env, "student1"), "students", UID.student1)))
  })
})
