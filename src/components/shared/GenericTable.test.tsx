import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import GenericTable, { Column } from "./GenericTable"

type Row = { id: string; name: string }

const rows: Row[] = Array.from({ length: 15 }, (_, i) => ({ id: `s${i + 1}`, name: `Student ${i + 1}` }))
const columns: Column<Row>[] = [{ key: "name", header: "Name" }]

describe("GenericTable", () => {
  it("renders every row when pagination is disabled", () => {
    render(<GenericTable columns={columns} data={rows} showPagination={false} />)

    expect(screen.getAllByText(/^Student \d+$/)).toHaveLength(15)
    expect(screen.getByText("Student 15")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument()
  })

  it("renders only one page when pagination is enabled", () => {
    render(<GenericTable columns={columns} data={rows} pageSize={10} />)

    expect(screen.getAllByText(/^Student \d+$/)).toHaveLength(10)
    expect(screen.queryByText("Student 11")).not.toBeInTheDocument()
    expect(screen.getByText("Showing 1 to 10 of 15")).toBeInTheDocument()
  })

  it("says 'No results' instead of 'Showing 1 to 0 of 0' when empty", () => {
    render(<GenericTable columns={columns} data={[]} pageSize={10} />)

    expect(screen.getByText("No results")).toBeInTheDocument()
    expect(screen.queryByText(/Showing 1 to 0/)).not.toBeInTheDocument()
  })
})
