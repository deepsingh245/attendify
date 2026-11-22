import type { AttendanceRecord } from "@/firebase/interfaces/user.interface"

/** Statuses that count as attending. Late students were present. */
const ATTENDED: ReadonlySet<AttendanceRecord["status"]> = new Set(["Present", "Late"])

/**
 * Percentage (0–100, rounded) of records where the student attended, or `null` when
 * there are no records. Callers show `null` as "no data" instead of inventing 0% or 100%.
 */
export function attendanceRate(records: Pick<AttendanceRecord, "status">[]): number | null {
  if (records.length === 0) return null
  const attended = records.filter((r) => ATTENDED.has(r.status)).length
  return Math.round((attended / records.length) * 100)
}

/**
 * Mean of per-group rates, ignoring groups without records (e.g. per-class averages for
 * a teacher). `null` when no group has data.
 */
export function averageRate(rates: (number | null)[]): number | null {
  const known = rates.filter((r): r is number => r !== null)
  if (known.length === 0) return null
  return Math.round(known.reduce((sum, r) => sum + r, 0) / known.length)
}

/** Display helper: "87%" or "—" when there is no data. */
export const formatRate = (rate: number | null): string => (rate === null ? "—" : `${rate}%`)
