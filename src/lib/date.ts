// Attendance dates are stored as local calendar days in "YYYY-MM-DD" form.
// Never derive them with toISOString() (UTC) or parse them with new Date("YYYY-MM-DD") (also UTC).

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (n: number) => String(n).padStart(2, "0")

/** Local calendar day of `date` as "YYYY-MM-DD". */
export function toDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Parses "YYYY-MM-DD" as local midnight. Falls back to Date parsing for other inputs. */
export function parseDateKey(value: string | number | Date): Date {
  if (value instanceof Date) return new Date(value.getTime())
  if (typeof value === "string") {
    const m = DATE_KEY_RE.exec(value)
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  }
  return new Date(value)
}

/** Normalises any accepted date input to a local "YYYY-MM-DD" key. */
export function normalizeDateKey(value: string | number | Date): string {
  if (typeof value === "string" && DATE_KEY_RE.test(value)) return value
  return toDateKey(parseDateKey(value))
}
