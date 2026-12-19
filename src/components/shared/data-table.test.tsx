import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataTable, type Column } from './data-table'
import { EmptyState } from './empty-state'

interface Row {
  id: string
  name: string
  amount: number
}

const rows: Row[] = [
  { id: '1', name: 'Charlie', amount: 300 },
  { id: '2', name: 'Alice', amount: 100 },
  { id: '3', name: 'Bob', amount: 200 },
]

const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', sortValue: (row) => row.name, cell: (row) => row.name },
  {
    id: 'amount',
    header: 'Amount',
    align: 'right',
    sortValue: (row) => row.amount,
    cell: (row) => String(row.amount),
  },
]

describe('DataTable', () => {
  it('renders rows and sorts when a header is clicked', async () => {
    const user = userEvent.setup()
    render(<DataTable data={rows} columns={columns} rowKey={(row) => row.id} ariaLabel="Test table" />)

    const table = screen.getByRole('table', { name: 'Test table' })
    expect(within(table).getAllByRole('row')).toHaveLength(4)

    await user.click(screen.getByRole('button', { name: /name/i }))
    const bodyRows = within(table).getAllByRole('row').slice(1)
    expect(bodyRows.map((row) => row.textContent)).toEqual(['Alice100', 'Bob200', 'Charlie300'])

    await user.click(screen.getByRole('button', { name: /name/i }))
    const reversed = within(table).getAllByRole('row').slice(1)
    expect(reversed.map((row) => row.textContent)).toEqual(['Charlie300', 'Bob200', 'Alice100'])
  })

  it('paginates rows', async () => {
    const user = userEvent.setup()
    render(<DataTable data={rows} columns={columns} rowKey={(row) => row.id} pageSize={2} countLabel="rows" />)

    expect(screen.getByTestId('table-summary')).toHaveTextContent('Showing 1–2 of 3 rows')
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByTestId('table-summary')).toHaveTextContent('Showing 3–3 of 3 rows')
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  })

  it('shows the empty state and calls onRowClick', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    const { rerender } = render(
      <DataTable data={[]} columns={columns} rowKey={(row) => row.id} emptyState={<EmptyState title="Nothing here" description="No rows." />} />,
    )
    expect(screen.getByText('Nothing here')).toBeInTheDocument()

    rerender(<DataTable data={rows} columns={columns} rowKey={(row) => row.id} onRowClick={onRowClick} />)
    await user.click(screen.getByText('Bob'))
    expect(onRowClick).toHaveBeenCalledWith(rows[2])
  })

  it('shows skeleton rows while loading', () => {
    render(<DataTable data={[]} columns={columns} rowKey={(row) => row.id} loading pageSize={3} />)
    expect(screen.queryByTestId('table-summary')).not.toBeInTheDocument()
  })
})
