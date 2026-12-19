import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { EmptyState } from './empty-state'

export interface Column<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  sortValue?: (row: T) => string | number
  align?: 'left' | 'right' | 'center'
  className?: string
  headerClassName?: string
}

export interface DataTableProps<T> {
  data: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  loading?: boolean
  pageSize?: number
  emptyState?: ReactNode
  onRowClick?: (row: T) => void
  initialSort?: { id: string; dir: 'asc' | 'desc' }
  ariaLabel?: string
  minWidthClass?: string
  className?: string
  countLabel?: string
}

/**
 * Sortable, paginated table with loading skeletons and an empty state.
 * The table scrolls inside its glass card on small screens, so the page never overflows.
 */
export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  pageSize = 8,
  emptyState,
  onRowClick,
  initialSort,
  ariaLabel,
  minWidthClass = 'min-w-[720px]',
  className,
  countLabel = 'rows',
}: DataTableProps<T>) {
  const [sortState, setSortState] = useState<{ id: string; dir: 'asc' | 'desc' } | null>(
    initialSort ?? null,
  )
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    if (!sortState) return data
    const column = columns.find((entry) => entry.id === sortState.id)
    if (!column?.sortValue) return data
    const getValue = column.sortValue
    const copy = [...data]
    copy.sort((a, b) => {
      const left = getValue(a)
      const right = getValue(b)
      const result =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right), undefined, { numeric: true })
      return sortState.dir === 'asc' ? result : -result
    })
    return copy
  }, [columns, data, sortState])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const pageRows = sorted.slice(currentPage * pageSize, currentPage * pageSize + pageSize)
  const from = sorted.length === 0 ? 0 : currentPage * pageSize + 1
  const to = Math.min(sorted.length, (currentPage + 1) * pageSize)

  const toggleSort = (column: Column<T>) => {
    if (!column.sortValue) return
    setPage(0)
    setSortState((previous) => {
      if (!previous || previous.id !== column.id) return { id: column.id, dir: 'asc' }
      return { id: column.id, dir: previous.dir === 'asc' ? 'desc' : 'asc' }
    })
  }

  return (
    <div className={cn('surface overflow-hidden rounded-2xl', className)}>
      <div className="scrollbar-slim overflow-x-auto">
        <table className={cn('w-full border-collapse text-sm', minWidthClass)} aria-label={ariaLabel}>
          <thead>
            <tr className="border-b border-border/70 bg-muted/35">
              {columns.map((column) => {
                const active = sortState?.id === column.id
                const align = column.align ?? 'left'
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={
                      active ? (sortState?.dir === 'asc' ? 'ascending' : 'descending') : 'none'
                    }
                    className={cn(
                      'whitespace-nowrap px-4 py-2.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.07em] text-muted-foreground',
                      align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left',
                      column.headerClassName,
                    )}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          align === 'right' && 'flex-row-reverse',
                        )}
                      >
                        {column.header}
                        {active ? (
                          sortState?.dir === 'asc' ? (
                            <ArrowUp className="size-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="size-3.5" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-50" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: Math.min(pageSize, 5) }).map((_, rowIndex) => (
                <tr key={`skeleton-${rowIndex}`} className="border-b border-border/50 last:border-0">
                  {columns.map((column) => (
                    <td key={column.id} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-full max-w-[140px]" />
                    </td>
                  ))}
                </tr>
              ))}

            {!loading && pageRows.length === 0 && (
              <tr>
                <td colSpan={columns.length}>
                  {emptyState ?? (
                    <EmptyState title="No results" description="Try a different search or filter." />
                  )}
                </td>
              </tr>
            )}

            {!loading &&
              pageRows.map((row) => (
                <tr
                  key={rowKey(row)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (
                            event.target === event.currentTarget &&
                            (event.key === 'Enter' || event.key === ' ')
                          ) {
                            event.preventDefault()
                            onRowClick(row)
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    'border-b border-border/50 transition-colors last:border-0',
                    onRowClick &&
                      'cursor-pointer hover:bg-muted/55 focus-visible:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  )}
                >
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={cn(
                        'px-4 py-3 align-middle',
                        column.align === 'right'
                          ? 'text-right'
                          : column.align === 'center'
                            ? 'text-center'
                            : 'text-left',
                        column.className,
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {!loading && (
        <div className="flex flex-col gap-3 border-t border-border/70 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground" data-testid="table-summary">
            {sorted.length === 0
              ? `0 ${countLabel}`
              : `Showing ${from}–${to} of ${sorted.length} ${countLabel}`}
          </p>
          {pageCount > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Previous page"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft />
              </Button>
              <span className="text-xs font-medium tabular-nums text-muted-foreground">
                Page {currentPage + 1} of {pageCount}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Next page"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
