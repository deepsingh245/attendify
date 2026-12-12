import { afterEach, describe, expect, it, vi } from "vitest"
import { normalizeDateKey, parseDateKey, toDateKey } from "./date"

afterEach(() => {
  vi.useRealTimers()
})

describe("toDateKey", () => {
  it("uses the local calendar day, not UTC", () => {
    // 00:30 local on 22 Nov — in any timezone east of UTC this is still 21 Nov in UTC.
    const lateNight = new Date(2026, 10, 22, 0, 30)
    expect(toDateKey(lateNight)).toBe("2026-11-22")
  })

  it("defaults to today", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 5, 23, 59))
    expect(toDateKey()).toBe("2026-01-05")
  })

  it("zero-pads month and day", () => {
    expect(toDateKey(new Date(2026, 2, 7))).toBe("2026-03-07")
  })
})

describe("parseDateKey", () => {
  it("parses YYYY-MM-DD as local midnight so month/day/weekday are stable", () => {
    const d = parseDateKey("2026-03-01")
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(2)
    expect(d.getDate()).toBe(1)
    expect(d.getHours()).toBe(0)
    expect(d.getDay()).toBe(0) // 1 Mar 2026 is a Sunday
  })

  it("passes other inputs through Date parsing", () => {
    const ms = new Date(2026, 4, 10, 12).getTime()
    expect(parseDateKey(ms).getTime()).toBe(ms)
    expect(parseDateKey(new Date(ms)).getTime()).toBe(ms)
  })
})

describe("normalizeDateKey", () => {
  it("keeps valid keys unchanged and normalises timestamps to the local day", () => {
    expect(normalizeDateKey("2026-11-22")).toBe("2026-11-22")
    expect(normalizeDateKey(new Date(2026, 10, 22, 0, 30).getTime())).toBe("2026-11-22")
  })

  it("round-trips with parseDateKey", () => {
    expect(toDateKey(parseDateKey("2024-02-29"))).toBe("2024-02-29")
  })
})
