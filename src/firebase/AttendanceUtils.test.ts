import { beforeEach, describe, expect, it, vi } from "vitest"

type Filter = { field: string; op: string; value: unknown }
type StoredDoc = { id: string; data: Record<string, unknown> }

const batchWrite = vi.fn()
const getDocs = vi.fn()
let store: StoredDoc[] = []
let currentUid: string | null = null

vi.mock("./firebaseUtils", () => ({
  buildQuery: (collection: string, filters: Filter[] = []) => ({ collection, filters }),
  batchWrite: (...args: unknown[]) => batchWrite(...args),
  getCurrentUserId: () => currentUid,
}))

vi.mock("firebase/firestore", () => ({
  getDocs: (...args: unknown[]) => getDocs(...args),
  serverTimestamp: () => "SERVER_TS",
}))

import {
  getAttendanceForClasses,
  getAttendanceForClassOnDate,
  markAttendanceForMultipleStudents,
  markAttendanceForStudent,
} from "./AttendanceUtils"
import { AttendanceRecord } from "./interfaces/user.interface"

// Fake Firestore: applies equality filters to the in-memory store.
const runQuery = ({ filters }: { filters: Filter[] }) => {
  const docs = store
    .filter((d) =>
      filters.every((f) =>
        f.op === "in" ? (f.value as unknown[]).includes(d.data[f.field]) : f.op === "==" && d.data[f.field] === f.value
      )
    )
    .map((d) => ({ id: d.id, data: () => d.data }))
  return Promise.resolve({ docs })
}

const ops = () => batchWrite.mock.calls.flatMap(([, operations]) => operations)

describe("markAttendanceForMultipleStudents", () => {
  beforeEach(() => {
    store = []
    currentUid = null
    batchWrite.mockReset().mockResolvedValue(undefined)
    getDocs.mockReset().mockImplementation(runQuery)
  })

  it("matches existing records on classId, so another class's record is not updated", async () => {
    store = [
      { id: "doc-A", data: { studentId: "s1", classId: "classA", date: "2026-11-22", status: "Present" } },
    ]

    await markAttendanceForMultipleStudents([
      { studentId: "s1", classId: "classB", date: "2026-11-22", status: "Absent" },
    ])

    expect(batchWrite).toHaveBeenCalledTimes(1)
    expect(ops()).toEqual([
      { data: { studentId: "s1", classId: "classB", date: "2026-11-22", status: "Absent" }, type: "set" },
    ])
    expect(ops().some((op: { id?: string }) => op.id === "doc-A")).toBe(false)
  })

  it("updates the record for the same class/date when the status changes", async () => {
    store = [
      { id: "doc-B", data: { studentId: "s1", classId: "classB", date: "2026-11-22", status: "Present" } },
    ]

    await markAttendanceForMultipleStudents([
      { studentId: "s1", classId: "classB", date: "2026-11-22", status: "Leave" },
    ])

    expect(ops()).toEqual([{ id: "doc-B", data: { status: "Leave" }, type: "update" }])
  })

  it("stamps markedBy (signed-in uid) and markedAt (server time) on creates and updates", async () => {
    currentUid = "teacher-uid"
    store = [
      { id: "doc-B", data: { studentId: "s1", classId: "classB", date: "2026-11-22", status: "Present" } },
    ]

    await markAttendanceForMultipleStudents([
      { studentId: "s1", classId: "classB", date: "2026-11-22", status: "Absent" },
      { studentId: "s2", classId: "classB", date: "2026-11-22", status: "Present" },
    ])

    expect(ops()).toEqual([
      { id: "doc-B", data: { status: "Absent", markedBy: "teacher-uid", markedAt: "SERVER_TS" }, type: "update" },
      {
        data: { studentId: "s2", classId: "classB", date: "2026-11-22", status: "Present", markedBy: "teacher-uid", markedAt: "SERVER_TS" },
        type: "set",
      },
    ])
  })

  it("stores new records with a normalised local date key and exactly the record fields", async () => {
    const localEvening = new Date(2026, 10, 22, 23, 30) // 22 Nov local, may already be 23 Nov in UTC

    await markAttendanceForMultipleStudents([
      { studentId: "s1", classId: "c1", date: localEvening as unknown as string, status: "Present" },
    ])

    const [op] = ops()
    expect(op.type).toBe("set")
    expect(op.data).toEqual({ studentId: "s1", classId: "c1", date: "2026-11-22", status: "Present" })
    expect(Object.keys(op.data).sort()).toEqual(["classId", "date", "status", "studentId"])
  })

  it("does one read per (classId, date) group and a single batchWrite of sets and updates", async () => {
    store = [
      { id: "d1", data: { studentId: "s1", classId: "c1", date: "2026-11-22", status: "Absent" } },
      { id: "d2", data: { studentId: "s2", classId: "c1", date: "2026-11-22", status: "Present" } },
    ]

    await markAttendanceForMultipleStudents([
      { studentId: "s1", classId: "c1", date: "2026-11-22", status: "Present" }, // changed -> update
      { studentId: "s2", classId: "c1", date: "2026-11-22", status: "Present" }, // unchanged -> skipped
      { studentId: "s3", classId: "c1", date: "2026-11-22", status: "Leave" }, // new -> set
      { studentId: "s4", classId: "c1", date: "2026-11-22", status: "Absent" }, // new -> set
    ])

    expect(getDocs).toHaveBeenCalledTimes(1)
    expect(getDocs.mock.calls[0][0].filters).toEqual([
      { field: "classId", op: "==", value: "c1" },
      { field: "date", op: "==", value: "2026-11-22" },
    ])
    expect(batchWrite).toHaveBeenCalledTimes(1)
    expect(batchWrite.mock.calls[0][0]).toBe("attendance")
    expect(ops()).toEqual([
      { id: "d1", data: { status: "Present" }, type: "update" },
      { data: { studentId: "s3", classId: "c1", date: "2026-11-22", status: "Leave" }, type: "set" },
      { data: { studentId: "s4", classId: "c1", date: "2026-11-22", status: "Absent" }, type: "set" },
    ])
  })

  it("queries each (classId, date) group once", async () => {
    await markAttendanceForMultipleStudents([
      { studentId: "s1", classId: "c1", date: "2026-11-22", status: "Present" },
      { studentId: "s2", classId: "c1", date: "2026-11-22", status: "Present" },
      { studentId: "s1", classId: "c2", date: "2026-11-22", status: "Present" },
    ])

    expect(getDocs).toHaveBeenCalledTimes(2)
    expect(batchWrite).toHaveBeenCalledTimes(1)
    expect(ops()).toHaveLength(3)
  })

  it("does nothing for an empty list", async () => {
    await markAttendanceForMultipleStudents([])
    expect(getDocs).not.toHaveBeenCalled()
    expect(batchWrite).not.toHaveBeenCalled()
  })

  it.each([
    ["missing studentId", { studentId: "", classId: "c1", date: "2026-11-22", status: "Present" }],
    ["missing classId", { studentId: "s1", classId: "", date: "2026-11-22", status: "Present" }],
    ["invalid status", { studentId: "s1", classId: "c1", date: "2026-11-22", status: "Maybe" }],
    ["invalid date", { studentId: "s1", classId: "c1", date: "not-a-date", status: "Present" }],
    ["missing date", { studentId: "s1", classId: "c1", date: "", status: "Present" }],
  ])("rejects bad input (%s) without touching Firestore", async (_label, record) => {
    await expect(markAttendanceForMultipleStudents([record as AttendanceRecord])).rejects.toThrow()
    expect(getDocs).not.toHaveBeenCalled()
    expect(batchWrite).not.toHaveBeenCalled()
  })

  it("surfaces Firestore failures as a rejected promise", async () => {
    batchWrite.mockRejectedValue(new Error("offline"))
    await expect(
      markAttendanceForMultipleStudents([{ studentId: "s1", classId: "c1", date: "2026-11-22", status: "Present" }])
    ).rejects.toThrow("Failed to mark attendance")
  })

  it("markAttendanceForStudent upserts by student, class and date", async () => {
    store = [
      { id: "other-class", data: { studentId: "s1", classId: "c9", date: "2026-11-22", status: "Present" } },
    ]
    await markAttendanceForStudent("s1", "c1", "2026-11-22", "Absent")
    expect(ops()).toEqual([
      { data: { studentId: "s1", classId: "c1", date: "2026-11-22", status: "Absent" }, type: "set" },
    ])
  })
})

describe("getAttendanceForClassOnDate", () => {
  beforeEach(() => {
    getDocs.mockReset().mockImplementation(runQuery)
  })

  it("queries by the local date key for timestamps and passes date keys through unchanged", async () => {
    await getAttendanceForClassOnDate("c1", new Date(2026, 10, 22, 23, 59).getTime())
    await getAttendanceForClassOnDate("c1", "2026-11-01")

    expect(getDocs.mock.calls[0][0].filters[1]).toEqual({ field: "date", op: "==", value: "2026-11-22" })
    expect(getDocs.mock.calls[1][0].filters[1]).toEqual({ field: "date", op: "==", value: "2026-11-01" })
  })
})

describe("getAttendanceForClasses", () => {
  beforeEach(() => {
    getDocs.mockReset().mockImplementation(runQuery)
  })

  it("returns only the given classes' records, without reading the whole collection", async () => {
    store = [
      { id: "1", data: { studentId: "s1", classId: "classA", date: "2026-11-22", status: "Present" } },
      { id: "2", data: { studentId: "s2", classId: "classB", date: "2026-11-22", status: "Absent" } },
      { id: "3", data: { studentId: "s3", classId: "classC", date: "2026-11-22", status: "Late" } },
    ]

    const records = await getAttendanceForClasses(["classA", "classC", "classA", ""])

    expect(records.map((r) => r.classId).sort()).toEqual(["classA", "classC"])
    expect(getDocs).toHaveBeenCalledTimes(1)
    expect(getDocs.mock.calls[0][0].filters).toEqual([{ field: "classId", op: "in", value: ["classA", "classC"] }])
  })

  it("splits more than 30 class ids into several queries", async () => {
    store = []
    await getAttendanceForClasses(Array.from({ length: 31 }, (_, i) => `c${i}`))
    expect(getDocs.mock.calls.map(([q]) => (q.filters[0].value as string[]).length)).toEqual([30, 1])
  })

  it("does not query for an empty list", async () => {
    expect(await getAttendanceForClasses([])).toEqual([])
    expect(getDocs).not.toHaveBeenCalled()
  })
})
