import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import AddUserModal, { type Field } from "./addUserModal"

// Fields are rebuilt inline on every render, exactly like the real callers do.
function Parent({ onSubmit }: { onSubmit: (values: Record<string, string>) => Promise<boolean | void> }) {
  const [renders, setRenders] = useState(0)
  const fields: Field[] = [
    { name: "name", label: "Name", required: true },
    { name: "email", label: "Email", type: "email", required: true },
  ]
  return (
    <div>
      <button type="button" onClick={() => setRenders((n) => n + 1)}>
        rerender parent ({renders})
      </button>
      <AddUserModal
        title="Add Teacher"
        fields={fields}
        initialValues={{}}
        onSubmit={onSubmit}
        trigger={<button type="button">Open form</button>}
      />
    </div>
  )
}

function openAndFill() {
  fireEvent.click(screen.getByRole("button", { name: "Open form" }))
  expect(screen.getByRole("dialog")).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Jane Doe" } })
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "jane@example.com" } })
}

// Radix dialog renders can be slow on a cold, busy jsdom worker; allow headroom over the 5s default.
describe("AddUserModal", { timeout: 20000 }, () => {
  it("keeps typed values when the parent re-renders", () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<Parent onSubmit={onSubmit} />)
    openAndFill()

    // Force the parent to re-render (new `fields` / `initialValues` identities).
    fireEvent.click(screen.getByText(/rerender parent/i))
    expect(screen.getByText("rerender parent (1)")).toBeInTheDocument()

    expect(screen.getByLabelText("Name")).toHaveValue("Jane Doe")
    expect(screen.getByLabelText("Email")).toHaveValue("jane@example.com")
  })

  it("closes after a successful submit in uncontrolled mode", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<Parent onSubmit={onSubmit} />)
    openAndFill()

    fireEvent.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({ name: "Jane Doe", email: "jane@example.com" })
  })

  it("stays open with the values and shows the error when submit fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Email already in use"))
    render(<Parent onSubmit={onSubmit} />)
    openAndFill()

    fireEvent.click(screen.getByRole("button", { name: "Save" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Email already in use")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(screen.getByLabelText("Name")).toHaveValue("Jane Doe")
  })

  it("stays open when onSubmit resolves to false", async () => {
    const onSubmit = vi.fn().mockResolvedValue(false)
    render(<Parent onSubmit={onSubmit} />)
    openAndFill()

    fireEvent.click(screen.getByRole("button", { name: "Save" }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(screen.getByLabelText("Email")).toHaveValue("jane@example.com")
  })

  it("starts with a fresh form when reopened after closing", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<Parent onSubmit={onSubmit} />)
    openAndFill()
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole("button", { name: "Open form" }))
    expect(screen.getByLabelText("Name")).toHaveValue("")
  })
})
