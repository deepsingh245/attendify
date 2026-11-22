import { afterEach, describe, expect, it, vi } from "vitest"
import { confirmDiscardUnsaved, hasUnsavedChanges, setUnsavedChanges } from "./unsavedChanges"

afterEach(() => setUnsavedChanges(false))

describe("unsaved-changes guard", () => {
  it("allows the action without asking when nothing is unsaved", () => {
    const confirm = vi.spyOn(window, "confirm")
    expect(confirmDiscardUnsaved()).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
  })

  it("asks first when there are unsaved changes, and respects the answer", () => {
    setUnsavedChanges(true)
    expect(hasUnsavedChanges()).toBe(true)

    vi.spyOn(window, "confirm").mockReturnValueOnce(false)
    expect(confirmDiscardUnsaved()).toBe(false)

    vi.spyOn(window, "confirm").mockReturnValueOnce(true)
    expect(confirmDiscardUnsaved()).toBe(true)
  })
})
