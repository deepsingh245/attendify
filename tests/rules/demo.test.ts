import { afterAll, beforeAll, beforeEach, describe, it } from "vitest"
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing"
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
  type Firestore,
} from "firebase/firestore"
import { createEnv, seed, TODAY, UID } from "./helpers"

// Public demo logins: profile docs like any user, plus a demoAccounts/{uid} marker.
const DEMO = { admin: "demo-admin", teacher: "demo-teacher", student: "demo-student" } as const

let env: RulesTestEnvironment

beforeAll(async () => { env = await createEnv() })
afterAll(async () => { await env?.cleanup() })
beforeEach(async () => {
  await seed(env)
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore
    await setDoc(doc(db, "admins", DEMO.admin), { id: DEMO.admin, userName: "Demo Admin", email: "a@demo.test", role: "admin", isActive: true })
    await setDoc(doc(db, "teachers", DEMO.teacher), {
      id: DEMO.teacher, userName: "Demo Teacher", email: "t@demo.test", role: "teacher", subject: "Math", classes: [], isActive: true,
    })
    await setDoc(doc(db, "classes", "demo-class"), { id: "demo-class", className: "Demo", teacherId: DEMO.teacher, students: [DEMO.student] })
    await setDoc(doc(db, "students", DEMO.student), {
      id: DEMO.student, userName: "Demo Student", email: "s@demo.test", role: "student",
      classId: "demo-class", classes: ["demo-class"], rollNo: 1, isActive: true,
    })
    await setDoc(doc(db, "attendance", "demo-att"), { studentId: DEMO.student, classId: "demo-class", date: TODAY, status: "Present" })
    for (const [role, uid] of Object.entries(DEMO)) await setDoc(doc(db, "demoAccounts", uid), { role })
  })
})

const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const record = (extra: Record<string, unknown> = {}) => ({
  studentId: DEMO.student, classId: "demo-class", date: "2026-11-21", status: "Present", ...extra,
})

describe("demo accounts: reads work like the role", () => {
  it("demo admin can list everything an admin can", async () => {
    const db = as(DEMO.admin)
    await assertSucceeds(getDocs(collection(db, "teachers")))
    await assertSucceeds(getDocs(collection(db, "students")))
    await assertSucceeds(getDocs(collection(db, "attendance")))
  })
  it("demo teacher reads their classes; demo student reads own attendance", async () => {
    await assertSucceeds(getDocs(query(collection(as(DEMO.teacher), "classes"), where("teacherId", "==", DEMO.teacher))))
    await assertSucceeds(getDocs(query(collection(as(DEMO.student), "attendance"), where("studentId", "==", DEMO.student))))
  })
  it("each demo account can read its own marker, nobody else's", async () => {
    await assertSucceeds(getDoc(doc(as(DEMO.admin), "demoAccounts", DEMO.admin)))
    await assertFails(getDoc(doc(as(DEMO.admin), "demoAccounts", DEMO.teacher)))
    await assertFails(getDocs(collection(as(DEMO.admin), "demoAccounts")))
    // A regular user can check for their own (missing) marker, as appRoutes does.
    await assertSucceeds(getDoc(doc(as(UID.admin), "demoAccounts", UID.admin)))
  })
})

describe("demo admin is read-only", () => {
  it("cannot create, edit or delete teachers, students or classes", async () => {
    const db = as(DEMO.admin)
    await assertFails(setDoc(doc(db, "teachers", "new-t"), { id: "new-t", role: "teacher", userName: "X" }))
    await assertFails(setDoc(doc(db, "students", "new-s"), { id: "new-s", role: "student", userName: "X" }))
    await assertFails(updateDoc(doc(db, "teachers", UID.teacher1), { userName: "vandalised" }))
    await assertFails(updateDoc(doc(db, "students", UID.student1), { userName: "vandalised" }))
    await assertFails(deleteDoc(doc(db, "students", UID.student1)))
    await assertFails(setDoc(doc(db, "classes", "new-c"), { className: "X", teacherId: UID.teacher1 }))
    await assertFails(updateDoc(doc(db, "classes", "classA"), { className: "vandalised" }))
    await assertFails(deleteDoc(doc(db, "classes", "classA")))
  })
  it("cannot write or delete attendance, or edit its own profile", async () => {
    const db = as(DEMO.admin)
    await assertFails(addDoc(collection(db, "attendance"), record({ markedBy: DEMO.admin })))
    await assertFails(updateDoc(doc(db, "attendance", "att-s1"), { status: "Present" }))
    await assertFails(deleteDoc(doc(db, "attendance", "att-s1")))
    await assertFails(updateDoc(doc(db, "admins", DEMO.admin), { userName: "renamed" }))
  })
  it("cannot remove or create its own demo marker", async () => {
    await assertFails(deleteDoc(doc(as(DEMO.admin), "demoAccounts", DEMO.admin)))
    await assertFails(setDoc(doc(as(UID.stranger), "demoAccounts", UID.stranger), { role: "admin" }))
  })
  it("a regular admin keeps full write access", async () => {
    const db = as(UID.admin)
    await assertSucceeds(updateDoc(doc(db, "classes", "classA"), { className: "A2" }))
    await assertSucceeds(updateDoc(doc(db, "students", UID.student1), { userName: "S1 renamed" }))
  })
})

describe("demo teacher: attendance only", () => {
  it("can mark attendance for their own demo class (create and update, with audit fields)", async () => {
    const db = as(DEMO.teacher)
    const batch = writeBatch(db)
    batch.set(doc(collection(db, "attendance")), record({ markedBy: DEMO.teacher, markedAt: serverTimestamp() }))
    batch.update(doc(db, "attendance", "demo-att"), { status: "Absent", markedBy: DEMO.teacher, markedAt: serverTimestamp() })
    await assertSucceeds(batch.commit())
  })
  it("cannot add or change records for real students, even inside its own demo class", async () => {
    const db = as(DEMO.teacher)
    await assertFails(addDoc(collection(db, "attendance"), record({ studentId: UID.student1 })))
    await assertFails(addDoc(collection(db, "attendance"), record({ studentId: "demo-studentX" })))
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore() as unknown as Firestore, "attendance", "demo-real"),
        { studentId: UID.student1, classId: "demo-class", date: TODAY, status: "Present" })
    })
    await assertFails(updateDoc(doc(db, "attendance", "demo-real"), { status: "Absent" }))
  })
  it("can mark the generated demo students (demo-student-NNN)", async () => {
    await assertSucceeds(addDoc(collection(as(DEMO.teacher), "attendance"), record({ studentId: "demo-student-105" })))
  })
  it("cannot mark attendance for a real class", async () => {
    const db = as(DEMO.teacher)
    await assertFails(addDoc(collection(db, "attendance"), { studentId: UID.student1, classId: "classA", date: "2026-11-21", status: "Present" }))
    await assertFails(updateDoc(doc(db, "attendance", "att-s1"), { status: "Present" }))
  })
  it("cannot edit its own profile or its students", async () => {
    const db = as(DEMO.teacher)
    await assertFails(updateDoc(doc(db, "teachers", DEMO.teacher), { userName: "renamed", phone: "1" }))
    await assertFails(updateDoc(doc(db, "students", DEMO.student), { userName: "renamed" }))
  })
})

describe("demo student is read-only", () => {
  it("cannot edit its own profile or attendance", async () => {
    const db = as(DEMO.student)
    await assertFails(updateDoc(doc(db, "students", DEMO.student), { phone: "123" }))
    await assertFails(updateDoc(doc(db, "attendance", "demo-att"), { status: "Absent" }))
  })
  it("a regular student can still edit their own harmless fields", async () => {
    await assertSucceeds(updateDoc(doc(as(UID.student1), "students", UID.student1), { phone: "123" }))
  })
})
