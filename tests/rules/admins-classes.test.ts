import { afterAll, beforeAll, beforeEach, describe, it } from "vitest"
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing"
import { addDoc, collection, deleteDoc, doc, documentId, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore"
import { createEnv, dbFor, seed, UID } from "./helpers"

let env: RulesTestEnvironment

beforeAll(async () => { env = await createEnv() })
afterAll(async () => { await env?.cleanup() })
beforeEach(async () => { await seed(env) })

const adminDoc = (id: string) => ({ id, userName: "X", email: "x@example.test", role: "admin", isActive: true })

describe("admins", () => {
  it("admin can read own doc (role resolution)", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "admin"), "admins", UID.admin)))
  })
  it("any signed-in user can get admins/{own uid} (returns empty when not an admin)", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "student1"), "admins", UID.student1)))
  })
  it("student and teacher cannot read an admin's doc", async () => {
    await assertFails(getDoc(doc(dbFor(env, "student1"), "admins", UID.admin)))
    await assertFails(getDoc(doc(dbFor(env, "teacher1"), "admins", UID.admin)))
  })
  it("non-admins cannot list admins", async () => {
    await assertFails(getDocs(collection(dbFor(env, "teacher1"), "admins")))
    await assertFails(getDocs(collection(dbFor(env, "student1"), "admins")))
  })
  it("teacher cannot create admins (no self-promotion)", async () => {
    await assertFails(setDoc(doc(dbFor(env, "teacher1"), "admins", UID.teacher1), adminDoc(UID.teacher1)))
  })
  it("student and self-registered user cannot create admins", async () => {
    await assertFails(setDoc(doc(dbFor(env, "student1"), "admins", UID.student1), adminDoc(UID.student1)))
    await assertFails(setDoc(doc(dbFor(env, "stranger"), "admins", UID.stranger), adminDoc(UID.stranger)))
  })
  it("even an admin cannot create admins docs from the client", async () => {
    await assertFails(setDoc(doc(dbFor(env, "admin"), "admins", "admin2"), adminDoc("admin2")))
  })
  it("admin can update own profile fields but not role/email/isActive", async () => {
    const ref = doc(dbFor(env, "admin"), "admins", UID.admin)
    // ProfilePage -> updateUserProfile('admin', uid, ...)
    await assertSucceeds(updateDoc(ref, {
      phone: "555", additionalEmail: "a2@example.test", address: "3 Road",
      profilePictureUrl: "https://example.test/a.jpg", updatedAt: "2026-11-22T01:00:00.000Z",
    }))
    await assertFails(updateDoc(ref, { role: "teacher" }))
    await assertFails(updateDoc(ref, { email: "y@example.test" }))
    await assertFails(updateDoc(ref, { isActive: false }))
  })
  it("nobody can delete admins docs from the client", async () => {
    await assertFails(deleteDoc(doc(dbFor(env, "admin"), "admins", UID.admin)))
  })
  it("unauthenticated user cannot read admins", async () => {
    await assertFails(getDoc(doc(dbFor(env, "anon"), "admins", UID.admin)))
  })
})

describe("classes: reads", () => {
  it("admin can list all classes (getAllClasses)", async () => {
    await assertSucceeds(getDocs(collection(dbFor(env, "admin"), "classes")))
  })
  it("teacher can list classes (TeacherClasses) and query the legacy id field", async () => {
    const db = dbFor(env, "teacher1")
    await assertSucceeds(getDocs(collection(db, "classes")))
    await assertSucceeds(getDocs(query(collection(db, "classes"), where("id", "in", ["classA"]))))
  })
  it("teacher can query their classes by teacherId (getTeacherClasses source of truth)", async () => {
    await assertSucceeds(getDocs(query(collection(dbFor(env, "teacher1"), "classes"), where("teacherId", "==", "teacher1"))))
  })
  it("student cannot query classes by teacherId", async () => {
    await assertFails(getDocs(query(collection(dbFor(env, "student1"), "classes"), where("teacherId", "==", "teacher1"))))
  })
  it("teacher can query classes by document id (getClassesByIds)", async () => {
    await assertSucceeds(getDocs(query(collection(dbFor(env, "teacher1"), "classes"), where(documentId(), "in", ["classA", "classB"]))))
  })
  it("student cannot query classes, even only their own by document id", async () => {
    await assertFails(getDocs(query(collection(dbFor(env, "student1"), "classes"), where(documentId(), "in", ["classA"]))))
  })
  it("student can get each class they are enrolled in", async () => {
    const db = dbFor(env, "student1")
    await assertSucceeds(getDoc(doc(db, "classes", "classA")))
    await assertSucceeds(getDoc(doc(db, "classes", "classC")))
  })
  it("student cannot get a class they are not enrolled in", async () => {
    await assertFails(getDoc(doc(dbFor(env, "student1"), "classes", "classB")))
  })
  it("student cannot list classes", async () => {
    await assertFails(getDocs(collection(dbFor(env, "student1"), "classes")))
  })
  it("unauthenticated and profile-less users cannot read classes", async () => {
    await assertFails(getDoc(doc(dbFor(env, "anon"), "classes", "classA")))
    await assertFails(getDoc(doc(dbFor(env, "stranger"), "classes", "classA")))
  })
})

describe("classes: writes", () => {
  it("admin can create, update and delete classes", async () => {
    const db = dbFor(env, "admin")
    const ref = await assertSucceeds(addDoc(collection(db, "classes"), { className: "D", teacherId: UID.teacher1, students: [] }))
    await assertSucceeds(updateDoc(doc(db, "classes", "classA"), { students: [UID.student1, UID.student2] }))
    await assertSucceeds(updateDoc(doc(db, "classes", "classA"), { className: "A2", teacherId: UID.teacher2 }))
    await assertSucceeds(deleteDoc(ref))
  })
  it("teacher cannot create classes or reassign a class to themselves", async () => {
    const db = dbFor(env, "teacher1")
    await assertFails(addDoc(collection(db, "classes"), { className: "D", teacherId: UID.teacher1, students: [] }))
    await assertFails(updateDoc(doc(db, "classes", "classB"), { teacherId: UID.teacher1 }))
    await assertFails(deleteDoc(doc(db, "classes", "classA")))
  })
  it("student cannot modify classes", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "student1"), "classes", "classA"), { students: [] }))
  })
})
