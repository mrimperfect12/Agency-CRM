import { useState, type DragEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { TONE_CHIP, TONE_DOT, type Tone } from '@/lib/status'

export interface KanbanColumn<T> {
  id: string
  title: string
  tone: Tone
  items: T[]
  meta?: ReactNode
}

export interface KanbanCardActions {
  moveTo: (columnId: string) => void
  columns: { id: string; title: string }[]
}

export interface KanbanBoardProps<T> {
  columns: KanbanColumn<T>[]
  rowKey: (item: T) => string
  renderCard: (item: T, actions: KanbanCardActions) => ReactNode
  onMove: (itemId: string, toColumnId: string) => void
  ariaLabel?: string
  emptyLabel?: string
}

/**
 * Horizontal kanban board. Cards can be dragged with a pointer, or moved
 * with the "Move to" menu for keyboard users (rendered by the page).
 */
export function KanbanBoard<T>({
  columns,
  rowKey,
  renderCard,
  onMove,
  ariaLabel = 'Kanban board',
  emptyLabel = 'No items',
}: KanbanBoardProps<T>) {
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null)

  const handleDrop = (event: DragEvent<HTMLDivElement>, columnId: string) => {
    event.preventDefault()
    setDragOverColumn(null)
    const itemId = event.dataTransfer.getData('text/plain')
    if (itemId) onMove(itemId, columnId)
  }

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className="scrollbar-slim flex gap-4 overflow-x-auto pb-3"
    >
      {columns.map((column) => (
        <div
          key={column.id}
          data-column-id={column.id}
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setDragOverColumn(column.id)
          }}
          onDragLeave={() =>
            setDragOverColumn((current) => (current === column.id ? null : current))
          }
          onDrop={(event) => handleDrop(event, column.id)}
          className={cn(
            'glass flex w-[276px] shrink-0 flex-col rounded-2xl p-3 transition-shadow sm:w-[292px]',
            dragOverColumn === column.id && 'ring-2 ring-primary/50',
          )}
        >
          <div className="mb-3 flex items-center justify-between gap-2 px-1">
            <span
              className={cn(
                'inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                TONE_CHIP[column.tone],
              )}
            >
              <span className={cn('size-1.5 shrink-0 rounded-full', TONE_DOT[column.tone])} aria-hidden="true" />
              <span className="truncate">{column.title}</span>
            </span>
            <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
              {column.items.length}
            </span>
          </div>
          {column.meta && <div className="mb-3 px-1 text-xs text-muted-foreground">{column.meta}</div>}

          <div className="flex min-h-[72px] flex-col gap-2.5">
            {column.items.map((item) => (
              <div
                key={rowKey(item)}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', rowKey(item))
                  event.dataTransfer.effectAllowed = 'move'
                }}
                className="cursor-grab active:cursor-grabbing"
              >
                {renderCard(item, {
                  moveTo: (to) => onMove(rowKey(item), to),
                  columns: columns.map(({ id, title }) => ({ id, title })),
                })}
              </div>
            ))}
            {column.items.length === 0 && (
              <div className="rounded-xl border border-dashed border-border/70 px-3 py-6 text-center text-xs text-muted-foreground">
                {emptyLabel}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
