import { afterAll, beforeAll, beforeEach, describe, it } from "vitest"
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing"
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore"
import { createEnv, dbFor, seed, UID } from "./helpers"

let env: RulesTestEnvironment

beforeAll(async () => { env = await createEnv() })
afterAll(async () => { await env?.cleanup() })
beforeEach(async () => { await seed(env) })

const newTeacher = (id: string, extra: Record<string, unknown> = {}) => ({
  id, userName: "New T", email: "nt@example.test", subject: "History", classes: [],
  role: "teacher", isActive: true,
  createdAt: "2026-11-22T00:00:00.000Z", updatedAt: "2026-11-22T00:00:00.000Z", ...extra,
})

describe("teachers: reads", () => {
  it("teacher can read own doc", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "teacher1"), "teachers", UID.teacher1)))
  })
  it("teacher can read another teacher's doc (class pages show the assigned teacher)", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "teacher1"), "teachers", UID.teacher2)))
  })
  it("teacher cannot list all teachers", async () => {
    await assertFails(getDocs(collection(dbFor(env, "teacher1"), "teachers")))
  })
  it("admin can list all teachers (getAllTeachers)", async () => {
    await assertSucceeds(getDocs(collection(dbFor(env, "admin"), "teachers")))
  })
  it("student can read the teacher of their primary class", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "student1"), "teachers", UID.teacher1)))
  })
  it("student can read the teacher of another enrolled class (classes[])", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "student1"), "teachers", UID.teacher3)))
  })
  it("student cannot read a teacher who does not teach them", async () => {
    await assertFails(getDoc(doc(dbFor(env, "student1"), "teachers", UID.teacher2)))
  })
  it("student cannot list teachers", async () => {
    await assertFails(getDocs(collection(dbFor(env, "student1"), "teachers")))
  })
  it("unauthenticated user cannot read teachers", async () => {
    await assertFails(getDoc(doc(dbFor(env, "anon"), "teachers", UID.teacher1)))
  })
  it("user without a profile cannot read a teacher doc", async () => {
    await assertFails(getDoc(doc(dbFor(env, "stranger"), "teachers", UID.teacher1)))
  })
})

describe("teachers: create", () => {
  it("admin can create a teacher profile (addTeacher)", async () => {
    await assertSucceeds(setDoc(doc(dbFor(env, "admin"), "teachers", "newT"), newTeacher("newT")))
  })
  it("admin cannot create a teacher doc carrying a password", async () => {
    await assertFails(setDoc(doc(dbFor(env, "admin"), "teachers", "newT"), newTeacher("newT", { password: "pw" })))
  })
  it("admin cannot create a teachers doc with a non-teacher role", async () => {
    await assertFails(setDoc(doc(dbFor(env, "admin"), "teachers", "newT"), newTeacher("newT", { role: "admin" })))
  })
  it("self-registered user cannot create teachers/{own uid} (SEC-04)", async () => {
    await assertFails(setDoc(doc(dbFor(env, "stranger"), "teachers", UID.stranger), newTeacher(UID.stranger)))
  })
  it("student cannot create teacher docs", async () => {
    await assertFails(setDoc(doc(dbFor(env, "student1"), "teachers", UID.student1), newTeacher(UID.student1)))
  })
  it("teacher cannot create other teacher docs", async () => {
    await assertFails(setDoc(doc(dbFor(env, "teacher1"), "teachers", "newT"), newTeacher("newT")))
  })
})

describe("teachers: update", () => {
  it("teacher can update own profile fields (ProfilePage)", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "teacher1"), "teachers", UID.teacher1), {
      phone: "555", additionalEmail: "alt@example.test", address: "1 Road",
      profilePictureUrl: "https://example.test/t.jpg", userName: "T One Renamed",
    }))
  })
  it("teacher cannot change own role", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "teacher1"), "teachers", UID.teacher1), { role: "admin" }))
  })
  it("teacher cannot change own email, id, isActive, subject or classes", async () => {
    const ref = doc(dbFor(env, "teacher1"), "teachers", UID.teacher1)
    await assertFails(updateDoc(ref, { email: "x@example.test" }))
    await assertFails(updateDoc(ref, { id: "x" }))
    await assertFails(updateDoc(ref, { isActive: false }))
    await assertFails(updateDoc(ref, { subject: "Other" }))
    await assertFails(updateDoc(ref, { classes: [{ id: "classB", isAttendanceMarkedForToday: true, completed: false }] }))
  })
  it("teacher cannot update another teacher's doc", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "teacher1"), "teachers", UID.teacher2), { phone: "1" }))
  })
  it("teacher with a legacy password field can still update profile fields, but not the password", async () => {
    const ref = doc(dbFor(env, "teacher2"), "teachers", UID.teacher2)
    await assertSucceeds(updateDoc(ref, { phone: "555" }))
    await assertFails(updateDoc(ref, { password: "new" }))
  })
  it("student cannot write teachers/{own uid} (ProfilePage bug path)", async () => {
    await assertFails(setDoc(doc(dbFor(env, "student1"), "teachers", UID.student1), { phone: "1" }))
  })
  it("admin can rebuild a teacher's classes[] (dataIntegrityUtils)", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "admin"), "teachers", UID.teacher1), {
      classes: [{ id: "classA", isAttendanceMarkedForToday: false, completed: true }],
    }))
  })
  it("admin can scrub a legacy password field", async () => {
    await assertSucceeds(updateDoc(doc(dbFor(env, "admin"), "teachers", UID.teacher2), { password: deleteField() }))
  })
  it("admin cannot change a teacher's role", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "admin"), "teachers", UID.teacher1), { role: "admin" }))
  })
})

describe("teachers: delete", () => {
  it("admin can delete a teacher", async () => {
    await assertSucceeds(deleteDoc(doc(dbFor(env, "admin"), "teachers", UID.teacher3)))
  })
  it("teacher cannot delete teacher docs, including their own", async () => {
    await assertFails(deleteDoc(doc(dbFor(env, "teacher1"), "teachers", UID.teacher1)))
    await assertFails(deleteDoc(doc(dbFor(env, "teacher1"), "teachers", UID.teacher2)))
  })
})
