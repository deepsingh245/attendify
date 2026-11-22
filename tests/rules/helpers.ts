import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing"
import { doc, setDoc, type Firestore } from "firebase/firestore"

// demo- prefix: the emulator never talks to a real Firebase project.
export const PROJECT_ID = "demo-attendify"

export const UID = {
  admin: "admin1",
  teacher1: "teacher1", // teaches classA
  teacher2: "teacher2", // teaches classB
  teacher3: "teacher3", // teaches classC (student1's second class)
  student1: "student1", // classId classA, classes [classA, classC]
  student2: "student2", // classId classB
  stranger: "stranger", // authenticated, but no profile doc anywhere
} as const

export const TODAY = "2026-11-20"

export async function createEnv(): Promise<RulesTestEnvironment> {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error(
      "FIRESTORE_EMULATOR_HOST is not set. Run these tests via `npm run test:rules`."
    )
  }
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8"),
    },
  })
}

// Firestore handles for each identity.
export function dbFor(env: RulesTestEnvironment, who: keyof typeof UID | "anon"): Firestore {
  const ctx = who === "anon" ? env.unauthenticatedContext() : env.authenticatedContext(UID[who])
  return ctx.firestore() as unknown as Firestore
}

/** Seed a small, realistic dataset with rules disabled. */
export async function seed(env: RulesTestEnvironment): Promise<void> {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore
    const now = "2026-11-01T00:00:00.000Z"

    await setDoc(doc(db, "admins", UID.admin), {
      id: UID.admin, userName: "Admin", email: "admin@example.test", role: "admin", isActive: true,
    })

    await setDoc(doc(db, "teachers", UID.teacher1), {
      id: UID.teacher1, userName: "T One", email: "t1@example.test", role: "teacher", subject: "Math",
      classes: [{ id: "classA", isAttendanceMarkedForToday: false, completed: false }],
      isActive: true, createdAt: now,
    })
    await setDoc(doc(db, "teachers", UID.teacher2), {
      id: UID.teacher2, userName: "T Two", email: "t2@example.test", role: "teacher", subject: "Science",
      classes: [{ id: "classB", isAttendanceMarkedForToday: false, completed: false }],
      isActive: true, createdAt: now,
      // Legacy docs created by the old addTeacher still carry a plaintext password.
      password: "legacy-password",
    })
    await setDoc(doc(db, "teachers", UID.teacher3), {
      id: UID.teacher3, userName: "T Three", email: "t3@example.test", role: "teacher", subject: "Art",
      classes: [{ id: "classC", isAttendanceMarkedForToday: false, completed: false }],
      isActive: true, createdAt: now,
    })

    await setDoc(doc(db, "classes", "classA"), { id: "classA", className: "A", teacherId: UID.teacher1, students: [UID.student1] })
    await setDoc(doc(db, "classes", "classB"), { id: "classB", className: "B", teacherId: UID.teacher2, students: [UID.student2] })
    await setDoc(doc(db, "classes", "classC"), { id: "classC", className: "C", teacherId: UID.teacher3, students: [UID.student1] })

    await setDoc(doc(db, "students", UID.student1), {
      id: UID.student1, userName: "S One", email: "s1@example.test", role: "student",
      classId: "classA", classes: ["classA", "classC"], rollNo: 1, isActive: true,
      createdAt: now, updatedAt: now,
    })
    await setDoc(doc(db, "students", UID.student2), {
      id: UID.student2, userName: "S Two", email: "s2@example.test", role: "student",
      classId: "classB", classes: ["classB"], rollNo: 2, isActive: true,
      createdAt: now, updatedAt: now,
    })

    await setDoc(doc(db, "attendance", "att-s1"), { studentId: UID.student1, classId: "classA", date: TODAY, status: "Absent" })
    await setDoc(doc(db, "attendance", "att-s2"), { studentId: UID.student2, classId: "classB", date: TODAY, status: "Present" })
    // Legacy record written by markAttendanceForStudent (no classId).
    await setDoc(doc(db, "attendance", "att-legacy"), { studentId: UID.student1, date: "2026-11-19", status: "Present" })
  })
}
