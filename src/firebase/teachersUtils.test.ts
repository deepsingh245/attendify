import { beforeEach, describe, expect, it, vi } from "vitest"

const DOC_ID = "__doc_id__"

type FakeQuery = { collection: string; filters: { field: string; op: string; value: unknown }[] }

const getDocs = vi.fn()
const getDocument = vi.fn()
const buildQuery = vi.fn(
  (collection: string, filters: FakeQuery["filters"]): FakeQuery => ({ collection, filters })
)

vi.mock("firebase/firestore", () => ({
  documentId: () => DOC_ID,
  getDocs: (...args: unknown[]) => getDocs(...args),
}))

vi.mock("./firebaseUtils", () => ({
  buildQuery: (...args: [string, FakeQuery["filters"]]) => buildQuery(...args),
  getDocument: (...args: unknown[]) => getDocument(...args),
  getCollection: vi.fn(),
  updateDocument: vi.fn(),
  setDocument: vi.fn(),
  createAuthUser: vi.fn(),
}))

import {
  chunk,
  getClassById,
  getClassesByIds,
  getTeacherClasses,
  getTeacherData,
  getTeacherStudents,
} from "./teachersUtils"

const snap = (docs: { id: string; data: Record<string, unknown> }[]) => ({
  docs: docs.map((d) => ({ id: d.id, data: () => d.data })),
})

// getDocs answers each query with docs whose id is in the 'in' filter value.
function serveFrom(store: Record<string, { id: string; data: Record<string, unknown> }[]>) {
  getDocs.mockImplementation(async (q: FakeQuery) => {
    const [filter] = q.filters
    const values = (Array.isArray(filter.value) ? filter.value : [filter.value]) as string[]
    const rows = store[q.collection] ?? []
    return snap(
      rows.filter((r) =>
        filter.field === DOC_ID ? values.includes(r.id) : values.includes(r.data[filter.field] as string)
      )
    )
  })
}

describe("chunk", () => {
  it("splits into Firestore-sized 'in' batches of 30", () => {
    const ids = Array.from({ length: 65 }, (_, i) => `c${i}`)
    expect(chunk(ids).map((c) => c.length)).toEqual([30, 30, 5])
    expect(chunk([])).toEqual([])
  })
})

describe("class getters", () => {
  beforeEach(() => {
    getDocs.mockReset()
    getDocument.mockReset()
    buildQuery.mockClear()
  })

  it("getClassesByIds queries by document id and attaches the doc id", async () => {
    serveFrom({
      classes: [
        { id: "c1", data: { className: "A", teacherId: "t1", students: [] } },
        // A stale stored `id` must not override the real doc id.
        { id: "c2", data: { id: "stale", className: "B", teacherId: "t1", students: [] } },
      ],
    })

    const classes = await getClassesByIds(["c1", "c2"])

    expect(buildQuery).toHaveBeenCalledWith("classes", [{ field: DOC_ID, op: "in", value: ["c1", "c2"] }])
    expect(classes.map((c) => c.id)).toEqual(["c1", "c2"])
    expect(classes[0]).toMatchObject({ id: "c1", className: "A" })
  })

  it("getClassesByIds chunks more than 30 ids and dedupes / drops empty ids", async () => {
    const ids = Array.from({ length: 31 }, (_, i) => `c${i}`)
    serveFrom({ classes: ids.map((id) => ({ id, data: { className: id } })) })

    const classes = await getClassesByIds([...ids, "c0", "", undefined as unknown as string])

    expect(getDocs).toHaveBeenCalledTimes(2)
    const sizes = buildQuery.mock.calls.map(([, filters]) => (filters[0].value as string[]).length)
    expect(sizes).toEqual([30, 1])
    expect(classes).toHaveLength(31)
  })

  it("getClassesByIds does not query when there are no ids", async () => {
    expect(await getClassesByIds([])).toEqual([])
    expect(getDocs).not.toHaveBeenCalled()
  })

  it("getTeacherClasses queries classes by teacherId (the source of truth) and attaches doc ids", async () => {
    serveFrom({
      classes: [
        { id: "c9", data: { className: "Nine", teacherId: "t1" } },
        { id: "c8", data: { className: "Eight", teacherId: "t2" } },
      ],
    })

    const classes = await getTeacherClasses("t1")

    expect(buildQuery).toHaveBeenCalledWith("classes", [{ field: "teacherId", op: "==", value: "t1" }])
    expect(classes).toEqual([{ id: "c9", className: "Nine", teacherId: "t1" }])
  })

  it("getTeacherClasses does not query without a teacher id", async () => {
    expect(await getTeacherClasses("")).toEqual([])
    expect(getDocs).not.toHaveBeenCalled()
  })

  it("getTeacherClasses returns [] instead of throwing on a query error", async () => {
    getDocs.mockRejectedValue(new Error("boom"))
    vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(
      getTeacherClasses("t1")
    ).resolves.toEqual([])
  })

  it("getClassById returns the doc id, and null for a missing doc", async () => {
    getDocument.mockResolvedValueOnce({ id: "c1", exists: () => true, data: () => ({ className: "A" }) })
    expect(await getClassById("c1")).toEqual({ id: "c1", className: "A" })

    getDocument.mockResolvedValueOnce({ id: "nope", exists: () => false, data: () => undefined })
    expect(await getClassById("nope")).toBeNull()
  })
})

describe("getTeacherStudents", () => {
  beforeEach(() => {
    getDocs.mockReset()
    getDocument.mockReset()
    buildQuery.mockClear()
  })

  it("reads only students whose classId is one of the teacher's classes", async () => {
    serveFrom({
      students: [
        { id: "s1", data: { userName: "One", classId: "c1" } },
        { id: "s2", data: { userName: "Two", classId: "c2" } },
        { id: "s3", data: { userName: "Other", classId: "c3" } },
      ],
    })

    const students = await getTeacherStudents([{ id: "c1" }, { id: "c2" }])

    expect(buildQuery).toHaveBeenCalledWith("students", [{ field: "classId", op: "in", value: ["c1", "c2"] }])
    expect(students.map((s) => s.id).sort()).toEqual(["s1", "s2"])
  })

  it("returns [] without querying when the teacher has no classes", async () => {
    expect(await getTeacherStudents([])).toEqual([])
    expect(getDocs).not.toHaveBeenCalled()
  })

  it("chunks class ids beyond 30", async () => {
    const classes = Array.from({ length: 45 }, (_, i) => ({ id: `c${i}` }))
    serveFrom({ students: [{ id: "s1", data: { classId: "c40" } }] })

    const students = await getTeacherStudents(classes)

    expect(getDocs).toHaveBeenCalledTimes(2)
    expect(students).toEqual([{ id: "s1", classId: "c40" }])
  })

  it("getTeacherData uses class.teacherId even when teacher.classes[] is stale", async () => {
    getDocument.mockResolvedValueOnce({
      id: "t1",
      exists: () => true,
      // Stale legacy array: lists nothing, although class c1 is assigned to t1.
      data: () => ({ id: "t1", role: "teacher", classes: [] }),
    })
    serveFrom({
      classes: [{ id: "c1", data: { className: "A", teacherId: "t1" } }],
      students: [{ id: "s1", data: { classId: "c1" } }],
    })

    const data = await getTeacherData("t1")

    expect(data.teacher?.id).toBe("t1")
    expect(data.classes).toEqual([{ id: "c1", className: "A", teacherId: "t1" }])
    expect(data.students).toEqual([{ id: "s1", classId: "c1" }])
  })

  it("getTeacherData returns an empty result for an unknown teacher", async () => {
    getDocument.mockResolvedValueOnce({ id: "x", exists: () => false, data: () => undefined })

    expect(await getTeacherData("x")).toEqual({ teacher: null, classes: [], students: [] })
    expect(getDocs).not.toHaveBeenCalled()
  })
})
