import { Collections } from "@/constants/constants";
import { normalizeDateKey } from "@/lib/date";
import { batchWrite, buildQuery, getCurrentUserId } from "./firebaseUtils";
import { AttendanceRecord } from "./interfaces/user.interface";
import { getDocs, serverTimestamp } from "firebase/firestore";

type AttendanceStatus = AttendanceRecord["status"];
type DateInput = string | number | Date;

const VALID_STATUSES: readonly AttendanceStatus[] = ["Present", "Absent", "Leave", "Late"];
// Firestore rejects batches with more than 500 writes.
const MAX_BATCH_OPS = 500;

// Get all attendance records (no filters)
export const getAllAttendance = async () => {
  const attendanceQuery = buildQuery(Collections.ATTENDANCE, []);
  const snapshot = await getDocs(attendanceQuery);
  return snapshot.docs.map((d) => d.data()) as AttendanceRecord[];
};

// Firestore caps 'in' filters at 30 values per query.
const IN_LIMIT = 30;

/**
 * Attendance for the given classes only (detail pages), instead of the whole collection.
 * Chunks the class ids to respect Firestore's 'in' limit; no query for an empty list.
 */
export const getAttendanceForClasses = async (classIds: string[]): Promise<AttendanceRecord[]> => {
  const ids = [...new Set(classIds.filter((id) => typeof id === "string" && id.length > 0))];
  if (ids.length === 0) return [];
  const queries: Promise<AttendanceRecord[]>[] = [];
  for (let i = 0; i < ids.length; i += IN_LIMIT) {
    const q = buildQuery(Collections.ATTENDANCE, [{ field: "classId", op: "in", value: ids.slice(i, i + IN_LIMIT) }]);
    queries.push(getDocs(q).then((snap) => snap.docs.map((d) => d.data() as AttendanceRecord)));
  }
  return (await Promise.all(queries)).flat();
};

// Get attendance for a specific student
export const getAllAttendanceForStudent = async (studentId: string) => {
  const attendanceData = buildQuery(Collections.ATTENDANCE, [
    { field: 'studentId', op: '==', value: studentId }
  ]);
  return (await getDocs(attendanceData)).docs.map(doc => doc.data()) as AttendanceRecord[]; // Default to empty array if no attendance records exist
};

// Get attendance for all students in a class on a specific (local) day
export const getAttendanceForClassOnDate = async (classId: string, date: DateInput) => {
  const attendanceRecords = buildQuery(Collections.ATTENDANCE, [
    { field: "classId", op: "==", value: classId },
    { field: "date", op: "==", value: normalizeDateKey(date) },
  ]);

  const snapshot = await getDocs(attendanceRecords);
  return snapshot.docs.map((doc) => doc.data()) as AttendanceRecord[];
};

// Get a student's attendance records for a specific (local) day, across all classes
export const getAttendanceForStudentOnDate = async (studentId: string, date: DateInput) => {
  const attendanceRecords = buildQuery(Collections.ATTENDANCE, [
    { field: 'studentId', op: '==', value: studentId },
    { field: 'date', op: '==', value: normalizeDateKey(date) },
  ]);
  return getDocs(attendanceRecords);
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

// Validates a record and returns it in the stored shape { studentId, classId, date, status }.
const toStoredRecord = (record: AttendanceRecord): AttendanceRecord => {
  const { studentId, classId, date, status } = record ?? ({} as AttendanceRecord);
  if (!isNonEmptyString(studentId)) throw new Error("Attendance record is missing studentId.");
  if (!isNonEmptyString(classId)) throw new Error(`Attendance record for student ${studentId} is missing classId.`);
  if (!VALID_STATUSES.includes(status)) throw new Error(`Invalid attendance status "${String(status)}" for student ${studentId}.`);

  const dateKey = date ? normalizeDateKey(date) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) throw new Error(`Invalid attendance date "${String(date)}" for student ${studentId}.`);

  return { studentId, classId, date: dateKey, status };
};

// Mark attendance for one student in one class on a specific (local) day
export const markAttendanceForStudent = async (
  studentId: string,
  classId: string,
  date: DateInput,
  status: AttendanceStatus,
) => {
  await markAttendanceForMultipleStudents([{ studentId, classId, date: normalizeDateKey(date), status }]);
};

/**
 * Upserts attendance records. A record is identified by studentId + classId + date,
 * so marking one class never touches the same student's record for another class.
 * Reads once per (classId, date) group, then commits all creates/updates in one batch.
 */
export const markAttendanceForMultipleStudents = async (
  attendanceList: AttendanceRecord[]
) => {
  if (!Array.isArray(attendanceList)) throw new Error("Attendance list must be an array.");

  // Validate and de-duplicate up front (last entry for a student/class/day wins).
  const records = new Map<string, AttendanceRecord>();
  for (const raw of attendanceList) {
    const record = toStoredRecord(raw);
    records.set(`${record.classId}|${record.date}|${record.studentId}`, record);
  }
  if (records.size === 0) return;

  try {
    const groups = new Map<string, { classId: string; date: string; records: AttendanceRecord[] }>();
    for (const record of records.values()) {
      const groupKey = `${record.classId}|${record.date}`;
      const group = groups.get(groupKey) ?? { classId: record.classId, date: record.date, records: [] };
      group.records.push(record);
      groups.set(groupKey, group);
    }

    const operations: {
      id?: string;
      data: Partial<AttendanceRecord>;
      type: "set" | "update";
    }[] = [];

    const groupResults = await Promise.all(
      Array.from(groups.values()).map(async (group) => {
        const snapshot = await getDocs(
          buildQuery(Collections.ATTENDANCE, [
            { field: "classId", op: "==", value: group.classId },
            { field: "date", op: "==", value: group.date },
          ])
        );
        return { group, docs: snapshot.docs };
      })
    );

    // Audit fields: who set the status and when (the rules require markedBy == auth uid).
    const markedBy = getCurrentUserId();
    const audit = markedBy ? { markedBy, markedAt: serverTimestamp() } : {};

    for (const { group, docs } of groupResults) {
      const existingByStudent = new Map<string, { id: string; status?: AttendanceStatus }>();
      for (const d of docs) {
        const data = d.data() as Partial<AttendanceRecord>;
        if (data.studentId && !existingByStudent.has(data.studentId)) {
          existingByStudent.set(data.studentId, { id: d.id, status: data.status });
        }
      }

      for (const record of group.records) {
        const existing = existingByStudent.get(record.studentId);
        if (!existing) {
          operations.push({ data: { ...record, ...audit }, type: "set" });
        } else if (existing.status !== record.status) {
          operations.push({ id: existing.id, data: { status: record.status, ...audit }, type: "update" });
        }
      }
    }

    for (let i = 0; i < operations.length; i += MAX_BATCH_OPS) {
      await batchWrite(Collections.ATTENDANCE, operations.slice(i, i + MAX_BATCH_OPS));
    }
  } catch (error) {
    console.error("Error marking attendance for multiple students:", error);
    throw new Error("Failed to mark attendance for multiple students.");
  }
};
