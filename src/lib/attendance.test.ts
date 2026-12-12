import { describe, expect, it } from "vitest"
import { attendanceRate, averageRate, formatRate } from "./attendance"

const r = (status: "Present" | "Absent" | "Leave" | "Late") => ({ status })

describe("attendanceRate", () => {
  it("counts Present and Late as attended", () => {
    expect(attendanceRate([r("Present"), r("Late"), r("Absent"), r("Leave")])).toBe(50)
  })

  it("rounds to a whole percentage", () => {
    expect(attendanceRate([r("Present"), r("Absent"), r("Absent")])).toBe(33)
  })

  it("returns null (no data) instead of 0% or 100% for an empty list", () => {
    expect(attendanceRate([])).toBeNull()
  })
})

describe("averageRate", () => {
  it("averages only groups that have data", () => {
    expect(averageRate([100, null, 50])).toBe(75)
  })

  it("returns null when no group has data", () => {
    expect(averageRate([null, null])).toBeNull()
    expect(averageRate([])).toBeNull()
  })
})

describe("formatRate", () => {
  it("formats a rate or shows a dash for no data", () => {
    expect(formatRate(87)).toBe("87%")
    expect(formatRate(0)).toBe("0%")
    expect(formatRate(null)).toBe("—")
  })
})
