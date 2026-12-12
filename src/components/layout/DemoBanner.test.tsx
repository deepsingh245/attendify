import { afterEach, describe, expect, it } from "vitest"
import { act, render, screen } from "@testing-library/react"
import DemoBanner from "./DemoBanner"
import { setDemoSession } from "@/lib/demo"

afterEach(() => setDemoSession(null))

describe("DemoBanner", () => {
  it("renders nothing for a normal session", () => {
    const { container } = render(<DemoBanner />)
    expect(container).toBeEmptyDOMElement()
  })

  it("explains the read-only demo, and the teacher's attendance exception", () => {
    render(<DemoBanner />)
    act(() => setDemoSession("admin"))
    expect(screen.getByRole("status")).toHaveTextContent("demo admin account. It's read-only.")

    act(() => setDemoSession("teacher"))
    expect(screen.getByRole("status")).toHaveTextContent(/except marking attendance/)

    act(() => setDemoSession(null))
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })
})
