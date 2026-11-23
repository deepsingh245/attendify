import { afterAll, beforeAll, beforeEach, describe, it } from "vitest"
import { assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing"
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from "firebase/firestore"
import { createEnv, dbFor, seed, TODAY, UID } from "./helpers"

let env: RulesTestEnvironment

beforeAll(async () => { env = await createEnv() })
afterAll(async () => { await env?.cleanup() })
beforeEach(async () => { await seed(env) })

const record = (extra: Record<string, unknown> = {}) => ({
  studentId: UID.student1, classId: "classA", date: "2026-11-21", status: "Present", ...extra,
})

describe("attendance: reads", () => {
  it("student can query own attendance (getAllAttendanceForStudent)", async () => {
    await assertSucceeds(getDocs(query(collection(dbFor(env, "student1"), "attendance"), where("studentId", "==", UID.student1))))
  })
  it("student can get one of their own records", async () => {
    await assertSucceeds(getDoc(doc(dbFor(env, "student1"), "attendance", "att-s1")))
  })
  it("student cannot read another student's attendance (query or get)", async () => {
    const db = dbFor(env, "student1")
    await assertFails(getDocs(query(collection(db, "attendance"), where("studentId", "==", UID.student2))))
    await assertFails(getDoc(doc(db, "attendance", "att-s2")))
  })
  it("student cannot read the whole attendance collection or a class's attendance", async () => {
    const db = dbFor(env, "student1")
    await assertFails(getDocs(collection(db, "attendance")))
    await assertFails(getDocs(query(collection(db, "attendance"), where("classId", "==", "classA"))))
  })
  it("teacher can query a class's attendance for a date (getAttendanceForClassOnDate)", async () => {
    await assertSucceeds(getDocs(query(collection(dbFor(env, "teacher1"), "attendance"),
      where("classId", "==", "classA"), where("date", "==", TODAY))))
  })
  it("teacher can run the studentId+date existence check (markAttendanceForMultipleStudents)", async () => {
    await assertSucceeds(getDocs(query(collection(dbFor(env, "teacher1"), "attendance"),
      where("studentId", "==", UID.student1), where("date", "==", TODAY))))
  })
  it("admin can read all attendance (getAllAttendance)", async () => {
    await assertSucceeds(getDocs(collection(dbFor(env, "admin"), "attendance")))
  })
  it("unauthenticated user cannot read attendance", async () => {
    await assertFails(getDocs(query(collection(dbFor(env, "anon"), "attendance"), where("studentId", "==", UID.student1))))
  })
})

describe("attendance: teacher writes", () => {
  it("teacher can create a record for their class via batch set (ClassDetail save)", async () => {
    const db = dbFor(env, "teacher1")
    const batch = writeBatch(db)
    batch.set(doc(collection(db, "attendance")), record())
    batch.update(doc(db, "attendance", "att-s1"), { status: "Present" })
    await assertSucceeds(batch.commit())
  })
  it("teacher can create with optional markedBy/markedAt audit fields (SEC-06 forward-compat)", async () => {
    await assertSucceeds(addDoc(collection(dbFor(env, "teacher1"), "attendance"),
      record({ markedBy: UID.teacher1, markedAt: serverTimestamp() })))
  })
  it("teacher cannot spoof markedBy", async () => {
    await assertFails(addDoc(collection(dbFor(env, "teacher1"), "attendance"), record({ markedBy: UID.teacher2 })))
  })
  it("teacher can update status with markedBy/markedAt (what the app now writes)", async () => {
    const ref = doc(dbFor(env, "teacher1"), "attendance", "att-s1")
    await assertSucceeds(updateDoc(ref, { status: "Absent", markedBy: UID.teacher1, markedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { status: "Late", markedBy: UID.teacher2, markedAt: serverTimestamp() }))
  })
  it("each allowed status is accepted", async () => {
    const db = dbFor(env, "teacher1")
    for (const status of ["Present", "Absent", "Leave", "Late"]) {
      await assertSucceeds(addDoc(collection(db, "attendance"), record({ status })))
    }
  })
  it("invalid attendance status is rejected", async () => {
    const db = dbFor(env, "teacher1")
    await assertFails(addDoc(collection(db, "attendance"), record({ status: "Excused" })))
    await assertFails(addDoc(collection(db, "attendance"), record({ status: "present" })))
    await assertFails(updateDoc(doc(db, "attendance", "att-s1"), { status: "Excused" }))
  })
  it("invalid date format is rejected", async () => {
    const db = dbFor(env, "teacher1")
    await assertFails(addDoc(collection(db, "attendance"), record({ date: "21/11/2026" })))
    await assertFails(addDoc(collection(db, "attendance"), record({ date: "2026-11-21T00:00:00Z" })))
    await assertFails(addDoc(collection(db, "attendance"), record({ date: 1732147200000 })))
  })
  it("extra or missing keys are rejected", async () => {
    const db = dbFor(env, "teacher1")
    await assertFails(addDoc(collection(db, "attendance"), record({ note: "hi" })))
    await assertFails(addDoc(collection(db, "attendance"), { studentId: UID.student1, date: "2026-11-21", status: "Present" }))
  })
  it("teacher cannot write attendance for a class they do not teach", async () => {
    const db = dbFor(env, "teacher1")
    await assertFails(addDoc(collection(db, "attendance"), record({ studentId: UID.student2, classId: "classB" })))
    await assertFails(updateDoc(doc(db, "attendance", "att-s2"), { status: "Absent" }))
  })
  it("teacher cannot move a record to another class/student/date on update", async () => {
    const ref = doc(dbFor(env, "teacher1"), "attendance", "att-s1")
    await assertFails(updateDoc(ref, { studentId: UID.student2 }))
    await assertFails(updateDoc(ref, { date: "2026-11-01" }))
    await assertFails(updateDoc(ref, { classId: "classB" }))
  })
  it("teacher cannot delete attendance", async () => {
    await assertFails(deleteDoc(doc(dbFor(env, "teacher1"), "attendance", "att-s1")))
  })
})

describe("attendance: student / other writes", () => {
  it("student cannot create attendance, even for themselves", async () => {
    await assertFails(addDoc(collection(dbFor(env, "student1"), "attendance"), record()))
  })
  it("student cannot flip their own record to Present", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "student1"), "attendance", "att-s1"), { status: "Present" }))
  })
  it("student cannot overwrite or delete their own record", async () => {
    const ref = doc(dbFor(env, "student1"), "attendance", "att-s1")
    await assertFails(setDoc(ref, record({ date: TODAY })))
    await assertFails(deleteDoc(ref))
  })
  it("unauthenticated and profile-less users cannot write attendance", async () => {
    await assertFails(addDoc(collection(dbFor(env, "anon"), "attendance"), record()))
    await assertFails(addDoc(collection(dbFor(env, "stranger"), "attendance"), record()))
  })
  it("admin can create (bulk seed shape), update and delete attendance", async () => {
    const db = dbFor(env, "admin")
    const ref = await assertSucceeds(addDoc(collection(db, "attendance"), record({ studentId: UID.student2, classId: "classB" })))
    await assertSucceeds(updateDoc(doc(db, "attendance", "att-s2"), { status: "Late" }))
    await assertSucceeds(deleteDoc(ref))
  })
  it("admin writes are still validated (bad status rejected)", async () => {
    await assertFails(addDoc(collection(dbFor(env, "admin"), "attendance"), record({ status: "Whatever" })))
  })
})

describe("attendance: current upsert flow (markAttendanceForMultipleStudents)", () => {
  it("teacher runs the classId+date lookup, then batches creates and status updates", async () => {
    const db = dbFor(env, "teacher1")
    await assertSucceeds(getDocs(query(collection(db, "attendance"), where("classId", "==", "classA"), where("date", "==", TODAY))))
    const batch = writeBatch(db)
    batch.set(doc(collection(db, "attendance")), record({ date: TODAY, studentId: "studentNew" }))
    batch.update(doc(db, "attendance", "att-s1"), { status: "Late" })
    await assertSucceeds(batch.commit())
  })
  it("one bad op (another teacher's class) rejects the whole batch", async () => {
    const db = dbFor(env, "teacher1")
    const batch = writeBatch(db)
    batch.set(doc(collection(db, "attendance")), record({ date: TODAY }))
    batch.update(doc(db, "attendance", "att-s2"), { status: "Absent" })
    await assertFails(batch.commit())
  })
})

describe("attendance: known legacy gap (documented)", () => {
  it("teacher cannot update a legacy record that has no classId; an admin backfill is required", async () => {
    await assertFails(updateDoc(doc(dbFor(env, "teacher1"), "attendance", "att-legacy"), { status: "Absent" }))
  })
})
